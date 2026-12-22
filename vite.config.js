import { defineConfig } from 'vite';

// base path matches the GitHub Pages project URL: <user>.github.io/mini-fps-3/
export default defineConfig({
  base: process.env.GITHUB_ACTIONS ? '/mini-fps-3/' : '/',
  build: { sourcemap: false, chunkSizeWarningLimit: 2500 },
  server: { port: 5300 },
});
