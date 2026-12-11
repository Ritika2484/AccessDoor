import { Suspense, useEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router';
import Footer from '../components/Footer.jsx';
import Navbar from '../components/Navbar.jsx';
import { useAuth } from '../services/useAuth.js';

const pageTitles = {
  '/': 'Your World, Accessible. Navigate with Freedom.',
  '/explore': 'Explore places',
  '/contribute': 'Contribute a place',
  '/sign-in': 'Sign in',
  '/register': 'Create an account',
  '/profile': 'Your profile',
  '/saved-places': 'Saved places',
  '/my-submissions': 'My submissions',
  '/admin/submissions': 'Moderation queue',
};

export default function SiteLayout() {
  const { notice } = useAuth();
  const { pathname, hash } = useLocation();
  const previousPath = useRef(pathname);
  const mainRef = useRef(null);

  useEffect(() => {
    const title =
      pageTitles[pathname] ??
      (/^\/places\/[^/]+\/?$/.test(pathname)
        ? 'Place details'
        : 'Page not found');
    document.title = `${title} | AccessAble`;
    if (hash) {
      const target = document.getElementById(hash.slice(1));
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: 'start' });
    } else if (pathname !== previousPath.current) {
      window.scrollTo({ top: 0, behavior: 'instant' });
      mainRef.current.focus({ preventScroll: true });
    }
    previousPath.current = pathname;
  }, [pathname, hash]);

  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <Navbar />
      <p className="sr-only" role="status">
        {notice === 'registered'
          ? 'Account created. You are signed in.'
          : notice === 'signed-in'
            ? 'You are signed in.'
            : ''}
      </p>
      <main ref={mainRef} id="main-content" tabIndex={-1}>
        <Suspense
          fallback={
            <p className="container section" role="status">
              Loading page…
            </p>
          }
        >
          <Outlet />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
