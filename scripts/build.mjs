import { copyFile, cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { agentFiles } from '../src/agent-files.mjs';
import { renderAsk, renderPage, renderProgram, renderReturn } from '../src/page.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
/** Paylaşılan adres. axon-fit.vercel.app da açık kalır: telefondaki uygulama ve eski program linkleri onu kullanır. */
const origin = new URL(process.env.SITE_URL || (process.env.VERCEL ? 'https://openmoves.vercel.app' : 'http://localhost:4173')).origin;

export async function buildSite(output = join(root, 'dist')) {
  await rm(output, { recursive: true, force: true });
  await mkdir(output, { recursive: true });
  await cp(join(root, 'public'), output, { recursive: true });
  const html = renderPage({ origin });
  await writeFile(join(output, 'index.html'), html);
  for (const [file, content] of Object.entries(agentFiles({ origin, html }))) { await mkdir(dirname(join(output, file)), { recursive: true }); await writeFile(join(output, file), content); }
  await mkdir(join(output, 'convex'), { recursive: true });
  await writeFile(join(output, 'convex', 'index.html'), renderReturn());
  await mkdir(join(output, 'p'), { recursive: true });
  await writeFile(join(output, 'p', 'index.html'), renderProgram());
  await mkdir(join(output, 'ask'), { recursive: true });
  await writeFile(join(output, 'ask', 'index.html'), renderAsk());
  for (const file of ['ask.mjs', 'ask-page.mjs', 'program.css', 'cihaz.js', 'program.mjs', 'program-page.mjs', 'qrcode.mjs', 'agent-tools.mjs']) await copyFile(join(root, 'src', file), join(output, file));
  await writeFile(join(output, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${origin}/</loc></url></urlset>`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await buildSite();
