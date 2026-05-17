import { View, Text, StyleSheet } from 'react-native';
import { Colors } from '../../constants/colors';

interface Props {
  name: string;
  size?: number;
}

export function Avatar({ name, size = 40 }: Props) {
  const initial = name.trim().charAt(0).toUpperCase() || '?';
  const radius = size / 2;
  const fontSize = Math.round(size * 0.4);

  return (
    <View style={[styles.circle, { width: size, height: size, borderRadius: radius }]}>
      <Text style={[styles.text, { fontSize }]}>{initial}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    backgroundColor: Colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  text: {
    fontWeight: '700',
    color: Colors.primary,
  },
});
