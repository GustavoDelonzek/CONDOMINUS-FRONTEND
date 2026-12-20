import type { AuthUser, Membership, UserRole } from '../contexts/AuthContext';

export const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: 'Administrador da Plataforma',
  company_admin: 'Administradora',
  syndic: 'Síndico',
  porter: 'Portaria',
  landlord: 'Proprietário',
  resident: 'Morador',
};

export function hasAdminAccess(user: AuthUser | null) {
  return !!user?.isSuperAdmin;
}

/** Only the syndic uses the panel; the others use the condominium's WhatsApp (CONDOMINUS#90). */
export function opensPanel(role: UserRole) {
  return role === 'syndic';
}

/**
 * One membership per condominium that opens the panel. A syndic may also be a
 * resident of the same condominium: the management link is the one the panel
 * uses, as in the backend (CheckMembership).
 */
export function panelMemberships(memberships: Membership[]) {
  const seen = new Set<string>();
  return memberships.filter((m) => {
    if (!opensPanel(m.role) || seen.has(m.condominiumId)) return false;
    seen.add(m.condominiumId);
    return true;
  });
}

/** Memberships of a condominium where the user has no panel access: WhatsApp only. */
export function whatsAppOnlyMemberships(memberships: Membership[]) {
  const panelCondos = new Set(panelMemberships(memberships).map((m) => m.condominiumId));
  return memberships.filter((m) => !panelCondos.has(m.condominiumId));
}

export function destinationForRole(role: UserRole) {
  if (opensPanel(role)) return '/syndic/dashboard';
  return '/select-condominium';
}
