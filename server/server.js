// Chargement des variables d'environnement (.env)
require('dotenv').config();

const app = require('./app');
const connectDB = require('./config/db');

// Port d'écoute du serveur (5000 par défaut)
const PORT = process.env.PORT || 5000;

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
