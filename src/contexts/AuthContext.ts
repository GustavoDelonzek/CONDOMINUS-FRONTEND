import { createContext, useContext } from 'react';
import type { BackendMembership } from '../services/authService';

export type UserRole = 'super_admin' | 'company_admin' | 'syndic' | 'porter' | 'landlord' | 'resident';

export interface MembershipUnit {
  id: string;
  number: string;
  floor: string;
}

export interface Membership {
  id: string;
  role: UserRole;
  condominiumId: string;
  condominiumName: string;
  unit: MembershipUnit | null;
  /** WhatsApp warning of new occurrences; only a syndic membership has it (CONDOMINUS#73). */
  notifyNewOccurrences?: boolean;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  initials: string;
  isSuperAdmin: boolean;
}

export interface AuthContextValue {
  user: AuthUser | null;
  memberships: Membership[];
  isAuthenticated: boolean;
  isLoading: boolean;
  sessionExpired: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  /** Puts a membership returned by the API (e.g. after a PATCH) in place of the stored one. */
  replaceMembership: (raw: BackendMembership) => void;
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve ser usado dentro de <AuthProvider>');
  return ctx;
}
