import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  build: { rollupOptions: { output: { manualChunks: {
    maps: ['leaflet'], realtime: ['socket.io-client'], react: ['react', 'react-dom'],
  } } } },
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/socket.io': { target: 'http://localhost:5000', ws: true },
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
});
