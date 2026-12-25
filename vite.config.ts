/// <reference types="vitest/config" />
import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const devProxyTarget = process.env.VITE_DEV_PROXY_TARGET || 'http://localhost:8080'
const isLocalProxy =
  devProxyTarget.startsWith('http://localhost') || devProxyTarget.startsWith('http://127.0.0.1')

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      // Dev: localhost:8080 (same-site cookie) atau VITE_DEV_PROXY_TARGET=https://api.vii.web.id
      '/api': {
        target: devProxyTarget,
        changeOrigin: !isLocalProxy,
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    css: true,
  },
})
