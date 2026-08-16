import NetInfo from '@react-native-community/netinfo';

import { useEstadoStore } from './estado';

export function iniciarMonitoreoRed(): () => void {
  const unsubscribe = NetInfo.addEventListener((state) => {
    useEstadoStore.getState().setEnLinea(!!state.isConnected && !!state.isInternetReachable);
  });
  return unsubscribe;
}
