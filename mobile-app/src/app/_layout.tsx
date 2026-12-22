import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import Toast from 'react-native-toast-message';
import { Platform, useColorScheme } from 'react-native';
import { useEffect } from 'react';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import * as Device from 'expo-device';
import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';
import { isRunningInExpoGo } from 'expo';

import '../global.css';
import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { useAuthStore } from '@/store/auth.store';
import { pushApi } from '@/services/api/push.api';

SplashScreen.preventAutoHideAsync();

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: false,
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: false,
    shouldShowList: false,
  }),
});

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const token = useAuthStore((state) => state.token);

  useEffect(() => {
    if (!token || !Device.isDevice) return
    if (Platform.OS === 'android' && isRunningInExpoGo()) return

    void (async () => {
      const permission = await Notifications.requestPermissionsAsync();
      if (permission.status !== 'granted') return;

      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('default', {
          name: 'Zuvyko',
          importance: AndroidImportance.DEFAULT,
        });
      }

      const projectId =
        Constants.expoConfig?.extra?.eas?.projectId ??
        Constants.easConfig?.projectId;
      const pushToken = await Notifications.getExpoPushTokenAsync(
        projectId ? { projectId } : undefined,
      );
      await pushApi.register(
        pushToken.data,
        Platform.OS === 'ios'
          ? 'ios'
          : Platform.OS === 'android'
            ? 'android'
            : 'web',
      );
      await SecureStore.setItemAsync('pushToken', pushToken.data);
    })().catch((error) => {
      console.error('Push notification setup failed', error);
    });
  }, [token]);

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AnimatedSplashOverlay />
      <Stack screenOptions={{ headerShown: false }} />
      <Toast />
    </ThemeProvider>
  );
}
