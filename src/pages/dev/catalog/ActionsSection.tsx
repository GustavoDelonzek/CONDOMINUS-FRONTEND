import { Check, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { Badge } from '@/components/ui/Badge';
import { TONES } from '@/components/ui/badgeVariants';
import { OCCURRENCE_PRIORITY, OCCURRENCE_STATUS, RESERVATION_STATUS } from '@/lib/status';
import { OccurrencePriorityBadge, OccurrenceStatusBadge } from '@/components/tickets/OccurrenceBadges';
import type { OccurrencePriority, OccurrenceStatus } from '@/services/occurrenceService';
import { CatalogItem, Example } from './CatalogParts';

/* Button, IconButton e Badge (docs/design-system.md §8.1 e §3.3). */

const BUTTON_VARIANTS = ['primary', 'secondary', 'ghost', 'danger', 'success', 'link'] as const;
const BUTTON_SIZES = ['sm', 'md', 'lg'] as const;
const ICON_VARIANTS = ['ghost', 'secondary', 'primary', 'danger', 'success'] as const;
const BADGE_VARIANTS = ['soft', 'solid', 'outline'] as const;

export function ButtonCatalog() {
    return (
        <CatalogItem
            id="button"
            title="Button"
            description="Texto em sentence case começando com verbo. Uma ação primary por área."
            doc={{ anchor: '81-button-e-iconbutton', section: '§8.1' }}
        >
            {BUTTON_VARIANTS.map((variant) => (
                <Example key={variant} title={`variant="${variant}" · sm, md e lg`}>
                    {BUTTON_SIZES.map((size) => (
                        <Button key={size} variant={variant} size={size}>
                            Salvar {size}
                        </Button>
                    ))}
                </Example>
            ))}
            <Example title="Estados">
                <Button leftIcon={<Plus />}>Novo morador</Button>
                <Button variant="secondary" leftIcon={<RefreshCw />}>
                    Atualizar
                </Button>
                <Button disabled>Desabilitado</Button>
                <Button variant="secondary" disabled>
                    Desabilitado
                </Button>
                <Button loading>Salvando...</Button>
                <Button variant="danger" loading>
                    Excluindo...
                </Button>
                <Button variant="ghost" asChild>
                    <a href="#button">Link com estilo de botão (asChild)</a>
                </Button>
            </Example>
        </CatalogItem>
    );
}

export function IconButtonCatalog() {
    return (
        <CatalogItem
            id="icon-button"
            title="IconButton"
            description="aria-label obrigatório no tipo. md 44 × 44 px (alvo de toque); sm 32 px só em toolbar densa no desktop."
            doc={{ anchor: '81-button-e-iconbutton', section: '§8.1' }}
        >
            {ICON_VARIANTS.map((variant) => (
                <Example key={variant} title={`variant="${variant}" · md e sm`}>
                    <IconButton variant={variant} aria-label={`Editar (${variant}, md)`} icon={<Pencil />} />
                    <IconButton variant={variant} size="sm" aria-label={`Editar (${variant}, sm)`} icon={<Pencil />} />
                </Example>
            ))}
            <Example title="Estados">
                <IconButton variant="danger" aria-label="Excluir Bloco A" icon={<Trash2 />} />
                <IconButton variant="success" aria-label="Salvar edição" icon={<Check />} />
                <IconButton aria-label="Editar (desabilitado)" icon={<Pencil />} disabled />
                <IconButton variant="secondary" aria-label="Atualizando" icon={<RefreshCw />} loading />
            </Example>
        </CatalogItem>
    );
}

export function BadgeCatalog() {
    return (
        <CatalogItem
            id="badge"
            title="Badge"
            description="tone × variant × size. Raio rounded-sm, sem caixa alta. Status de domínio vem de src/lib/status.ts."
            doc={{ anchor: '33-semânticas-status', section: '§3.3' }}
        >
            {BADGE_VARIANTS.map((variant) => (
                <Example key={variant} title={`variant="${variant}"`}>
                    {TONES.map((tone) => (
                        <Badge key={tone} tone={tone} variant={variant}>
                            {tone}
                        </Badge>
                    ))}
                </Example>
            ))}
            <Example title="dot e size md">
                {TONES.map((tone) => (
                    <Badge key={tone} tone={tone} dot>
                        {tone}
                    </Badge>
                ))}
                <Badge tone="brand" size="md">
                    Tamanho md
                </Badge>
                <Badge tone="success" variant="solid" size="md" dot>
                    Solid md com ponto
                </Badge>
            </Example>
            <Example title="Status de domínio (src/lib/status.ts): o mesmo padrão soft; status com ponto, prioridade com ícone de barras">
                {(Object.keys(OCCURRENCE_STATUS) as OccurrenceStatus[]).map((status) => (
                    <OccurrenceStatusBadge key={status} status={status} />
                ))}
                {(Object.keys(OCCURRENCE_PRIORITY) as OccurrencePriority[]).map((priority) => (
                    <OccurrencePriorityBadge key={priority} priority={priority} />
                ))}
                <OccurrencePriorityBadge priority="high" withLabel />
                {Object.entries(RESERVATION_STATUS).map(([key, info]) => (
                    <Badge key={key} tone={info.tone} dot>
                        {info.label}
                    </Badge>
                ))}
            </Example>
        </CatalogItem>
    );
}
