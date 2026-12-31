import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildSite } from '../scripts/build.mjs';
import { findProgram, parseProgram } from '../src/program.mjs';
import { makeProgramLink, readList, registerTools, searchExercises } from '../src/agent-tools.mjs';

const output = await mkdtemp(join(tmpdir(), 'open-moves-agent-'));
await buildSite(output);
test.after(() => rm(output, { recursive: true, force: true }));
const read = file => readFile(join(output, file), 'utf8');
const list = readList(await read('moves.txt'));

test('duyurulan her adres sitede vardır, beceri özeti dosyayla aynıdır', async () => {
  const catalog = JSON.parse(await read('.well-known/ai-catalog.json')), { skills } = JSON.parse(await read('.well-known/agent-skills/index.json'));
  for (const text of [JSON.stringify(catalog), await read('llms.txt'), await read('index.md'), await read(skills[0].url)])
    for (const [, path] of text.matchAll(/http:\/\/localhost:4173(\/[\w./-]*[\w-])/g)) await stat(join(output, path));
  for (const entry of catalog.entries) assert.ok(entry.identifier.startsWith('urn:air:') && entry.type && entry.url && !entry.data);
  const skill = await read(skills[0].url);
  assert.equal(skills[0].digest, `sha256:${createHash('sha256').update(skill).digest('hex')}`);
  assert.ok(skill.startsWith(`---\nname: ${skills[0].name}\ndescription: ${skills[0].description}\n---\n`));
});

test('olmayan API, sunucu ya da ajan duyurulmaz', async () => {
  for (const file of ['.well-known/ai-catalog.json', '.well-known/agent-skills/index.json']) assert.doesNotMatch(await read(file), /mcp|a2a|openapi/i);
  for (const file of ['.well-known/api-catalog', '.well-known/mcp.json', '.well-known/agent-card.json']) await assert.rejects(stat(join(output, file)));
});

test('markdown hali iki dilde ana sayfanın bütün başlıklarını taşır', async () => {
  const page = await read('index.md'), html = await read('index.html');
  assert.doesNotMatch(page, /<\w|&\w+;|undefined/);
  for (const [, english, turkish] of html.matchAll(/<h2\b[^>]*data-en="([^"]+)"[^>]*>([^<]+)</g)) { assert.ok(page.includes(english), english); assert.ok(page.includes(turkish), turkish); }
});

test('markdown isteyene markdown, tarayıcıya HTML gider ve ikisi ayrı saklanır', async () => {
  const { routes, headers } = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8')), [route] = routes, accepts = new RegExp(`^${route.has[0].value}$`);
  assert.match('text/markdown, text/html;q=0.9', accepts); assert.doesNotMatch('text/html,application/xhtml+xml,*/*;q=0.8', accepts);
  assert.equal(route.dest, '/index.md'); assert.equal(route.headers.Vary, 'Accept');
  const home = Object.fromEntries(headers.find(rule => rule.source === '/').headers.map(h => [h.key, h.value]));
  assert.equal(home.Vary, 'Accept');
  for (const link of [home.Link, route.headers.Link]) for (const [, path] of link.matchAll(/<\/([^>]+)>/g)) await stat(join(output, path));
  assert.match(await read('robots.txt'), /^User-agent: \*\nContent-Signal: .*ai-input=yes, ai-train=yes\n/);
});

test('arama ve link araçları gerçek listeyle çalışır, link sitenin okuduğu biçimdedir', () => {
  assert.ok(list.moves.length > 600);
  assert.ok(searchExercises(list, { query: 'split squat', equipment: 'dumbbells' }).exercises.some(move => move.id === 'bulgariansplitsquat'));
  assert.equal(searchExercises(list, { limit: 3 }).exercises.length, 3);
  const { link } = makeProgramLink(list, { name: 'Güçlü ~ gün', days: [{ weekday: 1, exercises: [{ id: 'squat', sets: [8, 8, 8] }, { id: 'pushup', sets: [10, 8], superset: true }] }] });
  assert.ok(link.startsWith(list.start)); assert.match(link, /~1:squat\.3x8,\+pushup\.10\.8$/);
  assert.deepEqual(parseProgram(findProgram(link)), { name: 'Güçlü gün', days: [{ weekday: 1, moves: [{ id: 'squat', sets: [8, 8, 8] }, { id: 'pushup', sets: [10, 8] }] }] });
  const day = exercises => ({ days: [{ weekday: 1, exercises }] });
  for (const bad of [{}, day([]), day([{ id: 'yok', sets: [8] }]), day([{ id: 'squat', sets: [101] }]), day([{ id: 'squat', sets: [] }]), day([{ id: 'squat', sets: [8], superset: true }]), { days: [{ weekday: 8, exercises: [{ id: 'squat', sets: [8] }] }] }]) assert.throws(() => makeProgramLink(list, bad));
});

test('araçlar yeni ve şimdiki tarayıcı arayüzüne kaydolur, ikisi de yoksa sessiz kalır', async () => {
  const now = [], next = [];
  await registerTools({ document: { modelContext: { registerTool: async tool => now.push(tool) } } });
  await registerTools({ toolManager: { registerTool: async tool => next.push(tool) }, document: {} });
  await registerTools({ document: {} });
  assert.deepEqual(now.map(tool => tool.name), ['search_exercises', 'make_program_link']); assert.ok(now[0].inputSchema && now[0].description);
  assert.equal(next.length, 2); assert.ok(next[0].naturalLanguageProperties.outputSchema);
});
