import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Building2, Check, LogOut, MessageCircle, ShieldCheck } from 'lucide-react';
import { useAuth, type Membership } from '../../contexts/AuthContext';
import { useCondo } from '../../contexts/CondoContext';
import { StepIndicator } from '../../components/ui/StepIndicator';
import {
  ROLE_LABELS,
  destinationForRole,
  hasAdminAccess,
  opensPanel,
  panelMemberships,
  whatsAppOnlyMemberships,
} from '../../lib/roles';

const ADMIN_OPTION_ID = '__admin__';

export function SelectCondominium() {
  const { user, memberships, logout } = useAuth();
  const { activeMembership, setActiveCondoId } = useCondo();
  const navigate = useNavigate();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const showAdminOption = hasAdminAccess(user);
  // Only the syndic links open the panel; the others are shown disabled
  // (CONDOMINUS#90).
  const panelOptions = panelMemberships(memberships);
  const whatsAppOnly = whatsAppOnlyMemberships(memberships);
  const selectedMembership = panelOptions.find((m) => m.condominiumId === selectedId) ?? null;
  const selectedAdminOption = selectedId === ADMIN_OPTION_ID;

  function handleContinue() {
    if (selectedAdminOption) {
      navigate('/admin/dashboard', { replace: true });
      return;
    }
    if (!selectedMembership) return;
    setActiveCondoId(selectedMembership.condominiumId);
    navigate(destinationForRole(selectedMembership.role), { replace: true });
  }

  async function handleLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  if (!showAdminOption && memberships.length > 0 && panelOptions.length === 0) {
    return <WhatsAppOnlyAccess memberships={memberships} onLogout={handleLogout} />;
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-md flex flex-col items-center gap-6">
        <div className="w-full">
          <div className="flex flex-col items-center mb-8">
            <h1 className="text-2xl font-bold text-foreground text-center">
              {showAdminOption ? 'Como deseja entrar?' : 'Selecione seu condomínio'}
            </h1>
            <p className="text-sm text-muted-foreground mt-1 text-center">
              {showAdminOption
                ? 'Escolha o painel administrativo ou um condomínio específico para gerenciar.'
                : 'Escolha qual unidade deseja gerenciar nesta sessão.'}
            </p>
          </div>

          <div className="bg-card border border-border rounded-2xl shadow-sm p-6 md:p-8 flex flex-col gap-3">
            <div className="flex flex-col gap-3 max-h-80 overflow-y-auto custom-scrollbar pr-1 -mr-1">
              {showAdminOption && (
                <button
                  type="button"
                  onClick={() => setSelectedId(ADMIN_OPTION_ID)}
                  className={`w-full flex items-center gap-3 rounded-xl p-4 text-left transition-colors cursor-pointer shrink-0 ${
                    selectedAdminOption
                      ? 'bg-brand/5 border-2 border-brand'
                      : 'bg-background border border-border hover:border-brand/30'
                  }`}
                >
                  <div className="w-10 h-10 rounded-full bg-brand/10 flex items-center justify-center shrink-0 text-brand">
                    <ShieldCheck size={18} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-sm text-foreground truncate">Painel Administrativo</p>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mt-0.5">
                      {ROLE_LABELS.super_admin}
                    </p>
                  </div>
                  {selectedAdminOption && (
                    <div className="w-5 h-5 rounded-full bg-brand flex items-center justify-center shrink-0">
                      <Check size={12} className="text-white" />
                    </div>
                  )}
                </button>
              )}

              {panelOptions.map((m) => {
                const selected = m.condominiumId === selectedId;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedId(m.condominiumId)}
                    className={`w-full flex items-center gap-3 rounded-xl p-4 text-left transition-colors cursor-pointer shrink-0 ${
                      selected
                        ? 'bg-brand/5 border-2 border-brand'
                        : 'bg-background border border-border hover:border-brand/30'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-full bg-accent flex items-center justify-center shrink-0 text-muted-foreground">
                      <Building2 size={18} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-sm text-foreground truncate">{m.condominiumName}</p>
                      {m.unit && (
                        <p className="text-xs text-muted-foreground truncate">
                          Unidade {m.unit.number}
                          {m.unit.floor ? ` — ${m.unit.floor}º andar` : ''}
                        </p>
                      )}
                      <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mt-0.5">
                        {ROLE_LABELS[m.role]}
                      </p>
                    </div>
                    {selected && (
                      <div className="w-5 h-5 rounded-full bg-brand flex items-center justify-center shrink-0">
                        <Check size={12} className="text-white" />
                      </div>
                    )}
                  </button>
                );
              })}

              {whatsAppOnly.map((m) => (
                <div
                  key={m.id}
                  aria-disabled="true"
                  className="w-full flex items-center gap-3 rounded-xl p-4 text-left bg-background border border-dashed border-border opacity-70 shrink-0"
                >
                  <div className="w-10 h-10 rounded-full bg-accent flex items-center justify-center shrink-0 text-muted-foreground">
                    <MessageCircle size={18} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-sm text-foreground truncate">{m.condominiumName}</p>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mt-0.5">
                      {ROLE_LABELS[m.role]}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Sem acesso ao painel. Seu acesso é pelo WhatsApp do condomínio.
                    </p>
                  </div>
                </div>
              ))}

              {!showAdminOption && memberships.length === 0 && (
                <div className="text-center py-8 text-sm text-muted-foreground">
                  Nenhum condomínio vinculado a este usuário.
                </div>
              )}
            </div>

            {(showAdminOption || memberships.length > 0) && (
              <button
                onClick={handleContinue}
                disabled={!selectedMembership && !selectedAdminOption}
                className="w-full mt-2 bg-brand text-white font-bold text-sm py-2.5 rounded-lg hover:bg-brand/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
              >
                Continuar
              </button>
            )}
          </div>
        </div>

        <StepIndicator currentStep={2} />

        <div className="flex flex-col items-center gap-3">
          <p className="text-xs text-muted-foreground text-center">
            Não encontrou seu condomínio?{' '}
            <span className="text-brand font-semibold cursor-not-allowed" title="Ainda não disponível">
              Contatar suporte
            </span>
          </p>
          {activeMembership && opensPanel(activeMembership.role) && (
            <button
              type="button"
              onClick={() => navigate(destinationForRole(activeMembership.role), { replace: true })}
              className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft size={14} /> Voltar para {activeMembership.condominiumName}
            </button>
          )}
          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-destructive transition-colors"
          >
            <LogOut size={14} /> Sair da conta
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * A user with no syndic link (porter, resident, landlord) has nothing to do in
 * the panel: say where the access is instead of an empty selection
 * (CONDOMINUS#90). No panel endpoint is called here.
 */
function WhatsAppOnlyAccess({ memberships, onLogout }: { memberships: Membership[]; onLogout: () => Promise<void> }) {
  const [loggingOut, setLoggingOut] = useState(false);

  function handleLogout() {
    setLoggingOut(true);
    void onLogout().finally(() => setLoggingOut(false));
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-md flex flex-col items-center gap-6">
        <div className="w-full bg-card border border-border rounded-2xl shadow-sm p-6 md:p-8 flex flex-col items-center gap-4 text-center">
          <div className="w-14 h-14 rounded-2xl bg-brand/10 text-brand flex items-center justify-center">
            <MessageCircle size={28} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">Seu acesso é pelo WhatsApp do condomínio</h1>
            <p className="text-sm text-muted-foreground mt-2">
              O painel é usado só pelo síndico. Para registrar ocorrências e falar com o síndico, mande uma mensagem
              para o WhatsApp do condomínio.
            </p>
          </div>
          <ul className="w-full flex flex-col gap-2">
            {memberships.map((m) => (
              <li
                key={m.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background px-4 py-3 text-left"
              >
                <span className="font-semibold text-sm text-foreground truncate">{m.condominiumName}</span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground shrink-0">
                  {ROLE_LABELS[m.role]}
                </span>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="w-full mt-2 flex items-center justify-center gap-1.5 bg-brand text-white font-bold text-sm py-2.5 rounded-lg hover:bg-brand/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
          >
            <LogOut size={14} /> {loggingOut ? 'Saindo…' : 'Sair'}
          </button>
        </div>
      </div>
    </div>
  );
}
