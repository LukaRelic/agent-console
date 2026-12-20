import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => {
  const api = loadEnv(mode, '.', 'VITE_').VITE_GITHUB_API ?? 'https://api.github.com';
  // The page holds a GitHub token, so it may load nothing from elsewhere and
  // connect only to GitHub's API. Vite's dev server needs inline scripts, which
  // is why this applies to builds only.
  const policy = `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src ${api}; base-uri 'none'; form-action 'none'`;
  return {
    base: './',
    plugins: [
      react(),
      {
        name: 'content-security-policy',
        apply: 'build',
        transformIndexHtml: () => [
          { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head-prepend' },
        ],
      },
    ],
    test: { environment: 'jsdom' },
  };
});
