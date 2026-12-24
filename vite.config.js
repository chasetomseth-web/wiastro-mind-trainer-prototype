import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { copyFileSync } from 'node:fs';

// GitHub Pages serves files under /<repo>/. The deploy workflow sets BASE_PATH.
const base = process.env.BASE_PATH || '/';

// GitHub Pages has no rewrite rule, so unknown paths get 404.html.
// A copy of index.html lets the app router handle deep links.
function pagesSpaFallback() {
  return {
    name: 'pages-spa-fallback',
    apply: 'build',
    closeBundle() {
      if (base !== '/') copyFileSync('dist/index.html', 'dist/404.html');
    },
  };
}

export default defineConfig({
  base,
  plugins: [react(), pagesSpaFallback()],
  // In development the app calls /api on its own origin; Vite forwards it to the local Worker.
  server: { host: '0.0.0.0', port: 3000, allowedHosts: true, proxy: { '/api': { target: process.env.API_PROXY || 'http://127.0.0.1:8787', changeOrigin: false } } },
  preview: { host: '0.0.0.0', port: 3000, allowedHosts: true },
});
