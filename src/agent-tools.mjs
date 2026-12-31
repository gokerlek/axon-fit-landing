// Tarayıcıdaki yapay zekaya iki araç verir (WebMCP): harekette arama ve program linki kurma.
// İkisi de sayfada çalışır, hiçbir şey göndermez ya da kaydetmez. Desteklemeyen tarayıcıda bir şey olmaz.
const limits = { days: 7, exercises: 30, sets: 10, reps: 100, seconds: 3600 };

/** moves.txt: hareketler ve linkin başı. Adres listeden okunur ki liste değişince burası da değişsin. */
export function readList(text) {
  const moves = text.split('\n').filter(line => !line.startsWith('Columns:')).map(line => line.split(' | ')).filter(cells => cells.length >= 6)
    .map(([id, name, counts, equipment, muscles, usualRange]) => ({ id, name, counts, equipment, muscles, usualRange }));
  const start = /https:\/\/[^\s#]+\/p#/.exec(text)?.[0];
  if (!moves.length || !start) throw new Error('The exercise list could not be read.');
  return { moves, start };
}

export function searchExercises({ moves }, { query = '', equipment = '', muscle = '', limit = 20 } = {}) {
  const has = (value, wanted) => String(wanted).toLowerCase().split(/\s+/).every(word => value.toLowerCase().includes(word));
  const found = moves.filter(move => has(`${move.id} ${move.name}`, query) && has(move.equipment, equipment) && has(move.muscles, muscle));
  return { total: found.length, exercises: found.slice(0, Math.min(Math.max(Math.trunc(limit) || 20, 1), 100)) };
}

export function makeProgramLink({ moves, start }, { name = '', days } = {}) {
  const known = new Map(moves.map(move => [move.id, move])), whole = (value, most) => Number.isInteger(value) && value >= 1 && value <= most;
  const fail = message => { throw new Error(message); };
  if (!Array.isArray(days) || !days.length || days.length > limits.days) fail(`Give 1 to ${limits.days} days.`);
  const parts = days.map(({ weekday, exercises }) => {
    if (!Number.isInteger(weekday) || weekday < 0 || weekday > 7) fail('weekday is 1 (Monday) to 7 (Sunday), or 0 for no fixed day.');
    if (!Array.isArray(exercises) || !exercises.length || exercises.length > limits.exercises) fail(`Give 1 to ${limits.exercises} exercises a day.`);
    return `${weekday}:${exercises.map(({ id, sets, superset }, index) => {
      const move = known.get(id) ?? fail(`Unknown exercise id: ${id}. Use search_exercises to find the right one.`), most = move.counts === 'seconds' ? limits.seconds : limits.reps;
      if (!Array.isArray(sets) || !sets.length || sets.length > limits.sets) fail(`${id}: give 1 to ${limits.sets} sets.`);
      if (!sets.every(value => whole(value, most))) fail(`${id}: each set is a whole number of ${move.counts}, 1 to ${most}.`);
      if (superset && !index) fail(`${id}: the first exercise of a day has nothing before it to pair with.`);
      return `${superset ? '+' : ''}${id}.${new Set(sets).size === 1 ? `${sets.length}x${sets[0]}` : sets.join('.')}`;
    }).join(',')}`;
  });
  const title = String(name).replace(/[^\p{L}\p{N}]+/gu, ' ').trim().slice(0, 40).trim().replaceAll(' ', '-') || 'Program';
  return { link: `${start}1~${encodeURIComponent(title)}~${parts.join('~')}` };
}

const text = description => ({ type: 'string', description });
export const tools = [
  {
    name: 'search_exercises', title: 'Search Open Moves exercises', run: searchExercises,
    description: 'Search the exercises of the Open Moves app by English name, equipment or main muscle. Returns the ids needed by make_program_link.',
    inputSchema: { type: 'object', properties: { query: text('Words from the exercise name, such as "split squat"'), equipment: text('Equipment, such as "Dumbbells" or "No equipment"'), muscle: text('Main muscle, such as "Glutes"'), limit: { type: 'integer', minimum: 1, maximum: 100, description: 'Most results to return, 20 if left out' } } },
    outputSchema: { type: 'object', required: ['total', 'exercises'], properties: { total: { type: 'integer' }, exercises: { type: 'array', items: { type: 'object', properties: { id: text('Id for make_program_link'), name: text('Name'), counts: text('What the number of a set counts: reps or seconds'), equipment: text('Equipment'), muscles: text('Main muscles'), usualRange: text('Usual range per set') } } } } },
  },
  {
    name: 'make_program_link', title: 'Make an Open Moves program link', run: makeProgramLink,
    description: 'Turn a workout program into a link that opens in the Open Moves app. Checks the exercise ids and limits. Nothing is saved: the program is inside the link. Do not include personal or health details.',
    inputSchema: { type: 'object', required: ['days'], properties: { name: text('Short program name'), days: { type: 'array', minItems: 1, maxItems: limits.days, items: { type: 'object', required: ['weekday', 'exercises'], properties: {
      weekday: { type: 'integer', minimum: 0, maximum: 7, description: '1 = Monday ... 7 = Sunday, 0 = no fixed day' },
      exercises: { type: 'array', minItems: 1, maxItems: limits.exercises, items: { type: 'object', required: ['id', 'sets'], properties: { id: text('Id from search_exercises'), sets: { type: 'array', minItems: 1, maxItems: limits.sets, items: { type: 'integer', minimum: 1, maximum: limits.seconds }, description: 'One number per set, reps or seconds, such as [10, 8, 6]' }, superset: { type: 'boolean', description: 'Pair with the exercise before it' } } } },
    } } } } },
    outputSchema: { type: 'object', required: ['link'], properties: { link: text('Program link to give to the person') } },
  },
];

let list;
const load = () => list ??= fetch('/moves.txt').then(answer => { if (!answer.ok) throw new Error('The exercise list could not be loaded.'); return answer.text(); }).then(readList).catch(error => { list = undefined; throw error; });

export async function registerTools(scope) {
  const manager = scope.toolManager, context = scope.document?.modelContext;
  for (const { name, title, description, inputSchema, outputSchema, run } of tools) {
    const execute = async input => run(await load(), input ?? {});
    if (manager?.registerTool) await manager.registerTool({ name, naturalLanguageProperties: { title, description, inputSchema, outputSchema, annotations: { effectHint: 'none', outputTrustHint: 'trusted', audienceHint: 'user' } }, execute });
    else if (context?.registerTool) await context.registerTool({ name, title, description, inputSchema, outputSchema, annotations: { readOnlyHint: true }, execute });
  }
}

if (typeof window !== 'undefined') {
  const ready = registerTools(window).catch(error => console.warn('WebMCP', error));
  // Kayıt bitmeden bakan yapay zeka listeyi yarım görmesin.
  const manager = window.toolManager ?? document.modelContext;
  manager?.waitForToolsUntil?.(ready);
}
