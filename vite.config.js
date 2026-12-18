import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  resolve: { preserveSymlinks: true },
  esbuild: false,
  optimizeDeps: { noDiscovery: true, include: [] },
  build: { target: 'esnext', minify: false, cssMinify: false },
  server: { watch: { ignored: ['**/.work/**', '**/public/draco/**'] } }
})
