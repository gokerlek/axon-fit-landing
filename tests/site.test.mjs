import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildSite } from '../scripts/build.mjs';
import { APP_STORE_URL, renderPage } from '../src/page.mjs';

const html = renderPage({ origin: 'https://ornek.test' });
const text = html.replace(/<(script|style|svg)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ');

test('derlenen sayfa andığı bütün dosyaları içerir', async () => {
  const output = await mkdtemp(join(tmpdir(), 'openpt-site-'));
  try {
    await buildSite(output);
    const built = await readFile(join(output, 'index.html'), 'utf8');
    const files = new Set([...built.matchAll(/(?:src|href|poster|data-src)="(\/[^"#]+)"/g)].map(match => match[1]));
    assert.ok(files.size > 10);
    for (const file of files) await stat(join(output, file));
    assert.match(await readFile(join(output, 'robots.txt'), 'utf8'), /Sitemap:/);
    assert.match(await readFile(join(output, 'sitemap.xml'), 'utf8'), /<loc>[^<]+\/<\/loc>/);
  } finally { await rm(output, { recursive: true, force: true }); }
});

test('sayfa içi bağlantılar var olan bölümlere gider', () => {
  for (const [, id] of html.matchAll(/href="#([^"]+)"/g)) assert.match(html, new RegExp(`id="${id}"`), id);
  assert.match(html, /id="kurulum"/);
});

test('ana mesaj ve bölümler yerinde', () => {
  for (const phrase of ['Açık kaynak', 'Sinir sistemi', 'Derin kaslar', 'Ölçüm', 'Bugün bunu kaldırdım', 'Koç girişi', 'Convex', 'kare kod'])
    assert.ok(text.toLocaleLowerCase('tr').includes(phrase.toLocaleLowerCase('tr')), phrase);
  assert.ok(text.includes('doğrudan ölçmez'), 'sinir sistemi için dürüst sınır');
});

test('eski kurulumdan ve demodan iz kalmaz', () => {
  assert.doesNotMatch(text, /Axon|Vercel|OAuth|token|demo|\/install|Hobby|ücretsiz/i);
  assert.doesNotMatch(html, /<input[^>]+type="(?:password|text|email)"/);
});

test('App Store adresi yokken sahte indirme bağlantısı çıkmaz', () => {
  if (APP_STORE_URL) assert.ok(html.includes(APP_STORE_URL));
  else { assert.ok(text.includes('App Store’da yakında')); assert.doesNotMatch(html, /href="https:\/\/apps\.apple/); }
  assert.ok(renderPage({ origin: 'https://ornek.test', appStore: 'https://apps.apple.com/x' }).includes('href="https://apps.apple.com/x"'));
});

test('resimlerin açıklaması ve ölçüsü, dış bağlantıların noreferrer’ı var', () => {
  for (const [tag] of html.matchAll(/<img\b[^>]*>/g)) { assert.match(tag, /\balt="/); assert.match(tag, /\bwidth="\d+" height="\d+"/); }
  for (const [tag] of html.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)) assert.match(tag, /rel="noopener noreferrer"/);
});
