const express = require('express');
const mongoose = require('mongoose');
const { Reclamation } = require('../models/Reclamation');
const { protect } = require('../middleware/auth');
const { analyzeReclamation } = require('../services/aiService');

const router = express.Router();

const STUDENT_ALLOWED_FIELDS = ['titre', 'description', 'categorie', 'priorite', 'date'];
const ADMIN_ALLOWED_FIELDS = ['titre', 'description', 'categorie', 'priorite', 'statut', 'reponse', 'date'];

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

/**
 * Échappe les caractères spéciaux d'une expression régulière (prévention ReDoS / injection).
 */
const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Formate une réclamation selon le rôle de l'utilisateur connecté.
 * L'analyse et la suggestion de réponse IA ne sont JAMAIS exposées aux étudiants.
 */
const serializeReclamation = (reclamation, user) => {
  const obj = typeof reclamation.toObject === 'function'
    ? reclamation.toObject()
    : { ...reclamation };

  if (!user || user.role !== 'admin') {
    delete obj.analyseIA;
  }

  return obj;
};

/**
 * Extrait uniquement les champs autorisés du corps de la requête.
 */
const pickFields = (body = {}, allowedFields = []) => {
  const data = {};
  for (const field of allowedFields) {
    if (body[field] !== undefined) {
      data[field] = body[field];
    }
  }
  return data;
};

/**
 * Middleware de vérification de la validité de l'ObjectId.
 */
const validateObjectId = (req, res, next) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({
      message: "L'identifiant de la réclamation est invalide."
    });
  }
  next();
};

/**
 * Vérifie si l'utilisateur connecté est le propriétaire de la réclamation.
 */
const isOwner = (reclamation, user) => {
  const ownerId = reclamation.etudiant?._id || reclamation.etudiant;
  return ownerId && ownerId.toString() === user._id.toString();
};

// Toutes les routes réclamations nécessitent une authentification JWT
router.use(protect);

// GET /api/reclamations : filtres, recherche (?search= ou ?q=) et pagination (?page=&limit=)
router.get('/', async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.statut) filter.statut = req.query.statut;
    if (req.query.categorie) filter.categorie = req.query.categorie;
    if (req.query.priorite) filter.priorite = req.query.priorite;

    if (req.user.role === 'etudiant') {
      filter.etudiant = req.user._id;
    } else if (req.query.etudiant) {
      if (!mongoose.Types.ObjectId.isValid(req.query.etudiant)) {
        return res.status(400).json({
          message: "L'identifiant de l'étudiant est invalide."
        });
      }
      filter.etudiant = req.query.etudiant;
    }

    // Recherche textuelle sécurisée (insensible à la casse)
    const rawSearch = (req.query.search || req.query.q || '').toString().trim();
    if (rawSearch) {
      const searchRegex = new RegExp(escapeRegex(rawSearch), 'i');
      filter.$or = [
        { titre: searchRegex },
        { description: searchRegex },
        { reponse: searchRegex }
      ];
    }

    // Paramètres de pagination
    const parsedPage = Number.parseInt(req.query.page, 10);
    const parsedLimit = Number.parseInt(req.query.limit, 10);
    const page = Number.isInteger(parsedPage) && parsedPage > 0 ? parsedPage : DEFAULT_PAGE;
    const limit = Number.isInteger(parsedLimit) && parsedLimit > 0
      ? Math.min(parsedLimit, MAX_LIMIT)
      : DEFAULT_LIMIT;
    const skip = (page - 1) * limit;

    const [total, reclamations] = await Promise.all([
      Reclamation.countDocuments(filter),
      Reclamation.find(filter)
        .populate('etudiant', 'nom email role')
        .sort({ date: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
    ]);

    const totalPages = total === 0 ? 1 : Math.ceil(total / limit);

    res.json({
      data: reclamations.map((rec) => serializeReclamation(rec, req.user)),
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1
      }
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/reclamations/:id : récupérer une réclamation par son ID
router.get('/:id', validateObjectId, async (req, res, next) => {
  try {
    const reclamation = await Reclamation.findById(req.params.id).populate(
      'etudiant',
      'nom email role'
    );

    if (!reclamation) {
      return res.status(404).json({ message: 'Réclamation introuvable.' });
    }

    if (req.user.role === 'etudiant' && !isOwner(reclamation, req.user)) {
      return res.status(403).json({
        message: "Accès refusé. Vous ne pouvez consulter que vos propres réclamations."
      });
    }

    res.json(serializeReclamation(reclamation, req.user));
  } catch (error) {
    next(error);
  }
});

// POST /api/reclamations : créer une nouvelle réclamation liée à l'utilisateur connecté
router.post('/', async (req, res, next) => {
  try {
    const isAdmin = req.user.role === 'admin';
    const payload = pickFields(req.body, isAdmin ? ADMIN_ALLOWED_FIELDS : STUDENT_ALLOWED_FIELDS);

    // Associe toujours la réclamation à l'utilisateur connecté (sauf si l'admin précise un étudiant valide)
    if (isAdmin && req.body.etudiant !== undefined) {
      if (!mongoose.Types.ObjectId.isValid(req.body.etudiant)) {
        return res.status(400).json({
          message: "L'identifiant de l'étudiant est invalide."
        });
      }
      payload.etudiant = req.body.etudiant;
    } else {
      payload.etudiant = req.user._id;
    }

    // Analyse IA anonymisée (uniquement titre et description — jamais nom ni email)
    // En cas d'échec ou de clé absente, la réclamation est quand même enregistrée.
    const analyseIA = await analyzeReclamation({
      titre: payload.titre,
      description: payload.description
    });
    payload.analyseIA = analyseIA;

    // Si la catégorie/priorité n'a pas été fournie, on applique la proposition validée de l'IA.
    // La suggestion de réponse n'est JAMAIS copiée automatiquement dans "reponse" :
    // l'admin doit la relire, la corriger si besoin et la valider avant envoi.
    if (payload.categorie === undefined && analyseIA.categorieProposee) {
      payload.categorie = analyseIA.categorieProposee;
    }
    if (payload.priorite === undefined && analyseIA.prioriteProposee) {
      payload.priorite = analyseIA.prioriteProposee;
    }

    const nouvelleReclamation = await Reclamation.create(payload);
    await nouvelleReclamation.populate('etudiant', 'nom email role');

    res.status(201).json(serializeReclamation(nouvelleReclamation, req.user));
  } catch (error) {
    next(error);
  }
});

// PUT /api/reclamations/:id : mettre à jour une réclamation
router.put('/:id', validateObjectId, async (req, res, next) => {
  try {
    const existing = await Reclamation.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ message: 'Réclamation introuvable.' });
    }

    const isAdmin = req.user.role === 'admin';
    if (!isAdmin && !isOwner(existing, req.user)) {
      return res.status(403).json({
        message: "Accès refusé. Vous ne pouvez modifier que vos propres réclamations."
      });
    }

    const updates = pickFields(req.body, isAdmin ? ADMIN_ALLOWED_FIELDS : STUDENT_ALLOWED_FIELDS);

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        message: 'Aucun champ valide fourni pour la mise à jour.'
      });
    }

    const reclamation = await Reclamation.findByIdAndUpdate(
      req.params.id,
      updates,
      { returnDocument: 'after', runValidators: true }
    ).populate('etudiant', 'nom email role');

    res.json(serializeReclamation(reclamation, req.user));
  } catch (error) {
    next(error);
  }
});

// DELETE /api/reclamations/:id : supprimer une réclamation
router.delete('/:id', validateObjectId, async (req, res, next) => {
  try {
    const existing = await Reclamation.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ message: 'Réclamation introuvable.' });
    }

    if (req.user.role === 'etudiant' && !isOwner(existing, req.user)) {
      return res.status(403).json({
        message: "Accès refusé. Vous ne pouvez supprimer que vos propres réclamations."
      });
    }

    await existing.deleteOne();

    res.json({
      message: 'Réclamation supprimée avec succès.',
      reclamation: serializeReclamation(existing, req.user)
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
