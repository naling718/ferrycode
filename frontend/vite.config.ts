/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // In development, forward /api calls to the Spring Boot backend.
    // The browser then sees one origin, so requests stay simple and relative.
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        // Drop the browser's Origin header. Through this proxy the page and the API share one
        // address, so CORS has nothing to protect, but the backend would still refuse an Origin
        // it doesn't list (403 "Invalid CORS request"), e.g. when a phone opens the Network URL.
        // Development only: the deployed backend checks Origin against its real domain.
        configure: (proxy) => {
          proxy.on('proxyReq', (proxyReq) => proxyReq.removeHeader('origin'))
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
  },
})
