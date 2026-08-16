import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import ConexionBar from '../components/ConexionBar';
import { ApiError, apiFetchEventos, apiLogoutMovil } from '../lib/api';
import * as db from '../lib/db';
import { useEstadoStore } from '../lib/estado';
import { colores } from '../theme';

function fechaLocal(iso: string) {
  return new Date(iso).toLocaleDateString('es-MX', { day: '2-digit', month: 'short' });
}

export default function EventosScreen() {
  const [eventos, setEventos] = useState<db.EventoLocal[]>([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const enLinea = useEstadoStore((s) => s.enLinea);

  const cerrarSesion = async () => {
    await apiLogoutMovil();
  };

  const recargarLocales = useCallback(async () => {
    const [evs, pend] = await Promise.all([db.listarEventos(), db.contarPendientes()]);
    setEventos(evs);
    useEstadoStore.getState().setPendientes(pend);
  }, []);

  useFocusEffect(
    useCallback(() => {
      recargarLocales();
    }, [recargarLocales]),
  );

  const actualizarEventos = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const items = await apiFetchEventos();
      await db.reemplazarEventos(
        items.map((e) => ({
          id: e.id,
          nombre: e.nombre,
          tipo: e.tipo,
          fechaInicio: e.fechaInicio,
          fechaFin: e.fechaFin,
          horasOtorgadas: e.horasOtorgadas,
          activo: e.activo ? 1 : 0,
          carreraId: e.carreraId,
        })),
      );
      await recargarLocales();
    } catch (e) {
      if (e instanceof ApiError) {
        setError(e.message);
      } else {
        setError('No se pudo conectar con el servidor.');
      }
    } finally {
      setCargando(false);
    }
  }, [recargarLocales]);

  useEffect(() => {
    // Primera carga: si no hay eventos cacheados, intenta descargarlos.
    if (eventos.length === 0 && enLinea) {
      actualizarEventos();
    }
  }, [eventos.length, enLinea, actualizarEventos]);

  return (
    <View style={styles.contenedor}>
      <View style={styles.cabecera}>
        <Text style={styles.titulo}>Eventos</Text>
        <TouchableOpacity style={styles.botonCerrar} onPress={cerrarSesion}>
          <Text style={styles.botonCerrarTexto}>Cerrar sesión</Text>
        </TouchableOpacity>
      </View>
      <ConexionBar />

      <View style={styles.filaBotones}>
        <TouchableOpacity style={styles.boton} onPress={actualizarEventos} disabled={cargando}>
          {cargando ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Text style={styles.botonTexto}>Actualizar eventos</Text>
          )}
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.boton, styles.botonSecundario]}
          onPress={() => router.push('/historial')}
        >
          <Text style={styles.botonTexto}>Historial</Text>
        </TouchableOpacity>
      </View>

      {error && <Text style={styles.error}>{error}</Text>}

      <FlatList
        data={eventos}
        keyExtractor={(e) => e.id}
        contentContainerStyle={{ paddingBottom: 24 }}
        ListEmptyComponent={
          <Text style={styles.vacio}>
            No hay eventos. Conéctate y presiona "Actualizar eventos".
          </Text>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.tarjeta}
            onPress={() => router.push(`/escaneo?eventoId=${item.id}`)}
          >
            <View style={styles.tarjetaSuperior}>
              <Text style={styles.nombre}>{item.nombre}</Text>
              <Text style={styles.tipo}>{item.tipo}</Text>
            </View>
            <Text style={styles.fechas}>
              {fechaLocal(item.fechaInicio)} → {fechaLocal(item.fechaFin)} · {item.horasOtorgadas} h
            </Text>
            <Text style={styles.tap}>Toca para escanear QR</Text>
          </TouchableOpacity>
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
    fontSize: 26,
    fontWeight: '800',
    flex: 1,
  },
  cabecera: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  botonCerrar: {
    backgroundColor: colores.superficie2,
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  botonCerrarTexto: {
    color: colores.texto,
    fontWeight: '600',
    fontSize: 13,
  },
  filaBotones: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  boton: {
    flex: 1,
    backgroundColor: colores.primario,
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  botonSecundario: {
    backgroundColor: colores.superficie2,
  },
  botonTexto: {
    color: '#fff',
    fontWeight: '700',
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
  tarjetaSuperior: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  nombre: {
    color: colores.texto,
    fontSize: 16,
    fontWeight: '600',
    flex: 1,
  },
  tipo: {
    color: colores.primario,
    fontSize: 12,
    textTransform: 'uppercase',
  },
  fechas: {
    color: colores.textoSuave,
    fontSize: 13,
    marginTop: 4,
  },
  tap: {
    color: colores.textoSuave,
    fontSize: 12,
    marginTop: 6,
    fontStyle: 'italic',
  },
});
