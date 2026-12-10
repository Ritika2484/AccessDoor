import { Suspense, useEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router';
import Footer from '../components/Footer.jsx';
import Navbar from '../components/Navbar.jsx';

const pageTitles = {
  '/': 'Accessibility Without Barriers',
  '/explore': 'Explore places',
  '/contribute': 'Contribute a place',
  '/sign-in': 'Sign in',
};

export default function SiteLayout() {
  const { pathname, hash } = useLocation();
  const previousPath = useRef(pathname);
  const mainRef = useRef(null);

  useEffect(() => {
    document.title = `${pageTitles[pathname] ?? 'Page not found'} | AccessAble`;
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
