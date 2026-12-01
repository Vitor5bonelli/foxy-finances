import { readdirSync, readFileSync } from 'node:fs';
import { join, extname } from 'node:path';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const LIMIT_KB = 150;
const assetsDir = fileURLToPath(new URL('../dist/assets/', import.meta.url));

const jsFiles = readdirSync(assetsDir).filter((file) => extname(file) === '.js');

let totalBytes = 0;
for (const file of jsFiles) {
  const gzipped = gzipSync(readFileSync(join(assetsDir, file))).length;
  totalBytes += gzipped;
  console.log(`${file}: ${(gzipped / 1024).toFixed(2)} KB (gzip)`);
}

const totalKb = totalBytes / 1024;
console.log(`Total JS (gzip): ${totalKb.toFixed(2)} KB (limite ${LIMIT_KB} KB)`);

if (totalKb > LIMIT_KB) {
  console.error(`Tamanho excede o limite de ${LIMIT_KB} KB`);
  process.exit(1);
}
