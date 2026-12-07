// Responsive image helper: maps an original /assets/images/<file> path to the WebP variants
// produced by scripts/optimize-images.mjs (public/assets/img/<name>-<width>.webp).
import manifest from '../data/images.json';

type Entry = { width?: number; height?: number; widths?: number[]; base?: string; svg?: boolean };
const m = manifest as Record<string, Entry>;

export function imageInfo(src: string) {
  const file = src.split('/').pop() ?? '';
  const e = m[file];
  if (!e || e.svg || !e.widths?.length) return { src, srcset: undefined as string | undefined, width: e?.width, height: e?.height };
  const srcset = e.widths.map((w) => `/assets/img/${e.base}-${w}.webp ${w}w`).join(', ');
  const largest = e.widths[e.widths.length - 1];
  return { src: `/assets/img/${e.base}-${largest}.webp`, srcset, width: e.width, height: e.height };
}

/** Largest available WebP (used for CSS backgrounds and OG fallbacks). */
export function imageUrl(src: string, maxWidth = 2048) {
  const file = src.split('/').pop() ?? '';
  const e = m[file];
  if (!e || e.svg || !e.widths?.length) return src;
  const w = [...e.widths].reverse().find((x) => x <= maxWidth) ?? e.widths[0];
  return `/assets/img/${e.base}-${w}.webp`;
}
