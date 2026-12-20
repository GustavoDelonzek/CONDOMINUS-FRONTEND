import { useState, type FormEvent } from 'react';
import { ApiError } from '../../services/apiClient';
import * as commonAreaService from '../../services/commonAreaService';
import type { BackendCommonArea } from '../../services/commonAreaService';
import { toast } from '@/lib/toast';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { Sheet, SheetBody, SheetContent, SheetFooter, SheetHeader } from '@/components/ui/Sheet';

interface AddCommonAreaDrawerProps {
    /** Aberto; `false` durante a animação de saída (`useOverlayPresence`). Padrão: `true`. */
    open?: boolean;
    condominiumId: string;
    onClose: () => void;
    /** Recebe a área criada, para a página abrir a edição de capacidade e regras. */
    onCreated: (area: BackendCommonArea) => void;
}

/**
 * Nova área comum num `Sheet` (docs/design-system.md §9.3; FRONT #43). A API cria só com o nome;
 * capacidade e regras de reserva ficam no `EditCommonAreaDrawer`.
 */
export function AddCommonAreaDrawer({ open = true, condominiumId, onClose, onCreated }: AddCommonAreaDrawerProps) {
    const [name, setName] = useState('');
    const [touched, setTouched] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);

    const nameError = touched && !name.trim() ? 'Informe o nome da área comum.' : undefined;

    async function handleSubmit(e: FormEvent) {
        e.preventDefault();
        setTouched(true);
        if (!name.trim()) return;
        setSubmitting(true);
        setSubmitError(null);
        try {
            const area = await commonAreaService.createCommonArea(condominiumId, name.trim());
            toast.success(`Área comum ${area.name} criada`, {
                description: 'Agora defina a capacidade e as regras de reserva.',
            });
            onCreated(area);
        } catch (err) {
            setSubmitError(err instanceof ApiError ? err.message : 'Não foi possível criar a área comum.');
            setSubmitting(false);
        }
    }

    return (
        <Sheet
            open={open}
            onOpenChange={(open) => {
                if (!open && !submitting) onClose();
            }}
        >
            <SheetContent size="sm">
                <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
                    <SheetHeader
                        title="Nova área comum"
                        description="Depois de criar, defina a capacidade e as regras de reserva."
                        closeDisabled={submitting}
                    />

                    <SheetBody className="flex flex-col gap-5">
                        <FormField label="Nome" required error={nameError}>
                            <Input
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                onBlur={() => setTouched(true)}
                                maxLength={255}
                                placeholder="Ex.: Salão de festas"
                                data-autofocus
                            />
                        </FormField>

                        {submitError && (
                            <p role="alert" className="text-caption text-danger">
                                {submitError}
                            </p>
                        )}
                    </SheetBody>

                    <SheetFooter>
                        <Button variant="secondary" size="lg" onClick={onClose} disabled={submitting}>
                            Cancelar
                        </Button>
                        <Button type="submit" size="lg" loading={submitting}>
                            {submitting ? 'Criando...' : 'Criar e definir regras'}
                        </Button>
                    </SheetFooter>
                </form>
            </SheetContent>
        </Sheet>
    );
}
