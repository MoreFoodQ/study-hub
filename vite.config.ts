import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: process.env.VITE_BASE_PATH || '/study-hub/',
  build: {
    rollupOptions: {
      input: { hub: 'index.html', kaggle: 'kaggle/index.html' },
    },
  },
});
