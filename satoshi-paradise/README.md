# Satoshi Paradise landing page

A one-page site for Satoshi Paradise, a residential project on Koh Rong island, Cambodia. It is built with Vite and three.js and lives in this folder on its own, separate from the Serica template at the repository root.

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
| `public/img/og.jpg` | Share image (1200 x 630), a still of the hero scene |
| `render.js` | Turns the JSON and Markdown into static HTML at build time |
| `src/island.js` | The 3D island scene in the hero |
| `src/main.js` | Header, mobile menu, loading the 3D scene, the lead form |

`render.js` writes all copy into the HTML at build time, so search engines and visitors without JavaScript see the full page. Edit the JSON files, never the HTML.

## Placeholders

Any text in the form `[TBC: ...]` shows on the page as a yellow chip, so missing facts are easy to spot. The chips are removed from meta tags automatically. Search for `[TBC` before launch: there should be none left.

Facts still missing from the developer:

- project type, number of units, floors and completion date
- residence types, sizes, floor plans and views
- the price list, deposit and payment plan
- where the project is on the island and the nearest beach
- which form of ownership applies (strata title or long-term lease)
- developer legal name, licence and track record
- sales office address, email, phone and WhatsApp number
- management fees and any rental programme
- real photos or renders of the project (the hero is an illustrative 3D scene, and the two photos show the island in general)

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

The form posts JSON (`name`, `email`, `phone`, `country`, `interest`, `message`, plus `page` and `consentAt`) to the URL in `VITE_LEAD_ENDPOINT`. Set it in `.env` or in the hosting settings, for example a Formspree, Make or CRM webhook. Without it, the form shows a "not connected" notice and sends nothing. A hidden `company` field catches bots.

## Photos

The Koh Rong photos are CC BY-SA, so each shows its author and licence under it and again in the footer. The credits live in `photos` in `src/content.json`. They are shown uncropped and unedited. If you crop or colour-grade one, add "modified" to its credit and release the edit under the same licence. Do not caption them as the view from the project until its location is confirmed.

## Copy rules

- No promise of Bitcoin or crypto payment. The FAQ says USD by bank transfer.
- No rental yield or return figures.
- Ownership text is general information, not legal advice.

## Search and privacy

- Set `meta.siteUrl` in `src/content.json` to the real domain. The build then adds a canonical link, absolute `og:url` and `og:image`, and a `sitemap.xml`. `robots.txt` is always written.
- While any `[TBC` is left in `content.json` or `prices.json`, the page carries `<meta name="robots" content="noindex">`, so a half-filled page stays out of Google.
- Fonts (Lato, Playfair Display) are self-hosted from `@fontsource`, so visitors' browsers make no request to Google.

## More languages

English (`src/content.json`) is the default at `/`. To add a language, for example Chinese:

1. Add `src/content.zh.json` with the same keys and `meta.lang` set to `zh-Hans`.
2. Copy `index.html` to `zh/index.html`.

The build then renders `/zh/` with `<html lang="zh-Hans">`. Once `meta.siteUrl` is set, it also adds the page to `sitemap.xml` and writes hreflang links between the versions, with `x-default` on English. `:lang(zh)` in `style.css` falls back to PingFang SC, Noto Sans SC or Microsoft YaHei for Chinese text. A language switcher in the header is not built yet.

## Deploy

Any static host works. On Vercel, set the project root directory to `satoshi-paradise`, the build command to `npm run build` and the output directory to `dist`.

## Licence

Built on serica-estates-threejs (MIT). The 3D scene is procedural and uses no third-party models or textures.
