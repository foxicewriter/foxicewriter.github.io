window.Fox = window.Fox || {};
(() => {
'use strict';
/* ============================================================
   Sound — plays real recordings only (no synthesised audio).
   Original .ogg files + CC0 paper/book foley in /sounds.
   Every sound has an .ogg and an .mp3 copy (Safari fallback).
   ============================================================ */

const BASE = 'sounds/';
const FILE_MODE = location.protocol === 'file:';

/* name -> list of file stems (one is picked at random) + mix level */
const BANK = {
  // your originals
  startReading: { files: ['StartReading'], gain: 0.42 },
  locked:       { files: ['Book_Project_Not_Avaliable'], gain: 0.85 },
  download:     { files: ['Download_Game'], gain: 0.7 },
  dropBook:     { files: ['DropBook'], gain: 0.9 },

  // paper & book foley (CC0)
  pageTurn:  { files: ['page_turn_1', 'page_turn_2', 'page_turn_3', 'page_turn_4', 'page_turn_5', 'page_turn_6'], gain: 0.9 },
  pageSoft:  { files: ['page_soft_1', 'page_soft_2'], gain: 0.75 },
  riffle:    { files: ['page_riffle'], gain: 0.85 },
  bookOpen:  { files: ['book_open'], gain: 0.8 },
  bookClose: { files: ['book_close'], gain: 0.75 },
  bookPlace: { files: ['book_place_1', 'book_place_2', 'book_place_3'], gain: 0.7 },
  paperTap:  { files: ['paper_tap_1', 'paper_tap_2', 'paper_tap_3'], gain: 0.55 },

  // your UI picks
  hover:       { files: ['Hover'], gain: 0.35 },
  close:       { files: ['Close'], gain: 0.6 },
  openBook:    { files: ['OpenBook'], gain: 0.6 },
  closeBookUI: { files: ['BookClose'], gain: 0.55 },
  popupOpen:   { files: ['ui_popupopen'], gain: 0.5 },
  popupClose:  { files: ['ui_popupclose'], gain: 0.5 },
  select:      { files: ['ui_select'], gain: 0.5 },
  swipe:       { files: ['ui_swipe'], gain: 0.45 },

  // game boxes, discs and the old TV
  caseOpen:  { files: ['case_open'], gain: 0.9 },
  caseClose: { files: ['case_close'], gain: 0.9 },
  discPick:  { files: ['disc_pick'], gain: 0.9 },
  discSpin:  { files: ['disc_spin'], gain: 0.7 },
  discWhirr: { files: ['disc_whirr'], gain: 0.55 },
  tvZap:     { files: ['tv_zap'], gain: 0.7 },
  tvStatic:  { files: ['tv_static'], gain: 0.6 },
  tvOff:     { files: ['tv_off'], gain: 0.8 },

  // the MP3 player's click wheel and buttons
  ipodTick:   { files: ['ipod_tick'], gain: 0.32 },
  ipodClick:  { files: ['ipod_click'], gain: 0.55 },
  ipodSelect: { files: ['ipod_select'], gain: 0.55 }
};

class SoundBoard {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.buffers = new Map();      // stem -> AudioBuffer | Promise
    this.lastIndex = new Map();
    this.lastPlay = new Map();
    this.muted = false;
    try { this.muted = localStorage.getItem('foxice-muted') === '1'; } catch (e) { /* storage blocked */ }
    this._listeners = new Set();
    const unlock = () => this.unlock();
    ['pointerdown', 'keydown', 'touchstart'].forEach((ev) =>
      window.addEventListener(ev, unlock, { once: false, passive: true, capture: true }));
  }

  unlock() {
    if (FILE_MODE) return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 1;
      // a gentle low-pass keeps everything soft and cosy on bright speakers
      this.tone = this.ctx.createBiquadFilter();
      this.tone.type = 'lowpass';
      this.tone.frequency.value = 12000;
      this.master.connect(this.tone).connect(this.ctx.destination);
      this.preload(['paperTap', 'pageTurn', 'pageSoft', 'bookPlace', 'dropBook', 'bookOpen']);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  async _load(stem) {
    if (this.buffers.has(stem)) return this.buffers.get(stem);
    const p = (async () => {
      for (const ext of ['ogg', 'mp3']) {
        try {
          const res = await fetch(`${BASE}${stem}.${ext}`);
          if (!res.ok) continue;
          const data = await res.arrayBuffer();
          const buf = await new Promise((ok, fail) => this.ctx.decodeAudioData(data, ok, fail));
          this.buffers.set(stem, buf);
          return buf;
        } catch (e) { /* try the next format */ }
      }
      this.buffers.delete(stem);
      return null;
    })();
    this.buffers.set(stem, p);
    return p;
  }

  preload(names) {
    if (!this.ctx) return;
    names.forEach((n) => (BANK[n]?.files || []).forEach((s) => this._load(s)));
  }

  /* opts: { gain, rate, pan, minGap(ms), detune } */
  /* opened straight from the disk (file://): the browser won't let us fetch
     the files, so plain <audio> elements play them instead */
  playElement(def, stem, opts) {
    this.ext = this.ext || (new Audio().canPlayType('audio/ogg; codecs="vorbis"') ? 'ogg' : 'mp3');
    const a = new Audio(`${BASE}${stem}.${this.ext}`);
    a.volume = Math.max(0, Math.min(1, def.gain * (opts.gain ?? 1)));
    a.preservesPitch = false;
    a.playbackRate = opts.rate ?? (0.96 + Math.random() * 0.08);
    a.loop = !!opts.loop;
    a.play().catch(() => {});
    const handle = { stop: (fade = 0.15) => { const v0 = a.volume, t0 = performance.now(); const st = () => { const k = (performance.now() - t0) / (fade * 1000); a.volume = Math.max(0, v0 * (1 - k)); if (k < 1) requestAnimationFrame(st); else a.pause(); }; st(); } };
    if (opts.fadeOut) {
      setTimeout(() => {
        const v0 = a.volume, t0 = performance.now(), d = opts.fadeOut.dur * 1000;
        const step = () => { const k = (performance.now() - t0) / d; a.volume = Math.max(0, v0 * (1 - k)); if (k < 1) requestAnimationFrame(step); else a.pause(); };
        step();
      }, opts.fadeOut.after * 1000);
    }
    return handle;
  }

  async play(name, opts = {}) {
    const def = BANK[name];
    if (!def || this.muted) return;
    if (FILE_MODE) {
      const now = performance.now();
      if (now - (this.lastPlay.get(name) || 0) < (opts.minGap ?? 45)) return;
      this.lastPlay.set(name, now);
      let i = Math.floor(Math.random() * def.files.length);
      if (def.files.length > 1 && i === this.lastIndex.get(name)) i = (i + 1) % def.files.length;
      this.lastIndex.set(name, i);
      return this.playElement(def, def.files[i], opts);
    }
    if (!this.ctx) return;
    const now = performance.now();
    const gap = opts.minGap ?? 45;
    if (now - (this.lastPlay.get(name) || 0) < gap) return;
    this.lastPlay.set(name, now);

    // never repeat the same take twice in a row
    let i = Math.floor(Math.random() * def.files.length);
    if (def.files.length > 1 && i === this.lastIndex.get(name)) i = (i + 1) % def.files.length;
    this.lastIndex.set(name, i);

    const buf = await this._load(def.files[i]);
    if (!buf || this.muted) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const rate = opts.rate ?? (0.96 + Math.random() * 0.08);
    src.playbackRate.value = rate;
    src.loop = !!opts.loop;

    const g = this.ctx.createGain();
    g.gain.value = def.gain * (opts.gain ?? 1);
    let node = src.connect(g);
    if (this.ctx.createStereoPanner && opts.pan) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, opts.pan));
      node = node.connect(p);
    }
    node.connect(this.master);
    src.start();
    if (opts.fadeOut) {
      const t = this.ctx.currentTime + opts.fadeOut.after;
      g.gain.setValueAtTime(g.gain.value, t);
      g.gain.linearRampToValueAtTime(0, t + opts.fadeOut.dur);
      src.stop(t + opts.fadeOut.dur + 0.05);
    }
    const ctx = this.ctx;
    return { stop: (fade = 0.15) => { try { g.gain.setTargetAtTime(0, ctx.currentTime, fade / 3); src.stop(ctx.currentTime + fade + 0.05); } catch (e) { /* already stopped */ } } };
  }

  setMuted(m) {
    this.muted = m;
    try { localStorage.setItem('foxice-muted', m ? '1' : '0'); } catch (e) { /* ignore */ }
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.05);
    this._listeners.forEach((fn) => fn(m));
  }
  toggle() { this.setMuted(!this.muted); if (!this.muted) this.play('paperTap', { gain: 0.8 }); }
  onChange(fn) { this._listeners.add(fn); fn(this.muted); }
}

const sound = new SoundBoard();

Object.assign(window.Fox, { sound });
})();
