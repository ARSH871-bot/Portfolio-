// Makes the CV (PDF) and the social preview image from content/site.json.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, OUT, CV_FILE, OG_FILE, site, esc, dates, certLine } from './build.mjs';
import { launch, serve } from './chrome.mjs';

const p = site.person;
const font = '@font-face{font-family:Overpass;src:url(assets/overpass.woff2);font-weight:100 900}*{box-sizing:border-box;margin:0;padding:0}';
const list = (items, fn) => items.map(fn).join('');
const short = u => u.replace(/^https:\/\/(www\.)?/, '');

const cv = `<!DOCTYPE html><html lang="en-NZ"><meta charset="UTF-8"><title>${esc(p.name)} CV</title><style>${font}
@page{size:A4;margin:15mm 17mm}
body{font:400 9.6pt/1.42 Overpass;color:#10221c;font-kerning:none;word-spacing:.06em} /* tight kerning made CV scanners read REST API as one word */
h1{font-size:23pt;font-weight:850;letter-spacing:-.02em;line-height:1.1}
h2{font-size:12.5pt;font-weight:800;color:#0a5c45;margin:12pt 0 4pt;break-after:avoid}
h3{font-size:10.4pt;font-weight:800;break-after:avoid}
a{color:#0a5c45}.soft{color:#48594f}section>div{margin-top:6.5pt;break-inside:avoid}
ul{padding-left:12pt;margin-top:1.5pt}.contact{margin:4pt 0 7pt}</style>
<h1>${esc(p.cvName)}</h1>
<p class="contact">${esc(p.city)}, <a href="mailto:${p.email}">${p.email}</a><br><a href="${site.url}">${short(site.url)}</a>, <a href="${p.github}">${short(p.github)}</a>, <a href="${p.linkedin}">${short(p.linkedin)}</a></p>
<p>${esc(site.cvSummary)} ${esc(site.workRights)}</p>
<section><h2>Experience</h2>${list(site.experience, e => `<div><h3>${esc(e.role)}, ${esc(e.org)}</h3><p class="soft">${dates(e, 'present')}, ${esc(e.place)}</p><ul>${list(e.points, t => `<li>${esc(t)}</li>`)}</ul></div>`)}</section>
<section><h2>Education</h2>${list(site.education, e => `<div><h3>${esc(e.title)}</h3><p class="soft">${esc(e.org)}, ${dates(e, 'present')}</p>${e.note ? `<p>${esc(e.note)}</p>` : ''}</div>`)}</section>
<section><h2>Certifications</h2>${list(site.certifications, c => `<p><b>${esc(c.title)}</b>, ${esc(certLine(c))}</p>`)}</section>
<section><h2>Projects</h2>${list(site.projects, x => `<div><h3>${esc(x.title)}</h3><p class="soft">${esc(x.role)} Built with ${esc(x.stack.join(', '))}.</p><p>${esc(x.summary)}</p><ul>${list(x.points, t => `<li>${esc(t)}</li>`)}</ul>${x.links[0] ? `<p><a href="${x.links[0].url}">${short(x.links[0].url)}</a></p>` : ''}</div>`)}</section>
<section><h2>Skills</h2>${list(site.skills, s => `<p><b>${esc(s.group)}:</b> ${esc(s.items.join(', '))}</p>`)}</section>
<section><h2>References</h2><p>${esc(site.cvReferences)}</p></section></html>`;

const og = `<!DOCTYPE html><html><meta charset="UTF-8"><style>${font}
body{width:1200px;height:630px;background:#0a5c45;padding:22px;font-family:Overpass;color:#fff}
div{height:100%;border:8px solid #fff;border-radius:34px;padding:64px 68px;display:flex;flex-direction:column;justify-content:space-between}
h1{font-size:128px;font-weight:850;letter-spacing:-.04em;line-height:1}p{font-size:46px;font-weight:600;line-height:1.25}</style>
<div><h1>${esc(p.name)}</h1><p>${esc(p.jobTitle)}<br>${esc(p.city)}</p></div></html>`;

const work = path.join(ROOT, '.render');
fs.mkdirSync(work, { recursive: true });
fs.cpSync(path.join(ROOT, 'assets'), path.join(work, 'assets'), { recursive: true });
fs.writeFileSync(path.join(work, 'cv.html'), cv);
fs.writeFileSync(path.join(work, 'og.html'), og);
fs.writeFileSync(path.join(work, '404.html'), '');
const server = await serve(work, '/');
const chrome = await launch();
try {
  await Promise.all([
    chrome.open(server.origin + '/cv.html').then(async t => {
      const { data } = await t.send('Page.printToPDF', { preferCSSPageSize: true, printBackground: true, generateTaggedPDF: true });
      fs.writeFileSync(path.join(OUT, CV_FILE), Buffer.from(data, 'base64'));
    }),
    chrome.open(server.origin + '/og.html', { width: 1200, height: 630 }).then(t => t.screenshot(path.join(OUT, OG_FILE))),
  ]);
} finally { await chrome.close(); server.close(); fs.rmSync(work, { recursive: true, force: true }); }
console.log(`Made ${CV_FILE} and ${OG_FILE}.`);
