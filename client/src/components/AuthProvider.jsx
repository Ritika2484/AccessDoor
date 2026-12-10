import { useState } from 'react';
import { AuthContext } from '../services/useAuth.js';

export default function AuthProvider({ children }) {
  const [session, setSession] = useState(null);

  return (
    <AuthContext.Provider
      value={{ session, signIn: setSession, signOut: () => setSession(null) }}
    >
      {children}
    </AuthContext.Provider>
  );
}
