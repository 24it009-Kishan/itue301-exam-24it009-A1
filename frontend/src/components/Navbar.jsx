import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { LogOut, Menu, PackagePlus, ShieldCheck, Truck, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import logo from '../assets/logo.svg';

const Navbar = () => {
  const { customer, role, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (!isAuthenticated) {
    return null;
  }

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="navbar">
      <div className="navbar-inner container">
        <NavLink to="/my-parcels" className="brand" onClick={() => setMobileOpen(false)}>
          <img src={logo} alt="SwiftParcel logo" className="brand-logo" />
          <div className="brand-text">
            <span className="brand-name">SwiftParcel</span>
            <span className="brand-tag">Courier &amp; Logistics</span>
          </div>
        </NavLink>

        <button
          type="button"
          className="mobile-menu-btn"
          aria-label="Toggle navigation"
          onClick={() => setMobileOpen((prev) => !prev)}
        >
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>

        <nav className={`nav-links ${mobileOpen ? 'nav-links-open' : ''}`}>
          <NavLink
            to="/book-parcel"
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            onClick={() => setMobileOpen(false)}
          >
            <PackagePlus size={17} />
            <span>Book Parcel</span>
          </NavLink>

          <NavLink
            to="/my-parcels"
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            onClick={() => setMobileOpen(false)}
          >
            <Truck size={17} />
            <span>My Parcels</span>
          </NavLink>

          {role === 'agent' && (
            <NavLink
              to="/agent"
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              onClick={() => setMobileOpen(false)}
            >
              <ShieldCheck size={17} />
              <span>Agent Panel</span>
            </NavLink>
          )}
        </nav>

        <div className={`nav-user ${mobileOpen ? 'nav-user-open' : ''}`}>
          <div className="user-pill">
            <span className="user-name">{customer?.name}</span>
            <span className={`role-badge role-${role}`}>{role}</span>
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={handleLogout}>
            <LogOut size={15} />
            <span>Logout</span>
          </button>
        </div>
      </div>
    </header>
  );
};

export default Navbar;
