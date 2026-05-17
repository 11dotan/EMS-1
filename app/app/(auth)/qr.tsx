import { useState, useCallback } from 'react';
import { View, Text, StyleSheet, Alert } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import QRCode from 'react-native-qrcode-svg';
import { qrService } from '../../services/qr.service';
import { LoadingScreen, PrimaryButton } from '../../components/ui';
import { Colors } from '../../constants/colors';

const QR_SCHEME = 'ems://clock/';

export default function QRScreen() {
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  const load = useCallback(async () => {
    try {
      const { token: t } = await qrService.getToken();
      setToken(t);
    } catch {
      // no token yet — that's fine
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const { token: t } = await qrService.generate();
      setToken(t);
    } catch {
      Alert.alert('Error', 'Failed to generate QR code');
    } finally {
      setGenerating(false);
    }
  };

  if (loading) return <LoadingScreen />;

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Attendance QR Code</Text>
      <Text style={styles.subtitle}>Employees scan this with their camera app to clock in or out.</Text>

      {token ? (
        <View style={styles.qrCard}>
          <QRCode
            value={`${QR_SCHEME}${token}`}
            size={220}
            color={Colors.text}
            backgroundColor={Colors.white}
          />
          <Text style={styles.hint}>Point phone camera at this code</Text>
        </View>
      ) : (
        <View style={styles.emptyCard}>
          <Ionicons name="qr-code-outline" size={64} color={Colors.border} />
          <Text style={styles.emptyText}>No QR code yet. Tap below to generate one.</Text>
        </View>
      )}

      <PrimaryButton
        label={token ? 'Regenerate QR' : 'Generate QR'}
        onPress={handleGenerate}
        loading={generating}
        icon="refresh-outline"
      />

      {token && (
        <Text style={styles.warning}>Regenerating will invalidate the current QR code.</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background, padding: 24, alignItems: 'center' },
  title: { fontSize: 20, fontWeight: '700', color: Colors.text, marginBottom: 6, textAlign: 'center' },
  subtitle: { fontSize: 13, color: Colors.textMuted, marginBottom: 32, textAlign: 'center', lineHeight: 18 },
  qrCard: {
    backgroundColor: Colors.white, borderRadius: 16, padding: 28, alignItems: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08,
    shadowRadius: 8, elevation: 4, marginBottom: 32,
  },
  hint: { fontSize: 12, color: Colors.textMuted, marginTop: 16 },
  emptyCard: {
    backgroundColor: Colors.white, borderRadius: 16, padding: 40, alignItems: 'center', gap: 16,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05,
    shadowRadius: 4, elevation: 2, marginBottom: 32, width: '100%',
  },
  emptyText: { fontSize: 14, color: Colors.textMuted, textAlign: 'center' },
  warning: { fontSize: 12, color: Colors.textMuted, marginTop: 16, textAlign: 'center' },
});
