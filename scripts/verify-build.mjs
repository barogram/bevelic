import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { parse } from 'parse5';

const root = resolve('public');
const site = 'https://bevelic.dev';
const read = (path) => readFileSync(join(root,path),'utf8');
const {redirects, listing} = JSON.parse(readFileSync('src/data/legacy.json','utf8'));
const files = readdirSync(root,{recursive:true}).filter(path => path.endsWith('.html'));
const routes = new Map();
const foundIssues = new Set();
const matcher = new Map(read('_redirects').trim().split('\n').map(line => {
  const [from,to,status] = line.split(/\s+/);
  assert.equal(status,'301');
  return [from,to];
}));
function visit(node, callback) {
  callback(node);
  for (const child of node.childNodes || []) visit(child,callback);
}
const attr = (node,name)=>node.attrs?.find(a=>a.name===name)?.value;
for (const file of files) {
  const url = '/' + file.replace(/index\.html$/, '');
  const nodes = parse(read(file));
  const anchors = new Set();
  visit(nodes, node => { const id = attr(node,'id'); if (id) anchors.add(id); });
  routes.set(url,{nodes,anchors});
}
function exists(path) {
  return routes.has(path) || existsSync(join(root,path)) || existsSync(join(root,path,'index.html'));
}
function checkReference(from, raw) {
  if (!raw || /^(?:data|javascript|mailto|tel):/i.test(raw)) return;
  let url;
  try { url=new URL(raw,new URL(from,site)); } catch {foundIssues.add(`${from}: invalid URL ${raw}`);return;}
  if (url.origin!==site) return;
  const path=decodeURI(url.pathname);
  const dest=matcher.get(path)||path;
  if (!exists(dest)) { foundIssues.add(`${from}: local target missing: ${raw}`); return; }
  if (url.hash && routes.has(dest)) {
    let hash;
    try { hash=decodeURIComponent(url.hash.slice(1)); } catch {hash=url.hash.slice(1);}
    if (!routes.get(dest).anchors.has(hash)) foundIssues.add(`${from}: local anchor missing: ${raw}`);
  }
}
const articles = Object.keys(redirects).filter(path => /^\/20\d\d\//.test(path));
const newLinks = new Set(articles.map(path => redirects[path]));
const content = JSON.parse(read('search.json'));
assert.equal(articles.length,46);
assert.equal(newLinks.size,articles.length);
const indexedLinks = new Set(content.map(item=>item.url));
assert.equal(indexedLinks.size,content.length);
for (const {url, date} of content) {
  const [year, month] = date.split('-');
  for (const period of [year, ...(month ? [year + '/' + month] : [])]) {
    const archive = 'archives/' + period + '/index.html';
    assert.ok(read(archive).includes(`href="${url}"`), `${url} missing from ${archive}`);
  }
}
for (const url of newLinks) assert.ok(indexedLinks.has(url),url);
assert.equal((read('rss.xml').match(/<item>/g)||[]).length,indexedLinks.size);
const sitemap = readdirSync(root).filter(name=>/^sitemap-\d+\.xml$/.test(name)).map(read).join('');
for (const [old,url] of Object.entries(redirects)) {
  assert.equal(matcher.get(old),url);
  if (old.endsWith('/')) assert.equal(matcher.get(old.slice(0,-1)),url);
  assert.ok(exists(url),url);
}
for (const path of listing) assert.ok(exists(`/${path}/`),path);
for (const url of indexedLinks) {
  assert.ok(sitemap.includes(site+url),url);
  assert.ok(read('llms.txt').includes(site+url),url);
  assert.ok(read(url.slice(1)+'index.html').includes(`rel="canonical" href="${site+url}"`),url);
}
for (const [path,{nodes}] of routes) {
  visit(nodes,node=>{
    if (node.tagName==='a' || node.tagName==='link') checkReference(path,attr(node,'href'));
    if (node.tagName==='script' || node.tagName==='img') checkReference(path,attr(node,'src'));
    assert.notEqual(attr(node,'id'),'twikoo',`unexpected comments at ${path}`);
  });
}
assert.ok(read('about/index.html').includes('class="project-note"'), 'MDX component missing');
for (const asset of ['brand/logo.svg','brand/favicon-32.png','brand/apple-touch-icon.png','brand/app-icon.png','assets/icon.svg','404.html','robots.txt','sitemap-index.xml']) assert.ok(exists('/'+asset),asset);
if (foundIssues.size) {
  console.error([...foundIssues].join('\n')); process.exitCode=1;
} else {
  console.log(`Verified ${indexedLinks.size} articles, ${listing.length} old listing pages, ${matcher.size} redirect rules and internal links.`);
}
