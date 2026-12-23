const express = require('express');
const { rateLimit } = require('express-rate-limit');
const { User } = require('../models/User');
const { signToken, protect } = require('../middleware/auth');

const router = express.Router();

const isTestEnv = process.env.NODE_ENV === 'test';
const authLimiter = rateLimit({
  windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: Number(process.env.AUTH_RATE_LIMIT_MAX) || 20,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => isTestEnv,
  message: {
    message: "Trop de tentatives d'authentification. Veuillez réessayer plus tard."
  }
});

const formatUserResponse = (user) => ({
  id: user._id,
  nom: user.nom,
  email: user.email,
  role: user.role,
  createdAt: user.createdAt
});

// POST /api/auth/register : inscription (crée TOUJOURS un étudiant)
router.post('/register', authLimiter, async (req, res, next) => {
  try {
    const { nom, email, password } = req.body || {};

    if (!nom || !email || !password) {
      return res.status(400).json({
        message: 'Les champs nom, email et password sont obligatoires.'
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existingUser = await User.findOne({ email: normalizedEmail });

    if (existingUser) {
      return res.status(409).json({
        message: 'Un compte existe déjà avec cette adresse email.'
      });
    }

    // Le rôle est forcé à 'etudiant', peu importe ce que le client envoie
    const user = await User.create({
      nom,
      email: normalizedEmail,
      password,
      role: 'etudiant'
    });

    const token = signToken(user);

    res.status(201).json({
      message: 'Inscription réussie.',
      token,
      user: formatUserResponse(user)
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/auth/login : connexion avec email et mot de passe
router.post('/login', authLimiter, async (req, res, next) => {
  try {
    const { email, password } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({
        message: "L'email et le mot de passe sont obligatoires."
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select('+password');

    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({
        message: 'Email ou mot de passe incorrect.'
      });
    }

    const token = signToken(user);

    res.json({
      message: 'Connexion réussie.',
      token,
      user: formatUserResponse(user)
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/auth/me : récupérer le profil de l'utilisateur connecté
router.get('/me', protect, (req, res) => {
  res.json({
    user: formatUserResponse(req.user)
  });
});

module.exports = router;
