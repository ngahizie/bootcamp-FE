/// <reference types="vitest/config" />
import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const devProxyTarget =
    process.env.VITE_DEV_PROXY_TARGET || env.VITE_DEV_PROXY_TARGET || 'http://127.0.0.1:18080'
  const isLocalProxy =
    devProxyTarget.startsWith('http://localhost') || devProxyTarget.startsWith('http://127.0.0.1')

  return {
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
        // Dev: http://127.0.0.1:18080 (same-site cookie) atau VITE_DEV_PROXY_TARGET=https://api.vii.web.id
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
      testTimeout: 15_000,
    },
  }
})
