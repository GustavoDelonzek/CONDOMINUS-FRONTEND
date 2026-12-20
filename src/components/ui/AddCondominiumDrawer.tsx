import { Search, Loader2 } from 'lucide-react';
import React, { useState } from 'react';
import { fetchCep } from '../../services/cepService';
import { Button } from '@/components/ui/Button';
import { Sheet, SheetBody, SheetContent, SheetFooter, SheetHeader } from '@/components/ui/Sheet';

interface AddCondominiumDrawerProps {
    open: boolean;
    onClose: () => void;
    onSubmit: (data: CondominiumFormData) => Promise<void>;
}

export interface CondominiumFormData {
    name: string;
    cep: string;
    logradouro: string;
    numero: string;
    bairro: string;
    cidade: string;
    estado: string;
}

const ESTADOS_BR = [
    'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA',
    'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN',
    'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
];

const EMPTY_FORM: CondominiumFormData = {
    name: '', cep: '',
    logradouro: '', numero: '', bairro: '',
    cidade: '', estado: '',
};

export function AddCondominiumDrawer({ open, onClose, onSubmit }: AddCondominiumDrawerProps) {
    const [form, setForm] = useState<CondominiumFormData>(EMPTY_FORM);
    const [cepLoading, setCepLoading] = useState(false);
    const [cepError, setCepError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);

    function handleChange(field: keyof CondominiumFormData, value: string) {
        setForm((prev) => ({ ...prev, [field]: value }));
    }

    async function handleCepChange(raw: string) {
        const digits = raw.replace(/\D/g, '').slice(0, 8);
        const formatted = digits.length > 5
            ? `${digits.slice(0, 5)}-${digits.slice(5)}`
            : digits;

        setForm((prev) => ({ ...prev, cep: formatted }));
        setCepError(null);

        if (digits.length === 8) {
            setCepLoading(true);
            try {
                const data = await fetchCep(digits);
                setForm((prev) => ({
                    ...prev,
                    logradouro: data.street ?? prev.logradouro,
                    bairro: data.neighborhood ?? prev.bairro,
                    cidade: data.city ?? prev.cidade,
                    estado: data.state ?? prev.estado,
                }));
            } catch {
                setCepError('CEP não encontrado.');
            } finally {
                setCepLoading(false);
            }
        }
    }

    async function handleSubmit() {
        setSubmitting(true);
        setSubmitError(null);
        try {
            await onSubmit(form);
            setForm(EMPTY_FORM);
            setCepError(null);
            onClose();
        } catch {
            setSubmitError('Não foi possível criar o condomínio. Tente novamente.');
        } finally {
            setSubmitting(false);
        }
    }

    function handleCancel() {
        setForm(EMPTY_FORM);
        setCepError(null);
        setSubmitError(null);
        onClose();
    }

    return (
        <Sheet
            open={open}
            onOpenChange={(next) => {
                if (!next && !submitting) handleCancel();
            }}
        >
            <SheetContent size="sm">
                <SheetHeader
                    title="Novo condomínio"
                    description="Cadastre um novo condomínio no sistema."
                    closeDisabled={submitting}
                />

                <SheetBody className="flex flex-col gap-5">

                    <Field label="Nome do condomínio">
                        <input
                            type="text"
                            placeholder="ex.: Residencial das Flores"
                            value={form.name}
                            onChange={(e) => handleChange('name', e.target.value)}
                            className={inputClass}
                        />
                    </Field>

                    <Field label="CEP" hint={cepError ?? undefined}>
                        <div className="relative">
                            <input
                                type="text"
                                placeholder="00000-000"
                                value={form.cep}
                                onChange={(e) => handleCepChange(e.target.value)}
                                maxLength={9}
                                className={`${inputClass} pr-9 ${cepError ? 'border-destructive focus:border-destructive focus:ring-destructive/30' : ''}`}
                            />
                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                                {cepLoading
                                    ? <Loader2 size={14} className="animate-spin" />
                                    : <Search size={14} />
                                }
                            </span>
                        </div>
                        {cepError && (
                            <p className="text-xs text-destructive">{cepError}</p>
                        )}
                    </Field>

                    <div className="grid grid-cols-[1fr_80px] gap-3">
                        <Field label="Logradouro">
                            <input
                                type="text"
                                placeholder="Rua..."
                                value={form.logradouro}
                                onChange={(e) => handleChange('logradouro', e.target.value)}
                                className={inputClass}
                            />
                        </Field>
                        <Field label="Número">
                            <input
                                type="text"
                                placeholder="123"
                                value={form.numero}
                                onChange={(e) => handleChange('numero', e.target.value)}
                                className={inputClass}
                            />
                        </Field>
                    </div>

                    <Field label="Bairro">
                        <input
                            type="text"
                            placeholder="ex.: Centro"
                            value={form.bairro}
                            onChange={(e) => handleChange('bairro', e.target.value)}
                            className={inputClass}
                        />
                    </Field>

                    <div className="grid grid-cols-[1fr_100px] gap-3">
                        <Field label="Cidade">
                            <input
                                type="text"
                                placeholder="ex.: Curitiba"
                                value={form.cidade}
                                onChange={(e) => handleChange('cidade', e.target.value)}
                                className={inputClass}
                            />
                        </Field>
                        <Field label="Estado">
                            <select
                                value={form.estado}
                                onChange={(e) => handleChange('estado', e.target.value)}
                                className={`${inputClass} appearance-none`}
                            >
                                <option value="">UF</option>
                                {ESTADOS_BR.map((uf) => (
                                    <option key={uf} value={uf}>{uf}</option>
                                ))}
                            </select>
                        </Field>
                    </div>

                    {submitError && (
                        <p className="text-caption text-destructive">{submitError}</p>
                    )}
                </SheetBody>

                <SheetFooter>
                    <Button variant="secondary" size="lg" onClick={handleCancel} disabled={submitting}>
                        Cancelar
                    </Button>
                    <Button size="lg" onClick={handleSubmit} loading={submitting} disabled={!form.name.trim()}>
                        {submitting ? 'Criando...' : 'Criar condomínio'}
                    </Button>
                </SheetFooter>
            </SheetContent>
        </Sheet>
    );
}

const inputClass =
    'w-full px-3 py-2 text-sm bg-input-background border border-border rounded-lg ' +
    'text-foreground placeholder:text-muted-foreground ' +
    'focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand/60 transition-colors';

function Field({
    label,
    hint,
    children,
}: {
    label: string;
    hint?: string;
    children: React.ReactNode;
}) {
    return (
        <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-foreground">{label}</label>
            {children}
            {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
        </div>
    );
}
