// Yapay zekaların siteyi bulup kullanması için derlemede üretilen dosyalar.
// Hareket listesi ve link biçimi burada yinelenmez: tek kaynak moves.txt.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const skillName = 'open-moves-program';
const skillPath = `/.well-known/agent-skills/${skillName}/SKILL.md`;
const skillDescription = 'Write a workout program for the Open Moves app and hand it over as a link. Use when someone wants a training, mobility or corrective exercise program they can open in Open Moves, or asks which exercises Open Moves has.';

const decode = text => text.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const plain = html => decode(html.replace(/<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
/** İngilizce metin data-en özniteliğindedir; öğenin içine o yazılır. */
const inEnglish = html => html.replace(/<(\w+)\b[^>]*\bdata-en="([^"]*)"[^>]*>[\s\S]*?<\/\1>/g, (_, tag, words) => `<${tag}>${decode(words)}</${tag}>`);

function readable(html) {
  const lines = [];
  for (const [, tag, words] of html.matchAll(/<(h1|h2|h3|p|li)\b[^>]*>((?:(?!<(?:h[1-6]|p|li|div|ol)\b)[\s\S])*?)<\/\1>/g)) {
    const text = plain(words);
    if (text) lines.push(`${{ h1: '## ', h2: '### ', h3: '#### ', li: '- ', p: '' }[tag]}${text}`);
  }
  return lines.join('\n\n').replace(/^(- .*)\n\n(?=- )/gm, '$1\n');
}

/** Ana sayfanın markdown hali. home.html'den üretilir, ayrıca yazılmaz. Denemelik saat ve ölçüm çizimi alınmaz. */
export function renderMarkdown({ origin, html }) {
  const body = html.slice(html.indexOf('<main'), html.indexOf('</footer>'))
    .replace(/<div class="finder"[\s\S]*?<\/div>/, '').replace(/<div class="devices"[\s\S]*?(?=<\/section>)/, '').replace(/<div class="video">[\s\S]*?<\/div>/, '').replace('<span>Open Moves</span>', '');
  return `# Open Moves

${readable(body)}

## In English

${readable(inEnglish(body)).replace(/^## /m, '### ')}

## For AI assistants

- [How to use this site](${origin}/llms.txt)
- [Exercise list and program link format](${origin}/moves.txt)
- [Skill: write a program for Open Moves](${origin}${skillPath})
`;
}

export const renderLlms = ({ origin, count }) => `# Open Moves

> Open Moves is an exercise app for trainers and their clients, and for people training on their own, on iPhone, iPad, Mac and Apple Watch. An AI assistant can write a program from its list of ${count} exercises and hand it over as a link.

The program is carried inside the link, after the #. It is not sent to this site or stored here. There is no public API, no account to connect and no way to read a person's records from here. Open Moves does not diagnose or treat.

## Writing a program

- [Exercise list](${origin}/moves.txt): every exercise with its id, equipment, muscles and usual range, and the exact program link format. Read this first.
- [Exercise details](${origin}/moves.json): descriptions and form cues in English and Turkish.
- [Coach prompt page](${origin}/ask): a person picks a goal, days, level and pain, and copies a ready prompt that tells an assistant how to plan like a coach. In Turkish and English. The text comes from [coach-prompt.json](${origin}/data/coach-prompt.json).
- [Skill](${origin}${skillPath}): the steps for writing a program and handing it over.

## About the app

- [Home page as markdown](${origin}/index.md): what the app does, in Turkish and English.
`;

export const renderSkill = ({ origin }) => `---
name: ${skillName}
description: ${skillDescription}
---

# Write a program for Open Moves

Open Moves is an exercise app. It cannot be controlled from outside, but it opens programs that are written into a link.

1. If the person gave you a text prepared by the Open Moves app, follow that text. It wins over this page.
2. Otherwise find out what you need: their goal, how many days a week, what equipment they have, how experienced they are, any pain or movement to avoid, and any heart, vascular or kidney disease, diabetes, pregnancy or recent surgery. ${origin}/data/coach-prompt.json, under en.thinking, says how to plan like a coach; follow it. The person can also prepare the full text at ${origin}/ask.
3. Read ${origin}/moves.txt. Its first lines give the columns, the program link format and the limits. Descriptions and form cues are in ${origin}/moves.json.
4. Choose exercises only from that list and copy each id exactly. The app refuses a program with an id it does not know.
5. Build the link exactly as moves.txt describes, with its address. Check whether the number for each exercise counts reps or seconds.
6. Give the person a short summary of the program and the full link. Opening it shows the program and a QR code to scan with the app.

Do not put weights, health details or anything else personal in the link. The person's name does not belong there either.

Open Moves does not diagnose or treat. If the person describes an injury or strong pain, tell them to see a health professional before starting.
`;

const json = value => `${JSON.stringify(value, null, 2)}\n`;

export const renderSkillIndex = ({ skill }) => json({
  $schema: 'https://schemas.agentskills.io/discovery/0.2.0/schema.json',
  skills: [{ name: skillName, type: 'skill-md', description: skillDescription, url: skillPath, digest: `sha256:${createHash('sha256').update(skill).digest('hex')}` }],
});

/** Yalnız gerçekten var olanlar yazılır. Sunucu, ajan ya da API kurulmadan buraya eklenmez. */
export function renderCatalog({ origin, count }) {
  const { host } = new URL(origin), publisher = host.split(':')[0];
  return json({
    specVersion: '0.9',
    host: { displayName: 'Open Moves', documentationUrl: `${origin}/llms.txt` },
    entries: [
      { identifier: `urn:air:${publisher}:${skillName}:skill`, displayName: 'Write a program for Open Moves', type: 'application/agent-skills+md', url: `${origin}${skillPath}`, description: skillDescription,
        representativeQueries: ['write me a three day workout program I can open in Open Moves', 'make a mobility program for Open Moves and give me the link', 'Open Moves için haftada üç günlük program yaz'] },
      { identifier: `urn:air:${publisher}:exercise-list:dataset`, displayName: 'Open Moves exercise list', type: 'application/json', url: `${origin}/moves.json`, description: `${count} exercises with ids, equipment, muscles, descriptions and form cues in English and Turkish.`,
        representativeQueries: ['which exercises does Open Moves have', 'exercises in Open Moves that need no equipment', 'Open Moves hareket listesi'] },
    ],
  });
}

export const renderRobots = ({ origin }) => `User-agent: *
Content-Signal: search=yes, ai-input=yes, ai-train=yes
Allow: /

Sitemap: ${origin}/sitemap.xml
`;

/** Yayınlanan yol -> içerik. */
export function agentFiles({ origin, html }) {
  const count = JSON.parse(readFileSync(new URL('../public/moves.json', import.meta.url), 'utf8')).length, skill = renderSkill({ origin });
  return {
    'index.md': renderMarkdown({ origin, html }),
    'llms.txt': renderLlms({ origin, count }),
    'robots.txt': renderRobots({ origin }),
    [skillPath.slice(1)]: skill,
    '.well-known/agent-skills/index.json': renderSkillIndex({ skill }),
    '.well-known/ai-catalog.json': renderCatalog({ origin, count }),
  };
}
