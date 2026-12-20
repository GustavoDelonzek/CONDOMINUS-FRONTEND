import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Download, FileText, Image as ImageIcon, Music, RefreshCw, Video, X } from 'lucide-react';
import { ApiError } from '../../services/apiClient';
import * as occurrenceService from '../../services/occurrenceService';
import type { OccurrenceMedia } from '../../services/occurrenceService';
import { formatDateTime } from '../../lib/format';
import { Button } from '@/components/ui/Button';

interface OccurrenceMediaGalleryProps {
    condominiumId: string;
    occurrenceId: string;
    protocol: string;
    media: OccurrenceMedia[];
}

interface Viewing {
    url: string;
    label: string;
}

/**
 * Attachments of an occurrence (#14). The files sit behind the API's auth
 * (CONDOMINUS#11), so each one is fetched as a Blob with the token and shown
 * through an object URL, revoked when it leaves the screen.
 */
export function OccurrenceMediaGallery({ condominiumId, occurrenceId, protocol, media }: OccurrenceMediaGalleryProps) {
    const [viewing, setViewing] = useState<Viewing | null>(null);

    return (
        <>
            <div className="flex gap-4 overflow-x-auto pb-2">
                {/* Keyed by id: another attachment is another fetch. */}
                {media.map((item, index) => (
                    <MediaThumb
                        key={item.id}
                        condominiumId={condominiumId}
                        occurrenceId={occurrenceId}
                        item={item}
                        label={`Anexo ${index + 1} de ${media.length} da ocorrência ${protocol}`}
                        fileName={`${protocol}-anexo-${index + 1}`}
                        onOpen={setViewing}
                    />
                ))}
            </div>
            {viewing && <MediaLightbox viewing={viewing} onClose={() => setViewing(null)} />}
        </>
    );
}

type LoadState =
    | { status: 'loading' }
    | { status: 'error'; message: string }
    | { status: 'ready'; url: string; blobType: string };

const EXTENSIONS: Record<string, string> = {
    'application/pdf': 'pdf',
    'video/mp4': 'mp4',
    'audio/ogg': 'ogg',
    'audio/mpeg': 'mp3',
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
};

/** Download name with an extension, so the saved file opens by double-click. */
function withExtension(fileName: string, mimeType: string) {
    const ext = EXTENSIONS[mimeType.split(';')[0].trim().toLowerCase()];
    return ext ? `${fileName}.${ext}` : fileName;
}

function describeMediaError(err: unknown) {
    if (err instanceof ApiError) {
        if (err.status === 0) return 'Sem conexão.';
        if (err.status === 404) return 'Arquivo não encontrado.';
        if (err.status === 403) return 'Sem permissão.';
    }
    return 'Não foi possível carregar.';
}

function MediaThumb({
    condominiumId,
    occurrenceId,
    item,
    label,
    fileName,
    onOpen,
}: {
    condominiumId: string;
    occurrenceId: string;
    item: OccurrenceMedia;
    label: string;
    fileName: string;
    onOpen: (viewing: Viewing) => void;
}) {
    const [state, setState] = useState<LoadState>({ status: 'loading' });
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let cancelled = false;
        let url: string | null = null;

        occurrenceService
            .fetchOccurrenceMedia(condominiumId, occurrenceId, item.id)
            .then((blob) => {
                if (cancelled) return;
                url = URL.createObjectURL(blob);
                setState({ status: 'ready', url, blobType: blob.type });
            })
            .catch((err) => {
                if (!cancelled) setState({ status: 'error', message: describeMediaError(err) });
            });

        return () => {
            cancelled = true;
            if (url) URL.revokeObjectURL(url);
        };
    }, [condominiumId, occurrenceId, item.id, attempt]);

    const box = 'w-48 h-32 rounded-lg border border-border shrink-0 overflow-hidden';

    if (state.status === 'loading') {
        return <div className={`${box} bg-accent animate-pulse`} aria-label="Carregando anexo" role="status" />;
    }

    if (state.status === 'error') {
        return (
            <div className={`${box} bg-accent flex flex-col items-center justify-center gap-2 px-3 text-center`}>
                <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <AlertTriangle size={14} /> {state.message}
                </span>
                <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                        setState({ status: 'loading' });
                        setAttempt((n) => n + 1);
                    }}
                    leftIcon={<RefreshCw aria-hidden="true" />}
                >
                    Tentar de novo
                </Button>
            </div>
        );
    }

    // The API's mime_type first; the response's type covers older rows.
    const mimeType = item.mime_type || state.blobType;
    if (mimeType.startsWith('image/')) {
        return (
            <ImageThumb
                key={state.url}
                url={state.url}
                label={label}
                uploadedAt={item.uploaded_at}
                className={box}
                onOpen={() => onOpen({ url: state.url, label })}
            />
        );
    }

    // Not an image: offered as a download only. Opening a blob URL in a tab
    // would run it under the panel's origin.
    return (
        <a
            href={state.url}
            download={withExtension(fileName, mimeType)}
            className={`${box} bg-accent flex flex-col items-center justify-center gap-2 text-muted-foreground hover:text-foreground transition-colors`}
        >
            <MediaIcon type={item.media_type} />
            <span className="flex items-center gap-1 text-xs font-semibold">
                <Download size={12} /> Baixar anexo
            </span>
        </a>
    );
}

function ImageThumb({
    url,
    label,
    uploadedAt,
    className,
    onOpen,
}: {
    url: string;
    label: string;
    uploadedAt: string | null;
    className: string;
    onOpen: () => void;
}) {
    const [broken, setBroken] = useState(false);

    if (broken) {
        return (
            <div className={`${className} bg-accent flex items-center justify-center gap-1.5 px-3 text-xs text-muted-foreground`}>
                <AlertTriangle size={14} /> Imagem inválida.
            </div>
        );
    }

    return (
        <button
            type="button"
            onClick={onOpen}
            title={uploadedAt ? `Enviada em ${formatDateTime(uploadedAt)}` : undefined}
            className={`${className} cursor-zoom-in hover:opacity-90 transition-opacity`}
        >
            <img src={url} alt={label} onError={() => setBroken(true)} className="w-full h-full object-cover" />
        </button>
    );
}

function MediaLightbox({ viewing, onClose }: { viewing: Viewing; onClose: () => void }) {
    const closeRef = useRef<HTMLButtonElement>(null);

    // Focus goes to the close button, back to the thumbnail on close; the page
    // behind does not scroll while the dialog is open.
    useEffect(() => {
        const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        closeRef.current?.focus();
        return () => {
            document.body.style.overflow = previousOverflow;
            previous?.focus();
        };
    }, []);

    // Esc closes even when the focus is outside the dialog. The close button is
    // the only focusable element, so Tab stays on it.
    useEffect(() => {
        function onKeyDown(e: KeyboardEvent) {
            if (e.key === 'Escape') onClose();
            if (e.key === 'Tab') {
                e.preventDefault();
                closeRef.current?.focus();
            }
        }
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [onClose]);

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-label={viewing.label}
            className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-6"
            onClick={onClose}
        >
            <button
                ref={closeRef}
                type="button"
                onClick={onClose}
                aria-label="Fechar"
                className="inline-flex items-center justify-center min-w-11 min-h-11 absolute top-4 right-4 p-2 rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors cursor-pointer"
            >
                <X size={20} />
            </button>
            <img
                src={viewing.url}
                alt={viewing.label}
                onClick={(e) => e.stopPropagation()}
                className="max-w-full max-h-full object-contain rounded-lg shadow-2xl"
            />
        </div>
    );
}

function MediaIcon({ type }: { type: OccurrenceMedia['media_type'] }) {
    if (type === 'video') return <Video size={24} />;
    if (type === 'audio') return <Music size={24} />;
    if (type === 'document') return <FileText size={24} />;
    return <ImageIcon size={24} />;
}
