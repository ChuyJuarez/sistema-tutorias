import { Redirect } from 'expo-router';

import { useAuthStore } from '../lib/auth';
import LoginScreen from '../screens/LoginScreen';

export default function Index() {
  const token = useAuthStore((s) => s.accessToken);
  if (token) {
    return <Redirect href="/eventos" />;
  }
  return <LoginScreen />;
}
