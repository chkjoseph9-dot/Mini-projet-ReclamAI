const { CATEGORIES, PRIORITES } = require('../models/Reclamation');

const DEFAULT_API_URL = 'https://api.openai.com/v1/chat/completions';
const DEFAULT_MODEL = 'gpt-4o-mini';
const DEFAULT_TIMEOUT_MS = 10000;
const MAX_SUGGESTION_LENGTH = 2000;

/**
 * Nettoie une réponse texte éventuelle entourée de balises Markdown ```json ... ```.
 */
const stripMarkdownFences = (text) => {
  return String(text || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
};

/**
 * Valide strictement le résultat JSON retourné par l'IA
 * par rapport aux listes de valeurs fixes (CATEGORIES et PRIORITES).
 */
const validateAiResult = (raw) => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      valid: false,
      categorieProposee: null,
      prioriteProposee: null,
      suggestionReponse: ''
    };
  }

  const categorieProposee =
    typeof raw.categorie === 'string' && CATEGORIES.includes(raw.categorie.trim())
      ? raw.categorie.trim()
      : null;

  const prioriteProposee =
    typeof raw.priorite === 'string' && PRIORITES.includes(raw.priorite.trim())
      ? raw.priorite.trim()
      : null;

  let suggestionReponse = '';
  if (typeof raw.suggestionReponse === 'string') {
    suggestionReponse = raw.suggestionReponse.trim().slice(0, MAX_SUGGESTION_LENGTH);
  }

  const valid = Boolean(categorieProposee || prioriteProposee || suggestionReponse);

  return {
    valid,
    categorieProposee,
    prioriteProposee,
    suggestionReponse
  };
};

/**
 * Analyse le contenu anonymisé d'une réclamation (UNIQUEMENT titre et description,
 * jamais le nom ni l'email de l'étudiant) pour proposer une catégorie, une priorité
 * et un brouillon de réponse destiné uniquement à l'administrateur.
 *
 * Ne lève jamais d'exception : en cas d'échec ou de clé absente, retourne un objet
 * avec statut 'echec' ou 'ignoree' afin que la réclamation soit toujours enregistrée.
 */
const analyzeReclamation = async ({ titre, description }) => {
  const apiKey = process.env.AI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    return {
      statut: 'ignoree',
      categorieProposee: null,
      prioriteProposee: null,
      suggestionReponse: '',
      modele: '',
      dateAnalyse: null,
      erreur: "Clé API IA non configurée (AI_API_KEY manquante dans .env)."
    };
  }

  const apiUrl = (process.env.AI_API_URL || DEFAULT_API_URL).trim();
  const model = (process.env.AI_MODEL || DEFAULT_MODEL).trim();
  const timeoutMs = Number(process.env.AI_TIMEOUT_MS) || DEFAULT_TIMEOUT_MS;

  const systemPrompt = [
    "Tu es un assistant d'analyse de réclamations universitaires.",
    'Analyse la réclamation fournie et réponds UNIQUEMENT par un objet JSON valide, sans texte autour.',
    `Le champ "categorie" doit être EXACTEMENT une des valeurs suivantes : ${JSON.stringify(CATEGORIES)}.`,
    `Le champ "priorite" doit être EXACTEMENT une des valeurs suivantes : ${JSON.stringify(PRIORITES)}.`,
    'Le champ "suggestionReponse" doit être une proposition de réponse polie, concise et utile en français (max 1500 caractères), destinée à être relue et validée par un administrateur avant envoi.',
    "N'inclus aucune donnée personnelle fictive (pas de nom ni d'adresse email)."
  ].join(' ');

  // Seuls titre et description sont transmis (jamais nom, email ou identifiant étudiant).
  const userContent = JSON.stringify({
    titre: String(titre || '').trim(),
    description: String(description || '').trim()
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey.trim()}`
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userContent }
        ]
      }),
      signal: controller.signal
    });

    if (!response.ok) {
      return {
        statut: 'echec',
        categorieProposee: null,
        prioriteProposee: null,
        suggestionReponse: '',
        modele: model,
        dateAnalyse: new Date(),
        erreur: `Erreur de l'API IA (HTTP ${response.status}).`
      };
    }

    const data = await response.json();
    const rawContent = data?.choices?.[0]?.message?.content;

    if (!rawContent || typeof rawContent !== 'string') {
      return {
        statut: 'echec',
        categorieProposee: null,
        prioriteProposee: null,
        suggestionReponse: '',
        modele: model,
        dateAnalyse: new Date(),
        erreur: "Réponse de l'API IA vide ou dans un format inattendu."
      };
    }

    let parsed;
    try {
      parsed = JSON.parse(stripMarkdownFences(rawContent));
    } catch {
      return {
        statut: 'echec',
        categorieProposee: null,
        prioriteProposee: null,
        suggestionReponse: '',
        modele: model,
        dateAnalyse: new Date(),
        erreur: "La réponse de l'API IA n'est pas un JSON valide."
      };
    }

    const validated = validateAiResult(parsed);
    if (!validated.valid) {
      return {
        statut: 'echec',
        categorieProposee: null,
        prioriteProposee: null,
        suggestionReponse: '',
        modele: model,
        dateAnalyse: new Date(),
        erreur: "Les valeurs retournées par l'IA ne correspondent pas aux listes autorisées."
      };
    }

    return {
      statut: 'ok',
      categorieProposee: validated.categorieProposee,
      prioriteProposee: validated.prioriteProposee,
      suggestionReponse: validated.suggestionReponse,
      modele: model,
      dateAnalyse: new Date(),
      erreur: ''
    };
  } catch (error) {
    const isAbort = error && error.name === 'AbortError';
    return {
      statut: 'echec',
      categorieProposee: null,
      prioriteProposee: null,
      suggestionReponse: '',
      modele: model,
      dateAnalyse: new Date(),
      erreur: isAbort
        ? `Délai d'attente dépassé lors de l'appel à l'API IA (${timeoutMs} ms).`
        : "Impossible de contacter l'API IA."
    };
  } finally {
    clearTimeout(timer);
  }
};

module.exports = {
  analyzeReclamation,
  validateAiResult
};
