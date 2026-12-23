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

const PAGE_SIZE = 10;

export default function AdminDashboard() {
  const [reclamations, setReclamations] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false
  });
  const [page, setPage] = useState(1);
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
      const params = new URLSearchParams({
        page: String(page),
        limit: String(PAGE_SIZE)
      });
      if (filters.search.trim()) params.set('search', filters.search.trim());
      if (filters.statut) params.set('statut', filters.statut);
      if (filters.categorie) params.set('categorie', filters.categorie);
      if (filters.priorite) params.set('priorite', filters.priorite);

      const response = await apiRequest(`/api/reclamations?${params.toString()}`);
      const items = Array.isArray(response) ? response : response.data || [];
      setReclamations(items);
      if (response && response.pagination) {
        setPagination(response.pagination);
      } else {
        setPagination({
          page: 1,
          limit: PAGE_SIZE,
          total: items.length,
          totalPages: 1,
          hasNextPage: false,
          hasPrevPage: false
        });
      }

      const nextDrafts = {};
      for (const rec of items) {
        nextDrafts[rec._id] = {
          statut: rec.statut,
          reponse: rec.reponse || ''
        };
      }
      setDrafts(nextDrafts);
    } catch (err) {
      setError(err.message || 'Impossible de charger les réclamations.');
    } finally {
      setLoading(false);
    }
  }, [page, filters.search, filters.statut, filters.categorie, filters.priorite]);

  useEffect(() => {
    fetchReclamations();
  }, [fetchReclamations]);

  const stats = useMemo(() => {
    const counts = {
      total: pagination.total,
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
  }, [reclamations, pagination.total]);

  const handleFilterChange = (event) => {
    const { name, value } = event.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
    setPage(1);
  };

  const resetFilters = () => {
    setFilters(EMPTY_FILTERS);
    setPage(1);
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
          <div className="stat-label">Total</div>
          <div className="stat-value">{stats.total}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">En attente (page)</div>
          <div className="stat-value">{stats.attente}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">En cours (page)</div>
          <div className="stat-value">{stats.cours}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Résolues (page)</div>
          <div className="stat-value">{stats.resolue}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Rejetées (page)</div>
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
              type="search"
              value={filters.search}
              onChange={handleFilterChange}
              placeholder="Titre, description, réponse…"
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
      ) : reclamations.length === 0 ? (
        <div className="card empty-state">
          <h3>Aucune réclamation trouvée</h3>
          <p>Essayez de modifier ou réinitialiser vos filtres de recherche.</p>
        </div>
      ) : (
        <>
          <div className="reclamations-list">
            {reclamations.map((rec) => {
              const draft = drafts[rec._id] || {
                statut: rec.statut,
                reponse: rec.reponse || ''
              };
              const feedback = cardFeedback[rec._id];
              const isDirty =
                draft.statut !== rec.statut ||
                draft.reponse !== (rec.reponse || '');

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

                  {rec.analyseIA?.suggestionReponse && (
                    <div className="rec-response">
                      <span className="rec-response-label">
                        Suggestion IA (à relire avant envoi)
                      </span>
                      <div>{rec.analyseIA.suggestionReponse}</div>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ marginTop: '0.5rem' }}
                        onClick={() =>
                          handleDraftChange(
                            rec._id,
                            'reponse',
                            rec.analyseIA.suggestionReponse
                          )
                        }
                      >
                        Utiliser ce brouillon
                      </button>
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
                        Réponse de l&apos;administration
                      </label>
                      <textarea
                        id={`reponse-${rec._id}`}
                        value={draft.reponse}
                        onChange={(e) =>
                          handleDraftChange(rec._id, 'reponse', e.target.value)
                        }
                        placeholder="Rédigez une réponse claire pour l'étudiant…"
                        maxLength={2000}
                      />
                    </div>

                    <div className="admin-editor-row">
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
                          : 'Enregistrer la mise à jour'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {pagination.totalPages > 1 && (
            <div className="pagination">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={!pagination.hasPrevPage}
              >
                Précédent
              </button>
              <span className="pagination-info">
                Page {pagination.page} / {pagination.totalPages} ({pagination.total}{' '}
                résultats)
              </span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setPage((p) => p + 1)}
                disabled={!pagination.hasNextPage}
              >
                Suivant
              </button>
            </div>
          )}
        </>
      )}
    </main>
  );
}
