window.Fox = window.Fox || {};
(() => {
'use strict';
/* ============================================================
   Book cover textures, drawn on canvases for the 3D book and
   the shelf. Books with supplied artwork (js/coverart.js) use
   it. The others get a poster cover in the same spirit.
   ============================================================ */

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/* ---------- canvas helpers ---------- */

function loadImage(src) {
  return new Promise((ok) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => ok(null);
    img.src = src;
  });
}

function paperNoise(ctx, w, h, seed = 5, strength = 1) {
  const r = rng(seed);
  // fibres
  ctx.save();
  for (let i = 0; i < (w * h) / 900; i++) {
    const x = r() * w, y = r() * h, len = 4 + r() * 14, a = r() * Math.PI;
    ctx.strokeStyle = `rgba(${r() > 0.5 ? '255,255,255' : '60,40,20'},${(0.03 + r() * 0.05) * strength})`;
    ctx.lineWidth = 0.6 + r();
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }
  // speckles
  for (let i = 0; i < (w * h) / 260; i++) {
    ctx.fillStyle = `rgba(${r() > 0.55 ? '255,255,255' : '70,45,25'},${(0.025 + r() * 0.05) * strength})`;
    const s = 0.8 + r() * 1.6;
    ctx.fillRect(r() * w, r() * h, s, s);
  }
  ctx.restore();
}

function wrapLines(ctx, text, maxW) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

/* artwork supplied as images (js/coverart.js) wins over the drawn covers */
function artFor(book, part) {
  const a = window.Fox.COVER_ART && window.Fox.COVER_ART.books[book.id];
  return a && a[part];
}
async function imageCanvas(src, w, h) {
  const img = await loadImage(src);
  if (!img) return null;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  const s = Math.max(w / img.width, h / img.height);
  x.drawImage(img, (w - img.width * s) / 2, (h - img.height * s) / 2, img.width * s, img.height * s);
  return c;
}

/* ---------- poster cover (books without supplied artwork) ---------- */
function bars(x, w, h, k, c) {
  // two crossing bands, the way the other covers frame their picture
  x.save();
  x.globalAlpha = 0.2;
  x.fillStyle = c.ink;
  for (const dir of [1, -1]) {
    x.save();
    x.translate(w / 2, h * 0.5);
    x.rotate(dir * 0.62);
    x.fillRect(-w * 0.07, -h * 0.62, w * 0.14, h * 1.24);
    x.restore();
  }
  x.restore();
  x.save();
  x.globalAlpha = 0.5;
  x.fillStyle = c.deep;
  x.fillRect(0, h * 0.74, w, h * 0.26);
  x.restore();
}

function posterCover(book, w = 768, h = 1092) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  const k = w / 525;
  const col = book.cover;
  x.fillStyle = col.base;
  x.fillRect(0, 0, w, h);
  bars(x, w, h, k, col);

  // two overlapping circles that share a middle
  const cy = h * 0.56, r = 128 * k, off = 70 * k;
  x.save();
  x.globalCompositeOperation = 'multiply';
  x.fillStyle = '#e48fb0';
  x.beginPath(); x.arc(w / 2 - off, cy, r, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#7fb3dd';
  x.beginPath(); x.arc(w / 2 + off, cy, r, 0, Math.PI * 2); x.fill();
  x.restore();
  x.save();
  x.beginPath(); x.arc(w / 2 - off, cy, r, 0, Math.PI * 2); x.clip();
  x.beginPath(); x.arc(w / 2 + off, cy, r, 0, Math.PI * 2);
  x.fillStyle = '#f6ead6'; x.fill();
  x.restore();

  paperNoise(x, w, h, 21, 1.4);

  // title
  x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  x.fillStyle = col.ink;
  const lines = ['TRANS WOMEN', 'ARE', 'BIOLOGICAL', 'WOMEN'];
  let y = 108 * k;
  lines.forEach((l, i) => {
    const small = l === 'ARE';
    x.font = `800 ${(small ? 40 : 78) * k}px "Fraunces Variable", Georgia, serif`;
    if (l === 'WOMEN' || l === 'BIOLOGICAL') x.fillStyle = col.accent; else x.fillStyle = col.ink;
    let size = small ? 40 : 78;
    while (x.measureText(l).width > w - 70 * k && size > 20) { size -= 2; x.font = `800 ${size * k}px "Fraunces Variable", Georgia, serif`; }
    x.fillText(l, w / 2, y);
    y += (small ? 52 : 74) * k;
  });

  // author rule
  x.fillStyle = col.ink;
  x.font = `700 ${40 * k}px "Fraunces Variable", Georgia, serif`;
  x.fillText('FOXICE', w / 2, h - 28 * k);
  const tw = x.measureText('FOXICE').width;
  x.fillRect(22 * k, h - 44 * k, w / 2 - tw / 2 - 40 * k, 4 * k);
  x.fillRect(w / 2 + tw / 2 + 18 * k, h - 44 * k, w / 2 - tw / 2 - 40 * k, 4 * k);
  return c;
}

const posterCache = new Map();
function posterURL(book) {
  if (!posterCache.has(book.id)) posterCache.set(book.id, posterCover(book, 420, 600).toDataURL('image/jpeg', 0.9));
  return posterCache.get(book.id);
}

/* a printed sticker stuck on the front board, a little crooked */
async function addSticker(c, book) {
  if (!book.sticker || !window.Fox.stickerURL) return c;
  await window.Fox.stickerURL(book.sticker.kind);
  const st = window.Fox.stickerCanvas(book.sticker.kind, 400);
  const x = c.getContext('2d');
  const s = c.width * 0.27;
  x.save();
  x.translate(c.width * 0.8, c.height * 0.8);
  x.rotate(-0.14);
  x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = c.width * 0.012; x.shadowOffsetY = c.width * 0.006;
  x.drawImage(st, -s / 2, -s / 2, s, s);
  x.restore();
  return c;
}

/* Front cover texture */
async function drawCoverCanvas(book, w = 768, h = 1092) {
  let c = null;
  if (artFor(book, 'front')) c = await imageCanvas(artFor(book, 'front'), w, h);
  if (!c) c = posterCover(book, w, h);
  return addSticker(c, book);
}

/* Back cover */
function drawBackCanvas(book, w = 768, h = 1092) {
  if (artFor(book, 'back')) return imageCanvas(artFor(book, 'back'), w, h).then((ic) => ic || drawBackPlain(book, w, h));
  return drawBackPlain(book, w, h);
}
function drawBackPlain(book, w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  const k = w / 525;
  const col = book.cover;
  x.fillStyle = col.base;
  x.fillRect(0, 0, w, h);
  // the same crossing bands, quieter
  x.save(); x.globalAlpha = 0.14; bars(x, w, h, k, col); x.restore();
  paperNoise(x, w, h, 33, 1.4);

  x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  x.fillStyle = col.ink;
  x.font = `700 ${40 * k}px "Fraunces Variable", Georgia, serif`;
  let y = 150 * k;
  for (const l of wrapLines(x, book.ask || book.title, w - 90 * k)) { x.fillText(l, w / 2, y); y += 46 * k; }
  y += 24 * k;
  x.font = `italic 400 ${25 * k}px "Literata Variable", Georgia, serif`;
  x.globalAlpha = 0.9;
  for (const l of wrapLines(x, book.blurb || '', w - 110 * k)) { x.fillText(l, w / 2, y); y += 36 * k; }
  x.globalAlpha = 1;
  y += 12 * k;
  x.fillStyle = col.accent;
  x.fillRect(w / 2 - 110 * k, y, 220 * k, 3 * k);

  x.fillStyle = col.ink;
  x.font = `700 ${34 * k}px "Fraunces Variable", Georgia, serif`;
  x.fillText('FOXICE', w / 2, h - 36 * k);
  return c;
}

/* Spine texture (title runs top to bottom) */
function drawSpineCanvas(book, w = 96, h = 1092) {
  if (artFor(book, 'spine')) return imageCanvas(artFor(book, 'spine'), w, h).then((ic) => ic || drawSpinePlain(book, w, h));
  return drawSpinePlain(book, w, h);
}
function drawSpinePlain(book, w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  x.fillStyle = book.cover.deep;
  x.fillRect(0, 0, w, h);
  paperNoise(x, w, h, 9, 1.2);
  x.fillStyle = 'rgba(246,228,198,.5)';
  x.fillRect(0, 40, w, 3); x.fillRect(0, h - 43, w, 3);
  x.save();
  x.translate(w / 2, h / 2);
  x.rotate(Math.PI / 2);
  x.fillStyle = book.cover.ink;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = `700 ${w * 0.36}px "Fraunces Variable", Georgia, serif`;
  x.fillText((book.short || book.title).toUpperCase(), -40, 0);
  x.font = `700 ${w * 0.3}px "Fraunces Variable", Georgia, serif`;
  x.fillText('FOXICE', h / 2 - 110, 0);
  x.restore();
  return c;
}

Object.assign(window.Fox, { rng, paperNoise, drawCoverCanvas, drawBackCanvas, drawSpineCanvas, drawBackPlain, posterURL, wrapLines, loadImage });
})();
