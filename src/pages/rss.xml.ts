import rss from '@astrojs/rss';
import { brand } from '../lib/site';
import type { APIRoute } from 'astro';
import { posts, postUrl, feedDate } from '../lib/posts';
export const GET: APIRoute = async ({site}) => rss({
  title: '北纬海狸 · Bevelic', description: brand.description, site: site!,
  items: (await posts()).sort((a,b) => Date.parse(feedDate(b)) - Date.parse(feedDate(a))).map(p => ({title:p.data.title, link:postUrl(p), description:p.data.description,
    pubDate:new Date(feedDate(p)), categories:p.data.tags})),
  customData: '<language>zh-CN</language>',
});
