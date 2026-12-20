import { useState } from 'react';
import { CloudOff } from 'lucide-react';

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
      <div className="w-16 h-16 rounded-2xl bg-brand/10 text-brand flex items-center justify-center">
        <CloudOff size={32} />
      </div>
      <div>
        <h2 className="text-xl font-bold text-foreground">Não foi possível carregar o painel</h2>
        <p className="text-muted-foreground mt-1 max-w-sm">{message}</p>
      </div>
      <div className="flex items-center gap-3">
        <button
          onClick={onRetry}
          className="px-5 py-2.5 bg-brand text-white text-sm font-semibold rounded-lg hover:opacity-90 transition-opacity cursor-pointer"
        >
          Tentar novamente
        </button>
        <button
          onClick={handleLogout}
          disabled={loggingOut}
          className="px-5 py-2.5 text-sm font-semibold text-muted-foreground hover:text-foreground rounded-lg cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loggingOut ? 'Saindo…' : 'Sair'}
        </button>
      </div>
    </div>
  );
}
