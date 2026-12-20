import { Link } from 'react-router-dom';
import { SearchX } from 'lucide-react';

interface NotFoundPageProps {
  /** Caminho absoluto para o início da área atual (ex.: /syndic/dashboard). */
  homePath: string;
  fullScreen?: boolean;
}

export function NotFoundPage({ homePath, fullScreen = false }: NotFoundPageProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center p-8 text-center gap-4 ${
        fullScreen ? 'min-h-screen bg-background font-sans' : 'h-full'
      }`}
    >
      <div className="w-16 h-16 rounded-2xl bg-brand/10 text-brand flex items-center justify-center">
        <SearchX size={32} />
      </div>
      <div>
        <h2 className="text-xl font-bold text-foreground">Página não encontrada</h2>
        <p className="text-muted-foreground mt-1 max-w-sm">
          O endereço acessado não existe ou foi movido.
        </p>
      </div>
      <Link
        to={homePath}
        replace
        className="px-5 py-2.5 bg-brand text-white text-sm font-semibold rounded-lg hover:opacity-90 transition-opacity"
      >
        Voltar ao início
      </Link>
    </div>
  );
}
