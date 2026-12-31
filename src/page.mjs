import { readFileSync } from 'node:fs';

/** Ana sayfa: metinler home.html'de, hareketli bölümler public/ içindeki site.js, figure.js ve screens.js'de. */
export const renderPage = ({ origin }) => readFileSync(new URL('./home.html', import.meta.url), 'utf8').replaceAll('{{origin}}', origin);

const mark = '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M45.4 17.3A33 33 0 1 0 80.5 37.4" fill="none" stroke="currentColor" stroke-width="14.6" stroke-linecap="round"/><circle cx="66.5" cy="21.4" r="7.5" fill="#ff7a2e"/></svg>';

/** Koç izin verince Convex buraya döner. Uygulama adresi sayfa açılmadan yakalar; bu yazı yalnız yakalayamazsa görünür. */
export const renderReturn = () => `<!doctype html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="referrer" content="no-referrer"><meta name="robots" content="noindex"><title>Open Moves</title><link rel="icon" href="/favicon.ico" sizes="32x32"><link rel="icon" href="/open-moves-icon.svg" type="image/svg+xml"><link rel="stylesheet" href="/fonts/inter.css"><link rel="stylesheet" href="/program.css"></head>
<body><main class="donus"><h1>Uygulamaya dönülemedi</h1><p>Bu sayfayı kapat, Open Moves’u telefonunda aç ve “Koç girişi”ne yeniden dokun.</p></main></body></html>`;

/** Program linkinin sayfası: kare kodu ve günleri gösterir. Program # sonrasında durur, siteye gelmez. */
export const renderProgram = () => `<!doctype html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="referrer" content="no-referrer"><meta name="robots" content="noindex"><title>Open Moves</title><link rel="icon" href="/favicon.ico" sizes="32x32"><link rel="icon" href="/open-moves-icon.svg" type="image/svg+xml"><link rel="stylesheet" href="/fonts/inter.css"><link rel="stylesheet" href="/program.css"><script src="/cihaz.js"></script><script type="module" src="/program-page.mjs"></script></head>
<body><main class="program"><a class="marka" href="/"><span>${mark}</span>Open Moves</a><div id="program" aria-live="polite"></div></main></body></html>`;

/** Uygulaması olmayan kendi yapay zekasına vereceği metni burada hazırlar. Seçilenler sayfada kalır. */
export const renderAsk = () => renderProgram().replace('<main class="program">', '<main class="program ask">').replace('<div id="program" aria-live="polite"></div>', '<div id="ask"></div>').replace('/program-page.mjs', '/ask-page.mjs');
