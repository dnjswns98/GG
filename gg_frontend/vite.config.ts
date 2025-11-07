import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'url'

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [
      react({
        jsxRuntime: 'automatic',
      }),
    ],
    resolve: {
      alias: {
        // FIX: __dirname is not defined in ES modules. Use import.meta.url instead.
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      proxy: {
        '/api/v1/chat': {
          target: env.VITE_CHAT_API_BASE_URL || 'https://3.38.180.144:8443',
          changeOrigin: true,
          secure: false,
        },
      },
    },
  }
})
