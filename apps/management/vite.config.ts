import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import { API_PORT } from './src/constants';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    dedupe: ['react', 'react-dom'],
  },
  server: {
    proxy: {
      '/api': `http://localhost:${API_PORT}`,
    },
  },
});
