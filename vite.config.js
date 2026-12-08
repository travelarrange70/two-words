import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    port: 8000,
    host: true,
    proxy: {
      '/api': 'http://localhost:3001',
      '/ws': { target: 'ws://localhost:3001', ws: true },
      '/socket.io': { target: 'ws://localhost:3001', ws: true }
    }
  }
});
