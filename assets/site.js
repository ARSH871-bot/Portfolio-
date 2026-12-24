const form = document.getElementById('contact-form');
if (form) {
  form.hidden = false; // the form needs JavaScript; the email link works without it
  const button = form.querySelector('button');
  const result = form.querySelector('.result');
  const rules = {
    from_name: v => v.trim() ? '' : 'Enter your name.',
    reply_to: v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? '' : 'Enter an email address like name@company.co.nz.',
    message: v => v.trim() ? '' : 'Write a message.',
  };
  const check = field => {
    const problem = rules[field.name](field.value);
    document.getElementById(field.id + '-error').textContent = problem;
    field.setAttribute('aria-invalid', String(Boolean(problem)));
    return !problem;
  };
  const fields = Object.keys(rules).map(name => form.elements[name]);
  fields.forEach(f => f.addEventListener('input', () => f.getAttribute('aria-invalid') === 'true' && check(f)));

  form.addEventListener('submit', async event => {
    event.preventDefault();
    result.textContent = '';
    if (form.elements.website.value) return; // only bots fill this in
    const bad = fields.filter(f => !check(f));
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
      result.textContent = `Your message didn't send, but it's still here. Try again, or email ${form.dataset.email}.`;
    } finally {
      button.disabled = false;
      button.textContent = 'Send message';
    }
  });
}
