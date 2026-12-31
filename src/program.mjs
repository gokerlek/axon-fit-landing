// Program linkinin # sonrasını okur. Biçim uygulamadakiyle aynıdır: 2~Ad~1:squat.3x8.r120,+benchpress.10.8.6~w8~w4.Not
// r120: setler arasında 120 saniye dinlenme; yazılmazsa uygulama kendi süresini kullanır.
// w8: program 8 hafta sürer. w4.Not: dördüncü haftanın notu. Birinci sürümde bunlar yoktur.
// Uygulama yeniden denetler; burada yalnız kare kod ve özet için okunur.
export function findProgram(text) {
  const all = [...String(text).matchAll(/(?:\/p\/?|openpt:\/\/p)#([^\s()[\]<>"'`|\\]+)/gi)];
  return all.length ? all.at(-1)[1].replace(/[.,;:!?*_~]+$/, '') : null;
}

export function parseProgram(fragment) {
  let parts;
  try { parts = decodeURIComponent(fragment).split('~'); } catch { return null; }
  if (!['1', '2'].includes(parts[0]) || parts.length < 3) return null;
  const days = [], spans = [];
  for (const part of parts.slice(2)) {
    if (/^w/i.test(part)) { spans.push(part); continue; }
    const [weekday, list, extra] = part.split(':');
    if (!/^[0-7]$/.test(weekday) || !list || extra !== undefined) return null;
    const moves = [];
    for (const word of list.split(',')) {
      const [written, ...fields] = word.split('.');
      const rest = /^r(\d{1,3})$/i.exec(fields.at(-1) ?? '');
      if (rest) { fields.pop(); if (Number(rest[1]) > 600) return null; }
      const id = written.replace(/^\+/, '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
      if (!id || !fields.length || !fields.every(field => /^(\d{1,2}x)?\d{1,4}$/.test(field))) return null;
      const sets = fields.flatMap(field => { const [a, b] = field.split('x').map(Number); return b === undefined ? [a] : Array(a).fill(b); });
      if (!sets.length || sets.some(value => value < 1)) return null;
      moves.push(rest ? { id, sets, rest: Number(rest[1]) } : { id, sets });
    }
    days.push({ weekday: Number(weekday), moves });
  }
  if (!days.length) return null;
  const span = readSpan(spans);
  return { name: parts[1].replaceAll('-', ' ').trim().slice(0, 40), days, ...(span ? { span } : {}) };
}

/** Süresi tutmayan parça programı bozmaz, yalnız kendisi alınmaz. Sınırlar uygulamadakiyle aynıdır (ProgramSpan). */
function readSpan(parts) {
  let weeks; const notes = new Map();
  for (const part of parts) {
    const [, number, , text] = /^w(\d{1,2})(\.(.*))?$/is.exec(part) ?? [], week = Number(number);
    if (!(week >= 1 && week <= 26)) continue;
    if (text === undefined) { weeks = week; continue; }
    const note = [...text.replaceAll('-', ' ').replace(/\p{C}/gu, '').trim()].slice(0, 90).join('').trim();
    if (note) notes.set(week, note);
  }
  const end = weeks ?? (notes.size ? Math.max(...notes.keys()) : undefined);
  return end && { weeks: end, notes: [...notes].filter(([week]) => week <= end).sort(([a], [b]) => a - b).slice(0, 4).map(([week, text]) => ({ week, text })) };
}

/** moves.txt satırlarından hareketin adı ve sayının ne olduğu. */
export function readMoves(text) {
  return new Map(text.split('\n').map(line => line.split(' | ')).filter(cells => cells.length >= 6 && cells[2] !== 'what the number counts').map(([id, name, counts]) => [id, { name, isTime: counts === 'seconds' }]));
}
