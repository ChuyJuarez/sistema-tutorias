import { Redirect } from 'expo-router';

import { useAuthStore } from '../lib/auth';
import EventosScreen from '../screens/EventosScreen';

export default function EventosRoute() {
  const token = useAuthStore((s) => s.accessToken);
  if (!token) {
    return <Redirect href="/" />;
  }
  return <EventosScreen />;
}
