import { Text, type TextProps, StyleSheet } from 'react-native';
import { Colors } from '../../constants/colors';

export function FormLabel({ children, style, ...props }: TextProps) {
  return (
    <Text {...props} style={[styles.label, style]}>
      {children}
    </Text>
  );
}

export function FormSubLabel({ children, style, ...props }: TextProps) {
  return (
    <Text {...props} style={[styles.sublabel, style]}>
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  label: {
    fontSize: 13,
    fontWeight: '500',
    color: Colors.text,
    marginBottom: 6,
    marginTop: 4,
  },
  sublabel: {
    fontSize: 12,
    color: Colors.textMuted,
    marginBottom: 6,
    marginTop: -4,
  },
});
