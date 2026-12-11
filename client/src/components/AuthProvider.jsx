import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { ApiError, apiRequest } from '../services/api.js';
import { requestedPath } from '../services/authNavigation.js';
import { AuthContext } from '../services/useAuth.js';

function tokenExpiration(token) {
  try {
    const payload = token
      .split('.')[1]
      .replaceAll('-', '+')
      .replaceAll('_', '/');
    const expiresAt = JSON.parse(atob(payload)).exp * 1000;
    return Number.isSafeInteger(expiresAt) ? expiresAt : 0;
  } catch {
    return 0;
  }
}

export default function AuthProvider({ children }) {
  const [account, setAccount] = useState({
    user: null,
    expiresAt: null,
    notice: null,
  });
  const sessionRef = useRef(null);
  const profileRevision = useRef(0);
  const navigate = useNavigate();
  const returnTo = requestedPath(useLocation());

  const setSession = useCallback((session, notice) => {
    sessionRef.current = session;
    setAccount({
      user: session?.user ?? null,
      expiresAt: session?.expiresAt ?? null,
      notice,
    });
  }, []);

  const expireSession = useCallback(
    (token) => {
      if (sessionRef.current?.accessToken !== token) return;

      setSession(null, 'expired');
      navigate('/sign-in', { replace: true, state: { from: returnTo } });
    },
    [navigate, returnTo, setSession],
  );

  useEffect(() => {
    const session = sessionRef.current;
    if (!session || !account.expiresAt) return;

    const checkExpiration = () => {
      if (Date.now() >= session.expiresAt) expireSession(session.accessToken);
    };
    const timer = window.setTimeout(
      checkExpiration,
      Math.max(0, session.expiresAt - Date.now()),
    );
    document.addEventListener('visibilitychange', checkExpiration);

    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', checkExpiration);
    };
  }, [account.expiresAt, expireSession]);

  async function authenticate(mode, credentials, signal) {
    const { accessToken, user } = await apiRequest(`/auth/${mode}`, {
      body: credentials,
      signal,
    });
    const expiresAt = tokenExpiration(accessToken);

    signal?.throwIfAborted();
    if (!user || expiresAt <= Date.now()) {
      throw new ApiError('Your session ended. Sign in to continue.', 401);
    }
    setSession(
      { accessToken, expiresAt, user },
      mode === 'register' ? 'registered' : 'signed-in',
    );
  }

  const request = useCallback(
    async (path, options = {}) => {
      const session = sessionRef.current;
      if (!session || session.expiresAt <= Date.now()) {
        if (session) expireSession(session.accessToken);
        throw new ApiError('Sign in to continue.', 401);
      }

      try {
        return await apiRequest(path, {
          ...options,
          token: session.accessToken,
        });
      } catch (error) {
        if (error.status === 401) expireSession(session.accessToken);
        throw error;
      }
    },
    [expireSession],
  );

  const syncProfile = useCallback(
    async (path, options) => {
      const session = sessionRef.current;
      const revision = ++profileRevision.current;
      const { user } = await request(path, options);

      if (
        sessionRef.current?.accessToken === session?.accessToken &&
        profileRevision.current === revision &&
        !options.signal?.aborted
      ) {
        sessionRef.current = { ...session, user };
        setAccount((account) => ({ ...account, user }));
      }
      return user;
    },
    [request],
  );
  const refreshProfile = useCallback(
    (signal) => syncProfile('/me', { signal }),
    [syncProfile],
  );

  function savePreferences(accessibilityPreferences) {
    return syncProfile('/auth/me/preferences', {
      method: 'PATCH',
      body: { accessibilityPreferences },
    });
  }

  function signOut() {
    setSession(null, 'signed-out');
    navigate('/sign-in', { replace: true });
  }

  return (
    <AuthContext.Provider
      value={{
        user: account.user,
        notice: account.notice,
        authenticate,
        request,
        refreshProfile,
        savePreferences,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
