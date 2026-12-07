import { getCollection } from 'astro:content';

export async function publishedPosts() {
  const all = await getCollection('posts', ({ data }) => import.meta.env.DEV || !data.draft);
  return all.sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf());
}

export const url = (path: string) =>
  (import.meta.env.BASE_URL.replace(/\/$/, '') + '/' + path.replace(/^\//, ''));

export const fmtDate = (d: Date) =>
  d.toLocaleDateString('en-IE', { year: 'numeric', month: 'short', day: 'numeric' });

export const readingTime = (body = '') =>
  Math.max(1, Math.round(body.split(/\s+/).length / 220));
