import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Skeleton } from './Skeleton';

export interface DataListColumn<T> {
    /** Identificador estável da coluna. */
    id: string;
    /** Cabeçalho da tabela; no card do celular, vira o rótulo do dado (`detail`). */
    header: string;
    /** Conteúdo da célula. É o mesmo na tabela e no card. */
    cell: (item: T) => ReactNode;
    /**
     * Onde a coluna aparece no card do celular:
     * - `primary`: topo do card, sem rótulo (nome, título). Pode haver mais de uma, em sequência;
     * - `actions`: canto superior direito do card, ao lado do `primary`;
     * - `detail` (padrão): linha "rótulo: valor" abaixo do topo;
     * - `hidden`: só na tabela (ex.: dado repetido no `primary`).
     */
    mobile?: 'primary' | 'actions' | 'detail' | 'hidden';
    /** Alinhamento na tabela. Ações ficam à direita. */
    align?: 'left' | 'right';
    /** Classes extras da célula na tabela (ex.: largura mínima). */
    className?: string;
}

export interface DataListProps<T> {
    /** `null`/`undefined` enquanto a primeira carga não chegou. */
    items: readonly T[] | null | undefined;
    columns: DataListColumn<T>[];
    getKey: (item: T) => string;
    /** Nome acessível: `<caption>` da tabela e `aria-label` da lista do celular. */
    label: string;
    /** Mostra linhas de skeleton (também quando `items` ainda não existe). */
    loading?: boolean;
    /** Quantas linhas de skeleton. Padrão: 5. */
    loadingRows?: number;
    /** Conteúdo quando a lista está vazia (normalmente um `EmptyState`). */
    empty?: ReactNode;
    /**
     * Largura a partir da qual vira tabela. `md` (padrão) serve a até 5 colunas; com mais, `lg`
     * evita a tabela espremida ao lado do menu recolhido.
     */
    breakpoint?: 'md' | 'lg' | 'xl';
    className?: string;
}

const tableShown = { md: 'hidden md:table', lg: 'hidden lg:table', xl: 'hidden xl:table' } as const;
const listShown = { md: 'md:hidden', lg: 'lg:hidden', xl: 'xl:hidden' } as const;

/**
 * Lista de registros responsiva (docs/design-system.md §8 e §9.7): tabela a partir de `md`
 * (ou `lg`) e cards empilhados no celular, com as colunas declaradas uma vez. Nunca scroll
 * horizontal. Vai dentro de um `Card padding="none"`, que dá a borda e corta os cantos.
 */
export function DataList<T>({
    items,
    columns,
    getKey,
    label,
    loading = false,
    loadingRows = 5,
    empty,
    breakpoint = 'md',
    className,
}: DataListProps<T>) {
    const showSkeleton = loading || !items;

    if (!showSkeleton && items.length === 0) return <>{empty}</>;

    const primary = columns.filter((c) => c.mobile === 'primary');
    const actions = columns.filter((c) => c.mobile === 'actions');
    const details = columns.filter((c) => (c.mobile ?? 'detail') === 'detail');
    const rows = showSkeleton ? [] : items;

    return (
        <div className={className} aria-busy={showSkeleton || undefined}>
            {showSkeleton && (
                <span role="status" className="sr-only">
                    Carregando...
                </span>
            )}

            <table className={cn('w-full text-left text-body-sm', tableShown[breakpoint])}>
                <caption className="sr-only">{label}</caption>
                <thead className="border-b border-border bg-muted">
                    <tr>
                        {columns.map((col) => (
                            <th
                                key={col.id}
                                scope="col"
                                className={cn(
                                    'px-4 py-3 text-caption font-medium text-muted-foreground xl:px-6',
                                    col.align === 'right' && 'text-right',
                                )}
                            >
                                {col.header}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody className="divide-y divide-border">
                    {showSkeleton
                        ? Array.from({ length: loadingRows }, (_, i) => (
                              <tr key={i} aria-hidden="true">
                                  {columns.map((col) => (
                                      <td key={col.id} className="px-4 py-4 xl:px-6">
                                          <Skeleton className={cn('h-4', col.align === 'right' ? 'ml-auto w-16' : 'w-3/4')} />
                                      </td>
                                  ))}
                              </tr>
                          ))
                        : rows.map((item) => (
                              <tr key={getKey(item)} className="transition-colors duration-150 hover:bg-accent motion-reduce:transition-none">
                                  {columns.map((col) => (
                                      <td
                                          key={col.id}
                                          className={cn(
                                              'px-4 py-4 align-middle xl:px-6',
                                              col.align === 'right' && 'text-right',
                                              col.className,
                                          )}
                                      >
                                          {col.cell(item)}
                                      </td>
                                  ))}
                              </tr>
                          ))}
                </tbody>
            </table>

            <ul aria-label={label} className={cn('divide-y divide-border', listShown[breakpoint])}>
                {showSkeleton
                    ? Array.from({ length: loadingRows }, (_, i) => (
                          <li key={i} aria-hidden="true" className="flex flex-col gap-3 p-4">
                              <Skeleton className="h-5 w-1/2" />
                              <Skeleton className="h-4 w-3/4" />
                              <Skeleton className="h-4 w-2/5" />
                          </li>
                      ))
                    : rows.map((item) => (
                          <li key={getKey(item)} className="flex flex-col gap-3 p-4">
                              {(primary.length > 0 || actions.length > 0) && (
                                  <div className="flex items-start justify-between gap-3">
                                      <div className="flex min-w-0 flex-1 flex-col gap-1">
                                          {primary.map((col) => (
                                              <div key={col.id} className="min-w-0">
                                                  {col.cell(item)}
                                              </div>
                                          ))}
                                      </div>
                                      {actions.map((col) => (
                                          <div key={col.id} className="-my-2 -mr-2 shrink-0">
                                              {col.cell(item)}
                                          </div>
                                      ))}
                                  </div>
                              )}
                              {details.length > 0 && (
                                  <dl className="flex flex-col gap-2 text-body-sm">
                                      {details.map((col) => (
                                          <div key={col.id} className="flex items-baseline gap-3">
                                              <dt className="w-24 shrink-0 text-caption text-muted-foreground">{col.header}</dt>
                                              <dd className="min-w-0 flex-1 break-words">{col.cell(item)}</dd>
                                          </div>
                                      ))}
                                  </dl>
                              )}
                          </li>
                      ))}
            </ul>
        </div>
    );
}
