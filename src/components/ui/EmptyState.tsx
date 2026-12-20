import type { ReactNode } from 'react';

interface EmptyStateProps {
  /** Message shown in the middle of the empty area. */
  message: ReactNode;
  /** Optional icon above the message (e.g. a lucide icon at size 24). */
  icon?: ReactNode;
  /** Optional action below the message (e.g. "Adicionar bloco"), §1.11. */
  action?: ReactNode;
  className?: string;
}

/** Standard "nothing here" block of a list or table (FRONT #10). */
export function EmptyState({ message, icon, action, className = 'py-16' }: EmptyStateProps) {
  return (
    <div className={`flex flex-col items-center justify-center gap-2 px-4 text-center text-muted-foreground text-sm ${className}`}>
      <div role="status" className="flex flex-col items-center gap-2">
        {icon && <span aria-hidden="true">{icon}</span>}
        <p>{message}</p>
      </div>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
