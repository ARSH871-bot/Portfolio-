// The Stop/Go signs. Each one is a small copy of a real check; assets/site.js makes them work.
import { jacket } from './scenes.mjs';

const corners = r => [[-.414, -1], [.414, -1], [1, -.414], [1, .414], [.414, 1], [-.414, 1], [-1, .414], [-1, -.414]].map(([x, y]) => `${(100 + x * r).toFixed(1)},${(100 + y * r).toFixed(1)}`).join(' ');
const face = (name, word) => `<svg class="${name}" viewBox="0 0 200 200"><polygon points="${corners(98)}" class="rim"/><polygon points="${corners(88)}"/><text x="100" y="124">${word}</text></svg>`;
export const paddle = `<div class="paddle" aria-hidden="true">${face('stop', 'STOP')}${face('go', 'GO')}</div>`;

const sign = (name, state, title, controls, verdict, why) => `<div class="sign" data-demo="${name}" data-state="${state}">
  ${paddle}
  <div class="plate" role="group" aria-labelledby="${name}-title">
    <p class="plate-title" id="${name}-title">${title}</p>
    ${controls}
    <p class="verdict" role="status"><b>${verdict}</b> <span>${why}</span></p>
  </div>
</div>`;

const rule = (id, code, meaning) => `<li data-rule="${id}"><div><code>${code}</code><span>${meaning}</span></div><button type="button" aria-label="Move up: ${meaning}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 16V4M4 10l6-6 6 6"/></svg></button></li>`;
const toggle = (id, label) => `<label class="switch"><input type="checkbox" name="${id}"><span>${label}</span></label>`;

export const demos = {
  checkout: sign('checkout', 'stop', 'Try to pay less for this jacket', `
    <div class="rail">${jacket}<p class="tag" aria-hidden="true"><span class="asked">$1</span></p></div>
    <input type="range" min="1" max="120" value="1" aria-label="Price your browser sends, in dollars">
    <dl class="prices"><div><dt>Your browser says</dt><dd class="asked">$1</dd></div><div><dt>The server charges</dt><dd>$120</dd></div></dl>`,
    'Nice try.', 'The server ignores your price and looks up its own.'),

  firewall: sign('firewall', 'go', 'Get this request blocked', `
    <p class="packet">An unencrypted web request is heading for the internal server. The first rule that matches it wins.</p>
    <ol class="rules">
      ${rule('dns', 'permit udp any any eq 53', 'Allow name lookups')}
      ${rule('all', 'permit ip any any', 'Allow everything')}
      ${rule('web', 'deny tcp any host 10.20.0.5 eq 80', 'Block unencrypted web traffic')}
    </ol>`,
    'It got through.', 'Rule 2 allows everything, so rule 3 never runs. Move it up.'),

  deploy: sign('deploy', 'stop', 'Get this container deployed', `
    <pre class="yaml"><code><span data-line="image">image: job-tracker:latest</span>
<span data-line="root">runAsNonRoot: false</span>
<span data-line="limits">resources: {}</span></code></pre>
    <div class="switches">${toggle('image', 'Pin the version')}${toggle('root', 'Run without root')}${toggle('limits', 'Declare CPU and memory')}</div>`,
    'Refused.', 'The latest tag can change without notice. Use a version. (2 more problems)'),

  tenants: sign('tenants', 'go', 'Keep one customer’s scores private', `
    <pre class="yaml"><code>SELECT team, player, score
FROM standing;</code></pre>
    <p class="packet">Team Kauri runs this. Somebody forgot to filter it by team.</p>
    <fieldset class="roles"><legend>Run it as</legend>
      <label><input type="radio" name="role" value="superuser" checked><span>Superuser</span></label>
      <label><input type="radio" name="role" value="restricted"><span>Restricted role</span></label>
    </fieldset>
    <table><thead><tr><th scope="col">Team</th><th scope="col">Player</th><th scope="col">Score</th></tr></thead>
      <tbody><tr><td>Kauri</td><td>Mere</td><td>18</td></tr><tr><td>Kauri</td><td>Tom</td><td>15</td></tr><tr class="other"><td>Rata</td><td>Priya</td><td>19</td></tr><tr class="other"><td>Rata</td><td>Sam</td><td>12</td></tr></tbody></table>`,
    'Everything leaked.', 'PostgreSQL skips its row rules for a superuser, so Kauri can see Rata’s scores.'),
};
