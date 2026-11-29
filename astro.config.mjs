import { defineConfig, passthroughImageService } from 'astro/config';

const site = process.env.ASTRO_SITE || 'https://zhangfa.example';
const base = process.env.ASTRO_BASE || '/';

export default defineConfig({
  site,
  base,
  output: 'static',
  image: {
    service: passthroughImageService(),
  },
});
