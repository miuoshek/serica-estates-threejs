// Renders satoshi-paradise/index.html at build and dev time from content.json and prices.json,
// so every word and price is in the HTML that search engines and no-JS visitors get.
// Edit copy in src/content.json and prices in src/prices.json, never here.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const load = (name) => JSON.parse(readFileSync(join(here, 'src', name), 'utf8'));

// Extra languages: src/content.<code>.json plus <code>/index.html (a copy of index.html).
// English (content.json) is the default and lives at /.
export function languages() {
  return readdirSync(join(here, 'src'))
    .map((f) => f.match(/^content\.([a-z]{2,3}(?:-[A-Za-z]+)?)\.json$/))
    .filter((m) => m && existsSync(join(here, m[1], 'index.html')))
    .map((m) => m[1]);
}
const contentFor = (code) => load(code ? `content.${code}.json` : 'content.json');
// prices.<code>.json when a language has its own labels, else the English table.
const pricesFor = (code) => (code && existsSync(join(here, 'src', `prices.${code}.json`)) ? load(`prices.${code}.json`) : load('prices.json'));
const pathFor = (code) => (code ? `/${code}/` : '/');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// Escapes text and turns every "[TBC: ...]" into a visible placeholder chip.
const t = (s) => esc(s).replace(/\[TBC[^\]]*\]/g, (m) => `<mark class="tbc" title="Placeholder: confirm before launch">${m}</mark>`);
const attr = (s) => esc(String(s).replace(/\s*\[TBC[^\]]*\]/g, ''));

// wa.me link once a real number is in content.json, otherwise the contact form.
function whatsapp(c) {
  const n = String(c.footer.contact.whatsapp || '');
  const digits = n.includes('[TBC') ? '' : n.replace(/\D/g, '');
  return digits ? `https://wa.me/${digits}` : '#contact';
}

// Site origin from meta.siteUrl, or '' while it is still a placeholder.
const origin = (c) => (String(c.meta.siteUrl || '').includes('[TBC') ? '' : String(c.meta.siteUrl).replace(/\/$/, ''));
// Keep the page out of search results while any placeholder is left.
const hasPlaceholders = () => ['content.json', 'prices.json'].some((f) => readFileSync(join(here, 'src', f), 'utf8').includes('[TBC'));

function head(c, code = '') {
  const m = c.meta;
  const site = origin(c);
  const abs = (p) => (site ? site + p : p);
  return `${hasPlaceholders() ? '\n    <meta name="robots" content="noindex" />' : ''}${site ? `\n    <link rel="canonical" href="${attr(site)}/" />\n    <meta property="og:url" content="${attr(site)}/" />` : ''}
    <title>${attr(m.title)}</title>
    <meta name="description" content="${attr(m.description)}" />
    <meta property="og:type" content="website" />
    <meta property="og:title" content="${attr(m.ogTitle)}" />
    <meta property="og:description" content="${attr(m.ogDescription)}" />
    <meta property="og:image" content="${attr(abs(m.ogImage))}" />
    <meta name="twitter:card" content="summary_large_image" />${alternates(c, code)}
    <script type="application/ld+json">${JSON.stringify(schema(c)).replace(/</g, '\\u003c')}</script>`;
}

// hreflang links between the language versions, with x-default on English.
function alternates(c, code) {
  const langs = languages();
  const site = origin(c);
  // hreflang needs absolute URLs, so it waits for meta.siteUrl.
  if (!langs.length || !site) return '';
  const href = (k) => `${site}${pathFor(k)}`;
  const en = contentFor('');
  const rows = [`<link rel="alternate" hreflang="${attr(en.meta.lang)}" href="${attr(href(''))}" />`, `<link rel="alternate" hreflang="x-default" href="${attr(href(''))}" />`];
  for (const k of langs) rows.push(`<link rel="alternate" hreflang="${attr(contentFor(k).meta.lang)}" href="${attr(href(k))}" />`);
  return rows.map((x) => `\n    ${x}`).join('');
}

// schema.json, with the FAQ rebuilt from the visible FAQ (answers still marked [TBC] are left out).
function schema(c) {
  const s = load('schema.json');
  const faq = s['@graph'].find((n) => n['@type'] === 'FAQPage');
  if (faq) {
    faq.mainEntity = c.faq.items
      .filter((i) => !/\[TBC/.test(i.q + i.a))
      .map((i) => ({ '@type': 'Question', name: i.q, acceptedAnswer: { '@type': 'Answer', text: i.a } }));
  }
  return s;
}

// Links to the other language versions, each in its own language.
function switcher(code) {
  const others = ['', ...languages()].filter((k) => k !== code);
  if (!others.length) return '';
  return others.map((k) => {
    const o = contentFor(k);
    return `<a class="sp-lang" href="${pathFor(k)}" hreflang="${attr(o.meta.lang)}" lang="${attr(o.meta.lang)}">${t(o.ui.langName)}</a>`;
  }).join('');
}

// Small Markdown subset (headings, paragraphs, "-" lists, links) for src/privacy.md.
function markdown(md) {
  const inline = (s) => t(s).replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+|\/[^)\s]*)\)/g, '<a href="$2">$1</a>');
  const out = [];
  let list = false;
  for (const block of md.split(/\n{2,}/)) {
    const lines = block.trim().split('\n');
    if (!lines[0]) continue;
    if (lines.every((l) => l.startsWith('- '))) {
      out.push(`<ul>${lines.map((l) => `<li>${inline(l.slice(2))}</li>`).join('')}</ul>`);
    } else if (/^#{1,3} /.test(lines[0])) {
      const level = lines[0].match(/^#+/)[0].length;
      out.push(`<h${level}>${inline(lines[0].replace(/^#+ /, ''))}</h${level}>`);
      if (lines.length > 1) out.push(`<p>${inline(lines.slice(1).join(' '))}</p>`);
    } else {
      out.push(`<p>${inline(lines.join(' '))}</p>`);
    }
  }
  return out.join('\n');
}

export function renderPrivacy() {
  const c = load('content.json');
  const md = readFileSync(join(here, 'src', 'privacy.md'), 'utf8');
  return {
    lang: c.meta.lang,
    head: `<title>${attr(c.ui.privacyTitle)} | ${attr(c.brand.name)}</title>\n    <meta name="robots" content="noindex" />`,
    body: `<header class="sp-header is-solid"><div class="sp-wrap sp-header__in"><a class="sp-brand" href="/"><span class="sp-brand__name">${t(c.brand.name)}</span><span class="sp-brand__tag">${t(c.brand.tagline)}</span></a></div></header>
  <main class="sp-legal sp-wrap">${markdown(md)}</main>`,
  };
}

function header(c, code = '') {
  return `
  <header class="sp-header" data-header>
    <div class="sp-wrap sp-header__in">
      <a class="sp-brand" href="#top">
        <img class="sp-brand__logo" src="/img/brand/logo-word-cream.svg" alt="${attr(c.brand.name)}" width="148" height="50" />
        <span class="sp-brand__tag">${t(c.brand.tagline)}</span>
      </a>
      <nav class="sp-nav" id="sp-nav" aria-label="${attr(c.ui.navLabel)}">
        ${c.nav.map((n) => `<a href="${attr(n.href)}">${t(n.label)}</a>`).join('')}
        ${switcher(code)}
      </nav>
      <a class="sp-btn sp-btn--small" href="#contact">${t(c.navCta)}</a>
      <button class="sp-menu" type="button" aria-expanded="false" aria-controls="sp-nav"><span class="sr-only">${t(c.ui.menu)}</span><i></i><i></i></button>
    </div>
  </header>`;
}

// Home flow on the developer's own material, in the order of the Burj Al Waha workflow:
// drone flight scrubbed by the scroll, the master plan to choose a house, the house with its floors, the card.
const img = (code, name) => `/img/estate/${code.toLowerCase()}/${name}`;
const ISO = { A1: 'A1', A2: 'A2', B1: 'B', B2: 'B', C1: 'C1', C2: 'C2', C3: 'C34', C4: 'C34' };
const BUILDINGS = [['A1', 'A1'], ['A2', 'A2'], ['B', 'B1 + B2'], ['C1', 'C1'], ['C2', 'C2'], ['C34', 'C3 + C4']];
const iso = (key, lvl, w = 1600) => `/img/iso/${key}-${lvl}-${w}.webp`;
const isoMeta = () => JSON.parse(readFileSync(join(here, 'public', 'img', 'iso', 'iso.json'), 'utf8'));
// the stage shows only the part of the cutaway the house fills, so the house is as large as the column allows
const cropVars = (mm) => { const [x0, y0, x1, y1] = mm.crop; return `--x0:${x0};--y0:${y0};--cw:${+(x1 - x0).toFixed(4)};--ch:${+(y1 - y0).toFixed(4)};--arn:${mm.ar}`; };
const droneMeta = () => JSON.parse(readFileSync(join(here, 'public', 'img', 'drone', 'frames.json'), 'utf8'));

function hero(c) {
  const d = c.drone, f = droneMeta();
  return `
  <section class="sp-fly" id="top" data-fly data-count="${f.count}" aria-labelledby="sp-fly-title">
    <div class="sp-fly__stick">
      <canvas class="sp-fly__amb" width="32" height="18" data-fly-amb aria-hidden="true"></canvas>
      <figure class="sp-fly__media">
        <img class="sp-fly__first" src="/img/drone/0001.webp" alt="${attr(d.frameAlt)}" width="${f.w}" height="${f.h}" fetchpriority="high" data-fly-first />
        <canvas class="sp-fly__canvas" data-fly-canvas aria-hidden="true"></canvas>
        <figcaption class="sp-fly__cap">${t(d.caption)}</figcaption>
      </figure>
      <div class="sp-fly__text">
        <p class="sp-eyebrow">${t(d.eyebrow)}</p>
        <h1 class="sp-fly__title" id="sp-fly-title">${t(d.title)}</h1>
        <p class="sp-fly__lead">${t(d.lead)}</p>
        <div class="sp-ctas">
          <a class="sp-btn" href="#plan">${t(d.ctaPrimary)}</a>
          <a class="sp-btn sp-btn--ghost" href="#contact">${t(d.ctaSecondary)}</a>
        </div>
        <ol class="sp-fly__chapters" aria-hidden="true">
          ${d.chapters.map((ch, i) => `<li data-at="${ch.at}"${i === 0 ? ' class="is-on"' : ''}><span>${String(i + 1).padStart(2, '0')}</span>${t(ch.label)}</li>`).join('')}
        </ol>
      </div>
      <div class="sp-fly__bar" aria-hidden="true"><i data-fly-bar></i></div>
      <p class="sp-fly__cue" aria-hidden="true">${t(d.scroll)}</p>
    </div>
  </section>
  <section class="sp-facts" aria-label="${attr(c.ui.factsLabel)}">
    <dl class="sp-wrap sp-facts__in">
      ${c.facts.map((f) => `<div><dt>${t(f.value)}</dt><dd>${t(f.label)}</dd></div>`).join('')}
    </dl>
  </section>`;
}

// The master plan as the house picker: the drawing is the developer's, the outlines are traced from it (src/plan.json).
function plan(c) {
  const e = c.estate, P = load('plan.json'), S = P.scale, CX = 896, CY = 314, total = P.units.length;
  const kind = (code) => (e.types.find((ty) => ty.code === code) || {}).kind || '';
  const r = (n) => Math.round(n * 10) / 10;
  return `
  <section class="sp-sec sp-plan" id="plan" aria-labelledby="sp-plan-title">
    <div class="sp-wrap">
      <div class="sp-plan__head">
        <div>
          <p class="sp-eyebrow">${t(e.eyebrow)}</p>
          <h2 class="sp-h2" id="sp-plan-title">${t(e.title)}</h2>
        </div>
        <p class="sp-body">${t(e.lead)}</p>
      </div>
      <div class="sp-chips" id="sp-types" role="group" aria-label="${attr(e.chipsLabel)}">
        <button type="button" data-type-chip="all" aria-pressed="true">${t(e.chipAll)} <span>${total}</span></button>
        ${e.types.map((ty) => `<button type="button" data-type-chip="${ty.code}" aria-pressed="false"><b>${ty.code}</b> ${t(ty.kind)} <span>${ty.count}</span></button>`).join('')}
      </div>
      <div class="sp-plan__scroll">
        <div class="sp-plan__sheet" data-plan>
          <img src="/img/estate/masterplan-base.webp" alt="${attr(e.planAlt)}" width="1763" height="444" loading="lazy" decoding="async" />
          <svg viewBox="24 104 1763 444" preserveAspectRatio="xMidYMid meet" role="group" aria-label="${attr(e.chipsLabel)}">
            ${P.units.map((u) => `<a href="#plan" data-unit="${u.id}" data-type="${u.type}" aria-label="${attr(`${u.sub || u.type}, ${kind(u.type)}`)}"><rect x="${r(CX + (u.x - u.w / 2) * S)}" y="${r(CY + (u.z - u.d / 2) * S)}" width="${r(u.w * S)}" height="${r(u.d * S)}" rx="2" /></a>`).join('')}
          </svg>
          <div class="sp-plan__tip" data-plan-tip hidden aria-hidden="true"></div>
        </div>
      </div>
      <p class="sp-plan__hint" data-hint data-touch="${attr(e.hintTouch)}">${t(e.hint)}</p>
      <p class="sp-table__source">${t(e.note)}</p>
    </div>
  </section>
  ${home(c)}`;
}

// The chosen house: a dialog with its views (exterior renders, ground floor, upper floor, floor plan, place on the plan) and its card.
function home(c) {
  const k = c.estate.card;
  const views = [['exterior', k.exterior], ['ground', k.ground], ['upper', k.upper], ['plan', k.plan], ['where', k.where]];
  return `
  <dialog class="sp-home" data-home aria-labelledby="sp-home-title">
    <div class="sp-home__in">
      <div class="sp-home__stage">
        <div class="sp-home__views" data-views></div>
        <div class="sp-home__tabs" role="tablist" aria-label="${attr(k.views)}">
          ${views.map(([v, label], i) => `<button type="button" role="tab" data-view="${v}" aria-selected="${i === 0}">${t(label)}</button>`).join('')}
        </div>
        <p class="sp-home__cap" data-home-cap></p>
      </div>
      <div class="sp-home__card" data-home-card></div>
      <button type="button" class="sp-home__x" data-home-close aria-label="${attr(k.close)}">×</button>
    </div>
  </dialog>`;
}

// Floor by floor: the developer's cutaways in the same camera, the scroll sets the upper floor down on the ground floor.
function floors(c) {
  const f = c.floors, m = isoMeta(), first = BUILDINGS[1][0];
  return `
  <section class="sp-floors" id="floors" data-floors aria-labelledby="sp-floors-title">
    <div class="sp-floors__stick">
      <div class="sp-wrap sp-floors__in">
        <div class="sp-floors__text">
          <p class="sp-eyebrow">${t(f.eyebrow)}</p>
          <h2 class="sp-h2" id="sp-floors-title">${t(f.title)}</h2>
          <p class="sp-body">${t(f.body)}</p>
          <div class="sp-chips sp-chips--light" role="group" aria-label="${attr(f.typesLabel)}">
            ${BUILDINGS.map(([key, label]) => `<button type="button" data-building="${key}" aria-pressed="${key === first}">${t(label)}</button>`).join('')}
          </div>
          <div class="sp-floors__levels" role="group" aria-label="${attr(`${f.ground} / ${f.upper}`)}">
            <button type="button" data-level="0" aria-pressed="true">${t(f.ground)}</button>
            <button type="button" data-level="1" aria-pressed="false">${t(f.upper)}</button>
          </div>
          <p class="sp-table__source">${t(f.note)}</p>
        </div>
        <div class="sp-floors__stage" data-floors-stage data-level="0" style="${cropVars(m[first])}">
          <img class="sp-floors__g" data-iso="0" src="${iso(first, 0)}" srcset="${iso(first, 0, 900)} 900w, ${iso(first, 0)} 1600w" sizes="(max-width: 900px) 100vw, 58vw" alt="${attr(`${first}, ${f.ground}`)}" width="${m[first].w}" height="${m[first].h}" loading="lazy" decoding="async" />
          <img class="sp-floors__u sp-up" data-iso="1" src="${iso(first, 1)}" srcset="${iso(first, 1, 900)} 900w, ${iso(first, 1)} 1600w" sizes="(max-width: 900px) 100vw, 58vw" alt="${attr(`${first}, ${f.upper}`)}" width="${m[first].w}" height="${m[first].h}" loading="lazy" decoding="async" />
        </div>
      </div>
    </div>
  </section>`;
}

function inside(c) {
  const s = c.inside;
  return `
  <section class="sp-sec sp-inside" id="inside">
    <div class="sp-wrap">
      <p class="sp-eyebrow">${t(s.eyebrow)}</p>
      <h2 class="sp-h2">${t(s.title)}</h2>
      <p class="sp-body sp-body--intro">${t(s.body)}</p>
      <div class="sp-gallery">${s.items.map((it, i) => `<figure class="sp-gallery__i sp-gallery__i--${i}"><img src="/img/estate/inside/${it.id}-1600.webp" alt="${attr(it.alt)}" width="1536" height="1024" loading="lazy" decoding="async" /></figure>`).join('')}</div>
    </div>
  </section>`;
}

function amenities(c) {
  const s = c.amenities;
  return `
  <section class="sp-sec sp-amen" id="amenities">
    <div class="sp-wrap">
      <p class="sp-eyebrow">${t(s.eyebrow)}</p>
      <h2 class="sp-h2">${t(s.title)}</h2>
      <ul class="sp-amen__list">${s.items.map((it) => `<li><img src="/img/estate/amenities/${it.id}-1200.webp" alt="${attr(it.alt)}" loading="lazy" decoding="async" /><span>${t(it.title)}</span></li>`).join('')}</ul>
      <p class="sp-table__source">${t(s.note)}</p>
    </div>
  </section>`;
}

// A Koh Rong photo from content.json photos.items, with its CC BY-SA credit under it.
function credit(ph, u) {
  return `${t(u.photoBy)}: <a href="${attr(ph.source)}" rel="noopener">${t(ph.author)}</a>, <a href="${attr(ph.licenceUrl)}" rel="license noopener">${t(ph.licence)}</a>${u.sep === '。' ? '，' : ', '}${t(u.photoVia)}`;
}
function photo(c, id, cls = '') {
  const ph = c.photos.items.find((x) => x.id === id);
  if (!ph) return '';
  const src = (ext) => `/img/photos/${ph.id}-960.${ext} 960w, /img/photos/${ph.id}-1920.${ext} 1920w`;
  return `<figure class="sp-photo ${cls}">
        <picture>
          <source type="image/webp" srcset="${src('webp')}" sizes="(max-width: 720px) calc(100vw - 40px), 600px" />
          <img src="/img/photos/${ph.id}-1920.jpg" srcset="${src('jpg')}" sizes="(max-width: 720px) calc(100vw - 40px), 600px" alt="${attr(ph.alt)}" width="${ph.width}" height="${ph.height}" loading="lazy" decoding="async" />
        </picture>
        <figcaption>${t(ph.caption)}${t(c.ui.sep)}${credit(ph, c.ui)}</figcaption>
      </figure>`;
}

function project(c) {
  const p = c.project;
  return `
  <section class="sp-sec sp-project" id="project">
    <div class="sp-wrap sp-split">
      <div>
        <p class="sp-eyebrow">${t(p.eyebrow)}</p>
        <h2 class="sp-h2">${t(p.title)}</h2>
      </div>
      <div>
        ${p.body.map((b) => `<p class="sp-body">${t(b)}</p>`).join('')}
        <ul class="sp-points">${p.points.map((x) => `<li>${t(x)}</li>`).join('')}</ul>
      </div>
    </div>
  </section>`;
}

function residences(c) {
  const r = c.residences, e = c.estate, k = e.card;
  return `
  <section class="sp-sec sp-res" id="residences">
    <div class="sp-wrap">
      <p class="sp-eyebrow">${t(r.eyebrow)}</p>
      <h2 class="sp-h2">${t(r.title)}</h2>
      <p class="sp-body sp-body--intro">${t(r.intro)}</p>
      <div class="sp-types">
        ${e.types.map((ty) => `
        <article class="sp-type" id="type-${ty.code.toLowerCase()}">
          <img class="sp-type__img" src="${img(ty.code, 'main-800.webp')}" alt="${attr(`${ty.code}, ${ty.kind}: ${k.renderLabel}`)}" loading="lazy" decoding="async" />
          <div class="sp-type__txt">
            <p class="sp-type__code">${t(ty.code)}</p>
            <h3>${t(ty.kind)}</h3>
            <p>${t(ty.body)}</p>
            <ul>
              <li>${t(ty.areaShort)}, ${t(String(ty.floors))} ${t(k.floors.toLowerCase())}</li>
              <li>${t(String(ty.beds))} ${t(k.beds.toLowerCase())}, ${t(String(ty.baths))} ${t(k.baths.toLowerCase())}</li>
              <li>${t(ty.pool)}</li>
              <li><strong>${t(ty.price)}</strong></li>
            </ul>
            <p class="sp-type__links"><a href="#plan" data-type-open="${ty.code}" data-view-open="ground">${t(k.ground)}</a> <a href="#plan" data-type-open="${ty.code}" data-view-open="plan">${t(k.plan)}</a> <a href="#plan" data-type-open="${ty.code}" data-view-open="where">${t(k.where)}</a> <a href="#plan" data-type-open="${ty.code}" data-view-open="exterior">${t(e.ctaPrimary)}</a></p>
          </div>
        </article>`).join('')}
      </div>
      <p class="sp-table__source">${t(k.areaNote)} ${t(k.priceNote)}</p>
    </div>
  </section>`;
}

function pricing(c, prices) {
  const p = c.pricing;
  const cols = prices.columns;
  const rows = prices.rows.length ? prices.rows : [1, 2, 3].map(() => ({ label: '[TBC]', values: {} }));
  const cell = (v) => (typeof v === 'number' ? `${esc(prices.currency)} ${Math.round(v).toLocaleString('en-US')}` : t(v ?? '[TBC]'));
  return `
  <section class="sp-sec sp-prices" id="prices">
    <div class="sp-wrap">
      <p class="sp-eyebrow">${t(p.eyebrow)}</p>
      <h2 class="sp-h2">${t(p.title)}</h2>
      <p class="sp-body sp-body--intro">${t(p.intro)}</p>
      <div class="sp-table${prices.rows.length ? '' : ' is-placeholder'}" tabindex="0" role="region" aria-label="${attr(p.tableLabel)}">
        <table>
          <thead><tr><th scope="col">${t(prices.rowHeader)}</th>${cols.map((col) => `<th scope="col">${t(col.label)}</th>`).join('')}</tr></thead>
          <tbody>${rows.map((r) => `<tr><th scope="row">${t(r.label)}</th>${cols.map((col) => `<td>${cell(r.values[col.id])}</td>`).join('')}</tr>`).join('')}</tbody>
        </table>
      </div>
      <p class="sp-table__source">${t(prices.source)}</p>
      <ul class="sp-notes">${p.notes.map((n) => `<li>${t(n)}</li>`).join('')}</ul>
      <a class="sp-btn" href="#contact">${t(p.cta)}</a>
    </div>
  </section>`;
}

function location(c) {
  const l = c.location;
  return `
  <section class="sp-sec sp-loc" id="location">
    <div class="sp-wrap sp-split">
      <div>
        <p class="sp-eyebrow">${t(l.eyebrow)}</p>
        <h2 class="sp-h2">${t(l.title)}</h2>
        ${l.body.map((b) => `<p class="sp-body">${t(b)}</p>`).join('')}
        <dl class="sp-dist">${l.distances.map((d) => `<div><dt>${t(d.place)}</dt><dd>${t(d.time)}</dd></div>`).join('')}</dl>
      </div>
      <figure class="sp-map">${map(c.ui)}<figcaption>${t(c.ui.mapCaption)}</figcaption></figure>
    </div>
    <div class="sp-wrap sp-photos">${photo(c, 'koh-rong-long-beach')}${photo(c, 'koh-rong-sok-san-bay')}</div>
  </section>`;
}

// Schematic map of the coast: not to scale, positions approximate.
function map(u) {
  return `<svg viewBox="0 0 400 320" role="img" aria-label="${attr(u.mapAlt)}">
    <path class="land" d="M400 0H170c10 30 40 50 70 62 26 10 40 34 56 58 20 30 52 40 104 44Z"/>
    <g transform="translate(0 -80)">
    <path class="land" d="M118 96c18-8 34 4 30 22-3 12 10 22 6 38-5 20-22 26-30 44-8 18-26 22-36 10-12-14-2-30-8-46-6-18-4-34 10-48 8-8 16-14 28-20Z"/>
    <path class="land" d="M168 168c10-4 18 4 16 14s-10 22-20 18-8-28 4-32Z"/>
    <circle class="pin" cx="150" cy="156" r="5"/><circle class="pin-ring" cx="150" cy="156" r="12"/>
    <text x="168" y="160" class="lbl pinlbl">${t(u.mapProject)}</text>
    </g>
    <circle class="city" cx="304" cy="110" r="4"/>
    <text x="52" y="150" class="lbl strong">${t(u.mapIsland)}</text>
    <text x="388" y="134" class="lbl" text-anchor="end">${t(u.mapCity)}</text>
    <text x="40" y="290" class="lbl sea">${t(u.mapSea)}</text>
    <text x="300" y="30" class="lbl">${t(u.mapCountry)}</text>
  </svg>`;
}

function ownership(c) {
  const o = c.ownership;
  return `
  <section class="sp-sec sp-own" id="ownership">
    <div class="sp-wrap">
      <p class="sp-eyebrow">${t(o.eyebrow)}</p>
      <h2 class="sp-h2">${t(o.title)}</h2>
      <div class="sp-own__body">${o.body.map((b) => `<p class="sp-body">${t(b)}</p>`).join('')}</div>
      <ol class="sp-steps">${o.steps.map((s, i) => `<li><span>${String(i + 1).padStart(2, '0')}</span><h3>${t(s.title)}</h3><p>${t(s.body)}</p></li>`).join('')}</ol>
    </div>
  </section>`;
}

function faq(c) {
  const f = c.faq;
  return `
  <section class="sp-sec sp-faq" id="faq">
    <div class="sp-wrap sp-split">
      <div>
        <p class="sp-eyebrow">${t(f.eyebrow)}</p>
        <h2 class="sp-h2">${t(f.title)}</h2>
      </div>
      <div class="sp-faq__list">
        ${f.items.map((i) => `<details><summary>${t(i.q)}</summary><p>${t(i.a)}</p></details>`).join('')}
      </div>
    </div>
  </section>`;
}

function lead(c) {
  const l = c.lead, f = l.fields;
  return `
  <section class="sp-sec sp-lead" id="contact">
    <div class="sp-wrap sp-split">
      <div>
        <p class="sp-eyebrow">${t(l.eyebrow)}</p>
        <h2 class="sp-h2">${t(l.title)}</h2>
        <p class="sp-body">${t(l.intro)}</p>
        <dl class="sp-contact">
          <div><dt>${t(c.ui.email)}</dt><dd>${t(c.footer.contact.email)}</dd></div>
          <div><dt>${t(c.ui.phone)}</dt><dd>${t(c.footer.contact.phone)}</dd></div>
          <div><dt>${t(c.ui.whatsapp)}</dt><dd>${t(c.footer.contact.whatsapp)}</dd></div>
        </dl>
      </div>
      <form class="sp-form" data-lead novalidate>
        <label>${t(f.name)}<input name="name" autocomplete="name" required /></label>
        <label>${t(f.email)}<input name="email" type="email" autocomplete="email" required /></label>
        <label>${t(f.phone)}<input name="phone" type="tel" autocomplete="tel" /></label>
        <label>${t(f.country)}<input name="country" autocomplete="country-name" /></label>
        <label class="sp-full">${t(f.interest)}<select name="interest">${l.interests.map((i) => `<option value="${attr(i) || 'TBC'}">${esc(i)}</option>`).join('')}</select></label>
        <label class="sp-full">${t(f.message)}<textarea name="message" rows="3"></textarea></label>
        <label class="sp-check sp-full"><input type="checkbox" name="consent" required /><span>${t(l.consent).replace(esc(l.privacyLabel), `<a href="/privacy/">${esc(l.privacyLabel)}</a>`)}</span></label>
        <input type="text" name="company" class="sp-hp" tabindex="-1" autocomplete="off" aria-hidden="true" />
        <button class="sp-btn sp-btn--block sp-full" type="submit">${t(l.submit)}</button>
        <p class="sp-form__status" role="status" data-status></p>
      </form>
    </div>
  </section>`;
}

function footer(c) {
  const f = c.footer;
  return `
  <footer class="sp-footer">
    <div class="sp-wrap">
      <p class="sp-footer__brand">${t(c.brand.name)} <span>${t(c.brand.tagline)}</span></p>
      <p class="sp-footer__addr">${t(f.contact.address)}</p>
      <p class="sp-footer__small">${t(f.disclaimer)}</p>
      <p class="sp-footer__small">${t(f.legal)}</p>
      <p class="sp-footer__small">${t(c.photos.label)}: ${c.photos.items.map((ph) => `${t(ph.caption)}${t(c.ui.sep)}${credit(ph, c.ui)}`).join(t(c.ui.sep))}${t(c.ui.sep)}${t(c.photos.note)}</p>
    </div>
  </footer>`;
}

export function renderPage(code = '') {
  const c = contentFor(code);
  const prices = pricesFor(code);
  const body = [`<a class="sp-skip" href="#plan">${t(c.ui.skip)}</a>`, header(c, code), '<main>', hero(c), plan(c), floors(c), project(c), residences(c), inside(c), amenities(c), pricing(c, prices), location(c), ownership(c), faq(c), lead(c), '</main>', footer(c)].join('\n');
  // Strings the browser script needs, kept small on purpose.
  const client = { lead: { sending: c.lead.sending, success: c.lead.success, error: c.lead.error, notConnected: c.lead.notConnected }, estate: { card: c.estate.card, types: c.estate.types, iso: ISO, units: load('plan.json').units.map((u) => ({ id: u.id, type: u.type, sub: u.sub })) }, floors: { ground: c.floors.ground, upper: c.floors.upper, crop: Object.fromEntries(Object.entries(isoMeta()).map(([k, v]) => [k, cropVars(v)])) } };
  return { lang: c.meta.lang, head: head(c, code), body, client };
}

export function satoshiParadise() {
  return {
    name: 'satoshi-paradise-render',
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        if (!ctx.filename.includes('satoshi-paradise')) return html;
        if (/privacy[\\/]index\.html$/.test(ctx.filename)) {
          const p = renderPrivacy();
          return html.replace('<html lang="en">', `<html lang="${p.lang}">`).replace('<!--sp:head-->', p.head).replace('<!--sp:body-->', p.body);
        }
        const m = ctx.filename.match(/[\\/]([a-z]{2,3}(?:-[A-Za-z]+)?)[\\/]index\.html$/);
        const code = m && languages().includes(m[1]) ? m[1] : '';
        const page = renderPage(code);
        return html
          .replace('<html lang="en">', `<html lang="${page.lang}">`)
          .replace('<!--sp:head-->', page.head)
          .replace('<!--sp:body-->', page.body)
          .replace('<!--sp:client-->', `<script type="application/json" id="sp-client">${JSON.stringify(page.client).replace(/</g, '\\u003c')}</script>`);
      },
    },
    // robots.txt always; sitemap.xml only once meta.siteUrl is a real domain.
    generateBundle() {
      const site = origin(load('content.json'));
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `User-agent: *\nAllow: /\n${site ? `Sitemap: ${site}/sitemap.xml\n` : ''}` });
      if (site) this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  ${['', ...languages()].map((k) => `<url><loc>${site}${pathFor(k)}</loc></url>`).join('\n  ')}\n</urlset>\n` });
    },
    handleHotUpdate({ file, server }) {
      if (file.includes('satoshi-paradise') && /\.(json|md)$/.test(file)) server.ws.send({ type: 'full-reload' });
    },
  };
}
