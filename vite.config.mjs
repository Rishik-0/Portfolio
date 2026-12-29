import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { siteBase } from './site-base.mjs';

const root = resolve('.site');
export default defineConfig({
  root,
  base: siteBase,
  publicDir: resolve('public'),
  resolve: { alias: { '/app': resolve('src') } },
  build: {
    outDir: resolve('dist'),
    emptyOutDir: true,
    rolldownOptions: {
      input: [
        'index.html', 'about.html', 'projects.html', 'contact.html',
        ...['auranr', 'melofi', 'unix-shell', 'portfolio'].map(id => `work/${id}/index.html`),
      ].map(path => resolve(root, path)),
    },
  },
});
