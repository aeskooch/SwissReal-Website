# SwissReal website

The SwissReal Group of Companies website (www.swissreal.com), rebuilt as a standalone codebase with **no Framer dependency**.

- **Astro 5** builds static HTML/CSS/JS into `dist/`.
- **Express** (`server.mjs`) serves `dist/` and handles the contact form at `POST /api/contact`.
- Plain CSS (`src/styles/global.css` plus scoped page styles) and a small vanilla script (`src/scripts/main.ts`) handle the animations.
- Every image and font is stored in the repo under `public/assets/`. Nothing loads from framer.com or framerusercontent.com.

## Run it

Requires Node 20 or later (20.12+ is needed to load a local `.env` file automatically).

```sh
npm install
npm run build
npm start          # http://localhost:3000 (or $PORT)
```

For development with hot reload, run `npm run dev`. The contact form needs `npm start`, because the Astro dev server has no `/api/contact`.

### Replit

`.replit` and `replit.nix` are included. **Run** executes `npm install && npm run build && npm start`, and the server listens on `process.env.PORT`. A Deployment uses the same build and run commands (see `[deployment]` in `.replit`). Add the email settings below as **Secrets**.

## Contact form email

The form posts to `/api/contact`. The server validates the input, applies a honeypot field and a rate limit (5 messages per 10 minutes per IP), then sends the message by email. It works without JavaScript too: a plain form post redirects back with `?sent=1` or `?error=1`.

**No email provider is configured in this repo.** Until you set one up, the endpoint returns HTTP 503 and the page asks visitors to call (604) 688-5311.

Set these as environment variables (Replit Secrets, or a local `.env` copied from `.env.example`):

| Variable | Required | Purpose |
| --- | --- | --- |
| `CONTACT_TO_EMAIL` | yes | Where enquiries go (comma-separate several addresses) |
| `CONTACT_FROM_EMAIL` | yes | Sender address. With Resend, its domain must be verified in Resend. |
| `RESEND_API_KEY` | one of these | Send through [Resend](https://resend.com) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` | one of these | Send through any SMTP server (used only when `RESEND_API_KEY` is empty) |
| `CANONICAL_HOST` | optional | For example `www.swissreal.com`: redirects any other host to it (`*.replit.dev` and localhost are exempt) |
| `PORT` | optional | Port to listen on (default 3000; Replit sets it) |

The reply-to of each email is the visitor's address.

## Content

| What | Where |
| --- | --- |
| Projects (17) | `src/content/projects/*.md`: JSON-valued front matter (card, hero, specs, gallery, related) plus the Markdown body |
| Articles (14) | `src/content/blog/*.md` |
| Category pages and hero texts | `src/data/categories.json` |
| Home, site-wide copy, nav, social links, address | `src/data/site.ts` |
| About page copy, team, awards, FAQ | `src/data/about.ts`, `src/data/team.json` |
| Per-page SEO (title, description, canonical, OG/Twitter) | `src/data/seo.json` |

To add a project or article, copy an existing `.md` file, change `slug` and `order`, and add the slug to the right category in `categories.json`.

### Images

The original full-resolution files are in `public/assets/images/`. Responsive WebP versions (640/1280/2048 px) live in `public/assets/img/` and are listed in `src/data/images.json`. After adding or replacing images, run:

```sh
npm run optimize-images
```

`<Img>` (`src/components/Img.astro`) then uses the WebP versions with a `srcset`. If an image has no manifest entry, it falls back to the original file.

## URLs, SEO and redirects

- The URLs match the old site exactly, including `/projects/Industrial`, `/projects/Master-Plans` and the article slug that ends with a dot (`/blog/a-conversation-with-caroline-elliott-on-the-future-of-british-columbia.`).
- `sitemap.xml` and `robots.txt` are generated at build time.
- `server.mjs` sends 301 redirects for common variants: lower-case `/projects/industrial` and `/projects/master-plans`, `/contact` to `/contact-us`, `/blog` to `/publications`, trailing slashes and `.html` suffixes. Unknown paths get the 404 page.

## Project layout

```
server.mjs              Express server (static files + /api/contact)
astro.config.mjs        Static output, clean URLs (build.format = 'file')
src/layouts/Base.astro  <head> (SEO/meta), header, footer
src/components/         Header, Footer, ContactPanel, cards, headings, etc.
src/pages/              One file per page / dynamic route
src/scripts/main.ts     Reveal-on-scroll, parallax, menu, accordions, bios, sliders, form
public/assets/          Images, fonts (Satoshi, Nunito Sans, Manrope, Homemade Apple)
scripts/                Image optimiser
_crawl/                 Raw snapshots of the old site (reference only, not served)
```
