import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';

import { apiChangePassword, apiMe } from '../lib/api';
import { dashboardPath } from '../lib/dashboard';
import { useAuthStore } from '../store/auth';

const ChangeSchema = z
  .object({
    passwordActual: z.string().min(1, 'La contraseña actual es obligatoria'),
    passwordNueva: z.string().min(8, 'La nueva contraseña debe tener al menos 8 caracteres'),
    confirmar: z.string().min(1, 'Confirma la nueva contraseña'),
  })
  .refine((v) => v.passwordNueva === v.confirmar, {
    message: 'Las contraseñas no coinciden',
    path: ['confirmar'],
  });

type ChangeForm = z.infer<typeof ChangeSchema>;

export default function ChangePasswordPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const forzado = (location.state as { forzado?: boolean } | null)?.forzado ?? false;

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setError,
  } = useForm<ChangeForm>({
    resolver: zodResolver(ChangeSchema),
    defaultValues: { passwordActual: '', passwordNueva: '', confirmar: '' },
  });

  const onSubmit = async (values: ChangeForm) => {
    try {
      await apiChangePassword({
        passwordActual: values.passwordActual,
        passwordNueva: values.passwordNueva,
      });
      const me = await apiMe();
      useAuthStore.getState().setUser(me);
      navigate(dashboardPath(me), { replace: true });
    } catch (err) {
      setError('root', {
        message: err instanceof Error ? err.message : 'No se pudo cambiar la contraseña',
      });
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4 text-slate-100">
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="w-full max-w-sm rounded-lg border border-slate-800 bg-slate-900 p-8"
      >
        <h1 className="text-xl font-bold">
          {forzado ? 'Debes cambiar tu contraseña' : 'Cambiar contraseña'}
        </h1>
        {forzado && (
          <p className="mt-1 text-sm text-slate-400">
            Tu contraseña es temporal. Cámbiala para continuar.
          </p>
        )}

        <div className="mt-6 space-y-4">
          <div>
            <label className="block text-sm text-slate-300">Contraseña actual</label>
            <input
              type="password"
              autoComplete="current-password"
              {...register('passwordActual')}
              className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
            />
            {errors.passwordActual && (
              <p className="mt-1 text-xs text-red-400">{errors.passwordActual.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm text-slate-300">Nueva contraseña</label>
            <input
              type="password"
              autoComplete="new-password"
              {...register('passwordNueva')}
              className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
            />
            {errors.passwordNueva && (
              <p className="mt-1 text-xs text-red-400">{errors.passwordNueva.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm text-slate-300">Confirmar nueva contraseña</label>
            <input
              type="password"
              autoComplete="new-password"
              {...register('confirmar')}
              className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
            />
            {errors.confirmar && (
              <p className="mt-1 text-xs text-red-400">{errors.confirmar.message}</p>
            )}
          </div>

          {errors.root && <p className="text-xs text-red-400">{errors.root.message}</p>}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded bg-emerald-600 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            {isSubmitting ? 'Guardando…' : 'Cambiar contraseña'}
          </button>
        </div>
      </form>
    </main>
  );
}
