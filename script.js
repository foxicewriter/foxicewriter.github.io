window.Fox = window.Fox || {};
(() => {
'use strict';
const { BOOKS, CATEGORIES, sound, rng } = window.Fox;
/* ============================================================
   Foxice — site interactions
   paper tears, stop-motion boil, the bookshelf, and the reader
   ============================================================ */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
document.documentElement.classList.remove('no-js');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ------------------------------------------------------------
   Torn paper edges — each .torn element gets its own ragged
   outline (a clip-path on its ::before), a few variants of it
   for the stop-motion "boil".
   ------------------------------------------------------------ */
function tearPolygon(seed, amp = 3, n = 26) {
  const r = rng(seed);
  const j = () => (r() * amp).toFixed(1);
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push(`calc(${(i / n * 100).toFixed(2)}% + 0px) calc(0% + ${j()}px)`);
  for (let i = 1; i <= n / 2; i++) pts.push(`calc(100% - ${j()}px) calc(${(i / (n / 2) * 100).toFixed(2)}% + 0px)`);
  for (let i = n - 1; i >= 0; i--) pts.push(`calc(${(i / n * 100).toFixed(2)}% + 0px) calc(100% - ${j()}px)`);
  for (let i = n / 2 - 1; i >= 1; i--) pts.push(`calc(0% + ${j()}px) calc(${(i / (n / 2) * 100).toFixed(2)}% + 0px)`);
  return `polygon(${pts.join(',')})`;
}

const boilers = [];
function applyTears(root = document) {
  $$('.torn', root).forEach((el, i) => {
    if (el.dataset.torn) return;
    el.dataset.torn = '1';
    const seed = 101 + i * 37 + (el.textContent || '').length;
    const amp = Number(el.dataset.tear || 3.2);
    const variants = [0, 1, 2].map((k) => tearPolygon(seed + k * 11, amp));
    el.style.setProperty('--tear', variants[0]);
    if (el.classList.contains('stop')) boilers.push({ el, variants, k: 0 });
  });
}
['.paper-card', '.note-card', '.slip', '.sticky', '.nav a', '.story-photo', '.quote', '.projects li', '.btn-ink'].forEach((s) =>
  $$(s).forEach((el) => el.classList.add('torn')));
applyTears();

/* ------------------------------------------------------------
   Reveal on scroll, active nav, sounds for paper UI
   ------------------------------------------------------------ */
const reveals = $$('.reveal');
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  reveals.forEach((el) => io.observe(el));
} else reveals.forEach((el) => el.classList.add('in'));

const navLinks = $$('.nav a');
const navTargets = navLinks.map((a) => $(a.getAttribute('href'))).filter(Boolean);
if ('IntersectionObserver' in window) {
  const nio = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) navLinks.forEach((a) => {
      const here = a.getAttribute('href') === `#${e.target.id}`;
      a.classList.toggle('is-here', here);
      if (here) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
    });
  }), { rootMargin: '-40% 0px -55% 0px' });
  navTargets.forEach((t) => nio.observe(t));
}

document.addEventListener('click', (e) => {
  if (e.target.closest('[data-tap]')) sound.play('paperTap', { gain: 0.7 });
});
$$('img[data-fallback]').forEach((img) => img.addEventListener('error', () => img.closest('figure')?.classList.add('is-missing'), { once: true }));

/* sound toggles (top bar + reader) */
function bindSoundToggles() {
  $$('.sound-toggle').forEach((btn) => {
    if (btn.dataset.bound) return;
    btn.dataset.bound = '1';
    btn.addEventListener('click', () => { sound.unlock(); sound.toggle(); });
  });
}
bindSoundToggles();
sound.onChange((muted) => $$('.sound-toggle').forEach((b) => {
  b.classList.toggle('is-muted', muted);
  b.setAttribute('aria-pressed', String(!muted));
  b.setAttribute('aria-label', muted ? 'Sound off' : 'Sound on');
}));

/* ------------------------------------------------------------
   The bookshelf
   ------------------------------------------------------------ */
const PER_PAGE = 6;               // face-out books on top (four on wide screens), the rest below
const topCount = () => (window.innerWidth < 760 ? 3 : 4);
const state = { filter: 'all', page: 0, selected: null };
const shelfTop = $('#shelf-top');
const lowBooks = $('#low-books');
const filtersEl = $('#filters');
const pager = $('#pager');
const slip = $('#slip');
const springs = new Map();        // book element → spring state

function visibleBooks() {
  return state.filter === 'all' ? BOOKS : BOOKS.filter((b) => b.cats.includes(state.filter));
}

function renderFilters() {
  filtersEl.innerHTML = CATEGORIES.map((c) => {
    const n = c.id === 'all' ? BOOKS.length : BOOKS.filter((b) => b.cats.includes(c.id)).length;
    return `<li><button type="button" class="filter ${state.filter === c.id ? 'is-on' : ''}" data-filter="${c.id}">
<span>${c.label} <small>${n}</small></span></button></li>`;
  }).join('');
}

const backCache = new Map();
function backURL(b) {
  const art = window.Fox.COVER_ART && window.Fox.COVER_ART.books[b.id];
  if (art && art.back) return art.back;
  if (!backCache.has(b.id) && window.Fox.drawBackPlain) backCache.set(b.id, window.Fox.drawBackPlain(b, 384, 546).toDataURL('image/jpeg', 0.86));
  return backCache.get(b.id) || '';
}

function bookHTML(b, i) {
  const c = b.cover;
  const art = window.Fox.COVER_ART && window.Fox.COVER_ART.books[b.id];
  const front = art && art.front
    ? `<img class="cover-img" src="${art.front}" alt="" draggable="false">`
    : `<img class="cover-img" data-poster="${b.id}" alt="" draggable="false">`;
  return `
  <button type="button" class="book ${b.locked ? 'is-locked' : ''} ${art ? 'has-art' : ''}" data-id="${b.id}" style="--base:${c.base};--deep:${c.deep};--ink:${c.ink};--accent:${c.accent};--i:${i}"
    aria-label="${b.title}${b.locked ? ' (sealed)' : ''}. Pull it off the shelf">
    <span class="book-body">
      <span class="cover">
        ${front}
        ${b.sticker ? `<img class="book-sticker" data-kind="${b.sticker.kind}" alt="" draggable="false">` : ''}
        ${b.locked ? '<span class="cover-seal" aria-hidden="true">sealed</span>' : ''}
      </span>
      <span class="cover-back" aria-hidden="true"><img src="${backURL(b)}" alt="" draggable="false"></span>
      <span class="spine-face" aria-hidden="true">${art && art.spine ? `<img src="${art.spine}" alt="" draggable="false">` : `<b>${b.short || b.title}</b>`}</span>
      <span class="pages" aria-hidden="true"></span>
      <span class="top" aria-hidden="true"></span>
    </span>
    <span class="stand" aria-hidden="true"></span>
  </button>`;
}

function renderShelf(animate = true) {
  const list = visibleBooks();
  const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
  state.page = Math.min(state.page, pages - 1);
  const items = list.slice(state.page * PER_PAGE, state.page * PER_PAGE + PER_PAGE);
  const swap = () => {
    springs.clear();
    const T = topCount();
    shelfTop.innerHTML = items.slice(0, T).map(bookHTML).join('');
    lowBooks.innerHTML = items.slice(T).map((b, i) => bookHTML(b, i + T)).join('');
    $$('.book').forEach((el) => {
      springs.set(el, { rx: 0, ry: 0, z: 0, y: 0, f: 0, vrx: 0, vry: 0, vz: 0, vy: 0, vf: 0, trx: 0, try: 0, tz: 0, ty: 0, tf: 0 });
      if (animate) { const s = springs.get(el); s.y = -40 - Math.random() * 30; s.vy = 0; }
    });
    if (!items.length) shelfTop.innerHTML = '<p class="shelf-empty">Nothing on this shelf yet.</p>';
    $$('.book-sticker').forEach((im) => window.Fox.stickerURL(im.dataset.kind, 200).then((u) => { im.src = u; }));
    $$('img[data-poster]').forEach((im) => {
      const b = BOOKS.find((v) => v.id === im.dataset.poster);
      const go = () => { im.src = window.Fox.posterURL(b); };
      if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('800 40px "Fraunces Variable"')]).then(go, go); else go();
    });
    kick();
  };
  if (animate) {
    $$('.book').forEach((el) => el.classList.add('is-leaving'));
    setTimeout(swap, 220);
  } else swap();

  pager.innerHTML = pages > 1
    ? `<button type="button" class="pg" data-pg="prev" ${state.page === 0 ? 'disabled' : ''} aria-label="Previous shelf">‹</button>` +
      Array.from({ length: pages }, (_, i) => `<button type="button" class="pg ${i === state.page ? 'is-on' : ''}" data-pg="${i}">${i + 1}</button>`).join('') +
      `<button type="button" class="pg" data-pg="next" ${state.page === pages - 1 ? 'disabled' : ''} aria-label="Next shelf">›</button>`
    : '';
  pager.hidden = pages <= 1;
}

filtersEl.addEventListener('click', (e) => {
  const b = e.target.closest('.filter');
  if (!b || b.dataset.filter === state.filter) return;
  sound.play('paperTap', { gain: 0.7 });
  state.filter = b.dataset.filter;
  state.page = 0;
  putBack(false);
  renderFilters();
  renderShelf();
});
pager.addEventListener('click', (e) => {
  const b = e.target.closest('.pg');
  if (!b || b.disabled) return;
  sound.play('paperTap', { gain: 0.7 });
  const pg = b.dataset.pg;
  state.page = pg === 'prev' ? state.page - 1 : pg === 'next' ? state.page + 1 : Number(pg);
  putBack(false);
  renderShelf();
});

/* --- spring physics for the books: tilt toward the hand, pull out when chosen --- */
let raf = null;
function kick() { if (!raf) raf = requestAnimationFrame(stepSprings); }
let lastT = performance.now();
function stepSprings(now) {
  const dt = Math.min(0.033, (now - lastT) / 1000 || 0.016);
  lastT = now;
  let moving = false;
  springs.forEach((s, el) => {
    const k = 170, c = 15;
    for (const [p, v, t] of [['rx', 'vrx', 'trx'], ['ry', 'vry', 'try'], ['z', 'vz', 'tz'], ['y', 'vy', 'ty'], ['f', 'vf', 'tf']]) {
      s[v] += (k * (s[t] - s[p]) - c * s[v]) * dt;
      s[p] += s[v] * dt;
      if (Math.abs(s[t] - s[p]) > 0.01 || Math.abs(s[v]) > 0.01) moving = true;
    }
    el.style.setProperty('--rx', `${s.rx.toFixed(2)}deg`);
    el.style.setProperty('--ry', `${s.ry.toFixed(2)}deg`);
    el.style.setProperty('--tz', `${s.z.toFixed(1)}px`);
    el.style.setProperty('--ty', `${s.y.toFixed(1)}px`);
    el.style.setProperty('--flip', `${s.f.toFixed(2)}deg`);
  });
  raf = moving ? requestAnimationFrame(stepSprings) : null;
}

const bookcase = $('#bookcase');
bookcase.addEventListener('pointermove', (e) => {
  const el = e.target.closest('.book');
  springs.forEach((s, b) => {
    if (b.classList.contains('is-out')) return;
    if (b === el) {
      const r = b.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width - 0.5, ny = (e.clientY - r.top) / r.height - 0.5;
      s.try = nx * 16; s.trx = -ny * 10; s.tz = 18; s.ty = -6;
    } else { s.try = 0; s.trx = 0; s.tz = 0; s.ty = 0; }
  });
  kick();
});
bookcase.addEventListener('pointerleave', () => {
  springs.forEach((s, b) => { if (!b.classList.contains('is-out')) { s.try = s.trx = s.tz = s.ty = 0; } });
  kick();
});

/* drag a book sideways to turn it over and read the back cover */
const drag = { el: null, x: 0, base: 0, moved: false, suppress: false };
bookcase.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('.book');
  if (!el || e.button !== 0) return;
  const s = springs.get(el);
  Object.assign(drag, { el, x: e.clientX, base: s ? s.tf : 0, moved: false, id: e.pointerId });
});
window.addEventListener('pointermove', (e) => {
  if (!drag.el || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x;
  if (!drag.moved && Math.abs(dx) < 7) return;
  if (!drag.moved) { drag.moved = true; try { drag.el.setPointerCapture(e.pointerId); } catch (_) {} drag.el.classList.add('is-turning'); }
  const s = springs.get(drag.el);
  if (s) { s.tf = drag.base + dx * 1.1; kick(); }
});
window.addEventListener('pointerup', () => {
  if (!drag.el) return;
  if (drag.moved) {
    const s = springs.get(drag.el);
    if (s) { s.tf = Math.round(s.tf / 180) * 180; kick(); }
    drag.el.classList.remove('is-turning');
    drag.suppress = true;
    setTimeout(() => (drag.suppress = false), 50);
    sound.play('paperTap', { gain: 0.5, rate: 0.9 });
  }
  drag.el = null;
});

let bookHoverT = 0;
bookcase.addEventListener('pointerover', (e) => {
  const el = e.target.closest('.book');
  if (!el || el.contains(e.relatedTarget)) return;
  const now = performance.now();
  if (now - bookHoverT > 120) { sound.play('hover', { gain: 0.55 }); bookHoverT = now; }
});

bookcase.addEventListener('click', (e) => {
  const el = e.target.closest('.book');
  if (!el || drag.suppress) return;
  const book = BOOKS.find((b) => b.id === el.dataset.id);
  if (state.selected === book.id) { putBack(); return; }
  pullOut(book, el);
});

function pullOut(book, el) {
  putBack(false);
  state.selected = book.id;
  el.classList.add('is-out');
  const s = springs.get(el);
  Object.assign(s, { trx: 4, try: -14, tz: 90, ty: -22 });
  s.vy = -120; s.vz = 300;            // a little tug
  kick();
  sound.play('bookPlace', { gain: 0.8, rate: 1.05 });

  $('.slip-kicker', slip).textContent = book.locked ? 'Sealed, in progress' : book.kicker;
  $('.slip-title', slip).textContent = book.title;
  $('.slip-blurb', slip).innerHTML = `<strong class="slip-ask">${book.ask || ''}</strong><span>${book.blurb}</span>`;
  const oldAi = $('.slip-ai', slip); if (oldAi) oldAi.remove();
  if (book.sticker) {
    $('.slip-actions', slip).insertAdjacentHTML('afterend', `<div class="slip-ai"><img alt="" width="64" height="64"><div><b>${book.sticker.label}</b><small>${book.sticker.ai || ''}</small></div></div>`);
    const simg = $('.slip-ai img', slip);
    window.Fox.stickerURL(book.sticker.kind, 240).then((url) => { if (simg.isConnected) simg.src = url; });
  }
  const acts = $('.slip-actions', slip);
  acts.innerHTML = book.locked
    ? `<button type="button" class="slip-btn is-locked" data-act="locked">Still sealed</button>
       <button type="button" class="slip-btn ghost" data-act="inspect">Hold the book</button>`
    : `<button type="button" class="slip-btn" data-act="read">Read it here</button>
       <button type="button" class="slip-btn ghost" data-act="inspect">Hold the book</button>`;
  slip.hidden = false;
  slip.style.setProperty('--x', `${Math.min(70, Math.max(30, ((el.getBoundingClientRect().left + el.offsetWidth / 2) - bookcase.getBoundingClientRect().left) / bookcase.offsetWidth * 100))}%`);
  placeSlip();
  requestAnimationFrame(() => slip.classList.add('is-on'));
  applyTears(slip);
}

/* keep the whole slip (and its buttons) inside the bookcase, whatever the book */
function placeSlip() {
  if (slip.hidden) return;
  const wrap = slip.offsetParent || slip.parentElement;
  const H = wrap.clientHeight;
  slip.style.top = '0px';
  const h = slip.offsetHeight;
  const want = H * 0.52;
  const top = Math.max(60, Math.min(want, H - h - 14));
  slip.style.top = `${top}px`;
}
window.addEventListener('resize', placeSlip);

function putBack(withSound = true) {
  if (!state.selected) return;
  const el = $(`.book[data-id="${state.selected}"]`);
  if (el) {
    el.classList.remove('is-out');
    const s = springs.get(el);
    if (s) { Object.assign(s, { trx: 0, try: 0, tz: 0, ty: 0 }); s.vy = 90; }
    kick();
  }
  if (withSound) sound.play('dropBook');
  state.selected = null;
  slip.classList.remove('is-on');
  setTimeout(() => { if (!state.selected) slip.hidden = true; }, 250);
}

slip.addEventListener('click', (e) => {
  const a = e.target.closest('[data-act]');
  if (!a) return;
  const book = BOOKS.find((b) => b.id === state.selected);
  switch (a.dataset.act) {
    case 'return': putBack(); break;
    case 'locked':
      sound.play('locked');
      a.classList.remove('is-shake'); void a.offsetWidth; a.classList.add('is-shake');
      break;
    case 'download': sound.play('download'); break;
    case 'read': openReader(book, 'read', a); break;
    case 'inspect': openReader(book, 'inspect', a); break;
    case 'back': openReader(book, 'inspect', a, null, true); break;
  }
});

/* ------------------------------------------------------------
   The reader (loaded on first use — three.js is heavy)
   ------------------------------------------------------------ */
const readerRoot = $('#reader');
let reader = null, readerLoading = null;

/* classic <script> tags work everywhere — including index.html opened from the disk */
const loadedScripts = new Map();
function loadScript(src) {
  if (loadedScripts.has(src)) return loadedScripts.get(src);
  if ([...document.scripts].some((s) => s.getAttribute('src') === src)) return Promise.resolve();
  const p = new Promise((ok, fail) => {
    const el = document.createElement('script');
    el.src = src; el.async = false;
    el.onload = ok; el.onerror = () => fail(new Error(`Could not load ${src}`));
    document.head.appendChild(el);
  });
  loadedScripts.set(src, p);
  return p;
}
let readerScripts = null;
function loadReaderScripts() {
  if (window.Fox.Reader) return Promise.resolve();
  if (!readerScripts) {
    readerScripts = Promise.all(['lib/three.min.js', 'js/assets.js', 'js/models.js', 'js/props.js', 'js/typeset.js', 'js/reader.js'].map(loadScript))
      .catch((e) => { readerScripts = null; throw e; });
  }
  return readerScripts;
}

async function getReader() {
  if (reader) return reader;
  if (!readerLoading) {
    readerLoading = loadReaderScripts().then(() => {
      const { Reader } = window.Fox;
      reader = new Reader(readerRoot);
      wireReader();
      return reader;
    });
  }
  return readerLoading;
}

async function openReader(book, mode, btn, chapter, showBack) {
  btn?.classList.add('is-busy');
  try {
    const r = await getReader();
    const ok = await r.show(book, mode);
    if (ok && showBack) setTimeout(() => r.flipBook(true), 700);
    if (ok && chapter != null && r.ts && r.ts.chapters[chapter]) {
      const page = r.ts.chapters[chapter].page;
      setTimeout(() => r.jumpToPage(page), 1100);
    }
    if (!ok) fallbackPlain(book);
    bindSoundToggles();
    sound.onChange(() => {});
    readerRoot.querySelector('.r-close').focus({ preventScroll: true });
  } catch (err) {
    console.warn('Reader failed to start', err);
    fallbackPlain(book);
  } finally { btn?.classList.remove('is-busy'); }
}

function fallbackPlain(book) {
  readerRoot.classList.add('is-open', 'show-plain', 'no-3d');
  readerRoot.setAttribute('aria-hidden', 'false');
  document.documentElement.classList.add('reader-lock');
  if (reader) { reader.book = book; reader.buildPlainText(); }
}

function wireReader() {
  readerRoot.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    const act = b.dataset.act;
    if (act === 'close') { closeReader(); return; }
    if (act === 'prev') reader.prev();
    if (act === 'next') reader.next();
    if (act === 'mode') reader.setMode(reader.mode === 'read' ? 'inspect' : 'read');
    if (act === 'flip') reader.flipBook();
    if (act === 'toc') { readerRoot.classList.toggle('show-toc'); sound.play('paperTap', { gain: 0.6 }); }
    if (act === 'smaller') reader.setFontSize(-3);
    if (act === 'bigger') reader.setFontSize(3);
    if (act === 'plain') {
      readerRoot.classList.toggle('show-plain');
      sound.play('pageSoft', { gain: 0.5 });
      if (readerRoot.classList.contains('show-plain')) readerRoot.querySelector('.reader-plain').focus();
    }
    reader.updateUI();
  });
  // close the contents when clicking the stage
  readerRoot.querySelector('.reader-stage').addEventListener('pointerdown', () => readerRoot.classList.remove('show-toc'));
}

function closeReader() {
  if (readerRoot.classList.contains('no-3d')) {
    readerRoot.classList.remove('is-open', 'show-plain', 'no-3d');
    readerRoot.setAttribute('aria-hidden', 'true');
    document.documentElement.classList.remove('reader-lock');
    return;
  }
  reader?.hide();
}

document.addEventListener('keydown', (e) => {
  const open = readerRoot.classList.contains('is-open');
  if (open) {
    if (e.key === 'Escape') {
      if (readerRoot.classList.contains('show-toc')) readerRoot.classList.remove('show-toc');
      else if (readerRoot.classList.contains('show-plain') && !readerRoot.classList.contains('no-3d')) readerRoot.classList.remove('show-plain');
      else closeReader();
      return;
    }
    if (readerRoot.classList.contains('show-plain')) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); reader?.next(); reader?.updateUI(); }
    if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); reader?.prev(); reader?.updateUI(); }
    return;
  }
  if (e.key === 'Escape' && state.selected) putBack();
});

/* deep link: #read/<book-id> opens a book straight away */
function fromHash() {
  const m = location.hash.match(/^#read\/([\w-]+)(?:\/(\d+))?/);
  if (!m) return;
  const book = BOOKS.find((b) => b.id === m[1]);
  if (book) openReader(book, 'read', null, m[2] != null ? Number(m[2]) : null);
  history.replaceState(null, '', location.pathname + location.search + '#library');
}
window.addEventListener('hashchange', fromHash);

renderFilters();
renderShelf(false);
if (window.Fox.PropStage) window.Fox.pageStage = new window.Fox.PropStage(document, { skip: '#gbox' });
fromHash();

/* warm the reader in the background once the page is idle */
const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 2500));
idle(() => loadReaderScripts().catch(() => {}));

Object.assign(window.Fox, {  });
})();
