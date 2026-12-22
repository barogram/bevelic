import { brand } from '../lib/site';
import type { APIRoute } from 'astro';
import { posts, postUrl, archiveDate, feedDate } from '../lib/posts';
export const GET: APIRoute = async ({site}) => {
  const lines = (await posts()).map(p =>
    `- [${p.data.title}](${new URL(postUrl(p),site)}): ${archiveDate(p)}${p.data.archivePeriod || p.data.retrospective ? " 回顾 · " + feedDate(p).slice(0, 10) + " 整理" : ""}${p.data.description ? ' · ' + p.data.description.replace(/\s+/g,' ') : ''}`);
  return new Response(['# 北纬海狸 · Bevelic', '',
    '> ' + brand.description, '',
    '## 站点', '', `- [关于](${new URL('/about/',site)})`, `- [专题](${new URL('/topic/',site)})`, '',
    '## 文章', '', ...lines, ''].join('\n'), {headers:{'Content-Type':'text/plain; charset=utf-8'}});
};
