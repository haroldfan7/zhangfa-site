import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { siteConfig } from '../config/site';
import { getPublishedNotes } from '../lib/content-utils';
import { withBase } from '../lib/paths';

export async function GET(context: APIContext) {
  const notes = await getPublishedNotes();
  return rss({
    title: `${siteConfig.brandName} · 文章专栏`,
    description: siteConfig.siteDescription,
    site: context.site ?? 'https://zhangfa.example',
    items: notes.map((note) => ({
      title: note.data.title,
      pubDate: note.data.date,
      description: note.data.summary || note.data.title,
      link: withBase(`/notes/${note.id}`),
    })),
    customData: '<language>zh-cn</language>',
  });
}
