import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../constants/colors';

interface Props {
  label: string;
  value: string | number;
  icon: string;
}

export function StatCard({ label, value, icon }: Props) {
  return (
    <View style={styles.card}>
      <Ionicons name={icon as never} size={22} color={Colors.primary} style={{ marginBottom: 6 }} />
      <Text style={styles.value}>{value}</Text>
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.white,
    borderRadius: 12,
    padding: 18,
    flex: 1,
    minWidth: 130,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  value: { fontSize: 26, fontWeight: '700', color: Colors.primary, marginBottom: 4 },
  label: { fontSize: 11, color: Colors.textMuted, textAlign: 'center' },
});
