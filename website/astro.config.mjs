// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import node from '@astrojs/node';
import sitemap from '@astrojs/sitemap';

// https://astro.build/config
export default defineConfig({
  site: 'https://techseed.lk',
  output: 'server',
  security: {
    checkOrigin: false
  },
  adapter: node({
    mode: 'standalone'
  }),
  integrations: [
    sitemap({
      filter: (page) => !page.includes('/insights') && !page.includes('/api/') && !page.includes('/verify/') && !page.includes('/admin')
    })
  ],
  vite: {
    plugins: [tailwindcss()]
  }
});
