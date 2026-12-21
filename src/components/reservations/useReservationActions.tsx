import { useState, type ReactNode } from 'react';
import { describeApiError, isRetryable } from '../../lib/apiErrors';
import { toast } from '../../lib/toast';
import { formatReservationPeriod } from '../../lib/reservationPeriod';
import { useDashboardSummary } from '../../contexts/DashboardSummaryContext';
import * as reservationService from '../../services/reservationService';
import type { BackendReservation, ReservationStatus } from '../../services/reservationService';
import { useOverlayPresence } from '@/components/ui/useOverlayPresence';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from '@/components/ui/Dialog';
import { FormField } from '@/components/ui/FormField';
import { Textarea } from '@/components/ui/Textarea';

/**
 * O que os diálogos de decisão precisam de uma reserva: a da lista de Reservas (`BackendReservation`)
 * e o item pendente do Início (`PendingReservation`) servem.
 */
export interface ReservationActionTarget {
    id: string;
    protocol: string;
    status: ReservationStatus;
    common_area: { name: string } | null;
    start_time: string;
    end_time: string;
    /** Bloqueio da área: sem morador nem unidade. Ausente no item do Início (nunca é bloqueio). */
    user_id?: string | null;
    unit_id?: string | null;
}

export type ReservationActionStatus = 'confirmed' | 'denied' | 'canceled' | 'completed';

// A block keeps its identity after being lifted (blocked -> canceled): blocks
// are the only reservations with neither resident nor unit.
export function isBlockReservation(res: ReservationActionTarget) {
    return res.status === 'blocked' || (res.user_id === null && res.unit_id === null);
}

/** Toast title after a status change. */
function actionDoneLabel(reservation: ReservationActionTarget, status: ReservationActionStatus) {
    if (status === 'confirmed') return 'Reserva aprovada';
    if (status === 'denied') return 'Reserva recusada';
    if (status === 'completed') return 'Reserva concluída';
    return isBlockReservation(reservation) ? 'Bloqueio removido' : 'Reserva cancelada';
}

/** Deny (reason required), cancel or lift a block (reason optional): asked in a dialog. */
interface ReasonPrompt {
    reservation: ReservationActionTarget;
    status: 'denied' | 'canceled';
}

interface UseReservationActionsOptions {
    condominiumId: string | null;
    /** Depois de mudar o status (a página recarrega a lista, atualiza o detalhe...). */
    onDone?: (updated: BackendReservation, status: ReservationActionStatus) => void;
}

export interface ReservationActions {
    /** A reserva que está mudando de status agora (botões dela desabilitados). */
    actioningId: string | null;
    /** "Aprovar": abre a confirmação (`ConfirmDialog`). */
    approve: (reservation: ReservationActionTarget) => void;
    /** "Recusar": abre o diálogo do motivo, obrigatório. */
    deny: (reservation: ReservationActionTarget) => void;
    /** "Cancelar reserva" ou "Remover bloqueio": diálogo com motivo opcional. */
    cancel: (reservation: ReservationActionTarget) => void;
    /** "Concluir": sem diálogo. */
    complete: (reservation: ReservationActionTarget) => void;
    /** Fecha os diálogos sem mudar nada (ex.: troca de condomínio). */
    close: () => void;
    /** Os diálogos; renderize uma vez na página. */
    dialogs: ReactNode;
}

/**
 * Aprovar, recusar, cancelar e concluir uma reserva, com a confirmação e o diálogo do motivo
 * (docs/design-system.md §9.4 e §9.6; FRONT #61). Uma lógica só para a tela de Reservas e a fila
 * "Precisa da sua atenção" do Início: o toast de sucesso, o erro em toast (ou no diálogo do motivo,
 * que fica aberto com o texto digitado) e o resumo do painel pedido de novo, para a fila e o
 * contador do menu seguirem a ação (a API derruba o cache do resumo na mudança de status).
 */
export function useReservationActions({ condominiumId, onDone }: UseReservationActionsOptions): ReservationActions {
    const { invalidate: invalidateSummary } = useDashboardSummary();
    const [actioningId, setActioningId] = useState<string | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);
    const [approving, setApproving] = useState<ReservationActionTarget | null>(null);
    const [reasonPrompt, setReasonPrompt] = useState<ReasonPrompt | null>(null);
    // Mantém o diálogo do motivo montado na saída, com o texto da reserva que estava aberta (§7.4).
    const promptPresence = useOverlayPresence(reasonPrompt, reasonPrompt !== null);
    const [reasonText, setReasonText] = useState('');

    /**
     * Changes the status. Feedback in a toast (§9.6); with `inDialog`, an error stays in the reason
     * dialog, which remains open with the typed reason.
     */
    async function run(
        reservation: ReservationActionTarget,
        status: ReservationActionStatus,
        reason?: string,
        inDialog = false,
    ): Promise<boolean> {
        if (!condominiumId) return false;
        setActioningId(reservation.id);
        setActionError(null);
        try {
            const updated = await reservationService.updateReservationStatus(condominiumId, reservation.id, status, reason);
            toast.success(actionDoneLabel(reservation, status), { description: reservation.protocol });
            // The menu counter and the home queue drop now (FRONT #58); a poll already running may
            // have read the numbers before the action, so ask again after it.
            invalidateSummary();
            onDone?.(updated, status);
            return true;
        } catch (err) {
            const message = describeApiError(err, 'Não foi possível atualizar a reserva.');
            if (inDialog) setActionError(message);
            else
                toast.error(message, {
                    onRetry: isRetryable(err) ? () => void run(reservation, status, reason) : undefined,
                });
            return false;
        } finally {
            setActioningId(null);
        }
    }

    async function confirmApproval() {
        if (!approving) return;
        await run(approving, 'confirmed');
        setApproving(null);
    }

    function openReasonPrompt(reservation: ReservationActionTarget, status: ReasonPrompt['status']) {
        setReasonText('');
        setActionError(null);
        setReasonPrompt({ reservation, status });
    }

    async function submitReasonPrompt() {
        if (!reasonPrompt) return;
        if (reasonPrompt.status === 'denied' && !reasonText.trim()) return;
        const done = await run(reasonPrompt.reservation, reasonPrompt.status, reasonText, true);
        if (done) setReasonPrompt(null);
    }

    const shownPrompt = promptPresence.value;
    const reasonRequired = shownPrompt?.status === 'denied';
    const promptIsBlock = shownPrompt?.reservation.status === 'blocked';
    const promptTitle = reasonRequired ? 'Recusar reserva' : promptIsBlock ? 'Remover bloqueio' : 'Cancelar reserva';
    const promptConfirmLabel = reasonRequired ? 'Recusar' : promptIsBlock ? 'Remover bloqueio' : 'Cancelar reserva';
    const isActioningPrompt = !!reasonPrompt && actioningId === reasonPrompt.reservation.id;

    const dialogs = (
        <>
            {promptPresence.mounted && shownPrompt && (
                <Dialog
                    open={promptPresence.open}
                    onOpenChange={(open) => {
                        if (!open && !isActioningPrompt) setReasonPrompt(null);
                    }}
                >
                    <DialogContent size="md">
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                void submitReasonPrompt();
                            }}
                            className="flex min-h-0 flex-auto flex-col"
                        >
                            <DialogHeader
                                title={promptTitle}
                                description={`${shownPrompt.reservation.protocol} · ${
                                    shownPrompt.reservation.common_area?.name ?? 'Área removida'
                                }`}
                                closeDisabled={isActioningPrompt}
                            />
                            <DialogBody className="flex flex-col gap-4">
                                <FormField
                                    label="Motivo"
                                    required={reasonRequired}
                                    optional={!reasonRequired}
                                    hint={promptIsBlock ? undefined : 'O morador recebe o motivo pelo WhatsApp.'}
                                >
                                    <Textarea
                                        value={reasonText}
                                        onChange={(e) => setReasonText(e.target.value)}
                                        maxLength={1000}
                                        data-autofocus
                                        placeholder={
                                            reasonRequired ? 'Ex.: O salão está em manutenção nessa data.' : 'Ex.: Pedido do morador.'
                                        }
                                        className="h-28 resize-none"
                                    />
                                </FormField>
                                {actionError && <p className="text-caption text-danger">{actionError}</p>}
                            </DialogBody>
                            <DialogFooter>
                                <Button variant="secondary" onClick={() => setReasonPrompt(null)} disabled={isActioningPrompt}>
                                    Voltar
                                </Button>
                                <Button
                                    type="submit"
                                    variant="danger"
                                    disabled={reasonRequired && !reasonText.trim()}
                                    loading={isActioningPrompt}
                                >
                                    {isActioningPrompt ? 'Aguarde...' : promptConfirmLabel}
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>
            )}

            <ConfirmDialog
                open={approving !== null}
                title={`Aprovar a reserva ${approving?.protocol ?? ''}?`}
                message={
                    approving
                        ? `${approving.common_area?.name ?? 'Área removida'}, ${formatReservationPeriod(approving.start_time, approving.end_time)}. O morador é avisado pelo WhatsApp.`
                        : ''
                }
                confirmLabel="Aprovar"
                loading={approving !== null && actioningId === approving.id}
                onConfirm={confirmApproval}
                onCancel={() => setApproving(null)}
            />
        </>
    );

    return {
        actioningId,
        approve: (reservation) => setApproving(reservation),
        deny: (reservation) => openReasonPrompt(reservation, 'denied'),
        cancel: (reservation) => openReasonPrompt(reservation, 'canceled'),
        complete: (reservation) => void run(reservation, 'completed'),
        close: () => {
            setApproving(null);
            setReasonPrompt(null);
        },
        dialogs,
    };
}
