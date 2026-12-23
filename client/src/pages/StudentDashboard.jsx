import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../api';
import { useAuth } from '../context/AuthContext';
import { CATEGORIES, PRIORITES, formatDate } from '../constants';
import { PriorityBadge, StatusBadge } from '../components/StatusBadge';

const INITIAL_FORM = {
  titre: '',
  description: '',
  categorie: 'Notes',
  priorite: 'Moyenne'
};

const PAGE_SIZE = 10;

export default function StudentDashboard() {
  const { user } = useAuth();
  const [reclamations, setReclamations] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false
  });
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [form, setForm] = useState(INITIAL_FORM);
  const [formError, setFormError] = useState('');
  const [formDetails, setFormDetails] = useState(null);
  const [formSuccess, setFormSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [deletingId, setDeletingId] = useState(null);

  const fetchReclamations = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(PAGE_SIZE)
      });
      if (search.trim()) params.set('search', search.trim());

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
    } catch (err) {
      setLoadError(err.message || 'Impossible de charger vos réclamations.');
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    fetchReclamations();
  }, [fetchReclamations]);

  const stats = useMemo(() => {
    const counts = { total: pagination.total, attente: 0, cours: 0, resolue: 0 };
    for (const r of reclamations) {
      if (r.statut === 'En attente') counts.attente += 1;
      else if (r.statut === 'En cours') counts.cours += 1;
      else if (r.statut === 'Résolue') counts.resolue += 1;
    }
    return counts;
  }, [reclamations, pagination.total]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');
    setFormDetails(null);
    setFormSuccess('');
    setSubmitting(true);

    try {
      await apiRequest('/api/reclamations', {
        method: 'POST',
        body: JSON.stringify({
          titre: form.titre.trim(),
          description: form.description.trim(),
          categorie: form.categorie,
          priorite: form.priorite
        })
      });
      setForm(INITIAL_FORM);
      setFormSuccess('Votre réclamation a bien été envoyée.');
      if (page !== 1) {
        setPage(1);
      } else {
        await fetchReclamations();
      }
    } catch (err) {
      setFormError(err.message || "Erreur lors de l'envoi.");
      setFormDetails(err.details);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Voulez-vous vraiment supprimer cette réclamation ?')) {
      return;
    }
    setDeletingId(id);
    setLoadError('');
    try {
      await apiRequest(`/api/reclamations/${id}`, { method: 'DELETE' });
      await fetchReclamations();
    } catch (err) {
      setLoadError(err.message || 'Impossible de supprimer la réclamation.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <main className="container">
      <div className="page-header">
        <div>
          <h1>Espace étudiant</h1>
          <p>
            Bienvenue, <strong>{user?.nom}</strong>. Déposez une nouvelle
            réclamation et suivez son avancement.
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
      </section>

      <div className="student-layout">
        <section className="card">
          <h2>Nouvelle réclamation</h2>

          {formError && (
            <div className="alert alert-error">
              <div>{formError}</div>
              {formDetails && formDetails.length > 0 && (
                <ul>
                  {formDetails.map((d) => (
                    <li key={d.field}>{d.message}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {formSuccess && (
            <div className="alert alert-success">{formSuccess}</div>
          )}

          <form className="form-stack" onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="rec-titre">Titre</label>
              <input
                id="rec-titre"
                name="titre"
                type="text"
                value={form.titre}
                onChange={handleChange}
                placeholder="Ex : Erreur de saisie en mathématiques"
                required
                minLength={3}
                maxLength={150}
              />
            </div>

            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="rec-categorie">Catégorie</label>
                <select
                  id="rec-categorie"
                  name="categorie"
                  value={form.categorie}
                  onChange={handleChange}
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="rec-priorite">Priorité</label>
                <select
                  id="rec-priorite"
                  name="priorite"
                  value={form.priorite}
                  onChange={handleChange}
                >
                  {PRIORITES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="field">
              <label htmlFor="rec-description">Description</label>
              <textarea
                id="rec-description"
                name="description"
                value={form.description}
                onChange={handleChange}
                placeholder="Décrivez votre problème en détail (au moins 10 caractères)…"
                required
                minLength={10}
                maxLength={2000}
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-block"
              disabled={submitting}
            >
              {submitting ? 'Envoi en cours…' : 'Envoyer la réclamation'}
            </button>
          </form>
        </section>

        <section>
          <div className="page-header" style={{ marginBottom: '0.9rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.15rem' }}>
              Mes réclamations ({pagination.total})
            </h2>
            <div className="field" style={{ minWidth: '220px' }}>
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Rechercher…"
                aria-label="Rechercher une réclamation"
              />
            </div>
          </div>

          {loadError && <div className="alert alert-error">{loadError}</div>}

          {loading ? (
            <div className="card empty-state">
              <p>Chargement de vos réclamations…</p>
            </div>
          ) : reclamations.length === 0 ? (
            <div className="card empty-state">
              <h3>Aucune réclamation trouvée</h3>
              <p>
                {search.trim()
                  ? 'Aucun résultat ne correspond à votre recherche.'
                  : 'Utilisez le formulaire ci-contre pour soumettre votre première demande.'}
              </p>
            </div>
          ) : (
            <>
              <div className="reclamations-list">
                {reclamations.map((rec) => (
                  <article key={rec._id} className="rec-card">
                    <div className="rec-top">
                      <div>
                        <h3 className="rec-title">{rec.titre}</h3>
                        <div className="rec-meta">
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

                    {rec.reponse && (
                      <div className="rec-response">
                        <span className="rec-response-label">
                          Réponse de l&apos;administration
                        </span>
                        {rec.reponse}
                      </div>
                    )}

                    <div className="rec-actions">
                      <button
                        type="button"
                        className="btn btn-danger-outline btn-sm"
                        onClick={() => handleDelete(rec._id)}
                        disabled={deletingId === rec._id}
                      >
                        {deletingId === rec._id ? 'Suppression…' : 'Supprimer'}
                      </button>
                    </div>
                  </article>
                ))}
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
                    Page {pagination.page} / {pagination.totalPages}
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
        </section>
      </div>
    </main>
  );
}
