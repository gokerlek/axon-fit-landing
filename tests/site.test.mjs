import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { buildSite } from '../scripts/build.mjs';
import { renderAsk, renderPage, renderProgram, renderReturn } from '../src/page.mjs';
import { findProgram, parseProgram, readMoves } from '../src/program.mjs';
import { areas, buildPrompt, goals, levels } from '../src/ask.mjs';

const html = renderPage({ origin: 'https://ornek.test' });
const text = html.replace(/<(script|style|svg)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ');

test('derlenen sayfa andığı bütün dosyaları içerir', async () => {
  const output = await mkdtemp(join(tmpdir(), 'open-moves-site-'));
  try {
    await buildSite(output);
    const built = await readFile(join(output, 'index.html'), 'utf8');
    const files = new Set([...built.matchAll(/(?:src|href|poster|data-src)="(\/[^"#]+)"/g)].map(match => match[1]));
    assert.ok(files.size > 10);
    for (const file of files) await stat(join(output, file));
    // Betiklerin ve stil dosyalarının sonradan istediği dosyalar.
    const later = (await Promise.all(['site.js', 'screens.js', 'figure.js', 'site.css', 'fonts/inter.css', 'program.css'].map(name => readFile(join(output, name), 'utf8')))).join('\n');
    for (const [, file] of later.matchAll(/["'`(]\/?((?:img|data|fonts)\/[\w./-]+\.\w+)/g)) await stat(join(output, file));
    for (const page of ['ask/index.html', 'p/index.html', 'convex/index.html']) for (const [, file] of (await readFile(join(output, page), 'utf8')).matchAll(/(?:src|href)="(\/[^"#]+\.\w+)"/g)) await stat(join(output, file));
    assert.match(await readFile(join(output, 'robots.txt'), 'utf8'), /Sitemap:/);
    assert.match(await readFile(join(output, 'sitemap.xml'), 'utf8'), /<loc>[^<]+\/<\/loc>/);
  } finally { await rm(output, { recursive: true, force: true }); }
});

test('sayfa içi bağlantılar var olan bölümlere gider', () => {
  for (const [, id] of html.matchAll(/href="#([^"]+)"/g)) assert.match(html, new RegExp(`id="${id}"`), id);
  assert.match(html, /id="setup"/);
});

test('ana mesaj ve bölümler yerinde', () => {
  for (const phrase of ['Open Moves', 'Derin kaslar', 'Apple Sağlık', 'Koç girişi', 'Convex', 'Danışan önerir', 'teşhis koymaz'])
    assert.ok(text.toLocaleLowerCase('tr').includes(phrase.toLocaleLowerCase('tr')), phrase);
});

test('her yazının İngilizcesi var', () => {
  for (const [tag, words] of html.matchAll(/<(?:h1|h2|h3|p)\b[^>]*>([^<]*[a-zçğıöşü]{3}[^<]*)</g)) if (!/^(Open Moves|Deniz Aksoy|Bench press)$/.test(words.trim())) assert.match(tag, /data-en="/, words);
});

test('eski kurulumdan ve demodan iz kalmaz', () => {
  assert.doesNotMatch(text, /openPT|Axon|açık kaynak|GitHub|Vercel|OAuth|token|demo|\/install|Hobby|ücretsiz/i);
  assert.doesNotMatch(html, /<input[^>]+type="(?:password|text|email)"/);
});

test('“yakında” ve sahte indirme bağlantısı yoktur', () => {
  assert.doesNotMatch(text, /yakında|coming soon/i);
  assert.doesNotMatch(html, /href="https:\/\/apps\.apple|\.dmg/);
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

test('koçun dönüş sayfası dışarıya bir şey göndermez, uygulama bu siteye bağlıdır', async () => {
  const output = await mkdtemp(join(tmpdir(), 'open-moves-site-'));
  try {
    await buildSite(output);
    const page = await readFile(join(output, 'convex/index.html'), 'utf8');
    assert.doesNotMatch(page, /<script|https?:|<img|<form/);
    assert.match(page, /name="referrer" content="no-referrer"/);
    assert.match(page, /name="robots" content="noindex"/);
    assert.deepEqual(JSON.parse(await readFile(join(output, '.well-known/apple-app-site-association'), 'utf8')), { webcredentials: { apps: ['FT8N9CLAKU.com.goker.openpt'] }, applinks: { details: [{ appIDs: ['FT8N9CLAKU.com.goker.openpt'], components: [{ '/': '/p' }, { '/': '/p/' }] }] } });
    const { headers } = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
    const of = source => Object.fromEntries(headers.find(rule => rule.source === source).headers.map(h => [h.key, h.value]));
    assert.equal(of('/.well-known/apple-app-site-association')['Content-Type'], 'application/json');
    assert.equal(of('/convex')['Referrer-Policy'], 'no-referrer');
    assert.equal(of('/convex')['Cache-Control'], 'no-store');
  } finally { await rm(output, { recursive: true, force: true }); }
});

test('program linki yazının içinden bulunur ve okunur', () => {
  const link = 'https://axon-fit.vercel.app/p#1~VO2-max~1:squat.3x8,+bench-press.10.8~0:treadmill.1x1800';
  for (const text of [link, `Hazır: [aç](${link}).`, `**${link}**`, `https://axon-fit.vercel.app/p#1~Eski~1:squat.1x1\n${link}\nKolay gelsin`]) assert.equal(findProgram(text), link.split('#')[1]);
  assert.deepEqual(parseProgram(findProgram(link)), { name: 'VO2 max', days: [{ weekday: 1, moves: [{ id: 'squat', sets: [8, 8, 8] }, { id: 'benchpress', sets: [10, 8] }] }, { weekday: 0, moves: [{ id: 'treadmill', sets: [1800] }] }] });
  assert.deepEqual(parseProgram('1~Ad~1:inclinewalk.4x240.r180,squat.10.8.R0').days[0].moves, [{ id: 'inclinewalk', sets: [240, 240, 240, 240], rest: 180 }, { id: 'squat', sets: [10, 8], rest: 0 }]);
  for (const bad of ['1~Ad~1:squat.r90', '1~Ad~1:squat.r90.3x8', '2~Ad~1:squat.3x8.r601', '1~Ad~1:squat.3x8.r', '', '1', '1~Ad', '3~Ad~1:squat.3x8', '2~Ad~w8', '1~Ad~8:squat.3x8', '1~Ad~1:squat', '1~Ad~1:squat.0', '1~Ad~1:squat.3x8x2', '1~%ZZ~1:squat.3x8']) assert.equal(parseProgram(bad), null, bad);
});

test('hareket listesi yayınlanır ama menüde, haritada ve aramada yoktur', async () => {
  const output = await mkdtemp(join(tmpdir(), 'open-moves-site-'));
  try {
    await buildSite(output);
    const list = readMoves(await readFile(join(output, 'moves.txt'), 'utf8')), full = JSON.parse(await readFile(join(output, 'moves.json'), 'utf8'));
    assert.ok(list.size > 600); assert.deepEqual([...list.keys()], full.map(move => move.id)); assert.equal(list.get('treadmill').isTime, true);
    const page = await readFile(join(output, 'p/index.html'), 'utf8');
    assert.match(page, /content="noindex"/); assert.match(page, /content="no-referrer"/); assert.doesNotMatch(page, /https?:/);
    for (const file of ['program.mjs', 'program-page.mjs', 'qrcode.mjs']) await stat(join(output, file));
    for (const file of ['index.html', 'sitemap.xml']) assert.doesNotMatch(await readFile(join(output, file), 'utf8'), /\/moves\.|\/p["<]/);
    const { headers } = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
    assert.equal(headers.find(rule => rule.source.startsWith('/moves')).headers[0].value, 'noindex');
  } finally { await rm(output, { recursive: true, force: true }); }
});

test('kare kodlar uygulamanın tanıdığı adresi taşır', async () => {
  const read = name => readFile(new URL(`../${name}`, import.meta.url), 'utf8'), start = 'https://openmoves.vercel.app/p#';
  const { link } = JSON.parse(await read('public/data/qr.json'));
  assert.ok(link.startsWith(start)); assert.ok(html.includes(`href="${link}"`)); assert.ok(parseProgram(findProgram(link)));
  // Yapay zekaya verilen her adres yeni site.
  for (const name of ['public/moves.txt', 'public/moves.json', 'src/home.html']) assert.doesNotMatch(await read(name), /axon-fit/, name);
  const page = await read('src/program-page.mjs');
  assert.match(page, /site = 'https:\/\/openmoves\.vercel\.app'/); assert.match(page, /`\$\{site\}\/p#/); assert.doesNotMatch(page, /location\.origin/);
});

test('her sayfa yeni simgeyi gösterir, tarayıcının kendiliğinden aradığı favicon.ico da vardır', async () => {
  await stat(new URL('../public/favicon.ico', import.meta.url));
  for (const page of [html, renderAsk(), renderProgram(), renderReturn()]) { assert.match(page, /href="\/open-moves-icon\.svg"/); assert.match(page, /href="\/favicon\.ico"/); assert.doesNotMatch(page, /simge/); }
});

test('programın süresi ve hafta notları okunur, bozuk süre programı bozmaz', () => {
  const day = '1:squat.3x8', of = rest => parseProgram(`2~Ad~${day}~${rest}`).span;
  assert.deepEqual(of('w8~w4.Ayn%C4%B1-kiloyla-daha-%C3%A7ok-tekrar~w8.Yeniden-sor'), { weeks: 8, notes: [{ week: 4, text: 'Aynı kiloyla daha çok tekrar' }, { week: 8, text: 'Yeniden sor' }] });
  assert.equal(of('w3.Bir~w5.Bes').weeks, 5); assert.deepEqual(of('w4~w9.Gec').notes, []); assert.equal(of(`w4~w3.${'a'.repeat(500)}`).notes[0].text.length, 90);
  for (const bad of ['w0', 'w99', 'wx.Not', 'w', 'w4.-']) assert.equal(of(bad), undefined, bad);
  assert.equal(parseProgram(`1~Ad~${day}`).span, undefined);
});

test('metin sayfası uygulamanın metnini kurar, seçilenleri hiçbir yere göndermez', async () => {
  const read = name => readFile(new URL(`../${name}`, import.meta.url), 'utf8'), prompt = JSON.parse(await read('public/data/coach-prompt.json'));
  for (const [language, fallback] of [['tr', { wish: 'Dengeli', level: 'belirtmedim' }], ['en', { wish: 'Balanced', level: 'not stated' }]]) {
    const words = prompt[language], full = buildPrompt(words, { goalText: 'GOAL', note: ' $& {days} ', days: 4, level: 'new', painText: ['KNEE'], today: '2026-12-31', fallback });
    assert.ok(full.startsWith(words.head)); assert.ok(full.includes('GOAL. $& {days}\n')); assert.ok(full.includes(words.levels.new)); assert.ok(full.includes(`## ${words.painTitle}\n- KNEE`));
    assert.match(full, /: 4\n/); assert.ok(full.includes('2026-12-31')); assert.ok(parseProgram(findProgram(full)).span.weeks === 8);
    const empty = buildPrompt(words, { today: '2026-12-31', fallback });
    assert.ok(empty.includes(fallback.wish) && empty.includes(fallback.level) && !empty.includes(`## ${words.painTitle}`)); assert.doesNotMatch(empty, /\{(wish|days|level|today)\}|axon-fit/);
  }
  assert.deepEqual(levels.toSorted(), Object.keys(prompt.tr.levels).toSorted());
  const page = await read('src/ask-page.mjs');
  for (const id of [...goals, ...areas]) assert.equal(page.match(new RegExp(`\\b${id}: '`, 'g'))?.length, 2, id);
  assert.deepEqual([...page.matchAll(/fetch\(([^)]*)\)/g)].map(match => match[1]), ["'/data/coach-prompt.json'"]);
  assert.doesNotMatch(page, /localStorage|sessionStorage|cookie|sendBeacon|XMLHttp/); assert.doesNotMatch(renderAsk(), /https?:/); assert.match(html, /href="\/ask"/);
});
