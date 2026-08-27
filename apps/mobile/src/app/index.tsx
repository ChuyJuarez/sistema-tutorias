import { Redirect } from 'expo-router';

import { useApiConfigStore } from '../lib/api-config';
import { useAuthStore } from '../lib/auth';
import LoginScreen from '../screens/LoginScreen';

export default function Index() {
  const configurado = useApiConfigStore((s) => s.configurado);
  const token = useAuthStore((s) => s.accessToken);

  // Sin servidor configurado: la app queda "sin configurar" y fuerza la pantalla
  // de configuración antes de cualquier otra acción.
  if (!configurado) {
    return <Redirect href="/configurar" />;
  }

  if (token) {
    return <Redirect href="/eventos" />;
  }
  return <LoginScreen />;
}
