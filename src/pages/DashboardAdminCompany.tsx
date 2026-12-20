import { useEffect, useState } from 'react';
import { Building2 } from 'lucide-react';
import { StatCard } from '@/components/ui/StatCard';
import { describeApiError } from '../lib/apiErrors';
import * as condominiumService from '../services/condominiumService';
import { Button } from '@/components/ui/Button';

/**
 * Only what the API already gives: the number of condominiums. Other
 * company numbers (WhatsApp channels, billing) have no endpoint yet, so
 * they are not shown.
 */
export function DashboardAdminCompany() {
    const [total, setTotal] = useState<number | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [refreshToken, setRefreshToken] = useState(0);

    useEffect(() => {
        let cancelled = false;
        condominiumService
            .listCondominiums()
            .then((result) => {
                if (cancelled) return;
                setTotal(result.meta.total);
                setError(null);
            })
            .catch((err) => {
                if (!cancelled) setError(describeApiError(err, 'Não foi possível carregar os condomínios.'));
            });
        return () => {
            cancelled = true;
        };
    }, [refreshToken]);

    return (
        <div className="p-4 md:p-8 flex flex-col gap-6 h-full overflow-y-auto custom-scrollbar">
            {error && (
                <div className="flex items-start gap-3 bg-destructive/10 border border-destructive/20 text-destructive text-sm rounded-lg px-4 py-3 max-w-xl">
                    <p className="flex-1">{error}</p>
                    <Button variant="secondary" size="sm" onClick={() => setRefreshToken((t) => t + 1)}>
                        Tentar de novo
                    </Button>
                </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <StatCard
                    to="/admin/condos"
                    label="Condomínios cadastrados"
                    value={total === null ? '—' : String(total)}
                    loading={total === null && !error}
                    icon={<Building2 strokeWidth={1.75} />}
                />
            </div>

            <p className="text-sm text-muted-foreground max-w-xl">
                Os demais indicadores da empresa (canais de WhatsApp ativos, faturamento) ainda não estão disponíveis.
            </p>
        </div>
    );
}
