// Dev only. From the repo root: node scripts/prepareWorldMap.mjs
// Keep the approved colour painting intact under the washes. Every land pixel belongs
// to exactly one mask. All coordinates are in the original 1774 × 887 painting.
import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const base = 'assets/map/placeholder-world';
const { data, info: { width, height } } = await sharp('assets/_masters/placeholder-world-atlas.png')
  .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
if (width !== 1774 || height !== 887) throw new Error('Recalibrate the map for this master first.');

// The shared edges follow Panama, the Mediterranean, Suez and the Red Sea,
// then the Bosporus, Caucasus and Urals. These cuts never draw visible lines.
const regions = [
  ['antarctica', [[0, 774], [width, 774], [width, height], [0, height]]],
  ['northAmerica', [[0, 0], [790, 0], [790, 81], [702, 100], [620, 230], [563, 390], [483, 399], [462, 428], [450, 450], [0, 450]]],
  ['southAmerica', [[220, 390], [713, 390], [725, 772], [220, 772]]],
  ['africa', [[711, 293], [792, 293], [835, 285], [914, 286], [919, 299], [1018, 311], [1053, 320], [1059, 345],
    [1098, 417], [1190, 421], [1180, 720], [716, 718]]],
  ['europe', [[690, 0], [1195, 0], [1170, 94], [1162, 174], [1139, 210], [1146, 249], [1106, 239],
    [1050, 239], [1013, 260], [1015, 284], [1034, 303], [1018, 311], [712, 302]]],
  ['oceania', [[0, 540], [1500, 540], [1518, 469], [width, 465], [width, 774], [0, 774]]],
  ['asia', []], // Remaining land, including the Arabian peninsula.
];
const cell = 5;
const cols = Math.ceil(width / cell);
const rows = Math.ceil(height / cell);
const votes = new Uint16Array(rows * cols * regions.length);
const bounds = {};
const claimed = new Uint8Array(width * height);
function slug(key) {
  return key.replace('America', '-america');
}

// Drop transparent fringe noise. Open the narrow strait where the generated
// shoreline rims touch between Gibraltar and Tangier.
for (let i = 0; i < claimed.length; i++) {
  const a = i * 4 + 3;
  const x = i % width;
  const y = Math.floor(i / width);
  if (data[a] < 20 || (x >= 780 && x <= 818 && y >= 291 && y <= 294)) data[a] = 0;
  else if (data[a] > 235) data[a] = 255;
}
await sharp(data, { raw: { width, height, channels: 4 } })
  .webp({ quality: 91, alphaQuality: 100, effort: 5 }).toFile(base + '-atlas.webp');

for (const [index, [key, points]] of regions.entries()) {
  const clip = points.length ? await sharp(Buffer.from(
    `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg"><polygon points="${points.join(' ')}"/></svg>`
  )).extractChannel('alpha').raw().toBuffer() : null;
  const alpha = Buffer.alloc(width * height * 4);
  let x0 = width, x1 = 0, y0 = height, y1 = 0;
  for (let i = 0; i < claimed.length; i++) {
    const a = data[4 * i + 3];
    if (!a || claimed[i] || (clip && clip[i] < 128)) continue;
    const x = i % width;
    const y = Math.floor(i / width);
    claimed[i] = 1;
    alpha[4 * i + 3] = a;
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
    const bin = Math.floor(y / cell) * cols + Math.floor(x / cell);
    votes[bin * regions.length + index] += a;
  }
  const crop = { left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 };
  bounds[key] = { x: x0, y: y0, width: crop.width, height: crop.height };
  await sharp(alpha, { raw: { width, height, channels: 4 } }).extract(crop)
    .webp({ lossless: true, effort: 5 }).toFile(base + '-' + slug(key) + '-mask.webp');
}

// A small lookup table follows the actual coasts, including islands. Dots are ocean.
const hits = Array.from({ length: rows }, (_, row) => {
  let line = '';
  for (let col = 0; col < cols; col++) {
    const start = (row * cols + col) * regions.length;
    const counts = votes.subarray(start, start + regions.length);
    const max = Math.max(...counts);
    line += max >= 255 ? counts.indexOf(max) : '.';
  }
  return line;
});
const keys = regions.map(([key]) => key);
await writeFile('src/features/map/placeholder-world.json',
  JSON.stringify({ width, height, bounds, keys, cell, hits }, null, 2) + '\n');
console.log(bounds);
