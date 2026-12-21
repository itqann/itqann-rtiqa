import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.rtiqa.world',
  appName: 'Rtiqa World',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    // Set your deployed HTTPS server URL here for live online multiplayer inside the APK:
    // url: 'https://your-rtiqa-server.example.com',
    cleartext: false,
  },
  android: {
    backgroundColor: '#0b161c',
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      backgroundColor: '#0b161c',
      showSpinner: false,
    },
  },
};

export default config;
