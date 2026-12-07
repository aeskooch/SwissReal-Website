// Small vanilla-JS behaviours that replace the Framer runtime:
// scroll reveal, scroll-linked divider bars, mobile menu, accordions, team bios, sliders, contact form.

const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Scroll reveal */
const revealEls = document.querySelectorAll<HTMLElement>('[data-reveal]');
if ('IntersectionObserver' in window && !reduce) {
  const io = new IntersectionObserver(
    (entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }),
    { rootMargin: '0px 0px -8% 0px', threshold: 0.05 },
  );
  revealEls.forEach((el) => io.observe(el));
} else revealEls.forEach((el) => el.classList.add('is-in'));

/* Divider progress bars + other scroll-linked effects */
const bars = Array.from(document.querySelectorAll<HTMLElement>('[data-progress]'));
const parallax = Array.from(document.querySelectorAll<HTMLElement>('[data-parallax]'));
let ticking = false;
function onScroll() {
  ticking = false;
  const vh = window.innerHeight;
  for (const el of bars) {
    const r = el.getBoundingClientRect();
    // 0 when the line enters the bottom of the viewport, 1 when it reaches the upper third
    const p = Math.min(1, Math.max(0.06, (vh - r.top) / (vh * 0.75)));
    el.style.setProperty('--p', p.toFixed(3));
  }
  if (!reduce) for (const el of parallax) {
    const r = el.getBoundingClientRect();
    const speed = parseFloat(el.dataset.parallax || '0.2');
    const offset = (r.top + r.height / 2 - vh / 2) * -speed;
    el.style.setProperty('--py', `${offset.toFixed(1)}px`);
  }
}
const requestTick = () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } };
window.addEventListener('scroll', requestTick, { passive: true });
window.addEventListener('resize', requestTick);
onScroll();

/* Mobile menu */
const toggle = document.querySelector<HTMLButtonElement>('[data-menu-toggle]');
toggle?.addEventListener('click', () => {
  const open = document.body.classList.toggle('menu-open');
  toggle.setAttribute('aria-expanded', String(open));
});
document.querySelectorAll('#mobile-menu a').forEach((a) => a.addEventListener('click', () => document.body.classList.remove('menu-open')));

/* Accordions: [data-accordion] > [data-acc-item] > button[data-acc-trigger] + [data-acc-panel] */
document.querySelectorAll<HTMLElement>('[data-accordion]').forEach((acc) => {
  const items = Array.from(acc.querySelectorAll<HTMLElement>('[data-acc-item]'));
  items.forEach((item) => {
    const btn = item.querySelector<HTMLButtonElement>('[data-acc-trigger]');
    btn?.addEventListener('click', () => {
      const willOpen = !item.classList.contains('is-open');
      items.forEach((i) => { i.classList.remove('is-open'); i.querySelector('[data-acc-trigger]')?.setAttribute('aria-expanded', 'false'); });
      if (willOpen) { item.classList.add('is-open'); btn.setAttribute('aria-expanded', 'true'); }
    });
  });
});

/* Team bio dialogs */
document.querySelectorAll<HTMLButtonElement>('[data-bio-open]').forEach((btn) => {
  const dlg = document.getElementById(btn.dataset.bioOpen!) as HTMLDialogElement | null;
  if (!dlg) return;
  btn.addEventListener('click', () => dlg.showModal());
  dlg.querySelector('[data-bio-close]')?.addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
});

/* Horizontal sliders with next/prev buttons */
document.querySelectorAll<HTMLElement>('[data-slider]').forEach((root) => {
  const track = root.querySelector<HTMLElement>('[data-slider-track]');
  if (!track) return;
  const step = () => (track.querySelector<HTMLElement>(':scope > *')?.offsetWidth ?? 400);
  root.querySelector('[data-slider-next]')?.addEventListener('click', () => track.scrollBy({ left: step(), behavior: 'smooth' }));
  root.querySelector('[data-slider-prev]')?.addEventListener('click', () => track.scrollBy({ left: -step(), behavior: 'smooth' }));
});

/* Contact forms → POST /api/contact (works without JS too) */
document.querySelectorAll<HTMLFormElement>('[data-contact-form]').forEach((form) => {
  const status = form.querySelector<HTMLElement>('[data-status]');
  const button = form.querySelector<HTMLButtonElement>('button[type=submit]');
  const say = (msg: string, state: 'ok' | 'error' | '' = '') => { if (status) { status.textContent = msg; status.dataset.state = state; } };
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form).entries()) as Record<string, string>;
    if (!data.name?.trim() || !data.email?.trim() || !data.message?.trim()) return say('Please fill in your name, email and message.', 'error');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) return say('Please enter a valid email address.', 'error');
    if (button) button.disabled = true;
    say('Sending…');
    try {
      const res = await fetch(form.action, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data) });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.ok) throw new Error(body.error || 'Something went wrong. Please try again or call us.');
      form.reset();
      say('Thank you! Your message has been sent.', 'ok');
    } catch (err) {
      say((err as Error).message || 'Something went wrong. Please try again.', 'error');
    } finally {
      if (button) button.disabled = false;
    }
  });
});
if (new URLSearchParams(location.search).has('sent')) {
  document.querySelectorAll<HTMLElement>('[data-status]').forEach((s) => { s.textContent = 'Thank you! Your message has been sent.'; s.dataset.state = 'ok'; });
}
