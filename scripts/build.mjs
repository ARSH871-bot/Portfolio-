// Turns content/site.json into every page. Only what lands in _site/ is published.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { demos, paddle } from './demos.mjs';
import { road, scenes } from './scenes.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const OUT = path.join(ROOT, '_site');
export const CV_FILE = 'Arsh-Vhora-CV.pdf';
export const OG_FILE = 'og-image.png';
export const site = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/site.json'), 'utf8'));
const p = site.person;
// "hidden": true keeps a project's words in the file but off the site and the CV.
export const projects = site.projects.filter(x => !x.hidden);
const moreProjects = site.moreProjects.filter(x => !x.hidden);

export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]).replaceAll("'", '’');
const each = (list, fn) => (list ?? []).map(fn).join('\n');
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const month = ym => `${MONTHS[+ym.slice(5, 7) - 1]} ${ym.slice(0, 4)}`;
export const dates = (x, now = 'now') => {
  const sameYear = x.end?.slice(0, 4) === x.start.slice(0, 4);
  return `${sameYear ? month(x.start).slice(0, -5) : month(x.start)} to ${x.end ? month(x.end) : now}`;
};
export const certLine = c => `${c.issuer}, ${c.detail}, ${month(c.earned)}`;
const ld = data => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;

const ICON = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200'%3E%3Cg stroke-linejoin='round' stroke-width='8'%3E%3Cpath d='M61 5h78l56 56v78l-56 56H61L5 139V61z' fill='%23fff' stroke='%23fff'/%3E%3Cpath d='M66 18h68l48 48v68l-48 48H66l-48-48V66z' fill='%23c4122f'/%3E%3C/g%3E%3Cpath d='M58 146l42-96 42 96M74 116h52' fill='none' stroke='%23fff' stroke-width='20'/%3E%3C/svg%3E";
const CSP = "default-src 'none'; style-src 'self'; style-src-attr 'unsafe-inline'; script-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self' https://api.emailjs.com; base-uri 'none'; form-action 'none'";

function page({ file, title, description, body, data, base = '', index = true, time = 'harbour' }) {
  const url = site.url + (file === 'index.html' ? '' : file), home = base || './';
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
<meta property="og:image:alt" content="${esc(`A stop sign next to the words: ${site.headline}`)}">
<meta name="twitter:card" content="summary_large_image">` : '<meta name="robots" content="noindex">'}
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#cde3f6">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#16283a">
<link rel="icon" href="${ICON}">
<link rel="preload" href="${base}assets/overpass.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${base}assets/site.css">
${data ? ld(data) : ''}
<script src="${base}assets/site.js" defer></script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="top ${time}-time"><div class="wrap">
  <a class="home" href="${home}">${esc(p.name)}</a>
  <nav aria-label="Main"><ul>
    <li><a href="${home}#work">Work</a></li>
    <li><a href="${home}#experience">Experience</a></li>
    <li><a href="${home}#contact">Contact</a></li>
  </ul></nav>
</div></header>
<main id="main">
${body}
</main>
<footer><div class="wrap">${esc(p.name)}, ${esc(p.city)}. Last updated ${month(site.updated)}.</div></footer>
</body>
</html>
`.replace(/\n{2,}/g, '\n');
}

const paragraphs = list => each(list, t => `<p>${esc(t)}</p>`);
const image = i => `<img src="${i.src}" width="${i.width}" height="${i.height}" alt="${esc(i.alt)}" loading="lazy">`;

const project = x => `<article class="project ${x.scene}-time" id="${x.id}"><div class="wrap">
  <div class="words">
    <h2>${esc(x.title)}</h2>
    <p>${esc(x.pitch)}</p>
    ${paragraphs(x.proof)}
    <p class="soft">Built with ${esc(x.stack.join(', '))}.</p>
    <div class="links">
      ${x.caseStudy ? `<a href="${x.caseStudy.file}">${esc(x.caseStudy.link)}</a>` : ''}
      ${each(x.links, l => `<a href="${esc(l.url)}">${esc(l.label)}</a>`)}
    </div>
  </div>
  ${x.demo ? demos[x.demo] : `<div class="billboard">${image(x.image)}</div>`}
</div>${scenes[x.scene]}${road}</article>`;

const row = (when, title, text) => `<li><h3>${title}</h3>${when ? `<span class="when">${when}</span>` : ''}<p>${text}</p></li>`;
const link = (url, text) => url ? `<a href="${esc(url)}">${esc(text)}</a>` : esc(text);

const field = (id, name, label, attrs, tag = 'input') => `<div>
  <label for="${id}">${label}</label>
  <${tag} id="${id}" name="${name}" ${attrs} required aria-describedby="${id}-error">${tag === 'textarea' ? '</textarea>' : ''}
  <p class="error" id="${id}-error"></p>
</div>`;

const degree = site.education[0];
const featured = projects.filter(x => x.featured);
const others = projects.filter(x => !x.featured);
const hasMore = others.length + moreProjects.length > 0;
const skills = `<h2>Skills</h2><dl class="rows">${each(site.skills, s => `<div><dt>${esc(s.group)}</dt><dd>${esc(s.items.join(', '))}</dd></div>`)}</dl>`;
const home = () => page({
  file: 'index.html',
  title: `${p.name}, ${p.jobTitle.toLowerCase()} in Auckland`,
  description: site.searchDescription,
  data: {
    '@context': 'https://schema.org', '@type': 'Person', name: p.name, url: site.url, email: p.email, jobTitle: p.jobTitle,
    description: site.searchDescription,
    address: { '@type': 'PostalAddress', addressLocality: 'Auckland', addressCountry: 'NZ' },
    [degree.end ? 'alumniOf' : 'affiliation']: { '@type': 'CollegeOrUniversity', name: degree.org },
    hasCredential: [
      ...(degree.end ? [{ '@type': 'EducationalOccupationalCredential', credentialCategory: 'degree', name: degree.title, recognizedBy: { '@type': 'Organization', name: degree.org } }] : []),
      ...site.certifications.map(c => ({ '@type': 'EducationalOccupationalCredential', credentialCategory: 'certification', name: c.title, recognizedBy: { '@type': 'Organization', name: c.issuer }, ...(c.url && { url: c.url }) })),
    ],
    worksFor: site.experience.filter(e => !e.end).map(e => ({ '@type': 'Organization', name: e.org })),
    knowsAbout: site.skills.slice(0, 3).flatMap(s => s.items), sameAs: [p.github, p.linkedin],
  },
  body: `<section class="hero"><div class="wrap">
  <div class="words">
    <h1>${esc(site.headline)}</h1>
    <p>${esc(site.intro)}</p>
    <p><b>${esc(site.lookingFor)}</b></p>
    <div class="actions">
      <a class="button" href="#contact">Contact me</a>
      <a class="button plain" href="${CV_FILE}">Read my CV (PDF)</a>
    </div>
  </div>
  ${demos.checkout}
</div>${scenes.harbour}${road}</section>
<section id="work" aria-label="Work">
${project(featured[0])}
${featured.length > 1 ? `<div class="dare ${featured[1].scene}-time"><div class="wrap"><h2>Go on, try the others</h2><p>${esc(site.workIntro)}</p></div></div>
${each(featured.slice(1), project)}` : ''}
</section>
<section class="record" id="experience" aria-labelledby="experience-title"><div class="wrap">
  <h2 id="experience-title">Behind the signs</h2>
  <p class="lead">${esc(site.recordIntro)}</p>
  <div class="halves">
    <div><h2>Experience</h2><ul class="rows">
${each(site.experience, e => row(dates(e), `${esc(e.role)}, ${esc(e.org)}`, esc(e.short)))}
    </ul></div>
    <div><h2>Qualifications</h2><ul class="rows">
${row(dates(degree), esc(degree.title), `${esc(degree.org)}. ${esc(degree.note ?? '')}`)}
${each(Object.entries(Object.groupBy(site.certifications, c => c.issuer)), ([issuer, list]) => `<li><h3>${esc(issuer)} certification${list.length > 1 ? 's' : ''}</h3><ul class="certs">${each(list, c => `<li>${link(c.url, c.title)} <span>${month(c.earned).replace(/^(\w{3})\w*/, '$1')}</span></li>`)}</ul></li>`)}
    </ul>${hasMore ? '' : skills}</div>
    ${hasMore ? `<div><h2>More projects</h2><ul class="rows">
${each(others, x => row('', link(x.caseStudy?.file ?? x.links[0]?.url, x.title), esc(x.summary)))}
${each(moreProjects, m => row('', link(m.url, m.title), esc(m.text)))}
    </ul></div>
    <div>${skills}</div>` : ''}
  </div>
</div>${scenes.city}${road}</section>
<section class="contact" id="contact" aria-labelledby="contact-title"><div class="wrap">
  <div class="words">
    <h2 id="contact-title">Go ahead, say hello</h2>
    <p>Email <a href="mailto:${p.email}">${p.email}</a>, or find me on <a href="${p.linkedin}">LinkedIn</a> and <a href="${p.github}">GitHub</a>. ${esc(site.workRights)}</p>
    <p>${esc(site.contactNote)}</p>
    <form id="contact-form" hidden novalidate data-service="${site.form.serviceId}" data-template="${site.form.templateId}" data-key="${site.form.publicKey}" data-email="${p.email}">
      ${field('name', 'from_name', 'Your name', 'autocomplete="name"')}
      ${field('email', 'reply_to', 'Your email', 'type="email" autocomplete="email"')}
      ${field('message', 'message', 'Message', 'rows="5"', 'textarea')}
      <div class="trap" aria-hidden="true"><label for="website">Leave this empty</label><input id="website" name="website" tabindex="-1" autocomplete="off"></div>
      <div><button class="button" type="submit">Send message</button></div>
      <p class="result" role="status"></p>
    </form>
  </div>
  <div class="sign" data-state="go">${paddle}</div>
</div></section>`,
});

const study = x => page({
  time: x.scene, file: x.caseStudy.file, title: `${x.caseStudy.title} | ${p.name}`, description: x.caseStudy.description,
  data: { '@context': 'https://schema.org', '@type': 'Article', headline: x.caseStudy.title, description: x.caseStudy.description, url: site.url + x.caseStudy.file, dateModified: site.updated, author: { '@type': 'Person', name: p.name, url: site.url } },
  body: `<article>
<header class="study-top ${x.scene}-time"><div class="wrap"><h1>${esc(x.caseStudy.title)}</h1><p>${esc(x.caseStudy.description)}</p></div>${scenes[x.scene]}${road}</header>
<div class="wrap prose">
${each(x.caseStudy.sections, s => `<section><h2>${esc(s.heading)}</h2>
${paragraphs(s.text)}
${s.steps ? `<ol>${each(s.steps, t => `<li>${esc(t)}</li>`)}</ol>` : ''}${s.list ? `<ul>${each(s.list, t => `<li>${esc(t)}</li>`)}</ul>` : ''}${s.code ? `<pre class="yaml"><code>${s.code.replace(/</g, '&lt;')}</code></pre>` : ''}
${paragraphs(s.after)}${s.demo ? `<div class="stage">${demos[s.demo]}</div>` : ''}${s.image ? image(s.image) : ''}</section>`)}
  <div class="actions">
    ${each(x.links, l => `<a class="button" href="${esc(l.url)}">${esc(l.label)}</a>`)}
    <a class="button plain" href="./#work">See my other work</a>
  </div>
</div></article>`,
});

// GitHub Pages serves 404.html at any depth, so its links must be absolute.
const notFound = () => page({
  file: '404.html', title: `Page not found | ${p.name}`, description: 'This page does not exist.', index: false, base: new URL(site.url).pathname,
  body: `<div class="hero"><div class="wrap"><div class="words"><h1>Stop. No road here.</h1><p>The link may be old or mistyped.</p><div class="actions"><a class="button" href="${new URL(site.url).pathname}">Go to the home page</a></div></div><div class="sign" data-state="stop">${paddle}</div></div>${scenes.harbour}${road}</div>`,
});

export const studies = projects.filter(x => x.caseStudy);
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
