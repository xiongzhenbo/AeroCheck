import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.aerocheck.ecl',
  appName: '机务检查单',
  webDir: 'dist',
  backgroundColor: '#0D1117',
  plugins: {
    SystemBars: {
      insetsHandling: 'css',
      initialViewportFitValueHint: 'cover',
      style: 'DEFAULT',
    },
    LocalNotifications: {
      iconColor: '#10B981',
    },
    Badge: {
      persist: true,
      autoClear: false,
    },
  },
};

export default config;
