// Generates responsive WebP variants of the original images in public/assets/images
// into public/assets/img/ and writes src/data/images.json (dimensions + available widths).
// Originals are kept untouched (they are the full-resolution files downloaded from the old site).
import sharp from 'sharp';
import fs from 'node:fs/promises';
import path from 'node:path';

const SRC = 'public/assets/images';
const OUT = 'public/assets/img';
const WIDTHS = [640, 1280, 2048];
await fs.mkdir(OUT, { recursive: true });
const manifest = {};
for (const file of (await fs.readdir(SRC)).sort()) {
  const ext = path.extname(file).toLowerCase();
  const base = path.basename(file, path.extname(file));
  const input = path.join(SRC, file);
  if (ext === '.svg' || ext === '.gif') { manifest[file] = { svg: true }; continue; }
  const meta = await sharp(input).metadata();
  const widths = [];
  for (const w of WIDTHS) {
    if (w > meta.width && widths.length) break;
    const tw = Math.min(w, meta.width);
    const out = path.join(OUT, `${base}-${tw}.webp`);
    try { await fs.access(out); } catch {
      await sharp(input).rotate().resize({ width: tw, withoutEnlargement: true }).webp({ quality: 80 }).toFile(out);
    }
    widths.push(tw);
    if (tw === meta.width) break;
  }
  manifest[file] = { width: meta.width, height: meta.height, widths, base };
}
await fs.writeFile('src/data/images.json', JSON.stringify(manifest, null, 1));
console.log('optimized', Object.keys(manifest).length, 'images');
