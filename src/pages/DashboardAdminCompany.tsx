import { useEffect, useState } from 'react';
import { Building2 } from 'lucide-react';
import { StatCard } from '@/components/ui/StatCard';
import { ErrorState } from '@/components/ui/ErrorState';
import { PageContainer } from '@/components/ui/PageContainer';
import { PageHeader } from '@/components/ui/PageHeader';
import { describeApiError } from '../lib/apiErrors';
import * as condominiumService from '../services/condominiumService';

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
        <PageContainer>
            <PageHeader title="Visão geral" description="Números da plataforma." />

            {error && <ErrorState message={error} onRetry={() => setRefreshToken((t) => t + 1)} />}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <StatCard
                    to="/admin/condos"
                    label="Condomínios cadastrados"
                    value={total === null ? '—' : String(total)}
                    loading={total === null && !error}
                    icon={<Building2 strokeWidth={1.75} />}
                />
            </div>

            <p className="max-w-prose text-body-sm text-muted-foreground">
                Os demais indicadores da empresa (canais de WhatsApp ativos, faturamento) ainda não estão disponíveis.
            </p>
        </PageContainer>
    );
}
