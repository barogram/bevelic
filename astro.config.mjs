import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://bevelic.dev',
  output: 'static',
  outDir: './public',
  publicDir: './static',
  trailingSlash: 'always',
  vite: { plugins: [tailwindcss()] },
  integrations: [mdx(), sitemap({
    filter: (url) => {
      const { pathname } = new URL(url);
      return pathname !== '/java/' && !/\/(?:settings|tags|categories)(?:\/|$)/.test(pathname);
    },
  })],
  markdown: { shikiConfig: { theme: 'github-dark' } },
});
