import { defineConfig, passthroughImageService } from 'astro/config';
import { remarkObsidian } from './src/lib/remark-obsidian';

const site = process.env.ASTRO_SITE || 'https://zhangfa.example';
const base = process.env.ASTRO_BASE || '/';

export default defineConfig({
  site,
  base,
  output: 'static',
  image: {
    service: passthroughImageService(),
  },
  markdown: {
    remarkPlugins: [remarkObsidian],
  },
});
