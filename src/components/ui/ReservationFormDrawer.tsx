import { useEffect, useState, type ReactNode } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Search, X } from 'lucide-react';
import * as residentService from '../../services/residentService';
import type { BackendResident } from '../../services/residentService';
import * as commonAreaService from '../../services/commonAreaService';
import type { AvailabilityDay, AvailabilitySlot, BackendCommonArea } from '../../services/commonAreaService';
import * as reservationService from '../../services/reservationService';
import type { BackendReservation } from '../../services/reservationService';
import { ApiError } from '../../services/apiClient';
import { describeApiError } from '../../lib/apiErrors';
import { toLocalDateString } from '../../lib/format';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { reservationFormSchema, type ReservationFormInput, type ReservationFormOutput } from '../../lib/schemas';

interface ReservationFormDrawerProps {
    condominiumId: string;
    onClose: () => void;
    onCreated: (reservation: BackendReservation) => void;
}

/**
 * Days asked at once: the API takes at most 62 per call, and areas allow
 * booking up to 60 days ahead unless they set otherwise.
 */
const AVAILABILITY_DAYS = 61;

/** Rules that depend on the moment or on other reservations: the free periods are asked again. */
const STALE_SLOT_CODES = ['SLOT_TAKEN', 'ADVANCE_TOO_SHORT', 'ADVANCE_TOO_LONG', 'INVALID_SLOT', 'AREA_INACTIVE'];
// Codes of the reservation rules, whose message the API words in Portuguese.
// Every 4xx has a `code` now, so a code alone does not mean a rule.
const BOOKING_RULE_CODES = [...STALE_SLOT_CODES, 'MONTHLY_LIMIT', 'CANCEL_TOO_LATE', 'NOT_CANCELABLE'];

const inputClass =
    'w-full px-3 py-2 text-sm bg-input-background border border-border rounded-lg text-foreground ' +
    'placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand/60 transition-colors ' +
    'disabled:opacity-60';

/** YYYY-MM-DD moved by `delta` days. */
function shiftDay(day: string, delta: number) {
    const [y, m, d] = day.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d + delta)).toISOString().slice(0, 10);
}

/** "sáb., 20/12" for a YYYY-MM-DD day (already in the condominium's zone). */
function formatDay(day: string) {
    const [y, m, d] = day.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('pt-BR', {
        timeZone: 'UTC',
        weekday: 'short',
        day: '2-digit',
        month: '2-digit',
    });
}

/** "18:00–23:00" in the condominium's time zone. */
function formatSlotHours(slot: AvailabilitySlot, timeZone: string) {
    const fmt = (iso: string) =>
        new Date(iso).toLocaleTimeString('pt-BR', { timeZone, hour: '2-digit', minute: '2-digit' });
    return `${fmt(slot.start_time)}–${fmt(slot.end_time)}`;
}

function residentUnitLabel(resident: BackendResident) {
    if (!resident.unit) return 'Sem unidade';
    return [resident.unit.block?.name, `Unidade ${resident.unit.number}`].filter(Boolean).join(' · ');
}

export function ReservationFormDrawer({ condominiumId, onClose, onCreated }: ReservationFormDrawerProps) {
    // Only active areas take reservations.
    const [areas, setAreas] = useState<BackendCommonArea[] | null>(null);
    const [areasError, setAreasError] = useState<string | null>(null);

    // Resident: searched among the active residents of the condominium; the unit comes with them.
    const [resident, setResident] = useState<BackendResident | null>(null);
    const [searchText, setSearchText] = useState('');
    const search = useDebouncedValue(searchText.trim());
    const [results, setResults] = useState<{
        key: string;
        items: BackendResident[];
        failed: boolean;
        hasMore: boolean;
    } | null>(null);

    // Area and notes are typed fields; resident, day and period come from the pickers.
    const {
        register,
        handleSubmit,
        control,
        setValue,
        formState: { errors, isSubmitting: submitting },
    } = useForm<ReservationFormInput, unknown, ReservationFormOutput>({
        resolver: zodResolver(reservationFormSchema),
        defaultValues: { areaId: '', notes: '' },
    });
    const areaId = useWatch({ control, name: 'areaId' });
    const [availabilityToken, setAvailabilityToken] = useState(0);
    const [availability, setAvailability] = useState<{
        key: string;
        days: AvailabilityDay[];
        timezone: string;
        error: string | null;
    } | null>(null);
    const [day, setDay] = useState('');
    const [slot, setSlot] = useState<AvailabilitySlot | null>(null);

    const [submitError, setSubmitError] = useState<string | null>(null);

    const resultsKey = `${condominiumId}|${search}`;

    useEffect(() => {
        let cancelled = false;
        commonAreaService
            .listCommonAreas(condominiumId, 100)
            .then((result) => {
                if (cancelled) return;
                const active = result.items.filter((area) => area.is_active);
                setAreas(active);
                if (active.length === 1) setValue('areaId', active[0].id);
            })
            .catch((err) => {
                if (!cancelled) setAreasError(describeApiError(err, 'Não foi possível carregar as áreas.'));
            });
        return () => {
            cancelled = true;
        };
    }, [condominiumId, setValue]);

    useEffect(() => {
        if (resident) return;
        let cancelled = false;
        const key = `${condominiumId}|${search}`;
        residentService
            .listResidents(condominiumId, { search: search || undefined, status: 'active', role: 'resident', perPage: 8 })
            .then((result) => {
                if (cancelled) return;
                // A reservation is for a unit: a resident without one cannot book.
                setResults({
                    key,
                    items: result.items.filter((r) => r.unit_id),
                    failed: false,
                    hasMore: result.meta.total > result.items.length,
                });
            })
            .catch(() => {
                if (!cancelled) setResults({ key, items: [], failed: true, hasMore: false });
            });
        return () => {
            cancelled = true;
        };
    }, [condominiumId, search, resident]);

    const availabilityKey = `${areaId}|${availabilityToken}`;

    useEffect(() => {
        if (!areaId) return;
        let cancelled = false;
        const key = `${areaId}|${availabilityToken}`;
        // Without "from" the API starts at today in the condominium's zone.
        const to = shiftDay(toLocalDateString(new Date().toISOString()), AVAILABILITY_DAYS - 1);
        commonAreaService
            .getAvailability(condominiumId, areaId, { to })
            .then(({ days, meta }) => {
                if (!cancelled) setAvailability({ key, days, timezone: meta.timezone, error: null });
            })
            .catch((err) => {
                if (!cancelled) {
                    setAvailability({
                        key,
                        days: [],
                        timezone: 'UTC',
                        error: describeApiError(err, 'Não foi possível carregar os horários livres.'),
                    });
                }
            });
        return () => {
            cancelled = true;
        };
    }, [condominiumId, areaId, availabilityToken]);

    const currentResults = results?.key === resultsKey ? results : null;
    const currentAvailability = availability?.key === availabilityKey ? availability : null;
    const days = currentAvailability?.days ?? [];
    // The day and period picked stay only while the API still offers them.
    const selectedDay = days.find((d) => d.date === day) ?? null;
    const selectedSlot =
        selectedDay && slot
            ? (selectedDay.slots.find((s) => s.start_time === slot.start_time && s.end_time === slot.end_time) ?? null)
            : null;

    const canSubmit = !submitting && !!resident?.unit_id && !!areaId && !!selectedSlot;

    function changeArea() {
        setDay('');
        setSlot(null);
        setSubmitError(null);
    }

    async function save(data: ReservationFormOutput) {
        if (!resident?.unit_id || !selectedSlot) return;

        setSubmitError(null);
        try {
            const created = await reservationService.createReservation(condominiumId, {
                common_area_id: data.areaId,
                unit_id: resident.unit_id,
                user_id: resident.user_id,
                start_time: selectedSlot.start_time,
                end_time: selectedSlot.end_time,
                ...(data.notes ? { notes: data.notes } : {}),
            });
            onCreated(created);
        } catch (err) {
            // A rule of the area (period taken, monthly limit, advance): the API words it in Portuguese.
            if (err instanceof ApiError && err.code && BOOKING_RULE_CODES.includes(err.code)) {
                setSubmitError(err.message);
                if (STALE_SLOT_CODES.includes(err.code)) {
                    setSlot(null);
                    setAvailabilityToken((t) => t + 1);
                }
            } else if (err instanceof ApiError && err.status === 422 && (err.errors?.user_id || err.errors?.unit_id)) {
                // The resident left the unit or was deactivated after being picked.
                setSubmitError('O morador selecionado não está mais ativo nesta unidade. Escolha outro.');
                setResident(null);
            } else {
                setSubmitError(describeApiError(err, 'Não foi possível criar a reserva.'));
            }
        }
    }

    return (
        <>
            <div className="fixed inset-0 bg-black/30 z-40" onClick={() => !submitting && onClose()} />

            <aside
                role="dialog"
                aria-modal="true"
                aria-labelledby="reservation-form-title"
                onKeyDown={(e) => {
                    if (e.key === 'Escape' && !submitting) onClose();
                }}
                className="fixed top-0 right-0 h-full w-full sm:w-[440px] bg-card border-l border-border z-50 flex flex-col shadow-2xl"
            >
                <form onSubmit={handleSubmit(save)} noValidate className="flex flex-col h-full">
                    <div className="flex items-start justify-between px-6 pt-6 pb-5 border-b border-border">
                        <div>
                            <h2 id="reservation-form-title" className="text-base font-semibold text-foreground">
                                Nova reserva
                            </h2>
                            <p className="text-xs text-muted-foreground mt-0.5">
                                Feita pelo síndico, já entra confirmada.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={submitting}
                            title="Fechar"
                            aria-label="Fechar"
                            className="inline-flex items-center justify-center min-w-11 min-h-11 text-muted-foreground hover:text-foreground transition-colors mt-0.5 cursor-pointer"
                        >
                            <X size={18} />
                        </button>
                    </div>

                    <div className="flex-1 overflow-y-auto px-6 py-5 flex flex-col gap-6">
                        <Section label="Morador" htmlFor={resident ? undefined : 'reservation-resident-search'}>
                            {resident ? (
                                <div className="flex items-center justify-between gap-3 p-3 bg-accent/40 border border-border rounded-lg">
                                    <div className="min-w-0">
                                        <p className="text-sm font-semibold text-foreground truncate">{resident.full_name}</p>
                                        <p className="text-caption text-muted-foreground">{residentUnitLabel(resident)}</p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setResident(null);
                                            setSubmitError(null);
                                        }}
                                        disabled={submitting}
                                        className="inline-flex items-center min-h-11 px-2 -mr-2 text-xs font-semibold text-brand hover:opacity-80 transition-opacity cursor-pointer shrink-0"
                                    >
                                        Trocar
                                    </button>
                                </div>
                            ) : (
                                <>
                                    <div className="relative">
                                        <Search
                                            size={16}
                                            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                                        />
                                        <input
                                            id="reservation-resident-search"
                                            type="text"
                                            value={searchText}
                                            onChange={(e) => setSearchText(e.target.value)}
                                            maxLength={100}
                                            autoFocus
                                            autoComplete="off"
                                            placeholder="Nome, unidade ou bloco"
                                            className={`${inputClass} pl-9`}
                                        />
                                    </div>
                                    <div className="border border-border rounded-lg divide-y divide-border max-h-56 overflow-y-auto">
                                        {!currentResults ? (
                                            <p className="px-3 py-2.5 text-xs text-muted-foreground">Buscando...</p>
                                        ) : currentResults.failed ? (
                                            <p className="px-3 py-2.5 text-xs text-destructive">
                                                Não foi possível buscar os moradores.
                                            </p>
                                        ) : currentResults.items.length === 0 ? (
                                            <p className="px-3 py-2.5 text-xs text-muted-foreground">
                                                {search
                                                    ? 'Nenhum morador ativo com unidade encontrado.'
                                                    : 'Nenhum morador ativo com unidade. Cadastre em Moradores.'}
                                            </p>
                                        ) : (
                                            <>
                                                {currentResults.items.map((r) => (
                                                    <button
                                                        key={r.id}
                                                        type="button"
                                                        onClick={() => {
                                                            setResident(r);
                                                            setSubmitError(null);
                                                        }}
                                                        className="w-full text-left px-3 py-2.5 hover:bg-accent/50 transition-colors cursor-pointer"
                                                    >
                                                        <p className="text-sm font-medium text-foreground truncate">{r.full_name}</p>
                                                        <p className="text-caption text-muted-foreground">{residentUnitLabel(r)}</p>
                                                    </button>
                                                ))}
                                                {currentResults.hasMore && (
                                                    <p className="px-3 py-2.5 text-caption text-muted-foreground">
                                                        Refine a busca para ver mais.
                                                    </p>
                                                )}
                                            </>
                                        )}
                                    </div>
                                </>
                            )}
                        </Section>

                        <Section label="Área" htmlFor="reservation-area">
                            <select
                                id="reservation-area"
                                {...register('areaId', { onChange: changeArea })}
                                // Controlled: the options arrive after the drawer opens.
                                value={areaId}
                                disabled={submitting || !areas}
                                className={inputClass}
                            >
                                <option value="">{areas ? 'Selecione a área' : 'Carregando...'}</option>
                                {(areas ?? []).map((area) => (
                                    <option key={area.id} value={area.id}>
                                        {area.name}
                                    </option>
                                ))}
                            </select>
                            {errors.areaId && <p className="text-caption text-destructive">{errors.areaId.message}</p>}
                            {areasError && <p className="text-caption text-destructive">{areasError}</p>}
                            {areas?.length === 0 && (
                                <p className="text-caption text-muted-foreground">
                                    Nenhuma área ativa. Cadastre em Áreas Comuns.
                                </p>
                            )}
                        </Section>

                        {areaId && (
                            <Section label="Data">
                                {!currentAvailability ? (
                                    <p className="text-xs text-muted-foreground">Carregando horários livres...</p>
                                ) : currentAvailability.error ? (
                                    <div className="flex items-center gap-3">
                                        <p className="text-xs text-destructive">{currentAvailability.error}</p>
                                        <button
                                            type="button"
                                            onClick={() => setAvailabilityToken((t) => t + 1)}
                                            className="inline-flex items-center min-h-11 text-xs font-semibold text-brand hover:opacity-80 cursor-pointer shrink-0"
                                        >
                                            Tentar de novo
                                        </button>
                                    </div>
                                ) : days.length === 0 ? (
                                    <p className="text-xs text-muted-foreground">
                                        Nenhum horário livre nos próximos {AVAILABILITY_DAYS} dias.
                                    </p>
                                ) : (
                                    <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto" role="group" aria-label="Data">
                                        {days.map((d) => (
                                            <button
                                                key={d.date}
                                                type="button"
                                                aria-pressed={d.date === selectedDay?.date}
                                                onClick={() => {
                                                    setDay(d.date);
                                                    setSlot(null);
                                                    setSubmitError(null);
                                                }}
                                                disabled={submitting}
                                                className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                                                    d.date === selectedDay?.date
                                                        ? 'bg-brand text-white border-brand'
                                                        : 'bg-background text-foreground border-border hover:bg-accent'
                                                }`}
                                            >
                                                {formatDay(d.date)}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </Section>
                        )}

                        {selectedDay && currentAvailability && (
                            <Section label="Horário">
                                <div className="flex flex-col gap-2" role="group" aria-label="Horário">
                                    {selectedDay.slots.map((s) => {
                                        const active =
                                            s.start_time === selectedSlot?.start_time && s.end_time === selectedSlot?.end_time;
                                        return (
                                            <button
                                                key={`${s.start_time}|${s.end_time}`}
                                                type="button"
                                                aria-pressed={active}
                                                onClick={() => {
                                                    setSlot(s);
                                                    setSubmitError(null);
                                                }}
                                                disabled={submitting}
                                                className={`flex items-center justify-between px-3 py-2.5 rounded-lg border text-sm transition-colors cursor-pointer ${
                                                    active
                                                        ? 'bg-brand/10 border-brand text-foreground'
                                                        : 'bg-background border-border text-foreground hover:bg-accent'
                                                }`}
                                            >
                                                <span className="font-medium">{s.label}</span>
                                                <span className="text-xs text-muted-foreground">
                                                    {formatSlotHours(s, currentAvailability.timezone)}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </Section>
                        )}

                        <Section label="Observações (opcional)" htmlFor="reservation-notes">
                            <textarea
                                id="reservation-notes"
                                {...register('notes')}
                                maxLength={1000}
                                disabled={submitting}
                                placeholder="Ex.: Aniversário, cerca de 30 convidados."
                                className={`${inputClass} h-24 resize-none`}
                            />
                            {errors.notes && <p className="text-caption text-destructive">{errors.notes.message}</p>}
                        </Section>

                        {submitError && (
                            <div className="bg-destructive/10 border border-destructive/20 text-destructive text-sm rounded-lg px-4 py-3">
                                {submitError}
                            </div>
                        )}
                    </div>

                    <div className="px-6 py-4 border-t border-border flex items-center gap-3">
                        <button
                            type="submit"
                            disabled={!canSubmit}
                            className="flex-1 py-2.5 bg-brand text-white text-sm font-semibold rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                        >
                            {submitting ? 'Reservando...' : 'Reservar'}
                        </button>
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={submitting}
                            className="px-5 py-2.5 border border-border text-sm font-medium text-foreground rounded-lg hover:bg-accent transition-colors disabled:opacity-50 cursor-pointer"
                        >
                            Cancelar
                        </button>
                    </div>
                </form>
            </aside>
        </>
    );
}

function Section({ label, htmlFor, children }: { label: string; htmlFor?: string; children: ReactNode }) {
    return (
        <div className="flex flex-col gap-2">
            {htmlFor ? (
                <label htmlFor={htmlFor} className="text-xs font-medium text-foreground">
                    {label}
                </label>
            ) : (
                <p className="text-xs font-medium text-foreground">{label}</p>
            )}
            {children}
        </div>
    );
}
