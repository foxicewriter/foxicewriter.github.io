window.Fox = window.Fox || {};
(() => {
'use strict';
/* ============================================================
   The soundtrack corner: a real MP3 player (3D model) whose
   click wheel works. Every project has its own folder of music.
   The music plays through a tiny speaker: band-limited, a bit
   boxy and quieter than the rest of the page, like real life.
   ============================================================ */
const { sound } = window.Fox;
const el = document.querySelector('.prop-ipod');
const credit = document.querySelector('.st-now');
if (!el) return;

/* ---------- the library ---------- */
const PROJECTS = [
  {
    id: 'sonic', name: 'Sonic.exe: The Apocalypse', short: 'Sonic.exe',
    tracks: [
      { id: 'interrogation', title: 'Interrogation', by: 'Sonic.exe official remaster team', len: 206 },
      { id: 'robotnik', title: 'Robotnik Torture', by: 'Sonic.exe official remaster team', len: 124 }
    ]
  },
  {
    id: 'storyrune', name: 'StoryRune', short: 'StoryRune', tracks: [],
    empty: ['Nothing to see here.', 'All the music in StoryRune', 'belongs to Toby Fox :)']
  }
];

/* ---------- the screen ---------- */
const SW = 320, SH = 240;
const screen = document.createElement('canvas');
screen.width = SW; screen.height = SH;
el._screen = screen;
const x = screen.getContext('2d');

const ui = { view: 'menu', sel: 0, project: 0, trackSel: 0, vol: 0.75, volShow: 0 };
const play = { ctx: null, chain: null, buf: {}, src: null, track: null, project: null, startAt: 0, offset: 0, playing: false, loading: false };

function menuItems() {
  const items = PROJECTS.map((p) => ({ label: p.name, kind: 'project', p }));
  if (play.track) items.push({ label: 'Now Playing', kind: 'now' });
  return items;
}

function header(title) {
  const g = x.createLinearGradient(0, 0, 0, 26);
  g.addColorStop(0, '#fdfdfd'); g.addColorStop(1, '#cfd3d8');
  x.fillStyle = g; x.fillRect(0, 0, SW, 26);
  x.fillStyle = '#9aa0a6'; x.fillRect(0, 26, SW, 1);
  x.fillStyle = '#111';
  x.font = '600 18px "Helvetica Neue", Arial, sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(title, SW / 2, 14);
  // play state + battery
  x.textAlign = 'left';
  if (play.playing) { x.beginPath(); x.moveTo(10, 8); x.lineTo(19, 13.5); x.lineTo(10, 19); x.fill(); }
  else if (play.track) { x.fillRect(10, 8, 3.5, 11); x.fillRect(16, 8, 3.5, 11); }
  x.strokeStyle = '#222'; x.lineWidth = 1.2; x.strokeRect(SW - 34, 8, 22, 11); x.fillRect(SW - 12, 11, 2.5, 5);
  const bg = x.createLinearGradient(0, 8, 0, 19); bg.addColorStop(0, '#9de27a'); bg.addColorStop(1, '#3c9a1f');
  x.fillStyle = bg; x.fillRect(SW - 32.5, 9.5, 16, 8);
}

function list(items, sel) {
  const rowH = 34, top = 29;
  items.forEach((it, i) => {
    const y = top + i * rowH;
    if (i === sel) {
      const g = x.createLinearGradient(0, y, 0, y + rowH);
      g.addColorStop(0, '#5fb5f6'); g.addColorStop(1, '#1d7fd8');
      x.fillStyle = g; x.fillRect(0, y, SW, rowH);
    }
    x.fillStyle = i === sel ? '#fff' : '#111';
    x.font = '600 18px "Helvetica Neue", Arial, sans-serif';
    x.textAlign = 'left'; x.textBaseline = 'middle';
    let label = it.label;
    while (x.measureText(label).width > SW - 46 && label.length > 4) label = label.slice(0, -2);
    if (label !== it.label) label += '…';
    x.fillText(label, 12, y + rowH / 2 + 1);
    x.textAlign = 'right';
    x.fillText('›', SW - 12, y + rowH / 2 + 1);
  });
}

function fmt(s) { s = Math.max(0, Math.floor(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }

function draw() {
  x.fillStyle = '#fff'; x.fillRect(0, 0, SW, SH);
  if (ui.view === 'menu') {
    header('Soundtracks');
    list(menuItems(), ui.sel);
  } else if (ui.view === 'project') {
    const p = PROJECTS[ui.project];
    header(p.short);
    if (p.tracks.length) list(p.tracks.map((t) => ({ label: t.title })), ui.trackSel);
    else {
      x.fillStyle = '#333'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.font = '500 18px "Helvetica Neue", Arial, sans-serif';
      p.empty.forEach((l, i) => x.fillText(l, SW / 2, 100 + i * 24));
      x.font = '14px "Helvetica Neue", Arial, sans-serif'; x.fillStyle = '#888';
      x.fillText('press MENU to go back', SW / 2, 206);
    }
  } else if (ui.view === 'now') {
    header('Now Playing');
    const t = play.track, p = play.project;
    if (!t) { ui.view = 'menu'; return draw(); }
    const tracks = p.tracks, n = tracks.indexOf(t);
    x.fillStyle = '#555'; x.font = '14px "Helvetica Neue", Arial, sans-serif'; x.textAlign = 'left'; x.textBaseline = 'alphabetic';
    x.fillText(`${n + 1} of ${tracks.length}`, 12, 48);
    // a little cover: the game case art if we have it
    const cv = (window.Fox.COVER_ART && window.Fox.COVER_ART.games['sonic-exe']) || null;
    if (cv && cv.front) {
      if (!draw.img) { draw.img = new Image(); draw.img.onload = () => { dirty(); }; draw.img.src = cv.front; }
      if (draw.img.complete && draw.img.naturalWidth) { x.drawImage(draw.img, 12, 58, 92, 92); x.strokeStyle = '#bbb'; x.strokeRect(12, 58, 92, 92); }
    }
    x.fillStyle = '#111'; x.font = '700 21px "Helvetica Neue", Arial, sans-serif';
    x.fillText(t.title, 116, 82);
    x.font = '17px "Helvetica Neue", Arial, sans-serif'; x.fillStyle = '#333';
    x.fillText(p.short, 116, 104);
    x.font = '14px "Helvetica Neue", Arial, sans-serif'; x.fillStyle = '#666';
    x.fillText('Sonic.exe official remaster team', 116, 124);
    const pos = position(), len = (play.buf[t.id] && play.buf[t.id].duration) || t.len;
    const k = Math.min(1, pos / len);
    // progress bar (or the volume bar while the wheel turns)
    const showVol = performance.now() < ui.volShow;
    const by = 178;
    x.fillStyle = '#e4e7ea'; x.fillRect(12, by, SW - 24, 12);
    const g = x.createLinearGradient(0, by, 0, by + 12); g.addColorStop(0, '#7cc0f8'); g.addColorStop(1, '#1f7fd6');
    x.fillStyle = g; x.fillRect(12, by, (SW - 24) * (showVol ? ui.vol : k), 12);
    x.strokeStyle = '#9aa0a6'; x.strokeRect(12.5, by + 0.5, SW - 25, 11);
    x.fillStyle = '#222'; x.font = '14px "Helvetica Neue", Arial, sans-serif';
    if (showVol) { x.textAlign = 'center'; x.fillText(`Volume ${Math.round(ui.vol * 100)}%`, SW / 2, by + 32); }
    else {
      x.textAlign = 'left'; x.fillText(fmt(pos), 12, by + 30);
      x.textAlign = 'right'; x.fillText(`-${fmt(len - pos)}`, SW - 12, by + 30);
    }
    if (play.loading) { x.textAlign = 'center'; x.fillStyle = '#1f7fd6'; x.fillText('loading…', SW / 2, 160); }
  }
  // glass sheen
  const sh = x.createLinearGradient(0, 0, SW, SH);
  sh.addColorStop(0, 'rgba(255,255,255,.18)'); sh.addColorStop(0.45, 'rgba(255,255,255,0)');
  x.fillStyle = sh; x.fillRect(0, 0, SW, SH);
  el._screenDirty = true;
}
function dirty() { draw(); }
draw();
setInterval(() => { if (ui.view === 'now' && (play.playing || performance.now() < ui.volShow + 300)) draw(); }, 250);

/* ---------- audio: a small speaker ---------- */
function loadScript(src) {
  return new Promise((ok, fail) => {
    if ([...document.scripts].some((s) => s.src.endsWith(src))) return ok();
    const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = fail; document.head.appendChild(s);
  });
}
function b64(b) { const bin = atob(b); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; }

function ensureCtx() {
  if (play.ctx) { if (play.ctx.state !== 'running') play.ctx.resume(); return play.ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  const ctx = (play.ctx = new AC());
  // speaker: no real bass, honky mids, rolled-off highs, a touch of cone breakup
  const vol = ctx.createGain(); vol.gain.value = ui.vol;
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 420; hp.Q.value = 0.9;
  const hp2 = ctx.createBiquadFilter(); hp2.type = 'highpass'; hp2.frequency.value = 300; hp2.Q.value = 0.7;
  const mid = ctx.createBiquadFilter(); mid.type = 'peaking'; mid.frequency.value = 1900; mid.Q.value = 1.1; mid.gain.value = 5;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200; lp.Q.value = 0.8;
  const lp2 = ctx.createBiquadFilter(); lp2.type = 'lowpass'; lp2.frequency.value = 7000; lp2.Q.value = 0.5;
  const shaper = ctx.createWaveShaper();
  const curve = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) { const v = i / 511.5 - 1; curve[i] = Math.tanh(v * 1.8) / Math.tanh(1.8); }
  shaper.curve = curve; shaper.oversample = '2x';
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -20; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
  const out = ctx.createGain(); out.gain.value = 0.42;            // quieter than the rest of the page
  vol.connect(hp).connect(hp2).connect(mid).connect(lp).connect(lp2).connect(shaper).connect(comp).connect(out);
  // the speaker sits on the left of the screen, like the player
  if (ctx.createStereoPanner) { const pan = ctx.createStereoPanner(); pan.pan.value = -0.25; out.connect(pan).connect(ctx.destination); }
  else out.connect(ctx.destination);
  play.chain = { vol, out };
  sound.onChange && sound.onChange((m) => { if (play.chain) play.chain.out.gain.setTargetAtTime(m ? 0 : 0.42, ctx.currentTime, 0.05); });
  return ctx;
}

async function bufferFor(t) {
  if (play.buf[t.id]) return play.buf[t.id];
  play.loading = true; draw();
  await loadScript('js/music.js');
  const data = window.Fox.MUSIC && window.Fox.MUSIC[t.id];
  const buf = data ? await play.ctx.decodeAudioData(b64(data)) : null;
  play.loading = false;
  if (buf) play.buf[t.id] = buf;
  return buf;
}

function position() {
  if (!play.track) return 0;
  return play.playing ? play.offset + (play.ctx.currentTime - play.startAt) : play.offset;
}

function stopSource() {
  if (play.src) { try { play.src.onended = null; play.src.stop(); } catch (e) { /* */ } play.src = null; }
}

async function start(project, track, offset = 0) {
  ensureCtx();
  stopSource();
  play.project = project; play.track = track; play.offset = offset; play.playing = false;
  ui.view = 'now'; draw();
  const buf = await bufferFor(track);
  if (!buf || play.track !== track) return;
  const src = play.ctx.createBufferSource();
  src.buffer = buf; src.connect(play.chain.vol);
  src.start(0, Math.min(offset, buf.duration - 0.05));
  play.src = src; play.startAt = play.ctx.currentTime; play.playing = true;
  src.onended = () => { if (play.src === src) next(true); };
  draw();
  if (credit) credit.innerHTML = `<b>${track.title}</b>, ${project.name}<br><span>Original music by the ${track.by}</span>`;
}

function pause() {
  if (!play.track) return;
  if (play.playing) { play.offset = position(); stopSource(); play.playing = false; draw(); }
  else start(play.project, play.track, play.offset);
}

function next(auto) {
  if (!play.track) return;
  const ts = play.project.tracks, i = ts.indexOf(play.track);
  if (auto && i === ts.length - 1) { stopSource(); play.playing = false; play.offset = 0; draw(); return; }
  start(play.project, ts[(i + 1) % ts.length]);
}
function prev() {
  if (!play.track) return;
  if (position() > 3) return start(play.project, play.track, 0);
  const ts = play.project.tracks, i = ts.indexOf(play.track);
  start(play.project, ts[(i - 1 + ts.length) % ts.length]);
}

/* ---------- buttons ---------- */
function press(btn) {
  if (btn === 'select') sound.play('ipodSelect', { rate: 1 }); else sound.play('ipodClick', { rate: 1 });
  if (btn === 'menu') {
    if (ui.view === 'now') ui.view = play.project ? 'project' : 'menu';
    else if (ui.view === 'project') ui.view = 'menu';
  } else if (btn === 'play') {
    if (play.track) pause();
    else if (ui.view === 'project' && PROJECTS[ui.project].tracks.length) start(PROJECTS[ui.project], PROJECTS[ui.project].tracks[ui.trackSel]);
    else { ui.view = 'project'; ui.project = 0; start(PROJECTS[0], PROJECTS[0].tracks[0]); }
  } else if (btn === 'next') { if (play.track) next(); else scroll(1, true); }
  else if (btn === 'prev') { if (play.track) prev(); else scroll(-1, true); }
  else if (btn === 'select') {
    if (ui.view === 'menu') {
      const it = menuItems()[ui.sel];
      if (it.kind === 'now') ui.view = 'now';
      else { ui.project = PROJECTS.indexOf(it.p); ui.trackSel = 0; ui.view = 'project'; }
    } else if (ui.view === 'project') {
      const p = PROJECTS[ui.project];
      if (p.tracks.length) start(p, p.tracks[ui.trackSel]);
    } else if (ui.view === 'now') pause();
  }
  draw();
}

function scroll(d, silent) {
  if (ui.view === 'menu') ui.sel = Math.max(0, Math.min(menuItems().length - 1, ui.sel + d));
  else if (ui.view === 'project') { const n = PROJECTS[ui.project].tracks.length; if (n) ui.trackSel = Math.max(0, Math.min(n - 1, ui.trackSel + d)); }
  else if (ui.view === 'now') {
    ui.vol = Math.max(0, Math.min(1, ui.vol + d * 0.05));
    ui.volShow = performance.now() + 1400;
    if (play.chain) play.chain.vol.gain.setTargetAtTime(ui.vol, play.ctx.currentTime, 0.03);
  }
  if (!silent) sound.play('ipodTick', { rate: 0.95 + Math.random() * 0.1, minGap: 20 });
  draw();
}

/* ---------- pointer: wheel zones, scrolling, turning the player ---------- */
const WHEEL = { x: 49.54, y: -5.83, r: 7.45, inner: 2.75 };   // in the model's own units
el._ctl = { yaw: 0, pitch: 0, lift: 0 };
const base = { yaw: -0.18, pitch: 0.04 };
const ctl = el._ctl;
Object.assign(ctl, base);

function hitWheel(e) {
  const it = el._item, stage = window.Fox.pageStage;
  if (!it || !stage) return null;
  const hit = stage.pick(it, e.clientX, e.clientY);
  if (!hit) return null;
  const root = it.model.children[0].children[0];
  const p = root.worldToLocal(hit.point.clone());
  const dx = p.x - WHEEL.x, dy = p.y - WHEEL.y, r = Math.hypot(dx, dy);
  return { p, r, a: Math.atan2(dy, dx), onWheel: r < WHEEL.r * 1.04, onBody: true };
}

const drag = { on: false, mode: null, x: 0, y: 0, a: 0, acc: 0, moved: false, yaw: 0, pitch: 0 };
el.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  ensureCtx();
  const h = hitWheel(e);
  Object.assign(drag, { on: true, x: e.clientX, y: e.clientY, moved: false, yaw: ctl.yaw, pitch: ctl.pitch, hit: h });
  drag.mode = h && h.onWheel && h.r > WHEEL.inner ? 'wheel' : 'turn';
  if (h && h.onWheel) drag.a = h.a, drag.acc = 0;
  try { el.setPointerCapture(e.pointerId); } catch (_) {}
  e.preventDefault();
});
el.addEventListener('pointermove', (e) => {
  if (!drag.on) {
    const h = hitWheel(e);
    el.style.cursor = h && h.onWheel ? 'pointer' : h ? 'grab' : 'default';
    return;
  }
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (Math.hypot(dx, dy) > 5) drag.moved = true;
  if (drag.mode === 'wheel') {
    const h = hitWheel(e);
    if (!h) return;
    let d = h.a - drag.a;
    if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
    drag.a = h.a; drag.acc += d;
    while (drag.acc <= -0.45) { drag.acc += 0.45; scroll(1); }       // clockwise = down / louder
    while (drag.acc >= 0.45) { drag.acc -= 0.45; scroll(-1); }
  } else if (drag.moved) {
    el.style.cursor = 'grabbing';
    ctl.yaw = drag.yaw + dx * 0.012;
    ctl.pitch = Math.max(-0.9, Math.min(0.9, drag.pitch + dy * 0.008));
  }
});
el.addEventListener('pointerup', (e) => {
  if (!drag.on) return;
  drag.on = false;
  if (!drag.moved && drag.hit && drag.hit.onWheel) {
    const h = drag.hit;
    if (h.r < WHEEL.inner) press('select');
    else {
      const a = h.a;                                     // 0 = right, π/2 = top
      if (a > Math.PI / 4 && a < 3 * Math.PI / 4) press('menu');
      else if (a < -Math.PI / 4 && a > -3 * Math.PI / 4) press('play');
      else if (Math.abs(a) <= Math.PI / 4) press('next');
      else press('prev');
    }
  } else if (drag.mode === 'turn' && drag.moved) {
    // let go: the player drifts back to face you
    const from = { yaw: ctl.yaw, pitch: ctl.pitch }, t0 = performance.now();
    const k2 = Math.round((ctl.yaw - base.yaw) / (Math.PI * 2)) * Math.PI * 2;
    const back = () => {
      const k = Math.min(1, (performance.now() - t0) / 700), e2 = 1 - Math.pow(1 - k, 3);
      ctl.yaw = from.yaw + (base.yaw + k2 - from.yaw) * e2;
      ctl.pitch = from.pitch + (base.pitch - from.pitch) * e2;
      if (k < 1 && !drag.on) requestAnimationFrame(back);
    };
    setTimeout(() => { if (!drag.on) requestAnimationFrame(back); }, 900);
  }
});
el.addEventListener('wheel', (e) => {
  if (!el._item) return;
  e.preventDefault();
  scroll(e.deltaY > 0 ? 1 : -1);
}, { passive: false });

/* keyboard + screen-reader buttons */
document.querySelectorAll('[data-ipod]').forEach((b) => b.addEventListener('click', () => {
  ensureCtx();
  const k = b.dataset.ipod;
  if (k === 'up') scroll(-1); else if (k === 'down') scroll(1); else press(k);
}));
})();
