import { useEffect, useState, type ReactNode } from 'react';
import { CondoContext } from './CondoContext';
import { useAuth } from './AuthContext';
import { setActiveCondoId as setApiClientCondoId } from '../services/apiClient';
import { ACTIVE_CONDO_STORAGE_KEY } from '../lib/storageKeys';
import { hasAdminAccess, panelMemberships, whatsAppOnlyMemberships } from '../lib/roles';

export function CondoProvider({ children }: { children: ReactNode }) {
  const { user, memberships } = useAuth();
  const [selectedCondoId, setSelectedCondoId] = useState<string | null>(() =>
    localStorage.getItem(ACTIVE_CONDO_STORAGE_KEY)
  );

  // A syndic of a single condominium has nothing to choose: it is used without
  // going through the selection screen (FRONT #26). A platform admin always
  // chooses, since the admin panel is also an option. A syndic who is also a
  // resident of that same condominium still has a single option.
  const panelOptions = panelMemberships(memberships);
  const onlyMembership =
    panelOptions.length === 1 && whatsAppOnlyMemberships(memberships).length === 0 && !hasAdminAccess(user)
      ? panelOptions[0]
      : null;
  // A syndic who is also a resident of the condominium enters as syndic,
  // as the backend does (CONDOMINUS#90).
  const activeMembership =
    panelOptions.find((m) => m.condominiumId === selectedCondoId) ??
    memberships.find((m) => m.condominiumId === selectedCondoId) ??
    onlyMembership;
  const activeCondoId = activeMembership?.condominiumId ?? null;

  useEffect(() => {
    setApiClientCondoId(activeCondoId);
  }, [activeCondoId]);

  function setActiveCondoId(condominiumId: string) {
    setSelectedCondoId(condominiumId);
    localStorage.setItem(ACTIVE_CONDO_STORAGE_KEY, condominiumId);
  }

  function clearActiveCondo() {
    setSelectedCondoId(null);
    localStorage.removeItem(ACTIVE_CONDO_STORAGE_KEY);
  }

  return (
    <CondoContext.Provider value={{ activeCondoId, activeMembership, setActiveCondoId, clearActiveCondo }}>
      {children}
    </CondoContext.Provider>
  );
}
