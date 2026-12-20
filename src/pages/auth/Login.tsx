import { useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useCondo } from '../../contexts/CondoContext';
import { ApiError } from '../../services/apiClient';
import { StepIndicator } from '../../components/ui/StepIndicator';
import { AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { cardVariants } from '@/components/ui/cardVariants';
import { cn } from '@/lib/utils';

export function Login() {
  const { login, sessionExpired } = useAuth();
  const { clearActiveCondo } = useCondo();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();

    if (!email.trim() || !password.trim()) {
      setError('Informe e-mail e senha para continuar.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      await login(email, password);
      clearActiveCondo();
      const redirectTo = (location.state as { from?: Location } | null)?.from?.pathname ?? '/';
      navigate(redirectTo, { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.status === 422) {
        setError('E-mail ou senha incorretos.');
      } else if (err instanceof ApiError && err.status === 0) {
        setError('Não foi possível conectar ao servidor. Tente novamente.');
      } else {
        setError('Não foi possível entrar. Tente novamente em instantes.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm flex flex-col items-center gap-6">
        <div className="w-full">
          <div className="flex flex-col items-center mb-8">
            <img src="/logo.png" alt="Condominus" className="w-14 h-14 object-contain mb-4" />
            <h1 className="text-h1 text-foreground text-center">Entrar no Condominus</h1>
            <p className="text-body-sm text-muted-foreground mt-1 text-center">
              Gerencie condomínios, moradores e ocorrências em um só lugar.
            </p>
          </div>

          {sessionExpired && (
            <div className="bg-warning/10 border border-warning/20 text-warning text-body-sm rounded-lg px-4 py-3 mb-5 text-center">
              Sua sessão expirou. Faça login novamente.
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            noValidate
            className={cn(cardVariants({ padding: 'lg' }), 'flex flex-col gap-5')}
          >
            {/* Um erro só para os dois campos: os dois ficam inválidos e apontam para a mensagem. */}
            <FormField label="E-mail" required>
              <Input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu@email.com"
                invalid={!!error}
                aria-describedby={error ? 'login-error' : undefined}
              />
            </FormField>

            <FormField label="Senha" required>
              <Input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                invalid={!!error}
                aria-describedby={error ? 'login-error' : undefined}
              />
            </FormField>

            {error && (
              <p id="login-error" role="alert" className="flex items-start gap-1 text-caption text-danger">
                <AlertCircle aria-hidden="true" className="mt-0.5 size-3 shrink-0" />
                {error}
              </p>
            )}

            <Button type="submit" size="lg" className="w-full" loading={loading}>
              {loading ? 'Entrando...' : 'Entrar'}
            </Button>
          </form>
        </div>

        <StepIndicator currentStep={1} />

        <p className="text-caption text-muted-foreground text-center">
          Recuperação de senha ainda não disponível — fale com o administrador do seu condomínio.
        </p>
      </div>
    </div>
  );
}
