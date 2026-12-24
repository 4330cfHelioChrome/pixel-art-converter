import { PALETTES } from './palettes.js';
import { fitSize } from './fit.js';

const $ = (id) => document.getElementById(id);
let source = null;
let pixels = null;
let request = 0;
let timer;
let job = 0;
let busy = false;
let pending = null;
const worker = new Worker('worker.js', { type: 'module' });

// One conversion at a time; only the latest request waits its turn.
function render() {
  if (!source) return;
  pending = {
    id: ++job,
    image: { width: source.width, height: source.height, data: source.data },
    options: {
      block: Number($('block').value),
      colors: Number($('colors').value),
      palette: PALETTES[$('palette').value],
    },
  };
  $('download').disabled = true;
  $('size').textContent = '(converting…)';
  send();
}

function send() {
  if (busy || !pending) return;
  busy = true;
  worker.postMessage(pending);
  pending = null;
}

worker.onmessage = ({ data: { id, image } }) => {
  busy = false;
  if (id !== job) return send();
  pixels = image;
  const canvas = $('result');
  canvas.width = pixels.width;
  canvas.height = pixels.height;
  canvas.getContext('2d').putImageData(new ImageData(pixels.data, pixels.width, pixels.height), 0, 0);
  $('size').textContent = `(${pixels.width}×${pixels.height})`;
  $('download').disabled = false;
};

async function load(file) {
  if (!file) return;
  const current = ++request;
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    if (current !== request) return;
    $('error').textContent = 'Could not read that file. Please choose an image.';
    $('error').hidden = false;
    return;
  }
  if (current !== request) return;
  $('error').hidden = true;
  const { width, height } = fitSize(bitmap.width, bitmap.height);
  const canvas = $('original');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  source = context.getImageData(0, 0, width, height);
  $('panes').hidden = false;
  render();
}

function download() {
  // Integer upscale so the saved PNG stays sharp.
  const scale = Math.max(1, Math.floor(1024 / Math.max(pixels.width, pixels.height)));
  const canvas = document.createElement('canvas');
  canvas.width = pixels.width * scale;
  canvas.height = pixels.height * scale;
  const context = canvas.getContext('2d');
  context.imageSmoothingEnabled = false;
  context.drawImage($('result'), 0, 0, canvas.width, canvas.height);
  canvas.toBlob((blob) => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'pixel-art.png';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });
}

function syncControls() {
  $('blockValue').textContent = $('block').value;
  $('colorsValue').textContent = $('colors').value;
  $('colors').disabled = $('palette').value !== '';
}

syncControls();
for (const id of ['block', 'colors', 'palette'])
  $(id).addEventListener('input', () => {
    syncControls();
    clearTimeout(timer);
    timer = setTimeout(render, 120);
  });
$('file').addEventListener('change', (e) => {
  load(e.target.files[0]);
  e.target.value = '';
});
$('download').addEventListener('click', download);
// Handle drops on the whole page so the browser never opens the file itself.
addEventListener('dragover', (e) => {
  e.preventDefault();
  $('drop').classList.add('over');
});
addEventListener('dragleave', (e) => {
  if (!e.relatedTarget) $('drop').classList.remove('over');
});
addEventListener('drop', (e) => {
  e.preventDefault();
  $('drop').classList.remove('over');
  load(e.dataTransfer.files[0]);
});
