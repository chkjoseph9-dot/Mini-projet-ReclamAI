const express = require('express');
const mongoose = require('mongoose');
const { Reclamation } = require('../models/Reclamation');

const router = express.Router();

const ALLOWED_FIELDS = ['titre', 'description', 'categorie', 'priorite', 'statut', 'reponse', 'date'];

/**
 * Extrait uniquement les champs autorisés du corps de la requête.
 */
const pickAllowedFields = (body = {}) => {
  const data = {};
  for (const field of ALLOWED_FIELDS) {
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

// GET /api/reclamations : récupérer toutes les réclamations (avec filtres optionnels)
router.get('/', async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.statut) filter.statut = req.query.statut;
    if (req.query.categorie) filter.categorie = req.query.categorie;
    if (req.query.priorite) filter.priorite = req.query.priorite;

    const reclamations = await Reclamation.find(filter).sort({ date: -1, createdAt: -1 });
    res.json(reclamations);
  } catch (error) {
    next(error);
  }
});

// GET /api/reclamations/:id : récupérer une réclamation par son ID
router.get('/:id', validateObjectId, async (req, res, next) => {
  try {
    const reclamation = await Reclamation.findById(req.params.id);
    if (!reclamation) {
      return res.status(404).json({ message: 'Réclamation introuvable.' });
    }
    res.json(reclamation);
  } catch (error) {
    next(error);
  }
});

// POST /api/reclamations : créer une nouvelle réclamation
router.post('/', async (req, res, next) => {
  try {
    const payload = pickAllowedFields(req.body);
    const nouvelleReclamation = await Reclamation.create(payload);
    res.status(201).json(nouvelleReclamation);
  } catch (error) {
    next(error);
  }
});

// PUT /api/reclamations/:id : mettre à jour une réclamation
router.put('/:id', validateObjectId, async (req, res, next) => {
  try {
    const updates = pickAllowedFields(req.body);

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        message: 'Aucun champ valide fourni pour la mise à jour.'
      });
    }

    const reclamation = await Reclamation.findByIdAndUpdate(
      req.params.id,
      updates,
      { returnDocument: 'after', runValidators: true }
    );

    if (!reclamation) {
      return res.status(404).json({ message: 'Réclamation introuvable.' });
    }

    res.json(reclamation);
  } catch (error) {
    next(error);
  }
});

// DELETE /api/reclamations/:id : supprimer une réclamation
router.delete('/:id', validateObjectId, async (req, res, next) => {
  try {
    const reclamation = await Reclamation.findByIdAndDelete(req.params.id);
    if (!reclamation) {
      return res.status(404).json({ message: 'Réclamation introuvable.' });
    }
    res.json({
      message: 'Réclamation supprimée avec succès.',
      reclamation
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
