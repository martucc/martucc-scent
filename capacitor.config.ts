import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.martucc.scent',
  appName: 'Martucc Scent',
  webDir: 'dist',
  backgroundColor: '#0b0a09',
  plugins: {
    // fetch nativo su Android: niente blocchi CORS verso il catalogo e il meteo
    CapacitorHttp: { enabled: true },
    // barre di sistema scure; gli spazi di status bar e barra gesti arrivano al CSS come --safe-area-inset-*
    SystemBars: { insetsHandling: 'css', style: 'DARK' },
  },
  android: {
    backgroundColor: '#0b0a09',
  },
}

export default config
