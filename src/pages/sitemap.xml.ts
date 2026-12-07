// sitemap.xml with the same URLs (and letter case) as the previous site.
import type { APIRoute } from 'astro';
import { getProjects, getPosts } from '../lib/content';
import { projectCategories } from '../data/site';

const SITE = 'https://www.swissreal.com';
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

export const GET: APIRoute = async () => {
  const projects = await getProjects();
  const posts = await getPosts();
  const paths = [
    '/',
    '/about',
    ...projectCategories.map((c) => c.href),
    '/contact-us',
    '/publications',
    ...projects.map((p) => `/projects/${p.data.slug}`),
    ...posts.map((p) => `/blog/${p.data.slug}`),
  ];
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths
    .map((p) => `<url><loc>${esc(SITE + p)}</loc></url>`)
    .join('\n')}\n</urlset>\n`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
