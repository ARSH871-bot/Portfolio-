import { OUT, site } from './build.mjs';
import { serve } from './chrome.mjs';
const base = new URL(site.url).pathname;
const { origin } = await serve(OUT, base);
console.log(`Open ${origin}${base} (Ctrl+C to stop)`);
