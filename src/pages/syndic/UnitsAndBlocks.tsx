import type { ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PageContainer } from '@/components/ui/PageContainer';
import { PageHeader } from '@/components/ui/PageHeader';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import { Blocks } from './Blocks';
import { Units } from './Units';

type Tab = 'units' | 'blocks';

/**
 * Unidades e blocos (FRONT #60): um item do menu e uma página com as abas "Unidades | Blocos". A aba
 * fica na URL (`?tab=blocks`), então "Voltar" e um link direto abrem a aba certa; os endereços antigos
 * `/syndic/units` e `/syndic/blocks` redirecionam para cá.
 */
export function UnitsAndBlocks() {
    const [searchParams, setSearchParams] = useSearchParams();
    const tab: Tab = searchParams.get('tab') === 'blocks' ? 'blocks' : 'units';

    function changeTab(next: string) {
        setSearchParams(next === 'blocks' ? { tab: 'blocks' } : { tab: 'units' });
    }

    const header = (actions: ReactNode) => (
        <>
            <PageHeader
                title="Unidades e blocos"
                description="Blocos agrupam as unidades; cada morador é vinculado a uma unidade."
                actions={actions}
            />
            <TabsList aria-label="Unidades e blocos">
                <TabsTrigger value="units">Unidades</TabsTrigger>
                <TabsTrigger value="blocks">Blocos</TabsTrigger>
            </TabsList>
        </>
    );

    return (
        <PageContainer>
            <Tabs value={tab} onValueChange={changeTab} className="contents">
                {tab === 'blocks' ? <Blocks header={header} /> : <Units header={header} />}
            </Tabs>
        </PageContainer>
    );
}
