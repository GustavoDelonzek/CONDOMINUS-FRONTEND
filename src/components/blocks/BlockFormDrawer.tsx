import { useState, type FormEvent } from 'react';
import { ApiError } from '../../services/apiClient';
import * as blockService from '../../services/blockService';
import type { BackendBlock } from '../../services/blockService';
import { toast } from '@/lib/toast';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { Sheet, SheetBody, SheetContent, SheetFooter, SheetHeader } from '@/components/ui/Sheet';

interface BlockFormDrawerProps {
    /** Aberto; `false` durante a animação de saída (`useOverlayPresence`). Padrão: `true`. */
    open?: boolean;
    condominiumId: string;
    /** null: novo bloco. */
    block: BackendBlock | null;
    onClose: () => void;
    onSaved: () => void;
}

/** Criar e editar bloco num `Sheet` (docs/design-system.md §9.3; FRONT #43). */
export function BlockFormDrawer({ open = true, condominiumId, block, onClose, onSaved }: BlockFormDrawerProps) {
    const isEdit = !!block;
    const [name, setName] = useState(block?.name ?? '');
    const [touched, setTouched] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);

    const nameError = touched && !name.trim() ? 'Informe o nome do bloco.' : undefined;

    async function handleSubmit(e: FormEvent) {
        e.preventDefault();
        setTouched(true);
        if (!name.trim()) return;
        setSubmitting(true);
        setSubmitError(null);
        try {
            if (block) await blockService.updateBlock(condominiumId, block.id, name.trim());
            else await blockService.createBlock(condominiumId, name.trim());
            toast.success(block ? 'Bloco atualizado' : `Bloco ${name.trim()} adicionado`);
            onSaved();
        } catch (err) {
            setSubmitError(err instanceof ApiError ? err.message : 'Não foi possível salvar o bloco.');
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
                        title={isEdit ? 'Editar bloco' : 'Novo bloco'}
                        description={isEdit ? block?.name : 'As unidades são cadastradas dentro de um bloco.'}
                        closeDisabled={submitting}
                    />

                    <SheetBody className="flex flex-col gap-5">
                        <FormField label="Nome" required error={nameError}>
                            <Input
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                onBlur={() => setTouched(true)}
                                maxLength={255}
                                placeholder="Ex.: Bloco A"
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
                            {submitting ? 'Salvando...' : isEdit ? 'Salvar alterações' : 'Adicionar bloco'}
                        </Button>
                    </SheetFooter>
                </form>
            </SheetContent>
        </Sheet>
    );
}
