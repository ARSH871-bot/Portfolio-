// Plays the site in Safari's engine, Firefox and Chrome, and looks at what is really drawn.
import { chromium, devices, firefox, webkit } from 'playwright';
import { OUT, site } from './build.mjs';
import { serve } from './chrome.mjs';

const base = new URL(site.url).pathname;
const server = await serve(OUT, base);
const failures = [];
let passed = 0;

// Compares two pictures inside the page and returns the share of pixels that clearly differ.
const difference = (page, a, b) => page.evaluate(async pictures => {
  const [one, two] = await Promise.all(pictures.map(async src => {
    const img = Object.assign(new Image(), { src: `data:image/png;base64,${src}` });
    await img.decode();
    const canvas = Object.assign(document.createElement('canvas'), { width: 100, height: 100 });
    const pen = canvas.getContext('2d');
    pen.drawImage(img, 0, 0, 100, 100);
    return pen.getImageData(0, 0, 100, 100).data;
  }));
  let off = 0;
  for (let i = 0; i < one.length; i += 4) if (Math.abs(one[i] - two[i]) + Math.abs(one[i + 1] - two[i + 1]) + Math.abs(one[i + 2] - two[i + 2]) > 150) off++;
  return off / 10000;
}, [a, b].map(p => p.toString('base64')));

async function play(name, engine, options, launchOptions) {
  const browser = await engine.launch(launchOptions);
  const check = async (what, fn) => { try { await fn(); passed++; } catch (e) { failures.push(`${name}: ${what}\n    ${e.message.split('\n')[0]}`); } };
  const equal = (actual, expected) => { if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error(`expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`); };
  try {
    const context = await browser.newContext(options);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(server.origin + base);
    await page.waitForFunction(() => document.querySelector('.hero input').value === '1', null, { timeout: 15000 });
    await page.waitForTimeout(1200);

    await check('the sign is on the first screen', async () => equal(await page.evaluate(() => document.querySelector('.paddle').getBoundingClientRect().top < innerHeight - 40), true));

    // The word on each sign must look exactly like the same drawing laid flat: right face, not mirrored.
    const looksLike = async (demo, state) => {
      const sign = page.locator(`[data-demo=${demo}]`);
      equal(await sign.getAttribute('data-state'), state);
      await page.waitForTimeout(1000);
      const box = await sign.locator('.paddle').evaluate((el, face) => {
        const flat = el.querySelector(`.${face}`).cloneNode(true), holder = document.createElement('div');
        holder.className = 'paddle'; holder.id = 'flat';
        holder.style.cssText = `position:fixed;left:0;top:0;z-index:99;width:${el.offsetWidth}px;height:${el.offsetWidth}px;transform:none;background:#888`;
        flat.style.cssText = 'transform:none;opacity:1;filter:none';
        holder.append(flat);
        el.scrollIntoView({ block: 'center', behavior: 'instant' });
        document.body.append(holder);
        const r = el.getBoundingClientRect(), pad = r.width * .16;
        return { inset: pad, x: r.x + pad, y: r.y + pad, size: r.width - 2 * pad };
      }, state);
      const flat = await page.screenshot({ clip: { x: box.inset, y: box.inset, width: box.size, height: box.size } });
      await page.evaluate(() => document.getElementById('flat').remove());
      const real = await page.screenshot({ clip: { x: box.x, y: box.y, width: box.size, height: box.size } });
      const off = await difference(page, real, flat);
      if (off > .06) throw new Error(`the ${state} sign is drawn wrong (${Math.round(off * 100)}% of it differs)`);
    };
    const shown = async name => (await page.locator(`[data-demo=${name}]`).count()) > 0; // hidden projects have no sign
    await check('the opening ends on a readable STOP', () => looksLike('checkout', 'stop'));
    await page.locator('.hero input[type=range]').focus();
    await page.keyboard.press('End');
    await check('the full price turns it to a readable GO', () => looksLike('checkout', 'go'));
    if (await shown('firewall')) await page.locator('[data-rule=web] button').click();
    if (await shown('firewall')) await check('moving the rule up blocks the request', () => looksLike('firewall', 'stop'));
    if (await shown('deploy')) for (const rule of ['image', 'root', 'limits']) await page.locator(`[data-demo=deploy] [name=${rule}]`).click();
    if (await shown('deploy')) await check('fixing all three lets the container in', () => looksLike('deploy', 'go'));
    if (await shown('tenants')) await page.locator('[data-demo=tenants] label').nth(1).click();
    if (await shown('tenants')) await check('the restricted role contains the leak', () => looksLike('tenants', 'stop'));
    await page.locator('#contact-form button').click();
    await check('an empty form explains three problems', async () => equal(await page.evaluate(() => [...document.querySelectorAll('.error')].filter(e => e.textContent).length), 3));
    await check('nothing is wider than the screen', async () => equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true));
    await check('no script errors', async () => equal(errors, []));
  } catch (e) { failures.push(`${name}: could not finish\n    ${e.message.split('\n')[0]}`); }
  await browser.close();
}

await Promise.all([
  play('iPhone', webkit, devices['iPhone 13']),
  play('Safari', webkit, { viewport: { width: 1280, height: 800 } }),
  play('Firefox', firefox, { viewport: { width: 1280, height: 800 } }),
  play('Chrome', chromium, { viewport: { width: 1280, height: 800 } }, { channel: 'chrome' }),
]);
server.close();
console.log(`${passed} passed, ${failures.length} failed`);
failures.forEach(f => console.log(`\nFAILED ${f}`));
process.exitCode = failures.length ? 1 : 0;
