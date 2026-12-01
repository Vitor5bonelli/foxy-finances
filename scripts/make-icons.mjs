// One-off icon generator: node scripts/make-icons.mjs
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import sharp from 'sharp';

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');

const BG = '#16130f';
const ORANGE = '#ff7a1a';
const CREAM = '#fff1de';
const INNER = '#ffc58a';
const DARK = '#1a0e02';

// Fox head, flat/geometric, drawn around (256, 262).
const fox = `
  <polygon fill="${ORANGE}" points="108,88 222,178 290,178 404,88 448,290 256,436 64,290"/>
  <polygon fill="${INNER}" points="134,140 192,186 114,240"/>
  <polygon fill="${INNER}" points="378,140 320,186 398,240"/>
  <polygon fill="${CREAM}" points="64,290 192,298 256,362 320,298 448,290 256,436"/>
  <circle fill="${DARK}" cx="182" cy="256" r="15"/>
  <circle fill="${DARK}" cx="330" cy="256" r="15"/>
  <polygon fill="${DARK}" points="232,396 280,396 256,424"/>`;

const svg = (bgRadius, scale) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="${bgRadius}" fill="${BG}"/>
  <g transform="translate(256 256) scale(${scale}) translate(-256 -262)">${fox}
  </g>
</svg>
`;

const regular = svg(112, 1);
const maskable = svg(0, 0.8);

writeFileSync(join(out, 'icon.svg'), regular);

const png = (s, size, name) =>
  sharp(Buffer.from(s)).resize(size, size).png().toFile(join(out, name));

await Promise.all([
  png(regular, 192, 'icon-192.png'),
  png(regular, 512, 'icon-512.png'),
  png(regular, 180, 'apple-touch-icon.png'),
  png(maskable, 512, 'maskable-512.png'),
]);
console.log('icons written to', out);
