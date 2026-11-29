import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

export const TOOL_CATEGORIES = [
  '境内资本市场',
  '境外资本市场',
  '投资并购',
  '常法与公司治理',
  '通用工具',
] as const;

export const NOTE_CATEGORIES = [
  '实务笔记',
  'SOP 与工具志',
  '随笔感悟',
] as const;

const tools = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './content/tools' }),
  schema: z.object({
    title: z.string(),
    order: z.number(),
    summary: z.string(),
    category: z.enum(TOOL_CATEGORIES),
    formatLabel: z.string(),
    ruleBaseline: z.string(),
    updatedAt: z.coerce.date(),
    featured: z.boolean().default(false),
    webUrl: z.string().optional(),
    downloadUrl: z.string().optional(),
    repoUrl: z.string().optional(),
    draft: z.boolean().default(false),
  }),
});

const notes = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './content/notes' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    updatedAt: z.coerce.date().optional(),
    category: z.enum(NOTE_CATEGORIES),
    summary: z.string().optional(),
    tags: z.array(z.string()).default([]),
    toc: z.boolean().default(true),
    draft: z.boolean().default(false),
  }),
});

export const collections = { tools, notes };
