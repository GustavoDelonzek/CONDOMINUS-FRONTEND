import { useEffect, useRef, useState } from 'react';
import { Alert } from '@/components/ui/Alert';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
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
import { Button } from '@/components/ui/Button';
import { FieldGroup, Form, FormField } from '@/components/ui/FormField';
import { Combobox, type ComboboxOption } from '@/components/ui/Combobox';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { Sheet, SheetBody, SheetContent, SheetFooter, SheetHeader } from '@/components/ui/Sheet';
import { Skeleton } from '@/components/ui/Skeleton';

/**
 * What comes filled in: a free period picked on the week calendar (#53: area, day and period) or the
 * resident picked in the global search ("Nova reserva para Ana Ribeiro", FRONT #62).
 */
export interface ReservationFormInitial {
    areaId?: string;
    /** YYYY-MM-DD in the condominium's time zone, as the availability returns it. */
    day?: string;
    slot?: AvailabilitySlot;
    /** Id of the resident (membership). */
    residentId?: string;
}

interface ReservationFormDrawerProps {
    /** Aberto; `false` durante a animação de saída (`useOverlayPresence`). Padrão: `true`. */
    open?: boolean;
    condominiumId: string;
    initial?: ReservationFormInitial;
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

/** The resident as an option of the combobox: name, and the unit beside it. */
function residentOption(resident: BackendResident): ComboboxOption {
    return { value: resident.id, label: resident.full_name, description: residentUnitLabel(resident) };
}

function residentUnitLabel(resident: BackendResident) {
    if (!resident.unit) return 'Sem unidade';
    return [resident.unit.block?.name, `Unidade ${resident.unit.number}`].filter(Boolean).join(' · ');
}

export function ReservationFormDrawer({ open = true, condominiumId, initial, onClose, onCreated }: ReservationFormDrawerProps) {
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
    const form = useForm<ReservationFormInput, unknown, ReservationFormOutput>({
        resolver: zodResolver(reservationFormSchema),
        defaultValues: { areaId: initial?.areaId ?? '', notes: '' },
    });
    const {
        register,
        handleSubmit,
        control,
        setValue,
        formState: { isSubmitting: submitting },
    } = form;
    const areaId = useWatch({ control, name: 'areaId' });
    const [availabilityToken, setAvailabilityToken] = useState(0);
    const [availability, setAvailability] = useState<{
        key: string;
        days: AvailabilityDay[];
        timezone: string;
        error: string | null;
    } | null>(null);
    const [day, setDay] = useState(initial?.day ?? '');
    const [slot, setSlot] = useState<AvailabilitySlot | null>(initial?.slot ?? null);
    const initialDay = initial?.day;
    const daysRef = useRef<HTMLDivElement>(null);

    const [submitError, setSubmitError] = useState<string | null>(null);

    const resultsKey = `${condominiumId}|${search}`;

    // The resident of "Nova reserva para …": only an active resident with a unit can book.
    const initialResidentId = initial?.residentId;
    useEffect(() => {
        if (!initialResidentId) return;
        let cancelled = false;
        residentService
            .getResident(condominiumId, initialResidentId)
            .then((found) => {
                if (!cancelled && found.status === 'active' && found.unit_id) setResident((current) => current ?? found);
            })
            .catch(() => {
                // Not found or offline: the field stays empty for the syndic to pick.
            });
        return () => {
            cancelled = true;
        };
    }, [condominiumId, initialResidentId]);

    useEffect(() => {
        let cancelled = false;
        commonAreaService
            .listCommonAreas(condominiumId, 100)
            .then((result) => {
                if (cancelled) return;
                const active = result.items.filter((area) => area.is_active);
                setAreas(active);
                if (active.length === 1 && !initialDay) setValue('areaId', active[0].id);
            })
            .catch((err) => {
                if (!cancelled) setAreasError(describeApiError(err, 'Não foi possível carregar as áreas.'));
            });
        return () => {
            cancelled = true;
        };
    }, [condominiumId, setValue, initialDay]);

    useEffect(() => {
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
    }, [condominiumId, search]);

    const availabilityKey = `${areaId}|${availabilityToken}`;

    useEffect(() => {
        if (!areaId) return;
        let cancelled = false;
        const key = `${areaId}|${availabilityToken}`;
        // Without "from" the API starts at today in the condominium's zone. A day picked on the
        // calendar beyond that window moves it, so the day stays among the options.
        let to = shiftDay(toLocalDateString(new Date().toISOString()), AVAILABILITY_DAYS - 1);
        let from: string | undefined;
        if (initialDay && initialDay > to) {
            to = initialDay;
            from = shiftDay(initialDay, -(AVAILABILITY_DAYS - 1));
        }
        commonAreaService
            .getAvailability(condominiumId, areaId, { from, to })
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
    }, [condominiumId, areaId, availabilityToken, initialDay]);

    const currentResults = results?.key === resultsKey ? results : null;
    const currentAvailability = availability?.key === availabilityKey ? availability : null;
    const days = currentAvailability?.days ?? [];
    // The day and period picked stay only while the API still offers them.
    const selectedDay = days.find((d) => d.date === day) ?? null;
    const selectedSlot =
        selectedDay && slot
            ? (selectedDay.slots.find((s) => s.start_time === slot.start_time && s.end_time === slot.end_time) ?? null)
            : null;

    // The day picked on the calendar may be far down the list of days: it is scrolled into view.
    const hasDays = days.length > 0;
    useEffect(() => {
        if (!hasDays) return;
        daysRef.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' });
    }, [hasDays]);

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
        <Sheet
            open={open}
            onOpenChange={(open) => {
                if (!open && !submitting) onClose();
            }}
        >
            <SheetContent size="md">
                <Form {...form}>
                    <form onSubmit={handleSubmit(save)} noValidate className="flex min-h-0 flex-1 flex-col">
                        <SheetHeader
                            title="Nova reserva"
                            description="Feita pelo síndico, já entra confirmada."
                            closeDisabled={submitting}
                        />

                        <SheetBody className="flex flex-col gap-6">
                            <FormField label="Morador" required>
                                <Combobox
                                    value={resident?.id ?? ''}
                                    onChange={(id) => {
                                        const picked = currentResults?.items.find((r) => r.id === id);
                                        if (picked) setResident(picked);
                                        setSubmitError(null);
                                    }}
                                    selectedOption={resident ? residentOption(resident) : null}
                                    options={(currentResults?.items ?? []).map(residentOption)}
                                    onSearchChange={setSearchText}
                                    loading={!currentResults}
                                    disabled={submitting}
                                    placeholder="Selecione o morador"
                                    searchPlaceholder="Nome, unidade ou bloco"
                                    emptyText={
                                        currentResults?.failed
                                            ? 'Não foi possível buscar os moradores.'
                                            : search
                                              ? 'Nenhum morador ativo com unidade encontrado.'
                                              : 'Nenhum morador ativo com unidade. Cadastre em Moradores.'
                                    }
                                    footer={currentResults?.hasMore ? 'Refine a busca para ver mais.' : undefined}
                                    data-autofocus
                                />
                            </FormField>

                            <FormField
                                label="Área"
                                name="areaId"
                                required
                                hint={
                                    areasError ? (
                                        <span className="text-danger">{areasError}</span>
                                    ) : areas?.length === 0 ? (
                                        'Nenhuma área ativa. Cadastre em Áreas comuns.'
                                    ) : undefined
                                }
                            >
                                <Select
                                    {...register('areaId', { onChange: changeArea })}
                                    // Controlled: the options arrive after the drawer opens.
                                    value={areaId}
                                    disabled={submitting || !areas}
                                >
                                    <option value="">{areas ? 'Selecione a área' : 'Carregando...'}</option>
                                    {(areas ?? []).map((area) => (
                                        <option key={area.id} value={area.id}>
                                            {area.name}
                                        </option>
                                    ))}
                                </Select>
                            </FormField>

                            {areaId && (
                                <FieldGroup legend="Data">
                                    {!currentAvailability ? (
                                        <div role="status" className="flex flex-wrap gap-2">
                                            <span className="sr-only">Carregando horários livres...</span>
                                            {[0, 1, 2, 3, 4].map((i) => (
                                                <Skeleton key={i} className="h-11 w-20" />
                                            ))}
                                        </div>
                                    ) : currentAvailability.error ? (
                                        <div className="flex items-center gap-3">
                                            <p className="text-caption text-danger">{currentAvailability.error}</p>
                                            <Button variant="ghost" size="sm" onClick={() => setAvailabilityToken((t) => t + 1)}>
                                                Tentar de novo
                                            </Button>
                                        </div>
                                    ) : days.length === 0 ? (
                                        <p className="text-caption text-muted-foreground">
                                            Nenhum horário livre nos próximos {AVAILABILITY_DAYS} dias.
                                        </p>
                                    ) : (
                                        <div ref={daysRef} className="flex flex-wrap gap-2 max-h-40 overflow-y-auto">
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
                                                    className={`min-h-11 md:min-h-8 px-3 rounded-md border text-caption font-medium transition-colors cursor-pointer ${
                                                        d.date === selectedDay?.date
                                                            ? 'bg-primary text-primary-foreground border-primary'
                                                            : 'bg-background text-foreground border-border hover:bg-accent'
                                                    }`}
                                                >
                                                    {formatDay(d.date)}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </FieldGroup>
                            )}

                            {selectedDay && currentAvailability && (
                                <FieldGroup legend="Horário">
                                    <div className="flex flex-col gap-2">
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
                                                    className={`flex min-h-11 items-center justify-between gap-3 px-3 py-2 rounded-md border text-body-sm transition-colors cursor-pointer ${
                                                        active
                                                            ? 'bg-primary-soft border-primary text-foreground'
                                                            : 'bg-background border-border text-foreground hover:bg-accent'
                                                    }`}
                                                >
                                                    <span className="font-medium">{s.label}</span>
                                                    <span className="text-caption text-muted-foreground tabular-nums">
                                                        {formatSlotHours(s, currentAvailability.timezone)}
                                                    </span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </FieldGroup>
                            )}

                            <FormField label="Observações" name="notes" optional>
                                <Textarea
                                    {...register('notes')}
                                    maxLength={1000}
                                    disabled={submitting}
                                    placeholder="Ex.: Aniversário, cerca de 30 convidados."
                                />
                            </FormField>

                            {submitError && (
                                <Alert tone="danger">
                                    <p>{submitError}</p>
                                </Alert>
                            )}
                        </SheetBody>

                        <SheetFooter>
                            <Button variant="secondary" size="lg" onClick={onClose} disabled={submitting}>
                                Cancelar
                            </Button>
                            <Button type="submit" size="lg" disabled={!canSubmit} loading={submitting}>
                                {submitting ? 'Reservando...' : 'Reservar'}
                            </Button>
                        </SheetFooter>
                    </form>
                </Form>
            </SheetContent>
        </Sheet>
    );
}

