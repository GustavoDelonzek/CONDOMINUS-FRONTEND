import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PageContainer } from '@/components/ui/PageContainer';
import { PageHeader } from '@/components/ui/PageHeader';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import { Blocks } from './Blocks';
import { Units } from './Units';

type Tab = 'units' | 'blocks';

/**
 * Unidades e blocos (FRONT #60): um item do menu e uma página com as abas "Unidades | Blocos". A aba
 * fica na URL (`?tab=blocks`), então "Voltar" e um link direto abrem a aba certa; os endereços antigos
 * `/syndic/units` e `/syndic/blocks` redirecionam para cá.
 *
 * O cabeçalho e o `TabsList` são renderizados uma vez só, aqui: trocar de aba com as setas não
 * remonta a aba focada, e o foco continua nela (§1, regra 8). A ação de cada aba ("Adicionar
 * unidade" / "Adicionar bloco") entra no `actionsSlot` do cabeçalho por portal. Os dois painéis ficam
 * no DOM (o `aria-controls` da aba inativa aponta para um painel que existe), mas só o conteúdo da
 * aba ativa é montado e carregado.
 */
export function UnitsAndBlocks() {
    const [searchParams, setSearchParams] = useSearchParams();
    const tab: Tab = searchParams.get('tab') === 'blocks' ? 'blocks' : 'units';
    const [actionsSlot, setActionsSlot] = useState<HTMLDivElement | null>(null);

    function changeTab(next: string) {
        // Trocar de aba não empilha histórico: o Voltar do navegador sai da página, não volta de aba.
        setSearchParams(next === 'blocks' ? { tab: 'blocks' } : { tab: 'units' }, { replace: true });
    }

    return (
        <PageContainer>
            <PageHeader
                title="Unidades e blocos"
                description="Blocos agrupam as unidades; cada morador é vinculado a uma unidade."
                actions={<div ref={setActionsSlot} className="contents" />}
            />
            <Tabs value={tab} onValueChange={changeTab} className="contents">
                <TabsList aria-label="Unidades e blocos">
                    <TabsTrigger value="units">Unidades</TabsTrigger>
                    <TabsTrigger value="blocks">Blocos</TabsTrigger>
                </TabsList>
                <TabsContent value="units" forceMount hidden={tab !== 'units'} className="flex flex-col gap-6">
                    {tab === 'units' && <Units actionsSlot={actionsSlot} />}
                </TabsContent>
                <TabsContent value="blocks" forceMount hidden={tab !== 'blocks'} className="flex flex-col gap-6">
                    {tab === 'blocks' && <Blocks actionsSlot={actionsSlot} />}
                </TabsContent>
            </Tabs>
        </PageContainer>
    );
}
