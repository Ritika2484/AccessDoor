import { Navigate, Outlet, useLocation } from 'react-router';
import { requestedPath } from '../services/authNavigation.js';
import { useAuth } from '../services/useAuth.js';

export default function ProtectedRoute() {
  const { user } = useAuth();
  const location = useLocation();

  return user ? (
    <Outlet />
  ) : (
    <Navigate to="/sign-in" replace state={{ from: requestedPath(location) }} />
  );
}
