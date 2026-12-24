import test from 'node:test';
import assert from 'node:assert/strict';
import { rgbToOklab, oklabToRgb, downscale, quantize, cleanup, convert } from '../site/pipeline.js';
import { PALETTES } from '../site/palettes.js';

const make = (width, height, fn) => {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) data.set([...fn(x, y), 255].slice(0, 4), (y * width + x) * 4);
  return { width, height, data };
};
const colors = (img) => {
  const set = new Set();
  for (let i = 0; i < img.data.length; i += 4)
    if (img.data[i + 3]) set.add(img.data.slice(i, i + 3).join());
  return set;
};
const pixel = (img, x, y) => [...img.data.slice((y * img.width + x) * 4, (y * img.width + x) * 4 + 3)];

test('color round trip', () => {
  for (const rgb of [[0, 0, 0], [255, 255, 255], [12, 200, 99], [255, 0, 128]])
    oklabToRgb(...rgbToOklab(...rgb)).forEach((v, i) => assert.ok(Math.abs(v - rgb[i]) <= 1));
});
test('keeps hard edge', () => {
  const out = downscale(make(4, 4, (x) => (x < 2 ? [0, 0, 0] : [255, 255, 255])), 2);
  assert.deepEqual([...colors(out)].sort(), ['0,0,0', '255,255,255']);
});
test('dominant color wins', () => {
  const out = downscale(make(2, 2, (x, y) => (x && y ? [0, 0, 255] : [255, 0, 0])), 2);
  assert.deepEqual(pixel(out, 0, 0), [255, 0, 0]);
});
test('tiny image', () => {
  const out = downscale(make(1, 1, () => [9, 9, 9]), 8);
  assert.deepEqual([out.width, out.height], [1, 1]);
});
test('output size', () => {
  const out = downscale(make(10, 6, () => [9, 9, 9]), 4);
  assert.deepEqual([out.width, out.height], [3, 2]);
});

const gradient = make(32, 8, (x, y) => [x * 8, y * 30, 120]);
test('limits colors', () => assert.ok(colors(quantize(gradient, { colors: 4 })).size <= 4));
test('few colors unchanged', () => {
  const img = make(4, 4, (x) => (x < 2 ? [10, 20, 30] : [200, 100, 50]));
  assert.deepEqual(colors(quantize(img, { colors: 16 })), colors(img));
});
test('deterministic', () => assert.deepEqual(quantize(gradient, { colors: 8 }), quantize(gradient, { colors: 8 })));
test('preset only', () => {
  const allowed = new Set(PALETTES.gameboy.map((c) => c.join()));
  for (const c of colors(quantize(gradient, { colors: 16, palette: PALETTES.gameboy }))) assert.ok(allowed.has(c));
});
test('transparent stays', () => {
  const img = make(4, 4, () => [50, 60, 70, 0]);
  const out = convert(img, { block: 2, colors: 8 });
  assert.ok(out.data.every((v, i) => i % 4 !== 3 || v === 0));
});
test('removes close stray', () => {
  const img = make(3, 3, (x, y) => (x === 1 && y === 1 ? [108, 100, 100] : [100, 100, 100]));
  assert.deepEqual(pixel(cleanup(img), 1, 1), [100, 100, 100]);
});
test('keeps highlight', () => {
  const img = make(3, 3, (x, y) => (x === 1 && y === 1 ? [255, 255, 255] : [0, 0, 0]));
  assert.deepEqual(pixel(cleanup(img), 1, 1), [255, 255, 255]);
});
test('no stray swap', () => {
  const img = make(4, 3, (x, y) => (y === 1 && (x === 1 || x === 2) ? [x === 1 ? 100 : 110, 100, 100] : [0, 0, 0]));
  const out = cleanup(img, 1);
  assert.notDeepEqual([pixel(out, 1, 1)[0], pixel(out, 2, 1)[0]], [110, 100]);
});
test('large image stays fast', () => {
  let seed = 1;
  const noise = () => (seed = (seed * 48271) % 2147483647) % 256;
  const img = make(512, 512, () => [noise(), noise(), noise()]);
  const start = performance.now();
  quantize(img, { colors: 64 });
  assert.ok(performance.now() - start < 1500);
});
