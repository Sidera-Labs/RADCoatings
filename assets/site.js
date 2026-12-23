// Shared by all four samples: quote forms and video behavior.
{
  const PHONE = '+14804686068';

  // Quote forms have no server in these samples. Submitting writes a text message
  // the visitor can open in their messaging app or copy.
  const compose = form => {
    const lines = [...form.querySelectorAll('[data-line]')].map(el => {
      if (el.type === 'radio' && !el.checked) return '';
      const v = el.value.trim();
      return v ? `${el.dataset.line}: ${v}` : '';
    }).filter(Boolean);
    return ['Hi RÄD Coatings, I\'d like a quote.', ...lines].join('\n');
  };

  for (const form of document.querySelectorAll('form[data-quote]')) {
    const out = form.querySelector('.quote-out');
    form.addEventListener('submit', e => {
      e.preventDefault();
      const msg = compose(form);
      out.querySelector('pre').textContent = msg;
      out.querySelector('.open-sms').href = `sms:${PHONE}?&body=${encodeURIComponent(msg)}`;
      out.hidden = false;
      out.focus();
    });
    out.querySelector('.copy').addEventListener('click', async e => {
      const b = e.currentTarget, pre = out.querySelector('pre');
      try { await navigator.clipboard.writeText(pre.textContent); b.textContent = 'Copied'; }
      catch { getSelection().selectAllChildren(pre); b.textContent = 'Selected, now copy'; }
      setTimeout(() => { b.textContent = 'Copy message'; }, 2500);
    });
  }

  // Muted clips play only while on screen, and wait for a tap if motion is reduced.
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const seen = new IntersectionObserver(es => es.forEach(({ target: v, isIntersecting: on }) => {
    if (on) v.play().catch(() => { v.controls = true; }); else v.pause();
  }), { threshold: .25 });
  for (const v of document.querySelectorAll('video')) calm ? (v.controls = true) : seen.observe(v);

  // Close the phone menu after choosing a section.
  for (const m of document.querySelectorAll('details.menu')) m.addEventListener('click', e => { if (e.target.closest('a')) m.open = false; });
}
