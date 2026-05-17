import { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../store/authStore';
import { qrService } from '../../services/qr.service';
import { Colors } from '../../constants/colors';

type State = 'loading' | 'clocked_in' | 'clocked_out' | 'error' | 'unauthenticated';

export default function ClockByQRScreen() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const accessToken = useAuthStore((s) => s.accessToken);
  const [state, setState] = useState<State>('loading');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!accessToken) {
      setState('unauthenticated');
      return;
    }
    if (!token) {
      setErrorMsg('QR code is missing a token.');
      setState('error');
      return;
    }
    qrService
      .clockByToken(token)
      .then(({ action }) => setState(action === 'clocked_in' ? 'clocked_in' : 'clocked_out'))
      .catch((err) => {
        setErrorMsg(err?.response?.data?.message ?? 'Something went wrong. Try again.');
        setState('error');
      });
  }, [token, accessToken]);

  const config = {
    loading:         { icon: null,                        color: Colors.primary,   title: 'Clocking…',       sub: '' },
    clocked_in:      { icon: 'log-in-outline',            color: Colors.success,   title: 'Clocked In!',     sub: 'Your attendance has been recorded.' },
    clocked_out:     { icon: 'checkmark-circle-outline',  color: Colors.success,   title: 'Clocked Out!',    sub: 'Your shift has been saved.' },
    error:           { icon: 'alert-circle-outline',      color: Colors.error,     title: 'Failed',          sub: errorMsg },
    unauthenticated: { icon: 'lock-closed-outline',       color: Colors.error,     title: 'Not Logged In',   sub: 'Open the app and log in first, then scan again.' },
  }[state];

  return (
    <View style={styles.container}>
      {state === 'loading' ? (
        <ActivityIndicator size="large" color={Colors.primary} />
      ) : (
        <>
          {config.icon && (
            <Ionicons name={config.icon as never} size={80} color={config.color} style={styles.icon} />
          )}
          <Text style={[styles.title, { color: config.color }]}>{config.title}</Text>
          {config.sub ? <Text style={styles.subtitle}>{config.sub}</Text> : null}

          <TouchableOpacity
            style={styles.btn}
            onPress={() =>
              state === 'unauthenticated'
                ? router.replace('/login')
                : router.replace('/(auth)/dashboard')
            }
          >
            <Text style={styles.btnText}>
              {state === 'unauthenticated' ? 'Go to Login' : 'Go to Dashboard'}
            </Text>
          </TouchableOpacity>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1, justifyContent: 'center', alignItems: 'center',
    padding: 40, backgroundColor: Colors.background,
  },
  icon: { marginBottom: 24 },
  title: { fontSize: 30, fontWeight: '800', marginBottom: 12, textAlign: 'center' },
  subtitle: { fontSize: 15, color: Colors.textMuted, textAlign: 'center', lineHeight: 22, marginBottom: 48 },
  btn: {
    backgroundColor: Colors.primary, paddingHorizontal: 36,
    paddingVertical: 14, borderRadius: 12,
  },
  btnText: { color: Colors.white, fontWeight: '600', fontSize: 16 },
});
