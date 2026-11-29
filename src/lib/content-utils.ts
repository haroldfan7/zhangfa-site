import { getCollection, type CollectionEntry } from 'astro:content';

export type ToolEntry = CollectionEntry<'tools'>;
export type NoteEntry = CollectionEntry<'notes'>;

export async function getPublishedTools(): Promise<ToolEntry[]> {
  const entries = await getCollection('tools', ({ data }) => !data.draft);
  return entries.sort((a, b) => {
    if (a.data.order !== b.data.order) {
      return a.data.order - b.data.order;
    }
    return b.data.updatedAt.getTime() - a.data.updatedAt.getTime();
  });
}

export async function getFeaturedTools(limit = 6): Promise<ToolEntry[]> {
  const published = await getPublishedTools();
  const featured = published.filter((item) => item.data.featured);
  return (featured.length > 0 ? featured : published).slice(0, limit);
}

export async function getPublishedNotes(): Promise<NoteEntry[]> {
  const entries = await getCollection('notes', ({ data }) => !data.draft);
  return entries.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

export function getReadingTimeMinutes(body?: string): number {
  if (!body) return 1;
  const plain = body
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/!\[\[[^\]]+\]\]/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[#>*_~|-]/g, ' ');

  const cjkCount = (plain.match(/[\u4e00-\u9fff\u3400-\u4dbf]/g) || []).length;
  const latinWords = plain
    .replace(/[\u4e00-\u9fff\u3400-\u4dbf]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  const minutes = cjkCount / 320 + latinWords / 200;
  return Math.max(1, Math.ceil(minutes));
}

export function formatDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}.${m}.${d}`;
}

export function formatYearMonth(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}.${m}`;
}

export function formatToolNumber(order: number): string {
  return String(order).padStart(2, '0');
}
