import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';

interface ErrorStateProps {
  message: string;
  /** Loads again; without it no "Tentar de novo" button is shown. */
  onRetry?: () => void;
  className?: string;
}

/** Standard load error with "Tentar de novo" (FRONT #10): an `Alert` danger (§8, §9.6). */
export function ErrorState({ message, onRetry, className }: ErrorStateProps) {
  return (
    <Alert
      tone="danger"
      className={className}
      action={
        onRetry && (
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Tentar de novo
          </Button>
        )
      }
    >
      <p>{message}</p>
    </Alert>
  );
}
