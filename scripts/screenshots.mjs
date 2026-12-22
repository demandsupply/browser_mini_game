#!/usr/bin/env node
// Lists the screenshot names expected by the GDD ("Momenti chiave per gli screenshot")
// and checks that e2e/__screenshots__/<name>.png exists for each. Exit 0 when all exist.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { deflateSync, inflateSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const gdd = readFileSync(join(root, 'docs/GDD.md'), 'utf8');

export function expectedNames(text) {
  const names = [];
  for (const line of text.split('\n')) {
    if (!line.startsWith('**Momenti chiave per gli screenshot:**')) continue;
    // Each moment is written as `name` (description); other backticks are not names.
    for (const m of line.matchAll(/`([a-z0-9-]+)` \(/g)) names.push(m[1]);
  }
  return names;
}

export const ITCH_IMAGES = ['l1-look', 'l2-page', 'l3-keypad', 'l8-portrait', 'l10-armed'];
export const COVER = { name: 'cover', width: 630, height: 500 };

function crc32(buf) {
  let c = ~0;
  for (const b of buf) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

/** Reads width and height from a PNG header. */
export function pngSize(buf) {
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

/** Decodes an 8-bit RGBA non-interlaced PNG into raw pixels. */
function decodePng(buf) {
  const { width, height } = pngSize(buf);
  if (buf[24] !== 8 || buf[25] !== 6 || buf[28] !== 0) throw new Error('unsupported PNG format');
  const idat = [];
  for (let o = 8; o < buf.length;) {
    const len = buf.readUInt32BE(o);
    if (buf.toString('latin1', o + 4, o + 8) === 'IDAT') idat.push(buf.subarray(o + 8, o + 8 + len));
    o += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * 4;
  const px = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const f = raw[y * (stride + 1)];
    const src = y * (stride + 1) + 1;
    for (let x = 0; x < stride; x++) {
      const a = x >= 4 ? px[y * stride + x - 4] : 0;
      const b = y > 0 ? px[(y - 1) * stride + x] : 0;
      const c = x >= 4 && y > 0 ? px[(y - 1) * stride + x - 4] : 0;
      let v = raw[src + x];
      if (f === 1) v += a;
      else if (f === 2) v += b;
      else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      px[y * stride + x] = v & 255;
    }
  }
  return { width, height, px };
}

function encodePng({ width, height, px }) {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) px.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  const chunk = (type, data) => {
    const out = Buffer.alloc(12 + data.length);
    out.writeUInt32BE(data.length, 0);
    out.write(type, 4, 'latin1');
    data.copy(out, 8);
    out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  head[8] = 8;
  head[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', head),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** Crops the image (anchored to the right, where Pip stands)  to the target aspect ratio and scales it down with a box filter. */
export function coverFrom(png, width, height) {
  const img = decodePng(png);
  const cw = Math.min(img.width, Math.round((img.height * width) / height));
  const ch = Math.min(img.height, Math.round((img.width * height) / width));
  const x0 = img.width - cw;
  const y0 = img.height - ch;
  const out = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    const ya = y0 + Math.floor((y * ch) / height);
    const yb = Math.max(ya + 1, y0 + Math.floor(((y + 1) * ch) / height));
    for (let x = 0; x < width; x++) {
      const xa = x0 + Math.floor((x * cw) / width);
      const xb = Math.max(xa + 1, x0 + Math.floor(((x + 1) * cw) / width));
      const sum = [0, 0, 0, 0];
      for (let yy = ya; yy < yb; yy++)
        for (let xx = xa; xx < xb; xx++)
          for (let k = 0; k < 4; k++) sum[k] += img.px[(yy * img.width + xx) * 4 + k];
      const n = (yb - ya) * (xb - xa);
      for (let k = 0; k < 4; k++) out[(y * width + x) * 4 + k] = Math.round(sum[k] / n);
    }
  }
  return encodePng({ width, height, px: out });
}

if (process.argv.includes('--itch')) {
  const dir = join(root, 'docs/itch');
  const src = (n) => join(root, 'e2e/__screenshots__', `${n}.png`);
  if (process.argv.includes('--check')) {
    const problems = [];
    for (const n of ITCH_IMAGES) {
      const f = join(dir, `${n}.png`);
      if (!existsSync(f)) problems.push(`missing: ${n}.png`);
      else {
        const { width, height } = pngSize(readFileSync(f));
        if (width < 640 || height < 360)
          problems.push(`too small: ${n}.png ${String(width)}x${String(height)}`);
      }
    }
    const cf = join(dir, `${COVER.name}.png`);
    if (!existsSync(cf)) problems.push(`missing: ${COVER.name}.png`);
    else {
      const { width, height } = pngSize(readFileSync(cf));
      if (width !== COVER.width || height !== COVER.height)
        problems.push(
          `cover is ${String(width)}x${String(height)}, expected ${String(COVER.width)}x${String(COVER.height)}`,
        );
    }
    console.log(`itch images: ${String(problems.length)} problems`);
    for (const p of problems) console.log(p);
    process.exit(problems.length === 0 ? 0 : 1);
  }
  mkdirSync(dir, { recursive: true });
  for (const n of ITCH_IMAGES) copyFileSync(src(n), join(dir, `${n}.png`));
  writeFileSync(
    join(dir, `${COVER.name}.png`),
    coverFrom(readFileSync(src('l1-look')), COVER.width, COVER.height),
  );
  console.log(`wrote ${String(ITCH_IMAGES.length + 1)} images to docs/itch`);
  process.exit(0);
}

const names = expectedNames(gdd);
if (process.argv.includes('--check')) {
  const missing = names.filter((n) => !existsSync(join(root, 'e2e/__screenshots__', `${n}.png`)));
  console.log(`${String(names.length)} expected screenshots, ${String(missing.length)} missing`);
  for (const n of missing) console.log(`missing: ${n}`);
  process.exit(missing.length === 0 ? 0 : 1);
} else {
  for (const n of names) console.log(n);
}
