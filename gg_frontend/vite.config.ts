import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'url'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      // FIX: __dirname is not defined in ES modules. Use import.meta.url instead.
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
