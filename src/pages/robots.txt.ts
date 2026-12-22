import type { APIRoute } from 'astro';
export const GET: APIRoute = ({site}) => new Response(
  `User-agent: *\nAllow: /\nDisallow: /java/team/\nSitemap: ${new URL('/sitemap-index.xml',site)}\nSitemap: ${new URL('/java/sitemap.xml',site)}\n`,
  {headers:{'Content-Type':'text/plain; charset=utf-8'}},
);
