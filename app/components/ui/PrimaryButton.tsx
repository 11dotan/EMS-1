import { TouchableOpacity, Text, ActivityIndicator, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../constants/colors';

interface Props {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  icon?: string;
  variant?: 'primary' | 'danger';
  style?: StyleProp<ViewStyle>;
}

export function PrimaryButton({ label, onPress, loading, disabled, icon, variant = 'primary', style }: Props) {
  const bg = variant === 'danger' ? Colors.error : Colors.primary;
  const isDisabled = disabled || loading;

  return (
    <TouchableOpacity
      style={[styles.btn, { backgroundColor: bg }, isDisabled && styles.disabled, style]}
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.8}
    >
      {loading ? (
        <ActivityIndicator color={Colors.white} />
      ) : (
        <>
          {icon && <Ionicons name={icon as never} size={18} color={Colors.white} style={styles.icon} />}
          <Text style={styles.label}>{label}</Text>
        </>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    paddingVertical: 14,
    paddingHorizontal: 20,
  },
  disabled: { opacity: 0.6 },
  icon: { marginRight: 8 },
  label: { color: Colors.white, fontWeight: '600', fontSize: 15 },
});
