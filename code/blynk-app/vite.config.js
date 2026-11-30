import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' keeps the build working on any static host (GitHub Pages, Netlify, Vercel)
export default defineConfig({
  plugins: [react()],
  base: './',
  build: { chunkSizeWarningLimit: 1500 },
})
