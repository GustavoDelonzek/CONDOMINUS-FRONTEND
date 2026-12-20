import { useEffect, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import type { BackendCommonArea, BookingRules, BookingSlot } from '../../services/commonAreaService';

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
            setCapacity(area.capacity);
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
        <>
            <div
                className={`fixed inset-0 bg-black/30 z-40 transition-opacity duration-300 ${open ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
                onClick={onClose}
            />

            <aside
                className={`
                    fixed top-0 right-0 h-full w-full sm:w-[420px] bg-card border-l border-border
                    z-50 flex flex-col shadow-2xl
                    transition-transform duration-300 ease-in-out
                    ${open ? 'translate-x-0' : 'translate-x-full'}
                `}
            >
                <div className="flex items-start justify-between px-6 pt-6 pb-5 border-b border-border">
                    <div>
                        <h2 className="text-base font-semibold text-foreground">Editar Área Comum</h2>
                        <p className="text-xs text-muted-foreground mt-0.5">{area?.name}</p>
                    </div>
                    <button
                        onClick={onClose}
                        aria-label="Fechar"
                        className="inline-flex items-center justify-center min-w-11 min-h-11 -m-2.5 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                    >
                        <X size={18} />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto px-6 py-5 flex flex-col gap-5">
                    <div className="grid grid-cols-[1fr_8rem] gap-4">
                        <Field label="Nome">
                            <input
                                type="text"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                className={inputClass}
                            />
                        </Field>
                        <Field label="Capacidade (pessoas)">
                            <input
                                type="number"
                                min={1}
                                max={MAX_CAPACITY}
                                step={1}
                                value={capacity ?? ''}
                                onChange={(e) => setCapacity(toNumber(e.target.value))}
                                className={inputClass}
                            />
                        </Field>
                    </div>

                    <div className="pt-2 border-t border-border">
                        <p className="text-xs font-bold uppercase tracking-wider text-brand mb-1">Períodos de reserva</p>
                        <p className="text-xs text-muted-foreground mb-4">
                            {usesSlots
                                ? 'O morador escolhe um destes períodos. Fim antes do início termina no dia seguinte.'
                                : 'Sem períodos, a área é reservada pelo dia inteiro, da abertura ao fechamento.'}
                        </p>

                        {usesSlots ? (
                            <div className="flex flex-col gap-3">
                                {rules.slots.map((slot, index) => (
                                    <div key={index} className="flex items-end gap-2">
                                        <Field label="Nome" className="flex-1 min-w-0">
                                            <input
                                                type="text"
                                                value={slot.label}
                                                maxLength={MAX_SLOT_LABEL}
                                                placeholder="Ex.: Noite"
                                                onChange={(e) => updateSlot(index, { label: e.target.value })}
                                                className={inputClass}
                                            />
                                        </Field>
                                        <Field label="Início" className="w-[6.5rem] shrink-0">
                                            <input
                                                type="time"
                                                value={slot.start}
                                                onChange={(e) => updateSlot(index, { start: e.target.value })}
                                                className={inputClass}
                                            />
                                        </Field>
                                        <Field label="Fim" className="w-[6.5rem] shrink-0">
                                            <input
                                                type="time"
                                                value={slot.end}
                                                onChange={(e) => updateSlot(index, { end: e.target.value })}
                                                className={inputClass}
                                            />
                                        </Field>
                                        <button
                                            type="button"
                                            onClick={() => removeSlot(index)}
                                            aria-label={`Remover período ${slot.label || index + 1}`}
                                            className="inline-flex items-center justify-center min-w-11 min-h-11 -mx-1.5 text-muted-foreground hover:text-destructive transition-colors cursor-pointer"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="grid grid-cols-2 gap-4">
                                <Field label="Abre às">
                                    <input
                                        type="time"
                                        value={rules.opens_at}
                                        onChange={(e) => updateRule('opens_at', e.target.value)}
                                        className={inputClass}
                                    />
                                </Field>
                                <Field label="Fecha às">
                                    <input
                                        type="time"
                                        value={rules.closes_at}
                                        onChange={(e) => updateRule('closes_at', e.target.value)}
                                        className={inputClass}
                                    />
                                </Field>
                            </div>
                        )}

                        {rules.slots.length < MAX_SLOTS && (
                            <button
                                type="button"
                                onClick={addSlot}
                                className="mt-3 inline-flex items-center gap-1.5 min-h-11 text-sm font-medium text-brand hover:opacity-80 transition-opacity cursor-pointer"
                            >
                                <Plus size={16} /> Adicionar período
                            </button>
                        )}
                    </div>

                    <div className="pt-2 border-t border-border">
                        <p className="text-xs font-bold uppercase tracking-wider text-brand mb-4">Regras de Reserva</p>

                        <div className="grid grid-cols-2 gap-4">
                            <Field label="Antecedência mínima (h)">
                                <input
                                    type="number"
                                    min={0}
                                    placeholder={String(DEFAULT_MIN_ADVANCE_HOURS)}
                                    value={rules.min_advance_hours ?? ''}
                                    onChange={(e) => updateRule('min_advance_hours', toNumber(e.target.value))}
                                    className={inputClass}
                                />
                            </Field>
                            <Field label="Antecedência máxima (dias)">
                                <input
                                    type="number"
                                    min={1}
                                    max={MAX_ADVANCE_DAYS_LIMIT}
                                    step={1}
                                    placeholder={String(DEFAULT_MAX_ADVANCE_DAYS)}
                                    value={rules.max_advance_days ?? ''}
                                    onChange={(e) => updateRule('max_advance_days', toNumber(e.target.value))}
                                    className={inputClass}
                                />
                            </Field>
                        </div>

                        <div className="grid grid-cols-2 gap-4 mt-4">
                            <Field label="Limite por unidade/mês">
                                <input
                                    type="number"
                                    min={1}
                                    value={rules.max_reservations_per_unit_per_month ?? ''}
                                    onChange={(e) => updateRule('max_reservations_per_unit_per_month', toNumber(e.target.value))}
                                    className={inputClass}
                                />
                            </Field>
                            <Field label="Taxa (R$)">
                                <input
                                    type="number"
                                    min={0}
                                    step="0.01"
                                    value={rules.fee ?? ''}
                                    onChange={(e) => updateRule('fee', toNumber(e.target.value))}
                                    className={inputClass}
                                />
                            </Field>
                        </div>

                        <label className="flex items-center gap-2 mt-4 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={rules.requires_approval}
                                onChange={(e) => updateRule('requires_approval', e.target.checked)}
                                className="w-4 h-4 rounded border-border text-brand focus:ring-brand/30"
                            />
                            <span className="text-sm text-foreground">Requer aprovação do síndico</span>
                        </label>
                    </div>

                    {formError && <p className="text-xs text-destructive">{formError}</p>}
                    {submitError && <p className="text-xs text-destructive">{submitError}</p>}
                </div>

                <div className="px-6 py-4 border-t border-border flex items-center gap-3">
                    <button
                        onClick={handleSubmit}
                        disabled={submitting || !name.trim() || !!formError}
                        className="flex-1 py-2.5 bg-brand text-white text-sm font-semibold rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {submitting ? 'Salvando...' : 'Salvar Alterações'}
                    </button>
                    <button
                        onClick={onClose}
                        disabled={submitting}
                        className="px-5 py-2.5 border border-border text-sm font-medium text-foreground rounded-lg hover:bg-accent transition-colors disabled:opacity-50"
                    >
                        Cancelar
                    </button>
                </div>
            </aside>
        </>
    );
}

const inputClass =
    'w-full px-3 py-2 text-sm bg-input-background border border-border rounded-lg ' +
    'text-foreground placeholder:text-muted-foreground ' +
    'focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand/60 transition-colors';

function Field({ label, className = '', children }: { label: string; className?: string; children: React.ReactNode }) {
    return (
        <div className={`flex flex-col gap-1.5 ${className}`}>
            <label className="text-xs font-medium text-foreground">{label}</label>
            {children}
        </div>
    );
}
