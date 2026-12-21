import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { BackendCommonArea, BookingRules, BookingSlot } from '../../services/commonAreaService';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { Checkbox } from '@/components/ui/Checkbox';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { TimePicker } from '@/components/ui/TimePicker';
import { formatTimeSpan } from '@/lib/dateInput';
import { Sheet, SheetBody, SheetContent, SheetFooter, SheetHeader } from '@/components/ui/Sheet';

export interface EditCommonAreaPayload {
    name: string;
    capacity: number | null;
    booking_rules: BookingRules;
}

interface EditCommonAreaDrawerProps {
    area: BackendCommonArea | null;
    onClose: () => void;
    onSubmit: (payload: EditCommonAreaPayload) => Promise<void>;
}

/** Defaults of the API (BookingRules.php), shown when the area sets none. */
const DEFAULT_OPENS_AT = '08:00';
const DEFAULT_CLOSES_AT = '22:00';
const DEFAULT_MIN_ADVANCE_HOURS = 24;
const DEFAULT_MAX_ADVANCE_DAYS = 60;
const MAX_SLOTS = 8;
const MAX_SLOT_LABEL = 24;
/** Same limits as UpdateCommonAreaRequest.php. */
const MAX_CAPACITY = 10000;
const MAX_ADVANCE_DAYS_LIMIT = 365;

interface FormRules {
    slots: BookingSlot[];
    opens_at: string;
    closes_at: string;
    min_advance_hours: number | null;
    max_advance_days: number | null;
    max_reservations_per_unit_per_month: number | null;
    requires_approval: boolean;
    fee: number | null;
}

const EMPTY_RULES: FormRules = {
    slots: [],
    opens_at: DEFAULT_OPENS_AT,
    closes_at: DEFAULT_CLOSES_AT,
    min_advance_hours: null,
    max_advance_days: null,
    max_reservations_per_unit_per_month: null,
    requires_approval: false,
    fee: null,
};

function toFormRules(rules: BookingRules | null): FormRules {
    const r = rules ?? {};
    return {
        slots: (r.slots ?? []).map((slot) => ({ label: slot.label ?? '', start: slot.start ?? '', end: slot.end ?? '' })),
        opens_at: r.opens_at || DEFAULT_OPENS_AT,
        closes_at: r.closes_at || DEFAULT_CLOSES_AT,
        min_advance_hours: r.min_advance_hours ?? null,
        max_advance_days: r.max_advance_days ?? null,
        max_reservations_per_unit_per_month: r.max_reservations_per_unit_per_month ?? null,
        requires_approval: !!r.requires_approval,
        fee: r.fee ?? null,
    };
}

function toNumber(value: string): number | null {
    return value ? Number(value) : null;
}

/** Empty (null) is valid: the API falls back to its default. */
function isIntegerInRange(value: number | null, min: number, max: number): boolean {
    return value === null || (Number.isInteger(value) && value >= min && value <= max);
}

export function EditCommonAreaDrawer({ area, onClose, onSubmit }: EditCommonAreaDrawerProps) {
    const [name, setName] = useState('');
    const [capacity, setCapacity] = useState<number | null>(null);
    const [rules, setRules] = useState<FormRules>(EMPTY_RULES);
    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);

    useEffect(() => {
        if (area) {
            setName(area.name);
            // A resposta de criação pode vir sem `capacity` (undefined), que o formulário trata como vazio.
            setCapacity(area.capacity ?? null);
            setRules(toFormRules(area.booking_rules));
            setSubmitError(null);
        }
    }, [area]);

    function updateRule<K extends keyof FormRules>(key: K, value: FormRules[K]) {
        setRules((prev) => ({ ...prev, [key]: value }));
    }

    function updateSlot(index: number, patch: Partial<BookingSlot>) {
        setRules((prev) => ({
            ...prev,
            slots: prev.slots.map((slot, i) => (i === index ? { ...slot, ...patch } : slot)),
        }));
    }

    function addSlot() {
        setRules((prev) => ({ ...prev, slots: [...prev.slots, { label: '', start: '', end: '' }] }));
    }

    function removeSlot(index: number) {
        setRules((prev) => ({ ...prev, slots: prev.slots.filter((_, i) => i !== index) }));
    }

    const usesSlots = rules.slots.length > 0;
    const incompleteSlot = rules.slots.some((slot) => !slot.start || !slot.end);
    const missingHours = !usesSlots && (!rules.opens_at || !rules.closes_at);
    const invalidCapacity = !isIntegerInRange(capacity, 1, MAX_CAPACITY);
    const invalidMaxAdvance = !isIntegerInRange(rules.max_advance_days, 1, MAX_ADVANCE_DAYS_LIMIT);
    const capacityError = invalidCapacity ? `A capacidade deve ser um número inteiro de 1 a ${MAX_CAPACITY}.` : undefined;
    const maxAdvanceError = invalidMaxAdvance
        ? `A antecedência máxima deve ser um número inteiro de 1 a ${MAX_ADVANCE_DAYS_LIMIT} dias.`
        : undefined;
    const formError = invalidCapacity
        ? `A capacidade deve ser um número inteiro de 1 a ${MAX_CAPACITY}.`
        : incompleteSlot
          ? 'Preencha o início e o fim de cada período.'
          : missingHours
            ? 'Preencha os horários de abertura e fechamento.'
            : invalidMaxAdvance
              ? `A antecedência máxima deve ser um número inteiro de 1 a ${MAX_ADVANCE_DAYS_LIMIT} dias.`
              : null;

    async function handleSubmit() {
        if (formError) return;
        setSubmitting(true);
        setSubmitError(null);
        try {
            await onSubmit({
                name,
                capacity,
                booking_rules: {
                    // Keep rules this form does not edit (cancel_until_hours, max_duration_hours),
                    // since the API replaces the whole booking_rules object.
                    ...area?.booking_rules,
                    slots: usesSlots
                        ? rules.slots.map((slot) => ({
                              label: slot.label.trim() || `${slot.start}–${slot.end}`,
                              start: slot.start,
                              end: slot.end,
                          }))
                        : null,
                    // Opening hours only make the whole-day period of an area without periods.
                    ...(usesSlots ? {} : { opens_at: rules.opens_at, closes_at: rules.closes_at }),
                    min_advance_hours: rules.min_advance_hours,
                    max_advance_days: rules.max_advance_days,
                    max_reservations_per_unit_per_month: rules.max_reservations_per_unit_per_month,
                    requires_approval: rules.requires_approval,
                    fee: rules.fee,
                },
            });
        } catch {
            setSubmitError('Não foi possível salvar as alterações.');
        } finally {
            setSubmitting(false);
        }
    }

    const open = !!area;

    return (
        <Sheet
            open={open}
            onOpenChange={(next) => {
                if (!next && !submitting) onClose();
            }}
        >
            <SheetContent size="md">
                <SheetHeader title="Editar área comum" description={area?.name} closeDisabled={submitting} />

                <SheetBody className="flex flex-col gap-5">
                    <div className="grid grid-cols-3 items-start gap-4">
                        <FormField label="Nome" required className="col-span-2">
                            <Input value={name} onChange={(e) => setName(e.target.value)} data-autofocus />
                        </FormField>
                        <FormField label="Capacidade" hint="Pessoas" required error={capacityError}>
                            <Input
                                type="number"
                                min={1}
                                max={MAX_CAPACITY}
                                step={1}
                                value={capacity ?? ''}
                                onChange={(e) => setCapacity(toNumber(e.target.value))}
                            />
                        </FormField>
                    </div>

                    <div className="pt-2 border-t border-border">
                        <h3 className="text-overline text-muted-foreground mb-1">Períodos de reserva</h3>
                        <p className="text-caption text-muted-foreground mb-4">
                            {usesSlots
                                ? 'O morador escolhe um destes períodos. Fim antes do início termina no dia seguinte.'
                                : 'Sem períodos, a área é reservada pelo dia inteiro, da abertura ao fechamento.'}
                        </p>

                        {usesSlots ? (
                            <div className="flex flex-col gap-3">
                                {rules.slots.map((slot, index) => {
                                    const span = formatTimeSpan(slot.start, slot.end, { overnight: true });
                                    const overnight = !!slot.start && !!slot.end && slot.end < slot.start;
                                    return (
                                        <div key={index} className="flex flex-col gap-1">
                                            <div className="flex flex-wrap items-end gap-2 sm:flex-nowrap">
                                                <FormField label="Nome" optional className="basis-full min-w-0 sm:basis-0 sm:flex-1">
                                                    <Input
                                                        value={slot.label}
                                                        maxLength={MAX_SLOT_LABEL}
                                                        placeholder="Ex.: Noite"
                                                        onChange={(e) => updateSlot(index, { label: e.target.value })}
                                                    />
                                                </FormField>
                                                <FormField label="Início" required className="w-28 shrink-0">
                                                    <TimePicker
                                                        value={slot.start}
                                                        onChange={(start) => updateSlot(index, { start })}
                                                        invalid={!slot.start}
                                                    />
                                                </FormField>
                                                <FormField label="Fim" required className="w-28 shrink-0">
                                                    <TimePicker
                                                        value={slot.end}
                                                        onChange={(end) => updateSlot(index, { end })}
                                                        invalid={!slot.end}
                                                    />
                                                </FormField>
                                                <IconButton
                                                    variant="danger"
                                                    onClick={() => removeSlot(index)}
                                                    aria-label={`Remover período ${slot.label || index + 1}`}
                                                    icon={<Trash2 />}
                                                />
                                            </div>
                                            {span && (
                                                <p className="text-caption text-muted-foreground">
                                                    Duração: {span}
                                                    {overnight && ' (termina no dia seguinte)'}
                                                </p>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="grid grid-cols-2 gap-4">
                                <FormField
                                    label="Abre às"
                                    required
                                    error={missingHours && !rules.opens_at ? 'Preencha o horário de abertura.' : undefined}
                                >
                                    <TimePicker value={rules.opens_at} onChange={(time) => updateRule('opens_at', time)} />
                                </FormField>
                                <FormField
                                    label="Fecha às"
                                    required
                                    hint={
                                        formatTimeSpan(rules.opens_at, rules.closes_at)
                                            ? `Aberta por ${formatTimeSpan(rules.opens_at, rules.closes_at)}`
                                            : undefined
                                    }
                                    error={missingHours && !rules.closes_at ? 'Preencha o horário de fechamento.' : undefined}
                                >
                                    <TimePicker value={rules.closes_at} onChange={(time) => updateRule('closes_at', time)} />
                                </FormField>
                            </div>
                        )}

                        {rules.slots.length < MAX_SLOTS && (
                            <Button
                                variant="ghost"
                                className="mt-3"
                                onClick={addSlot}
                                leftIcon={<Plus aria-hidden="true" />}
                            >
                                Adicionar período
                            </Button>
                        )}
                    </div>

                    <div className="pt-2 border-t border-border">
                        <h3 className="text-overline text-muted-foreground mb-4">Regras de reserva</h3>

                        <div className="grid grid-cols-2 gap-4">
                            <FormField label="Antecedência mínima (h)" optional>
                                <Input
                                    type="number"
                                    min={0}
                                    placeholder={String(DEFAULT_MIN_ADVANCE_HOURS)}
                                    value={rules.min_advance_hours ?? ''}
                                    onChange={(e) => updateRule('min_advance_hours', toNumber(e.target.value))}
                                />
                            </FormField>
                            <FormField label="Antecedência máxima (dias)" required error={maxAdvanceError}>
                                <Input
                                    type="number"
                                    min={1}
                                    max={MAX_ADVANCE_DAYS_LIMIT}
                                    step={1}
                                    placeholder={String(DEFAULT_MAX_ADVANCE_DAYS)}
                                    value={rules.max_advance_days ?? ''}
                                    onChange={(e) => updateRule('max_advance_days', toNumber(e.target.value))}
                                />
                            </FormField>
                        </div>

                        <div className="grid grid-cols-2 items-end gap-4 mt-4">
                            <FormField label="Limite por unidade/mês" optional>
                                <Input
                                    type="number"
                                    min={1}
                                    value={rules.max_reservations_per_unit_per_month ?? ''}
                                    onChange={(e) => updateRule('max_reservations_per_unit_per_month', toNumber(e.target.value))}
                                />
                            </FormField>
                            <FormField label="Taxa (R$)" optional>
                                <Input
                                    type="number"
                                    min={0}
                                    step="0.01"
                                    value={rules.fee ?? ''}
                                    onChange={(e) => updateRule('fee', toNumber(e.target.value))}
                                />
                            </FormField>
                        </div>

                        <Checkbox
                            className="mt-4"
                            checked={rules.requires_approval}
                            onCheckedChange={(checked) => updateRule('requires_approval', checked === true)}
                            label="Requer aprovação do síndico"
                        />
                    </div>

                    {incompleteSlot && <p className="text-caption text-danger">Preencha o início e o fim de cada período.</p>}
                    {submitError && <p className="text-caption text-destructive">{submitError}</p>}
                </SheetBody>

                <SheetFooter>
                    <Button variant="secondary" size="lg" onClick={onClose} disabled={submitting}>
                        Cancelar
                    </Button>
                    <Button
                        size="lg"
                        onClick={handleSubmit}
                        disabled={!name.trim() || !!formError}
                        loading={submitting}
                    >
                        {submitting ? 'Salvando...' : 'Salvar alterações'}
                    </Button>
                </SheetFooter>
            </SheetContent>
        </Sheet>
    );
}

