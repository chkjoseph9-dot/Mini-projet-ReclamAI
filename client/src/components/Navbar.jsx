import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const homePath = user
    ? user.role === 'admin'
      ? '/admin'
      : '/etudiant'
    : '/login';

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to={homePath} className="brand">
          <span className="brand-mark">R</span>
          <span className="brand-text">ReclamAI</span>
        </Link>

        {user && (
          <div className="navbar-actions">
            <div className="user-chip">
              <span className="user-name">{user.nom}</span>
              <span className={`role-badge role-${user.role}`}>
                {user.role === 'admin' ? 'Admin' : 'Étudiant'}
              </span>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleLogout}
            >
              Déconnexion
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
