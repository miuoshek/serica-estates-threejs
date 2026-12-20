# Satoshi Paradise landing page

A one-page site for Satoshi Paradise, a residential project on Koh Rong island, Cambodia. It is built with Vite, GSAP ScrollTrigger and Lenis and lives in this folder on its own, separate from the Serica template at the repository root.

## Run it

```bash
cd satoshi-paradise
npm install
npm run dev       # http://localhost:5173
npm run build     # static site in dist/
npm run preview   # serve dist/
```

## Where things live

| File | What it holds |
| --- | --- |
| `src/content.json` | Every word on the page: hero, facts, project, residences, location, ownership, FAQ, form, footer |
| `src/prices.json` | The price table |
| `src/schema.json` | schema.org data (listing, place, FAQ) added to the page head |
| `src/privacy.md` | Privacy policy draft, rendered at `/privacy/` |
| `public/img/photos/` | Two Koh Rong photos from Wikimedia Commons (CC BY-SA), 960 and 1920 px, JPEG and WebP |
| `public/img/og.jpg` | Share image (1200 x 630), a crop of the developer's A1 render |
| `public/img/drone/` | 120 frames of the June 2026 drone flight (WebP, 576 x 1024), picked at equal steps of motion, last frame first |
| `public/img/iso/` | Developer cutaways of each building type, ground (`-0`) and upper floor (`-1`), background removed; `iso.json` holds sizes and the crop the house fills |
| `public/img/estate/` | Developer renders per type (`main`, `a`, `b`), floor plan sheets, the type on the master plan, and the master plan base |
| `src/plan.json` | The 50 homes traced from the master plan of 16 June 2026: id, type, position and size in metres |
| `render.js` | Turns the JSON and Markdown into static HTML at build time |
| `src/main.js` | Smooth scroll, the drone frame scrub, the master plan picker, the house dialog, the floor wipe, the lead form |

`render.js` writes all copy into the HTML at build time, so search engines and visitors without JavaScript see the full page. Edit the JSON files, never the HTML.

## Placeholders

Any text in the form `[TBC: ...]` shows on the page as a yellow chip, so missing facts are easy to spot. The chips are removed from meta tags automatically. Search for `[TBC` before launch: there should be none left.

Units, home types, sizes, prices, payment plan, trust ownership, location and distances come from the developer price list of 27 November 2026 and public agency listings. The owner confirmed the project on 20 December 2026. The page marks these figures as subject to confirmation by the developer.

Still missing:

- developer name, licence and track record, and whether the first phase (due 15 December 2026) was handed over
- floor plans, views and B2 bathrooms
- how long a reservation holds a home, and the monthly management fee
- sales office address, email, phone and WhatsApp number
- the domain (`meta.siteUrl`) and the form endpoint
- the final number of homes: the master plan shows 50, an agency listing says 60
- finished photos of the estate. The hero shows the drone footage of June 2026 with the construction part (12 to 38 s) replaced by an AI edit (Kling 4.0 Video Edit through ElevenLabs, with the A1 and C1 renders as references). The edit invents the layout, pools and planting, so the page labels it as an AI visualisation. The two beach photos are about 9 km away

## Prices

Fill `src/prices.json` like this. Each `columns` entry is one residence type, and each row is a floor, view or plot. Values are numbers in `currency`.

```json
{
  "status": "confirmed",
  "source": "Developer price list, 2027-01",
  "currency": "USD",
  "columns": [{ "id": "type1", "label": "One-bedroom" }],
  "rowHeader": "Floor",
  "rows": [{ "label": "2", "values": { "type1": 150000 } }]
}
```

The numbers above only show the format. With `rows` empty, the table shows placeholder rows.

## Lead form

The form posts JSON (`name`, `email`, `phone`, `country`, `interest`, `message`, `consent`, plus `page` and `consentAt`) to `/api/lead`, the Vercel function in `api/lead.js`. The function emails each lead through Resend, with `reply_to` set to the visitor, so a reply goes straight to them. It accepts only JSON from the site's own origin, checks name, email and consent, caps field lengths, and silently drops requests that fill the hidden `company` field.

Set these in the Vercel project:

| Setting | Value |
| --- | --- |
| `RESEND_API_KEY` | Resend API key with sending access only (secret, never in the repo or a chat) |
| `LEAD_TO_EMAIL` | Inbox that gets the leads (comma-separated for several) |
| `LEAD_FROM_EMAIL` | Sender on the verified Resend domain, for example `Satoshi Paradise <leads@your-domain>` |
| `ALLOWED_ORIGINS` | Optional: extra origins allowed to post, comma-separated |

Until these are set, the function answers 503 and the form shows the "not connected" notice. Without a function (local `npm run preview`), it shows the same notice. To post somewhere else, set `VITE_LEAD_ENDPOINT` at build time.

## Copy rules

- No promise of Bitcoin or crypto payment. The FAQ says USD by bank transfer.
- No rental yield or return figures. Listings promise a "10% guaranteed return": never repeat it.
- Ownership text is general information, not legal advice.

## Search and privacy

- Set `meta.siteUrl` in `src/content.json` to the real domain. The build then adds a canonical link, absolute `og:url` and `og:image`, and a `sitemap.xml`. `robots.txt` is always written.
- While any `[TBC` is left in `content.json` or `prices.json`, the page carries `<meta name="robots" content="noindex">`, so a half-filled page stays out of Google.
- Fonts (Lato, Playfair Display) are self-hosted from `@fontsource`, so visitors' browsers make no request to Google.

## Languages

English (`src/content.json`) is the default at `/`. Simplified Chinese is at `/zh/` (`src/content.zh.json`, `src/prices.zh.json`, `zh/index.html`). The Chinese copy is a machine-quality draft: have a native speaker check it before launch. The privacy policy is English only.

Every visible string, including menu, map labels and aria-labels, lives in the content file. Fixed interface strings are under `ui`. To add another language with code `xx`:

1. Add `src/content.xx.json` with the same keys and `meta.lang` set (for example `km`), plus `ui.langName` in that language.
2. Optional: add `src/prices.xx.json` for translated table labels. Without it the English table is used.
3. Copy `index.html` to `xx/index.html`.

The build then renders `/xx/` with its own `<html lang>`, and adds it to the language links in the header. Once `meta.siteUrl` is set, it also writes hreflang links (with `x-default` on English) and sitemap entries.

## Deploy

Any static host works. On Vercel, set the project root directory to `satoshi-paradise`, the build command to `npm run build` and the output directory to `dist`.

## Licence

Built on serica-estates-threejs (MIT). Renders, cutaways, the master plan and the drone footage are the developer's own material. GSAP and Lenis are used under their own licences.
