import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, setUnauthorizedHandler, tokenStore } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [home, setHome] = useState('/login');
  const [loading, setLoading] = useState(!!tokenStore.get());

  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
    setHome('/login');
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
  }, [logout]);

  // Restore the session from a stored token.
  useEffect(() => {
    if (!tokenStore.get()) return;
    api
      .me()
      .then((r) => {
        setUser(r.user);
        setHome(r.redirectTo);
      })
      .catch(() => tokenStore.clear())
      .finally(() => setLoading(false));
  }, []);

  // `redirectTo` comes from the server, which decides the landing page for each role.
  const start = useCallback((r) => {
    tokenStore.set(r.token);
    setHome(r.redirectTo);
    setUser(r.user);
    return r;
  }, []);

  const login = useCallback(async (body) => start(await api.login(body)), [start]);
  const register = useCallback(async (body) => start(await api.register(body)), [start]);

  return (
    <AuthContext.Provider value={{ user, home, loading, login, register, logout }}>{children}</AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
