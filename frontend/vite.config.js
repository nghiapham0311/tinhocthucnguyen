import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    // Chạy `npm run dev`: gọi /api qua stack Docker local (nginx :8080 → backend).
    // changeOrigin: false giữ Host "localhost:5173" để backend nhận đúng nguồn gửi (Origin).
    proxy: { '/api': { target: 'http://localhost:8080', changeOrigin: false } },
  },
});
