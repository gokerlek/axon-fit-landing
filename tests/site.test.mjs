import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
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

const device = async (userAgent, maxTouchPoints = 0) => {
  const document = { documentElement: { dataset: {} } };
  runInNewContext(await readFile(new URL('../src/cihaz.js', import.meta.url), 'utf8'), { navigator: { userAgent, maxTouchPoints }, document });
  return document.documentElement.dataset.cihaz;
};

test('cihaz doğru tanınır; iPad kendini Mac diye tanıtsa da', async () => {
  const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/27.0 Safari/605.1.15';
  assert.equal(await device(mac), 'mac');
  assert.equal(await device(mac, 5), 'telefon');
  assert.equal(await device('Mozilla/5.0 (iPhone; CPU iPhone OS 27_3 like Mac OS X)', 5), 'telefon');
  assert.equal(await device('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 10), 'oteki');
  assert.equal(await device('Mozilla/5.0 (Linux; Android 16; Pixel 10)', 5), 'oteki');
});

test('telefon ve tablete dosya değil App Store, yalnız Mac’e DMG verilir', () => {
  const ready = renderPage({ origin: 'https://ornek.test', appStore: 'https://apps.apple.com/x', macApp: 'https://ornek.test/openPT.dmg' });
  const tags = [...ready.matchAll(/<(?:a|span)\b[^>]*data-icin="(\w+)"[^>]*>/g)];
  assert.deepEqual(new Set(tags.map(tag => tag[1])), new Set(['telefon', 'mac', 'oteki']));
  for (const [tag, target] of tags) assert.equal(/\.dmg"/.test(tag), target === 'mac', tag);
  assert.doesNotMatch(html, /\.dmg/);
  assert.ok(text.includes('Mac için yakında'));
});

test('koçun dönüş sayfası dışarıya bir şey göndermez, uygulama bu siteye bağlıdır', async () => {
  const output = await mkdtemp(join(tmpdir(), 'openpt-site-'));
  try {
    await buildSite(output);
    const page = await readFile(join(output, 'convex/index.html'), 'utf8');
    assert.doesNotMatch(page, /<script|https?:|<img|<form/);
    assert.match(page, /name="referrer" content="no-referrer"/);
    assert.match(page, /name="robots" content="noindex"/);
    assert.deepEqual(JSON.parse(await readFile(join(output, '.well-known/apple-app-site-association'), 'utf8')), { webcredentials: { apps: ['FT8N9CLAKU.com.goker.openpt'] } });
    const { headers } = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
    const of = source => Object.fromEntries(headers.find(rule => rule.source === source).headers.map(h => [h.key, h.value]));
    assert.equal(of('/.well-known/apple-app-site-association')['Content-Type'], 'application/json');
    assert.equal(of('/convex')['Referrer-Policy'], 'no-referrer');
    assert.equal(of('/convex')['Cache-Control'], 'no-store');
  } finally { await rm(output, { recursive: true, force: true }); }
});
