import { View, Text, StyleSheet } from 'react-native';
import { Colors } from '../../constants/colors';

export function ErrorBox({ message }: { message: string }) {
  if (!message) return null;
  return (
    <View style={styles.box}>
      <Text style={styles.text}>{message}</Text>
    </View>
  );
}

export function SuccessBox({ message }: { message: string }) {
  if (!message) return null;
  return (
    <View style={styles.successBox}>
      <Text style={styles.successText}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: Colors.errorBg,
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  text: { color: Colors.error, fontSize: 13 },
  successBox: {
    backgroundColor: '#f0fdf4',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#86efac',
  },
  successText: { color: Colors.success, fontSize: 13, fontWeight: '500' },
});
