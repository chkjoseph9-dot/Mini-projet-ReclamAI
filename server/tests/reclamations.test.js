process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_secret_key_for_jest_only';
process.env.CORS_ORIGIN = 'http://localhost:5173';

jest.mock('../services/aiService', () => ({
  analyzeReclamation: jest.fn()
}));

const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../app');
const { User } = require('../models/User');
const { Reclamation } = require('../models/Reclamation');
const { analyzeReclamation } = require('../services/aiService');

const TEST_MONGO_URI =
  process.env.MONGO_URI_TEST || 'mongodb://127.0.0.1:27017/reclamai_test';

let studentToken;
let otherStudentToken;
let adminToken;
let studentId;

beforeAll(async () => {
  await mongoose.connect(TEST_MONGO_URI, {
    serverSelectionTimeoutMS: 5000,
    runtimeAdapters: {
      os: require('os')
    }
  });
  await Promise.all([User.deleteMany({}), Reclamation.deleteMany({})]);

  // Créer un étudiant via l'endpoint register (le rôle doit être forcé à 'etudiant')
  const studentRes = await request(app)
    .post('/api/auth/register')
    .send({
      nom: 'Amina Test',
      email: 'amina.test@reclamai.com',
      password: 'Password123!',
      role: 'admin'
    });
  expect(studentRes.status).toBe(201);
  expect(studentRes.body.user.role).toBe('etudiant');
  studentToken = studentRes.body.token;
  studentId = studentRes.body.user.id;

  // Créer un second étudiant pour tester l'isolation des données
  const otherRes = await request(app)
    .post('/api/auth/register')
    .send({
      nom: 'Youssef Test',
      email: 'youssef.test@reclamai.com',
      password: 'Password123!'
    });
  otherStudentToken = otherRes.body.token;

  // Créer un administrateur directement en base puis se connecter
  await User.create({
    nom: 'Admin Test',
    email: 'admin.test@reclamai.com',
    password: 'AdminPassword123!',
    role: 'admin'
  });

  const adminLogin = await request(app)
    .post('/api/auth/login')
    .send({
      email: 'admin.test@reclamai.com',
      password: 'AdminPassword123!'
    });
  expect(adminLogin.status).toBe(200);
  adminToken = adminLogin.body.token;
}, 20000);

beforeEach(async () => {
  await Reclamation.deleteMany({});
  analyzeReclamation.mockReset();
  analyzeReclamation.mockResolvedValue({
    statut: 'ok',
    categorieProposee: 'Infrastructure',
    prioriteProposee: 'Haute',
    suggestionReponse: 'Merci, notre équipe technique va intervenir rapidement.',
    modele: 'mock-model',
    dateAnalyse: new Date(),
    erreur: ''
  });
});

afterAll(async () => {
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
}, 20000);

describe('Sécurité & santé de l’API', () => {
  test('GET /api/health renvoie ok avec les en-têtes Helmet', async () => {
    const res = await request(app)
      .get('/api/health')
      .set('Origin', 'http://localhost:5173');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });

  test('Refuse une origine CORS non autorisée', async () => {
    const res = await request(app)
      .get('/api/health')
      .set('Origin', 'https://evil.example.com');

    expect(res.status).toBe(403);
  });

  test('Route inexistante renvoie 404', async () => {
    const res = await request(app).get('/api/route-inconnue');
    expect(res.status).toBe(404);
  });
});

describe('Authentification', () => {
  test('Refuse l’inscription avec un email déjà utilisé (409)', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        nom: 'Doublon',
        email: 'amina.test@reclamai.com',
        password: 'Password123!'
      });

    expect(res.status).toBe(409);
  });

  test('GET /api/auth/me retourne le profil de l’utilisateur connecté', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${studentToken}`);

    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('amina.test@reclamai.com');
    expect(res.body.user.password).toBeUndefined();
  });

  test('Refuse l’accès aux réclamations sans token (401)', async () => {
    const res = await request(app).get('/api/reclamations');
    expect(res.status).toBe(401);
  });
});

describe('CRUD Réclamations avec IA simulée', () => {
  test('POST crée une réclamation avec l’analyse IA simulée (masquée à l’étudiant)', async () => {
    const res = await request(app)
      .post('/api/reclamations')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        titre: 'Panne Wi-Fi bibliothèque',
        description: 'La connexion Wi-Fi ne fonctionne plus depuis hier matin.'
      });

    expect(res.status).toBe(201);
    expect(analyzeReclamation).toHaveBeenCalledTimes(1);
    expect(analyzeReclamation).toHaveBeenCalledWith({
      titre: 'Panne Wi-Fi bibliothèque',
      description: 'La connexion Wi-Fi ne fonctionne plus depuis hier matin.'
    });

    // Catégorie et priorité proposées par l'IA appliquées car absentes
    expect(res.body.categorie).toBe('Infrastructure');
    expect(res.body.priorite).toBe('Haute');
    // La suggestion IA ne doit JAMAIS être copiée dans reponse
    expect(res.body.reponse).toBe('');
    // L'analyse IA ne doit JAMAIS être exposée à l'étudiant
    expect(res.body.analyseIA).toBeUndefined();

    // L'admin voit bien l'analyse et la suggestion IA
    const adminRes = await request(app)
      .get(`/api/reclamations/${res.body._id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(adminRes.status).toBe(200);
    expect(adminRes.body.analyseIA).toBeDefined();
    expect(adminRes.body.analyseIA.suggestionReponse).toContain('équipe technique');
  });

  test('Isolation étudiant : un autre étudiant reçoit 403', async () => {
    const created = await Reclamation.create({
      titre: 'Erreur note analyse',
      description: 'Ma note affichée ne correspond pas à la copie corrigée.',
      categorie: 'Notes',
      priorite: 'Haute',
      etudiant: studentId
    });

    const res = await request(app)
      .get(`/api/reclamations/${created._id}`)
      .set('Authorization', `Bearer ${otherStudentToken}`);

    expect(res.status).toBe(403);
  });

  test('Recherche (?search=) et pagination (?page=&limit=)', async () => {
    await Reclamation.insertMany([
      {
        titre: 'Problème Wi-Fi étage 1',
        description: 'Le réseau Wi-Fi coupe constamment en bibliothèque.',
        categorie: 'Infrastructure',
        priorite: 'Haute',
        statut: 'En attente',
        etudiant: studentId
      },
      {
        titre: 'Retard attestation scolarité',
        description: 'Demande déposée il y a trois semaines sans retour.',
        categorie: 'Administration',
        priorite: 'Moyenne',
        statut: 'En cours',
        etudiant: studentId
      },
      {
        titre: 'Erreur note algèbre',
        description: 'La note de contrôle continu comporte une erreur.',
        categorie: 'Notes',
        priorite: 'Urgente',
        statut: 'En attente',
        etudiant: studentId
      }
    ]);

    // Test recherche insensible à la casse
    const searchRes = await request(app)
      .get('/api/reclamations?search=wi-fi')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data).toHaveLength(1);
    expect(searchRes.body.data[0].titre).toContain('Wi-Fi');
    expect(searchRes.body.pagination.total).toBe(1);

    // Test pagination page=1 limit=2
    const page1 = await request(app)
      .get('/api/reclamations?page=1&limit=2')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(page1.status).toBe(200);
    expect(page1.body.data).toHaveLength(2);
    expect(page1.body.pagination).toMatchObject({
      page: 1,
      limit: 2,
      total: 3,
      totalPages: 2,
      hasNextPage: true,
      hasPrevPage: false
    });

    // Test pagination page=2 limit=2
    const page2 = await request(app)
      .get('/api/reclamations?page=2&limit=2')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(page2.status).toBe(200);
    expect(page2.body.data).toHaveLength(1);
    expect(page2.body.pagination).toMatchObject({
      page: 2,
      limit: 2,
      total: 3,
      totalPages: 2,
      hasNextPage: false,
      hasPrevPage: true
    });
  });

  test('PUT admin met à jour le statut et la réponse, puis DELETE supprime', async () => {
    const created = await Reclamation.create({
      titre: 'Projecteur en panne',
      description: 'Le projecteur de la salle B204 ne s’allume plus.',
      categorie: 'Infrastructure',
      priorite: 'Moyenne',
      etudiant: studentId
    });

    const updateRes = await request(app)
      .put(`/api/reclamations/${created._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        statut: 'Résolue',
        reponse: 'Le projecteur a été remplacé ce matin.'
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.statut).toBe('Résolue');
    expect(updateRes.body.reponse).toBe('Le projecteur a été remplacé ce matin.');

    const deleteRes = await request(app)
      .delete(`/api/reclamations/${created._id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(200);

    const checkDeleted = await request(app)
      .get(`/api/reclamations/${created._id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(checkDeleted.status).toBe(404);
  });

  test('Validation et gestion des erreurs (ObjectId invalide et champs trop courts)', async () => {
    const badIdRes = await request(app)
      .get('/api/reclamations/id-invalide')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(badIdRes.status).toBe(400);

    const badPayloadRes = await request(app)
      .post('/api/reclamations')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ titre: 'ab', description: 'trop court' });
    expect(badPayloadRes.status).toBe(400);
    expect(Array.isArray(badPayloadRes.body.errors)).toBe(true);
  });
});
