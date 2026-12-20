import { AlertTriangle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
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
    // readers and come back from sm up (FRONT #43). Title in danger-soft-foreground:
    // --danger over the soft background gave 3,9:1 (axe, FRONT #42).
    return (
        <Alert
            variant="banner"
            tone="danger"
            icon={AlertTriangle}
            className="print:hidden shrink-0"
            action={
                !onWhatsAppPage && (
                    <Button asChild variant="danger" size="sm">
                        <Link to="/syndic/whatsapp">Reconectar</Link>
                    </Button>
                )
            }
        >
            <p className="min-w-0 truncate sm:whitespace-normal">
                <span className="font-semibold text-danger-soft-foreground">WhatsApp desconectado</span>
                <span className="sr-only sm:not-sr-only">
                    {' '}desde {formatDateTime(whatsapp.disconnected_since)} ({formatAge(whatsapp.disconnected_since, now)}). O bot não
                    está respondendo os moradores.
                </span>
            </p>
        </Alert>
    );
}
