// Script CLI pour créer un compte administrateur.
// Utilisation :
//   npm run create-admin
//   ou : node scripts/createAdmin.js "Nom Admin" "admin@reclamai.com" "MotDePasseFort123!"
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const mongoose = require('mongoose');
const connectDB = require('../config/db');
const { User } = require('../models/User');

const createAdmin = async () => {
  const nom = process.argv[2] || process.env.ADMIN_NOM || 'Administrateur';
  const email = (process.argv[3] || process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.argv[4] || process.env.ADMIN_PASSWORD || '';

  if (!email || !password) {
    console.error(
      "Usage : node scripts/createAdmin.js \"Nom\" \"email@domaine.com\" \"motdepasse\"\n" +
        'Ou définissez ADMIN_EMAIL et ADMIN_PASSWORD (et optionnellement ADMIN_NOM) dans server/.env.'
    );
    process.exit(1);
  }

  try {
    await connectDB();

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      if (existingUser.role === 'admin') {
        console.log(`Un administrateur existe déjà avec l'email : ${email}`);
      } else {
        console.error(
          `Un compte étudiant existe déjà avec l'email "${email}". Utilisez un autre email pour créer un administrateur.`
        );
        process.exitCode = 1;
      }
      return;
    }

    const admin = await User.create({
      nom,
      email,
      password,
      role: 'admin'
    });

    console.log(`Compte administrateur créé avec succès : ${admin.nom} <${admin.email}> (id: ${admin._id})`);
  } catch (error) {
    console.error("Erreur lors de la création de l'administrateur :", error.message);
    process.exitCode = 1;
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
};

createAdmin();
