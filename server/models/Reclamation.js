const mongoose = require('mongoose');

const CATEGORIES = ['Notes', 'Administration', 'Infrastructure', 'Pédagogie', 'Autre'];
const PRIORITES = ['Basse', 'Moyenne', 'Haute', 'Urgente'];
const STATUTS = ['En attente', 'En cours', 'Résolue', 'Rejetée'];
const AI_STATUTS = ['ignoree', 'ok', 'echec'];

const reclamationSchema = new mongoose.Schema(
  {
    titre: {
      type: String,
      required: [true, 'Le titre est obligatoire.'],
      trim: true,
      minlength: [3, 'Le titre doit contenir au moins 3 caractères.'],
      maxlength: [150, 'Le titre ne peut pas dépasser 150 caractères.']
    },
    description: {
      type: String,
      required: [true, 'La description est obligatoire.'],
      trim: true,
      minlength: [10, 'La description doit contenir au moins 10 caractères.'],
      maxlength: [2000, 'La description ne peut pas dépasser 2000 caractères.']
    },
    categorie: {
      type: String,
      trim: true,
      enum: {
        values: CATEGORIES,
        message: `Catégorie invalide. Valeurs autorisées : ${CATEGORIES.join(', ')}.`
      },
      default: 'Autre'
    },
    priorite: {
      type: String,
      trim: true,
      enum: {
        values: PRIORITES,
        message: `Priorité invalide. Valeurs autorisées : ${PRIORITES.join(', ')}.`
      },
      default: 'Moyenne'
    },
    statut: {
      type: String,
      trim: true,
      enum: {
        values: STATUTS,
        message: `Statut invalide. Valeurs autorisées : ${STATUTS.join(', ')}.`
      },
      default: 'En attente'
    },
    reponse: {
      type: String,
      trim: true,
      maxlength: [2000, 'La réponse ne peut pas dépasser 2000 caractères.'],
      default: ''
    },
    etudiant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, "L'étudiant propriétaire est obligatoire."],
      index: true
    },
    date: {
      type: Date,
      default: Date.now
    },
    analyseIA: {
      statut: {
        type: String,
        enum: AI_STATUTS,
        default: 'ignoree'
      },
      categorieProposee: {
        type: String,
        enum: [...CATEGORIES, null],
        default: null
      },
      prioriteProposee: {
        type: String,
        enum: [...PRIORITES, null],
        default: null
      },
      suggestionReponse: {
        type: String,
        trim: true,
        maxlength: [2000, 'La suggestion IA ne peut pas dépasser 2000 caractères.'],
        default: ''
      },
      modele: {
        type: String,
        default: ''
      },
      dateAnalyse: {
        type: Date,
        default: null
      },
      erreur: {
        type: String,
        default: ''
      }
    }
  },
  {
    timestamps: true
  }
);

const Reclamation = mongoose.model('Reclamation', reclamationSchema);

module.exports = {
  Reclamation,
  CATEGORIES,
  PRIORITES,
  STATUTS,
  AI_STATUTS
};
