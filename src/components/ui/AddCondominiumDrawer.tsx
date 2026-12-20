import { useState } from 'react';
import { fetchCep } from '../../services/cepService';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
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
                    <FormField label="Nome do condomínio" required>
                        <Input
                            placeholder="ex.: Residencial das Flores"
                            value={form.name}
                            onChange={(e) => handleChange('name', e.target.value)}
                            data-autofocus
                        />
                    </FormField>

                    <FormField
                        label="CEP"
                        optional
                        error={cepError ?? undefined}
                        hint={cepLoading ? 'Buscando o endereço...' : 'Com o CEP, o endereço é preenchido sozinho.'}
                    >
                        <Input
                            inputMode="numeric"
                            autoComplete="postal-code"
                            placeholder="00000-000"
                            value={form.cep}
                            onChange={(e) => handleCepChange(e.target.value)}
                            maxLength={9}
                            aria-busy={cepLoading || undefined}
                        />
                    </FormField>

                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-3 sm:items-end sm:gap-3">
                        <FormField label="Logradouro" optional className="sm:col-span-2">
                            <Input
                                placeholder="Rua..."
                                value={form.logradouro}
                                onChange={(e) => handleChange('logradouro', e.target.value)}
                            />
                        </FormField>
                        <FormField label="Número" optional>
                            <Input
                                placeholder="123"
                                value={form.numero}
                                onChange={(e) => handleChange('numero', e.target.value)}
                            />
                        </FormField>
                    </div>

                    <FormField label="Bairro" optional>
                        <Input
                            placeholder="ex.: Centro"
                            value={form.bairro}
                            onChange={(e) => handleChange('bairro', e.target.value)}
                        />
                    </FormField>

                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-3 sm:items-end sm:gap-3">
                        <FormField label="Cidade" optional className="sm:col-span-2">
                            <Input
                                placeholder="ex.: Curitiba"
                                value={form.cidade}
                                onChange={(e) => handleChange('cidade', e.target.value)}
                            />
                        </FormField>
                        <FormField label="Estado" optional>
                            <Select value={form.estado} onChange={(e) => handleChange('estado', e.target.value)}>
                                <option value="">UF</option>
                                {ESTADOS_BR.map((uf) => (
                                    <option key={uf} value={uf}>{uf}</option>
                                ))}
                            </Select>
                        </FormField>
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

