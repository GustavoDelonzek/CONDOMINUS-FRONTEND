import { useEffect, useState, type ReactNode } from 'react';
import { useForm, useWatch, type Path } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { X } from 'lucide-react';
import * as residentService from '../../services/residentService';
import type { BackendResident, ResidentRelationship } from '../../services/residentService';
import { describeApiError, fieldErrors } from '../../lib/apiErrors';
import { formatPhone, parsePhone } from '../../lib/phone';
import {
    residentFormSchema,
    type ResidentFormInput,
    type ResidentFormOutput,
} from '../../lib/schemas';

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

/** API field of a 422 -> form field. */
const API_FIELDS: Record<string, Path<ResidentFormInput>> = {
    full_name: 'name',
    phone: 'phone',
    role: 'role',
    unit_id: 'unitId',
    relationship: 'relationship',
};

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

    const {
        register,
        handleSubmit,
        control,
        setValue,
        getValues,
        setError,
        formState: { errors, isSubmitting: submitting },
    } = useForm<ResidentFormInput, unknown, ResidentFormOutput>({
        resolver: zodResolver(residentFormSchema),
        mode: 'onTouched',
        defaultValues: {
            name: resident?.full_name ?? '',
            phone: '',
            // An edit that does not touch the phone keeps the stored one, even if
            // it could not be loaded ('') or does not parse here: the PUT omits it.
            keptPhone: isEdit ? '' : null,
            role: resident?.role ?? 'resident',
            unitId: resident?.unit_id ?? '',
            relationship: resident?.relationship ?? '',
        },
    });

    // The list has only the masked phone: the edit asks for the full one.
    const [originalPhone, setOriginalPhone] = useState<string | null>(null);
    const [loadingDetail, setLoadingDetail] = useState(isEdit);
    const [detailError, setDetailError] = useState<string | null>(null);
    const [submitError, setSubmitError] = useState<string | null>(null);

    useEffect(() => {
        if (!resident) return;
        let cancelled = false;
        residentService
            .getResident(condominiumId, resident.id)
            .then((detail) => {
                if (cancelled) return;
                const shown = formatPhone(detail.phone_number);
                setOriginalPhone(detail.phone_number ?? null);
                setValue('keptPhone', shown);
                setValue('phone', shown);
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
    }, [condominiumId, resident, setValue]);

    const values = useWatch({ control });
    const isResident = values.role === 'resident';
    const canSubmit = !submitting && !loadingDetail && residentFormSchema.safeParse(values).success;

    async function save(data: ResidentFormOutput) {
        setSubmitError(null);
        const { phone, ...payload } = data;

        try {
            if (resident) {
                // The phone identifies the person in the bot: send it only when it changed.
                const phoneChanged = phone !== null && phone !== originalPhone;
                await residentService.updateResident(condominiumId, resident.id, {
                    ...payload,
                    ...(phoneChanged ? { phone } : {}),
                });
                onSaved([]);
            } else if (phone) {
                const { meta } = await residentService.createResident(condominiumId, { ...payload, phone });
                onSaved([meta.notice, meta.phone_warning].filter((m): m is string => !!m));
            }
        } catch (err) {
            const fields = fieldErrors(err);
            let other: string | null = null;
            for (const [field, message] of Object.entries(fields)) {
                const formField = API_FIELDS[field];
                if (formField) setError(formField, { type: 'server', message });
                else other ??= message;
            }
            if (Object.keys(fields).length === 0 || other) {
                setSubmitError(other ?? describeApiError(err, 'Não foi possível salvar o cadastro.'));
            }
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
                <form onSubmit={handleSubmit(save)} noValidate className="flex flex-col h-full">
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

                        <Field label="Nome" htmlFor="resident-name" error={errors.name?.message}>
                            <input
                                id="resident-name"
                                type="text"
                                {...register('name')}
                                maxLength={255}
                                autoFocus
                                placeholder="Nome completo"
                                className={inputClass}
                            />
                        </Field>

                        <Field
                            label="Telefone (WhatsApp)"
                            htmlFor="resident-phone"
                            error={errors.phone?.message}
                            hint="É por este número que o morador fala com o bot."
                        >
                            <input
                                id="resident-phone"
                                type="tel"
                                inputMode="tel"
                                autoComplete="off"
                                disabled={loadingDetail}
                                {...register('phone', {
                                    onBlur: () => {
                                        const parsed = parsePhone(getValues('phone'));
                                        if (parsed) setValue('phone', parsed.display, { shouldValidate: true });
                                    },
                                })}
                                maxLength={30}
                                placeholder={loadingDetail ? 'Carregando...' : '(11) 98765-4321'}
                                className={inputClass}
                            />
                        </Field>

                        <Field label="Papel" htmlFor="resident-role" error={errors.role?.message}>
                            <select id="resident-role" {...register('role')} className={inputClass}>
                                <option value="resident">Morador</option>
                                <option value="porter">Porteiro</option>
                            </select>
                        </Field>

                        {isResident && (
                            <>
                                <Field label="Unidade" htmlFor="resident-unit" error={errors.unitId?.message}>
                                    <select
                                        id="resident-unit"
                                        {...register('unitId')}
                                        // Controlled: the unit list may arrive after the drawer opens.
                                        value={values.unitId ?? ''}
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
                                        <p className="text-caption text-destructive">Não foi possível carregar as unidades.</p>
                                    )}
                                    {!unitsError && units.length === 0 && (
                                        <p className="text-caption text-muted-foreground">
                                            Nenhuma unidade cadastrada. Cadastre as unidades antes dos moradores.
                                        </p>
                                    )}
                                </Field>

                                <Field
                                    label="Vínculo com a unidade"
                                    htmlFor="resident-relationship"
                                    error={errors.relationship?.message}
                                >
                                    <select id="resident-relationship" {...register('relationship')} className={inputClass}>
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
                <p className="text-caption text-destructive">{error}</p>
            ) : (
                hint && <p className="text-caption text-muted-foreground">{hint}</p>
            )}
        </div>
    );
}
