import { createContext, useContext } from 'react';
import { AuthUser, ExchangeRate, UserRole } from '../types/api';

export interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  appMode: 'local' | 'demo';
  currentRate: ExchangeRate | null;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
  hasRole: (...roles: UserRole[]) => boolean;
  refreshRate: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe utilizarse dentro de AuthProvider');
  }
  return ctx;
}
