const express = require('express');
const mongoose = require('mongoose');
const { Reclamation } = require('../models/Reclamation');
const { protect } = require('../middleware/auth');

const router = express.Router();

const STUDENT_ALLOWED_FIELDS = ['titre', 'description', 'categorie', 'priorite', 'date'];
const ADMIN_ALLOWED_FIELDS = ['titre', 'description', 'categorie', 'priorite', 'statut', 'reponse', 'date'];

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

// GET /api/reclamations : l'étudiant ne voit que ses réclamations ; l'admin voit toutes les réclamations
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

    const reclamations = await Reclamation.find(filter)
      .populate('etudiant', 'nom email role')
      .sort({ date: -1, createdAt: -1 });

    res.json(reclamations);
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

    res.json(reclamation);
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

    const nouvelleReclamation = await Reclamation.create(payload);
    await nouvelleReclamation.populate('etudiant', 'nom email role');

    res.status(201).json(nouvelleReclamation);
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

    res.json(reclamation);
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
      reclamation: existing
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
