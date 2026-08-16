import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { apiChangePassword } from '../lib/api';
import { Alerta, btnPrimario, Campo, inputCls } from '../components/ui';

const Schema = z
  .object({
    passwordActual: z.string().min(1, 'La contraseña actual es obligatoria'),
    passwordNueva: z
      .string()
      .min(8, 'Mínimo 8 caracteres')
      .regex(/[A-Z]/, 'Debe contener al menos una mayúscula')
      .regex(/[0-9]/, 'Debe contener al menos un número'),
    confirmar: z.string().min(1, 'Confirma la nueva contraseña'),
  })
  .refine((v) => v.passwordNueva === v.confirmar, {
    message: 'Las contraseñas no coinciden',
    path: ['confirmar'],
  });

type Form = z.infer<typeof Schema>;

export default function MiCuentaPage() {
  const [ok, setOk] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
    setError,
  } = useForm<Form>({
    resolver: zodResolver(Schema),
    defaultValues: { passwordActual: '', passwordNueva: '', confirmar: '' },
  });

  const onSubmit = async (values: Form) => {
    try {
      await apiChangePassword({
        passwordActual: values.passwordActual,
        passwordNueva: values.passwordNueva,
      });
      reset();
      setOk('Contraseña actualizada correctamente.');
    } catch (err) {
      setOk(null);
      setError('root', {
        message: err instanceof Error ? err.message : 'No se pudo cambiar la contraseña',
      });
    }
  };

  return (
    <div className="max-w-md">
      <h1 className="text-2xl font-bold">Mi cuenta</h1>
      <p className="mt-1 text-sm text-slate-400">Cambia tu contraseña.</p>
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="mt-6 space-y-4 rounded-lg border border-slate-800 bg-slate-900 p-6"
      >
        <Campo label="Contraseña actual" error={errors.passwordActual?.message}>
          <input
            type="password"
            autoComplete="current-password"
            className={inputCls}
            {...register('passwordActual')}
          />
        </Campo>
        <Campo label="Nueva contraseña" error={errors.passwordNueva?.message}>
          <input
            type="password"
            autoComplete="new-password"
            className={inputCls}
            {...register('passwordNueva')}
          />
        </Campo>
        <Campo label="Confirmar nueva contraseña" error={errors.confirmar?.message}>
          <input
            type="password"
            autoComplete="new-password"
            className={inputCls}
            {...register('confirmar')}
          />
        </Campo>
        {errors.root && <Alerta tipo="error">{errors.root.message}</Alerta>}
        {ok && <Alerta tipo="ok">{ok}</Alerta>}
        <button type="submit" disabled={isSubmitting} className={btnPrimario}>
          {isSubmitting ? 'Guardando…' : 'Cambiar contraseña'}
        </button>
      </form>
    </div>
  );
}
