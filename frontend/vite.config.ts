import path from "path"
import { defineConfig, type UserConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
const config: UserConfig & {
  test: {
    environment: string;
    globals: boolean;
    clearMocks: boolean;
  };
} = {
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    environment: 'node',
    globals: true,
    clearMocks: true,
  },
};

export default defineConfig(config);
