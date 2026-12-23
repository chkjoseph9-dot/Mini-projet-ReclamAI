const mongoose = require('mongoose');

/**
 * Établit la connexion à la base de données MongoDB.
 */
const connectDB = async () => {
  const mongoURI = process.env.MONGO_URI;

  if (!mongoURI) {
    throw new Error("La variable d'environnement MONGO_URI est manquante.");
  }

  const conn = await mongoose.connect(mongoURI);
  console.log(`MongoDB connecté : ${conn.connection.host}/${conn.connection.name}`);
};

module.exports = connectDB;
