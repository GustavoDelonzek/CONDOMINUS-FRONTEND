import { useState } from 'react';
import { CloudOff } from 'lucide-react';
import { Button } from '@/components/ui/Button';

interface SessionLoadErrorProps {
  message: string;
  onRetry: () => void;
  onLogout: () => Promise<void>;
}

/**
 * The saved session could not be loaded now (rate limit, server or network
 * down): the user stays logged in and tries again (FRONT #20).
 */
export function SessionLoadError({ message, onRetry, onLogout }: SessionLoadErrorProps) {
  // Logging out may wait on retries after a 429: show it is under way.
  const [loggingOut, setLoggingOut] = useState(false);

  function handleLogout() {
    setLoggingOut(true);
    void onLogout().finally(() => setLoggingOut(false));
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-8 text-center gap-4 bg-background font-sans">
      <div className="w-16 h-16 rounded-xl bg-brand/10 text-brand flex items-center justify-center">
        <CloudOff size={32} />
      </div>
      <div>
        <h1 className="text-h1 text-foreground">Não foi possível carregar o painel</h1>
        <p className="text-muted-foreground mt-1 max-w-sm">{message}</p>
      </div>
      <div className="flex items-center gap-3">
        <Button size="lg" onClick={onRetry}>
          Tentar novamente
        </Button>
        <Button variant="ghost" size="lg" onClick={handleLogout} loading={loggingOut}>
          {loggingOut ? 'Saindo…' : 'Sair'}
        </Button>
      </div>
    </div>
  );
}
