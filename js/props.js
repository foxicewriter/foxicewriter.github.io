window.Fox = window.Fox || {};
(() => {
'use strict';
/* ============================================================
   3D props — real glTF models (models/*.glb, embedded in
   js/models.js + js/models2.js so they also work from file://).
   A transparent WebGL canvas draws every prop at the spot of its
   [data-prop] placeholder, moving in held, stop-motion poses.

   Interactive props (the DVD game cases, the MP3 player) read a
   small control object that their owner puts on the element:
     el._ctl = { yaw, pitch, lift, open, disc: {...}, fit }
   ============================================================ */

const cache = new Map();

function b64ToBuffer(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}

function loadScript(src) {
  return new Promise((ok, fail) => {
    if ([...document.scripts].some((s) => s.src.endsWith(src))) return ok();
    const el = document.createElement('script');
    el.src = src; el.async = false;
    el.onload = ok; el.onerror = () => fail(new Error(`Could not load ${src}`));
    document.head.appendChild(el);
  });
}

let libsReady = null;
function loadLibs() {
  if (!libsReady) libsReady = loadScript('lib/three.min.js').then(() => Promise.all([loadScript('js/models.js'), loadScript('js/models2.js')]));
  return libsReady;
}
window.Fox.loadPropLibs = loadLibs;

/* returns a fresh copy of a model, centred on its base and scaled so its
   largest side is 1 unit */
async function loadModel(name) {
  await loadLibs();
  const THREE = window.THREE;
  if (!cache.has(name)) {
    cache.set(name, new Promise((ok, fail) => {
      const data = window.Fox.MODELS && window.Fox.MODELS[name];
      if (!data) return fail(new Error(`No model ${name}`));
      const loader = new THREE.GLTFLoader();
      if (THREE.MeshoptDecoder) loader.setMeshoptDecoder(THREE.MeshoptDecoder);
      loader.parse(b64ToBuffer(data), '', (gltf) => {
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const size = box.getSize(new THREE.Vector3());
        const c = box.getCenter(new THREE.Vector3());
        const k = 1 / Math.max(size.x, size.y, size.z);
        const wrap = new THREE.Group();
        root.position.set(-c.x, -box.min.y, -c.z);
        const inner = new THREE.Group();
        inner.add(root);
        inner.scale.setScalar(k);
        wrap.add(inner);
        wrap.userData.size = size.clone().multiplyScalar(k);
        wrap.userData.k = k;
        root.traverse((o) => {
          if (o.isMesh) {
            o.castShadow = true; o.receiveShadow = true;
            const m = o.material;
            if (m && m.map) m.map.anisotropy = 4;
          }
        });
        ok(wrap);
      }, fail);
    }));
  }
  const src = await cache.get(name);
  const copy = src.clone(true);
  copy.userData.size = src.userData.size;
  copy.userData.k = src.userData.k;
  return copy;
}
window.Fox.loadModel = loadModel;

/* ------------------------------------------------------------
   Game case artwork (wrap = back | spine | front, like a real
   DVD insert) and the disc label, drawn on canvases.
   ------------------------------------------------------------ */
const imgCache = new Map();
function img(src) {
  if (!src) return Promise.resolve(null);
  if (!imgCache.has(src)) imgCache.set(src, new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; }));
  return imgCache.get(src);
}
function cover(x, im, dx, dy, dw, dh) {
  const s = Math.max(dw / im.width, dh / im.height);
  x.save(); x.beginPath(); x.rect(dx, dy, dw, dh); x.clip();
  x.drawImage(im, dx + (dw - im.width * s) / 2, dy + (dh - im.height * s) / 2, im.width * s, im.height * s);
  x.restore();
}
/* a wide picture with its title fits the panel by width; the edges are stretched upward and downward to fill the rest */
function fitWidth(x, im, dx, dw, H) {
  const s = dw / im.width, ih = im.height * s, y0 = (H - ih) / 2;
  x.save(); x.beginPath(); x.rect(dx, 0, dw, H); x.clip();
  x.filter = 'blur(5px)';
  x.drawImage(im, 0, 0, im.width, 4, dx - 8, -8, dw + 16, y0 + 12);
  x.drawImage(im, 0, im.height - 4, im.width, 4, dx - 8, y0 + ih - 4, dw + 16, y0 + 12);
  x.filter = 'none';
  x.drawImage(im, dx, y0, dw, ih);
  x.restore();
}
function lines(x, text, maxW) {
  const out = []; let line = '';
  for (const w of String(text).split(/\s+/)) {
    const t = line ? `${line} ${w}` : w;
    if (x.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t;
  }
  if (line) out.push(line);
  return out;
}
const U = { back: [0, 0.475], spine: [0.475, 0.527], front: [0.527, 1] };

async function caseWrap(g) {
  const W = 1470, H = 1000;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  const art = (window.Fox.COVER_ART && window.Fox.COVER_ART.games[g.id]) || {};
  const ages = (window.Fox.COVER_ART && window.Fox.COVER_ART.age) || {};
  const look = g.look || {};
  const ink = look.ink || '#fff', accent = look.accent || '#c33';
  const bx = 0, bw = U.back[1] * W, sx = U.spine[0] * W, sw = (U.spine[1] - U.spine[0]) * W, fx = U.front[0] * W, fw = W - fx;
  const pixel = g.id === 'sonic-exe';          // low-res pixel art stays crisp
  const main = await img(art.front || art.wrap);
  const age = await img(ages[String(g.rating)]);

  x.fillStyle = look.base || '#111';
  x.fillRect(0, 0, W, H);

  // ---- front: the artwork fills the whole panel
  if (main) {
    x.save();
    if (pixel) x.imageSmoothingEnabled = false;
    if (look.fit === 'width') fitWidth(x, main, fx, fw, H); else cover(x, main, fx, 0, fw, H);
    x.restore();
    const sh = x.createLinearGradient(0, H * 0.78, 0, H);
    sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.45)');
    x.fillStyle = sh; x.fillRect(fx, H * 0.78, fw, H * 0.22);
  }
  if (age) x.drawImage(age, fx + 34, H - 34 - 92, 92 * (age.width / age.height), 92);

  // ---- back: summary, a strip of the art, rating, credits
  x.fillStyle = look.base || '#111';
  x.fillRect(bx, 0, bw, H);
  const pad = 52, tw = bw - pad * 2;
  x.textBaseline = 'alphabetic'; x.textAlign = 'left';
  x.fillStyle = accent; x.fillRect(pad, 62, 64, 6);
  x.fillStyle = ink;
  x.font = '600 54px "Fraunces Variable", Georgia, serif';
  let y = 138;
  for (const l of lines(x, g.title, tw)) { x.fillText(l, pad, y); y += 60; }
  y += 6;
  x.globalAlpha = 0.88;
  x.font = 'italic 29px "Literata Variable", Georgia, serif';
  for (const l of lines(x, g.summary || '', tw)) { x.fillText(l, pad, y + 28); y += 40; }
  x.globalAlpha = 1;
  y += 54;
  if (main) {   // three crops of the artwork, like screenshots
    const n = 3, gap = 14, w = (tw - gap * (n - 1)) / n, h = 170;
    for (let i = 0; i < n; i++) {
      x.save();
      x.beginPath(); x.rect(pad + i * (w + gap), y, w, h); x.clip();
      if (pixel) x.imageSmoothingEnabled = false;
      const k = Math.max(w, h) * 2.4 / Math.min(main.width, main.height) * 1;
      const sc = Math.max(w * 2.1 / main.width, h * 2.1 / main.height) * 1;
      const cx = [0.28, 0.55, 0.78][i], cy = [0.35, 0.6, 0.45][i];
      x.drawImage(main, pad + i * (w + gap) + w / 2 - main.width * sc * cx, y + h / 2 - main.height * sc * cy, main.width * sc, main.height * sc);
      x.restore();
      x.strokeStyle = 'rgba(255,255,255,.18)'; x.lineWidth = 2; x.strokeRect(pad + i * (w + gap), y, w, h);
    }
    y += h + 56;
  }
  // rating
  if (age) x.drawImage(age, pad, y, 104 * (age.width / age.height), 104);
  x.fillStyle = ink; x.globalAlpha = 0.9;
  x.font = '23px "Literata Variable", Georgia, serif';
  let ry = y + 36;
  for (const r of g.ratingReasons || []) { x.fillText(r, pad + 140, ry); ry += 34; }
  x.globalAlpha = 1;
  // credits
  x.globalAlpha = 0.6; x.font = '17px "Literata Variable", Georgia, serif';
  let cy2 = H - 40 - ((g.credits || []).reduce((n, c) => n + lines(x, c, tw).length, 0) - 1) * 24;
  for (const cr of g.credits || []) for (const l of lines(x, cr, tw)) { x.fillText(l, pad, cy2); cy2 += 24; }
  x.globalAlpha = 1;

  // ---- spine
  x.fillStyle = look.base || '#111'; x.fillRect(sx, 0, sw, H);
  x.fillStyle = accent; x.fillRect(sx, 0, 6, H); x.fillRect(sx + sw - 6, 0, 6, H);
  x.save();
  x.translate(sx + sw / 2, H / 2);
  x.rotate(Math.PI / 2);
  x.fillStyle = ink;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = '600 40px "Fraunces Variable", Georgia, serif';
  x.fillText(g.short || g.title, 0, 0);
  x.restore();
  if (age) { const ah = 52; x.drawImage(age, sx + sw / 2 - ah * (age.width / age.height) / 2, 24, ah * (age.width / age.height), ah); }
  // a slight sheen under the plastic sleeve
  const gl = x.createLinearGradient(0, 0, W, H);
  gl.addColorStop(0, 'rgba(255,255,255,.07)'); gl.addColorStop(0.5, 'rgba(255,255,255,0)'); gl.addColorStop(1, 'rgba(0,0,0,.12)');
  x.fillStyle = gl; x.fillRect(0, 0, W, H);
  return c;
}

async function discLabel(g) {
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d');
  const art = (window.Fox.COVER_ART && window.Fox.COVER_ART.games[g.id]) || {};
  x.fillStyle = (g.look && g.look.base) || '#111';
  x.fillRect(0, 0, S, S);
  const im = await img(art.front || art.wrap);
  if (im) {
    x.save();
    if (g.id === 'sonic-exe') x.imageSmoothingEnabled = false;
    if (g.look && g.look.fit === 'width') fitWidth(x, im, 0, S, S); else cover(x, im, 0, 0, S, S);
    x.restore();
  }
  x.fillStyle = 'rgba(0,0,0,.4)';
  x.fillRect(0, S * 0.7, S, S * 0.14);
  x.fillStyle = (g.look && g.look.ink) || '#fff';
  x.textAlign = 'center';
  x.font = '600 58px "Fraunces Variable", Georgia, serif';
  x.fillText(g.short || g.title, S / 2, S * 0.79);
  return c;
}


/* the manual: one printed sheet held inside the lid. Short on purpose, so it reads at this size.
   Rating reasons, AI use and credits live in the Details sheet. The 16:9 slot is the trailer (or a still of the art). */
const MAN = { W: 900, H: 1300, pad: 64, slot: { x: 64, y: 392, w: 772, h: 390 } };

function coverFocus(x, im, dx, dy, dw, dh, fy) {
  const s = Math.max(dw / im.width, dh / im.height);
  const w = im.width * s, h = im.height * s;
  x.save(); x.beginPath(); x.rect(dx, dy, dw, dh); x.clip();
  x.drawImage(im, dx + (dw - w) / 2, dy - (h - dh) * fy, w, h);
  x.restore();
}

async function manualCanvas(g) {
  const { W, H, pad, slot } = MAN;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  const ink = '#2a1a10', red = '#8a2b1d';
  x.fillStyle = '#f3ead8'; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(90,60,30,${Math.random() * 0.05})`; x.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
  const eg = x.createLinearGradient(0, 0, W, 0); eg.addColorStop(0, 'rgba(0,0,0,.10)'); eg.addColorStop(0.06, 'rgba(0,0,0,0)'); eg.addColorStop(0.94, 'rgba(0,0,0,0)'); eg.addColorStop(1, 'rgba(0,0,0,.08)');
  x.fillStyle = eg; x.fillRect(0, 0, W, H);
  x.textBaseline = 'alphabetic'; x.textAlign = 'left';

  // header and age badge
  x.fillStyle = red; x.font = '34px "Special Elite", "Courier New", monospace';
  x.fillText(`${g.status} · ${g.platform}`.toUpperCase(), pad, 104);
  const age = await img(((window.Fox.COVER_ART || {}).age || {})[String(g.rating)]);
  if (age) { const ah = 124, aw = ah * age.width / age.height; x.drawImage(age, W - pad - aw, 50, aw, ah); }

  // title: at most two lines
  x.fillStyle = ink;
  let ts = 100, tl;
  do { x.font = `600 ${ts}px "Fraunces Variable", Georgia, serif`; tl = lines(x, g.title, W - pad * 2 - 150); ts -= 6; } while (tl.length > 2 && ts > 60);
  ts += 6;
  tl.forEach((l, i) => x.fillText(l, pad, 214 + i * (ts + 4)));
  x.fillStyle = 'rgba(42,26,16,.35)'; x.fillRect(pad, 352, W - pad * 2, 3);

  // the slot: a still of the artwork, with a play mark when there is a trailer
  const art = (window.Fox.COVER_ART && window.Fox.COVER_ART.games[g.id]) || {};
  const pic = await img(art.front || art.wrap);
  x.fillStyle = '#17171b'; x.fillRect(slot.x, slot.y, slot.w, slot.h);
  if (pic) {
    x.save();
    if (g.id === 'sonic-exe') x.imageSmoothingEnabled = false;
    coverFocus(x, pic, slot.x, slot.y, slot.w, slot.h, (g.look && g.look.focusY) || 0.5);
    x.restore();
  }
  if (g.trailer) {
    x.fillStyle = 'rgba(10,8,6,.3)'; x.fillRect(slot.x, slot.y, slot.w, slot.h);
    const cx = slot.x + slot.w / 2, cy = slot.y + slot.h / 2;
    x.fillStyle = '#f6ead4'; x.beginPath(); x.arc(cx, cy, 72, 0, Math.PI * 2); x.fill();
    x.fillStyle = red; x.beginPath(); x.moveTo(cx - 20, cy - 34); x.lineTo(cx + 36, cy); x.lineTo(cx - 20, cy + 34); x.closePath(); x.fill();
    x.font = '30px "Special Elite", "Courier New", monospace';
    const tw = x.measureText('TRAILER').width;
    x.fillStyle = 'rgba(10,8,6,.78)'; x.fillRect(slot.x, slot.y + slot.h - 62, tw + 48, 62);
    x.fillStyle = '#f6ead4'; x.fillText('TRAILER', slot.x + 24, slot.y + slot.h - 20);
  }
  x.strokeStyle = ink; x.lineWidth = 6; x.strokeRect(slot.x - 3, slot.y - 3, slot.w + 6, slot.h + 6);

  // summary: up to four lines
  x.fillStyle = ink;
  let ss = 52, sl;
  do { x.font = `${ss}px "Literata Variable", Georgia, serif`; sl = lines(x, g.summary || '', slot.w); ss -= 3; } while (sl.length > 4 && ss > 38);
  ss += 3;
  const lead = Math.round(ss * 1.36);
  const sy = slot.y + slot.h + 80;
  sl.slice(0, 4).forEach((l, i) => x.fillText(l, pad, sy + i * lead));
  // an extra line in a lighter, smaller voice, when the page has room for all of it
  const ny = sy + Math.min(sl.length, 4) * lead + 18;
  const limit = g.warning ? 1138 : 1262;
  if (g.paperLine) {
    x.fillStyle = 'rgba(42,26,16,.72)'; x.font = 'italic 40px "Literata Variable", Georgia, serif';
    const more = lines(x, g.paperLine, slot.w);
    if (ny + 40 + (more.length - 1) * 56 <= limit) more.forEach((l, i) => x.fillText(l, pad, ny + 40 + i * 56));
  }
  x.fillStyle = ink;

  // content warning, when there is one
  if (g.warning) {
    x.fillStyle = red; x.font = 'italic 34px "Literata Variable", Georgia, serif';
    lines(x, g.warning, slot.w).slice(0, 2).forEach((l, i) => x.fillText(l, pad, 1186 + i * 44));
  }
  c.manSlot = slot;
  return c;
}

/* the front panel of the case as a flat picture: shown while the 3D case is still loading */
async function caseFront(g, w = 300) {
  const full = await caseWrap(g);
  const sx = Math.round(U.front[0] * full.width), sw = full.width - sx;
  const c = document.createElement('canvas');
  c.width = w; c.height = Math.round(w * full.height / sw);
  c.getContext('2d').drawImage(full, sx, 0, sw, full.height, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.88);
}
window.Fox.caseFront = caseFront;

function staticCanvas() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  return c;
}
function drawStatic(c) {
  const x = c.getContext('2d');
  const d = x.createImageData(c.width, c.height);
  for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255 | 0; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  x.putImageData(d, 0, 0);
}

/* ------------------------------------------------------------
   Builders for the special props
   ------------------------------------------------------------ */
async function buildDVD(el) {
  const THREE = window.THREE;
  const g = (window.Fox.GAMES || []).find((v) => v.id === el.dataset.game);
  const model = await loadModel('dvd');
  // the case lies in model space: front faces +Z, spine on the left (−X).
  const root = model.children[0].children[0];
  const nodes = {};
  root.traverse((o) => { if (o.name) nodes[o.name] = o; });
  // hinge for the lid along the spine
  const hinge = new THREE.Group();
  hinge.position.set(-0.067, 0, 0.0);
  root.add(hinge);
  const lid = new THREE.Group();
  lid.position.set(0.067, 0, 0);
  hinge.add(lid);
  for (const n of ['lid_plastic', 'lid_art']) if (nodes[n]) lid.add(nodes[n]);
  const disc = new THREE.Group();
  root.add(disc);
  for (const n of ['disc_0', 'disc_1', 'disc_2']) if (nodes[n]) disc.add(nodes[n]);
  disc.position.z = 0.0002;
  const discSpin = disc;
  // textures
  const extra = { hinge, disc, discSpin, mats: {} };
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.material = o.material.clone();
    const n = o.name, m = o.material;
    if (/art/.test(n) && !/disc/.test(n)) extra.mats.art = (extra.mats.art || []).concat(m);
    else if (n === 'disc_0' || /disc_0/.test(n)) { m.color = new THREE.Color(0xd9dde2); m.metalness = 0.85; m.roughness = 0.22; }
    else if (/disc_1/.test(n)) { m.color = new THREE.Color(0xbfc4ca); m.metalness = 0.6; m.roughness = 0.3; }
    else if (/disc_2/.test(n)) extra.mats.label = m;
    else if (/plastic/.test(n)) { m.color = new THREE.Color((g && g.look && g.look.caseColor) || 0x1c1d22); m.roughness = 0.4; }
  });
  if (g) {
    const r = window.Fox.__propRenderer;
    const wrap = new THREE.CanvasTexture(await caseWrap(g));
    wrap.flipY = true; wrap.colorSpace = THREE.SRGBColorSpace; wrap.anisotropy = 8;
    for (const m of extra.mats.art || []) { m.map = wrap; m.color = new THREE.Color(0xffffff); m.roughness = 0.42; m.needsUpdate = true; }
    const lab = new THREE.CanvasTexture(await discLabel(g));
    lab.flipY = true; lab.colorSpace = THREE.SRGBColorSpace;
    extra.labelTex = lab;
    const st = staticCanvas();
    extra.staticCanvas = st;
    extra.staticTex = new THREE.CanvasTexture(st);
    extra.staticTex.colorSpace = THREE.SRGBColorSpace;
    if (extra.mats.label) { extra.mats.label.map = lab; extra.mats.label.color = new THREE.Color(0xffffff); extra.mats.label.roughness = 0.5; extra.mats.label.needsUpdate = true; }
    if (el.dataset.manual) {
      // the manual: a sheet of paper held inside the lid
      const mcanvas = await manualCanvas(g);
      extra.slot = { fx: mcanvas.manSlot.x / MAN.W, fy: mcanvas.manSlot.y / MAN.H, fw: mcanvas.manSlot.w / MAN.W, fh: mcanvas.manSlot.h / MAN.H };
      const mt = new THREE.CanvasTexture(mcanvas);
      mt.colorSpace = THREE.SRGBColorSpace; mt.anisotropy = 8;
      const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.118, 0.172), new THREE.MeshStandardMaterial({ map: mt, roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -2 }));
      paper.rotation.y = Math.PI;                 // faces into the case; turns to face you when the lid opens
      paper.position.set(0, 0, -0.0008);
      lid.add(paper);
      extra.paper = paper;
      // a faded print of the cover under the clear tray, so the inside isn't a black hole
      const tc = document.createElement('canvas'); tc.width = 512; tc.height = 740;
      const tx = tc.getContext('2d');
      tx.fillStyle = '#17171b'; tx.fillRect(0, 0, 512, 740);
      const art = (window.Fox.COVER_ART && window.Fox.COVER_ART.games[g.id]) || {};
      const im = await img(art.front || art.wrap);
      if (im) { tx.globalAlpha = 0.38; tx.filter = 'blur(6px) saturate(.8)'; cover(tx, im, -20, -20, 552, 780); tx.globalAlpha = 1; tx.filter = 'none'; }
      tx.strokeStyle = 'rgba(255,255,255,.12)'; tx.lineWidth = 6; tx.strokeRect(14, 14, 484, 712);
      const tt = new THREE.CanvasTexture(tc); tt.colorSpace = THREE.SRGBColorSpace;
      const tray = new THREE.Mesh(new THREE.PlaneGeometry(0.124, 0.178), new THREE.MeshStandardMaterial({ map: tt, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }));
      tray.position.set(0, 0, 0.0001);
      root.add(tray);
    }
  }
  return { model, extra };
}

async function buildIpod(el) {
  const THREE = window.THREE;
  const model = await loadModel('ipod');
  const extra = { screenMat: null };
  model.traverse((o) => {
    if (o.isMesh && o.material && o.material.name === 'blinn2SG') {
      o.material = o.material.clone();
      extra.screenMat = o.material;
      extra.screenMesh = o;
    }
    if (o.isMesh) extra.meshes = (extra.meshes || []).concat(o);
  });
  if (el._screen && extra.screenMat) {
    const t = new THREE.CanvasTexture(el._screen);
    t.colorSpace = THREE.SRGBColorSpace; t.flipY = true;
    extra.screenMat.map = t;
    extra.screenMat.emissive = new THREE.Color(0xffffff);
    extra.screenMat.emissiveMap = t;
    extra.screenMat.emissiveIntensity = 0.55;
    extra.screenMat.needsUpdate = true;
    extra.screenTex = t;
  }
  return { model, extra };
}

/* ------------------------------------------------------------
   The page prop stage
   ------------------------------------------------------------ */
const SPOTS = {
  lamp:   { yaw: 0.3, tilt: 0.12, sway: 0.05, fit: 'height', pad: 0.02 },
  candle: { yaw: 0.6, tilt: 0.18, sway: 0, fit: 'height', pad: 0.04 },
  teacup: { yaw: -0.22, tilt: 0.2, sway: 0, fit: 'width', pad: 0.04, base: true },
  pencil: { yaw: 0, tilt: 0.55, sway: 0, fit: 'width', pad: 0.04, lie: true },
  fox:    { yaw: -0.55, tilt: 0.16, sway: 0, fit: 'width', pad: 0.02, base: true, idle: 'breathe' },
  ralsei: { yaw: 0.28, tilt: 0.12, sway: 0, fit: 'height', pad: 0.03, base: true, idle: 'sway' },
  dvd:    { yaw: -0.2, tilt: 0.06, sway: 0, fit: 'height', pad: 0.03, idle: 'case', base: true },
  ipod:   { yaw: 0, tilt: 0.0, sway: 0, fit: 'height', pad: 0.04 },
  jevil:  { yaw: 0, tilt: 0.1, sway: 0, fit: 'height', pad: 0.03, base: true, idle: 'sway' }
};

class PropStage {
  constructor(root = document, opts = {}) {
    this.root = root;
    this.opts = opts;
    this.items = [];
    this.pending = new Set();
    this.visible = new Set();
    this.started = false;
    this.reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.io = new IntersectionObserver((entries) => {
      entries.forEach((e) => (e.isIntersecting ? this.visible.add(e.target) : this.visible.delete(e.target)));
      if (this.visible.size) this.start();
    }, { rootMargin: '300px 0px' });
    this.watch();
    new MutationObserver(() => this.watch()).observe(root === document ? document.body : root, { childList: true, subtree: true });
  }

  /* pick up placeholders added later (the game shelf re-renders on filtering) */
  watch() {
    const spots = [...this.root.querySelectorAll('[data-prop]')].filter((el) => !(this.opts.skip && el.closest(this.opts.skip)));
    for (const el of spots) {
      if (el._watched === this) continue;
      el._watched = this;
      this.io.observe(el);
      if (this.started) this.add(el);
    }
    // forget props whose placeholder left the page
    this.items = this.items.filter((it) => {
      if (it.el.isConnected) return true;
      this.scene && this.scene.remove(it.holder);
      this.visible.delete(it.el);
      return false;
    });
  }

  async add(el) {
    if (this.pending.has(el) || this.items.some((it) => it.el === el)) return;
    this.pending.add(el);
    const THREE = window.THREE;
    const name = el.dataset.prop;
    const cfg = SPOTS[name] || {};
    try {
      let built;
      if (name === 'dvd') built = await buildDVD(el);
      else if (name === 'ipod') built = await buildIpod(el);
      else built = { model: await loadModel(name), extra: {} };
      const { model, extra } = built;
      if (!el.isConnected) return;
      const holder = new THREE.Group();
      const spin = new THREE.Group();          // user rotation + idle poses
      spin.add(model);
      holder.add(spin);
      if (cfg.lie) model.rotation.z = Math.PI / 2;     // pencil lies on its side
      if (cfg.sway) {                                    // hang the lamp from its cord
        const h = model.userData.size.y;
        model.position.y = -h;
        holder.position.y = h;
      }
      if (name === 'dvd' || name === 'ipod') {           // turn about the middle, not the base
        const h = model.userData.size.y;
        model.position.y = -h / 2;
        spin.position.y = h / 2;
      }
      holder.visible = false;
      this.scene.add(holder);
      el.classList.add('has-model');
      const it = { el, name, cfg, holder, spin, model, extra, seed: Math.random() * 100, pose: 0, yaw: el.dataset.yaw != null ? +el.dataset.yaw : cfg.yaw, cam: new THREE.PerspectiveCamera(22, 1, 0.05, 50) };
      el._item = it;
      this.items.push(it);
      el.dispatchEvent(new CustomEvent('prop-ready', { detail: it }));
    } catch (e) { console.warn(e); el.classList.add('no-model'); }
    finally { this.pending.delete(el); }
  }

  async start() {
    if (this.started) return;
    this.started = true;
    try { await loadLibs(); } catch (e) { this.fail(); return; }
    const THREE = window.THREE;
    let r;
    try {
      r = new THREE.WebGLRenderer({ alpha: true, antialias: true, premultipliedAlpha: true });
    } catch (e) { this.fail(); return; }
    this.r = r;
    window.Fox.__propRenderer = window.Fox.__propRenderer || r;
    r.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    r.setClearColor(0x000000, 0);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.15;
    r.setScissorTest(true);
    r.domElement.className = this.opts.className || 'prop-stage';
    (this.opts.parent || document.body).appendChild(r.domElement);

    const scene = (this.scene = new THREE.Scene());
    scene.add(new THREE.HemisphereLight(0xfff1dc, 0x6b4a2e, 1.6));
    const key = new THREE.DirectionalLight(0xffe2b8, 2.4);
    key.position.set(-2, 4, 3);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xffc68a, 0.9);
    rim.position.set(3, 1, -2);
    scene.add(rim);

    // load what's near the screen first, the rest after
    const els = [...this.root.querySelectorAll('[data-prop]')].filter((el) => !(this.opts.skip && el.closest(this.opts.skip)));
    els.sort((a, b) => Math.abs(a.getBoundingClientRect().top) - Math.abs(b.getBoundingClientRect().top));
    for (const el of els) this.add(el);

    this.resize();
    window.addEventListener('resize', () => this.resize());
    let last = 0, step = 0, prev = performance.now();
    const loop = (t) => {
      requestAnimationFrame(loop);
      const dt = Math.min(0.05, (t - prev) / 1000); prev = t;
      if (!this.visible.size) return;
      if (t - last > 1000 / 8) { last = t; step++; this.stepPoses(step); }  // stop-motion: 8 poses a second
      this.render(dt, t / 1000);
    };
    requestAnimationFrame(loop);
  }

  fail() { this.root.querySelectorAll('[data-prop]').forEach((el) => el.classList.add('no-model')); }

  resize() {
    if (!this.r) return;
    this.r.setSize(window.innerWidth, window.innerHeight, false);
    this.r.domElement.style.width = '100vw';
    this.r.domElement.style.height = '100vh';
  }

  stepPoses(step) {
    if (this.reduce) return;
    for (const it of this.items) {
      const s = Math.sin(step * 0.55 + it.seed);
      it.pose = s;
      it.jitter = ((step * 7919 + it.seed * 13) % 7) / 7 - 0.5;   // tiny held "boil"
    }
  }

  /* screen-space rectangle of an object inside a prop (for HTML laid over the 3D) */
  screenRect(it, obj) {
    const THREE = window.THREE;
    if (!it || !it.rect) return null;
    obj.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(obj);
    const pts = [];
    for (let i = 0; i < 8; i++) pts.push(new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(it.cam));
    const xs = pts.map((p) => it.rect.left + (p.x + 1) / 2 * it.rect.width), ys = pts.map((p) => it.rect.top + (1 - p.y) / 2 * it.rect.height);
    return { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
  }

  /* raycast from a pointer into a prop */
  pick(it, clientX, clientY, objects) {
    const THREE = window.THREE;
    if (!it || !it.rect) return null;
    const nx = ((clientX - it.rect.left) / it.rect.width) * 2 - 1;
    const ny = -((clientY - it.rect.top) / it.rect.height) * 2 + 1;
    const rc = new THREE.Raycaster();
    rc.setFromCamera(new THREE.Vector2(nx, ny), it.cam);
    for (const o of this.items) o.holder.visible = o === it;
    it.holder.updateWorldMatrix(true, true);
    const hit = rc.intersectObjects(objects || [it.holder], true)[0];
    return hit || null;
  }

  pose(it, t) {
    const ctl = it.el._ctl || {};
    const cfg = it.cfg;
    const jitter = (it.jitter || 0) * 0.02;
    it.spin.rotation.set(ctl.pitch || 0, (ctl.yaw || 0), 0);
    it.spin.scale.set(1, 1, 1);
    if (cfg.idle === 'breathe') {
      const b = 1 + (it.pose || 0) * 0.012;
      it.spin.scale.set(1 + (b - 1) * 0.6, b, 1 + (b - 1) * 0.6);
    } else if (cfg.idle === 'sway') {
      it.spin.rotation.z = (it.pose || 0) * 0.025;
    } else if (cfg.idle === 'case') {
      it.spin.rotation.z += (it.pose || 0) * 0.008 * (ctl.still ? 0 : 1);
    }
    it.holder.rotation.set(0, it.yaw + jitter, cfg.sway ? (it.pose || 0) * cfg.sway : 0);
    it.holder.position.z = ctl.lift || 0;
    if (it.name === 'dvd' && it.extra.hinge) {
      it.extra.hinge.rotation.y = -(ctl.open || 0) * 3.05;
      const d = ctl.disc || {};
      const disc = it.extra.disc;
      disc.position.z = 0.0002 + (d.lift || 0) * 0.07;
      disc.scale.set(1, 1 - (d.squash || 0) * 0.98, 1);
      disc.rotation.z = (d.angle || 0);
      disc.visible = (d.hide || 0) < 0.5;
      const lm = it.extra.mats.label;
      if (lm) {
        const want = d.static ? it.extra.staticTex : it.extra.labelTex;
        if (d.static) { drawStatic(it.extra.staticCanvas); it.extra.staticTex.needsUpdate = true; }
        if (lm.map !== want) { lm.map = want; lm.needsUpdate = true; }
      }
    }
    if (it.name === 'ipod' && it.extra.screenTex && it.el._screenDirty) { it.extra.screenTex.needsUpdate = true; it.el._screenDirty = false; }
  }

  render(dt, t) {
    const THREE = window.THREE;
    const r = this.r;
    const W = window.innerWidth, H = window.innerHeight;
    r.setScissor(0, 0, W, H);
    r.setViewport(0, 0, W, H);
    r.clear();
    for (const it of this.items) {
      const rect = it.el.getBoundingClientRect();
      it.rect = rect;
      const onScreen = rect.bottom > 0 && rect.top < H && rect.right > 0 && rect.left < W && rect.width > 2;
      if (!onScreen || getComputedStyle(it.el).visibility === 'hidden' || it.el.closest('[hidden]')) continue;
      for (const o of this.items) o.holder.visible = o === it;
      this.pose(it, t);
      const cam = it.cam;
      const cfg = it.cfg;
      const ctl = it.el._ctl || {};
      const size = it.model.userData.size;
      const lieW = cfg.lie ? size.y : size.x;
      const h = cfg.lie ? size.x : size.y;
      const fitK = ctl.fit || 1;
      // place the camera so the model fills the placeholder
      const aspect = rect.width / rect.height;
      cam.aspect = aspect;
      cam.updateProjectionMatrix();
      const vfov = THREE.MathUtils.degToRad(cam.fov);
      const fitH = (h * (1 + cfg.pad * 2)) / 2 / Math.tan(vfov / 2);
      const fitW = (Math.max(lieW * fitK, size.z) * (1 + cfg.pad * 2)) / 2 / Math.tan(vfov / 2) / aspect;
      const dist = Math.max(fitH, fitW) + Math.max(size.x, size.z) * 0.6;
      const tilt = cfg.tilt;
      const lookY = h / 2;
      cam.position.set(ctl.camX || 0, lookY + Math.sin(tilt) * dist, Math.cos(tilt) * dist);
      cam.lookAt(ctl.camX || 0, lookY, 0);
      if (cfg.base) {
        // sit the model on the bottom edge of its placeholder
        cam.updateMatrixWorld();
        const p = new THREE.Vector3(0, 0, Math.max(size.x, size.z) * 0.25).project(cam);
        const off = (p.y + 1) / 2;   // 0 = bottom
        const shift = off * (2 * Math.tan(vfov / 2) * dist);
        cam.position.y += shift * 0.98; cam.lookAt(ctl.camX || 0, lookY + shift * 0.98, 0);
      }
      cam.updateMatrixWorld();
      const x = rect.left, y = H - rect.bottom;
      r.setViewport(x, y, rect.width, rect.height);
      r.setScissor(x, y, rect.width, rect.height);
      r.render(this.scene, cam);
      // paper pop-ups (book slip, etc.) sit above the props: erase what they cover
      if (this.opts.occlude !== false) {
        for (const oc of document.querySelectorAll('[data-occludes]')) {
          if (oc.hidden || !oc.offsetParent || it.el.contains(oc)) continue;
          const o = oc.getBoundingClientRect();
          const ix = Math.max(o.left, rect.left), iy = Math.max(o.top, rect.top);
          const ax = Math.min(o.right, rect.right), ay = Math.min(o.bottom, rect.bottom);
          if (ax > ix && ay > iy) { r.setScissor(ix, H - ay, ax - ix, ay - iy); r.clear(); }
        }
      }
    }
  }
}

window.Fox.PropStage = PropStage;
window.Fox.caseWrap = caseWrap;
})();
