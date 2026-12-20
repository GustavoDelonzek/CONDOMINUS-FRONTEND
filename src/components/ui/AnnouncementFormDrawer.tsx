import { useEffect, useState, type ReactNode } from 'react';
import { useForm, useWatch, type Path } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Clock, X } from 'lucide-react';
import * as announcementService from '../../services/announcementService';
import type { BackendAnnouncement } from '../../services/announcementService';
import * as blockService from '../../services/blockService';
import type { BackendBlock } from '../../services/blockService';
import { ApiError } from '../../services/apiClient';
import { describeApiError } from '../../lib/apiErrors';
import {
    ANNOUNCEMENT_MAX_BODY,
    ANNOUNCEMENT_MAX_TITLE,
    GRADUAL_SENDING_NOTICE,
    announcementMessage,
} from '../../lib/announcements';
import {
    announcementFormSchema,
    type AnnouncementFormInput,
    type AnnouncementFormOutput,
} from '../../lib/schemas';
import { WhatsAppPreview } from './WhatsAppPreview';

interface AnnouncementFormDrawerProps {
    condominiumId: string;
    onClose: () => void;
    onCreated: (announcement: BackendAnnouncement) => void;
    /** The request failed without an answer: it may have been created; the list should reload. */
    onUncertain?: () => void;
}

/** Refusals of the API worded in Portuguese (CONDOMINUS#17): 5 a day, nobody to send to. */
const ANNOUNCEMENT_RULE_CODES = ['ANNOUNCEMENT_DAILY_LIMIT', 'ANNOUNCEMENT_NO_RECIPIENTS'];

/** API field of a 422 -> form field and its message (the API answers these in English). */
const API_FIELDS: Record<string, { field: Path<AnnouncementFormInput>; message: string }> = {
    title: {
        field: 'title',
        message: `Revise o título: uma linha só, sem asteriscos, até ${ANNOUNCEMENT_MAX_TITLE} caracteres.`,
    },
    body: { field: 'body', message: `Revise o texto: até ${ANNOUNCEMENT_MAX_BODY} caracteres.` },
    audience: { field: 'audience', message: 'Escolha para quem vai o comunicado.' },
    block_id: { field: 'blockId', message: 'Bloco não encontrado neste condomínio. Escolha outro.' },
};

const inputClass =
    'w-full px-3 py-2 text-sm bg-input-background border border-border rounded-lg text-foreground ' +
    'placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand/60 transition-colors ' +
    'disabled:opacity-60';

/** Sem resposta (rede, timeout, 5xx): o comunicado pode ter sido criado mesmo assim. */
const UNCERTAIN_SEND_MESSAGE =
    'Não deu para confirmar o envio. Confira na lista se o comunicado foi criado antes de tentar de novo.';

export function AnnouncementFormDrawer({ condominiumId, onClose, onCreated, onUncertain }: AnnouncementFormDrawerProps) {
    const {
        register,
        handleSubmit,
        control,
        setError,
        formState: { errors },
    } = useForm<AnnouncementFormInput, unknown, AnnouncementFormOutput>({
        resolver: zodResolver(announcementFormSchema),
        mode: 'onTouched',
        defaultValues: { title: '', body: '', audience: 'all', blockId: '' },
    });

    const [blocks, setBlocks] = useState<BackendBlock[] | null>(null);
    const [blocksError, setBlocksError] = useState(false);

    // Filled when the form is valid: the syndic confirms before anything is sent.
    const [pending, setPending] = useState<AnnouncementFormOutput | null>(null);
    const [sending, setSending] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);
    // The last send got no answer: it may have gone, so "Enviar" stays off until the syndic goes back.
    const [uncertain, setUncertain] = useState(false);

    useEffect(() => {
        let cancelled = false;
        blockService
            .listBlocks(condominiumId, 100)
            .then((result) => {
                if (cancelled) return;
                setBlocks([...result.items].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { numeric: true })));
            })
            .catch(() => {
                if (!cancelled) setBlocksError(true);
            });
        return () => {
            cancelled = true;
        };
    }, [condominiumId]);

    const values = useWatch({ control });
    const title = values.title ?? '';
    const body = values.body ?? '';
    const isBlock = values.audience === 'block';
    const canContinue = announcementFormSchema.safeParse(values).success;

    const blockName = (id: string | undefined) => blocks?.find((b) => b.id === id)?.name ?? 'Bloco';

    function review(data: AnnouncementFormOutput) {
        setSubmitError(null);
        setPending(data);
    }

    async function send() {
        if (!pending) return;
        setSending(true);
        setSubmitError(null);
        try {
            const created = await announcementService.createAnnouncement(condominiumId, pending);
            onCreated(created);
        } catch (err) {
            if (err instanceof ApiError && err.code && ANNOUNCEMENT_RULE_CODES.includes(err.code)) {
                // E.g. "Limite de 5 comunicados por dia atingido. Tente novamente amanhã."
                setSubmitError(err.message);
            } else if (err instanceof ApiError && err.status === 422 && err.errors) {
                let mapped = false;
                for (const field of Object.keys(err.errors)) {
                    const target = API_FIELDS[field];
                    if (!target) continue;
                    setError(target.field, { type: 'server', message: target.message });
                    mapped = true;
                }
                setPending(null);
                if (!mapped) setSubmitError(describeApiError(err, 'Não foi possível enviar o comunicado.'));
            } else if (err instanceof ApiError && (err.status === 0 || err.status >= 500)) {
                // No idempotency on the API: a second click could send it twice.
                setSubmitError(UNCERTAIN_SEND_MESSAGE);
                setUncertain(true);
                onUncertain?.();
            } else {
                setSubmitError(describeApiError(err, 'Não foi possível enviar o comunicado.'));
            }
        } finally {
            setSending(false);
        }
    }

    const preview = announcementMessage(title || 'Título do comunicado', body || 'Texto do comunicado.');

    return (
        <>
            <div className="fixed inset-0 bg-black/30 z-40" onClick={() => !sending && onClose()} />

            <aside
                role="dialog"
                aria-modal="true"
                aria-labelledby="announcement-form-title"
                onKeyDown={(e) => {
                    if (e.key === 'Escape' && !sending) onClose();
                }}
                className="fixed top-0 right-0 h-full w-full sm:w-[480px] bg-card border-l border-border z-50 flex flex-col shadow-2xl"
            >
                <form onSubmit={handleSubmit(review)} noValidate className="flex flex-col h-full">
                    <div className="flex items-start justify-between px-6 pt-6 pb-5 border-b border-border">
                        <div>
                            <h2 id="announcement-form-title" className="text-base font-semibold text-foreground">
                                {pending ? 'Confirmar envio' : 'Novo comunicado'}
                            </h2>
                            <p className="text-xs text-muted-foreground mt-0.5">
                                {pending
                                    ? 'Depois de enviado, o comunicado não pode ser editado nem cancelado.'
                                    : 'Enviado pelo WhatsApp aos moradores e proprietários com unidade.'}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={sending}
                            title="Fechar"
                            aria-label="Fechar"
                            className="inline-flex items-center justify-center min-w-11 min-h-11 text-muted-foreground hover:text-foreground transition-colors mt-0.5 cursor-pointer"
                        >
                            <X size={18} />
                        </button>
                    </div>

                    {pending ? (
                        <div className="flex-1 overflow-y-auto px-6 py-5 flex flex-col gap-5">
                            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                                <dt className="text-muted-foreground">Para</dt>
                                <dd className="font-semibold text-foreground">
                                    {pending.audience === 'block'
                                        ? `Moradores do ${blockName(pending.block_id)}`
                                        : 'Todos os moradores'}
                                </dd>
                                <dt className="text-muted-foreground">Título</dt>
                                <dd className="text-foreground break-words">{pending.title}</dd>
                            </dl>

                            <p className="text-xs text-muted-foreground">
                                Recebem os moradores e proprietários ativos com telefone{' '}
                                {pending.audience === 'block' ? 'de unidades deste bloco' : 'do condomínio'}, uma vez por
                                pessoa. Quem pediu para parar (PARAR) não recebe. Ao enviar, o painel mostra quantas
                                pessoas vão receber.
                            </p>

                            <div className="flex flex-col gap-1.5">
                                <p className="text-xs font-medium text-foreground">Como chega no WhatsApp</p>
                                <WhatsAppPreview text={announcementMessage(pending.title, pending.body)} />
                            </div>

                            <div
                                role="note"
                                className="flex items-start gap-3 bg-amber-50 border border-amber-200 text-amber-800 text-sm rounded-lg px-4 py-3"
                            >
                                <Clock size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                                <p>{GRADUAL_SENDING_NOTICE}</p>
                            </div>

                            {submitError && (
                                <p role="alert" className="text-sm text-destructive">
                                    {submitError}
                                </p>
                            )}
                        </div>
                    ) : (
                        <div className="flex-1 overflow-y-auto px-6 py-5 flex flex-col gap-5">
                            <Field
                                label="Título"
                                htmlFor="announcement-title"
                                error={errors.title?.message}
                                counter={`${title.length}/${ANNOUNCEMENT_MAX_TITLE}`}
                            >
                                <input
                                    id="announcement-title"
                                    type="text"
                                    {...register('title')}
                                    maxLength={ANNOUNCEMENT_MAX_TITLE}
                                    autoFocus
                                    placeholder="Ex.: Falta de água na quinta"
                                    className={inputClass}
                                />
                            </Field>

                            <Field
                                label="Texto"
                                htmlFor="announcement-body"
                                error={errors.body?.message}
                                counter={`${body.length}/${ANNOUNCEMENT_MAX_BODY}`}
                            >
                                <textarea
                                    id="announcement-body"
                                    {...register('body')}
                                    maxLength={ANNOUNCEMENT_MAX_BODY}
                                    rows={6}
                                    placeholder="Ex.: Haverá manutenção na rede de água na quinta, das 8h às 12h. Separe água para o período."
                                    className={`${inputClass} resize-y`}
                                />
                            </Field>

                            <Field label="Para quem" htmlFor="announcement-audience" error={errors.audience?.message}>
                                <select id="announcement-audience" {...register('audience')} className={inputClass}>
                                    <option value="all">Todos os moradores</option>
                                    <option value="block">Moradores de um bloco</option>
                                </select>
                            </Field>

                            {isBlock && (
                                <Field label="Bloco" htmlFor="announcement-block" error={errors.blockId?.message}>
                                    <select
                                        id="announcement-block"
                                        {...register('blockId')}
                                        // Controlled: the block list may arrive after the drawer opens.
                                        value={values.blockId ?? ''}
                                        disabled={!blocks}
                                        className={inputClass}
                                    >
                                        <option value="">{blocks ? 'Selecione o bloco' : 'Carregando...'}</option>
                                        {blocks?.map((b) => (
                                            <option key={b.id} value={b.id}>
                                                {b.name}
                                            </option>
                                        ))}
                                    </select>
                                    {blocksError && (
                                        <p className="text-caption text-destructive">Não foi possível carregar os blocos.</p>
                                    )}
                                    {blocks && blocks.length === 0 && (
                                        <p className="text-caption text-muted-foreground">Nenhum bloco cadastrado.</p>
                                    )}
                                </Field>
                            )}

                            <div className="flex flex-col gap-1.5">
                                <p className="text-xs font-medium text-foreground">Prévia no WhatsApp</p>
                                <WhatsAppPreview text={preview} />
                                <p className="text-caption text-muted-foreground">
                                    O pedido de confirmação ("Responda 1") só vai quando o bot pode esperar a resposta da pessoa.
                                </p>
                            </div>

                            {submitError && (
                                <p role="alert" className="text-sm text-destructive">
                                    {submitError}
                                </p>
                            )}
                        </div>
                    )}

                    <div className="px-6 py-4 border-t border-border flex items-center gap-3">
                        {pending ? (
                            <>
                                {/* Keys: a double click on "Revisar e enviar" must not land on this button. */}
                                <button
                                    key="send"
                                    type="button"
                                    onClick={() => void send()}
                                    disabled={sending || uncertain}
                                    className="flex-1 py-2.5 bg-brand text-white text-sm font-semibold rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                                >
                                    {sending ? 'Enviando...' : 'Enviar comunicado'}
                                </button>
                                <button
                                    key="back"
                                    type="button"
                                    onClick={() => {
                                        setPending(null);
                                        setSubmitError(null);
                                        setUncertain(false);
                                    }}
                                    disabled={sending}
                                    className="px-5 py-2.5 border border-border text-sm font-medium text-foreground rounded-lg hover:bg-accent transition-colors disabled:opacity-50 cursor-pointer"
                                >
                                    Voltar e editar
                                </button>
                            </>
                        ) : (
                            <>
                                <button
                                    key="review"
                                    type="submit"
                                    disabled={!canContinue}
                                    className="flex-1 py-2.5 bg-brand text-white text-sm font-semibold rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                                >
                                    Revisar e enviar
                                </button>
                                <button
                                    key="cancel"
                                    type="button"
                                    onClick={onClose}
                                    className="px-5 py-2.5 border border-border text-sm font-medium text-foreground rounded-lg hover:bg-accent transition-colors cursor-pointer"
                                >
                                    Cancelar
                                </button>
                            </>
                        )}
                    </div>
                </form>
            </aside>
        </>
    );
}

function Field({
    label,
    htmlFor,
    error,
    counter,
    children,
}: {
    label: string;
    htmlFor: string;
    error?: string | null;
    /** "42/120": characters typed of the limit. */
    counter?: string;
    children: ReactNode;
}) {
    return (
        <div className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-2">
                <label htmlFor={htmlFor} className="text-xs font-medium text-foreground">
                    {label}
                </label>
                {counter && (
                    <span className="text-caption text-muted-foreground tabular-nums">
                        {counter}
                    </span>
                )}
            </div>
            {children}
            {error && <p className="text-caption text-destructive">{error}</p>}
        </div>
    );
}
