// SwissReal production server.
// - Serves the static Astro build in ./dist (clean URLs, no .html extension).
// - Handles POST /api/contact and emails the message via Resend or SMTP (configured with env vars).
// - Listens on process.env.PORT (Replit sets this), default 3000.
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import nodemailer from 'nodemailer';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load a local .env file if present (Node 20.12+). On Replit, use Secrets instead.
if (typeof process.loadEnvFile === 'function' && fs.existsSync(path.join(__dirname, '.env'))) {
  process.loadEnvFile(path.join(__dirname, '.env'));
}
const DIST = path.join(__dirname, 'dist');
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';

if (!fs.existsSync(path.join(DIST, 'index.html'))) {
  console.error('dist/ not found. Run "npm run build" first.');
  process.exit(1);
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', true);

// Basic security headers.
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  next();
});

// Optional: force the canonical host (e.g. CANONICAL_HOST=www.swissreal.com) once the domain points here.
const CANONICAL_HOST = process.env.CANONICAL_HOST;
if (CANONICAL_HOST) {
  app.use((req, res, next) => {
    if (req.hostname && req.hostname !== CANONICAL_HOST && !req.hostname.endsWith('.replit.dev') && !req.hostname.endsWith('.repl.co') && req.hostname !== 'localhost') {
      return res.redirect(301, `https://${CANONICAL_HOST}${req.originalUrl}`);
    }
    next();
  });
}

// ---------- Redirects ----------
// Category paths on the old site used mixed case; accept the other spellings too.
const REDIRECTS = new Map([
  ['/projects/industrial', '/projects/Industrial'],
  ['/projects/master-plans', '/projects/Master-Plans'],
  ['/projects/Residential', '/projects/residential'],
  ['/projects/Hospitality', '/projects/hospitality'],
  ['/projects/Commercial', '/projects/commercial'],
  ['/contact', '/contact-us'],
  ['/blog', '/publications'],
  ['/index', '/'],
  ['/index.html', '/'],
]);
app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  let p = req.path;
  const qs = req.originalUrl.slice(req.path.length);
  const target = REDIRECTS.get(p);
  if (target) return res.redirect(301, target + qs);
  // Strip trailing slash (except root) and the .html extension so every page has one URL.
  if (p.length > 1 && p.endsWith('/')) return res.redirect(301, p.replace(/\/+$/, '') + qs);
  if (p.endsWith('.html') && !p.startsWith('/assets/')) return res.redirect(301, p.slice(0, -5).replace(/\/index$/, '/') + qs);
  next();
});

// ---------- Static files ----------
// Clean URLs: /about -> about.html. Checked before the static handler because some pages
// (/projects) also have a folder of the same name (/projects/<slug>).
app.use((req, res, next) => {
  if ((req.method !== 'GET' && req.method !== 'HEAD') || req.path === '/' || path.extname(req.path)) return next();
  let rel;
  try { rel = decodeURIComponent(req.path); } catch { return next(); }
  const file = path.join(DIST, rel + '.html');
  if (!file.startsWith(DIST + path.sep) || !fs.existsSync(file)) return next();
  res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
  res.sendFile(file);
});
app.use(
  express.static(DIST, {
    extensions: ['html'],
    index: 'index.html',
    redirect: false,
    dotfiles: 'ignore',
    setHeaders(res, filePath) {
      if (filePath.includes(`${path.sep}_astro${path.sep}`) || filePath.includes(`${path.sep}assets${path.sep}`)) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      } else if (filePath.endsWith('.html')) {
        res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
      }
    },
  }),
);

// The blog post whose slug ends with "." ("...british-columbia.") is stored as "<slug>.html".
// Some static-file stacks normalise a trailing dot away, so resolve such paths explicitly.
app.get(/\.$/, (req, res, next) => {
  const file = path.join(DIST, decodeURIComponent(req.path) + '.html');
  if (file.startsWith(DIST) && fs.existsSync(file)) return res.sendFile(file);
  next();
});

// ---------- Contact form ----------
const RATE = new Map(); // ip -> [timestamps]
function rateLimited(ip) {
  const now = Date.now();
  const list = (RATE.get(ip) || []).filter((t) => now - t < 10 * 60 * 1000);
  list.push(now);
  RATE.set(ip, list);
  return list.length > 5; // max 5 messages per 10 minutes per IP
}
const clean = (v, max) => String(v ?? '').replace(/\r/g, '').trim().slice(0, max);
const escapeHtml = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

async function sendMail({ name, email, message, page }) {
  const to = process.env.CONTACT_TO_EMAIL;
  const from = process.env.CONTACT_FROM_EMAIL;
  if (!to || !from) throw Object.assign(new Error('Contact form is not configured yet.'), { code: 'NOT_CONFIGURED' });
  const subject = `Website enquiry from ${name}`;
  const text = `Name: ${name}\nEmail: ${email}\nPage: ${page || '-'}\n\n${message}`;
  const html = `<p><strong>Name:</strong> ${escapeHtml(name)}<br><strong>Email:</strong> ${escapeHtml(email)}<br><strong>Page:</strong> ${escapeHtml(page || '-')}</p><p>${escapeHtml(message).replace(/\n/g, '<br>')}</p>`;

  if (process.env.RESEND_API_KEY) {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: to.split(',').map((s) => s.trim()), reply_to: email, subject, text, html }),
    });
    if (!r.ok) throw new Error(`Resend error ${r.status}: ${await r.text()}`);
    return;
  }
  if (process.env.SMTP_HOST) {
    const port = Number(process.env.SMTP_PORT) || 587;
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    });
    await transport.sendMail({ from, to, replyTo: email, subject, text, html });
    return;
  }
  throw Object.assign(new Error('Contact form is not configured yet.'), { code: 'NOT_CONFIGURED' });
}

app.post('/api/contact', express.json({ limit: '20kb' }), express.urlencoded({ extended: false, limit: '20kb' }), async (req, res) => {
  const wantsJson = req.is('application/json') || (req.get('accept') || '').includes('application/json');
  const reply = (status, body) => {
    if (wantsJson) return res.status(status).json(body);
    // Plain HTML form post (no JavaScript): go back to the page with a flag.
    const back = typeof req.body?.page === 'string' && req.body.page.startsWith('/') ? req.body.page : '/contact-us';
    return res.redirect(303, body.ok ? `${back}?sent=1#contact` : `${back}?error=1#contact`);
  };
  const b = req.body || {};
  if (b.company_website) return reply(200, { ok: true }); // honeypot: silently accept bots
  const name = clean(b.name, 200);
  const email = clean(b.email, 200);
  const message = clean(b.message, 5000);
  const page = clean(b.page, 300);
  if (!name || !email || !message) return reply(400, { ok: false, error: 'Please fill in your name, email and message.' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply(400, { ok: false, error: 'Please enter a valid email address.' });
  if (rateLimited(req.ip)) return reply(429, { ok: false, error: 'Too many messages. Please try again later or call us.' });
  try {
    await sendMail({ name, email, message, page });
    return reply(200, { ok: true });
  } catch (err) {
    console.error('[contact]', err.code || '', err.message);
    const msg = err.code === 'NOT_CONFIGURED'
      ? 'Sorry, the contact form is temporarily unavailable. Please call us at (604) 688-5311.'
      : 'Sorry, your message could not be sent. Please try again or call us at (604) 688-5311.';
    return reply(err.code === 'NOT_CONFIGURED' ? 503 : 502, { ok: false, error: msg });
  }
});

app.get('/healthz', (req, res) => res.type('text').send('ok'));

// ---------- 404 ----------
app.use((req, res) => {
  res.status(404).sendFile(path.join(DIST, '404.html'));
});

app.listen(PORT, HOST, () => {
  const mail = process.env.RESEND_API_KEY ? 'Resend' : process.env.SMTP_HOST ? 'SMTP' : 'NOT CONFIGURED';
  console.log(`SwissReal site listening on http://${HOST}:${PORT} (contact email: ${mail})`);
});
