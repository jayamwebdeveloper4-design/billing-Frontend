import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react()],
    base: env.VITE_BASENAME || '/',
    build: {
      chunkSizeWarningLimit: 600,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (id.includes('xlsx')) return 'xlsx';
              if (id.includes('country-state-city')) return 'geo-vendor';
              if (id.includes('lucide-react')) return 'icons-vendor';
              if (id.includes('react-dom') || id.includes('react-router')) return 'react-vendor';
              if (id.includes('@reduxjs') || id.includes('react-redux')) return 'redux-vendor';
              return 'vendor';
            }
          },
        },
      },
    },
  }
})
