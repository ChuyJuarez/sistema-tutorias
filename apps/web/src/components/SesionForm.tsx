import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import type { SesionCreateInput } from '@sistema-tutorias/shared';

import { btnPrimario, btnSecundario, Campo, inputCls } from './ui';

const FormSchema = z.object({
  alumnoId: z.string().min(1),
  fecha: z.string().min(1, 'La fecha es obligatoria'),
  modalidad: z.enum(['presencial', 'virtual']),
  motivo: z.string().trim().min(3, 'El motivo es obligatorio'),
  notas: z.string().trim().min(1, 'Las notas son obligatorias'),
  planSeguimiento: z.string().trim().min(1, 'El plan de seguimiento es obligatorio'),
});

type FormValues = z.infer<typeof FormSchema>;

function ahoraLocal(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

interface Props {
  alumnoId: string;
  isSubmitting?: boolean;
  onSubmit: (values: SesionCreateInput) => void;
  onCancel?: () => void;
}

export default function SesionForm({ alumnoId, isSubmitting = false, onSubmit, onCancel }: Props) {
  const [proximaCita, setProximaCita] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(FormSchema),
    defaultValues: {
      alumnoId,
      fecha: ahoraLocal(),
      modalidad: 'presencial',
      motivo: '',
      notas: '',
      planSeguimiento: '',
    },
  });

  const alEnviar = (values: FormValues) => {
    onSubmit({
      alumnoId: values.alumnoId,
      fecha: new Date(values.fecha),
      modalidad: values.modalidad,
      motivo: values.motivo,
      notas: values.notas,
      planSeguimiento: values.planSeguimiento,
      proximaCitaFecha: proximaCita ? new Date(proximaCita) : null,
    });
  };

  return (
    <form onSubmit={handleSubmit(alEnviar)} className="space-y-4" noValidate>
      <input type="hidden" {...register('alumnoId')} />

      <div className="grid grid-cols-2 gap-3">
        <Campo label="Fecha y hora" error={errors.fecha?.message}>
          <input type="datetime-local" className={inputCls} {...register('fecha')} />
        </Campo>
        <Campo label="Modalidad">
          <select className={inputCls} {...register('modalidad')}>
            <option value="presencial">Presencial</option>
            <option value="virtual">Virtual</option>
          </select>
        </Campo>
      </div>

      <Campo label="Motivo" error={errors.motivo?.message}>
        <input className={inputCls} {...register('motivo')} />
      </Campo>

      <Campo label="Notas" error={errors.notas?.message}>
        <textarea rows={3} className={inputCls} {...register('notas')} />
      </Campo>

      <Campo label="Plan de seguimiento" error={errors.planSeguimiento?.message}>
        <textarea rows={3} className={inputCls} {...register('planSeguimiento')} />
      </Campo>

      <Campo label="Próxima cita (opcional)">
        <input
          type="datetime-local"
          className={inputCls}
          value={proximaCita}
          onChange={(e) => setProximaCita(e.target.value)}
        />
      </Campo>

      <div className="flex justify-end gap-2">
        {onCancel && (
          <button type="button" className={btnSecundario} onClick={onCancel}>
            Cancelar
          </button>
        )}
        <button type="submit" className={btnPrimario} disabled={isSubmitting}>
          Guardar sesión
        </button>
      </div>
    </form>
  );
}
