import { useEffect, useState } from 'react';
import { MessageCircle, Smartphone, RefreshCw, ArrowDownLeft, ArrowUpRight, CheckCircle2 } from 'lucide-react';
import { useCondo } from '../../contexts/CondoContext';
import { useWhatsAppConnection } from '../../contexts/WhatsAppConnectionContext';
import { useAuth } from '../../contexts/AuthContext';
import { ApiError } from '../../services/apiClient';
import * as whatsappService from '../../services/whatsappService';
import * as membershipService from '../../services/membershipService';
import { describeApiError, fieldErrors } from '../../lib/apiErrors';
import type { BackendMessageLog, WhatsAppInstanceStatusResponse } from '../../services/whatsappService';
import { formatDate, formatDateTime } from '../../lib/format';
import { WhatsAppText } from '../../components/ui/WhatsAppPreview';

/**
 * What the screen shows (FRONT #22). "open" only when the provider confirmed
 * it now; a stale "open" is "unconfirmed", never "Conectado".
 */
type ConnectionView = 'not_configured' | 'connecting' | 'open' | 'close' | 'unconfirmed';

function viewOf(res: WhatsAppInstanceStatusResponse | null): ConnectionView {
    // A missing state (older backend) is treated as not configured too.
    if (!res || res.state == null) return 'not_configured';
    if (res.state === 'open') return res.state_live ? 'open' : 'unconfirmed';
    return res.state;
}

const STATUS_LABELS: Record<ConnectionView, string> = {
    not_configured: 'Não Configurado',
    connecting: 'Conectando',
    open: 'Conectado',
    close: 'Desconectado',
    unconfirmed: 'Não confirmado',
};

const STATUS_TITLES: Record<ConnectionView, string> = {
    not_configured: 'Nenhum número conectado',
    connecting: 'Aguardando pareamento',
    open: 'WhatsApp conectado',
    close: 'WhatsApp desconectado',
    unconfirmed: 'Conexão não confirmada',
};

const STATUS_STYLES: Record<ConnectionView, string> = {
    not_configured: 'text-muted-foreground border-border bg-accent',
    connecting: 'text-amber-600 border-amber-200 bg-amber-50',
    open: 'text-emerald-600 border-emerald-200 bg-emerald-50',
    close: 'text-destructive border-destructive/20 bg-destructive/10',
    unconfirmed: 'text-amber-600 border-amber-200 bg-amber-50',
};

const STATUS_ICON_STYLES: Record<ConnectionView, string> = {
    not_configured: 'bg-accent text-muted-foreground',
    connecting: 'bg-amber-50 text-amber-600',
    open: 'bg-emerald-50 text-emerald-600',
    close: 'bg-destructive/10 text-destructive',
    unconfirmed: 'bg-amber-50 text-amber-600',
};

const STATUS_DESCRIPTIONS: Record<ConnectionView, string> = {
    not_configured: 'Conecte um número de WhatsApp para o bot atender os moradores deste condomínio.',
    connecting: 'Escaneie o QR Code para finalizar o pareamento.',
    open: 'O bot está ativo e respondendo os moradores por este número.',
    close: 'A conexão caiu. Conecte novamente para reativar o bot.',
    unconfirmed: 'Não conseguimos confirmar a conexão com o WhatsApp agora. Verifique novamente em instantes.',
};

function StatusBadge({ view }: { view: ConnectionView }) {
    return (
        <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-bold uppercase tracking-wider border ${STATUS_STYLES[view]}`}
        >
            <span className="w-1.5 h-1.5 rounded-full bg-current" />
            {STATUS_LABELS[view]}
        </span>
    );
}

/**
 * The syndic's own choice (CONDOMINUS#73): the bot sends a WhatsApp message
 * to their phone when a resident opens an occurrence. Saved on click.
 */
function NewOccurrenceAlertSetting() {
    const { activeCondoId, activeMembership } = useCondo();
    const { replaceMembership } = useAuth();
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const enabled = activeMembership?.notifyNewOccurrences;
    // Only a syndic membership carries the setting.
    if (!activeCondoId || !activeMembership || enabled === undefined) return null;

    async function handleChange(checked: boolean) {
        if (!activeCondoId || !activeMembership) return;
        setIsSaving(true);
        setError(null);
        try {
            const updated = await membershipService.updateMembership(activeCondoId, activeMembership.id, {
                notify_new_occurrences: checked,
            });
            replaceMembership(updated);
        } catch (err) {
            setError(
                fieldErrors(err).notify_new_occurrences ??
                    describeApiError(err, 'Não foi possível salvar o aviso. Tente novamente.'),
            );
        } finally {
            setIsSaving(false);
        }
    }

    return (
        <>
            <h2 className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mt-8 mb-4">
                Avisos para você
            </h2>
            <div className="bg-background border-2 border-slate-100 rounded-2xl p-6 shadow-sm">
                <label className="flex items-start gap-3 cursor-pointer">
                    <input
                        type="checkbox"
                        checked={enabled}
                        disabled={isSaving}
                        onChange={(e) => handleChange(e.target.checked)}
                        className="w-4 h-4 mt-0.5 rounded border border-border shrink-0 disabled:opacity-50"
                    />
                    <span>
                        <span className="block text-sm font-semibold text-foreground">Avisar-me de novas ocorrências</span>
                        <span className="block text-xs text-muted-foreground mt-1 leading-relaxed">
                            O bot manda uma mensagem no seu WhatsApp quando um morador abre uma ocorrência.
                        </span>
                    </span>
                </label>
                {isSaving && <p className="text-xs text-muted-foreground mt-3">Salvando...</p>}
                {error && <p className="text-xs text-destructive mt-3">{error}</p>}
            </div>
        </>
    );
}

/**
 * Remounted per condominium: nothing of the previous one (state, number,
 * QR code, polling) survives a switch.
 */
export function WhatsApp() {
    const { activeCondoId } = useCondo();
    return <WhatsAppPage key={activeCondoId ?? ''} />;
}

function WhatsAppPage() {
    const { activeCondoId } = useCondo();
    // Seen open here: the disconnected banner goes away at once (CONDOMINUS#47).
    const { reportConnected } = useWhatsAppConnection();
    // The last GET /v1/whatsapp/instance: the only source of "Conectado" (FRONT #22).
    const [instance, setInstance] = useState<WhatsAppInstanceStatusResponse | null>(null);
    const [qrCode, setQrCode] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [isConnecting, setIsConnecting] = useState(false);
    const [isChecking, setIsChecking] = useState(false);
    const [connectError, setConnectError] = useState<string | null>(null);

    const [messages, setMessages] = useState<BackendMessageLog[]>([]);
    const [messagesLoading, setMessagesLoading] = useState(true);
    const [refreshToken, setRefreshToken] = useState(0);

    useEffect(() => {
        if (!activeCondoId) return;
        let cancelled = false;
        whatsappService
            .getInstanceStatus(activeCondoId)
            .then((res) => {
                if (cancelled) return;
                setInstance(res);
                setLoadError(null);
                if (viewOf(res) === 'open') {
                    setQrCode(null);
                    reportConnected(activeCondoId);
                }
            })
            .catch((err) => {
                if (cancelled) return;
                setLoadError(err instanceof ApiError ? err.message : 'Não foi possível carregar o status do WhatsApp.');
            })
            .finally(() => {
                if (cancelled) return;
                setIsLoading(false);
                setIsChecking(false);
            });
        return () => {
            cancelled = true;
        };
    }, [activeCondoId, refreshToken, reportConnected]);

    useEffect(() => {
        if (!activeCondoId) return;
        let cancelled = false;
        whatsappService
            .listMessages(activeCondoId)
            .then((result) => {
                if (!cancelled) setMessages(result.items);
            })
            .catch(() => {})
            .finally(() => {
                if (!cancelled) setMessagesLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [activeCondoId, refreshToken]);

    const backendView = viewOf(instance);
    // A QR code on screen means pairing, whatever the last state said: the
    // backend only returns one when the provider is not open, so it wins over
    // a stale "open" (Reconectar). The poll below clears it.
    const view: ConnectionView = qrCode ? 'connecting' : backendView;

    useEffect(() => {
        if (view !== 'connecting' || !activeCondoId) return;
        let cancelled = false;
        // Only this screen polls the instance; paused while the tab is hidden (FRONT #20).
        const interval = setInterval(() => {
            if (document.visibilityState === 'hidden') return;
            whatsappService
                .getInstanceStatus(activeCondoId)
                .then((res) => {
                    if (cancelled) return;
                    setInstance(res);
                    // Paired, even if not confirmed live: drop the QR so the
                    // screen shows the backend's view ("Não confirmado" or open).
                    if (res.state === 'open') {
                        setQrCode(null);
                        setRefreshToken((t) => t + 1);
                        if (viewOf(res) === 'open') reportConnected(activeCondoId);
                    }
                })
                .catch(() => {});
        }, 3000);
        return () => {
            cancelled = true;
            clearInterval(interval);
        };
    }, [view, activeCondoId, reportConnected]);

    const isAwaitingScan = view === 'connecting' && !!qrCode;

    useEffect(() => {
        if (!isAwaitingScan || !activeCondoId) return;
        let cancelled = false;
        const interval = setInterval(() => {
            whatsappService
                .connectInstance(activeCondoId)
                .then((res) => {
                    // Only the QR code is taken from here: the state comes from the poll above.
                    if (!cancelled && res.qrcode) setQrCode(res.qrcode);
                })
                .catch(() => {});
        }, 20000);
        return () => {
            cancelled = true;
            clearInterval(interval);
        };
    }, [isAwaitingScan, activeCondoId]);

    async function handleConnect() {
        if (!activeCondoId) return;
        setIsConnecting(true);
        setConnectError(null);
        try {
            const res = await whatsappService.connectInstance(activeCondoId);
            if (res.qrcode) {
                setQrCode(res.qrcode);
            } else {
                // No QR code: open, or the provider did not answer. Only the
                // status check may say "Conectado" (FRONT #22).
                setRefreshToken((t) => t + 1);
            }
        } catch (err) {
            setConnectError(err instanceof ApiError ? err.message : 'Não foi possível conectar o WhatsApp.');
        } finally {
            setIsConnecting(false);
        }
    }

    function handleCheckAgain() {
        setIsChecking(true);
        setRefreshToken((t) => t + 1);
    }

    return (
        <div className="flex flex-col h-full bg-background overflow-hidden">
            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-6 md:p-8 lg:p-12">
                <div className="w-full">
                    <h1 className="text-3xl font-black text-foreground mb-2 tracking-tight">WhatsApp</h1>
                    <p className="text-sm text-muted-foreground mb-8">
                        Conecte o número de WhatsApp deste condomínio para o bot atender os moradores.
                    </p>

                    {loadError && (
                        <div className="mb-6 bg-destructive/10 border border-destructive/20 text-destructive text-sm rounded-lg px-4 py-3">
                            {loadError}
                        </div>
                    )}

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                        <div className="order-2 lg:order-1 lg:col-span-2">
                            <h2 className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-4">
                                Histórico de Mensagens
                            </h2>

                            <div className="bg-background border-2 border-slate-100 rounded-2xl shadow-sm divide-y divide-border/50 overflow-hidden">
                                {messagesLoading ? (
                                    <p className="p-6 text-sm text-muted-foreground">Carregando...</p>
                                ) : messages.length === 0 ? (
                                    <div className="p-10 text-center">
                                        <MessageCircle size={32} className="mx-auto mb-3 text-muted-foreground opacity-50" />
                                        <p className="text-sm text-muted-foreground">Nenhuma mensagem registrada ainda.</p>
                                    </div>
                                ) : (
                                    messages.map((msg) => (
                                        <div key={msg.id} className="p-4 flex items-start gap-3">
                                            <div
                                                className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                                                    msg.direction === 'inbound' ? 'bg-brand/10 text-brand' : 'bg-emerald-50 text-emerald-600'
                                                }`}
                                            >
                                                {msg.direction === 'inbound' ? (
                                                    <ArrowDownLeft size={14} strokeWidth={2.5} />
                                                ) : (
                                                    <ArrowUpRight size={14} strokeWidth={2.5} />
                                                )}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center justify-between gap-4 mb-0.5">
                                                    <p className="text-xs font-bold text-foreground">
                                                        {msg.user?.full_name ?? msg.phone_masked ?? '—'}
                                                    </p>
                                                    <span className="text-[10px] text-muted-foreground whitespace-nowrap">
                                                        {formatDate(msg.created_at)}
                                                    </span>
                                                </div>
                                                <p className="text-sm text-foreground whitespace-pre-line break-words">
                                                    <WhatsAppText text={msg.content} />
                                                </p>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>

                        <div className="order-1 lg:order-2 lg:sticky lg:top-0 lg:max-h-screen lg:overflow-y-auto">
                            <h2 className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-4">
                                Conexão
                            </h2>

                            <div className="bg-background border-2 border-slate-100 rounded-2xl p-6 shadow-sm">
                                {isLoading ? (
                                    <p className="text-sm text-muted-foreground text-center py-6">Carregando...</p>
                                ) : !instance && loadError ? (
                                    // State unknown: never "Não Configurado" on a failed load.
                                    <div className="flex flex-col items-center text-center">
                                        <p className="text-sm text-muted-foreground mb-4">
                                            Não foi possível verificar a conexão agora.
                                        </p>
                                        <button
                                            onClick={handleCheckAgain}
                                            disabled={isChecking}
                                            className="w-full flex items-center justify-center gap-2 px-5 py-2.5 bg-brand text-white text-sm font-bold rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50 cursor-pointer shadow-sm"
                                        >
                                            <RefreshCw size={16} strokeWidth={2.5} />
                                            {isChecking ? 'Verificando...' : 'Tentar novamente'}
                                        </button>
                                    </div>
                                ) : (
                                    <div className="flex flex-col items-center text-center">
                                        <div
                                            className={`w-16 h-16 rounded-full flex items-center justify-center mb-4 ${STATUS_ICON_STYLES[view]}`}
                                        >
                                            {view === 'open' ? (
                                                <CheckCircle2 size={28} strokeWidth={1.5} />
                                            ) : (
                                                <MessageCircle size={28} strokeWidth={1.5} />
                                            )}
                                        </div>

                                        <StatusBadge view={view} />

                                        <p className="text-lg font-bold text-foreground mt-3 mb-1">{STATUS_TITLES[view]}</p>
                                        {view === 'open' && (
                                            <p className="text-sm font-semibold text-foreground mb-1 tabular-nums">
                                                {instance?.phone_number_masked ?? 'Número não identificado'}
                                            </p>
                                        )}
                                        <p className="text-xs text-muted-foreground mb-6 leading-relaxed">
                                            {STATUS_DESCRIPTIONS[view]}
                                            {view === 'unconfirmed' && instance?.state_checked_at && (
                                                <> Última confirmação: {formatDateTime(instance.state_checked_at)}.</>
                                            )}
                                        </p>

                                        {connectError && <p className="text-sm text-destructive mb-4">{connectError}</p>}

                                        {view === 'connecting' && qrCode ? (
                                            <div className="w-full">
                                                <img
                                                    src={qrCode}
                                                    alt="QR Code para parear o WhatsApp"
                                                    className="w-full max-w-[220px] mx-auto border border-border rounded-xl mb-4"
                                                />
                                                <p className="text-xs text-foreground font-semibold mb-1">
                                                    WhatsApp → Aparelhos Conectados → Conectar um aparelho
                                                </p>
                                                <p className="text-[11px] text-muted-foreground">
                                                    Aguardando pareamento... o código se renova sozinho a cada 20s, não
                                                    precisa recarregar a página.
                                                </p>
                                                <button
                                                    onClick={handleConnect}
                                                    disabled={isConnecting}
                                                    className="mt-4 text-xs font-semibold text-brand hover:opacity-80 transition-opacity cursor-pointer disabled:opacity-50"
                                                >
                                                    Gerar novo código
                                                </button>
                                            </div>
                                        ) : view === 'unconfirmed' ? (
                                            <button
                                                onClick={handleCheckAgain}
                                                disabled={isChecking}
                                                className="w-full flex items-center justify-center gap-2 px-5 py-2.5 bg-brand text-white text-sm font-bold rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50 cursor-pointer shadow-sm"
                                            >
                                                <RefreshCw size={16} strokeWidth={2.5} />
                                                {isChecking ? 'Verificando...' : 'Verificar novamente'}
                                            </button>
                                        ) : (
                                            <button
                                                onClick={handleConnect}
                                                disabled={isConnecting}
                                                className="w-full flex items-center justify-center gap-2 px-5 py-2.5 bg-brand text-white text-sm font-bold rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50 cursor-pointer shadow-sm"
                                            >
                                                {view === 'open' ? (
                                                    <RefreshCw size={16} strokeWidth={2.5} />
                                                ) : (
                                                    <Smartphone size={16} strokeWidth={2.5} />
                                                )}
                                                {isConnecting
                                                    ? 'Conectando...'
                                                    : view === 'open'
                                                      ? 'Reconectar'
                                                      : view === 'connecting'
                                                        ? 'Mostrar QR Code'
                                                        : 'Conectar'}
                                            </button>
                                        )}
                                    </div>
                                )}
                            </div>

                            <NewOccurrenceAlertSetting key={activeCondoId ?? ''} />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
