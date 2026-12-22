import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const apiProxy = {
  '/api': {
    target: 'http://127.0.0.1:3001',
    changeOrigin: true,
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Escuta em 127.0.0.1 para responder tanto em http://localhost:5173
    // quanto em http://127.0.0.1:5173 (o padrão "localhost" só abria em ::1).
    host: '127.0.0.1',
    port: 5173,
    strictPort: false,
    proxy: apiProxy,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
    strictPort: false,
    proxy: apiProxy,
  },
});
