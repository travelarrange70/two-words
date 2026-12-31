import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
  build: {
    chunkSizeWarningLimit: 1000,
    rolldownOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        legacy: resolve(import.meta.dirname, 'legacy-map.html')
      },
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('three')) return 'vendor-three';
            if (id.includes('maplibre-gl')) return 'vendor-maplibre';
            return 'vendor';
          }
        }
      }
    }
  },
  server: {
    port: 8000,
    host: true,
    watch: {
      ignored: [
        '**/Library/**',
        '**/Temp/**',
        '**/Logs/**',
        '**/UserSettings/**',
        '**/Backup_*/**',
        '**/Assets/**',
        '**/Packages/**',
        '**/cesium-unity-samples-*/**'
      ]
    },
    proxy: {
      '/api': 'http://localhost:3001',
      '/ws/fleet': { target: 'ws://localhost:3001', ws: true },
      '/ws/gameplay': { target: 'ws://localhost:8010', ws: true },
      '/ws': { target: 'ws://localhost:3001', ws: true },
      '/socket.io': { target: 'ws://localhost:3001', ws: true }
    }
  },
  preview: {
    port: 8000,
    host: true,
    proxy: {
      '/api': 'http://localhost:3001',
      '/ws/fleet': { target: 'ws://localhost:3001', ws: true },
      '/ws/gameplay': { target: 'ws://localhost:8010', ws: true },
      '/ws': { target: 'ws://localhost:3001', ws: true },
      '/socket.io': { target: 'ws://localhost:3001', ws: true }
    }
  }
});
