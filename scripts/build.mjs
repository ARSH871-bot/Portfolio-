// Turns content/site.json into every page. Only what lands in _site/ is published.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const OUT = path.join(ROOT, '_site');
export const CV_FILE = 'Arsh-Vhora-CV.pdf';
export const OG_FILE = 'og-image.png';
export const site = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/site.json'), 'utf8'));
const p = site.person;

export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const each = (list, fn) => (list ?? []).map(fn).join('\n');
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const month = ym => `${MONTHS[+ym.slice(5, 7) - 1]} ${ym.slice(0, 4)}`;
export const dates = (x, now = 'now', show = month) => {
  const sameYear = x.end?.slice(0, 4) === x.start.slice(0, 4);
  return `${sameYear ? show(x.start).slice(0, -5) : show(x.start)} to ${x.end ? show(x.end) : now}`;
};
export const certLine = c => `${c.issuer}, ${c.detail}, ${month(c.earned)}`;
const shortMonth = ym => month(ym).replace(/^(\w{3})\w*/, '$1');
const ld = data => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;

const ICON = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%230a5c45'/%3E%3Crect x='5' y='5' width='54' height='54' rx='10' fill='none' stroke='%23fff' stroke-width='3'/%3E%3Cpath d='M19 47 32 17l13 30M24 37h16' fill='none' stroke='%23fff' stroke-width='6'/%3E%3C/svg%3E";
const CSP = "default-src 'none'; style-src 'self'; style-src-attr 'unsafe-inline'; script-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self' https://api.emailjs.com; base-uri 'none'; form-action 'none'";

function page({ file, title, description, body, data, base = '', index = true, script = false }) {
  const url = site.url + (file === 'index.html' ? '' : file);
  return `<!DOCTYPE html>
<!-- Generated from content/site.json by scripts/build.mjs. Edit that file, not this one. -->
<html lang="en-NZ">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${index ? `<link rel="canonical" href="${url}">
<meta property="og:type" content="${file === 'index.html' ? 'website' : 'article'}">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${site.url}${OG_FILE}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(`${p.name}, ${p.jobTitle.toLowerCase()} in Auckland`)}">
<meta name="twitter:card" content="summary_large_image">` : '<meta name="robots" content="noindex">'}
<meta name="theme-color" content="#0a5c45">
<link rel="icon" href="${ICON}">
<link rel="preload" href="${base}assets/overpass.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${base}assets/site.css">
${data ? ld(data) : ''}
${script ? `<script src="${base}assets/site.js" defer></script>` : ''}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="wrap top">
  <a class="home" href="${base || './'}">${esc(p.name)}</a>
  <nav aria-label="Main">
    <ul>
      <li><a href="${base || './'}#projects">Projects</a></li>
      <li><a href="${base || './'}#experience">Experience</a></li>
      <li><a href="${base || './'}#qualifications">Qualifications</a></li>
      <li><a href="${base || './'}#skills">Skills</a></li>
      <li><a href="${base || './'}#contact">Contact</a></li>
    </ul>
  </nav>
</header>
<main id="main" class="wrap">
${body}
</main>
<footer><div class="wrap">${esc(p.name)}, ${esc(p.city)}. Last updated ${month(site.updated)}.</div></footer>
</body>
</html>
`.replace(/\n{2,}/g, '\n');
}

function roster() {
  const items = [
    ...site.experience.map(e => ({ ...e, name: e.role })),
    ...site.education.filter(e => e.onRoster).map(e => ({ ...e, name: e.rosterTitle ?? e.title, org: e.short ?? e.org, kind: 'study' })),
  ].sort((a, b) => b.start.localeCompare(a.start));
  const at = ym => +ym.slice(0, 4) * 12 + +ym.slice(5, 7) - 1;
  const firstYear = Math.min(...items.map(i => +i.start.slice(0, 4)));
  const from = firstYear * 12, to = at(site.updated) + 1;
  const pc = m => +(((m - from) / (to - from)) * 100).toFixed(2);
  const years = [];
  for (let y = firstYear; y * 12 < to; y++) years.push(y);
  return `<section class="roster" aria-labelledby="roster-title"><div>
  <h2 id="roster-title">What I've been doing since ${firstYear}</h2>
  <ol>
${each(items, i => {
    const left = pc(at(i.start)), right = pc(i.end ? at(i.end) + 1 : to);
    return `    <li><div><b>${esc(i.name)}</b><span>${esc(i.org)}, ${dates(i, 'now', shortMonth)}</span></div><div class="track" aria-hidden="true"><i class="bar ${i.kind}" style="left:${left}%;width:${+(right - left).toFixed(2)}%"></i></div></li>`;
  })}
  </ol>
  <div class="years" aria-hidden="true"><div>${years.map(y => `<span style="left:${pc(y * 12)}%">${y}</span>`).join('')}</div></div>
</div></section>`;
}

const image = i => i ? `<img src="${i.src}" width="${i.width}" height="${i.height}" alt="${esc(i.alt)}" loading="lazy">` : '';

const project = x => `<article class="project" id="${x.id}">
  <h3>${esc(x.title)}</h3>
  <p class="role">${esc(x.role)}</p>
  <p>${esc(x.summary)}</p>
  <ul class="ticks">${each(x.points, t => `<li>${esc(t)}</li>`)}</ul>
  <p class="stack-list">Built with ${esc(x.stack.join(', '))}.</p>
  <div class="links">
    ${x.caseStudy ? `<a href="${x.caseStudy.file}">How ${esc(x.title)} works</a>` : ''}
    ${each(x.links, l => `<a href="${esc(l.url)}">${esc(l.label)}<span class="soft"> (${esc(new URL(l.url).hostname)})</span></a>`)}
    ${x.codeNote ? `<span class="soft">${esc(x.codeNote)}</span>` : ''}
  </div>
  ${image(x.image)}
</article>`;

const field = (id, name, label, attrs, tag = 'input') => `<div>
  <label for="${id}">${label}</label>
  <${tag} id="${id}" name="${name}" ${attrs} required aria-describedby="${id}-error">${tag === 'textarea' ? '</textarea>' : ''}
  <p class="error" id="${id}-error"></p>
</div>`;

const home = () => page({
  file: 'index.html',
  title: `${p.name}, ${p.jobTitle.toLowerCase()} in Auckland`,
  description: site.searchDescription,
  script: true,
  data: {
    '@context': 'https://schema.org', '@type': 'Person', name: p.name, url: site.url, email: p.email, jobTitle: p.jobTitle,
    description: site.searchDescription,
    address: { '@type': 'PostalAddress', addressLocality: 'Auckland', addressCountry: 'NZ' },
    [site.education[0].end ? 'alumniOf' : 'affiliation']: { '@type': 'CollegeOrUniversity', name: site.education[0].org },
    hasCredential: [
      ...site.education.filter(e => e.onRoster && e.end).map(e => ({ '@type': 'EducationalOccupationalCredential', credentialCategory: 'degree', name: e.title, recognizedBy: { '@type': 'Organization', name: e.org } })),
      ...site.certifications.map(c => ({ '@type': 'EducationalOccupationalCredential', credentialCategory: 'certification', name: c.title, recognizedBy: { '@type': 'Organization', name: c.issuer }, ...(c.url && { url: c.url }) })),
    ],
    worksFor: site.experience.filter(e => !e.end).map(e => ({ '@type': 'Organization', name: e.org })),
    knowsAbout: site.skills.slice(0, 3).flatMap(s => s.items), sameAs: [p.github, p.linkedin],
  },
  body: `<section class="intro">
  <h1>${esc(site.headline).replace(/\S+-\S+/g, '<span class="keep">$&</span>')}</h1>
  <p>${esc(site.intro)}</p>
  <p>${esc(site.lookingFor)}</p>
  <div class="actions">
    <a class="button" href="#contact">Contact me</a>
    <a class="button plain" href="${CV_FILE}">Read my CV (PDF)</a>
  </div>
</section>
${roster()}
<section class="band" id="projects" aria-labelledby="projects-title">
  <h2 id="projects-title">Projects</h2>
  <div class="stack">
${each(site.projects, project)}
    <div>
      <h3>More on GitHub</h3>
      <ul class="more">${each(site.moreProjects, m => `<li><a href="${esc(m.url)}">${esc(m.title)}</a><p>${esc(m.text)}</p></li>`)}</ul>
    </div>
  </div>
</section>
<section class="band" id="experience" aria-labelledby="experience-title">
  <h2 id="experience-title">Experience</h2>
  <div class="stack">
${each(site.experience, e => `<article class="job"><h3>${esc(e.role)}, ${esc(e.org)}</h3><p>${dates(e)}, ${esc(e.place)}</p><ul class="ticks">${each(e.points, t => `<li>${esc(t)}</li>`)}</ul></article>`)}
  </div>
</section>
<section class="band" id="qualifications" aria-labelledby="qualifications-title">
  <h2 id="qualifications-title">Qualifications</h2>
  <div class="stack">
${each(site.education.filter(e => e.onRoster), e => `<article class="job"><h3>${esc(e.title)}</h3><p>${dates(e)}, ${esc(e.org)}</p>${e.note ? `<p class="note">${esc(e.note)}</p>` : ''}</article>`)}
    <div>
      <h3>Certifications</h3>
      <ul class="more">${each(site.certifications, c => `<li><b>${c.url ? `<a href="${esc(c.url)}">${esc(c.title)}</a>` : esc(c.title)}</b><p class="soft">${esc(certLine(c))}</p></li>`)}</ul>
    </div>
  </div>
</section>
<section class="band" id="skills" aria-labelledby="skills-title">
  <h2 id="skills-title">Skills</h2>
  <dl class="skills">${each(site.skills, s => `<div><dt>${esc(s.group)}</dt><dd>${esc(s.items.join(', '))}</dd></div>`)}</dl>
</section>
<section class="band" id="contact" aria-labelledby="contact-title">
  <h2 id="contact-title">Contact</h2>
  <div>
    <p>Email <a href="mailto:${p.email}">${p.email}</a>, or find me on <a href="${p.linkedin}">LinkedIn</a> and <a href="${p.github}">GitHub</a>.</p>
    <p>${esc(site.workRights)}</p>
    <p class="soft">${esc(site.contactNote)}</p>
    <form id="contact-form" hidden novalidate data-service="${site.form.serviceId}" data-template="${site.form.templateId}" data-key="${site.form.publicKey}" data-email="${p.email}">
      ${field('name', 'from_name', 'Your name', 'autocomplete="name"')}
      ${field('email', 'reply_to', 'Your email', 'type="email" autocomplete="email"')}
      ${field('message', 'message', 'Message', 'rows="5"', 'textarea')}
      <div class="trap" aria-hidden="true"><label for="website">Leave this empty</label><input id="website" name="website" tabindex="-1" autocomplete="off"></div>
      <div><button class="button" type="submit">Send message</button></div>
      <p class="result" role="status"></p>
    </form>
  </div>
</section>`,
});

const study = x => page({
  file: x.caseStudy.file, title: `${x.caseStudy.title} | ${p.name}`, description: x.caseStudy.description,
  data: { '@context': 'https://schema.org', '@type': 'Article', headline: x.caseStudy.title, description: x.caseStudy.description, url: site.url + x.caseStudy.file, dateModified: site.updated, author: { '@type': 'Person', name: p.name, url: site.url } },
  body: `<article class="prose">
  <h1>${esc(x.caseStudy.title)}</h1>
  <p class="soft">Built with ${esc(x.stack.join(', '))}.</p>
  ${image(x.image).replace(' loading="lazy"', '')}
${each(x.caseStudy.sections, s => `<section><h2>${esc(s.heading)}</h2>
${each(s.text, t => `<p>${esc(t)}</p>`)}
${s.steps ? `<ol>${each(s.steps, t => `<li>${esc(t)}</li>`)}</ol>` : ''}${s.list ? `<ul class="ticks">${each(s.list, t => `<li>${esc(t)}</li>`)}</ul>` : ''}</section>`)}
  <div class="actions">
    ${each(x.links, l => `<a class="button" href="${esc(l.url)}">${esc(l.label)}</a>`)}
    <a class="button plain" href="./#projects">See my other projects</a>
  </div>
</article>`,
});

// GitHub Pages serves 404.html at any depth, so its links must be absolute.
const notFound = () => page({
  file: '404.html', title: `Page not found | ${p.name}`, description: 'This page does not exist.', index: false, base: new URL(site.url).pathname,
  body: `<div class="prose"><h1>There's no page at this address</h1><p>The link may be old or mistyped.</p><div class="actions"><a class="button" href="${new URL(site.url).pathname}">Go to the home page</a></div></div>`,
});

export const studies = site.projects.filter(x => x.caseStudy);
export const PAGES = ['index.html', ...studies.map(x => x.caseStudy.file), '404.html'];

const outputs = {
  'index.html': home(),
  ...Object.fromEntries(studies.map(x => [x.caseStudy.file, study(x)])),
  '404.html': notFound(),
  'robots.txt': `User-agent: *\nAllow: /\n\nSitemap: ${site.url}sitemap.xml\n`,
  'sitemap.xml': `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${PAGES.filter(f => f !== '404.html').map(f => `  <url><loc>${site.url}${f === 'index.html' ? '' : f}</loc><lastmod>${site.updated}</lastmod></url>`).join('\n')}\n</urlset>\n`,
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT);
  for (const [f, text] of Object.entries(outputs)) fs.writeFileSync(path.join(OUT, f), text);
  fs.cpSync(path.join(ROOT, 'assets'), path.join(OUT, 'assets'), { recursive: true });
  console.log(`Built ${Object.keys(outputs).length} files.`);
}
