import { useEffect, useRef, useState, type FocusEvent as ReactFocusEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeftRight, LogOut } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useCondo } from '../../contexts/CondoContext';
import { ROLE_LABELS, hasAdminAccess, panelMemberships } from '../../lib/roles';

/** Menu of the logged user: who is in, switch condominium and log out (FRONT #26). */
export function UserMenu() {
  const { user, memberships, logout } = useAuth();
  const { activeMembership } = useCondo();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  if (!user) return null;

  // With a single condominium that opens the panel there is nothing to switch to
  // (the selection is skipped); links without panel access do not count (#90).
  const canSwitch = panelMemberships(memberships).length > 1 || hasAdminAccess(user);

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape' && open) {
      setOpen(false);
      buttonRef.current?.focus();
    }
  }

  // Close when keyboard focus moves out of the trigger/panel (Tab past the last item).
  function handleBlur(event: ReactFocusEvent<HTMLDivElement>) {
    const next = event.relatedTarget as Node | null;
    if (open && next && !containerRef.current?.contains(next)) {
      setOpen(false);
    }
  }

  function handleSwitch() {
    setOpen(false);
    navigate('/select-condominium');
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
    navigate('/login', { replace: true });
  }

  return (
    <div className="relative" ref={containerRef} onKeyDown={handleKeyDown} onBlur={handleBlur}>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        // The initials are the visible text, so they are part of the name (WCAG 2.5.3, FRONT #42).
        aria-label={`Menu de ${user.name}, iniciais ${user.initials}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="user-menu-panel"
        className="w-11 h-11 rounded-full flex items-center justify-center cursor-pointer"
      >
        <span
          aria-hidden="true"
          className="w-9 h-9 rounded-full bg-brand/10 border border-brand/20 flex items-center justify-center text-brand font-semibold text-body-sm"
        >
          {user.initials}
        </span>
      </button>

      {open && (
        <div
          id="user-menu-panel"
          // eslint-disable-next-line design/no-arbitrary-value -- no celular o menu não passa da tela: largura da viewport menos as margens de 16 px.
          className="absolute right-0 mt-1 w-64 max-w-[calc(100vw-2rem)] bg-card border border-border rounded-xl shadow-md py-2 z-dropdown"
        >
          <div className="px-4 pt-1 pb-3 border-b border-border">
            <p className="text-body-sm font-semibold text-foreground truncate">{user.name}</p>
            <p className="text-caption text-muted-foreground truncate">{user.email}</p>
            {activeMembership && (
              <p className="text-caption text-muted-foreground truncate mt-1">
                {ROLE_LABELS[activeMembership.role]} · {activeMembership.condominiumName}
              </p>
            )}
          </div>
          {canSwitch && (
            <button
              type="button"
              onClick={handleSwitch}
              className="w-full min-h-11 px-4 flex items-center gap-2 text-left text-body-sm font-medium text-foreground hover:bg-accent transition-colors cursor-pointer"
            >
              <ArrowLeftRight size={16} aria-hidden="true" />
              Trocar condomínio
            </button>
          )}
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="w-full min-h-11 px-4 flex items-center gap-2 text-left text-body-sm font-medium text-destructive hover:bg-destructive/10 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <LogOut size={16} aria-hidden="true" />
            {loggingOut ? 'Saindo…' : 'Sair'}
          </button>
        </div>
      )}
    </div>
  );
}
