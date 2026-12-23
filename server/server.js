// Chargement des variables d'environnement (.env)
require('dotenv').config();

// Importation des modules nécessaires
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const authRouter = require('./routes/auth');
const reclamationsRouter = require('./routes/reclamations');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

// Création de l'application Express
const app = express();

// Port d'écoute du serveur (5000 par défaut)
const PORT = process.env.PORT || 5000;

// Middleware pour autoriser les requêtes provenant du frontend (CORS)
app.use(cors());

// Middleware pour lire les données JSON envoyées dans les requêtes
app.use(express.json());

// Route de santé de l'API
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'API ReclamAI opérationnelle' });
});

// Routes d'authentification (inscription, connexion, profil)
app.use('/api/auth', authRouter);

// Routes CRUD pour les réclamations (protégées par JWT)
app.use('/api/reclamations', reclamationsRouter);

// Gestion des routes inexistantes (404)
app.use(notFoundHandler);

// Middleware global de gestion des erreurs
app.use(errorHandler);

// Connexion à MongoDB puis démarrage du serveur
const startServer = async () => {
  try {
    await connectDB();
    app.listen(PORT, () => {
      console.log(`Serveur ReclamAI démarré sur http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('Impossible de démarrer le serveur :', error.message);
    process.exit(1);
  }
};

startServer();
