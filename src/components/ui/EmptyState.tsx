import type { ReactNode } from 'react';

interface EmptyStateProps {
  /** Message shown in the middle of the empty area. */
  message: ReactNode;
  /** Optional icon above the message (e.g. a lucide icon at size 24). */
  icon?: ReactNode;
  className?: string;
}

/** Standard "nothing here" block of a list or table (FRONT #10). */
export function EmptyState({ message, icon, className = 'py-16' }: EmptyStateProps) {
  return (
    <div
      role="status"
      className={`flex flex-col items-center justify-center gap-2 px-4 text-center text-muted-foreground text-sm ${className}`}
    >
      {icon && <span aria-hidden="true">{icon}</span>}
      <p>{message}</p>
    </div>
  );
}
