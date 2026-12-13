import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  // percorsi relativi: necessari per Capacitor (file caricati da disco)
  base: './',
  plugins: [react(), tailwindcss()],
})
