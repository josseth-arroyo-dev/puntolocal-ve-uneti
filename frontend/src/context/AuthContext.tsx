import { ReactNode, useCallback, useEffect, useState } from 'react';
import { authApi } from '../services/auth.api';
import { exchangeRatesApi } from '../services/exchangeRates.api';
import {
  getStoredToken,
  setStoredToken,
  setUnauthorizedListener,
} from '../services/httpClient';
import { AuthUser, ExchangeRate, UserRole } from '../types/api';
import { AuthContext } from './useAuth';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [appMode, setAppMode] = useState<'local' | 'demo'>('local');
  const [currentRate, setCurrentRate] = useState<ExchangeRate | null>(null);

  const logout = useCallback(() => {
    setStoredToken(null);
    setUser(null);
    setCurrentRate(null);
  }, []);

  const refreshRate = useCallback(async () => {
    try {
      const rate = await exchangeRatesApi.getCurrent();
      setCurrentRate(rate);
    } catch {
      setCurrentRate(null);
    }
  }, []);

  useEffect(() => {
    setUnauthorizedListener(() => {
      setUser(null);
      setCurrentRate(null);
    });
    return () => setUnauthorizedListener(null);
  }, []);

  useEffect(() => {
    let mounted = true;

    async function bootstrap() {
      try {
        const health = await authApi.getHealth();
        if (mounted) {
          setAppMode(health.app_mode);
        }
      } catch {
        // Si health falla momentáneamente, continuamos con el estado por defecto
      }

      const token = getStoredToken();
      if (!token) {
        if (mounted) setLoading(false);
        return;
      }

      try {
        const { user: activeUser } = await authApi.me();
        if (mounted) {
          setUser(activeUser);
        }
        try {
          const rate = await exchangeRatesApi.getCurrent();
          if (mounted) setCurrentRate(rate);
        } catch {
          if (mounted) setCurrentRate(null);
        }
      } catch {
        setStoredToken(null);
        if (mounted) setUser(null);
      } finally {
        if (mounted) setLoading(false);
      }
    }

    void bootstrap();
    return () => {
      mounted = false;
    };
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    const result = await authApi.login(username, password);
    setStoredToken(result.token);
    setUser(result.user);
    try {
      const rate = await exchangeRatesApi.getCurrent();
      setCurrentRate(rate);
    } catch {
      setCurrentRate(null);
    }
  }, []);

  const hasRole = useCallback(
    (...roles: UserRole[]) => {
      if (!user) return false;
      return roles.includes(user.rol);
    },
    [user],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        appMode,
        currentRate,
        login,
        logout,
        hasRole,
        refreshRate,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
