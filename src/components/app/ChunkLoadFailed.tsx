import { ConfirmDialog } from '@/components/ui/ConfirmDialog';

/** Shown when a lazy chunk fails to load (network, or a deploy removed it). */
export function ChunkLoadFailed({ onClose }: { onClose: () => void }) {
    return (
        <ConfirmDialog
            open
            title="Não foi possível abrir"
            message="Verifique a conexão e atualize a página para tentar de novo."
            confirmLabel="Atualizar página"
            onConfirm={() => window.location.reload()}
            onCancel={onClose}
        />
    );
}
