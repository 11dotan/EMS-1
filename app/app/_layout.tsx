import { useEffect } from 'react';
import { Stack, useRouter, useSegments, useRootNavigationState } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useAuthStore } from '../store/authStore';
import { registerForPushNotifications } from '../utils/notifications';

export default function RootLayout() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const hasHydrated = useAuthStore((s) => s._hasHydrated);
  const segments = useSegments();
  const router = useRouter();
  const navigationState = useRootNavigationState();

  useEffect(() => {
    if (!navigationState?.key) return; // wait until navigator is mounted
    if (!hasHydrated) return;          // wait until persisted store is loaded

    const inAuthGroup = segments[0] === '(auth)';
    if (!accessToken && inAuthGroup) {
      router.replace('/login');
    }
  }, [accessToken, hasHydrated, segments, navigationState?.key]);

  useEffect(() => {
    if (accessToken) registerForPushNotifications();
  }, [accessToken]);

  return (
    <>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false }} />
    </>
  );
}
