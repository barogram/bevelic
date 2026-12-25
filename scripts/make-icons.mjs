import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const logo = await readFile(new URL('../static/brand/logo.svg', import.meta.url), 'utf8');
const symbol = await readFile(new URL('../static/brand/symbol.svg', import.meta.url), 'utf8');
const app = logo.replace(' rx="60"', '');
const output = new URL('../static/brand/', import.meta.url);
for (const [name, size, svg] of [
  ['apple-touch-icon.png', 180, app],
  ['app-icon.png', 1024, app],
  ['favicon-32.png', 32, symbol],
]) {
  await sharp(Buffer.from(svg), { density: 144 }).resize(size, size).png().toFile(fileURLToPath(new URL(name, output)));
}
