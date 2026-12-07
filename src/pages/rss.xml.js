import rss from '@astrojs/rss';
import { publishedPosts } from '../lib';
import { SITE } from '../../site.config.mjs';

export async function GET(context) {
  const posts = await publishedPosts();
  return rss({
    title: SITE.title,
    description: SITE.tagline,
    site: new URL(import.meta.env.BASE_URL, context.site),
    items: posts.map((p) => ({
      title: p.data.title,
      description: p.data.description,
      pubDate: p.data.pubDate,
      link: `posts/${p.id}/`,
    })),
  });
}
