import { router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import { esUrlValida, normalizarUrl } from '../lib/api-config-core';
import { codigoConfiguracion, useApiConfigStore } from '../lib/api-config';
import { probarConexionServidor } from '../lib/api';
import { useAuthStore } from '../lib/auth';
import { contarPendientes } from '../lib/db';
import { colores } from '../theme';

/**
 * Pantalla de configuración del servidor.
 * - Requiere el código de desbloqueo compilado (EXPO_PUBLIC_CONFIG_UNLOCK_CODE).
 * - Permite probar la conexión contra {url}/health antes de guardar.
 * - Al cambiar la URL invalida la sesión (el token corresponde al servidor anterior)
 *   y, si hay asistencias pendientes por sincronizar, muestra una advertencia.
 */
export default function ConfigurarServidorScreen() {
  const urlActual = useApiConfigStore((s) => s.url);
  const [desbloqueado, setDesbloqueado] = useState(false);
  const [codigo, setCodigo] = useState('');
  const [url, setUrl] = useState(urlActual ?? '');
  const [errorCodigo, setErrorCodigo] = useState<string | null>(null);
  const [probando, setProbando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [resultadoPrueba, setResultadoPrueba] = useState<{ ok: boolean; mensaje: string } | null>(
    null,
  );

  const codigoCompilado = codigoConfiguracion();

  const desbloquear = () => {
    if (!codigoCompilado) {
      setErrorCodigo('Este build no incluye un código de configuración.');
      return;
    }
    if (codigo.trim() === codigoCompilado) {
      setDesbloqueado(true);
      setErrorCodigo(null);
    } else {
      setErrorCodigo('Código incorrecto.');
    }
  };

  const probar = async () => {
    if (!esUrlValida(url)) {
      setResultadoPrueba({ ok: false, mensaje: 'Ingresa una URL http:// o https:// válida.' });
      return;
    }
    setProbando(true);
    setResultadoPrueba(null);
    try {
      setResultadoPrueba(await probarConexionServidor(normalizarUrl(url)));
    } finally {
      setProbando(false);
    }
  };

  const confirmarCambio = () => {
    const nueva = normalizarUrl(url);
    const esCambio = nueva !== urlActual;
    const aplicar = async () => {
      setGuardando(true);
      try {
        await useApiConfigStore.getState().guardarUrl(nueva);
        // La sesión guardada pertenece al servidor anterior: forzar nuevo login.
        if (esCambio) {
          await useAuthStore.getState().cerrarSesion();
        }
        router.replace('/');
      } finally {
        setGuardando(false);
      }
    };
    if (esCambio) {
      contarPendientes().then((pend) => {
        if (pend > 0) {
          Alert.alert(
            'Cambio de servidor',
            `Tienes ${pend} asistencia${pend === 1 ? '' : 's'} sin sincronizar con el servidor actual, ¿deseas continuar?`,
            [
              { text: 'Cancelar', style: 'cancel' },
              { text: 'Continuar', style: 'destructive', onPress: aplicar },
            ],
          );
          return;
        }
        aplicar();
      });
      return;
    }
    aplicar();
  };

  if (!desbloqueado) {
    return (
      <KeyboardAvoidingView
        style={styles.contenedor}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.tarjeta}>
          <Text style={styles.titulo}>Configuración del servidor</Text>
          <Text style={styles.subtitulo}>
            Introduce el código de configuración para poder ver o modificar la URL del servidor.
          </Text>
          <TextInput
            style={styles.input}
            placeholder="Código de configuración"
            placeholderTextColor={colores.textoSuave}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            value={codigo}
            onChangeText={setCodigo}
          />
          {errorCodigo && <Text style={styles.error}>{errorCodigo}</Text>}
          <TouchableOpacity style={styles.boton} onPress={desbloquear}>
            <Text style={styles.botonTexto}>Desbloquear</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.contenedor}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.tarjeta}>
        <Text style={styles.titulo}>Configuración del servidor</Text>
        <Text style={styles.subtitulo}>
          URL base del API. Los cambios de servidor invalidan la sesión actual.
        </Text>

        <TextInput
          style={styles.input}
          placeholder="https://api.midominio.com"
          placeholderTextColor={colores.textoSuave}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          value={url}
          onChangeText={setUrl}
        />

        {resultadoPrueba && (
          <Text style={[styles.resultado, resultadoPrueba.ok ? styles.resultadoOk : styles.error]}>
            {resultadoPrueba.mensaje}
          </Text>
        )}

        <TouchableOpacity
          style={[styles.boton, styles.botonSecundario]}
          onPress={probar}
          disabled={probando || guardando}
        >
          {probando ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Text style={styles.botonTexto}>Probar conexión</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.boton, guardando && styles.botonDesactivado]}
          onPress={confirmarCambio}
          disabled={probando || guardando}
        >
          {guardando ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Text style={styles.botonTexto}>Guardar</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity style={styles.botonEnlace} onPress={() => router.back()}>
          <Text style={styles.textoEnlace}>Volver</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    flex: 1,
    backgroundColor: colores.fondo,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  tarjeta: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colores.superficie,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colores.borde,
    padding: 24,
    gap: 12,
  },
  titulo: {
    color: colores.texto,
    fontSize: 20,
    fontWeight: '700',
  },
  subtitulo: {
    color: colores.textoSuave,
    fontSize: 13,
    marginBottom: 8,
  },
  input: {
    backgroundColor: colores.fondo,
    color: colores.texto,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  error: {
    color: colores.peligro,
    fontSize: 13,
  },
  resultado: {
    fontSize: 13,
  },
  resultadoOk: {
    color: colores.primario,
  },
  boton: {
    backgroundColor: colores.primario,
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  botonSecundario: {
    backgroundColor: colores.superficie2,
  },
  botonDesactivado: {
    opacity: 0.6,
  },
  botonTexto: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 15,
  },
  botonEnlace: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  textoEnlace: {
    color: colores.textoSuave,
    fontSize: 14,
  },
});
