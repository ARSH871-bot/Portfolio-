// Drives an installed Chrome or Edge directly, so the project needs no browser download.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const PLACES = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.pdf': 'application/pdf', '.xml': 'application/xml', '.txt': 'text/plain' };

// Behaves like GitHub Pages: serves dir under basePath, and 404.html for anything missing.
export async function serve(dir, basePath) {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0]);
    let file = url.startsWith(basePath) ? path.join(dir, url.slice(basePath.length) || 'index.html') : '';
    const found = file && fs.existsSync(file) && fs.statSync(file).isFile();
    if (!found) file = path.join(dir, '404.html');
    res.writeHead(found ? 200 : 404, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
    res.end(fs.readFileSync(file));
  });
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  return { origin: `http://127.0.0.1:${server.address().port}`, close: () => server.close() };
}

export async function launch() {
  const exe = PLACES.find(f => f && fs.existsSync(f));
  if (!exe) throw new Error('Chrome or Edge was not found. Set CHROME_PATH to its location.');
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'portfolio-chrome-'));
  const child = spawn(exe, ['--headless=new', '--remote-debugging-port=0', '--no-first-run', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', ...(process.env.CI ? ['--no-sandbox'] : []), `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const address = await new Promise((done, fail) => {
    let text = '';
    const timer = setTimeout(() => fail(new Error('Chrome did not start: ' + text)), 20000);
    child.stderr.on('data', d => { const m = (text += d).match(/ws:\/\/\S+/); if (m) { clearTimeout(timer); done(m[0]); } });
  });
  const socket = new WebSocket(address);
  await new Promise(done => (socket.onopen = done));
  let id = 0;
  const waiting = new Map(), listeners = [];
  socket.onmessage = m => {
    const d = JSON.parse(m.data);
    if (d.id) { const w = waiting.get(d.id); waiting.delete(d.id); d.error ? w.fail(new Error(d.error.message)) : w.done(d.result); }
    else listeners.forEach(l => l(d));
  };
  const call = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    const n = ++id;
    const timer = setTimeout(() => { waiting.delete(n); reject(new Error(`${method} took longer than 20 seconds`)); }, 20000);
    waiting.set(n, { done: v => { clearTimeout(timer); resolve(v); }, fail: e => { clearTimeout(timer); reject(e); } });
    socket.send(JSON.stringify({ id: n, method, params, sessionId }));
  });

  async function open(url, { width = 1280, height = 800, mobile = false, dark = false, reduce = true, mock, before } = {}) {
    const { targetId } = await call('Target.createTarget', { url: 'about:blank', newWindow: true }); // background tabs are never painted
    const { sessionId } = await call('Target.attachToTarget', { targetId, flatten: true });
    const send = (m, params) => call(m, params, sessionId);
    const problems = [], requests = [];
    let loaded;
    const ready = new Promise(done => (loaded = done));
    listeners.push(e => {
      if (e.sessionId !== sessionId) return;
      if (e.method === 'Page.loadEventFired') loaded();
      if (e.method === 'Runtime.exceptionThrown') problems.push(e.params.exceptionDetails.exception?.description ?? 'exception');
      if (e.method === 'Log.entryAdded' && e.params.entry.level === 'error') problems.push(`${e.params.entry.text} ${e.params.entry.url ?? ''}`);
      if (e.method === 'Network.requestWillBeSent') requests.push(e.params.request.url);
      if (e.method === 'Fetch.requestPaused') {
        const { requestId, request } = e.params;
        send('Fetch.fulfillRequest', { requestId, responseCode: request.method === 'OPTIONS' ? 200 : mock.status, responseHeaders: ['Origin', 'Headers', 'Methods'].map(n => ({ name: `Access-Control-Allow-${n}`, value: n === 'Headers' ? 'content-type' : '*' })), body: btoa('OK') });
        if (request.method === 'POST') mock.received = JSON.parse(request.postData);
      }
    });
    await Promise.all(['Page', 'Runtime', 'Network', 'Log'].map(d => send(`${d}.enable`)));
    if (mock) await send('Fetch.enable', { patterns: [{ urlPattern: '*api.emailjs.com*' }] });
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }, { name: 'prefers-reduced-motion', value: reduce ? 'reduce' : 'no-preference' }] });
    if (before) await send('Page.addScriptToEvaluateOnNewDocument', { source: before });
    await send('Page.navigate', { url });
    await ready;
    const evaluate = async expression => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    };
    await evaluate('document.fonts.ready.then(() => 1)');
    const press = async (key, code, text) => {
      await send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', key, code: key, windowsVirtualKeyCode: code, text });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: code });
    };
    const screenshot = async (file, full = false) => {
      const clip = full ? { x: 0, y: 0, width, height: await evaluate('document.documentElement.scrollHeight'), scale: 1 } : undefined;
      fs.writeFileSync(file, Buffer.from((await send('Page.captureScreenshot', { format: 'png', clip, captureBeyondViewport: full })).data, 'base64'));
    };
    return { send, evaluate, press, screenshot, problems, requests };
  }
  const close = async () => {
    const gone = new Promise(done => child.once('exit', done));
    await call('Browser.close').catch(() => {});
    await gone;
    try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* the temp folder is cleared by the system */ }
  };
  return { open, close };
}
