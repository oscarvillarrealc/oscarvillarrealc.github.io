import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';

// /modern queda fuera a propósito: su URL canónica es la home.
export const GET: APIRoute = async ({ site }) => {
  const posts = (await getCollection('blog', ({ data }) => !data.draft)).filter((p) => !p.slug.startsWith('es/'));
  const pages = [
    ...['/', '/blog/', '/cv/'].map((path) => ({ path, date: '' })),
    ...posts.map((p) => ({ path: `/blog/${p.slug}/`, date: p.data.pubDate.toISOString().slice(0, 10) })),
  ];
  const urls = pages.map(({ path, date }) => `  <url><loc>${new URL(path, site).href}</loc>${date && `<lastmod>${date}</lastmod>`}</url>`);
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`, { headers: { 'Content-Type': 'application/xml' } });
};
