import * as Crypto from 'expo-crypto';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

import * as db from '../lib/db';
import { useEstadoStore } from '../lib/estado';
import { esUuidValido, parsearQrContenido } from '../lib/qr';
import { colores } from '../theme';

const REESCANEO_MS = 2500;

export default function EscaneoScreen() {
  const { eventoId } = useLocalSearchParams<{ eventoId?: string }>();
  const [evento, setEvento] = useState<db.EventoLocal | null>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [confirmacion, setConfirmacion] = useState<string | null>(null);
  const [manual, setManual] = useState('');
  const [error, setError] = useState<string | null>(null);
  const procesando = useRef(false);
  const ultimo = useRef<{ contenido: string; ts: number } | null>(null);

  useEffect(() => {
    (async () => {
      if (!eventoId) return;
      const e = await db.obtenerEvento(eventoId);
      setEvento(e);
    })();
  }, [eventoId]);

  const registrar = useCallback(
    async (contenido: string) => {
      const uuid = parsearQrContenido(contenido);
      if (!esUuidValido(uuid)) {
        setError('Código QR no válido.');
        return;
      }
      if (
        ultimo.current &&
        ultimo.current.contenido === uuid &&
        Date.now() - ultimo.current.ts < REESCANEO_MS
      ) {
        return;
      }
      if (procesando.current || !eventoId) {
        return;
      }
      procesando.current = true;
      ultimo.current = { contenido: uuid, ts: Date.now() };
      setError(null);
      try {
        const alumno = await db.buscarAlumnoPorQr(uuid);
        const nombre = alumno
          ? `${alumno.nombre} ${alumno.apellidos}`
          : `UUID: ${uuid.slice(0, 8)}…`;
        await db.insertarAsistencia({
          eventoId,
          qrUuid: uuid,
          syncUuid: Crypto.randomUUID(),
          fechaHoraLocal: new Date().toISOString(),
        });
        const pend = await db.contarPendientes();
        useEstadoStore.getState().setPendientes(pend);
        setConfirmacion(`${nombre}\nRegistrado localmente.`);
        setManual('');
        setTimeout(() => {
          setConfirmacion(null);
          ultimo.current = null;
        }, REESCANEO_MS);
      } finally {
        procesando.current = false;
      }
    },
    [eventoId],
  );

  const onScan = useCallback(
    (datos: { data: string }) => {
      registrar(datos.data);
    },
    [registrar],
  );

  if (!evento) {
    return (
      <View style={styles.contenedor}>
        <Text style={styles.textoSuave}>Evento no encontrado en el caché local.</Text>
        <TouchableOpacity style={styles.botonSecundario} onPress={() => router.back()}>
          <Text style={styles.botonTexto}>Volver</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.contenedor}>
      <Text style={styles.titulo}>{evento.nombre}</Text>

      <View style={styles.camara}>
        {permission?.granted ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={procesando.current ? undefined : onScan}
          />
        ) : (
          <View style={styles.camaraVacia}>
            <Text style={styles.textoSuave}>
              {permission?.canAskAgain === false
                ? 'Permiso de cámara denegado. Actívalo en Ajustes o usa la entrada manual.'
                : 'Se necesita permiso de cámara para escanear.'}
            </Text>
            {permission?.canAskAgain !== false && (
              <TouchableOpacity style={styles.boton} onPress={requestPermission}>
                <Text style={styles.botonTexto}>Permitir cámara</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>

      {confirmacion && (
        <View style={styles.confirmacion}>
          <Text style={styles.confirmacionTexto}>{confirmacion}</Text>
        </View>
      )}
      {error && <Text style={styles.error}>{error}</Text>}

      <View style={styles.manual}>
        <Text style={styles.textoSuave}>Entrada manual del QR (UUID):</Text>
        <TextInput
          style={styles.input}
          placeholder="Pega o escribe el UUID"
          placeholderTextColor={colores.textoSuave}
          autoCapitalize="none"
          autoCorrect={false}
          value={manual}
          onChangeText={setManual}
        />
        <TouchableOpacity style={styles.boton} onPress={() => registrar(manual)}>
          <Text style={styles.botonTexto}>Registrar</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    flex: 1,
    backgroundColor: colores.fondo,
    paddingTop: 64,
    paddingHorizontal: 16,
  },
  titulo: {
    color: colores.texto,
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 12,
  },
  camara: {
    height: 320,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  camaraVacia: {
    alignItems: 'center',
    gap: 12,
    padding: 20,
  },
  confirmacion: {
    backgroundColor: colores.primarioOscuro,
    borderRadius: 8,
    padding: 14,
    marginTop: 12,
  },
  confirmacionTexto: {
    color: '#fff',
    textAlign: 'center',
    fontWeight: '700',
  },
  error: {
    color: colores.peligro,
    marginTop: 12,
    textAlign: 'center',
  },
  manual: {
    marginTop: 16,
    gap: 8,
  },
  input: {
    backgroundColor: colores.superficie,
    color: colores.texto,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  boton: {
    backgroundColor: colores.primario,
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  botonSecundario: {
    backgroundColor: colores.superficie2,
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    marginTop: 12,
  },
  botonTexto: {
    color: '#fff',
    fontWeight: '700',
  },
  textoSuave: {
    color: colores.textoSuave,
  },
});
