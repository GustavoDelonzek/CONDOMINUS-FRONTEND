import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
    page: number;
    lastPage: number;
    total: number;
    onChange: (page: number) => void;
}

export function Pagination({ page, lastPage, total, onChange }: PaginationProps) {
    if (lastPage <= 1) return null;

    return (
        <div className="flex items-center justify-between px-4 md:px-6 py-3 border-t border-border text-xs text-muted-foreground">
            <span>
                Página {page} de {lastPage} · {total} {total === 1 ? 'registro' : 'registros'}
            </span>
            <div className="flex items-center gap-1">
                <button
                    onClick={() => onChange(page - 1)}
                    disabled={page <= 1}
                    title="Página anterior"
                    aria-label="Página anterior"
                    className="inline-flex items-center justify-center min-w-11 min-h-11 p-1.5 rounded-md hover:bg-accent disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                >
                    <ChevronLeft size={16} />
                </button>
                <button
                    onClick={() => onChange(page + 1)}
                    disabled={page >= lastPage}
                    title="Próxima página"
                    aria-label="Próxima página"
                    className="inline-flex items-center justify-center min-w-11 min-h-11 p-1.5 rounded-md hover:bg-accent disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                >
                    <ChevronRight size={16} />
                </button>
            </div>
        </div>
    );
}
