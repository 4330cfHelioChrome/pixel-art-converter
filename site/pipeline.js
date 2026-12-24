// Image format: { width, height, data } with RGBA bytes.

const toLinear = (v) => {
  v /= 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const toByte = (v) => {
  const s = v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055;
  return Math.round(Math.min(1, Math.max(0, s)) * 255);
};

export function rgbToOklab(r, g, b) {
  const [R, G, B] = [toLinear(r), toLinear(g), toLinear(b)];
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

export function oklabToRgb(L, a, b) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    toByte(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    toByte(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    toByte(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

const dist = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;
const mean = (points) => [0, 1, 2].map((c) => points.reduce((sum, p) => sum + p[c], 0) / points.length);
const nearest = (p, list) => {
  let best = 0;
  let bestDistance = dist(p, list[0]);
  for (let i = 1; i < list.length; i++) {
    const d = dist(p, list[i]);
    if (d < bestDistance) [best, bestDistance] = [i, d];
  }
  return best;
};
const farthest = (points, centers) => {
  let best = points[0];
  let bestDistance = -1;
  for (const p of points) {
    const d = dist(p, centers[nearest(p, centers)]);
    if (d > bestDistance) [best, bestDistance] = [p, d];
  }
  return [best, bestDistance];
};

// Mean color of the larger of two clusters, so edges are not blurred.
function dominant(points) {
  const center = mean(points);
  const [first] = farthest(points, [center]);
  let centers = [first, farthest(points, [first])[0]];
  let groups = [points, []];
  for (let i = 0; i < 4; i++) {
    groups = [[], []];
    for (const p of points) groups[nearest(p, centers)].push(p);
    centers = groups.map((g, k) => (g.length ? mean(g) : centers[k]));
  }
  return mean(groups[0].length >= groups[1].length ? groups[0] : groups[1]);
}

export function downscale(img, block) {
  const width = Math.max(1, Math.round(img.width / block));
  const height = Math.max(1, Math.round(img.height / block));
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    const y0 = Math.floor((y * img.height) / height);
    const y1 = Math.floor(((y + 1) * img.height) / height);
    for (let x = 0; x < width; x++) {
      const x0 = Math.floor((x * img.width) / width);
      const x1 = Math.floor(((x + 1) * img.width) / width);
      const points = [];
      for (let j = y0; j < y1; j++)
        for (let i = x0; i < x1; i++) {
          const o = (j * img.width + i) * 4;
          if (img.data[o + 3] >= 128) points.push(rgbToOklab(img.data[o], img.data[o + 1], img.data[o + 2]));
        }
      if (points.length * 2 < (x1 - x0) * (y1 - y0) || !points.length) continue;
      data.set([...oklabToRgb(...dominant(points)), 255], (y * width + x) * 4);
    }
  }
  return { width, height, data };
}

// Deterministic k-means: farthest-point seeding, then refinement.
// Trains on an evenly spaced sample to stay fast on large images.
function kmeans(all, k) {
  const step = Math.max(1, Math.ceil(all.length / 20000));
  const points = step === 1 ? all : all.filter((_, i) => i % step === 0);
  let centers = [farthest(points, [mean(points)])[0]];
  const closest = points.map((p) => dist(p, centers[0]));
  while (centers.length < k) {
    let far = 0;
    for (let i = 1; i < points.length; i++) if (closest[i] > closest[far]) far = i;
    if (closest[far] < 1e-7) break;
    const center = points[far];
    centers.push(center);
    points.forEach((p, i) => (closest[i] = Math.min(closest[i], dist(p, center))));
  }
  for (let i = 0; i < 8; i++) {
    const groups = centers.map(() => []);
    for (const p of points) groups[nearest(p, centers)].push(p);
    centers = groups.map((g, c) => (g.length ? mean(g) : centers[c]));
  }
  return centers;
}

export function quantize(img, { colors, palette }) {
  const data = new Uint8ClampedArray(img.data);
  const offsets = [];
  const points = [];
  for (let o = 0; o < data.length; o += 4)
    if (data[o + 3]) {
      offsets.push(o);
      points.push(rgbToOklab(data[o], data[o + 1], data[o + 2]));
    }
  if (points.length) {
    const centers = palette ? palette.map((c) => rgbToOklab(...c)) : kmeans(points, colors);
    const rgb = palette ?? centers.map((c) => oklabToRgb(...c));
    points.forEach((p, i) => data.set(rgb[nearest(p, centers)], offsets[i]));
  }
  return { width: img.width, height: img.height, data };
}

// Replaces single pixels that match no neighbor, only if the difference is small.
export function cleanup(img, threshold = 0.1) {
  const { width, height } = img;
  const data = new Uint8ClampedArray(img.data);
  const lab = (o) => rgbToOklab(data[o], data[o + 1], data[o + 2]);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4;
      if (!data[o + 3]) continue;
      const near = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]
        .filter(([i, j]) => i >= 0 && j >= 0 && i < width && j < height)
        .map(([i, j]) => (j * width + i) * 4)
        .filter((n) => data[n + 3]);
      if (!near.length || near.some((n) => [0, 1, 2].every((c) => data[n + c] === data[o + c]))) continue;
      const labs = near.map(lab);
      const own = lab(o);
      const best = nearest(own, labs);
      if (dist(own, labs[best]) < threshold ** 2) data.set(data.subarray(near[best], near[best] + 3), o);
    }
  return { width, height, data };
}

export function convert(img, { block, colors, palette }) {
  return cleanup(quantize(downscale(img, block), { colors, palette }));
}
