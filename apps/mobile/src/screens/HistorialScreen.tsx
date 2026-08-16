import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import ConexionBar from '../components/ConexionBar';
import { apiSincronizarBatch } from '../lib/api';
import * as db from '../lib/db';
import { useEstadoStore } from '../lib/estado';
import { ejecutarSincronizacion } from '../lib/sync';
import { colores } from '../theme';

const ETIQUETA_ESTADO: Record<string, string> = {
  pendiente: 'Pendiente',
  sincronizado: 'Sincronizado',
  error: 'Error',
};

function colorEstado(estado: string) {
  if (estado === 'sincronizado') return colores.primario;
  if (estado === 'error') return colores.peligro;
  return colores.aviso;
}

export default function HistorialScreen() {
  const [asistencias, setAsistencias] = useState<db.AsistenciaLocal[]>([]);
  const [nombresEvento, setNombresEvento] = useState<Record<string, string>>({});
  const [sincronizando, setSincronizando] = useState(false);
  const [resumen, setResumen] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const recargar = useCallback(async () => {
    const [lista, eventos, pend] = await Promise.all([
      db.listarAsistencias(),
      db.listarEventos(),
      db.contarPendientes(),
    ]);
    setAsistencias(lista);
    setNombresEvento(Object.fromEntries(eventos.map((e) => [e.id, e.nombre])));
    useEstadoStore.getState().setPendientes(pend);
  }, []);

  useFocusEffect(
    useCallback(() => {
      recargar();
    }, [recargar]),
  );

  const sincronizar = async () => {
    setSincronizando(true);
    setError(null);
    setResumen(null);
    try {
      const r = await ejecutarSincronizacion(
        {
          obtenerPendientes: db.obtenerPendientes,
          marcarSincronizado: db.marcarSincronizado,
          marcarError: db.marcarError,
        },
        { sincronizarBatch: apiSincronizarBatch },
      );
      setResumen(`Sincronizados: ${r.sincronizados} · Errores: ${r.errores}`);
      await recargar();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error de sincronización');
    } finally {
      setSincronizando(false);
    }
  };

  return (
    <View style={styles.contenedor}>
      <Text style={styles.titulo}>Historial de asistencias</Text>
      <ConexionBar />

      <TouchableOpacity style={styles.boton} onPress={sincronizar} disabled={sincronizando}>
        {sincronizando ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.botonTexto}>Sincronizar ahora</Text>
        )}
      </TouchableOpacity>

      {resumen && <Text style={styles.resumen}>{resumen}</Text>}
      {error && <Text style={styles.error}>{error}</Text>}

      <FlatList
        data={asistencias}
        keyExtractor={(a) => String(a.id)}
        contentContainerStyle={{ paddingBottom: 24 }}
        ListEmptyComponent={
          <Text style={styles.vacio}>Aún no hay asistencias registradas en este dispositivo.</Text>
        }
        renderItem={({ item }) => (
          <View style={styles.tarjeta}>
            <View style={styles.fila}>
              <Text style={styles.evento}>{nombresEvento[item.eventoId] ?? 'Evento'}</Text>
              <Text style={[styles.estado, { color: colorEstado(item.estado) }]}>
                {ETIQUETA_ESTADO[item.estado] ?? item.estado}
              </Text>
            </View>
            <Text style={styles.detalle}>QR: {item.qrUuid.slice(0, 8)}…</Text>
            <Text style={styles.detalle}>
              {new Date(item.fechaHoraLocal).toLocaleString('es-MX', {
                dateStyle: 'short',
                timeStyle: 'short',
              })}
            </Text>
            {item.motivo && <Text style={styles.motivo}>Motivo: {item.motivo}</Text>}
          </View>
        )}
      />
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
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 12,
  },
  boton: {
    backgroundColor: colores.primario,
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    marginBottom: 12,
  },
  botonTexto: {
    color: '#fff',
    fontWeight: '700',
  },
  resumen: {
    color: colores.primario,
    marginBottom: 8,
  },
  error: {
    color: colores.peligro,
    marginBottom: 8,
  },
  vacio: {
    color: colores.textoSuave,
    textAlign: 'center',
    marginTop: 40,
  },
  tarjeta: {
    backgroundColor: colores.superficie,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colores.borde,
    padding: 14,
    marginBottom: 10,
  },
  fila: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  evento: {
    color: colores.texto,
    fontWeight: '600',
    fontSize: 15,
    flex: 1,
  },
  estado: {
    fontWeight: '700',
    fontSize: 13,
    textTransform: 'uppercase',
  },
  detalle: {
    color: colores.textoSuave,
    fontSize: 13,
    marginTop: 2,
  },
  motivo: {
    color: colores.peligro,
    fontSize: 12,
    marginTop: 4,
  },
});
