import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from '@/components/ui/Dialog';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Sheet, SheetBody, SheetContent, SheetFooter, SheetHeader } from '@/components/ui/Sheet';
import { toast } from '@/lib/toast';
import { CatalogItem, Example } from './CatalogParts';

/* Dialog, Sheet, ConfirmDialog e Toast (docs/design-system.md §8.2, §8.5, §9.4 e §9.6).
   Nada aqui chama a API: "salvar" e "excluir" só esperam um pouco e mostram o toast. */

const DIALOG_SIZES = ['sm', 'md', 'lg', 'xl'] as const;
const SHEET_SIZES = ['sm', 'md', 'lg'] as const;
const FAKE_SAVE_MS = 1200;

/** Espera simulada que é cancelada se o componente sair da tela. */
function useFakeSave() {
    const timer = useRef<number | undefined>(undefined);
    useEffect(() => () => window.clearTimeout(timer.current), []);
    return (done: () => void) => {
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(done, FAKE_SAVE_MS);
    };
}

function DialogDemo() {
    // O tamanho fica guardado ao fechar, para a animação de saída não trocar de formato.
    const [open, setOpen] = useState(false);
    const [size, setSize] = useState<(typeof DIALOG_SIZES)[number]>('md');
    return (
        <>
            {DIALOG_SIZES.map((s) => (
                <Button
                    key={s}
                    variant="secondary"
                    onClick={() => {
                        setSize(s);
                        setOpen(true);
                    }}
                >
                    Abrir Dialog {s}
                </Button>
            ))}
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent size={size}>
                    <DialogHeader title={`Dialog ${size}`} description="Prende o foco, fecha com Esc e devolve o foco ao botão que abriu." />
                    <DialogBody>
                        <p className="max-w-prose text-body-sm text-foreground">
                            O corpo rola por dentro quando o conteúdo passa da altura da tela. Fica 16 px longe das
                            bordas em qualquer largura.
                        </p>
                    </DialogBody>
                    <DialogFooter>
                        <Button variant="secondary" onClick={() => setOpen(false)}>
                            Cancelar
                        </Button>
                        <Button onClick={() => setOpen(false)}>Entendi</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

type SheetChoice = { side: 'right'; size: (typeof SHEET_SIZES)[number] } | { side: 'bottom'; size?: undefined };

function SheetDemo() {
    const [open, setOpen] = useState(false);
    const [sheet, setSheet] = useState<SheetChoice>({ side: 'right', size: 'md' });
    const [saving, setSaving] = useState(false);
    const fakeSave = useFakeSave();

    const show = (choice: SheetChoice) => {
        setSheet(choice);
        setOpen(true);
    };
    const close = () => {
        if (!saving) setOpen(false);
    };
    const save = () => {
        setSaving(true);
        fakeSave(() => {
            setSaving(false);
            setOpen(false);
            toast.success('Bloco de teste salvo', { description: 'Exemplo do catálogo: nada foi gravado.' });
        });
    };

    return (
        <>
            {SHEET_SIZES.map((size) => (
                <Button key={size} variant="secondary" onClick={() => show({ side: 'right', size })}>
                    Abrir Sheet {size}
                </Button>
            ))}
            <Button variant="secondary" onClick={() => show({ side: 'bottom' })}>
                Abrir Sheet bottom
            </Button>
            <Sheet open={open} onOpenChange={(next) => !next && close()}>
                <SheetContent side={sheet.side} size={sheet.size}>
                    <SheetHeader
                        title={sheet.side === 'bottom' ? 'Sheet inferior' : `Sheet ${sheet.size}`}
                        description="Salvar simula uma espera: o botão mostra loading e o fechar fica desabilitado."
                        closeDisabled={saving}
                    />
                    <SheetBody className="flex flex-col gap-4">
                        <FormField label="Nome do bloco">
                            <Input data-autofocus defaultValue="Bloco de teste" disabled={saving} />
                        </FormField>
                        <FormField label="Andares" optional>
                            <Select defaultValue="4" disabled={saving}>
                                <option value="4">4 andares</option>
                                <option value="8">8 andares</option>
                            </Select>
                        </FormField>
                    </SheetBody>
                    <SheetFooter>
                        <Button variant="secondary" onClick={close} disabled={saving}>
                            Cancelar
                        </Button>
                        <Button onClick={save} loading={saving}>
                            {saving ? 'Salvando...' : 'Salvar bloco'}
                        </Button>
                    </SheetFooter>
                </SheetContent>
            </Sheet>
        </>
    );
}

function ConfirmDemo() {
    const [open, setOpen] = useState(false);
    const [danger, setDanger] = useState(false);
    const [loading, setLoading] = useState(false);
    const fakeSave = useFakeSave();

    const confirm = () => {
        setLoading(true);
        fakeSave(() => {
            setLoading(false);
            setOpen(false);
            toast.success(danger ? 'Ana Ribeiro (exemplo) desativada' : 'Reserva de exemplo aprovada', {
                description: 'Exemplo do catálogo: nada foi gravado.',
            });
        });
    };

    return (
        <>
            <Button
                variant="secondary"
                onClick={() => {
                    setDanger(false);
                    setOpen(true);
                }}
            >
                Abrir confirmação
            </Button>
            <Button
                variant="danger"
                onClick={() => {
                    setDanger(true);
                    setOpen(true);
                }}
            >
                Abrir confirmação destrutiva
            </Button>
            <ConfirmDialog
                open={open}
                title={danger ? 'Desativar Ana Ribeiro?' : 'Aprovar a reserva do salão?'}
                message={
                    danger
                        ? 'Ela deixa de receber avisos pelo WhatsApp. Confirmar mostra o estado de carregando.'
                        : 'O morador recebe a confirmação. Confirmar mostra o estado de carregando.'
                }
                confirmLabel={danger ? 'Desativar' : 'Aprovar'}
                danger={danger}
                loading={loading}
                onConfirm={confirm}
                onCancel={() => setOpen(false)}
            />
        </>
    );
}

export function OverlayCatalog() {
    return (
        <CatalogItem
            id="dialog-sheet"
            title="Dialog, Sheet e ConfirmDialog"
            description="Radix: foco preso, Esc fecha, foco volta ao gatilho. Rodapé com secundário à esquerda e primário à direita."
            doc={{ anchor: '82-dialog-sheet-e-confirmdialog', section: '§8.2' }}
        >
            <Example title="Dialog: size sm, md, lg e xl">
                <DialogDemo />
            </Example>
            <Example title="Sheet: side right (sm 400, md 480, lg 640 px) e bottom, com loading ao salvar">
                <SheetDemo />
            </Example>
            <Example title="ConfirmDialog: foco começa em Cancelar; clique fora não fecha">
                <ConfirmDemo />
            </Example>
        </CatalogItem>
    );
}

export function ToastCatalog() {
    return (
        <CatalogItem
            id="toast"
            title="Toast"
            description="toast de @/lib/toast. Sucesso 4 s; aviso, erro e sucesso long 8 s. Erro de formulário fica no formulário."
            doc={{ anchor: '85-toast', section: '§8.5' }}
        >
            <Example title="Tipos">
                <Button variant="secondary" onClick={() => toast.success('Bloco A excluído')}>
                    Mostrar sucesso
                </Button>
                <Button
                    variant="secondary"
                    onClick={() => toast.success('Comunicado na fila', { description: 'Vai para 42 moradores ativos.', long: true })}
                >
                    Mostrar sucesso longo
                </Button>
                <Button
                    variant="secondary"
                    onClick={() => toast.warning('Morador cadastrado', { description: 'O telefone informado não é celular.' })}
                >
                    Mostrar aviso
                </Button>
                <Button variant="secondary" onClick={() => toast.error('Não foi possível excluir o bloco', { description: 'Há unidades ligadas a ele.' })}>
                    Mostrar erro
                </Button>
                <Button
                    variant="secondary"
                    onClick={() =>
                        toast.error('Sem conexão', {
                            description: 'Verifique a internet.',
                            onRetry: () => toast.success('Nova tentativa feita'),
                        })
                    }
                >
                    Mostrar erro com tentar de novo
                </Button>
            </Example>
        </CatalogItem>
    );
}
