window.Fox = window.Fox || {};
(() => {
'use strict';
/* ============================================================
   Disclosure stickers, printed like a real two-colour label:
   die-cut paper, offset ink, a worn edge. Drawn on a canvas, no
   illustrations, so they read as objects and not as clip art.
   ============================================================ */
const KINDS = {
  translated: {
    paper: '#efe5cc', inkA: '#2c5a3e', inkB: '#d4622a',
    top: 'TRANSLATED WITH AI', bottom: 'WRITTEN BY FOXICE',
    big: ['HUMAN', 'MADE'], seed: 11
  },
  'ai-written': {
    paper: '#f0e3c6', inkA: '#8a2b1d', inkB: '#1f3b57',
    top: 'TEXT WRITTEN WITH AI', bottom: 'IDEA BY FOXICE',
    big: ['HUMAN', 'IDEA'], seed: 29
  }
};

function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

function arcText(x, text, cx, cy, r, mid, spacing, flip) {
  // text centred on angle `mid`, each letter `spacing` px apart along the circle
  const chars = [...text];
  const step = spacing / r;
  chars.forEach((ch, i) => {
    const a = mid + (i - (chars.length - 1) / 2) * step * (flip ? -1 : 1);
    x.save();
    x.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    x.rotate(a + (flip ? -Math.PI / 2 : Math.PI / 2));
    x.fillText(ch, 0, 0);
    x.restore();
  });
}

function draw(kind, S) {
  const k = KINDS[kind] || KINDS.translated;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d');
  const u = S / 400, cx = S / 2, cy = S / 2, r = (n) => n * u;
  const R = rng(k.seed);

  // die-cut margin, then the printed face
  x.fillStyle = '#fbf8f0';
  x.beginPath(); x.arc(cx, cy, r(198), 0, Math.PI * 2); x.fill();
  x.fillStyle = k.paper;
  x.beginPath(); x.arc(cx, cy, r(188), 0, Math.PI * 2); x.fill();

  // paper fibres
  x.save();
  x.beginPath(); x.arc(cx, cy, r(188), 0, Math.PI * 2); x.clip();
  for (let i = 0; i < 380; i++) {
    const px = R() * S, py = R() * S, a = R() * Math.PI, l = r(3 + R() * 9);
    x.strokeStyle = `rgba(90,60,30,${0.03 + R() * 0.05})`; x.lineWidth = u * 0.8;
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
  }
  x.restore();

  // two inks, printed a hair out of register
  const ink = (col, dx, dy, fn) => {
    x.save();
    x.globalCompositeOperation = 'multiply';
    x.translate(dx * u, dy * u);
    x.fillStyle = col; x.strokeStyle = col;
    fn();
    x.restore();
  };
  const body = (col) => () => {
    // rings
    x.lineWidth = r(3.2);
    x.beginPath(); x.arc(cx, cy, r(176), 0, Math.PI * 2); x.stroke();
    x.lineWidth = r(1.4);
    x.beginPath(); x.arc(cx, cy, r(118), 0, Math.PI * 2); x.stroke();
    // ring text
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = `600 ${r(23)}px "Special Elite", "Courier New", monospace`;
    arcText(x, k.top, cx, cy, r(147), -Math.PI / 2, r(15.5), false);
    arcText(x, k.bottom, cx, cy, r(154), Math.PI / 2, r(15.5), true);
    // separators on the horizon
    for (const sx of [-1, 1]) {
      x.save(); x.translate(cx + sx * r(147), cy); x.rotate(Math.PI / 4);
      x.fillRect(-r(5), -r(5), r(10), r(10)); x.restore();
    }
  };
  ink(k.inkB, 2.4, 1.8, () => {
    x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    x.font = `700 ${r(64)}px "Fraunces Variable", Georgia, serif`;
    x.fillText(k.big[0], cx, cy - r(2));
    x.fillText(k.big[1], cx, cy + r(62));
  });
  ink(k.inkA, 0, 0, () => {
    body()();
    x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    x.font = `700 ${r(64)}px "Fraunces Variable", Georgia, serif`;
    x.fillText(k.big[0], cx, cy - r(2));
    x.fillText(k.big[1], cx, cy + r(62));
  });

  // a few scuffs and a nick along the edge, knocked out of the print
  x.save();
  x.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 90; i++) {
    const a = R() * Math.PI * 2, d = r(186 + R() * 12), s = r(0.6 + R() * 1.6);
    x.globalAlpha = 0.5 + R() * 0.5;
    x.beginPath(); x.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, s, 0, Math.PI * 2); x.fill();
  }
  x.globalAlpha = 1;
  x.beginPath(); x.arc(cx + r(118), cy - r(160), r(5), 0, Math.PI * 2); x.fill();
  x.restore();
  x.save();
  x.beginPath(); x.arc(cx, cy, r(188), 0, Math.PI * 2); x.clip();
  for (let i = 0; i < 70; i++) {
    x.fillStyle = `rgba(250,244,228,${0.35 + R() * 0.4})`;
    x.fillRect(R() * S, R() * S, r(0.8 + R() * 1.4), r(0.8 + R() * 1.4));
  }
  x.restore();
  return c;
}

const cache = new Map();
function stickerCanvas(kind, S = 400) {
  const key = `${kind}:${S}`;
  if (!cache.has(key)) cache.set(key, draw(kind, S));
  return cache.get(key);
}

/* resolves once the fonts are in, so the lettering is right the first time */
function stickerURL(kind, S = 360) {
  const fonts = document.fonts;
  const ready = fonts && fonts.load
    ? Promise.all([fonts.load('700 40px "Fraunces Variable"'), fonts.load('600 20px "Special Elite"')]).catch(() => {})
    : Promise.resolve();
  return ready.then(() => stickerCanvas(kind, S).toDataURL('image/png'));
}

window.Fox.stickerCanvas = stickerCanvas;
window.Fox.stickerURL = stickerURL;
})();
