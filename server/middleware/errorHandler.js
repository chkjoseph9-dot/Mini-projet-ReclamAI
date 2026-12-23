/**
 * Middleware pour les routes inexistantes (404).
 */
const notFoundHandler = (req, res, next) => {
  res.status(404).json({
    message: `Route introuvable : ${req.method} ${req.originalUrl}`
  });
};

/**
 * Middleware global de gestion des erreurs.
 */
const errorHandler = (err, req, res, next) => {
  // JSON mal formé dans le corps de la requête
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      message: 'Format JSON invalide dans le corps de la requête.'
    });
  }

  // Identifiant MongoDB (ObjectId) invalide
  if (err.name === 'CastError') {
    return res.status(400).json({
      message: `Identifiant invalide pour le champ "${err.path}".`
    });
  }

  // Erreurs de validation Mongoose
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message
    }));

    return res.status(400).json({
      message: 'Erreur de validation des données.',
      errors
    });
  }

  // Violation de contrainte d'unicité MongoDB
  if (err.code === 11000) {
    return res.status(409).json({
      message: 'Une ressource avec ces données existe déjà.',
      details: err.keyValue
    });
  }

  // Erreurs JWT éventuelles
  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({
      message: 'Token JWT invalide.'
    });
  }

  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({
      message: 'Token JWT expiré. Veuillez vous reconnecter.'
    });
  }

  // Erreur serveur par défaut
  const statusCode = err.statusCode || 500;
  console.error('Erreur serveur :', err);

  res.status(statusCode).json({
    message: err.message || 'Erreur interne du serveur.'
  });
};

module.exports = {
  notFoundHandler,
  errorHandler
};
