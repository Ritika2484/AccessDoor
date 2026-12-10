import { Link } from 'react-router';
import Brand from './Brand.jsx';

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-main">
          <div className="footer-brand">
            <Brand />
            <p>Community knowledge for more accessible everyday places.</p>
          </div>
          <nav className="footer-nav" aria-label="Footer navigation">
            <Link to="/explore">Explore</Link>
            <Link to="/#how-it-works">How It Works</Link>
            <Link to="/contribute">Contribute</Link>
          </nav>
        </div>
        <div className="footer-bottom">
          <p>© {new Date().getFullYear()} AccessAble</p>
          <p>Accessibility details are based on community observations.</p>
        </div>
      </div>
    </footer>
  );
}
