import { Button } from '@/components/ui/Button';

interface ErrorStateProps {
  message: string;
  /** Loads again; without it no "Tentar de novo" button is shown. */
  onRetry?: () => void;
  className?: string;
}

/** Standard load error with "Tentar de novo" (FRONT #10). */
export function ErrorState({ message, onRetry, className = '' }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={`flex flex-wrap items-center gap-x-3 gap-y-1 bg-destructive/10 border border-destructive/20 text-destructive text-sm rounded-lg px-4 py-2 ${className}`}
    >
      <p className="flex-1 min-w-0 py-1">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Tentar de novo
        </Button>
      )}
    </div>
  );
}
