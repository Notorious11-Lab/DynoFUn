


import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.dynofun.app',
  appName: 'DynoFun',
  webDir: 'dist',
  // Fix: 'bundledWebRuntime' is deprecated and has been removed from CapacitorConfig in recent versions of Capacitor.
  server: {
    androidScheme: 'https'
  },
  backgroundColor: '#0c0c0d'
};

export default config;