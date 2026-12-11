import { useRef, useState } from 'react';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import { Link, NavLink } from 'react-router';
import { useAuth } from '../services/useAuth.js';
import Brand from './Brand.jsx';
import Button from './ui/Button.jsx';

export default function Navbar() {
  const { user, signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef(null);
  const closeMenu = () => setMenuOpen(false);

  function onMenuKey(event) {
    if (event.key === 'Escape' && menuOpen) {
      closeMenu();
      menuButton.current.focus();
    }
  }

  return (
    <header className="site-header" onKeyDown={onMenuKey}>
      <div className="container nav-layout">
        <Brand onClick={closeMenu} />
        <button
          ref={menuButton}
          type="button"
          className="icon-button menu-toggle"
          aria-controls="main-navigation"
          aria-expanded={menuOpen}
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          {menuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
        <nav
          id="main-navigation"
          className={`main-nav ${menuOpen ? 'is-open' : ''}`}
          aria-label="Main navigation"
        >
          <div className="nav-links">
            <NavLink to="/explore" onClick={closeMenu}>
              Explore
            </NavLink>
            <Link to="/#how-it-works" onClick={closeMenu}>
              How It Works
            </Link>
            <NavLink to="/contribute" onClick={closeMenu}>
              Contribute
            </NavLink>
            {user && (
              <NavLink to="/profile" onClick={closeMenu}>
                Profile
              </NavLink>
            )}
            {user?.role === 'admin' && (
              <NavLink to="/admin/submissions" onClick={closeMenu}>
                Moderation
              </NavLink>
            )}
          </div>
          {user ? (
            <Button
              variant="secondary"
              onClick={() => {
                signOut();
                closeMenu();
              }}
            >
              Sign Out
            </Button>
          ) : (
            <Button to="/sign-in" variant="secondary" onClick={closeMenu}>
              Sign In <ArrowUpRight size={16} aria-hidden="true" />
            </Button>
          )}
        </nav>
      </div>
    </header>
  );
}
