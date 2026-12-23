const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const authRouter = require('./routes/auth');
const reclamationsRouter = require('./routes/reclamations');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const app = express();

// Nécessaire si l'application tourne derrière un reverse proxy (Nginx / Docker)
app.set('trust proxy', 1);

// 1. Sécurisation des en-têtes HTTP avec Helmet
app.use(helmet());

// 2. Configuration stricte de CORS (liste d'origines autorisées via CORS_ORIGIN)
const allowedOrigins = (
  process.env.CORS_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173'
)
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const corsOptions = {
  origin: (origin, callback) => {
    // Autorise les requêtes sans en-tête Origin (curl, Postman, tests, même origine)
    if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    const err = new Error(`Origine CORS non autorisée : ${origin}`);
    err.statusCode = 403;
    return callback(err);
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true
};

app.use(cors(corsOptions));

// 3. Limitation du nombre de requêtes (rate limiting) sur /api
const isTestEnv = process.env.NODE_ENV === 'test';
const apiLimiter = rateLimit({
  windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: Number(process.env.RATE_LIMIT_MAX) || 100,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => isTestEnv,
  message: {
    message: 'Trop de requêtes. Veuillez réessayer dans quelques minutes.'
  }
});

app.use('/api', apiLimiter);

// 4. Parsing JSON avec limite de taille
app.use(express.json({ limit: '100kb' }));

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

module.exports = app;
