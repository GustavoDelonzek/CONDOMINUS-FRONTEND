import { useState, type FormEvent } from 'react';
import { ApiError } from '../../services/apiClient';
import * as unitService from '../../services/unitService';
import type { BackendUnit } from '../../services/unitService';
import type { BackendBlock } from '../../services/blockService';
import { toast } from '@/lib/toast';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Sheet, SheetBody, SheetContent, SheetFooter, SheetHeader } from '@/components/ui/Sheet';

interface UnitFormDrawerProps {
    /** Aberto; `false` durante a animação de saída (`useOverlayPresence`). Padrão: `true`. */
    open?: boolean;
    condominiumId: string;
    /** null: nova unidade. */
    unit: BackendUnit | null;
    blocks: BackendBlock[];
    /**
     * Situação da lista de blocos: `error` (a API falhou) não é o mesmo que `ready` sem blocos
     * (nenhum cadastrado). Padrão: `ready`.
     */
    blocksStatus?: 'loading' | 'ready' | 'error';
    /** Busca os blocos de novo (com `blocksStatus="error"`). */
    onRetryBlocks?: () => void;
    onClose: () => void;
    onSaved: () => void;
}

/**
 * Criar e editar unidade num `Sheet` (docs/design-system.md §9.3; FRONT #43). Na edição o bloco
 * aparece mas não muda: a API só altera número e andar.
 */
export function UnitFormDrawer({
    open = true,
    condominiumId,
    unit,
    blocks,
    blocksStatus = 'ready',
    onRetryBlocks,
    onClose,
    onSaved,
}: UnitFormDrawerProps) {
    const isEdit = !!unit;
    const canPickBlock = blocksStatus === 'ready' && blocks.length > 0;
    const [blockId, setBlockId] = useState(unit?.block_id ?? (blocks.length === 1 ? blocks[0].id : ''));
    const [number, setNumber] = useState(unit?.number ?? '');
    const [floor, setFloor] = useState(unit?.floor ?? '');
    const [touched, setTouched] = useState({ blockId: false, number: false, floor: false });
    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);

    const errors = {
        blockId: touched.blockId && !blockId ? 'Selecione o bloco.' : undefined,
        number: touched.number && !number.trim() ? 'Informe o número da unidade.' : undefined,
        floor: touched.floor && !floor.trim() ? 'Informe o andar.' : undefined,
    };
    const blockLabel = blocks.find((b) => b.id === unit?.block_id)?.name;

    function touch(field: keyof typeof touched) {
        setTouched((prev) => ({ ...prev, [field]: true }));
    }

    async function handleSubmit(e: FormEvent) {
        e.preventDefault();
        setTouched({ blockId: true, number: true, floor: true });
        if ((!isEdit && (!canPickBlock || !blockId)) || !number.trim() || !floor.trim()) return;
        setSubmitting(true);
        setSubmitError(null);
        try {
            if (unit) {
                await unitService.updateUnit(condominiumId, unit.id, { number: number.trim(), floor: floor.trim() });
            } else {
                await unitService.createUnit(condominiumId, { block_id: blockId, number: number.trim(), floor: floor.trim() });
            }
            toast.success(unit ? 'Unidade atualizada' : `Unidade ${number.trim()} adicionada`);
            onSaved();
        } catch (err) {
            setSubmitError(err instanceof ApiError ? err.message : 'Não foi possível salvar a unidade.');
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
                        title={isEdit ? 'Editar unidade' : 'Nova unidade'}
                        description={
                            isEdit
                                ? [blockLabel, `Unidade ${unit?.number}`].filter(Boolean).join(' · ')
                                : 'Os moradores são vinculados a uma unidade.'
                        }
                        closeDisabled={submitting}
                    />

                    <SheetBody className="flex flex-col gap-5">
                        {isEdit ? (
                            <FormField label="Bloco" hint="O bloco de uma unidade não pode ser trocado.">
                                <Input value={blockLabel ?? 'Sem bloco'} disabled readOnly />
                            </FormField>
                        ) : blocksStatus === 'error' ? (
                            <Alert
                                tone="danger"
                                title="Não foi possível carregar os blocos"
                                action={
                                    onRetryBlocks && (
                                        <Button variant="secondary" size="sm" onClick={onRetryBlocks}>
                                            Tentar de novo
                                        </Button>
                                    )
                                }
                            >
                                <p>Sem a lista de blocos não dá para escolher onde fica a unidade.</p>
                            </Alert>
                        ) : (
                            <FormField
                                label="Bloco"
                                required
                                error={errors.blockId}
                                hint={
                                    blocksStatus === 'ready' && blocks.length === 0
                                        ? 'Nenhum bloco cadastrado. Crie um bloco antes de adicionar unidades.'
                                        : undefined
                                }
                            >
                                <Select
                                    value={blockId}
                                    onChange={(e) => setBlockId(e.target.value)}
                                    onBlur={() => touch('blockId')}
                                    disabled={blocksStatus === 'loading'}
                                    data-autofocus
                                >
                                    <option value="">{blocksStatus === 'loading' ? 'Carregando blocos...' : 'Selecione o bloco'}</option>
                                    {blocks.map((b) => (
                                        <option key={b.id} value={b.id}>
                                            {b.name}
                                        </option>
                                    ))}
                                </Select>
                            </FormField>
                        )}

                        <div className="grid grid-cols-2 items-start gap-4">
                            <FormField label="Número" required error={errors.number}>
                                <Input
                                    value={number}
                                    onChange={(e) => setNumber(e.target.value)}
                                    onBlur={() => touch('number')}
                                    placeholder="Ex.: 101"
                                    data-autofocus={isEdit || undefined}
                                />
                            </FormField>
                            <FormField label="Andar" required error={errors.floor}>
                                <Input
                                    value={floor}
                                    onChange={(e) => setFloor(e.target.value)}
                                    onBlur={() => touch('floor')}
                                    placeholder="Ex.: 1"
                                />
                            </FormField>
                        </div>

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
                        <Button type="submit" size="lg" loading={submitting} disabled={!isEdit && !canPickBlock}>
                            {submitting ? 'Salvando...' : isEdit ? 'Salvar alterações' : 'Adicionar unidade'}
                        </Button>
                    </SheetFooter>
                </form>
            </SheetContent>
        </Sheet>
    );
}
