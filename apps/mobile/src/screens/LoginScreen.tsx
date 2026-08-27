import { router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import { PERMISOS } from '@sistema-tutorias/shared';

import { ApiError, apiLogin } from '../lib/api';
import { colores } from '../theme';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ingresar = async () => {
    if (!email.trim() || !password) {
      setError('Ingresa tu correo y contraseña.');
      return;
    }
    setCargando(true);
    setError(null);
    try {
      const resultado = await apiLogin(email.trim(), password, {
        permisoRequerido: PERMISOS.eventos.tomarAsistencia,
      });
      if (!resultado.ok) {
        setError(resultado.motivo ?? 'No se pudo iniciar sesión.');
        return;
      }
      // index.tsx detecta la sesión y redirige a /eventos.
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo conectar con el servidor.');
    } finally {
      setCargando(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.contenedor}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.tarjeta}>
        <Text style={styles.titulo}>Toma de asistencia</Text>
        <Text style={styles.subtitulo}>Sistema de Tutorías Facultad de Ciencias</Text>

        <TextInput
          style={styles.input}
          placeholder="Correo electrónico"
          placeholderTextColor={colores.textoSuave}
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />
        <TextInput
          style={styles.input}
          placeholder="Contraseña"
          placeholderTextColor={colores.textoSuave}
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />

        {error && <Text style={styles.error}>{error}</Text>}

        <TouchableOpacity
          style={[styles.boton, cargando && styles.botonDesactivado]}
          onPress={ingresar}
          disabled={cargando}
        >
          {cargando ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.botonTexto}>Iniciar sesión</Text>
          )}
        </TouchableOpacity>

        <Text style={styles.nota}>Necesitas conexión solo para iniciar sesión y sincronizar.</Text>

        <TouchableOpacity style={styles.botonEnlace} onPress={() => router.push('/configurar')}>
          <Text style={styles.textoEnlace}>Configurar servidor</Text>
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
    fontSize: 22,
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
  boton: {
    backgroundColor: colores.primario,
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  botonDesactivado: {
    opacity: 0.6,
  },
  botonTexto: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 15,
  },
  nota: {
    color: colores.textoSuave,
    fontSize: 12,
    textAlign: 'center',
    marginTop: 8,
  },
  botonEnlace: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  textoEnlace: {
    color: colores.textoSuave,
    fontSize: 13,
    textDecorationLine: 'underline',
  },
});
