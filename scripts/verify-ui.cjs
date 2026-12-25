const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright-core');
const { default: AxeBuilder } = require('@axe-core/playwright');
const base = process.argv[2] || 'http://127.0.0.1:4323';
const output = process.env.BLOG_ARTIFACT_DIR || path.join(require('node:os').tmpdir(), 'bevelic-blog-review');
const routes = ['/', '/blog/', '/blog/file-reconciliation-design/', '/archives/', '/topic/', '/about/', '/friends/', '/404.html', '/java/', '/java/check/', '/vcc/'];
(async () => {
  await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const errors = [];
  let views = 0;
  try {
    const context = await browser.newContext({ reducedMotion: 'reduce', permissions: ['clipboard-read', 'clipboard-write'] });
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(base);
    for (const width of [1440, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 960 });
      for (const theme of ['light', 'dark']) {
        await page.evaluate(mode => localStorage.setItem('bevelic-theme', mode), theme);
        for (const route of routes) {
          const response = await page.goto(base + route, { waitUntil: 'networkidle' });
          assert.ok(response?.ok() || route === '/404.html', `${route} failed to load`);
          await page.evaluate(() => document.fonts.ready);
          assert.equal(await page.locator('html').evaluate(el => el.classList.contains('dark') || el.getAttribute('data-theme') === 'dark'), theme === 'dark', `${route} theme ${theme}`);
          const dimensions = await page.evaluate(() => ({ width: document.documentElement.clientWidth, full: document.documentElement.scrollWidth }));
          assert.ok(dimensions.full <= dimensions.width + 1, `${route} overflows at ${width}/${theme}: ${dimensions.full}`);
          assert.equal(await page.locator('h1').count(), 1, `${route}: one H1`);
          if ([1440, 390].includes(width) && ['/', '/blog/file-reconciliation-design/', '/about/', '/java/', '/vcc/'].includes(route)) {
            const name = route === '/' ? 'home' : route.split('/').filter(Boolean).join('-');
            await page.screenshot({ path: path.join(output, `${name}-${width}-${theme}.png`), fullPage: true });
          }
          if (width === 1440 && ['/', '/blog/', '/blog/file-reconciliation-design/', '/about/'].includes(route)) {
            const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
            assert.deepEqual(result.violations.map(v => ({ id: v.id, impact: v.impact, nodes: v.nodes.map(n => n.target) })), [], `${route} accessibility ${theme}`);
          }
          views++;
        }
      }
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(base + '/blog/');
    await page.locator('#query').fill('对账');
    await page.getByRole('button', { name: '搜索', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('#search-status')?.textContent?.startsWith('找到'));
    assert.ok(await page.locator('#search-results li').count() > 0);
    await page.locator('#query').fill('does-not-exist-938124');
    await page.getByRole('button', { name: '搜索', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('#search-status')?.textContent?.startsWith('没找到'));
    await page.locator('#query').fill('');
    await page.locator('#all-posts').waitFor({ state: 'visible' });
    await page.locator('.nav-more summary').click();
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.nav-more').getAttribute('open'), null);
    await page.getByRole('button', { name: '切换到浅色主题' }).click();
    assert.equal(await page.evaluate(() => localStorage.getItem('bevelic-theme')), 'light');
    await page.goto(base + '/java/');
    assert.equal(await page.locator('html').evaluate(el => el.classList.contains('dark')), false);
    await page.locator('#q').fill('HTTP');
    await page.locator('#results').waitFor({ state: 'visible' });
    assert.ok((await page.locator('#results').textContent()).includes('HTTP'));
    await page.locator('#q').fill('');
    await page.locator('#theme').click();
    assert.equal(await page.evaluate(() => localStorage.getItem('bevelic-theme')), 'dark');
    await page.goto(base + '/java/check/');
    const check = page.locator('input[type=checkbox]').first();
    await check.check();
    await page.reload();
    assert.equal(await check.isChecked(), true);
    await check.uncheck();
    await page.goto(base + '/vcc/');
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
    assert.deepEqual(errors, [], 'Browser runtime errors');
    await fs.writeFile(path.join(output, 'result.json'), JSON.stringify({ base, views, runtimeErrors: errors, tested: ['responsive layouts', 'light and dark themes', 'WCAG AA on primary pages', 'search hits and misses', 'keyboard menu dismissal', 'shared theme preferences'], output }, null, 2));
    console.log(`Passed ${views} route/viewport/theme views, accessibility checks, search and theme interactions. Screenshots at ${output}`);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
