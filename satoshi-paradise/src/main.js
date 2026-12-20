import './style.css';
import 'lenis/dist/lenis.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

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

/* Smooth scroll and scroll scenes: Lenis drives the scroll on the GSAP ticker, so ScrollTrigger and the
   frame sequence read one clock. Reduced motion: no smooth scroll, no scrub, every scene shows its end state. */
gsap.registerPlugin(ScrollTrigger);
let lenis = null;
if (!reduceMotion) {
  lenis = new Lenis({ lerp: 0.085, smoothWheel: true, anchors: { offset: -64 } });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}
const scrollToEl = (el) => { if (!el) return; if (lenis) lenis.scrollTo(el, { offset: -64 }); else el.scrollIntoView(); };
const esc = (v) => String(v).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
const tbc = (v) => esc(v).replace(/\[TBC[^\]]*\]/g, (m) => `<mark class="tbc">${m}</mark>`);
const coarse = matchMedia('(pointer: coarse)').matches;
// images are found next to the bundle's folder, so the same build works under any path (site root, /zh/, a preview)
const IMG = import.meta.url.replace(/[^/]*\/[^/]*$/, '') + 'img/';

/* 1. The drone flight. 120 frames picked at equal steps of motion (sp-work/frames2.py), drawn on a canvas.
   The scroll sets a target frame; the ticker eases the drawn position towards it and cross-fades between
   two neighbouring frames, so the picture moves continuously. Frames are decoded ahead with createImageBitmap;
   a frame not decoded yet is replaced by the nearest one that is, never by an empty canvas. */
const fly = document.querySelector('[data-fly]');
if (fly) {
  const N = +fly.dataset.count, canvas = fly.querySelector('[data-fly-canvas]'), first = fly.querySelector('[data-fly-first]');
  const amb = fly.querySelector('[data-fly-amb]'), actx = amb && innerWidth >= 900 ? amb.getContext('2d') : null;
  const ctx = canvas.getContext('2d'), bar = fly.querySelector('[data-fly-bar]'), chapters = [...fly.querySelectorAll('[data-at]')];
  const url = (i) => `${IMG}drone/${String(i + 1).padStart(4, '0')}.webp`;
  const bmp = new Array(N), asked = new Set();
  let pos = 0, target = 0, drawn = -1, W = 0, H = 0;
  const size = () => {
    const r = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    W = canvas.width = Math.round(r.width * dpr); H = canvas.height = Math.round(r.height * dpr); drawn = -1; draw();
  };
  const near = (i) => { for (let d = 0; d < N; d++) { if (bmp[i - d]) return bmp[i - d]; if (bmp[i + d]) return bmp[i + d]; } return null; };
  const cover = (b) => { const s = Math.max(W / b.width, H / b.height), w = b.width * s, h = b.height * s; ctx.drawImage(b, (W - w) / 2, (H - h) / 2, w, h); };
  function draw() {
    if (!W || Math.abs(pos - drawn) < 0.002) return;
    const f = Math.min(N - 1, Math.floor(pos)), a = pos - f, b0 = near(f);
    if (!b0) return;
    ctx.globalAlpha = 1; cover(b0);
    const b1 = a > 0.02 && f + 1 < N ? bmp[f + 1] : null;
    if (b1) { ctx.globalAlpha = a; cover(b1); ctx.globalAlpha = 1; }
    if (actx) { actx.globalAlpha = 1; actx.drawImage(canvas, 0, H * 0.18, W, W * 0.5625, 0, 0, amb.width, amb.height); }
    drawn = pos; fly.classList.add('is-live');
  }
  const get = (i) => {
    if (i < 0 || i >= N || asked.has(i)) return Promise.resolve();
    asked.add(i);
    return fetch(url(i)).then((r) => r.blob()).then(createImageBitmap).then((b) => { bmp[i] = b; drawn = -1; draw(); }).catch(() => asked.delete(i));
  };
  async function loadAll() {
    const order = [];
    for (let i = 0; i < N; i += 8) order.push(i);
    for (let i = 0; i < N; i++) if (i % 8) order.push(i);
    let k = 0;
    const worker = async () => { while (k < order.length) await get(order[k++]); };
    await Promise.all([worker(), worker(), worker(), worker()]);
  }
  new ResizeObserver(size).observe(canvas);
  if (reduceMotion) {
    get(N - 1).then(() => { pos = N - 1; drawn = -1; draw(); });
  } else {
    get(0).then(() => { size(); (window.requestIdleCallback || setTimeout)(loadAll); });
    ScrollTrigger.create({
      trigger: fly, start: 'top top', end: 'bottom bottom',
      onUpdate: (st) => {
        target = st.progress * (N - 1);
        bar.style.transform = `scaleY(${st.progress})`;
        let on = 0; chapters.forEach((li, i) => { if (st.progress >= +li.dataset.at - 0.001) on = i; });
        chapters.forEach((li, i) => li.classList.toggle('is-on', i === on));
        fly.classList.toggle('is-moving', st.progress > 0.02);
      },
    });
    gsap.ticker.add((time, dt) => {
      if (Math.abs(target - pos) < 0.001) { if (pos !== target) { pos = target; draw(); } return; }
      pos += (target - pos) * (1 - Math.exp(-dt / 1000 * 9));
      draw();
    });
    // intro: the title and the lead come in once, the page is usable before it ends
    gsap.from(fly.querySelectorAll('.sp-fly__text > *'), { y: 26, autoAlpha: 0, duration: 1, ease: 'expo.out', stagger: 0.08, delay: 0.15 });
  }
  first.addEventListener('load', size, { once: true });
}

/* 2. The master plan and 3. the chosen house. */
const E = client.estate;
const sheet = document.querySelector('[data-plan]');
const dlg = document.querySelector('[data-home]');
if (E && sheet && dlg) {
  const K = E.card, typeOf = (code) => E.types.find((ty) => ty.code === code);
  const src = (code, name) => `${IMG}estate/${code.toLowerCase()}/${name}`;
  const isoSrc = (code, lvl, w = 1600) => `${IMG}iso/${E.iso[code]}-${lvl}-${w}.webp`;
  const tip = sheet.querySelector('[data-plan-tip]');
  const hint = document.querySelector('.sp-plan [data-hint]');
  if (coarse && hint) hint.textContent = hint.dataset.touch;
  const units = [...sheet.querySelectorAll('[data-unit]')];
  const chips = [...document.querySelectorAll('[data-type-chip]')];
  const setType = (code) => {
    chips.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.typeChip === code)));
    units.forEach((a) => a.classList.toggle('is-type', code !== 'all' && a.dataset.type === code));
    sheet.classList.toggle('has-type', code !== 'all');
  };
  chips.forEach((b) => b.addEventListener('click', () => setType(b.dataset.typeChip)));
  const showTip = (a, ev) => {
    const ty = typeOf(a.dataset.type); if (!ty) return;
    tip.innerHTML = `<b>${esc(a.getAttribute('aria-label').split(',')[0])}</b> ${esc(ty.kind)}<br>${esc(ty.areaShort)} · ${esc(ty.beds)} ${esc(K.beds.toLowerCase())}<br><span>${esc(ty.price)}</span>`;
    const r = sheet.getBoundingClientRect(), box = a.getBoundingClientRect();
    const x = (ev && ev.clientX ? ev.clientX : box.left + box.width / 2) - r.left;
    const below = box.top - r.top < 110; // a unit in the top row: the tip opens under it, inside the sheet
    tip.classList.toggle('is-below', below);
    tip.style.left = `${Math.max(90, Math.min(r.width - 90, x))}px`; tip.style.top = `${(below ? box.bottom : box.top) - r.top}px`; tip.hidden = false;
  };
  units.forEach((a) => {
    a.addEventListener('pointermove', (ev) => { if (ev.pointerType === 'mouse') showTip(a, ev); });
    a.addEventListener('pointerleave', () => { tip.hidden = true; });
    a.addEventListener('focus', () => showTip(a));
    a.addEventListener('blur', () => { tip.hidden = true; });
    a.addEventListener('click', (ev) => { ev.preventDefault(); tip.hidden = true; openHome(a.dataset.type, a.dataset.unit, 'exterior', a); });
  });

  let cur = null, opener = null, shot = 0;
  const views = dlg.querySelector('[data-views]'), cardEl = dlg.querySelector('[data-home-card]'), cap = dlg.querySelector('[data-home-cap]');
  const tabs = [...dlg.querySelectorAll('[data-view]')];
  function renderViews(code) {
    const ty = typeOf(code);
    views.innerHTML = `
      <div class="sp-v sp-v--exterior" data-v="exterior">
        <img data-shot src="${src(code, 'main-1600.webp')}" alt="${esc(`${code}, ${ty.kind}: ${K.renderLabel}`)}" />
        <div class="sp-v__thumbs">${ty.images.map((n, i) => `<button type="button" data-shot-i="${i}" aria-pressed="${i === 0}" aria-label="${esc(`${K.renderLabel} ${i + 1}`)}"><img src="${src(code, `${n}-800.webp`)}" alt="" /></button>`).join('')}</div>
      </div>
      <div class="sp-v sp-v--floors" data-v="floors">
        <img class="sp-v__g" src="${isoSrc(code, 0)}" alt="${esc(`${code}, ${K.ground}`)}" />
        <img class="sp-v__u sp-up" src="${isoSrc(code, 1)}" alt="${esc(`${code}, ${K.upper}`)}" />
      </div>
      <div class="sp-v sp-v--plan" data-v="plan"><img src="${src(code, 'plan.webp')}" alt="${esc(`${code}, ${K.plan}`)}" loading="lazy" /></div>
      <div class="sp-v sp-v--where" data-v="where"><img src="${src(code, 'where.webp')}" alt="${esc(`${code}, ${K.where}`)}" loading="lazy" /></div>`;
    views.querySelector('.sp-v__thumbs').addEventListener('click', (e) => {
      const b = e.target.closest('[data-shot-i]'); if (!b) return;
      shot = +b.dataset.shotI; views.querySelectorAll('[data-shot-i]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      const im = views.querySelector('[data-shot]'); im.classList.add('is-out');
      setTimeout(() => { im.src = src(code, `${ty.images[shot]}-1600.webp`); im.onload = () => im.classList.remove('is-out'); }, 180);
    });
  }
  function setView(v) {
    tabs.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.view === v)));
    const group = v === 'ground' || v === 'upper' ? 'floors' : v;
    views.querySelectorAll('[data-v]').forEach((el) => el.classList.toggle('is-on', el.dataset.v === group));
    views.dataset.level = v === 'upper' ? '1' : '0';
    const pair = { B1: 'B2', B2: 'B1', C3: 'C4', C4: 'C3' }[cur.type];
    cap.innerHTML = group === 'floors' && pair ? esc(K.shared.replace('{a}', cur.type < pair ? cur.type : pair).replace('{b}', cur.type < pair ? pair : cur.type)) : esc(K.renderLabel);
  }
  tabs.forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));
  function fillCard(code, unitId) {
    const ty = typeOf(code), same = E.units.filter((u) => u.type === code), u = E.units.find((x) => x.id === unitId), n = u ? same.indexOf(u) + 1 : 0;
    cardEl.innerHTML = `
      <p class="sp-eyebrow">${esc(u && u.sub ? u.sub : code)}${n ? ` · ${n}/${same.length}` : ''}</p>
      <h2 class="sp-home__title" id="sp-home-title">${esc(ty.kind)} ${esc(code)}</h2>
      <p class="sp-home__body">${tbc(ty.body)}</p>
      <dl class="sp-home__facts">
        <div><dt>${esc(K.area)}</dt><dd>${esc(ty.areaShort)}</dd></div>
        <div><dt>${esc(K.beds)}</dt><dd>${ty.beds}</dd></div>
        <div><dt>${esc(K.baths)}</dt><dd>${ty.baths}</dd></div>
        <div><dt>${esc(K.floors)}</dt><dd>${ty.floors}</dd></div>
        <div class="sp-home__wide"><dt>${esc(K.pool)}</dt><dd>${tbc(ty.pool)}</dd></div>
      </dl>
      <p class="sp-home__price">${esc(ty.price)}</p>
      <p class="sp-home__small">${esc(K.count.replace('{n}', ty.count))}. ${tbc(K.priceNote)}</p>
      <p class="sp-home__small">${tbc(K.areaNote)}</p>
      <a class="sp-btn sp-btn--block" href="#contact" data-enquire="${esc(code)}">${esc(K.enquire)}</a>`;
  }
  function openHome(code, unitId, view = 'exterior', from) {
    if (!typeOf(code)) return;
    cur = { type: code, id: unitId }; shot = 0; opener = from || document.activeElement;
    renderViews(code); fillCard(code, unitId || (E.units.find((u) => u.type === code) || {}).id); setView(view);
    if (!dlg.open) dlg.showModal();
    if (lenis) lenis.stop();
    dlg.querySelector(`[data-view="${view}"]`).focus({ preventScroll: true });
  }
  dlg.addEventListener('close', () => { if (lenis) lenis.start(); if (opener && opener.isConnected) opener.focus({ preventScroll: true }); });
  dlg.querySelector('[data-home-close]').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) return dlg.close();
    const q = e.target.closest('[data-enquire]');
    if (q) {
      e.preventDefault();
      const m = document.querySelector('[data-lead] [name="message"]');
      if (m && !m.value) m.value = `${q.dataset.enquire}: ${typeOf(q.dataset.enquire).kind}`;
      dlg.close(); scrollToEl(document.getElementById('contact'));
    }
  });
  // links in the list of types
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-type-open]'); if (!a) return;
    e.preventDefault(); openHome(a.dataset.typeOpen, null, a.dataset.viewOpen || 'exterior', a);
  });
}

/* 4. Floor by floor. The two cutaways share one camera: the scroll lowers the upper floor onto the ground floor. */
const fl = document.querySelector('[data-floors]');
if (fl) {
  const stage = fl.querySelector('[data-floors-stage]'), g = stage.querySelector('[data-iso="0"]'), u = stage.querySelector('[data-iso="1"]');
  const lv = [...fl.querySelectorAll('[data-level]')].filter((b) => b.tagName === 'BUTTON');
  const bl = [...fl.querySelectorAll('[data-building]')];
  let st = null;
  const setK = (k) => {
    stage.style.setProperty('--k', k.toFixed(3));
    const up = k > 0.5; stage.dataset.level = up ? '1' : '0';
    lv.forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.level === '1') === up)));
  };
  const ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  if (!reduceMotion) {
    fl.classList.add('is-scrub');
    st = ScrollTrigger.create({ trigger: fl, start: 'top top', end: 'bottom bottom', scrub: true, onUpdate: (s) => setK(ease((s.progress - 0.28) / 0.44)) });
    setK(0);
  } else setK(0);
  lv.forEach((b) => b.addEventListener('click', () => {
    const up = b.dataset.level === '1';
    if (st && lenis) lenis.scrollTo(st.start + (st.end - st.start) * (up ? 0.86 : 0.12));
    else setK(up ? 1 : 0);
  }));
  bl.forEach((b) => b.addEventListener('click', () => {
    const key = b.dataset.building;
    bl.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    stage.classList.add('is-swap');
    setTimeout(() => {
      const set = (im, lvl) => { im.srcset = `${IMG}iso/${key}-${lvl}-900.webp 900w, ${IMG}iso/${key}-${lvl}-1600.webp 1600w`; im.src = `${IMG}iso/${key}-${lvl}-1600.webp`; im.alt = `${b.textContent}, ${lvl ? client.floors.upper : client.floors.ground}`; };
      set(g, 0); set(u, 1);
      const cv = client.floors.crop && client.floors.crop[key];
      if (cv) cv.split(';').forEach((d) => { const [n, v] = d.split(':'); stage.style.setProperty(n, v); });
      const done = () => stage.classList.remove('is-swap');
      g.decode ? g.decode().then(done, done) : (g.onload = done);
    }, 220);
  }));
}

/* Quiet entrances: headings and media rise 24px and fade in once, when they reach 82% of the screen. */
if (!reduceMotion) {
  gsap.utils.toArray('.sp-sec .sp-eyebrow, .sp-sec .sp-h2, .sp-type, .sp-gallery__i, .sp-amen__list li').forEach((el) => {
    gsap.from(el, { y: 24, autoAlpha: 0, duration: 0.9, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 82%', once: true } });
  });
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
