import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The API in backend/ (npm run dev there). Same address for the browser, so its guest cookie just works.
const proxy = { '/api': { target: 'http://127.0.0.1:8080' } }

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    proxy,
    // the API's own code and local database: nothing the website should reload for
    watch: { ignored: ['**/backend/**'] },
  },
  preview: { proxy },
})
