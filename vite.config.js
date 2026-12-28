import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' pou sit la mache nan nenpòt dosye sou Hostinger (public_html oswa yon sou-dosye)
export default defineConfig({
  plugins: [react()],
  base: './',
});
