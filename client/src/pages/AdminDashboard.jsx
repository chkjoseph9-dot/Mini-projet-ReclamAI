import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../api';
import { CATEGORIES, PRIORITES, STATUTS, formatDate } from '../constants';
import { PriorityBadge, StatusBadge } from '../components/StatusBadge';

const EMPTY_FILTERS = {
  search: '',
  statut: '',
  categorie: '',
  priorite: ''
};

export default function AdminDashboard() {
  const [reclamations, setReclamations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [drafts, setDrafts] = useState({});
  const [savingId, setSavingId] = useState(null);
  const [cardFeedback, setCardFeedback] = useState({});

  const fetchReclamations = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (filters.statut) params.set('statut', filters.statut);
      if (filters.categorie) params.set('categorie', filters.categorie);
      if (filters.priorite) params.set('priorite', filters.priorite);

      const query = params.toString();
      const data = await apiRequest(
        `/api/reclamations${query ? `?${query}` : ''}`
      );
      setReclamations(data);

      const nextDrafts = {};
      for (const rec of data) {
        nextDrafts[rec._id] = {
          statut: rec.statut,
          categorie: rec.categorie,
          priorite: rec.priorite,
          reponse: rec.reponse || ''
        };
      }
      setDrafts(nextDrafts);
    } catch (err) {
      setError(err.message || 'Impossible de charger les réclamations.');
    } finally {
      setLoading(false);
    }
  }, [filters.statut, filters.categorie, filters.priorite]);

  useEffect(() => {
    fetchReclamations();
  }, [fetchReclamations]);

  const filteredReclamations = useMemo(() => {
    const query = filters.search.trim().toLowerCase();
    if (!query) return reclamations;

    return reclamations.filter((rec) => {
      const titre = (rec.titre || '').toLowerCase();
      const desc = (rec.description || '').toLowerCase();
      const etudiantNom = (rec.etudiant?.nom || '').toLowerCase();
      const etudiantEmail = (rec.etudiant?.email || '').toLowerCase();
      return (
        titre.includes(query) ||
        desc.includes(query) ||
        etudiantNom.includes(query) ||
        etudiantEmail.includes(query)
      );
    });
  }, [reclamations, filters.search]);

  const stats = useMemo(() => {
    const counts = {
      total: reclamations.length,
      attente: 0,
      cours: 0,
      resolue: 0,
      rejetee: 0
    };
    for (const r of reclamations) {
      if (r.statut === 'En attente') counts.attente += 1;
      else if (r.statut === 'En cours') counts.cours += 1;
      else if (r.statut === 'Résolue') counts.resolue += 1;
      else if (r.statut === 'Rejetée') counts.rejetee += 1;
    }
    return counts;
  }, [reclamations]);

  const handleFilterChange = (event) => {
    const { name, value } = event.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
  };

  const resetFilters = () => {
    setFilters(EMPTY_FILTERS);
  };

  const handleDraftChange = (id, field, value) => {
    setDrafts((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        [field]: value
      }
    }));
    setCardFeedback((prev) => {
      if (!prev[id]) return prev;
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
  };

  const handleSave = async (id) => {
    const draft = drafts[id];
    if (!draft) return;

    setSavingId(id);
    setCardFeedback((prev) => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });

    try {
      const updated = await apiRequest(`/api/reclamations/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          statut: draft.statut,
          categorie: draft.categorie,
          priorite: draft.priorite,
          reponse: draft.reponse.trim()
        })
      });

      setReclamations((prev) =>
        prev.map((rec) => (rec._id === id ? updated : rec))
      );
      setDrafts((prev) => ({
        ...prev,
        [id]: {
          statut: updated.statut,
          categorie: updated.categorie,
          priorite: updated.priorite,
          reponse: updated.reponse || ''
        }
      }));
      setCardFeedback((prev) => ({
        ...prev,
        [id]: { type: 'success', message: 'Modifications enregistrées.' }
      }));
    } catch (err) {
      setCardFeedback((prev) => ({
        ...prev,
        [id]: {
          type: 'error',
          message: err.message || 'Erreur lors de la mise à jour.'
        }
      }));
    } finally {
      setSavingId(null);
    }
  };

  return (
    <main className="container">
      <div className="page-header">
        <div>
          <h1>Espace administration</h1>
          <p>
            Filtrez les réclamations étudiantes, répondez et mettez à jour leur
            statut.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={fetchReclamations}
          disabled={loading}
        >
          Actualiser
        </button>
      </div>

      <section className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Total affiché</div>
          <div className="stat-value">{stats.total}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">En attente</div>
          <div className="stat-value">{stats.attente}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">En cours</div>
          <div className="stat-value">{stats.cours}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Résolues</div>
          <div className="stat-value">{stats.resolue}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Rejetées</div>
          <div className="stat-value">{stats.rejetee}</div>
        </div>
      </section>

      <section className="card" style={{ marginBottom: '1.5rem' }}>
        <div className="filters-bar" style={{ marginBottom: 0 }}>
          <div className="field">
            <label htmlFor="filter-search">Recherche</label>
            <input
              id="filter-search"
              name="search"
              type="text"
              value={filters.search}
              onChange={handleFilterChange}
              placeholder="Titre, description, étudiant…"
            />
          </div>

          <div className="field">
            <label htmlFor="filter-statut">Statut</label>
            <select
              id="filter-statut"
              name="statut"
              value={filters.statut}
              onChange={handleFilterChange}
            >
              <option value="">Tous</option>
              {STATUTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="filter-categorie">Catégorie</label>
            <select
              id="filter-categorie"
              name="categorie"
              value={filters.categorie}
              onChange={handleFilterChange}
            >
              <option value="">Toutes</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="filter-priorite">Priorité</label>
            <select
              id="filter-priorite"
              name="priorite"
              value={filters.priorite}
              onChange={handleFilterChange}
            >
              <option value="">Toutes</option>
              {PRIORITES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={resetFilters}
          >
            Réinitialiser
          </button>
        </div>
      </section>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="card empty-state">
          <p>Chargement des réclamations…</p>
        </div>
      ) : filteredReclamations.length === 0 ? (
        <div className="card empty-state">
          <h3>Aucune réclamation trouvée</h3>
          <p>Essayez de modifier ou réinitialiser vos filtres de recherche.</p>
        </div>
      ) : (
        <div className="reclamations-list">
          {filteredReclamations.map((rec) => {
            const draft = drafts[rec._id] || {
              statut: rec.statut,
              categorie: rec.categorie,
              priorite: rec.priorite,
              reponse: rec.reponse || ''
            };
            const feedback = cardFeedback[rec._id];
            const isDirty =
              draft.statut !== rec.statut ||
              draft.categorie !== rec.categorie ||
              draft.priorite !== rec.priorite ||
              draft.reponse !== (rec.reponse || '');
            const ai = rec.analyseIA;

            return (
              <article key={rec._id} className="rec-card">
                <div className="rec-top">
                  <div>
                    <h3 className="rec-title">{rec.titre}</h3>
                    <div className="rec-meta">
                      <span>
                        Étudiant :{' '}
                        <strong>{rec.etudiant?.nom || 'Inconnu'}</strong>
                        {rec.etudiant?.email ? ` (${rec.etudiant.email})` : ''}
                      </span>
                      <span>Catégorie : {rec.categorie}</span>
                      <span>Déposée le {formatDate(rec.date)}</span>
                    </div>
                  </div>
                  <div className="rec-badges">
                    <PriorityBadge value={rec.priorite} />
                    <StatusBadge value={rec.statut} />
                  </div>
                </div>

                <p className="rec-description">{rec.description}</p>

                {ai && (
                  <div className={`ai-box ai-box-${ai.statut || 'ignoree'}`}>
                    <div className="ai-box-header">
                      <span className="ai-box-title">
                        Analyse IA (visible uniquement par l&apos;admin)
                      </span>
                      <span className="ai-box-status">
                        {ai.statut === 'ok'
                          ? 'Suggestion prête'
                          : ai.statut === 'echec'
                          ? 'Échec IA'
                          : 'IA non configurée'}
                      </span>
                    </div>

                    {ai.statut === 'ok' ? (
                      <>
                        <div className="ai-proposals">
                          {ai.categorieProposee && (
                            <span>
                              Catégorie proposée :{' '}
                              <strong>{ai.categorieProposee}</strong>
                            </span>
                          )}
                          {ai.prioriteProposee && (
                            <span>
                              Priorité proposée :{' '}
                              <strong>{ai.prioriteProposee}</strong>
                            </span>
                          )}
                        </div>

                        {ai.suggestionReponse && (
                          <p className="ai-suggestion-text">
                            {ai.suggestionReponse}
                          </p>
                        )}

                        <div className="ai-actions">
                          {ai.suggestionReponse && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() =>
                                handleDraftChange(
                                  rec._id,
                                  'reponse',
                                  ai.suggestionReponse
                                )
                              }
                            >
                              Utiliser comme brouillon de réponse
                            </button>
                          )}
                          {(ai.categorieProposee || ai.prioriteProposee) && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => {
                                if (ai.categorieProposee) {
                                  handleDraftChange(
                                    rec._id,
                                    'categorie',
                                    ai.categorieProposee
                                  );
                                }
                                if (ai.prioriteProposee) {
                                  handleDraftChange(
                                    rec._id,
                                    'priorite',
                                    ai.prioriteProposee
                                  );
                                }
                              }}
                            >
                              Appliquer catégorie / priorité
                            </button>
                          )}
                        </div>
                      </>
                    ) : (
                      <p className="ai-error-note">
                        {ai.erreur ||
                          "Aucune suggestion IA n'a pu être générée pour cette réclamation."}
                      </p>
                    )}
                  </div>
                )}

                <div className="admin-editor">
                  {feedback && (
                    <div
                      className={`alert ${
                        feedback.type === 'success'
                          ? 'alert-success'
                          : 'alert-error'
                      }`}
                      style={{ marginBottom: 0 }}
                    >
                      {feedback.message}
                    </div>
                  )}

                  <div className="field">
                    <label htmlFor={`reponse-${rec._id}`}>
                      Réponse de l&apos;administration (relue et validée avant
                      envoi)
                    </label>
                    <textarea
                      id={`reponse-${rec._id}`}
                      value={draft.reponse}
                      onChange={(e) =>
                        handleDraftChange(rec._id, 'reponse', e.target.value)
                      }
                      placeholder="Rédigez ou corrigez la réponse avant de la valider pour l'étudiant…"
                      maxLength={2000}
                    />
                  </div>

                  <div className="admin-editor-row">
                    <div className="field">
                      <label htmlFor={`categorie-${rec._id}`}>Catégorie</label>
                      <select
                        id={`categorie-${rec._id}`}
                        value={draft.categorie}
                        onChange={(e) =>
                          handleDraftChange(
                            rec._id,
                            'categorie',
                            e.target.value
                          )
                        }
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="field">
                      <label htmlFor={`priorite-${rec._id}`}>Priorité</label>
                      <select
                        id={`priorite-${rec._id}`}
                        value={draft.priorite}
                        onChange={(e) =>
                          handleDraftChange(rec._id, 'priorite', e.target.value)
                        }
                      >
                        {PRIORITES.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="field">
                      <label htmlFor={`statut-${rec._id}`}>Statut</label>
                      <select
                        id={`statut-${rec._id}`}
                        value={draft.statut}
                        onChange={(e) =>
                          handleDraftChange(rec._id, 'statut', e.target.value)
                        }
                      >
                        {STATUTS.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => handleSave(rec._id)}
                      disabled={savingId === rec._id || !isDirty}
                    >
                      {savingId === rec._id
                        ? 'Enregistrement…'
                        : 'Enregistrer et valider'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
