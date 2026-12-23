const jwt = require('jsonwebtoken');
const { User } = require('../models/User');

/**
 * Récupère la clé secrète JWT depuis les variables d'environnement.
 */
const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("La variable d'environnement JWT_SECRET est manquante.");
  }
  return secret;
};

/**
 * Génère un token JWT pour un utilisateur donné.
 */
const signToken = (user) => {
  return jwt.sign(
    { id: user._id.toString(), role: user.role },
    getJwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
};

/**
 * Middleware d'authentification : vérifie le token JWT Bearer et charge l'utilisateur.
 */
const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        message: 'Authentification requise. Token Bearer manquant.'
      });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({
        message: 'Authentification requise. Token vide.'
      });
    }

    const decoded = jwt.verify(token, getJwtSecret());
    const user = await User.findById(decoded.id);

    if (!user) {
      return res.status(401).json({
        message: "Utilisateur associé à ce token introuvable."
      });
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({ message: 'Token JWT invalide.' });
    }
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Token JWT expiré. Veuillez vous reconnecter.' });
    }
    next(error);
  }
};

/**
 * Middleware d'autorisation par rôle.
 */
const requireRole = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        message: "Accès refusé. Vous n'avez pas les permissions nécessaires."
      });
    }
    next();
  };
};

module.exports = {
  signToken,
  protect,
  requireRole
};
