import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        legacy: resolve(__dirname, 'legacy-map.html')
      }
    }
  },
  server: {
    port: 8000,
    host: true,
    proxy: {
      '/api': 'http://localhost:3001',
      '/ws': { target: 'ws://localhost:3001', ws: true },
      '/socket.io': { target: 'ws://localhost:3001', ws: true }
    }
  },
  preview: {
    port: 8000,
    host: true,
    proxy: {
      '/api': 'http://localhost:3001',
      '/ws': { target: 'ws://localhost:3001', ws: true },
      '/socket.io': { target: 'ws://localhost:3001', ws: true }
    }
  }
});
