import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// In development the dashboard calls /api on its own origin and Vite forwards it to the backend,
// so no CORS setup is needed. Point API_PROXY_TARGET elsewhere if the backend runs on another port.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const target = env.API_PROXY_TARGET || 'http://localhost:4000';
  const proxy = { '/api': { target, changeOrigin: true } };
  return {
    plugins: [react()],
    build: {
    // The large chunks are the diagram library's, loaded only on the Docs page when a diagram is shown.
    chunkSizeWarningLimit: 800, rollupOptions: { output: { manualChunks: { charts: ['recharts'], vendor: ['react', 'react-dom', 'react-router-dom'] } } } },
    server: { port: 5173, proxy },
    preview: { port: 4173, proxy },
  };
});
