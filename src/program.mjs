// Program linkinin # sonrasını okur. Biçim uygulamadakiyle aynıdır: 1~Ad~1:squat.3x8,+benchpress.10.8.6
// Uygulama yeniden denetler; burada yalnız kare kod ve özet için okunur.
export function findProgram(text) {
  const all = [...String(text).matchAll(/(?:\/p\/?|openpt:\/\/p)#([^\s()[\]<>"'`|\\]+)/gi)];
  return all.length ? all.at(-1)[1].replace(/[.,;:!?*_~]+$/, '') : null;
}

export function parseProgram(fragment) {
  let parts;
  try { parts = decodeURIComponent(fragment).split('~'); } catch { return null; }
  if (parts[0] !== '1' || parts.length < 3) return null;
  const days = [];
  for (const part of parts.slice(2)) {
    const [weekday, list, extra] = part.split(':');
    if (!/^[0-7]$/.test(weekday) || !list || extra !== undefined) return null;
    const moves = [];
    for (const word of list.split(',')) {
      const [written, ...fields] = word.split('.');
      const id = written.replace(/^\+/, '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
      if (!id || !fields.length || !fields.every(field => /^(\d{1,2}x)?\d{1,4}$/.test(field))) return null;
      const sets = fields.flatMap(field => { const [a, b] = field.split('x').map(Number); return b === undefined ? [a] : Array(a).fill(b); });
      if (!sets.length || sets.some(value => value < 1)) return null;
      moves.push({ id, sets });
    }
    days.push({ weekday: Number(weekday), moves });
  }
  return { name: parts[1].replaceAll('-', ' ').trim().slice(0, 40), days };
}

/** moves.txt satırlarından hareketin adı ve sayının ne olduğu. */
export function readMoves(text) {
  return new Map(text.split('\n').map(line => line.split(' | ')).filter(cells => cells.length === 6 && cells[2] !== 'what the number counts').map(([id, name, counts]) => [id, { name, isTime: counts === 'seconds' }]));
}
