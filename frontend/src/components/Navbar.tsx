import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext.tsx";

export default function Navbar() {
  const { user, isEditor, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const isHome = location.pathname === "/dashboard" || location.pathname === "/";
  const isResources = location.pathname.startsWith("/resources");

  async function handleLogout() {
    if (!window.confirm("Vrei să te deconectezi?")) return;
    await logout();
    navigate("/login", { replace: true });
  }

  return (
    <header className="top-navbar">
      <div className="top-navbar-inner">
        <Link className="nav-brand" to="/dashboard">
          <span className="nav-brand-box" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <rect x="4" y="4" width="7" height="7" rx="1.5" />
              <rect x="13" y="4" width="7" height="7" rx="1.5" />
              <rect x="4" y="13" width="7" height="7" rx="1.5" />
              <rect x="13" y="13" width="7" height="7" rx="1.5" />
            </svg>
          </span>
          <span>Research Resource Manager</span>
        </Link>

        <div className="nav-right">
          <nav className="nav-links" aria-label="Navigare principală">
            <Link className={`nav-item${isHome ? " is-active" : ""}`} to="/dashboard">
              Acasă
            </Link>
            <Link className={`nav-item${isResources ? " is-active" : ""}`} to="/resources">
              Resurse
            </Link>
          </nav>

          {isEditor && (
            <Link className="btn btn-primary btn-sm" to="/resources/new">
              + Adaugă resursă
            </Link>
          )}

          {user && (
            <div className="nav-user">
              <span className="nav-user-avatar" aria-hidden="true">
                {user.name.trim().charAt(0).toUpperCase() || "U"}
              </span>
              <span className="nav-user-name">{user.name}</span>
              <button className="nav-logout" type="button" onClick={handleLogout} title="Deconectare">
                Ieșire
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
