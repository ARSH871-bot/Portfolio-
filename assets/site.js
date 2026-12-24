const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const pause = ms => new Promise(done => setTimeout(done, ms));

// Turns a sign to Stop or Go and says why.
function judge(sign, state, verdict, why) {
  sign.dataset.state = state;
  const [b, span] = sign.querySelector('.verdict').children;
  if (b.textContent !== verdict) b.textContent = verdict;
  if (span.textContent !== why) span.textContent = why;
}

const demos = {
  // Preloved: the server prices the cart from its own database.
  checkout(sign) {
    const slider = sign.querySelector('input'), asked = sign.querySelectorAll('.asked');
    const update = () => {
      const price = +slider.value;
      asked.forEach(el => (el.textContent = `$${price}`));
      slider.style.setProperty('--at', `${((price - 1) / 119) * 100}%`);
      if (price === 120) judge(sign, 'go', 'Go ahead.', 'That’s the price in the database.');
      else judge(sign, 'stop', 'Nice try.', 'The server ignores your price and looks up its own.');
    };
    let touched = false;
    ['pointerdown', 'keydown', 'focus'].forEach(e => slider.addEventListener(e, () => (touched = true)));
    slider.addEventListener('input', update);
    if (calm || !sign.closest('.hero')) return update();
    // Plays once: a fair price goes through, then someone drags it down.
    (async () => {
      slider.value = 120; update();
      await pause(1100);
      for (let p = 120; p > 1 && !touched; p -= 3) { slider.value = p; update(); await pause(16); }
      if (!touched) { slider.value = 1; update(); }
    })();
  },

  // Netwise: a firewall uses the first rule that matches.
  firewall(sign) {
    const list = sign.querySelector('.rules');
    const update = () => {
      const order = [...list.children].map(li => li.dataset.rule);
      [...list.children].forEach((li, i) => (li.querySelector('button').disabled = i === 0));
      const all = order.indexOf('all') + 1, web = order.indexOf('web') + 1;
      [...list.children].forEach((li, i) => li.classList.toggle('decides', i + 1 === Math.min(all, web)));
      if (web < all) judge(sign, 'stop', 'Blocked.', `Rule ${web} now catches it before rule ${all} lets everything in.`);
      else judge(sign, 'go', 'It got through.', `Rule ${all} allows everything, so rule ${web} never runs. Move it up.`);
    };
    list.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      const row = button.closest('li'), above = row.previousElementSibling;
      const before = [row, above].map(el => el.getBoundingClientRect().top);
      above.before(row);
      if (!calm) [row, above].forEach((el, i) => el.animate([{ transform: `translateY(${before[i] - el.getBoundingClientRect().top}px)` }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' }));
      update();
      (button.disabled ? above.querySelector('button') : button).focus();
    });
    update();
  },

  // EKS platform: messages are the ones the real Kyverno policies return.
  deploy(sign) {
    const rules = {
      image: ['image: job-tracker:latest', 'image: job-tracker:0.1.1', 'The latest tag can change without notice. Use a version.'],
      root: ['runAsNonRoot: false', 'runAsNonRoot: true', 'Set runAsNonRoot to true for the Pod or for every container.'],
      limits: ['resources: {}', 'resources: { requests: …, limits: … }', 'CPU and memory requests and a memory limit are required for every container.'],
    };
    const update = () => {
      const problems = [];
      for (const [name, [bad, good, message]] of Object.entries(rules)) {
        const fixed = sign.querySelector(`[name=${name}]`).checked, line = sign.querySelector(`[data-line=${name}]`);
        line.textContent = fixed ? good : bad;
        line.classList.toggle('fixed', fixed);
        if (!fixed) problems.push(message);
      }
      const more = problems.length - 1;
      if (problems.length) judge(sign, 'stop', 'Refused.', problems[0] + (more ? ` (${more} more problem${more > 1 ? 's' : ''})` : ''));
      else judge(sign, 'go', 'Deployed.', 'It meets every rule, so the cluster lets it in.');
    };
    sign.addEventListener('change', update);
    update();
  },

  // QuizForge: row-level security, with and without a role that can skip it.
  tenants(sign) {
    const update = () => {
      const safe = sign.querySelector('[value=restricted]').checked;
      sign.querySelectorAll('.other').forEach(row => (row.hidden = safe));
      if (safe) judge(sign, 'stop', 'Contained.', 'This role can’t skip the rules. Rata’s scores never leave the database.');
      else judge(sign, 'go', 'Everything leaked.', 'PostgreSQL skips its row rules for a superuser, so Kauri can see Rata’s scores.');
    };
    sign.addEventListener('change', update);
    update();
  },
};
document.querySelectorAll('[data-demo]').forEach(sign => demos[sign.dataset.demo](sign));

const form = document.getElementById('contact-form');
if (form) {
  form.hidden = false; // the form needs JavaScript; the email link works without it
  const sign = document.querySelector('.contact .sign');
  const button = form.querySelector('button');
  const result = form.querySelector('.result');
  const rules = {
    from_name: v => v.trim() ? '' : 'Enter your name.',
    reply_to: v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? '' : 'Enter an email address like name@company.co.nz.',
    message: v => v.trim() ? '' : 'Write a message.',
  };
  const fields = Object.keys(rules).map(name => form.elements[name]);
  const check = field => {
    const problem = rules[field.name](field.value);
    document.getElementById(field.id + '-error').textContent = problem;
    field.setAttribute('aria-invalid', String(Boolean(problem)));
    return !problem;
  };
  const face = () => (sign.dataset.state = fields.some(f => f.getAttribute('aria-invalid') === 'true') ? 'stop' : 'go');
  fields.forEach(f => f.addEventListener('input', () => { if (f.getAttribute('aria-invalid') === 'true') { check(f); face(); } }));

  form.addEventListener('submit', async event => {
    event.preventDefault();
    result.textContent = '';
    if (form.elements.website.value) return; // only bots fill this in
    const bad = fields.filter(f => !check(f));
    face();
    if (bad.length) return bad[0].focus();

    button.disabled = true;
    button.textContent = 'Sending';
    try {
      const response = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          service_id: form.dataset.service,
          template_id: form.dataset.template,
          user_id: form.dataset.key,
          template_params: Object.fromEntries(fields.map(f => [f.name, f.value.trim()])),
        }),
      });
      if (!response.ok) throw new Error(response.status);
      form.reset();
      result.textContent = "Message sent. I'll reply by email.";
    } catch {
      sign.dataset.state = 'stop';
      result.textContent = `Your message didn't send, but it's still here. Try again, or email ${form.dataset.email}.`;
    } finally {
      button.disabled = false;
      button.textContent = 'Send message';
    }
  });
}
