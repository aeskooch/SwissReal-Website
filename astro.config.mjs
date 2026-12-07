// @ts-check
import { defineConfig } from 'astro/config';

// Static build. Pages are written as flat files (about.html, projects/era-in-maple-ridge.html)
// so URLs keep the exact paths of the old site, including /projects/Industrial and the blog
// slug that ends with a period. server.mjs serves them without the .html extension.
export default defineConfig({
  site: 'https://www.swissreal.com',
  output: 'static',
  trailingSlash: 'never',
  build: { format: 'file', assets: '_astro' },
  compressHTML: true,
  devToolbar: { enabled: false },
});
