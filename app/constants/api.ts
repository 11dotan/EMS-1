import { Platform } from 'react-native';

// Android emulator needs 10.0.2.2 to reach host machine localhost.
// iOS simulator and web can use localhost directly.
// For a physical device, replace with your machine's local IP (e.g. http://192.168.1.x:5000).
export const API_BASE_URL =
  Platform.OS === 'android' ? 'http://10.0.2.2:5000' : 'http://localhost:5000';
