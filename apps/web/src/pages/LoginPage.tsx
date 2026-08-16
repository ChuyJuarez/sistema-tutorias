import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Navigate, useNavigate } from 'react-router-dom';

import { APP_NAME, LoginSchema, type LoginInput } from '@sistema-tutorias/shared';

import { apiLogin } from '../lib/api';
import { dashboardPath } from '../lib/dashboard';
import { useAuthStore } from '../store/auth';
import { Campo } from '../components/ui';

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
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4 text-slate-100">
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="w-full max-w-sm rounded-lg border border-slate-800 bg-slate-900 p-8"
      >
        <h1 className="text-xl font-bold">{APP_NAME}</h1>
        <p className="mt-1 text-sm text-slate-400">Inicia sesión</p>

        <div className="mt-6 space-y-4">
          <Campo label="Correo electrónico" error={errors.email?.message}>
            <input
              type="email"
              autoComplete="email"
              {...register('email')}
              className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
            />
          </Campo>

          <Campo label="Contraseña" error={errors.password?.message}>
            <input
              type="password"
              autoComplete="current-password"
              {...register('password')}
              className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
            />
          </Campo>

          {errors.root && <p className="text-xs text-red-400">{errors.root.message}</p>}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded bg-emerald-600 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            {isSubmitting ? 'Ingresando…' : 'Iniciar sesión'}
          </button>
        </div>
      </form>
    </main>
  );
}
