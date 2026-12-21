import { useEffect, useState } from 'react';
import { Alert } from '@/components/ui/Alert';
import { useForm, useWatch, type Path } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as residentService from '../../services/residentService';
import type { BackendResident, ResidentRelationship } from '../../services/residentService';
import { describeApiError, fieldErrors } from '../../lib/apiErrors';
import { formatPhone, parsePhone } from '../../lib/phone';
import {
    residentFormSchema,
    type ResidentFormInput,
    type ResidentFormOutput,
} from '../../lib/schemas';
import { toast } from '../../lib/toast';
import { Button } from '@/components/ui/Button';
import { Form, FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Sheet, SheetBody, SheetContent, SheetFooter, SheetHeader } from '@/components/ui/Sheet';

export interface UnitOption {
    id: string;
    label: string;
}

interface ResidentFormDrawerProps {
    /** Aberto; `false` durante a animação de saída (`useOverlayPresence`). Padrão: `true`. */
    open?: boolean;
    condominiumId: string;
    /** null: new resident. */
    resident: BackendResident | null;
    units: UnitOption[];
    unitsError: boolean;
    onClose: () => void;
    /** Saved: the drawer already showed the toast (with the API's notices, if any). */
    onSaved: () => void;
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

export function ResidentFormDrawer({
    open = true,
    condominiumId,
    resident,
    units,
    unitsError,
    onClose,
    onSaved,
}: ResidentFormDrawerProps) {
    const isEdit = !!resident;

    const form = useForm<ResidentFormInput, unknown, ResidentFormOutput>({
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
    const {
        register,
        handleSubmit,
        control,
        setValue,
        getValues,
        setError,
        formState: { isSubmitting: submitting },
    } = form;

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
                toast.success('Cadastro atualizado', { description: payload.full_name });
                onSaved();
            } else if (phone) {
                const { meta } = await residentService.createResident(condominiumId, { ...payload, phone });
                // Notices from the API (e.g. "not a mobile") need reading: a warning toast, which stays longer.
                const notices = [meta.notice, meta.phone_warning].filter((m): m is string => !!m);
                const title = `${payload.role === 'porter' ? 'Porteiro' : 'Morador'} ${payload.full_name} cadastrado`;
                if (notices.length > 0) toast.warning(title, { description: notices.join(' ') });
                else toast.success(title);
                onSaved();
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
                            title={isEdit ? 'Editar cadastro' : 'Novo morador'}
                            description={isEdit ? resident?.full_name : 'Morador ou porteiro atendido pelo WhatsApp.'}
                            closeDisabled={submitting}
                        />

                        <SheetBody className="flex flex-col gap-5">
                            {detailError && (
                                <Alert tone="warning">
                                    <p>
                                        {detailError} Você ainda pode alterar nome, papel e unidade; deixe o telefone em
                                        branco para manter o atual.
                                    </p>
                                </Alert>
                            )}

                            <FormField label="Nome" name="name" required>
                                <Input {...register('name')} maxLength={255} data-autofocus placeholder="Nome completo" />
                            </FormField>

                            <FormField
                                label="Telefone (WhatsApp)"
                                name="phone"
                                required={!isEdit}
                                hint="É por este número que o morador fala com o bot."
                            >
                                <Input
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
                                />
                            </FormField>

                            <FormField label="Papel" name="role" required>
                                <Select {...register('role')}>
                                    <option value="resident">Morador</option>
                                    <option value="porter">Porteiro</option>
                                </Select>
                            </FormField>

                            {isResident && (
                                <>
                                    <FormField
                                        label="Unidade"
                                        name="unitId"
                                        required
                                        hint={
                                            unitsError ? (
                                                <span className="text-danger">Não foi possível carregar as unidades.</span>
                                            ) : units.length === 0 ? (
                                                'Nenhuma unidade cadastrada. Cadastre as unidades antes dos moradores.'
                                            ) : undefined
                                        }
                                    >
                                        <Select
                                            {...register('unitId')}
                                            // Controlled: the unit list may arrive after the drawer opens.
                                            value={values.unitId ?? ''}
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
                                        </Select>
                                    </FormField>

                                    <FormField label="Vínculo com a unidade" name="relationship" optional>
                                        <Select {...register('relationship')}>
                                            <option value="">Não informado</option>
                                            {RELATIONSHIP_OPTIONS.map((opt) => (
                                                <option key={opt.value} value={opt.value}>
                                                    {opt.label}
                                                </option>
                                            ))}
                                        </Select>
                                    </FormField>
                                </>
                            )}

                            {submitError && <p className="text-caption text-destructive">{submitError}</p>}
                        </SheetBody>

                        <SheetFooter>
                            <Button variant="secondary" size="lg" onClick={onClose} disabled={submitting}>
                                Cancelar
                            </Button>
                            <Button type="submit" size="lg" disabled={!canSubmit} loading={submitting}>
                                {submitting ? 'Salvando...' : isEdit ? 'Salvar alterações' : 'Cadastrar morador'}
                            </Button>
                        </SheetFooter>
                    </form>
                </Form>
            </SheetContent>
        </Sheet>
    );
}

