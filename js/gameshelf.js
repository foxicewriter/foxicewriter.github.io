window.Fox = window.Fox || {};
(() => {
'use strict';
/* ============================================================
   The games shelf and the game-box modal.
   ============================================================ */
const { GAMES, GAME_CATS, sound } = window.Fox;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

const shelf = $('#game-shelf');
const filtersEl = $('#game-filters');
if (!shelf || !filtersEl) return;

const state = { filter: 'all', game: null, busy: false };

/* ---------- shelf: real DVD cases in 3D ---------- */
function renderFilters() {
  filtersEl.innerHTML = GAME_CATS.map((c) => {
    const n = c.id === 'all' ? GAMES.length : GAMES.filter((g) => g.cats.includes(c.id)).length;
    return `<li><button type="button" class="filter ${state.filter === c.id ? 'is-on' : ''}" data-filter="${c.id}">
      <span>${c.label} <small>${n}</small></span></button></li>`;
  }).join('');
}

function renderShelf() {
  const list = state.filter === 'all' ? GAMES : GAMES.filter((g) => g.cats.includes(state.filter));
  shelf.innerHTML = list.map((g, i) => `
    <button type="button" class="gamebox" data-id="${g.id}" style="--i:${i}"
      aria-label="${g.title}, ${g.status}. Open the case">
      <img class="gcase-flat" alt="" draggable="false">
      <span class="gcase3d" data-prop="dvd" data-game="${g.id}" aria-hidden="true"></span>
      <span class="stand" aria-hidden="true"></span>
    </button>`).join('') || '<p class="shelf-empty">Nothing here yet.</p>';
  $$('.gamebox', shelf).forEach((b) => { const el = $('.gcase3d', b); el._ctl = { yaw: 0, pitch: 0, lift: 0, open: 0 }; el._t = { yaw: 0, pitch: 0, lift: 0, open: 0 }; });
  $$('.gamebox', shelf).forEach((b) => {
    const game = GAMES.find((v) => v.id === b.dataset.id);
    const flat = $('.gcase-flat', b), el = $('.gcase3d', b);
    const hide = () => flat.classList.add('is-gone');
    if (el._item) hide(); else el.addEventListener('prop-ready', hide, { once: true });
    if (window.Fox.caseFront) window.Fox.caseFront(game).then((url) => { flat.src = url; });
  });
  animateCases();
}

/* springy hover, turning and a lid that cracks open under the hand */
let caseRAF = 0;
function animateCases() {
  if (caseRAF) return;
  let prev = performance.now();
  const step = (now) => {
    const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
    let moving = false;
    $$('.gcase3d', shelf).forEach((el) => {
      const c = el._ctl, t = el._t;
      if (!c) return;
      for (const k of ['yaw', 'pitch', 'lift', 'open']) {
        const d = t[k] - c[k];
        c[k] += d * Math.min(1, dt * (k === 'yaw' && el._dragging ? 30 : 9));
        if (Math.abs(d) > 0.0005) moving = true;
      }
    });
    caseRAF = moving ? requestAnimationFrame(step) : 0;
  };
  caseRAF = requestAnimationFrame(step);
}

const sdrag = { el: null, x: 0, base: 0, moved: false, suppress: false };
shelf.addEventListener('pointermove', (e) => {
  const b = e.target.closest('.gamebox');
  $$('.gamebox', shelf).forEach((box) => {
    const el = $('.gcase3d', box);
    if (!el || !el._t || el._dragging) return;
    if (box === b) {
      const r = box.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width - 0.5, ny = (e.clientY - r.top) / r.height - 0.5;
      const flipped = Math.abs(((el._t.base || 0) % (2 * Math.PI))) > 1;
      el._t.yaw = (el._t.base || 0) + nx * 0.5;
      el._t.pitch = ny * 0.25;
      el._t.lift = 0.12;
      el._t.open = flipped ? 0 : 0.11;
    } else Object.assign(el._t, { yaw: el._t.base || 0, pitch: 0, lift: 0, open: 0 });
  });
  animateCases();
  if (!sdrag.el || e.pointerId !== sdrag.id) return;
  const dx = e.clientX - sdrag.x;
  if (!sdrag.moved && Math.abs(dx) < 7) return;
  const el = $('.gcase3d', sdrag.el);
  if (!sdrag.moved) { sdrag.moved = true; el._dragging = true; try { sdrag.el.setPointerCapture(e.pointerId); } catch (_) {} }
  el._t.yaw = sdrag.base + dx * 0.022;
  el._t.open = 0;
  animateCases();
});
shelf.addEventListener('pointerdown', (e) => {
  const b = e.target.closest('.gamebox');
  if (!b || e.button !== 0) return;
  const el = $('.gcase3d', b);
  Object.assign(sdrag, { el: b, x: e.clientX, base: el._t.base || 0, moved: false, id: e.pointerId });
});
window.addEventListener('pointerup', () => {
  if (!sdrag.el) return;
  if (sdrag.moved) {
    const el = $('.gcase3d', sdrag.el);
    el._dragging = false;
    el._t.base = Math.round(el._t.yaw / Math.PI) * Math.PI;
    el._t.yaw = el._t.base;
    sdrag.suppress = true;
    setTimeout(() => (sdrag.suppress = false), 50);
    sound.play('caseClose', { gain: 0.35, rate: 1.2 });
    animateCases();
  }
  sdrag.el = null;
});
shelf.addEventListener('pointerleave', () => {
  $$('.gcase3d', shelf).forEach((el) => el._t && !el._dragging && Object.assign(el._t, { yaw: el._t.base || 0, pitch: 0, lift: 0, open: 0 }));
  animateCases();
});

filtersEl.addEventListener('click', (e) => {
  const b = e.target.closest('.filter');
  if (!b || b.dataset.filter === state.filter) return;
  sound.play('paperTap', { gain: 0.7 });
  state.filter = b.dataset.filter;
  renderFilters();
  renderShelf();
});

let hoverT = 0;
shelf.addEventListener('pointerover', (e) => {
  const b = e.target.closest('.gamebox');
  if (!b || b.contains(e.relatedTarget)) return;
  const now = performance.now();
  if (now - hoverT > 120) { sound.play('hover', { gain: 0.6 }); hoverT = now; }
});
shelf.addEventListener('click', (e) => {
  const b = e.target.closest('.gamebox');
  if (!b || sdrag.suppress) return;
  openBox(GAMES.find((g) => g.id === b.dataset.id), b);
});

/* ---------- the box: the same case, big, opening in 3D ---------- */
const modal = $('#gbox');
const wrapEl = $('.gcase-wrap', modal);
const lidInside = $('.lid-inside', modal);
const discHit = $('.disc-hit', modal);
const trailerHit = $('.trailer-hit', modal);
const theater = $('#theater', modal);
const sheet = $('#gsheet', modal);
const panel = $('.gbox-panel', modal);
let whirr = null, staticLoop = null;
let big = null, overlayRAF = 0, spinning = false;
const modalStage = window.Fox.PropStage ? new window.Fox.PropStage(modal, { parent: modal, className: 'prop-stage prop-stage--modal', occlude: false }) : null;

function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ease = (k) => 1 - Math.pow(1 - k, 3);
function tween(obj, to, ms) {
  const from = {};
  for (const k in to) from[k] = obj[k] || 0;
  const t0 = performance.now();
  return new Promise((done) => {
    const tick = (now) => {
      const k = Math.min(1, (now - t0) / ms), e = ease(k);
      for (const key in to) obj[key] = from[key] + (to[key] - from[key]) * e;
      if (k < 1) requestAnimationFrame(tick); else done();
    };
    requestAnimationFrame(tick);
  });
}
function whenReady(el) {
  return new Promise((ok) => {
    if (el._item) return ok(el._item);
    el.addEventListener('prop-ready', (e) => ok(e.detail), { once: true });
    setTimeout(() => ok(el._item || null), 6000);
  });
}

/* keep the manual and the disc button glued to the 3D case */
function followCase() {
  cancelAnimationFrame(overlayRAF);
  const loop = () => {
    overlayRAF = requestAnimationFrame(loop);
    const it = big && big._item;
    if (!it || !modalStage || !it.rect) return;
    const c = big._ctl;
    const lr = modalStage.screenRect(it, it.extra.hinge);
    const wr = wrapEl.getBoundingClientRect();

    const dr = modalStage.screenRect(it, it.extra.disc);
    if (dr) Object.assign(discHit.style, { left: `${dr.left - wr.left}px`, top: `${dr.top - wr.top}px`, width: `${dr.right - dr.left}px`, height: `${dr.bottom - dr.top}px` });
    discHit.hidden = c.open < 0.6;
    const pr = state.game && state.game.trailer && it.extra.paper && it.extra.slot ? modalStage.screenRect(it, it.extra.paper) : null;
    const still = c.open > 0.98 && !mdrag.on && Math.abs(c.yaw) < 0.04 && Math.abs(c.pitch - 0.05) < 0.04;
    if (pr && still) {
      const sl = it.extra.slot, pw = pr.right - pr.left, ph = pr.bottom - pr.top;
      Object.assign(trailerHit.style, { left: `${pr.left - wr.left + sl.fx * pw}px`, top: `${pr.top - wr.top + sl.fy * ph}px`, width: `${sl.fw * pw}px`, height: `${sl.fh * ph}px` });
      trailerHit.hidden = false;
    } else trailerHit.hidden = true;
    if (spinning) c.disc.angle = (c.disc.angle || 0) - 0.42;
  };
  loop();
}

async function openBox(g, fromEl) {
  state.game = g;
  state.busy = false;
  if (big) big.remove();
  big = document.createElement('span');
  big.className = 'gcase3d gcase3d--big';
  big.dataset.prop = 'dvd';
  big.dataset.game = g.id;
  big.dataset.yaw = '0';
  big.dataset.manual = '1';
  big.setAttribute('aria-hidden', 'true');
  big._ctl = { open: 0, lift: -0.6, yaw: 0.9, pitch: 0.15, fit: 1, camX: 0, still: true, disc: {} };
  wrapEl.prepend(big);
  // the printed manual, as text for screen readers (the full description is in the About sheet)
  lidInside.innerHTML = `
    <h3>${esc(g.title)}</h3>
    <p>${esc(g.status)}. ${esc(g.platform)}. ${g.rating ? `Rated ${g.rating}+.` : ''}</p>
    <p>${esc(g.summary)}</p>
    ${g.paperLine ? `<p>${esc(g.paperLine)}</p>` : ''}
    ${g.warning ? `<p>${esc(g.warning)}</p>` : ''}`;
  lidInside.classList.remove('is-on');
  discHit.hidden = true;
  trailerHit.hidden = true;
  closeTheater(true); closeSheet(true);

  const a = g.actions;
  const btns = [];
  if (a.play) btns.push(`<button type="button" class="gbtn gbtn--main" data-act="play">Play in browser <span aria-hidden="true">▶</span></button>`);
  if (a.download) btns.push(`<button type="button" class="gbtn ${a.play ? '' : 'gbtn--main'} ${a.download.available === false ? 'is-off' : ''}" data-act="download">Download</button>`);
  if (g.trailer) btns.push(`<button type="button" class="gbtn" data-act="trailer">Watch trailer</button>`);
  if (a.youtube) btns.push(`<button type="button" class="gbtn gbtn--yt ${a.youtube.url ? '' : 'is-off'}" data-act="youtube">Watch on YouTube</button>`);
  btns.push(`<button type="button" class="gbtn gbtn--ghost" data-act="details">About this game</button>`);
  panel.innerHTML = `
    <p class="gp-status">${esc(genreOf(g))} · ${esc(g.platform)}${g.rating ? ` · <span class="gp-age">Rated ${g.rating}+</span>` : ''}</p>
    <h2 class="gp-title">${esc(g.title)}</h2>
    <p class="gp-tag">${esc(g.summary)}</p>
    <p class="gp-state">${esc(g.availability || g.status)}</p>
    <div class="gp-actions">${btns.join('')}</div>
    <p class="gp-note" role="status"></p>
    <div class="gp-ask" hidden>
      <p>This game is not on itch.io yet. Open the page anyway?</p>
      <div><button type="button" class="gbtn gbtn--main" data-act="itch-go">Open itch.io</button><button type="button" class="gbtn" data-act="itch-no">Not now</button></div>
    </div>
    <div class="gp-progress" hidden><span></span><b>0%</b></div>`;

  modal.classList.add('is-on');
  modal.setAttribute('aria-hidden', 'false');
  document.documentElement.classList.add('reader-lock');
  sound.play('popupOpen', { gain: 0.6 });
  state.returnFocus = fromEl;
  setTimeout(() => $('.gbtn', panel)?.focus({ preventScroll: true }), 420);
  followCase();
  const mine = big;
  await whenReady(mine);
  if (mine !== big) return;
  await tween(mine._ctl, { lift: 0, yaw: 0, pitch: 0.05 }, 420);
  if (mine !== big || !modal.classList.contains('is-on')) return;
  await wait(120);
  sound.play('caseOpen');
  await tween(mine._ctl, { open: 1, fit: 2.02, camX: -0.3526 }, 950);
}

/* drag the big case to look at the back */
const mdrag = { on: false, x: 0, y: 0, yaw: 0, pitch: 0 };
wrapEl.addEventListener('pointerdown', (e) => {
  if (!big || e.target.closest('.disc-hit, .trailer-hit, .lid-inside')) return;
  Object.assign(mdrag, { on: true, x: e.clientX, y: e.clientY, yaw: big._ctl.yaw, pitch: big._ctl.pitch });
  try { wrapEl.setPointerCapture(e.pointerId); } catch (_) {}
});
wrapEl.addEventListener('pointermove', (e) => {
  if (!mdrag.on || !big) return;
  big._ctl.yaw = mdrag.yaw + (e.clientX - mdrag.x) * 0.012;
  big._ctl.pitch = Math.max(-0.6, Math.min(0.6, mdrag.pitch + (e.clientY - mdrag.y) * 0.006));
});
wrapEl.addEventListener('pointerup', () => {
  if (!mdrag.on || !big) return;
  mdrag.on = false;
  tween(big._ctl, { yaw: Math.round(big._ctl.yaw / (2 * Math.PI)) * 2 * Math.PI, pitch: 0.05 }, 500);
});

async function closeBox() {
  if (!modal.classList.contains('is-on')) return;
  stopAll();
  closeTheater(true); closeSheet(true);
  const mine = big;
  if (mine && mine._ctl.open > 0.1) {
    sound.play('caseClose');
    lidInside.classList.remove('is-on');
    await tween(mine._ctl, { open: 0, fit: 1, camX: 0 }, 480);
  }
  modal.classList.remove('is-on');
  modal.setAttribute('aria-hidden', 'true');
  document.documentElement.classList.remove('reader-lock');
  sound.play('close', { gain: 0.5 });
  state.returnFocus?.focus({ preventScroll: true });
  setTimeout(() => { if (!modal.classList.contains('is-on')) { cancelAnimationFrame(overlayRAF); if (big) { big.remove(); big = null; } } }, 350);
}

function stopAll() {
  whirr?.stop(0.2); whirr = null;
  staticLoop?.stop(0.1); staticLoop = null;
  spinning = false;
  if (big) big._ctl.disc = {};
  state.busy = false;
  const pr = $('.gp-progress', panel);
  if (pr) pr.hidden = true;
}

function note(text, kind) {
  const n = $('.gp-note', panel);
  n.textContent = text;
  n.className = `gp-note ${kind ? `is-${kind}` : ''}`;
  n.classList.remove('flash'); void n.offsetWidth; n.classList.add('flash');
}

/* the trailer plays in a screening over the box, and only loads when someone asks for it */
function openTheater(from) {
  const t = state.game && state.game.trailer;
  if (!t) return;
  const frame = $('.theater-frame', theater);
  frame.innerHTML = t.youtube
    ? `<iframe src="https://www.youtube-nocookie.com/embed/${esc(t.youtube)}?autoplay=1&rel=0&modestbranding=1&playsinline=1" title="${esc(state.game.title)} trailer" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`
    : `<video src="${esc(t.file)}" controls autoplay playsinline></video>`;
  theater.hidden = false;
  state.theaterFrom = from;
  sound.play('popupOpen', { gain: 0.5 });
  $('.theater-close', theater).focus({ preventScroll: true });
}
function closeTheater(quiet) {
  if (theater.hidden) return;
  $('.theater-frame', theater).innerHTML = '';
  theater.hidden = true;
  if (!quiet) { sound.play('popupClose', { gain: 0.5 }); (state.theaterFrom && state.theaterFrom.isConnected && !state.theaterFrom.hidden ? state.theaterFrom : $('.gbtn', panel))?.focus({ preventScroll: true }); }
}

/* the full description: a sheet that answers the questions in the order people ask them.
   What is it, what do I do, what will it feel like, what do I need, is it right for me, who made it. */
const genreOf = (g) => ((window.Fox.GAME_CATS || []).find((c) => c.id === (g.cats || [])[0]) || {}).label || 'Game';
const listItem = (it) => (Array.isArray(it) ? `<li><strong>${esc(it[0])}</strong> ${esc(it[1])}</li>` : `<li>${esc(it)}</li>`);
const section = (title, items, cls) => (items && items.length ? `<section><h3>${esc(title)}</h3><ul class="gs-list ${cls || ''}">${items.map(listItem).join('')}</ul></section>` : '');

function aboutHTML(g) {
  const A = g.about || {};
  const facts = [['Genre', genreOf(g)], ['Platform', g.platform], ['Status', g.status], ['Rated', g.rating ? `${g.rating}+` : 'Not rated']];
  const sub = (label, items) => (items && items.length ? `<p class="gs-sub">${esc(label)}</p><ul class="gs-plain">${items.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>` : '');
  return `
    <p class="gs-kicker">About this game</p>
    <h2>${esc(g.title)}</h2>
    ${(A.lead || []).map((p) => `<p class="gs-lead">${esc(p)}</p>`).join('')}
    <dl class="gs-facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
    ${section('How it plays', A.how)}
    ${section(A.startTitle || 'Ways to start', A.start, 'gs-list--cards')}
    ${section('What to expect', A.expect)}
    ${section('Before you play', A.before)}
    <section>
      <h3>Content</h3>
      ${g.warning ? `<p class="gs-warn">${esc(g.warning)}${g.warningNote ? ` ${esc(g.warningNote)}` : ''}</p>` : ''}
      ${g.rating ? `<div class="gs-rated"><img src="img/badges/age-${g.rating}.png" alt="" width="52" height="58"><div><p class="gs-sub gs-sub--first">Rated ${g.rating}+ because</p><ul class="gs-plain">${(g.contentDetail || g.ratingReasons || []).map((r) => `<li>${esc(r)}</li>`).join('')}</ul></div></div>` : ''}
    </section>
    <section>
      <h3>Made with</h3>
      ${sub('AI in the game', g.aiInGame)}${sub('AI in the making', g.madeWith)}${sub('Credits', g.credits)}
    </section>`;
}

function openSheet(from) {
  const g = state.game;
  $('.gsheet-body', sheet).innerHTML = aboutHTML(g);
  sheet.setAttribute('aria-label', `About ${g.title}`);
  sheet.classList.remove('is-tall');
  sheet.hidden = false;
  $('.gsheet-body', sheet).scrollTop = 0;
  state.sheetFrom = from;
  requestAnimationFrame(() => sheet.classList.add('is-on'));
  sound.play('paperTap', { gain: 0.6 });
  $('.gsheet-close', sheet).focus({ preventScroll: true });
}
function closeSheet(quiet) {
  if (sheet.hidden) return;
  sheet.classList.remove('is-on');
  setTimeout(() => { if (!sheet.classList.contains('is-on')) { sheet.hidden = true; sheet.classList.remove('is-tall'); } }, 300);
  if (!quiet) { sound.play('paperTap', { gain: 0.5, rate: 0.9 }); (state.sheetFrom && state.sheetFrom.isConnected ? state.sheetFrom : $('.gbtn', panel))?.focus({ preventScroll: true }); }
  else { sheet.hidden = true; sheet.classList.remove('is-tall'); }
}

/* on a phone the sheet rests at about half height, with a grabber: tap or drag up to open it fully, drag down to dismiss */
const grab = $('.gsheet-grab', sheet);
const sg = { on: false, y0: 0, dy: 0, moved: false, suppress: false };
grab.addEventListener('pointerdown', (e) => {
  Object.assign(sg, { on: true, y0: e.clientY, dy: 0, moved: false });
  try { grab.setPointerCapture(e.pointerId); } catch (_) {}
  sheet.style.transition = 'none';
});
grab.addEventListener('pointermove', (e) => {
  if (!sg.on) return;
  sg.dy = e.clientY - sg.y0;
  if (Math.abs(sg.dy) > 6) sg.moved = true;
  if (sg.dy > 0) sheet.style.transform = `translateY(${sg.dy}px)`;
});
grab.addEventListener('pointerup', () => {
  if (!sg.on) return;
  sg.on = false;
  sheet.style.transition = ''; sheet.style.transform = '';
  if (sg.dy > 90) closeSheet();
  else if (sg.dy < -40) sheet.classList.add('is-tall');
  sg.suppress = sg.moved;
  setTimeout(() => { sg.suppress = false; }, 60);
});

/* take the disc out — then it either refuses, downloads or boots */
async function takeDisc(kind) {
  const g = state.game;
  const act = g.actions[kind];
  if (!act || state.busy || !big) return;
  state.busy = true;
  const c = big._ctl;
  if (c.open < 0.95) { sound.play('caseOpen'); await tween(c, { open: 1, fit: 2.02, camX: -0.3526 }, 600); }
  const d = c.disc;

  if (kind === 'youtube') return tvOff(act);

  sound.play('discPick');
  await tween(d, { lift: 1 }, 320);

  if (kind === 'download' && act.available === false) {
    // the disc won't come out: wobble, drop back, then offer to open itch.io anyway
    sound.play('locked', { gain: 0.8 });
    note(act.note || 'Not available yet.', 'off');
    askItch(true);
    for (const a of [0.12, -0.1, 0.07, -0.04, 0]) await tween(d, { angle: a }, 90);
    sound.play('discPick', { gain: 0.5, rate: 0.9 });
    await tween(d, { lift: 0 }, 260);
    state.busy = false;
    return;
  }

  // the disc spins up like it's going into a drive
  spinning = true;
  sound.play('discSpin');
  whirr = await sound.play('discWhirr', { loop: true, gain: 0.8 });
  const pr = $('.gp-progress', panel);
  pr.hidden = false;
  const bar = $('span', pr), pct = $('b', pr);
  const total = kind === 'play' ? 1800 : 2600;
  const t0 = performance.now();
  await new Promise((done) => {
    const tick = () => {
      const k = Math.min(1, (performance.now() - t0) / total);
      const e = 1 - Math.pow(1 - k, 2.2);
      bar.style.width = `${e * 100}%`;
      pct.textContent = `${Math.round(e * 100)}%`;
      if (k < 1 && state.busy) requestAnimationFrame(tick); else done();
    };
    tick();
  });
  if (!state.busy) return;
  whirr?.stop(0.3); whirr = null;

  if (kind === 'play') {
    note('Booting the test…', 'ok');
    sound.play('download', { gain: 0.6 });
    await wait(450);
    location.href = act.url;
    return;
  }
  sound.play('download');
  note('Downloading…', 'ok');
  const link = document.createElement('a');
  link.href = act.url; link.download = '';
  document.body.appendChild(link); link.click(); link.remove();
  await wait(600);
  spinning = false;
  await tween(d, { lift: 0 }, 300);
  pr.hidden = true;
  state.busy = false;
}

/* the disc turns into TV static, then the picture collapses — pffft */
async function tvOff(act) {
  const d = big._ctl.disc;
  d.static = true;
  sound.play('tvZap');
  staticLoop = await sound.play('tvStatic', { loop: true });
  note(act.url ? 'Opening YouTube…' : (act.note || 'Coming soon.'), act.url ? 'ok' : 'off');
  await wait(1100);
  staticLoop?.stop(0.06); staticLoop = null;
  sound.play('tvOff');
  await tween(d, { squash: 1 }, 600);
  d.hide = 1;
  if (act.url) window.open(act.url, '_blank', 'noopener');
  await wait(500);
  d.static = false; d.hide = 0;
  await tween(d, { squash: 0 }, 400);
  state.busy = false;
}

function askItch(show) {
  const ask = $('.gp-ask', panel);
  if (ask) ask.hidden = !show;
}

modal.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const act = b.dataset.act;
  if (act === 'close') return closeBox();
  if (act === 'itch-go') {
    // opened straight from the click, so popup blockers let it through
    window.open(state.game.actions.download.url, '_blank', 'noopener');
    askItch(false);
    return;
  }
  if (act === 'itch-no') { askItch(false); return; }
  if (act === 'trailer') return openTheater(b);
  if (act === 'theater-close') return closeTheater();
  if (act === 'details') return openSheet(b);
  if (act === 'sheet-close') return closeSheet();
  if (act === 'sheet-grab') { if (!sg.suppress) sheet.classList.toggle('is-tall'); return; }
  askItch(false);
  if (act === 'disc') {
    const a = state.game.actions;
    return takeDisc(a.play ? 'play' : a.download ? 'download' : 'youtube');
  }
  takeDisc(act);
});
document.addEventListener('keydown', (e) => {
  if (!modal.classList.contains('is-on')) return;
  if (e.key === 'Tab') {
    // keep the keyboard inside whichever dialog is on top
    const dlg = !theater.hidden ? theater : !sheet.hidden ? sheet : null;
    if (!dlg) return;
    const f = $$('button, a[href], [tabindex]:not([tabindex="-1"])', dlg).filter((el) => !el.hidden && el.offsetParent !== null);
    if (!f.length) return;
    if (!dlg.contains(document.activeElement)) { e.preventDefault(); f[0].focus(); }
    else if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    return;
  }
  if (e.key !== 'Escape') return;
  if (!theater.hidden) closeTheater();
  else if (!sheet.hidden) closeSheet();
  else closeBox();
});

renderFilters();
renderShelf();
})();
