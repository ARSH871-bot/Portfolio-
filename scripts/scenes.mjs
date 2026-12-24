// The drive through Auckland: one drawing per section, plus the ute. Colours come from assets/site.css.
const n = v => +v.toFixed(1);
const r = (x, y, w, h, c) => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" class="${c}"/>`;
const p = (d, c) => `<path d="${d}" class="${c}"/>`;
const c = (x, y, s, k) => `<circle cx="${x}" cy="${y}" r="${s}" class="${k}"/>`;
const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
const art = (name, side, body) => `<svg class="scene ${name}" viewBox="0 0 1440 300" preserveAspectRatio="${side}YMax slice" aria-hidden="true">${body}</svg>`;

const boat = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${p('M0 -52V0H-26Z', 'sail')}${p('M4 -44V0H30Z', 'sail')}${p('M-30 5H36L28 16H-22Z', 'hull')}</g>`;
const tree = (x, s, k = 'leaf') => `<g transform="translate(${x} 300) scale(${s})">${p('M-4 0V-40H4V0Z', 'trunk')}${c(0, -62, 30, k)}${c(-24, -48, 20, k)}${c(24, -50, 22, k)}${c(-10, -74, 4, 'bloom')}${c(12, -60, 4, 'bloom')}${c(-22, -52, 4, 'bloom')}${c(26, -46, 4, 'bloom')}${c(2, -46, 4, 'bloom')}</g>`;

function shop(x, w, h, colour, name) {
  const top = 300 - h, panes = Math.max(2, Math.round(w / 46)), gap = w / panes;
  return r(x, top, w, h, colour) + r(x - 4, top - 9, w + 8, 12, 'trim')
    + range(panes, i => r(x + gap * i + gap / 2 - 10, top + 20, 20, 30, 'pane'))
    + (name ? `<text x="${x + w / 2}" y="${300 - 70}" class="name">${name}</text>` : '')
    + range(Math.round(w / 14), i => r(x + (i * w) / Math.round(w / 14), 300 - 60, w / Math.round(w / 14) + .5, 16, i % 2 ? 'stripe' : 'stripe2'))
    + r(x + 10, 300 - 40, w - 48, 32, 'pane') + r(x + w - 32, 300 - 42, 22, 42, 'door');
}

function crane(x, s) {
  return `<g transform="translate(${x} 300) scale(${s})" class="crane">${p('M-34 0L-26 -150M34 0L26 -150M-31 -56H31M-28 -112H28M-31 -56L28 -112M-120 -150H150M0 -196L-120 -150M0 -196L150 -150M0 -196V-150M96 -150V-112', 'line')}${r(84, -112, 24, 11, 'box1')}${r(-30, -168, 34, 20, 'cab')}</g>`;
}

function villa(x, lit) {
  const w = lit ? 'lit' : 'unlit';
  return `<g transform="translate(${x} 300)">${r(0, -96, 210, 96, 'wall')}${p('M-16 -94L60 -150H168L226 -94Z', 'roof')}${p('M4 -94L48 -138L92 -94Z', 'gable')}${r(150, -170, 18, 34, 'roof')}
    ${r(22, -78, 52, 46, w)}${p('M48 -78V-32M22 -55H74', 'bar')}${r(104, -80, 30, 80, 'door')}${r(109, -74, 20, 18, w)}${r(150, -78, 42, 46, w)}${p('M171 -78V-32M150 -55H192', 'bar')}
    ${r(92, -92, 122, 7, 'gable')}${range(4, i => r(94 + i * 38, -88, 5, 88, 'gable'))}</g>`;
}

function tower(x, w, h, step, seed) {
  const cols = Math.floor((w - 8) / 14), rows = Math.floor((h - 14) / 18);
  return r(x, 300 - h, w, h, step % 2 ? 'block1' : 'block2') + range(cols * rows, i => ((i * 7 + seed * 13 + (i % 5) * 3) % 11 < 4 ? r(x + 8 + (i % cols) * 14, 300 - h + 12 + Math.floor(i / cols) * 18, 6, 9, 'lit') : ''));
}

const star = ([x, y, s]) => c(x, y, s, 'star');
const sky = [[90, 60, 1.6], [170, 24, 1.2], [260, 84, 1.8], [350, 30, 1.3], [470, 66, 1.5], [560, 20, 1.2], [880, 34, 1.5], [960, 88, 1.2], [1190, 96, 1.4], [1290, 28, 1.8], [1380, 74, 1.3]];
const matariki = [[1040, 40, 2.6], [1054, 30, 2.1], [1066, 42, 2.8], [1058, 54, 2], [1078, 56, 2.2], [1088, 36, 2.1], [1072, 26, 1.8], [1046, 58, 1.8], [1094, 50, 1.8]];

export const scenes = {
  // Morning: sails on the harbour, with Rangitoto behind.
  harbour: art('harbour', 'xMin', c(700, 128, 40, 'sun') + p('M20 262C210 246 330 204 420 186L436 174H462L474 180L490 174H512L530 186C620 204 740 246 930 262Z', 'far') + r(0, 258, 1440, 42, 'water')
    + range(16, i => r(40 + i * 91 + (i % 3) * 17, 268 + (i % 4) * 7, 34, 2.5, 'wave')) + boat(214, 262, .9) + boat(610, 256, .62) + boat(836, 264, 1.05) + boat(1240, 258, .7)),
  // Midday: a row of shops, one of them an op shop.
  shops: art('shops', 'xMin', tree(40, 1.05) + shop(92, 128, 132, 'paint1') + shop(228, 168, 156, 'paint2', 'OP SHOP') + shop(404, 116, 122, 'paint3') + shop(528, 146, 144, 'paint4') + tree(714, 1.2) + tree(1370, 1)),
  // Afternoon: the Harbour Bridge.
  bridge: art('bridge', 'xMax', c(560, 118, 44, 'sun') + p('M0 270C120 236 210 236 300 252C400 214 470 222 560 262H1440V300H0Z', 'far') + r(0, 268, 1440, 32, 'water')
    + `<g class="steel">${p('M640 262L790 222H1330L1440 236', 'deck')}${p('M860 222C930 136 1010 116 1064 116S1198 136 1268 222', 'arch')}${range(12, i => { const x = 894 + i * 31, t = Math.abs(x - 1064) / 204; return p(`M${x} 222V${(116 + 106 * t ** 2.1).toFixed(0)}`, 'thin'); })}${range(11, i => { const x = 894 + i * 31, t = Math.abs(x + 31 - 1064) / 204; return p(`M${x} 222L${x + 31} ${(116 + 106 * t ** 2.1).toFixed(0)}`, 'thin'); })}${[[860, 222], [1268, 222], [748, 234], [1376, 228]].map(([x, y]) => p(`M${x - 9} 300L${x - 5} ${y}H${x + 5}L${x + 9} 300Z`, 'pier')).join('')}</g>` + boat(700, 288, .6)),
  // Sunset: containers at the port.
  port: art('port', 'xMin', c(560, 236, 92, 'sun') + r(0, 276, 1440, 24, 'water') + p('M420 246H880L852 292H452Z', 'hull') + range(9, i => r(452 + i * 40, 222, 38, 24, `box${1 + ((i * 3 + 1) % 4)}`)) + range(6, i => r(512 + i * 40, 198, 38, 24, `box${1 + ((i * 5 + 2) % 4)}`)) + r(812, 186, 44, 60, 'cab')
    + crane(150, 1) + crane(352, .9) + range(7, i => r(20 + i * 56, 276, 54, 24, `box${1 + ((i * 3) % 4)}`)) + range(4, i => r(48 + i * 56, 252, 54, 24, `box${1 + ((i * 5 + 1) % 4)}`)) + r(76, 228, 54, 24, 'box3')),
  // Dusk: two households, side by side and separate.
  villas: art('villas', 'xMax', c(420, 74, 30, 'moon') + p('M380 300C560 240 650 196 740 190L772 200L806 190C920 200 1080 252 1240 300Z', 'far') + tree(716, 1.25) + villa(782, true) + villa(1086, false) + range(5, i => r(1010 + i * 15, 256, 9, 44, 'fence')) + r(1004, 266, 78, 6, 'fence') + tree(1384, 1.35)),
  // Night: the city, the Sky Tower and Matariki.
  city: art('city', 'xMid', sky.map(star).join('') + matariki.map(star).join('') + [[0, 70, 92], [64, 58, 130], [126, 84, 104], [214, 52, 158], [270, 90, 120], [364, 60, 176], [428, 80, 136], [512, 66, 190], [582, 54, 146], [800, 62, 168], [866, 86, 138], [956, 56, 184], [1016, 74, 124], [1094, 60, 152], [1158, 90, 112], [1252, 56, 140], [1312, 72, 98], [1388, 60, 118]].map(([x, w, h], i) => tower(x, w, h, i, i + 1)).join('')
    + `<g class="skytower">${p('M707 300L713 108H727L733 300Z', 'shaft')}${p('M690 118H750L744 98H696Z', 'pod')}${r(696, 90, 48, 8, 'lit')}${p('M700 90L710 74H730L740 90Z', 'pod')}${p('M715 74L718 14H722L725 74Z', 'shaft')}${c(720, 13, 3, 'beacon')}</g>`),
};

const ute = `<svg class="ute" viewBox="0 0 170 78" aria-hidden="true"><path class="beam" d="M160 42L330 22V78L160 54Z"/><path class="body" d="M6 34H72L84 10Q86 6 92 6H122Q128 6 131 11L143 32L160 37Q165 39 165 45V60H6Z"/><path class="glass" d="M91 13H107V32H82ZM113 13H121Q124 13 126 16L134 32H113Z"/><rect class="tray" x="4" y="30" width="72" height="8"/><path class="cone" d="M16 30L23 10H27L34 30ZM42 30L49 10H53L60 30Z"/><path class="band" d="M19 22H31L29.500 17H20.500ZM45 22H57L55.500 17H46.500Z"/><rect class="amber" x="98" y="0" width="14" height="6" rx="2"/><rect class="lamp" x="158" y="42" width="7" height="9" rx="2"/><rect class="brake" x="4" y="42" width="5" height="9" rx="1"/>${[36, 134].map(x => `<g class="wheel" style="transform-origin:${x}px 62px"><circle cx="${x}" cy="62" r="15"/><circle cx="${x}" cy="62" r="7.500" class="hub"/><path d="M${x} 55V69M${x - 7} 62H${x + 7}" class="spoke"/></g>`).join('')}</svg>`;
export const road = `<div class="road">${ute}</div>`;

export const jacket = `<svg class="jacket" viewBox="0 0 120 120" aria-hidden="true"><path class="hook" d="M60 20V14Q60 6 67 6T73 13"/><path class="cloth" d="M44 20Q60 30 76 20L98 32Q104 36 106 44L116 92L100 97L92 62V112H28V62L20 97L4 92L14 44Q16 36 22 32Z"/><path class="seam" d="M60 27V112M44 20L52 42L60 34L68 42L76 20M36 78H50M70 78H84"/></svg>`;
