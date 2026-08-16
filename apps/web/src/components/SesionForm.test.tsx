import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import SesionForm from './SesionForm';

describe('SesionForm', () => {
  it('muestra errores de validación cuando los campos obligatorios están vacíos', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<SesionForm alumnoId="alumno-1" onSubmit={onSubmit} />);

    await user.click(screen.getByRole('button', { name: /guardar sesión/i }));

    expect(await screen.findByText('El motivo es obligatorio')).toBeInTheDocument();
    expect(screen.getByText('Las notas son obligatorias')).toBeInTheDocument();
    expect(screen.getByText('El plan de seguimiento es obligatorio')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('envía los valores cuando el formulario es válido', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<SesionForm alumnoId="alumno-1" onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText(/Motivo/i), 'Seguimiento académico');
    await user.type(screen.getByLabelText(/Notas/i), 'Notas de la sesión');
    await user.type(screen.getByLabelText(/Plan de seguimiento/i), 'Repasar temas pendientes');
    await user.click(screen.getByRole('button', { name: /guardar sesión/i }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    const values = onSubmit.mock.calls[0]![0] as {
      motivo: string;
      notas: string;
      alumnoId: string;
    };
    expect(values.motivo).toBe('Seguimiento académico');
    expect(values.notas).toBe('Notas de la sesión');
    expect(values.alumnoId).toBe('alumno-1');
  });
});
