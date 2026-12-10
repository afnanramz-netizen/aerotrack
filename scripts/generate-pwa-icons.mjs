// Regenerates the PWA home-screen icons (public/icon-*.png,
// public/apple-touch-icon.png) from the app's src/app/icon.svg. Run after
// changing that SVG: `node scripts/generate-pwa-icons.mjs`.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const svg = readFileSync(fileURLToPath(new URL('../src/app/icon.svg', import.meta.url)));

const targets = [
  { file: fileURLToPath(new URL('../public/icon-192.png', import.meta.url)), size: 192 },
  { file: fileURLToPath(new URL('../public/icon-512.png', import.meta.url)), size: 512 },
  { file: fileURLToPath(new URL('../public/apple-touch-icon.png', import.meta.url)), size: 180 },
];

for (const { file, size } of targets) {
  await sharp(svg, { density: 384 }).resize(size, size).png().toFile(file);
  console.log('wrote', file, size);
}
