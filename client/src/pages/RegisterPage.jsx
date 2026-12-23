import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function RegisterPage() {
  const { user, loading, register } = useAuth();
  const navigate = useNavigate();

  const [nom, setNom] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [errorDetails, setErrorDetails] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  if (!loading && user) {
    return (
      <Navigate
        to={user.role === 'admin' ? '/admin' : '/etudiant'}
        replace
      />
    );
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setErrorDetails(null);

    if (password !== confirmPassword) {
      setError('Les mots de passe ne correspondent pas.');
      return;
    }

    if (password.length < 6) {
      setError('Le mot de passe doit contenir au moins 6 caractères.');
      return;
    }

    setSubmitting(true);
    try {
      await register(nom.trim(), email.trim(), password);
      navigate('/etudiant', { replace: true });
    } catch (err) {
      setError(err.message || "Erreur lors de l'inscription.");
      setErrorDetails(err.details);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="auth-card">
        <div className="auth-header">
          <h1>Inscription étudiant</h1>
          <p>Créez votre compte pour envoyer et suivre vos réclamations</p>
        </div>

        {error && (
          <div className="alert alert-error">
            <div>{error}</div>
            {errorDetails && errorDetails.length > 0 && (
              <ul>
                {errorDetails.map((item) => (
                  <li key={item.field}>{item.message}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        <form className="form-stack" onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="register-nom">Nom complet</label>
            <input
              id="register-nom"
              type="text"
              value={nom}
              onChange={(e) => setNom(e.target.value)}
              placeholder="Amina Benali"
              autoComplete="name"
              required
              minLength={2}
            />
          </div>

          <div className="field">
            <label htmlFor="register-email">Adresse email</label>
            <input
              id="register-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="amina@universite.edu"
              autoComplete="email"
              required
            />
          </div>

          <div className="field">
            <label htmlFor="register-password">Mot de passe</label>
            <input
              id="register-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Au moins 6 caractères"
              autoComplete="new-password"
              required
              minLength={6}
            />
          </div>

          <div className="field">
            <label htmlFor="register-confirm">Confirmer le mot de passe</label>
            <input
              id="register-confirm"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Répétez le mot de passe"
              autoComplete="new-password"
              required
              minLength={6}
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-block"
            disabled={submitting}
          >
            {submitting ? 'Création du compte…' : "S'inscrire"}
          </button>
        </form>

        <div className="auth-footer">
          Déjà inscrit ? <Link to="/login">Se connecter</Link>
        </div>
      </div>
    </div>
  );
}
