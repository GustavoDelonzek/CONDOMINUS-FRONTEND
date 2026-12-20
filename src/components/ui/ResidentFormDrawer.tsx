import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { X } from 'lucide-react';
import * as residentService from '../../services/residentService';
import type {
    BackendResident,
    ResidentRelationship,
    ResidentRole,
} from '../../services/residentService';
import { describeApiError, fieldErrors } from '../../lib/apiErrors';
import { formatPhone, parsePhone } from '../../lib/phone';

export interface UnitOption {
    id: string;
    label: string;
}

interface ResidentFormDrawerProps {
    condominiumId: string;
    /** null: new resident. */
    resident: BackendResident | null;
    units: UnitOption[];
    unitsError: boolean;
    onClose: () => void;
    /** Notices from the API to show on the page (e.g. "not a mobile"). */
    onSaved: (notices: string[]) => void;
}

const RELATIONSHIP_OPTIONS: { value: ResidentRelationship; label: string }[] = [
    { value: 'owner', label: 'Proprietário' },
    { value: 'tenant', label: 'Inquilino' },
    { value: 'dependent', label: 'Dependente' },
];

const PHONE_INVALID = 'Telefone inválido. Use DDD e número, ex.: (11) 98765-4321.';

const inputClass =
    'w-full px-3 py-2 text-sm bg-input-background border border-border rounded-lg text-foreground ' +
    'placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand/60 transition-colors ' +
    'disabled:opacity-60';

export function ResidentFormDrawer({
    condominiumId,
    resident,
    units,
    unitsError,
    onClose,
    onSaved,
}: ResidentFormDrawerProps) {
    const isEdit = !!resident;

    const [name, setName] = useState(resident?.full_name ?? '');
    const [phone, setPhone] = useState('');
    const [role, setRole] = useState<ResidentRole>(resident?.role ?? 'resident');
    const [unitId, setUnitId] = useState(resident?.unit_id ?? '');
    const [relationship, setRelationship] = useState<ResidentRelationship | ''>(resident?.relationship ?? '');

    // The list has only the masked phone: the edit asks for the full one.
    const [originalPhone, setOriginalPhone] = useState<string | null>(null);
    // What the phone field showed after loading: '' if the detail failed.
    const [loadedPhone, setLoadedPhone] = useState('');
    const [loadingDetail, setLoadingDetail] = useState(isEdit);
    const [detailError, setDetailError] = useState<string | null>(null);

    const [phoneTouched, setPhoneTouched] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [submitError, setSubmitError] = useState<string | null>(null);

    useEffect(() => {
        if (!resident) return;
        let cancelled = false;
        residentService
            .getResident(condominiumId, resident.id)
            .then((detail) => {
                if (cancelled) return;
                setOriginalPhone(detail.phone_number ?? null);
                setLoadedPhone(formatPhone(detail.phone_number));
                setPhone(formatPhone(detail.phone_number));
            })
            .catch((err) => {
                if (!cancelled) setDetailError(describeApiError(err, 'Não foi possível carregar o cadastro.'));
            })
            .finally(() => {
                if (!cancelled) setLoadingDetail(false);
            });
        return () => {
            cancelled = true;
        };
    }, [condominiumId, resident]);

    const parsedPhone = parsePhone(phone);
    // An edit that does not touch the phone keeps the stored one, even if it
    // could not be loaded or does not parse here: the PUT omits it.
    const keepPhone = isEdit && phone === loadedPhone;
    const phoneError =
        errors.phone ?? (phoneTouched && !keepPhone && phone.trim() && !parsedPhone ? PHONE_INVALID : null);
    const isResident = role === 'resident';
    const canSubmit =
        !submitting &&
        !loadingDetail &&
        name.trim() !== '' &&
        (keepPhone || !!parsedPhone) &&
        (!isResident || unitId !== '');

    async function handleSubmit(e: FormEvent) {
        e.preventDefault();
        setPhoneTouched(true);
        if (!canSubmit) return;

        setSubmitting(true);
        setErrors({});
        setSubmitError(null);

        const payload = {
            full_name: name.trim(),
            role,
            unit_id: isResident ? unitId : null,
            relationship: isResident && relationship ? relationship : null,
        };

        try {
            if (resident) {
                // The phone identifies the person in the bot: send it only when it changed.
                const phoneChanged = !keepPhone && !!parsedPhone && parsedPhone.e164 !== originalPhone;
                await residentService.updateResident(condominiumId, resident.id, {
                    ...payload,
                    ...(phoneChanged ? { phone: parsedPhone.e164 } : {}),
                });
                onSaved([]);
            } else if (parsedPhone) {
                const { meta } = await residentService.createResident(condominiumId, {
                    ...payload,
                    phone: parsedPhone.e164,
                });
                onSaved([meta.notice, meta.phone_warning].filter((m): m is string => !!m));
            }
        } catch (err) {
            const fields = fieldErrors(err);
            setErrors(fields);
            const known = ['full_name', 'phone', 'role', 'unit_id', 'relationship'];
            const other = Object.entries(fields).find(([field]) => !known.includes(field));
            if (Object.keys(fields).length === 0 || other) {
                setSubmitError(other?.[1] ?? describeApiError(err, 'Não foi possível salvar o cadastro.'));
            }
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <>
            <div className="fixed inset-0 bg-black/30 z-40" onClick={() => !submitting && onClose()} />

            <aside
                role="dialog"
                aria-modal="true"
                aria-labelledby="resident-form-title"
                onKeyDown={(e) => {
                    if (e.key === 'Escape' && !submitting) onClose();
                }}
                className="fixed top-0 right-0 h-full w-full sm:w-[420px] bg-card border-l border-border z-50 flex flex-col shadow-2xl"
            >
                <form onSubmit={handleSubmit} className="flex flex-col h-full">
                    <div className="flex items-start justify-between px-6 pt-6 pb-5 border-b border-border">
                        <div>
                            <h2 id="resident-form-title" className="text-base font-semibold text-foreground">
                                {isEdit ? 'Editar cadastro' : 'Novo morador'}
                            </h2>
                            <p className="text-xs text-muted-foreground mt-0.5">
                                {isEdit ? resident?.full_name : 'Morador ou porteiro atendido pelo WhatsApp.'}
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

                    <div className="flex-1 overflow-y-auto px-6 py-5 flex flex-col gap-5">
                        {detailError && (
                            <div className="bg-destructive/10 border border-destructive/20 text-destructive text-sm rounded-lg px-4 py-3">
                                {detailError} Você ainda pode alterar nome, papel e unidade; deixe o telefone em
                                branco para manter o atual.
                            </div>
                        )}

                        <Field label="Nome" htmlFor="resident-name" error={errors.full_name}>
                            <input
                                id="resident-name"
                                type="text"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                maxLength={255}
                                autoFocus
                                placeholder="Nome completo"
                                className={inputClass}
                            />
                        </Field>

                        <Field
                            label="Telefone (WhatsApp)"
                            htmlFor="resident-phone"
                            error={phoneError}
                            hint="É por este número que o morador fala com o bot."
                        >
                            <input
                                id="resident-phone"
                                type="tel"
                                inputMode="tel"
                                autoComplete="off"
                                value={loadingDetail ? '' : phone}
                                disabled={loadingDetail}
                                onChange={(e) => {
                                    setPhone(e.target.value);
                                    if (errors.phone) {
                                        setErrors((prev) => {
                                            const next = { ...prev };
                                            delete next.phone;
                                            return next;
                                        });
                                    }
                                }}
                                onBlur={() => {
                                    setPhoneTouched(true);
                                    if (parsedPhone) setPhone(parsedPhone.display);
                                }}
                                maxLength={30}
                                placeholder={loadingDetail ? 'Carregando...' : '(11) 98765-4321'}
                                className={inputClass}
                            />
                        </Field>

                        <Field label="Papel" htmlFor="resident-role" error={errors.role}>
                            <select
                                id="resident-role"
                                value={role}
                                onChange={(e) => setRole(e.target.value as ResidentRole)}
                                className={inputClass}
                            >
                                <option value="resident">Morador</option>
                                <option value="porter">Porteiro</option>
                            </select>
                        </Field>

                        {isResident && (
                            <>
                                <Field label="Unidade" htmlFor="resident-unit" error={errors.unit_id}>
                                    <select
                                        id="resident-unit"
                                        value={unitId}
                                        onChange={(e) => setUnitId(e.target.value)}
                                        className={inputClass}
                                    >
                                        <option value="">Selecione a unidade</option>
                                        {/* The current unit, even if the list could not load. */}
                                        {resident?.unit && !units.some((u) => u.id === resident.unit?.id) && (
                                            <option value={resident.unit.id}>
                                                {[resident.unit.block?.name, resident.unit.number].filter(Boolean).join(' · ')}
                                            </option>
                                        )}
                                        {units.map((u) => (
                                            <option key={u.id} value={u.id}>
                                                {u.label}
                                            </option>
                                        ))}
                                    </select>
                                    {unitsError && (
                                        <p className="text-[11px] text-destructive">Não foi possível carregar as unidades.</p>
                                    )}
                                    {!unitsError && units.length === 0 && (
                                        <p className="text-[11px] text-muted-foreground">
                                            Nenhuma unidade cadastrada. Cadastre as unidades antes dos moradores.
                                        </p>
                                    )}
                                </Field>

                                <Field label="Vínculo com a unidade" htmlFor="resident-relationship" error={errors.relationship}>
                                    <select
                                        id="resident-relationship"
                                        value={relationship}
                                        onChange={(e) => setRelationship(e.target.value as ResidentRelationship | '')}
                                        className={inputClass}
                                    >
                                        <option value="">Não informado</option>
                                        {RELATIONSHIP_OPTIONS.map((opt) => (
                                            <option key={opt.value} value={opt.value}>
                                                {opt.label}
                                            </option>
                                        ))}
                                    </select>
                                </Field>
                            </>
                        )}

                        {submitError && <p className="text-xs text-destructive">{submitError}</p>}
                    </div>

                    <div className="px-6 py-4 border-t border-border flex items-center gap-3">
                        <button
                            type="submit"
                            disabled={!canSubmit}
                            className="flex-1 py-2.5 bg-brand text-white text-sm font-semibold rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                        >
                            {submitting ? 'Salvando...' : isEdit ? 'Salvar alterações' : 'Cadastrar'}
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

function Field({
    label,
    htmlFor,
    error,
    hint,
    children,
}: {
    label: string;
    htmlFor: string;
    error?: string | null;
    hint?: string;
    children: ReactNode;
}) {
    return (
        <div className="flex flex-col gap-1.5">
            <label htmlFor={htmlFor} className="text-xs font-medium text-foreground">
                {label}
            </label>
            {children}
            {error ? (
                <p className="text-[11px] text-destructive">{error}</p>
            ) : (
                hint && <p className="text-[11px] text-muted-foreground">{hint}</p>
            )}
        </div>
    );
}
