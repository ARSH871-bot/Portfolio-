// Checks the built site the way a visitor would meet it. Usage: node scripts/test.mjs [folder]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { OUT, PAGES, CV_FILE, OG_FILE, site } from './build.mjs';
import { launch, serve } from './chrome.mjs';

const dir = path.resolve(process.argv[2] ?? OUT);
const base = new URL(site.url).pathname;
const read = f => fs.readFileSync(path.join(dir, f), 'utf8');
const axe = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
let passed = 0;
const failures = [];
const test = async (name, fn) => {
  try { await fn(); passed++; } catch (e) { failures.push(`${name}\n    ${e.message}`); }
};
const equal = (actual, expected, what = 'value') => {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error(`${what}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
};

// Files
await test('every internal link, anchor and file exists', () => {
  const missing = [];
  for (const page of PAGES) for (const [, ref] of read(page).matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (/^(https:|mailto:|data:)/.test(ref)) continue;
    const url = new URL(ref, `https://x${base}${page}`);
    const file = url.pathname.startsWith(base) ? url.pathname.slice(base.length) || 'index.html' : null;
    if (!file || !fs.existsSync(path.join(dir, file))) missing.push(`${page}: ${ref}`);
    else if (url.hash && !read(file).includes(`id="${url.hash.slice(1)}"`)) missing.push(`${page}: ${ref}`);
  }
  equal(missing, [], 'missing');
});
await test('no phone number, address, ID number, certificate scan or old CV is published', () => {
  const text = PAGES.map(read).join() + JSON.stringify(site);
  equal(text.match(/\+64[\s\d]{6,}|\b0\d{1,2}[\s-]\d{3}[\s-]\d{3,4}\b|\d+\w?\s[A-Z][\w\s]{2,25}\b(?:Avenue|Street|Road)\b/g), null, 'private details');
  equal(text.match(/\b(?:MS)?\d{9,}\b|date of birth|student id/gi), null, 'ID numbers');
  equal(fs.readdirSync(dir, { recursive: true }).filter(f => f.toLowerCase().endsWith('.pdf')), [CV_FILE], 'PDFs');
});
await test('the CV is at most two pages', () => {
  const pages = fs.readFileSync(path.join(dir, CV_FILE), 'latin1').match(/\/Type\s*\/Page\b/g)?.length ?? 0;
  if (pages < 1 || pages > 2) throw new Error(`${pages} pages`);
});
await test('the social image is a 1200 by 630 PNG', () => {
  const b = fs.readFileSync(path.join(dir, OG_FILE));
  equal([b.toString('latin1', 1, 4), b.readUInt32BE(16), b.readUInt32BE(20)], ['PNG', 1200, 630], 'image');
});
await test('the sitemap lists every page', () => equal((read('sitemap.xml').match(/<loc>/g) ?? []).length, PAGES.length - 1, 'pages'));
await test('structured data is valid JSON', () => {
  for (const page of PAGES) for (const [, json] of read(page).matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)) JSON.parse(json);
});

// Browser
const server = await serve(dir, base), chrome = await launch();
const home = server.origin + base;
const fill = `for (const [n, v] of [['from_name', 'Jane Smith'], ['reply_to', 'jane@company.co.nz'], ['message', 'Hello Arsh']]) document.forms[0].elements[n].value = v;`;
const send = `document.forms[0].requestSubmit(); new Promise(r => { const t = setInterval(() => { if (document.querySelector('.result').textContent) { clearInterval(t); r(); } }, 30); setTimeout(r, 5000); }).then(() => ({ result: document.querySelector('.result').textContent, message: document.forms[0].elements.message.value, disabled: document.forms[0].querySelector('button').disabled }))`;
const jobs = [];
for (const page of PAGES) for (const dark of [false, true]) jobs.push(test(`${page} ${dark ? 'dark' : 'light'}: accessible, no errors, nothing loaded from other sites`, async () => {
  const t = await chrome.open(home + page, { dark });
  await t.evaluate(axe + ';1');
  equal(await t.evaluate(`axe.run(document, { resultTypes: ['violations'] }).then(r => r.violations.map(v => v.id + ' ' + v.nodes.map(n => n.target).join(' ')))`), [], 'accessibility problems');
  equal(t.problems, [], 'browser errors');
  equal(t.requests.filter(u => !u.startsWith(server.origin) && !u.startsWith('data:')), [], 'outside requests');
}));
for (const page of PAGES) for (const width of [320, 375, 768, 1280]) jobs.push(test(`${page} fits a ${width}px screen`, async () => {
  const t = await chrome.open(home + page, { width, height: 800, mobile: width < 700 });
  equal(await t.evaluate(`({ layout: innerWidth, page: document.documentElement.scrollWidth <= innerWidth, hiddenLinks: [...document.querySelectorAll('a:not(.skip),button')].filter(e => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth || !r.width; }).length })`), { layout: width, page: true, hiddenLinks: 0 }, 'layout');
}));
jobs.push(
  test('missing addresses show a styled 404 page that links home', async () => {
    const t = await chrome.open(home + 'old/deep/link');
    equal(await t.evaluate(`getComputedStyle(document.body).fontFamily.split(',')[0]`), 'Overpass', 'font');
    equal((await fetch(await t.evaluate(`document.querySelector('.button').href`))).status, 200, 'home link');
  }),
  test('the keyboard reaches every link and Enter opens it', async () => {
    const t = await chrome.open(home);
    await t.press('Tab', 9);
    equal(await t.evaluate('document.activeElement.className'), 'skip', 'first stop');
    const total = await t.evaluate(`[...document.querySelectorAll('a,button,input:not([tabindex="-1"]),textarea')].length`);
    const seen = new Set();
    for (let i = 0; i < total; i++) {
      seen.add(await t.evaluate(`[...document.querySelectorAll('*')].indexOf(document.activeElement)`));
      await t.press('Tab', 9);
    }
    equal(seen.size, total, 'stops');
    await t.evaluate(`document.querySelector('a[href="${PAGES[1]}"]').focus()`);
    await t.press('Enter', 13, '\r');
    await new Promise(r => setTimeout(r, 700));
    equal(await t.evaluate('location.pathname'), base + PAGES[1], 'opened');
  }),
  test('an empty form explains each problem and moves to the first', async () => {
    const t = await chrome.open(home);
    equal(await t.evaluate(`document.forms[0].requestSubmit(); ({ errors: [...document.querySelectorAll('.error')].filter(e => e.textContent).length, focus: document.activeElement.name })`), { errors: 3, focus: 'from_name' });
  }),
  test('a sent message is confirmed and the form can be used again', async () => {
    const mock = { status: 200 };
    const t = await chrome.open(home, { mock });
    equal(await t.evaluate(fill + send), { result: "Message sent. I'll reply by email.", message: '', disabled: false });
    equal(mock.received.template_params, { from_name: 'Jane Smith', reply_to: 'jane@company.co.nz', message: 'Hello Arsh' }, 'sent');
    equal([mock.received.service_id, mock.received.template_id, mock.received.user_id], [site.form.serviceId, site.form.templateId, site.form.publicKey], 'account');
  }),
  test('a failed message keeps the text and offers the email address', async () => {
    const t = await chrome.open(home, { mock: { status: 500 } });
    const r = await t.evaluate(fill + send);
    equal([r.message, r.disabled, r.result.includes(site.person.email)], ['Hello Arsh', false, true]);
  }),
  test('reduced motion turns the animation off', async () => {
    const name = `getComputedStyle(document.querySelector('.bar')).animationName`;
    const [still, moving] = await Promise.all([chrome.open(home), chrome.open(home, { reduce: false })]);
    equal([await still.evaluate(name), await moving.evaluate(name)], ['none', 'grow']);
  }),
);
await Promise.all(jobs);
await chrome.close();
server.close();

console.log(`${passed} passed, ${failures.length} failed`);
failures.forEach(f => console.log(`\nFAILED ${f}`));
const age = Math.round((Date.now() - new Date(site.updated)) / 864e5);
if (age > 90) console.log(`\nNote: "updated" in content/site.json is ${age} days old.`);
for (const c of site.certifications.filter(c => c.expires)) {
  const days = Math.round((new Date(c.expires) - Date.now()) / 864e5);
  if (days < 180) console.log(`\nNote: ${c.title} ${days < 0 ? 'has expired. Remove it or renew it.' : `expires in ${days} days.`}`);
}
process.exitCode = failures.length ? 1 : 0;
