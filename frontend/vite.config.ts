import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        // El chunk de entrada se publica como app-*: los chunks lazy lo importan
        // por nombre. Un nombre index-<hash> ya cacheado como 404 en el CDN deja
        // todas las rutas lazy sin cargar («Hay una versión nueva») tras un deploy.
        entryFileNames: 'assets/app-[hash].js',
        // ECharts solo lo cargan las páginas analíticas; separarlo permite cachearlo
        // sin inflar el resto de chunks y deja visible su coste real.
        manualChunks(id) {
          if (id.includes('node_modules/echarts') || id.includes('node_modules/zrender')) {
            return 'echarts';
          }
          return undefined;
        },
      },
    },
  },
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    // jsdom no resuelve rutas relativas: URL absoluta sin servicio local para no tocar backend real.
    env: { VITE_API_URL: 'http://127.0.0.1:9' },
  },
});
