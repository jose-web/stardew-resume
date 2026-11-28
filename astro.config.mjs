// @ts-check
import { defineConfig } from 'astro/config';
import svelte from '@astrojs/svelte';
import pwa from './integrations/pwa.mjs';

// Se publica en GitHub Pages bajo /stardew-resume/ (ver .github/workflows).
export default defineConfig({
  site: 'https://jose-web.github.io',
  base: '/stardew-resume',
  trailingSlash: 'always',
  integrations: [svelte(), pwa()],
});
