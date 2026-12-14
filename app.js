'use strict';

/* ------------------------------------------------------------------ *
 *  Overprint — a two-ink print studio
 *  Image → luminance → two AM screens (or a Bayer dither) → paper.
 * ------------------------------------------------------------------ */

const PREVIEW_MAX_W = 1200;
const PREVIEW_MAX_H = 1400;
const EXPORT_MAX_W = 2400;
const EXPORT_MAX_H = 4000;
const RAD = Math.PI / 180;

const PRESETS = [
  { name: 'Risograph', inkA: '#2b5cff', inkB: '#ff4f7b', paper: '#f4efe4' },
  { name: 'Solar', inkA: '#c73527', inkB: '#f08a24', paper: '#f6efdd' },
  { name: 'Sea glass', inkA: '#0b6e5b', inkB: '#7dcfb6', paper: '#f0eadb' },
  { name: 'Midnight', inkA: '#1f2a5a', inkB: '#ff6b5b', paper: '#eae2d3' },
  { name: 'Graphite', inkA: '#161616', inkB: '#8a8a8a', paper: '#f1ece1' },
];

const BAYER = [
  0, 32, 8, 40, 2, 34, 10, 42,
  48, 16, 56, 24, 50, 18, 58, 26,
  12, 44, 4, 36, 14, 46, 6, 38,
  60, 28, 52, 20, 62, 30, 54, 22,
  3, 35, 11, 43, 1, 33, 9, 41,
  51, 19, 59, 27, 49, 17, 57, 25,
  15, 47, 7, 39, 13, 45, 5, 37,
  63, 31, 55, 23, 61, 29, 53, 21,
];

const state = {
  inkA: '#2b5cff',
  inkB: '#ff4f7b',
  paper: '#f4efe4',
  mode: 'halftone',
  cell: 6,
  misreg: 2,
  grain: 30,
  contrast: 100,
  sourceName: 'Meridian',
  sourceType: 'Built-in sample',
  sourceImage: null,
  sourceW: 1200,
  sourceH: 900,
  previewW: 1200,
  previewH: 900,
  compare: false,
  preset: 'Risograph',
};

/* ------------------------------------------------------------------ *
 *  DOM
 * ------------------------------------------------------------------ */

const printCanvas = document.getElementById('printCanvas');
const sourceCanvas = document.getElementById('sourceCanvas');
const thumb = document.getElementById('thumb');
const sourceName = document.getElementById('sourceName');
const sourceType = document.getElementById('sourceType');
const sourceDims = document.getElementById('sourceDims');
const captionSource = document.getElementById('captionSource');
const captionPrint = document.getElementById('captionPrint');
const inkAInput = document.getElementById('inkA');
const inkBInput = document.getElementById('inkB');
const paperInput = document.getElementById('paper');
const inkAHex = document.getElementById('inkAHex');
const inkBHex = document.getElementById('inkBHex');
const paperHex = document.getElementById('paperHex');
const presetsEl = document.getElementById('presets');
const modeGroup = document.getElementById('modeGroup');
const cellInput = document.getElementById('cell');
const misregInput = document.getElementById('misreg');
const grainInput = document.getElementById('grain');
const contrastInput = document.getElementById('contrast');
const cellVal = document.getElementById('cellVal');
const misregVal = document.getElementById('misregVal');
const grainVal = document.getElementById('grainVal');
const contrastVal = document.getElementById('contrastVal');
const compareBtn = document.getElementById('compareBtn');
const uploadBtn = document.getElementById('uploadBtn');
const sampleBtn = document.getElementById('sampleBtn');
const fileInput = document.getElementById('fileInput');
const exportBtn = document.getElementById('exportBtn');
const stage = document.getElementById('stage');
const printFrame = document.getElementById('printFrame');
const toastEl = document.getElementById('toast');

let toastTimer = null;
let renderQueued = false;

/* ------------------------------------------------------------------ *
 *  Utilities
 * ------------------------------------------------------------------ */

function clamp(v, min = 0, max = 1) {
  return v < min ? min : v > max ? max : v;
}

function clamp255(v) {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toast(message) {
  toastEl.textContent = message;
  toastEl.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 2200);
}

/* ------------------------------------------------------------------ *
 *  Sample art
 * ------------------------------------------------------------------ */

function makeSample() {
  const c = document.createElement('canvas');
  c.width = 1200;
  c.height = 900;
  const g = c.getContext('2d');

  const sky = g.createLinearGradient(0, 0, 0, 720);
  sky.addColorStop(0, '#575653');
  sky.addColorStop(0.5, '#918c83');
  sky.addColorStop(1, '#d8d1c1');
  g.fillStyle = sky;
  g.fillRect(0, 0, 1200, 900);

  const sunX = 820;
  const sunY = 274;
  const glow = g.createRadialGradient(sunX, sunY, 0, sunX, sunY, 360);
  glow.addColorStop(0, 'rgba(255, 253, 244, 1)');
  glow.addColorStop(0.22, 'rgba(255, 250, 238, 0.85)');
  glow.addColorStop(0.55, 'rgba(255, 246, 226, 0.22)');
  glow.addColorStop(1, 'rgba(255, 246, 226, 0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, 1200, 900);

  g.fillStyle = '#fdf9ee';
  g.beginPath();
  g.arc(sunX, sunY, 102, 0, Math.PI * 2);
  g.fill();

  const ridge = (base, amp, color, phase) => {
    g.beginPath();
    g.moveTo(0, 900);
    for (let x = 0; x <= 1200; x += 6) {
      const y = base
        + Math.sin(x * 0.0042 + phase) * amp
        + Math.sin(x * 0.0121 + phase * 2.3) * amp * 0.42
        + Math.sin(x * 0.027 + phase * 4.1) * amp * 0.12;
      g.lineTo(x, y);
    }
    g.lineTo(1200, 900);
    g.closePath();
    g.fillStyle = color;
    g.fill();
  };

  ridge(486, 27, '#8c877d', 1.1);
  ridge(566, 35, '#5d5952', 2.6);
  ridge(662, 31, '#35322d', 0.4);
  ridge(782, 24, '#171615', 3.3);
  ridge(854, 16, '#302d28', 5.2);

  // A few birds, drawn as tiny ink marks.
  g.strokeStyle = 'rgba(18, 17, 16, 0.78)';
  g.lineWidth = 2.1;
  g.lineCap = 'round';
  for (const [x, y, s] of [[565, 232, 12], [612, 208, 10], [648, 248, 8]]) {
    g.beginPath();
    g.moveTo(x - s, y);
    g.quadraticCurveTo(x - s * 0.45, y - s * 0.45, x, y);
    g.quadraticCurveTo(x + s * 0.45, y - s * 0.45, x + s, y);
    g.stroke();
  }

  return c;
}

/* ------------------------------------------------------------------ *
 *  Print renderer
 * ------------------------------------------------------------------ */

function halftone(x, y, cell, angle, density) {
  if (density <= 0.001) return false;
  const a = angle * RAD;
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const u = x * ca + y * sa;
  const v = -x * sa + y * ca;
  const cu = (Math.floor(u / cell) + 0.5) * cell;
  const cv = (Math.floor(v / cell) + 0.5) * cell;
  const dx = u - cu;
  const dy = v - cv;
  const radius = cell * 0.5 * Math.sqrt(density) * 1.42;
  return dx * dx + dy * dy <= radius * radius;
}

function renderPrint(ctx, w, h, scale) {
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = w;
  srcCanvas.height = h;
  const sctx = srcCanvas.getContext('2d', { willReadFrequently: true });
  sctx.fillStyle = '#101010';
  sctx.fillRect(0, 0, w, h);
  sctx.drawImage(state.sourceImage, 0, 0, w, h);

  const data = sctx.getImageData(0, 0, w, h).data;
  const out = ctx.createImageData(w, h);
  const od = out.data;

  const [pr, pg, pb] = hexToRgb(state.paper);
  const [ar, ag, ab] = hexToRgb(state.inkA);
  const [br, bg, bb] = hexToRgb(state.inkB);

  const cell = Math.max(2, state.cell * scale);
  const mis = state.misreg * scale;
  const contrast = state.contrast / 100;
  const grain = (state.grain / 100) * 46;
  const halftoneMode = state.mode === 'halftone';

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const lum = (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
      const L = clamp(0.5 + (lum - 0.5) * contrast);

      const dA = clamp((0.585 - L) * 2.1);
      let dotA;
      if (halftoneMode) {
        dotA = halftone(x, y, cell, 15, dA);
      } else {
        dotA = (BAYER[(y & 7) * 8 + (x & 7)] / 64) < dA;
      }

      const xb = x + mis;
      const yb = y + mis;
      const xbi = xb < 0 ? 0 : xb >= w ? w - 1 : xb | 0;
      const ybi = yb < 0 ? 0 : yb >= h ? h - 1 : yb | 0;
      const i2 = (ybi * w + xbi) * 4;
      const lumB = (0.2126 * data[i2] + 0.7152 * data[i2 + 1] + 0.0722 * data[i2 + 2]) / 255;
      const LB = clamp(0.5 + (lumB - 0.5) * contrast);
      const dB = clamp(1 - Math.abs(LB - 0.56) / 0.42) * 0.9;

      let dotB;
      if (halftoneMode) {
        dotB = halftone(xb, yb, cell, 75, dB);
      } else {
        dotB = (BAYER[(ybi & 7) * 8 + (xbi & 7)] / 64) < dB;
      }

      let r = pr;
      let g = pg;
      let b = pb;
      if (dotA) {
        r = (r * ar) / 255;
        g = (g * ag) / 255;
        b = (b * ab) / 255;
      }
      if (dotB) {
        r = (r * br) / 255;
        g = (g * bg) / 255;
        b = (b * bb) / 255;
      }
      if (grain > 0) {
        const n = (Math.random() - 0.5) * grain;
        r += n;
        g += n;
        b += n;
      }

      od[i] = clamp255(r);
      od[i + 1] = clamp255(g);
      od[i + 2] = clamp255(b);
      od[i + 3] = 255;
    }
  }

  ctx.putImageData(out, 0, 0);
}

/* ------------------------------------------------------------------ *
 *  Preview / source
 * ------------------------------------------------------------------ */

function fitPreview() {
  const scale = Math.min(
    1,
    PREVIEW_MAX_W / state.sourceW,
    PREVIEW_MAX_H / state.sourceH
  );
  return {
    w: Math.max(2, Math.round(state.sourceW * scale)),
    h: Math.max(2, Math.round(state.sourceH * scale)),
  };
}

function renderPreview() {
  if (!state.sourceImage) return;
  const { w, h } = fitPreview();
  state.previewW = w;
  state.previewH = h;

  printCanvas.width = w;
  printCanvas.height = h;
  sourceCanvas.width = w;
  sourceCanvas.height = h;

  renderPrint(printCanvas.getContext('2d'), w, h, 1);

  const sctx = sourceCanvas.getContext('2d');
  sctx.fillStyle = '#0e0d10';
  sctx.fillRect(0, 0, w, h);
  sctx.drawImage(state.sourceImage, 0, 0, w, h);

  updateThumb();
  updateSourceMeta();
  updateCaption();
  applyCompare();
}

function scheduleRender() {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => {
    renderQueued = false;
    renderPreview();
  });
}

function updateThumb() {
  const ctx = thumb.getContext('2d');
  const w = thumb.width;
  const h = thumb.height;
  ctx.fillStyle = '#0d0c10';
  ctx.fillRect(0, 0, w, h);
  if (!state.sourceImage) return;
  const scale = Math.min(w / state.sourceW, h / state.sourceH);
  const dw = state.sourceW * scale;
  const dh = state.sourceH * scale;
  ctx.drawImage(state.sourceImage, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

function updateSourceMeta() {
  sourceName.textContent = state.sourceName;
  sourceType.textContent = state.sourceType;
  const dims = `${state.sourceW} × ${state.sourceH}`;
  sourceDims.textContent = dims;
  captionSource.textContent = `${state.sourceName} · ${dims}`;
}

function updateCaption() {
  const detail = state.compare
    ? 'Original image'
    : state.mode === 'halftone'
      ? `Halftone · ${state.cell} px cell · ${state.misreg} px off-reg`
      : `Dither · ${state.misreg} px off-reg`;
  captionPrint.textContent = detail;
}

function applyCompare() {
  printCanvas.hidden = state.compare;
  sourceCanvas.hidden = !state.compare;
  compareBtn.setAttribute('aria-pressed', String(state.compare));
  compareBtn.textContent = state.compare ? 'Print' : 'Original';
}

/* ------------------------------------------------------------------ *
 *  Source loading
 * ------------------------------------------------------------------ */

function loadSample() {
  const sample = makeSample();
  state.sourceImage = sample;
  state.sourceW = sample.width;
  state.sourceH = sample.height;
  state.sourceName = 'Meridian';
  state.sourceType = 'Built-in sample';
  state.compare = false;
  renderPreview();
}

async function loadFile(file) {
  if (!file || !file.type.startsWith('image/')) {
    toast('That file is not an image');
    return;
  }
  try {
    const bitmap = await createImageBitmap(file);
    const max = 2000;
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close?.();

    state.sourceImage = canvas;
    state.sourceW = w;
    state.sourceH = h;
    state.sourceName = file.name.replace(/\.[^.]+$/, '').slice(0, 40) || 'Untitled';
    state.sourceType = 'Uploaded image';
    state.compare = false;
    renderPreview();
    toast('Image loaded');
  } catch (_) {
    toast('Could not read that image');
  }
}

/* ------------------------------------------------------------------ *
 *  UI
 * ------------------------------------------------------------------ */

function buildPresets() {
  presetsEl.innerHTML = '';
  for (const preset of PRESETS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'preset';
    btn.dataset.name = preset.name;
    btn.innerHTML = `<span class="preset-dots" style="--a:${preset.inkA};--b:${preset.inkB}"><span></span><span></span></span>${preset.name}`;
    btn.addEventListener('click', () => {
      state.inkA = preset.inkA;
      state.inkB = preset.inkB;
      state.paper = preset.paper;
      state.preset = preset.name;
      syncInkControls();
      markPreset();
      scheduleRender();
    });
    presetsEl.append(btn);
  }
}

function markPreset() {
  for (const btn of presetsEl.querySelectorAll('.preset')) {
    btn.classList.toggle('is-active', btn.dataset.name === state.preset);
  }
}

function syncInkControls() {
  inkAInput.value = state.inkA;
  inkBInput.value = state.inkB;
  paperInput.value = state.paper;
  inkAHex.textContent = state.inkA.toUpperCase();
  inkBHex.textContent = state.inkB.toUpperCase();
  paperHex.textContent = state.paper.toUpperCase();
  printFrame.style.background = state.paper;
}

function updateScreenControls() {
  cellInput.value = String(state.cell);
  misregInput.value = String(state.misreg);
  grainInput.value = String(state.grain);
  contrastInput.value = String(state.contrast);
  cellInput.disabled = state.mode === 'dither';
  cellVal.textContent = String(state.cell);
  misregVal.textContent = String(state.misreg);
  grainVal.textContent = String(state.grain);
  contrastVal.textContent = String(state.contrast);
  for (const btn of modeGroup.querySelectorAll('button')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.mode === state.mode));
  }
}

function customInk() {
  state.preset = null;
  markPreset();
}

for (const [input, key, hex] of [
  [inkAInput, 'inkA', inkAHex],
  [inkBInput, 'inkB', inkBHex],
  [paperInput, 'paper', paperHex],
]) {
  input.addEventListener('input', () => {
    state[key] = input.value;
    hex.textContent = input.value.toUpperCase();
    if (key === 'paper') printFrame.style.background = input.value;
    customInk();
    scheduleRender();
  });
}

modeGroup.addEventListener('click', (event) => {
  const btn = event.target.closest('button[data-mode]');
  if (!btn) return;
  state.mode = btn.dataset.mode;
  updateScreenControls();
  updateCaption();
  scheduleRender();
});

for (const [input, key, out] of [
  [cellInput, 'cell', cellVal],
  [misregInput, 'misreg', misregVal],
  [grainInput, 'grain', grainVal],
  [contrastInput, 'contrast', contrastVal],
]) {
  input.addEventListener('input', () => {
    state[key] = Number(input.value);
    out.textContent = input.value;
    updateCaption();
    scheduleRender();
  });
}

compareBtn.addEventListener('click', () => {
  state.compare = !state.compare;
  applyCompare();
  updateCaption();
});

uploadBtn.addEventListener('click', () => fileInput.click());
sampleBtn.addEventListener('click', () => {
  loadSample();
  toast('Sample loaded');
});

fileInput.addEventListener('change', () => {
  const file = fileInput.files?.[0];
  if (file) loadFile(file);
  fileInput.value = '';
});

// Drop an image anywhere on the stage.
for (const eventName of ['dragenter', 'dragover']) {
  stage.addEventListener(eventName, (event) => {
    event.preventDefault();
    stage.style.borderColor = 'rgba(244,239,228,0.4)';
  });
}
for (const eventName of ['dragleave', 'drop']) {
  stage.addEventListener(eventName, (event) => {
    event.preventDefault();
    stage.style.borderColor = '';
  });
}
stage.addEventListener('drop', (event) => {
  const file = event.dataTransfer?.files?.[0];
  if (file) loadFile(file);
});

// Paste an image from the clipboard.
window.addEventListener('paste', (event) => {
  const items = event.clipboardData?.items;
  if (!items) return;
  for (const item of items) {
    if (item.type.startsWith('image/')) {
      const file = item.getAsFile();
      if (file) loadFile(file);
      break;
    }
  }
});

exportBtn.addEventListener('click', () => {
  if (!state.sourceImage) {
    toast('Load an image first');
    return;
  }

  let ew = EXPORT_MAX_W;
  let eh = Math.round((EXPORT_MAX_W * state.sourceH) / state.sourceW);
  if (eh > EXPORT_MAX_H) {
    eh = EXPORT_MAX_H;
    ew = Math.round((EXPORT_MAX_H * state.sourceW) / state.sourceH);
  }
  const scale = ew / state.previewW;

  toast('Rendering the print…');
  setTimeout(() => {
    const canvas = document.createElement('canvas');
    canvas.width = ew;
    canvas.height = eh;
    renderPrint(canvas.getContext('2d'), ew, eh, scale);
    canvas.toBlob((blob) => {
      if (!blob) {
        toast('Could not export the PNG');
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'overprint-print.png';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2500);
      toast(`PNG exported — ${ew} × ${eh}`);
    }, 'image/png');
  }, 30);
});

/* ------------------------------------------------------------------ *
 *  Boot
 * ------------------------------------------------------------------ */

buildPresets();
syncInkControls();
updateScreenControls();
markPreset();
loadSample();
