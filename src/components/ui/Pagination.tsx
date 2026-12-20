import { ChevronLeft, ChevronRight } from 'lucide-react';
import { IconButton } from '@/components/ui/IconButton';

interface PaginationProps {
    page: number;
    lastPage: number;
    total: number;
    onChange: (page: number) => void;
}

export function Pagination({ page, lastPage, total, onChange }: PaginationProps) {
    if (lastPage <= 1) return null;

    return (
        <div className="flex items-center justify-between px-4 md:px-6 py-3 border-t border-border text-caption text-muted-foreground">
            <span>
                Página {page} de {lastPage} · {total} {total === 1 ? 'registro' : 'registros'}
            </span>
            <div className="flex items-center gap-1">
                <IconButton
                    onClick={() => onChange(page - 1)}
                    disabled={page <= 1}
                    title="Página anterior"
                    aria-label="Página anterior"
                    icon={<ChevronLeft />}
                />
                <IconButton
                    onClick={() => onChange(page + 1)}
                    disabled={page >= lastPage}
                    title="Próxima página"
                    aria-label="Próxima página"
                    icon={<ChevronRight />}
                />
            </div>
        </div>
    );
}
