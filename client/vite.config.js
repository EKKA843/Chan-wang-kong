import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: Number(process.env.CLIENT_PORT) || 5173,
    proxy: {
      '/api': process.env.API_URL || 'http://localhost:4000',
      '/uploads': process.env.API_URL || 'http://localhost:4000',
      '/socket.io': { target: process.env.API_URL || 'http://localhost:4000', ws: true },
    },
  },
});
