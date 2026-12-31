import qrcode from './qrcode.mjs';
import { findProgram, parseProgram, readMoves } from './program.mjs';

const isTurkish = (navigator.language || 'tr').startsWith('tr');
document.documentElement.lang = isTurkish ? 'tr' : 'en';
const say = isTurkish ? {
  days: ['Günü belli değil', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'], unnamed: 'Programın', perWeek: n => `Haftada ${n} gün`,
  scan: 'Open Moves’da Program ekranını aç, “Program kodu okut”a dokun ve bu kodu okut.', open: 'Open Moves’da aç', reps: 'tekrar', set: 'set', min: 'dk', sec: 'sn', rest: 'dinlenme',
  safe: 'Program bu linkin içinde. Siteye kaydedilmez.', unknown: 'Open Moves’da olmayan hareket var, uygulama bu programı almaz. Yapay zekandan listeden seçmesini iste.', code: 'Programın kare kodu',
  empty: 'Yapay zekanın verdiği linki yapıştır', emptyText: 'Kare kodu burada çıkar.', broken: 'Link eksik ya da bozuk', brokenText: 'Yapay zekandan linki yeniden iste ya da buraya yapıştır.', field: 'Program linki', make: 'Kare kodu göster', long: 'Bu program bir kare koda sığmıyor.',
  weeks: n => `${n} haftalık plan`, week: n => `${n}. hafta`, guess: 'Bunlar yapay zekanın tahmini. Sende daha erken ya da geç olabilir.',
} : {
  days: ['No fixed day', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], unnamed: 'Your program', perWeek: n => n === 1 ? 'One day a week' : `${n} days a week`,
  scan: 'In Open Moves, open Program, tap “Scan a program code” and scan this.', open: 'Open in Open Moves', reps: 'reps', set: 'sets', min: 'min', sec: 's', rest: 'rest',
  safe: 'The program lives in this link. The site doesn’t save it.', unknown: 'Open Moves doesn’t have one of these exercises, so the app won’t take this program. Ask your AI to pick from the list.', code: 'Program QR code',
  empty: 'Paste the link your AI gave you', emptyText: 'Its QR code shows up here.', broken: 'The link is incomplete or broken', brokenText: 'Ask your AI for it again, or paste it here.', field: 'Program link', make: 'Show the QR code', long: 'This program doesn’t fit in one QR code.',
  weeks: n => `${n}-week plan`, week: n => `Week ${n}`, guess: 'These are your AI’s estimates. It may take you less or more time.',
};
/** Uygulamanın yazdığı adresle aynıdır (ProgramLink.site); sayfa hangi adresten açılırsa açılsın değişmez. Uygulama eski axon-fit.vercel.app linklerini de tanır. */
const site = 'https://openmoves.vercel.app';
const root = document.getElementById('program');
const add = (parent, tag, text = '', attributes = {}) => { const element = document.createElement(tag); element.textContent = text; for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value); parent.append(element); return element; };

function sets(values, move) {
  const inMinutes = move?.isTime && values.every(value => value >= 120 && value % 60 === 0), unit = move?.isTime ? (inMinutes ? say.min : say.sec) : say.reps;
  const shown = (new Set(values).size === 1 ? values.slice(0, 1) : values).map(value => inMinutes ? value / 60 : value);
  return `${values.length} ${say.set}, ${shown.join(', ')} ${unit}`;
}
const time = seconds => seconds >= 60 && seconds % 60 === 0 ? `${seconds / 60} ${say.min}` : `${seconds} ${say.sec}`;
function code(link) {
  try {
    const qr = qrcode(0, 'L'); qr.addData(link, 'Byte'); qr.make();
    const count = qr.getModuleCount(), quiet = 4; let path = '';
    for (let y = 0; y < count; y++) for (let x = 0; x < count; x++) if (qr.isDark(y, x)) path += `M${x + quiet} ${y + quiet}h1v1h-1z`;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), size = count + quiet * 2;
    for (const [key, value] of Object.entries({ viewBox: `0 0 ${size} ${size}`, role: 'img', 'aria-label': say.code, 'shape-rendering': 'crispEdges' })) svg.setAttribute(key, value);
    const shape = document.createElementNS('http://www.w3.org/2000/svg', 'path'); shape.setAttribute('d', path); svg.append(shape);
    return svg;
  } catch { return null; }
}
function ask(title, text) {
  add(root, 'h1', title); add(root, 'p', text);
  const form = add(root, 'form'), field = add(form, 'textarea', '', { rows: 4, 'aria-label': say.field, spellcheck: 'false' });
  add(form, 'button', say.make, { class: 'dugme', type: 'submit' });
  form.addEventListener('submit', event => { event.preventDefault(); const found = findProgram(field.value); if (found && `#${found}` !== location.hash) location.hash = found; else field.focus(); });
}
let moves;
async function draw() {
  root.replaceChildren();
  const fragment = location.hash.slice(1), program = fragment && parseProgram(fragment);
  if (!program) { document.title = 'Open Moves'; return fragment ? ask(say.broken, say.brokenText) : ask(say.empty, say.emptyText); }
  document.title = `${program.name || say.unnamed} · Open Moves`;
  add(root, 'h1', program.name || say.unnamed); add(root, 'p', `${say.perWeek(program.days.length)}. ${say.scan}`);
  const link = `${site}/p#${fragment}`, image = code(link);
  if (image) root.append(image); else add(root, 'p', say.long);
  add(root, 'a', say.open, { class: 'dugme', href: `openpt://p#${fragment}`, 'data-yer': 'telefon' });
  const warning = add(root, 'p', say.unknown, { class: 'uyari', role: 'alert', hidden: '' }), list = add(root, 'dl');
  if (program.span) { const box = add(root, 'div', '', { class: 'sure' }); add(box, 'b', say.weeks(program.span.weeks)); for (const note of program.span.notes) add(box, 'p', `${say.week(note.week)}: ${note.text}`); if (program.span.notes.length) add(box, 'p', say.guess); }
  const fill = () => {
    list.replaceChildren();
    for (const day of program.days) { const box = add(list, 'div'); add(box, 'dt', say.days[day.weekday]); for (const move of day.moves) { const line = add(box, 'dd'); add(line, 'b', moves?.get(move.id)?.name ?? move.id); line.append(` ${sets(move.sets, moves?.get(move.id))}${move.rest === undefined ? '' : `, ${time(move.rest)} ${say.rest}`}`); } }
    if (moves && program.days.some(day => day.moves.some(move => !moves.has(move.id)))) warning.hidden = false;
  };
  fill(); add(root, 'p', say.safe, { class: 'not' });
  if (!moves) try { const answer = await fetch('/moves.txt'); if (answer.ok) { moves = readMoves(await answer.text()); if (location.hash.slice(1) === fragment) fill(); } } catch { /* Adlar gelmezse kimlikler görünür. */ }
}
addEventListener('hashchange', draw);
draw();
