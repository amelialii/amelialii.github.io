import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { earlyDownloads } from './vite.early-downloads.js'

export default defineConfig({
  plugins: [react(), earlyDownloads()],
  base: '/',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    rollupOptions: {
      output: {
        manualChunks: undefined,
      },
    },
  },
  server: {
    fs: {
      strict: false
    }
  }
})
