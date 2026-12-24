import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: '/olympics/',
  build: { chunkSizeWarningLimit: 1500, assetsInlineLimit: 2048 },
});
