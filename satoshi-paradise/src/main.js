import './style.css';

const client = JSON.parse(document.getElementById('sp-client')?.textContent || '{}');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Header: solid once the page scrolls, mobile menu toggle. */
const header = document.querySelector('[data-header]');
const onScroll = () => header.classList.toggle('is-solid', scrollY > 40);
addEventListener('scroll', onScroll, { passive: true });
onScroll();
const menu = document.querySelector('.sp-menu');
const nav = document.getElementById('sp-nav');
const closeMenu = () => { nav.classList.remove('is-open'); menu.setAttribute('aria-expanded', 'false'); header.classList.remove('is-open'); };
menu.addEventListener('click', () => {
  const open = nav.classList.toggle('is-open');
  menu.setAttribute('aria-expanded', String(open));
  header.classList.toggle('is-open', open);
});
nav.addEventListener('click', (e) => { if (e.target.closest('a')) closeMenu(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav.classList.contains('is-open')) { closeMenu(); menu.focus(); } });

/* Hero: the island scene loads after first paint, so the headline never waits for WebGL. */
const islandCanvas = document.querySelector('[data-island]');
if (islandCanvas) {
  const start = () => import('./island.js')
    .then(({ createIsland }) => { if (createIsland(islandCanvas, { reduceMotion })) document.documentElement.classList.add('has-island'); })
    .catch((err) => console.warn('Island scene unavailable', err));
  if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 1200 }); else setTimeout(start, 300);
}

/* Lead form. It posts JSON to api/lead.js (Vercel function, emails through Resend), or to
   VITE_LEAD_ENDPOINT when set. Until the function has its Resend settings, or where there is
   no function (local preview), the form says plainly that nothing was sent. */
const form = document.querySelector('[data-lead]');
const status = form.querySelector('[data-status]');
const endpoint = import.meta.env.VITE_LEAD_ENDPOINT || '/api/lead';
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  status.className = 'sp-form__status';
  status.textContent = '';
  if (!form.reportValidity()) return;
  const data = Object.fromEntries(new FormData(form));
  if (data.company) return; // honeypot: bots fill the hidden field
  delete data.company;
  Object.assign(data, { page: location.href, consentAt: new Date().toISOString() });
  const button = form.querySelector('button[type="submit"]');
  const label = button.textContent;
  button.disabled = true;
  button.textContent = client.lead?.sending || 'Sending…';
  try {
    const res = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data) });
    if ([404, 405, 503].includes(res.status)) {
      status.textContent = client.lead?.notConnected || 'Form not connected.';
      status.classList.add('is-warn');
      return;
    }
    if (!res.ok) throw new Error(String(res.status));
    form.reset();
    status.textContent = client.lead?.success || 'Thank you.';
    status.classList.add('is-ok');
  } catch {
    status.textContent = client.lead?.error || 'Something went wrong.';
    status.classList.add('is-error');
  } finally {
    button.disabled = false;
    button.textContent = label;
  }
});
