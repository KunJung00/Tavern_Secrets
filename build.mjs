// Bundles everything into one HTML file that opens by double-click.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const out = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', write: false });
const js = out.outputFiles[0].text.replaceAll('</script', '<\\/script');
const html = readFileSync('index.html', 'utf8')
  .replace(/<script type="importmap">.*?<\/script>\r?\n/s, '')
  .replace('<link rel="stylesheet" href="style.css">', () => `<style>\n${readFileSync('style.css', 'utf8')}</style>`)
  .replace(/src="(assets\/[\w-]+\.webp)"/g, (_, file) => `src="data:image/webp;base64,${readFileSync(file, 'base64')}"`)
  .replace('href="assets/favicon.png"', () => `href="data:image/png;base64,${readFileSync('assets/favicon.png', 'base64')}"`)
  .replace('<script type="module" src="src/main.js"></script>', () => `<script>${js}</script>`);
mkdirSync('dist', { recursive: true });
writeFileSync('dist/tavern-secrets.html', html);
console.log('dist/tavern-secrets.html', (html.length / 1024).toFixed(0), 'KB');
