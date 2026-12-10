import { lazy } from 'react';
import { MotionConfig } from 'framer-motion';
import { Route, Routes } from 'react-router';
import AuthProvider from './components/AuthProvider.jsx';
import Button from './components/ui/Button.jsx';
import SiteLayout from './layouts/SiteLayout.jsx';
import HomePage from './pages/HomePage.jsx';

const ContributePage = lazy(() => import('./pages/ContributePage.jsx'));
const ExplorePage = lazy(() => import('./pages/ExplorePage.jsx'));
const SignInPage = lazy(() => import('./pages/SignInPage.jsx'));

function NotFoundPage() {
  return (
    <section className="section subpage">
      <div className="container page-heading">
        <h1>Page not found</h1>
        <Button to="/">Go to homepage</Button>
      </div>
    </section>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <MotionConfig reducedMotion="user">
        <Routes>
          <Route element={<SiteLayout />}>
            <Route index element={<HomePage />} />
            <Route path="explore" element={<ExplorePage />} />
            <Route path="contribute" element={<ContributePage />} />
            <Route path="sign-in" element={<SignInPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </MotionConfig>
    </AuthProvider>
  );
}
