import { getCollection, type CollectionEntry } from 'astro:content';
import categories from '../data/categories.json';

export type Project = CollectionEntry<'projects'>;
export type Post = CollectionEntry<'blog'>;

export async function getProjects() {
  return (await getCollection('projects')).sort((a, b) => a.data.order - b.data.order);
}
export async function getPosts() {
  return (await getCollection('blog')).sort((a, b) => a.data.order - b.data.order);
}
export function projectBySlug(list: Project[], slug: string) {
  return list.find((p) => p.data.slug === slug);
}

export const categoryPages = categories as unknown as Record<string, { label: string; slugs: string[] }> &
  Record<string, { h1: string; text: string[] }>;

/** "September 20, 2021" -> "Sep 20, 2021" (format used on article pages and "Other articles"). */
export function shortDate(iso: string) {
  const d = new Date(iso + 'T12:00:00Z');
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}
