import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useApiConfigStore } from '../lib/api-config';
import { useAuthStore } from '../lib/auth';
import { initDb } from '../lib/db';
import { iniciarMonitoreoRed } from '../lib/netinfo';
import { colores } from '../theme';

export default function RootLayout() {
  const cargando = useAuthStore((s) => s.cargando);
  const restaurar = useAuthStore((s) => s.restaurar);
  const configCargando = useApiConfigStore((s) => s.cargando);
  const restaurarConfig = useApiConfigStore((s) => s.restaurar);

  useEffect(() => {
    (async () => {
      try {
        await initDb();
      } catch (e) {
        console.error('[db] error al inicializar SQLite', e);
      }
      await Promise.all([restaurar(), restaurarConfig()]);
    })();
    const unsubscribe = iniciarMonitoreoRed();
    return () => {
      unsubscribe();
    };
  }, [restaurar, restaurarConfig]);

  if (cargando || configCargando) {
    return (
      <View style={styles.carga}>
        <Text style={styles.cargaTexto}>Cargando…</Text>
      </View>
    );
  }

  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false }} />
    </>
  );
}

const styles = StyleSheet.create({
  carga: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colores.fondo,
  },
  cargaTexto: {
    color: colores.textoSuave,
    fontSize: 16,
  },
});
