import { copyFile, cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { renderPage, renderProgram, renderReturn } from '../src/page.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
/** Paylaşılan adres. axon-fit.vercel.app da açık kalır: telefondaki uygulama ve eski program linkleri onu kullanır. */
const origin = new URL(process.env.SITE_URL || (process.env.VERCEL ? 'https://openmoves.vercel.app' : 'http://localhost:4173')).origin;

export async function buildSite(output = join(root, 'dist')) {
  await rm(output, { recursive: true, force: true });
  await mkdir(output, { recursive: true });
  await cp(join(root, 'public'), output, { recursive: true });
  await writeFile(join(output, 'index.html'), renderPage({ origin }));
  await mkdir(join(output, 'convex'), { recursive: true });
  await writeFile(join(output, 'convex', 'index.html'), renderReturn());
  await mkdir(join(output, 'p'), { recursive: true });
  await writeFile(join(output, 'p', 'index.html'), renderProgram());
  for (const file of ['site.css', 'site.js', 'cihaz.js', 'program.mjs', 'program-page.mjs', 'qrcode.mjs']) await copyFile(join(root, 'src', file), join(output, file));
  await writeFile(join(output, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
  await writeFile(join(output, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${origin}/</loc></url></urlset>`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await buildSite();
