import { AlertTriangle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { isWhatsAppDropped, useWhatsAppConnection } from '../../contexts/WhatsAppConnectionContext';
import { useNow } from '../../hooks/useDebouncedValue';
import { formatAge, formatDateTime } from '../../lib/format';

/**
 * Banner on top of every page of the syndic panel while the condominium's
 * WhatsApp is down (CONDOMINUS#47). It goes away by itself once the
 * summary says it is connected again.
 */
export function WhatsAppDisconnectedBanner({ onWhatsAppPage }: { onWhatsAppPage: boolean }) {
    const { whatsapp } = useWhatsAppConnection();
    const now = useNow();

    if (!isWhatsAppDropped(whatsapp)) return null;

    // On the phone, one line and the button: the details stay for screen
    // readers and come back from sm up (FRONT #43).
    return (
        <div
            role="alert"
            className="print:hidden flex flex-row items-center gap-3 px-4 md:px-8 py-1.5 sm:py-2.5 bg-destructive/10 border-b border-destructive/20 shrink-0"
        >
            <div className="flex items-center gap-2 flex-1 min-w-0">
                <AlertTriangle size={18} className="text-destructive shrink-0" />
                <p className="text-sm text-foreground min-w-0 truncate sm:whitespace-normal">
                    <span className="font-bold text-destructive">WhatsApp desconectado</span>
                    <span className="sr-only sm:not-sr-only">
                        {' '}desde {formatDateTime(whatsapp.disconnected_since)} ({formatAge(whatsapp.disconnected_since, now)}). O bot não
                        está respondendo os moradores.
                    </span>
                </p>
            </div>
            {!onWhatsAppPage && (
                <Link
                    to="/syndic/whatsapp"
                    className="inline-flex items-center min-h-11 sm:min-h-0 text-sm font-semibold text-white bg-destructive hover:bg-destructive/90 px-3 py-1.5 rounded-lg shrink-0"
                >
                    Reconectar
                </Link>
            )}
        </div>
    );
}
