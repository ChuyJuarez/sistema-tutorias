import { Redirect } from 'expo-router';

import { useAuthStore } from '../lib/auth';
import EscaneoScreen from '../screens/EscaneoScreen';

export default function EscaneoRoute() {
  const token = useAuthStore((s) => s.accessToken);
  if (!token) {
    return <Redirect href="/" />;
  }
  return <EscaneoScreen />;
}
