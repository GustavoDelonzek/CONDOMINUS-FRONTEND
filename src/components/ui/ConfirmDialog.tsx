import { Button } from '@/components/ui/Button';

interface ConfirmDialogProps {
    open: boolean;
    title: string;
    message: string;
    confirmLabel?: string;
    cancelLabel?: string;
    danger?: boolean;
    loading?: boolean;
    onConfirm: () => void;
    onCancel: () => void;
}

export function ConfirmDialog({
    open,
    title,
    message,
    confirmLabel = 'Confirmar',
    cancelLabel = 'Cancelar',
    danger = false,
    loading = false,
    onConfirm,
    onCancel,
}: ConfirmDialogProps) {
    if (!open) return null;

    return (
        <>
            <div className="fixed inset-0 bg-black/30 z-40" onClick={onCancel} />
            <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
                <div className="bg-card border border-border rounded-xl shadow-2xl w-full max-w-sm p-6 flex flex-col gap-4">
                    <h2 className="text-base font-semibold text-foreground">{title}</h2>
                    <p className="text-sm text-muted-foreground">{message}</p>
                    <div className="flex items-center gap-3 justify-end pt-2">
                        <Button variant="secondary" onClick={onCancel} disabled={loading}>
                            {cancelLabel}
                        </Button>
                        <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>
                            {loading ? 'Aguarde...' : confirmLabel}
                        </Button>
                    </div>
                </div>
            </div>
        </>
    );
}
