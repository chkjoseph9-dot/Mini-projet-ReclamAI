// Importation des modules nécessaires
const express = require('express');
const cors = require('cors');

// Création de l'application Express
const app = express();

// Port d'écoute du serveur (5000 par défaut)
const PORT = process.env.PORT || 5000;

// Middleware pour autoriser les requêtes provenant du frontend (CORS)
app.use(cors());

// Middleware pour lire les données JSON envoyées dans les requêtes
app.use(express.json());

// Données fictives de réclamations étudiantes (avant la connexion à MongoDB)
const reclamations = [
  {
    id: 1,
    etudiant: 'Amina Benali',
    categorie: 'Notes',
    sujet: 'Erreur de saisie en mathématiques',
    description: 'Ma note finale affichée ne correspond pas à la note de ma copie.',
    statut: 'En attente',
    dateCreation: '2026-12-20'
  },
  {
    id: 2,
    etudiant: 'Youssef El Amrani',
    categorie: 'Administration',
    sujet: 'Retard attestation de scolarité',
    description: "J'ai demandé mon attestation il y a deux semaines sans réponse.",
    statut: 'En cours',
    dateCreation: '2026-12-21'
  },
  {
    id: 3,
    etudiant: 'Salma Haddad',
    categorie: 'Infrastructure',
    sujet: 'Wi-Fi indisponible en bibliothèque',
    description: 'La connexion Wi-Fi ne fonctionne plus au premier étage depuis lundi.',
    statut: 'Résolue',
    dateCreation: '2026-12-22'
  }
];

// Route GET /api/reclamations : renvoie la liste des réclamations fictives
app.get('/api/reclamations', (req, res) => {
  res.json(reclamations);
});

// Démarrage du serveur
app.listen(PORT, () => {
  console.log(`Serveur ReclamAI démarré sur http://localhost:${PORT}`);
});
