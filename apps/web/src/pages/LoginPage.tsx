import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Navigate, useNavigate } from 'react-router-dom';

import { APP_NAME, LoginSchema, type LoginInput } from '@sistema-tutorias/shared';

import { apiLogin } from '../lib/api';
import { dashboardPath } from '../lib/dashboard';
import { useAuthStore } from '../store/auth';
import { Campo } from '../components/ui';
import ThemeToggle from '../components/ThemeToggle';

export default function LoginPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const setSession = useAuthStore((s) => s.setSession);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setError,
  } = useForm<LoginInput>({
    resolver: zodResolver(LoginSchema),
    defaultValues: { email: '', password: '' },
  });

  if (user) {
    return <Navigate to={dashboardPath(user)} replace />;
  }

  const onSubmit = async (values: LoginInput) => {
    try {
      const { accessToken, user: loggedUser } = await apiLogin(values);
      setSession(accessToken, loggedUser);
      if (loggedUser.debeCambiarPassword) {
        navigate('/cambiar-password', { replace: true, state: { forzado: true } });
        return;
      }
      navigate(dashboardPath(loggedUser), { replace: true });
    } catch (err) {
      setError('root', { message: err instanceof Error ? err.message : 'Error al iniciar sesión' });
    }
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center bg-bg px-4 text-fg">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="w-full max-w-sm rounded-lg border border-line bg-surface p-8"
      >
        <h1 className="text-xl font-bold">{APP_NAME}</h1>
        <p className="mt-1 text-sm text-subtle">Inicia sesión</p>

        <div className="mt-6 space-y-4">
          <Campo label="Correo electrónico" error={errors.email?.message}>
            <input
              type="email"
              autoComplete="email"
              {...register('email')}
              className="mt-1 w-full rounded border border-line-strong bg-bg px-3 py-2 text-sm text-fg"
            />
          </Campo>

          <Campo label="Contraseña" error={errors.password?.message}>
            <input
              type="password"
              autoComplete="current-password"
              {...register('password')}
              className="mt-1 w-full rounded border border-line-strong bg-bg px-3 py-2 text-sm text-fg"
            />
          </Campo>

          {errors.root && <p className="text-xs text-danger">{errors.root.message}</p>}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded bg-primary py-2 text-sm font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-50"
          >
            {isSubmitting ? 'Ingresando…' : 'Iniciar sesión'}
          </button>
        </div>
      </form>
    </main>
  );
}
