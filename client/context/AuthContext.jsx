import { createContext, useContext, useState, useEffect } from 'react';
import api from '../src/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/auth/me')
      .then(r => setUser(r.data.user))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  const login = async (identifier, password) => {
    const r = await api.post('/auth/login', { identifier, password });
    if (r.data.user) setUser(r.data.user);
    return r.data;
  };

  const verify2fa = async (challengeToken, code) => {
    const r = await api.post('/auth/2fa/verify', { challengeToken, code });
    setUser(r.data.user);
    return r.data;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setUser(null);
    }
  };

  const hasRole = (...roles) => Boolean(user && roles.includes(user.role));

  return (
    <AuthContext.Provider value={{ user, loading, login, verify2fa, logout, hasRole }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}
