import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AuthContext, type AuthUser, type Membership, type UserRole } from './AuthContext';
import * as authService from '../services/authService';
import type { BackendMembership, BackendUser } from '../services/authService';
import { ApiError, setAuthToken, setTokenRefreshedHandler, setUnauthorizedHandler } from '../services/apiClient';
import { TOKEN_STORAGE_KEY, ACTIVE_CONDO_STORAGE_KEY } from '../lib/storageKeys';

function mapUser(raw: BackendUser): AuthUser {
  const initials =
    raw.full_name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'US';

  return { id: raw.id, name: raw.full_name, email: raw.email, initials, isSuperAdmin: raw.is_super_admin };
}

function mapMembership(m: BackendMembership): Membership {
  return {
    id: m.id,
    role: m.role as UserRole,
    condominiumId: m.condominium.id,
    condominiumName: m.condominium.name,
    unit: m.unit,
    notifyNewOccurrences: m.notify_new_occurrences,
  };
}

function mapMemberships(raw: BackendMembership[]): Membership[] {
  return raw.map(mapMembership);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_STORAGE_KEY));
  const [user, setUser] = useState<AuthUser | null>(null);
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [isLoading, setIsLoading] = useState(!!token);
  const [sessionExpired, setSessionExpired] = useState(false);

  // Latest token for the handlers registered once below.
  const tokenRef = useRef(token);

  useEffect(() => {
    tokenRef.current = token;
    setAuthToken(token);
  }, [token]);

  function clearSession({ keepOtherTabSession = false } = {}) {
    // localStorage is shared by the tabs: when it already holds another
    // tab's token (a newer refresh or another login), leave it there.
    const stored = localStorage.getItem(TOKEN_STORAGE_KEY);
    const otherTabSession = keepOtherTabSession && stored !== null && stored !== tokenRef.current;
    setToken(null);
    setUser(null);
    setMemberships([]);
    if (!otherTabSession) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(ACTIVE_CONDO_STORAGE_KEY);
    }
  }

  useEffect(() => {
    function handleUnauthorized() {
      clearSession({ keepOtherTabSession: true });
      setSessionExpired(true);
    }
    // Silent refresh (#5): the API client renewed the JWT; keep it for the
    // next page load too.
    function handleTokenRefreshed(newToken: string) {
      tokenRef.current = newToken;
      setToken(newToken);
      localStorage.setItem(TOKEN_STORAGE_KEY, newToken);
    }
    setUnauthorizedHandler(handleUnauthorized);
    setTokenRefreshedHandler(handleTokenRefreshed);
    return () => {
      setUnauthorizedHandler(null);
      setTokenRefreshedHandler(null);
    };
  }, []);

  useEffect(() => {
    if (!token) {
      setIsLoading(false);
      return;
    }
    let cancelled = false;
    authService
      .me(token)
      .then((data) => {
        if (cancelled) return;
        setUser(mapUser(data));
        setMemberships(mapMemberships(data.memberships));
      })
      .catch(() => {
        if (cancelled) return;
        clearSession();
        setSessionExpired(true);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function login(email: string, password: string) {
    setSessionExpired(false);
    const loginData = await authService.login(email, password);
    const meData = await authService.me(loginData.token);

    setToken(loginData.token);
    localStorage.setItem(TOKEN_STORAGE_KEY, loginData.token);
    setUser(mapUser(meData));
    setMemberships(mapMemberships(meData.memberships));
  }

  async function logout() {
    if (token) {
      try {
        await authService.logout(token);
      } catch (err) {
        if (!(err instanceof ApiError)) throw err;
      }
    }
    clearSession();
    setSessionExpired(false);
  }

  function replaceMembership(raw: BackendMembership) {
    const updated = mapMembership(raw);
    setMemberships((current) => current.map((m) => (m.id === updated.id ? updated : m)));
  }

  return (
    <AuthContext.Provider
      value={{ user, memberships, isAuthenticated: !!user, isLoading, sessionExpired, login, logout, replaceMembership }}
    >
      {children}
    </AuthContext.Provider>
  );
}
