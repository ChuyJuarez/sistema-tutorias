import { StyleSheet, Text, View } from 'react-native';

import { useEstadoStore } from '../lib/estado';
import { colores } from '../theme';

export default function ConexionBar() {
  const enLinea = useEstadoStore((s) => s.enLinea);
  const pendientes = useEstadoStore((s) => s.pendientes);

  return (
    <View style={styles.barra}>
      <View style={styles.bloque}>
        <View
          style={[styles.dot, { backgroundColor: enLinea ? colores.primario : colores.peligro }]}
        />
        <Text style={styles.texto}>{enLinea ? 'En línea' : 'Sin conexión'}</Text>
      </View>
      <Text style={styles.texto}>
        Pendientes: <Text style={styles.numero}>{pendientes}</Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  barra: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colores.superficie,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 12,
  },
  bloque: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  texto: {
    color: colores.textoSuave,
    fontSize: 13,
  },
  numero: {
    color: colores.aviso,
    fontWeight: '700',
  },
});
