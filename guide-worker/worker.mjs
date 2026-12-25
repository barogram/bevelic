import files from './encrypted.mjs';

const origin = 'https://bevelic.dev';
const base = '/java/team/';
const cookie = '__Host-java-guide';
const ttl = 8 * 3600;
const utf8 = new TextEncoder();
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const base64 = data => btoa(String.fromCharCode(...new Uint8Array(data)));
const types = {
  html: 'text/html', css: 'text/css', js: 'text/javascript', mjs: 'text/javascript',
  svg: 'image/svg+xml', json: 'application/json',
};

function reply(body, status = 200, type = 'text/plain', headers = {}) {
  return new Response(body, { status, headers: {
    'Content-Type': type + '; charset=utf-8',
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Robots-Tag': 'noindex, nofollow, noarchive',
    'Referrer-Policy': 'same-origin',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
    ...headers,
  }});
}
function redirect(path, token) {
  const headers = { Location: origin + path };
  if (token !== undefined) {
    headers['Set-Cookie'] = `${cookie}=${token}; Max-Age=${token ? ttl : 0}; Secure; HttpOnly; SameSite=Lax; Path=/`;
  }
  return reply(null, 303, 'text/plain', headers);
}
function login(status = 200, error = '') {
  return reply(`<!doctype html><html lang="zh-CN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>公司内部 · Java 开发规范</title>
<link rel="icon" type="image/svg+xml" href="/brand/favicon.svg"><meta name="theme-color" content="#F7F9FD">
<link rel="stylesheet" href="/java/style.css"><script src="/java/theme.js"></script>
</head><body><header><div class="frame header">
<a class="brand" href="/java/"><img src="/brand/logo.svg" width="34" height="34" alt="">Java 开发规范</a>
<a class="blog-home" href="/" aria-label="返回博客首页" title="返回博客首页">
<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M3 10 12 2l9 8v11h-6v-7H9v7H3z"/></svg><span>博客首页</span></a>
</div></header><main class="frame">
<form class="gate" method="post">
<small>Java 开发规范</small><h1>公司内部</h1>
<label for="password">访问口令</label>
<input id="password" name="password" type="password" autocomplete="current-password" required maxlength="128" autofocus>
${error ? '<p role="alert">'+error+'</p>' : ''}
<button type="submit">进入公司手册</button>
<p>验证后 8 小时内有效。使用共用设备时，请在离开前退出。</p>
<a href="/java/">← 返回通用规范</a>
</form></main></body></html>`, status, 'text/html', status === 429 ? {'Retry-After':'60'} : {});
}

async function session(request, verify) {
  const value = (request.headers.get('Cookie') || '').split(';').map(v => v.trim())
    .find(v => v.startsWith(cookie + '='))?.slice(cookie.length + 1);
  if (!value || !/^\d{13}\.[0-9a-f-]{36}\.[A-Za-z0-9+/]{43}=$/.test(value)) return false;
  const [expiry, nonce, signature] = value.split('.');
  return Number(expiry) > Date.now() && verify(signature, 'session:' + expiry + '.' + nonce);
}
async function privateGuide(request, env, url) {
  let path = url.pathname;
  if (url.origin !== origin) return redirect(base);
  if (path === '/java/team') return redirect(base);
  if (request.method === 'POST') {
    if (request.headers.get('Origin') !== origin) return reply(null, 403);
    if (path === base + 'logout') return redirect('/java/', '');
  } else if (!['HEAD','GET'].includes(request.method)) return reply(null, 405);
  if (!/^\/java\/team\/[a-z0-9./-]*$/.test(path) || path.includes('//')) return reply(null, 404);
  if (path.endsWith('/index.html')) return redirect(path.slice(0, -10));
  if (!path.endsWith('/') && !path.includes('.')) return redirect(path + '/');
  const { mac, aes, verifier } = JSON.parse(env.JAVA_GUIDE_V1);
  const key = await crypto.subtle.importKey('raw', bytes(mac), { name:'HMAC', hash:'SHA-256' }, false, ['sign','verify']);
  const sign = async data => base64(await crypto.subtle.sign('HMAC', key, utf8.encode(data)));
  const verify = (sig, data) => crypto.subtle.verify('HMAC', key, bytes(sig), utf8.encode(data));
  const html = path.endsWith('/') || path.endsWith('.html');
  if (request.method === 'POST') {
    if (!html || !request.headers.get('Content-Type')?.startsWith('application/x-www-form-urlencoded')) return reply(null, 415);
    const size = Number(request.headers.get('Content-Length'));
    if (!size || size > 2048) return reply(null, 413);
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const { success } = await env.JAVA_LOGIN_LIMIT.limit({ key: ip });
    if (!success) return login(429, '尝试次数过多，请等一分钟再试。');
    const password = new URLSearchParams(await request.text()).get('password');
    if (!password || !await verify(verifier, 'login:' + password)) return login(401, '口令有误，请重新输入。');
    const token = (Date.now() + ttl * 1000) + '.' + crypto.randomUUID();
    return redirect(path, token + '.' + await sign('session:' + token));
  }
  if (!await session(request, verify)) return html ? login() : reply(null, 401);
  // 两套手册使用相同的布局样式和界面交互。公司条目、搜索数据和工具仍从加密包读取。
  if (path === base + 'style.css' || path === base + 'app.mjs' || path === base + 'theme.js') {
    const asset = await env.ASSETS.fetch(new Request(origin + '/java/' + path.slice(base.length)));
    if (asset.ok) {
      return reply(request.method === 'HEAD' ? null : asset.body, 200, types[path.split('.').pop()]);
    }
  }
  if (path.endsWith('/')) path += 'index.html';
  let encrypted = files[await sign('file:' + path)];
  let status = 200;
  if (!encrypted) {
    if (!html) return reply(null, 404);
    status = 404;
    path = base + '404.html';
    encrypted = files[await sign('file:' + path)];
  }
  const ciphertext = bytes(encrypted);
  const contentKey = await crypto.subtle.importKey('raw', bytes(aes), 'AES-GCM', false, ['decrypt']);
  const body = await crypto.subtle.decrypt({
    name: 'AES-GCM', iv: ciphertext.subarray(0, 12), additionalData: utf8.encode(path)
  }, contentKey, ciphertext.subarray(12));
  return reply(request.method === 'HEAD' ? null : body, status, types[path.split('.').pop()]);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/java/team' && !url.pathname.startsWith(base)) return env.ASSETS.fetch(request);
    try {
      return await privateGuide(request, env, url);
    } catch {
      return reply('公司手册暂时无法打开，请稍后重试。', 503);
    }
  },
};
