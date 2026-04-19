/**
 * HMS Mobile — Root Application Component.
 */
import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { LogBox } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { AuthProvider } from './src/context/AuthContext';
import AppNavigator from './src/navigation/AppNavigator';
import { registerForPushNotifications } from './src/services/notifications';

// Suppress known Expo Go library warnings (not bugs in our code)
LogBox.ignoreLogs([
  'expo-notifications',
  'expo-av',
  'SafeAreaView has been deprecated',
  'Push notification',
]);
const navTheme = {
  dark: true,
  colors: {
    primary: '#6c5ce7',
    background: '#0a0e27',
    card: '#131740',
    text: '#ffffff',
    border: '#2d3561',
    notification: '#d63031',
  },
};

export default function App() {
  useEffect(() => {
    registerForPushNotifications();
  }, []);

  return (
    <AuthProvider>
      <NavigationContainer theme={navTheme}>
        <StatusBar style="light" />
        <AppNavigator />
      </NavigationContainer>
    </AuthProvider>
  );
}
