import { Redirect } from 'expo-router';

import { useAuthStore } from '../lib/auth';
import HistorialScreen from '../screens/HistorialScreen';

export default function HistorialRoute() {
  const token = useAuthStore((s) => s.accessToken);
  if (!token) {
    return <Redirect href="/" />;
  }
  return <HistorialScreen />;
}
