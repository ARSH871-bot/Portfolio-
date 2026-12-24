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
const sign = (t, name) => t.evaluate(`(s => [s.dataset.state, s.querySelector('.verdict b').textContent])(document.querySelector('[data-demo=${name}]'))`);
// A sign is tested only while its project is on the site.
const shown = name => { const on = read('index.html').includes(`data-demo="${name}"`); if (!on) console.log(`Not on the site, so not tested: ${name} sign`); return on; };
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
  equal(await t.evaluate(`({ layout: innerWidth, page: document.documentElement.scrollWidth <= innerWidth, hiddenLinks: [...document.querySelectorAll('a:not(.skip),button')].filter(e => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth || !r.width; }).length, overlap: document.querySelector('.top').getBoundingClientRect().bottom > document.querySelector('h1').getBoundingClientRect().top })`), { layout: width, page: true, hiddenLinks: 0, overlap: false }, 'layout');
}));
jobs.push(
  test('missing addresses show a styled 404 page that links home', async () => {
    const t = await chrome.open(home + 'old/deep/link');
    equal(await t.evaluate(`getComputedStyle(document.body).fontFamily.split(',')[0]`), 'Overpass', 'font');
    equal((await fetch(await t.evaluate(`document.querySelector('.button').href`))).status, 200, 'home link');
  }),
  test('the keyboard reaches every control and Enter opens links', async () => {
    const t = await chrome.open(home);
    await t.press('Tab', 9);
    equal(await t.evaluate('document.activeElement.className'), 'skip', 'first stop');
    const total = await t.evaluate(`[...document.querySelectorAll('a,button:enabled,input:not([tabindex="-1"]):not([type=radio]:not(:checked)),textarea')].length`);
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
  test('checkout sign: only the real price gets through', async () => {
    const t = await chrome.open(home);
    equal(await sign(t, 'checkout'), ['stop', 'Nice try.'], 'at $1');
    await t.evaluate(`document.querySelector('[type=range]').focus()`);
    await t.press('End', 35);
    equal(await sign(t, 'checkout'), ['go', 'Go ahead.'], 'at $120');
    await t.press('ArrowLeft', 37);
    equal(await sign(t, 'checkout'), ['stop', 'Nice try.'], 'at $119');
  }),
  shown('firewall') && test('firewall sign: the first matching rule decides, in every order', async () => {
    const t = await chrome.open(home);
    const click = rule => t.evaluate(`document.querySelector('[data-rule=${rule}] button').click()`);
    equal(await sign(t, 'firewall'), ['go', 'It got through.'], 'start');
    await click('web');
    equal(await sign(t, 'firewall'), ['stop', 'Blocked.'], 'block above allow');
    equal(await t.evaluate(`document.querySelector('[data-demo=firewall] .verdict span').textContent`), 'Rule 2 now catches it before rule 3 lets everything in.', 'reason');
    await click('web');
    equal(await t.evaluate(`document.activeElement.matches('button:enabled')`), true, 'focus kept');
    await click('all'); await click('all');
    equal(await sign(t, 'firewall'), ['go', 'It got through.'], 'allow back on top');
  }),
  shown('deploy') && test('deploy sign: every rule must be met', async () => {
    const t = await chrome.open(home);
    const flip = name => t.evaluate(`document.querySelector('[data-demo=deploy] [name=${name}]').click()`);
    await flip('image'); await flip('limits');
    equal(await sign(t, 'deploy'), ['stop', 'Refused.'], 'two of three');
    await flip('root');
    equal(await sign(t, 'deploy'), ['go', 'Deployed.'], 'all three');
  }),
  shown('tenants') && test('tenants sign: the restricted role hides other customers', async () => {
    const t = await chrome.open(home);
    const rows = `[...document.querySelectorAll('[data-demo=tenants] tbody tr')].filter(r => r.offsetHeight).length`;
    equal([await sign(t, 'tenants'), await t.evaluate(rows)], [['go', 'Everything leaked.'], 4], 'superuser');
    await t.evaluate(`document.querySelector('[value=restricted]').click()`);
    equal([await sign(t, 'tenants'), await t.evaluate(rows)], [['stop', 'Contained.'], 2], 'restricted');
  }),
  test('the opening plays once and stops when a visitor takes over', async () => {
    // Records every change from the start, so a slow computer can't miss one.
    const record = `document.addEventListener('DOMContentLoaded', () => {
      const s = document.querySelector('[data-demo=checkout]');
      window.seen = [s.dataset.state];
      new MutationObserver(() => seen.at(-1) !== s.dataset.state && seen.push(s.dataset.state)).observe(s, { attributeFilter: ['data-state'] });
    });`;
    const grabSlider = `document.addEventListener('DOMContentLoaded', () => document.querySelector('[type=range]').focus());`;
    const [watch, grab] = await Promise.all([
      chrome.open(home, { reduce: false, before: record }),
      chrome.open(home, { reduce: false, before: record + grabSlider }),
    ]);
    const finished = `new Promise(done => { const t = setInterval(() => { if (document.querySelector('[type=range]').value === '1') { clearInterval(t); done(true); } }, 50); setTimeout(() => done(false), 10000); })`;
    equal(await watch.evaluate(finished), true, 'finishes');
    await new Promise(r => setTimeout(r, 1500));
    equal(await watch.evaluate('seen'), ['go', 'stop'], 'plays once');
    equal(await grab.evaluate('seen'), ['go'], 'left alone');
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
  test('the first screen shows the whole opening scene', async () => {
    const t = await chrome.open(home);
    equal(await t.evaluate(`document.querySelector('.hero .road').getBoundingClientRect().bottom <= innerHeight`), true);
  }),
  test('drawings never sit behind text', async () => {
    // How far down each drawing its tallest part starts.
    const tops = { harbour: .56, shops: .44, bridge: .37, port: .34, villas: .43 };
    for (const width of [960, 1280, 1920, 2560]) {
      const t = await chrome.open(home, { width, height: 900 });
      equal(await t.evaluate(`[...document.querySelectorAll('.hero,.project')].filter(s => {
        const words = [...s.querySelector('.words').children].at(-1).getBoundingClientRect(), art = s.querySelector('.scene'), scene = art.getBoundingClientRect();
        return words.bottom > scene.top + scene.height * ${JSON.stringify(tops)}[art.classList[1]];
      }).map(s => s.id || 'hero')`), [], `at ${width}px`);
    }
  }),
  test('the ute drives as you scroll, and stays parked for reduced motion', async () => {
    const at = `document.querySelector('.hero .ute').getBoundingClientRect().left`;
    const down = `document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, 400); new Promise(r => setTimeout(r, 300))`;
    const [moving, still] = await Promise.all([chrome.open(home, { reduce: false }), chrome.open(home)]);
    const before = [await moving.evaluate(at), await still.evaluate(at)];
    await moving.evaluate(down); await still.evaluate(down);
    equal([await moving.evaluate(at) > before[0] + 50, await still.evaluate(at) === before[1]], [true, true]);
  }),
  test('reduced motion turns movement off', async () => {
    const t = await chrome.open(home);
    equal(await t.evaluate(`getComputedStyle(document.querySelector('.paddle')).transitionDuration`), '0s');
  }),
  test('the contact sign shows Stop until the form is right', async () => {
    const t = await chrome.open(home, { mock: { status: 200 } });
    const face = `document.querySelector('.contact .sign').dataset.state`;
    await t.evaluate(`document.forms[0].requestSubmit()`);
    equal(await t.evaluate(face), 'stop', 'empty');
    await t.evaluate(fill + send);
    equal(await t.evaluate(face), 'go', 'sent');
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
