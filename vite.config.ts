/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Strict CSP, added to the built HTML only (the dev server needs inline scripts for hot reload).
// The same policy is in public/_headers for hosts that support response headers.
const CSP =
  "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'none'";

const beta = process.env.VITE_BETA !== 'false';

// During the beta, tell search engines to stay away. (public/robots.txt and the X-Robots-Tag header do the same.)
function robotsPlugin(): Plugin {
  return {
    name: 'spikeline-robots',
    transformIndexHtml: (html) => html.replace('<!--ROBOTS-->', beta ? '<meta name="robots" content="noindex, nofollow" />' : ''),
    // After the beta (VITE_BETA=false) the built site no longer asks search engines to stay away.
    writeBundle(options) {
      if (beta || !options.dir) return;
      const robots = join(options.dir, 'robots.txt');
      if (existsSync(robots)) writeFileSync(robots, 'User-agent: *\nAllow: /\n');
      const headers = join(options.dir, '_headers');
      if (existsSync(headers)) writeFileSync(headers, readFileSync(headers, 'utf8').replace(/^\s*#[^\n]*[Pp]rivate beta[^\n]*\n\s*X-Robots-Tag:[^\n]*\n/m, ''));
    },
  };
}

function cspPlugin(): Plugin {
  return {
    name: 'spikeline-csp',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace('<!--CSP-->', `<meta http-equiv="Content-Security-Policy" content="${CSP}" />`);
    },
  };
}

export default defineConfig({
  // Relative base: works on any static host, including a GitHub Pages repo subpath.
  base: './',
  plugins: [react(), cspPlugin(), robotsPlugin()],
  // Cloudflare Pages sets CF_PAGES_COMMIT_SHA while building, so each bug report can say which version it came from.
  define: { 'import.meta.env.VITE_BUILD_ID': JSON.stringify((process.env.CF_PAGES_COMMIT_SHA ?? 'dev').slice(0, 7)) },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  build: { target: 'es2022', sourcemap: false },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'functions/**/*.test.ts'],
  },
});
