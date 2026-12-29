import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

// base './' pou sit la mache nan nenpòt dosye (GitHub Pages, Hostinger, sou-dosye).
// De paj: index.html (kiosk kliyan an) ak machann.html (tablo machann nan).
export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        machann: resolve(__dirname, 'machann.html'),
        v2: resolve(__dirname, 'v2.html'),
        superadmin: resolve(__dirname, 'superadmin.html'),
      },
    },
  },
});
