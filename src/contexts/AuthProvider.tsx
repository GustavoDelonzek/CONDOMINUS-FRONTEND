import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AuthContext, type AuthUser, type Membership, type UserRole } from './AuthContext';
import * as authService from '../services/authService';
import type { BackendMembership, BackendUser } from '../services/authService';
import { ApiError, setAuthToken, setTokenRefreshedHandler, setUnauthorizedHandler } from '../services/apiClient';
import { TOKEN_STORAGE_KEY, ACTIVE_CONDO_STORAGE_KEY } from '../lib/storageKeys';
import { describeApiError } from '../lib/apiErrors';
import { SessionLoadError } from '../components/app/SessionLoadError';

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
  // /me of the saved session failed for a reason other than a 401 (429, 5xx,
  // network): the session stays and the user tries again (FRONT #20).
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  // StrictMode runs the load effect twice in dev: both runs share one /me.
  const meRequest = useRef<{ attempt: number; promise: Promise<BackendUser & { memberships: BackendMembership[] }> } | null>(
    null
  );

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

  // The saved session is loaded once per page load (and on "Tentar
  // novamente"), never per navigation.
  useEffect(() => {
    const savedToken = tokenRef.current;
    // No saved session: isLoading already starts false.
    if (!savedToken) return;
    let cancelled = false;
    if (meRequest.current?.attempt !== loadAttempt) {
      meRequest.current = { attempt: loadAttempt, promise: authService.me(savedToken) };
    }
    meRequest.current.promise
      .then((data) => {
        if (cancelled) return;
        setUser(mapUser(data));
        setMemberships(mapMemberships(data.memberships));
      })
      .catch((err) => {
        if (cancelled) return;
        // Only a 429 or a server/network failure keeps the session; a 401
        // (the refresh failed too) or any other refusal ends it, as before.
        const transient =
          err instanceof ApiError && (err.status === 0 || err.status === 429 || err.status >= 500);
        if (!transient) {
          clearSession();
          setSessionExpired(true);
          return;
        }
        setLoadError(describeApiError(err, 'O servidor não respondeu. Tente novamente em instantes.'));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loadAttempt]);

  function retrySessionLoad() {
    setLoadError(null);
    setIsLoading(true);
    setLoadAttempt((attempt) => attempt + 1);
  }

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
    setLoadError(null);
  }

  function replaceMembership(raw: BackendMembership) {
    const updated = mapMembership(raw);
    setMemberships((current) => current.map((m) => (m.id === updated.id ? updated : m)));
  }

  if (loadError) {
    return <SessionLoadError message={loadError} onRetry={retrySessionLoad} onLogout={logout} />;
  }

  return (
    <AuthContext.Provider
      value={{ user, memberships, isAuthenticated: !!user, isLoading, sessionExpired, login, logout, replaceMembership }}
    >
      {children}
    </AuthContext.Provider>
  );
}
