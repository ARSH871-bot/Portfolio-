// Checks that links to other websites still work. Kept apart from the tests, because other sites can fail at any time.
import fs from 'node:fs';
import path from 'node:path';
import { OUT, PAGES, site } from './build.mjs';
const urls = new Set(PAGES.flatMap(f => [...fs.readFileSync(path.join(OUT, f), 'utf8').matchAll(/<a [^>]*href="(https:[^"]+)"/g)].map(m => m[1])));
let broken = 0;
await Promise.all([...urls].map(async url => {
  let status;
  try { status = (await fetch(url, { signal: AbortSignal.timeout(20000) })).status; } catch (e) { status = e.cause?.code ?? e.name; }
  if (url === site.person.linkedin) return console.log(`skip  ${url} (LinkedIn blocks automated checks; open it yourself)`);
  if (status !== 200) broken++;
  console.log(`${status === 200 ? 'ok   ' : 'BROKEN'} ${url} ${status}`);
}));
process.exitCode = broken ? 1 : 0;
