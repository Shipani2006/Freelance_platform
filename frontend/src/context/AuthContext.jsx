import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { TOKEN_KEY, setUnauthorizedHandler } from '../services/api.js';
import { authService } from '../services/authService.js';

const AuthContext = createContext(null);

/** Where each role lands after login. */
export const homeFor = (user) => {
  if (!user) return '/login';
  if (user.role === 'admin') return '/admin';
  if (!user.profileCompleted) return user.role === 'client' ? '/client/profile?setup=1' : '/freelancer/profile/edit?setup=1';
  return user.role === 'client' ? '/client/dashboard' : '/freelancer/dashboard';
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const clear = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(clear);
    if (!localStorage.getItem(TOKEN_KEY)) {
      setLoading(false);
      return;
    }
    authService.me()
      .then((d) => setUser(d.user))
      .catch(clear)
      .finally(() => setLoading(false));
  }, [clear]);

  const startSession = useCallback((data) => {
    localStorage.setItem(TOKEN_KEY, data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const login = useCallback(async (email, password) => startSession(await authService.login(email, password)), [startSession]);

  const register = useCallback(async (payload) => {
    const data = await authService.register(payload);
    return data.token ? startSession(data) : data;
  }, [startSession]);

  const logout = useCallback(async () => {
    try { await authService.logout(); } catch { /* token may already be invalid */ }
    clear();
  }, [clear]);

  const refreshUser = useCallback(async () => {
    const d = await authService.me();
    setUser(d.user);
    return d.user;
  }, []);

  const value = useMemo(() => ({ user, loading, login, register, logout, refreshUser, setUser }), [user, loading, login, register, logout, refreshUser]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
