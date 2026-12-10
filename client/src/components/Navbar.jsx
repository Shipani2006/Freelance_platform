import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to="/" className="brand">FreelanceHub</Link>
        <nav>
          <NavLink to="/jobs">Find Work</NavLink>
          <NavLink to="/freelancers">Find Talent</NavLink>
          {user ? (
            <>
              <NavLink to="/dashboard">Dashboard</NavLink>
              <NavLink to="/messages">Messages</NavLink>
              <NavLink to="/notifications">Notifications</NavLink>
              <button type="button" className="btn-link" onClick={logout}>Logout</button>
            </>
          ) : (
            <>
              <NavLink to="/login">Login</NavLink>
              <NavLink to="/register" className="btn">Sign up</NavLink>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
