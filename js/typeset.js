window.Fox = window.Fox || {};
(() => {
'use strict';
const { paperNoise, rng } = window.Fox;
/* ============================================================
   Typesetter — lays a book out into fixed-size printed pages
   and paints each page onto a canvas (used as a 3D texture).
   ============================================================ */

const TW = 1100;              // page texture width  (px)
const TH = 1562;              // page texture height (px)  — ratio 1 : 1.42

const F = {
  body: '"Literata Variable", Georgia, "Times New Roman", serif',
  disp: '"Fraunces Variable", Georgia, serif',
  type: '"Special Elite", "Courier New", monospace'
};
const INK = '#2d2118', MUTED = '#8a7461', ACCENT = '#7b2f20';
const TOP = 150, BOTTOM = TH - 175, INNER = 146, OUTER = 100;
const CW = TW - INNER - OUTER;      // content width

async function loadReaderFonts() {
  if (!document.fonts) return;
  const want = [
    `400 34px ${F.body}`, `italic 400 34px ${F.body}`, `600 34px ${F.body}`,
    `300 90px ${F.disp}`, `italic 300 90px ${F.disp}`, `600 40px ${F.disp}`, `italic 500 40px ${F.disp}`,
    `20px ${F.type}`
  ];
  try { await Promise.all(want.map((f) => document.fonts.load(f))); } catch (e) { /* fall back to system serif */ }
}

const ROMAN = /^([IVXLC]+(?:\.[IVX]+)?)(?:\.\s+(.*))?$/;

class Typesetter {
  constructor(book, size = 34, figures = {}) {
    this.book = book;
    this.size = size;
    this.figures = figures;
    this.meas = document.createElement('canvas').getContext('2d');
    this.layout();
  }

  /* ---------- measuring ---------- */
  font(f) { this.meas.font = f; return f; }
  w(text) { return this.meas.measureText(text).width; }
  wrap(text, maxW, font) {
    this.font(font);
    const words = text.split(/\s+/).filter(Boolean);
    const lines = [];
    let line = '';
    for (const word of words) {
      const t = line ? `${line} ${word}` : word;
      if (this.w(t) > maxW && line) { lines.push(line); line = word; } else line = t;
    }
    if (line) lines.push(line);
    return lines;
  }

  /* ---------- page flow ---------- */
  newPage(kind = 'text') {
    this.cur = { kind, items: [], links: [], chapter: this.chapterTitle || '' };
    this.pages.push(this.cur);
    this.y = TOP;
  }
  ensure(h) { if (this.y + h > BOTTOM) this.newPage(); }
  atTop() { return this.y <= TOP + 1; }
  push(item) { this.cur.items.push(item); }

  layout() {
    const s = this.size, b = this.book;
    this.pages = [];
    this.chapters = [];
    this.lh = Math.round(s * 1.58);

    /* title page */
    this.newPage('title');

    /* contents — measured first so we know how many pages it needs */
    // chapters without a title are listed by their opening words
    const heads = [];
    b.content.forEach((x, i) => {
      if (x.t !== 'h') return;
      const hd = this.splitHead(x.text);
      if (!hd.title) {
        const first = b.content.slice(i + 1).find((y) => y.t === 'p' || y.t === 'key');
        if (first) hd.toc = first.text.split(/\s+/).slice(0, 6).join(' ').replace(/[,.:;—]+$/, '') + '…';
      }
      heads.push(hd);
    });
    const tocFont = `400 ${Math.round(s * 0.8)}px ${F.body}`;
    const tocLH = Math.round(s * 1.24);
    let tocPages = 1, ty = TOP + 130;
    const tocRows = heads.map((hd) => {
      const label = hd.num ? hd.num : '';
      const text = hd.title || hd.toc || (hd.num ? `Part ${hd.num}` : '');
      const lines = this.wrap(text, CW - 150, tocFont);
      const h = lines.length * tocLH + s * 0.38;
      if (ty + h > BOTTOM) { tocPages++; ty = TOP + 40; }
      ty += h;
      return { label, lines, h };
    });
    for (let i = 0; i < tocPages; i++) this.newPage('toc');

    /* body */
    this.chapterTitle = '';
    this.newPage();
    let noIndent = true;
    for (const blk of b.content) {
      switch (blk.t) {
        case 'h': this.heading(blk.text); noIndent = true; break;
        case 'sub': this.sub(blk.text); noIndent = true; break;
        case 'key': this.keyLine(blk.text); noIndent = true; break;
        case 'ol': case 'ul': this.list(blk); noIndent = true; break;
        case 'figure': this.figure(blk); noIndent = true; break;
        case 'note': this.note(blk.text); break;
        default: this.para(blk.text, noIndent); noIndent = false;
      }
    }

    /* colophon */
    if (this.y > BOTTOM - 420) this.newPage();
    this.y += s * 2.2;
    this.push({ k: 'orn', y: this.y });
    this.y += s * 2.4;
    this.push({ k: 'text', font: `italic 400 ${Math.round(s * 0.9)}px ${F.disp}`, color: MUTED, text: 'Thank you for reading.', x: CW / 2, y: this.y, align: 'center' });
    this.push({ k: 'fox', y: this.y + s * 1.2 });

    if (this.pages.length % 2) this.newPage('blank');

    /* now that every chapter has a page number, fill the contents */
    let tp = 1, y = TOP;
    let page = this.pages[tp];
    page.items.push({ k: 'text', font: `italic 300 ${Math.round(s * 2.1)}px ${F.disp}`, color: INK, text: 'Contents', x: CW / 2, y: y + s * 2.2, align: 'center' });
    page.items.push({ k: 'orn', y: y + s * 3.4 });
    y += 130;
    tocRows.forEach((row, i) => {
      if (y + row.h > BOTTOM) { tp++; page = this.pages[tp]; y = TOP + 40; }
      const ch = this.chapters[i];
      const top = y;
      if (row.label) page.items.push({ k: 'text', font: `italic 400 ${Math.round(s * 0.86)}px ${F.disp}`, color: ACCENT, text: row.label, x: 0, y: y + s * 0.86, align: 'left' });
      row.lines.forEach((ln, j) => {
        const last = j === row.lines.length - 1;
        page.items.push({ k: 'text', font: tocFont, color: INK, text: ln, x: 78, y: y + s * 0.86, align: 'left', leader: last ? CW : 0 });
        y += tocLH;
      });
      page.items.push({ k: 'text', font: `500 ${Math.round(s * 0.82)}px ${F.disp}`, color: INK, text: String(ch.page + 1), x: CW, y: y - tocLH + s * 0.86, align: 'right' });
      page.links.push({ x: 0, y: top - 6, w: CW, h: y - top + 8, page: ch.page });
      y += s * 0.38;
    });
  }

  splitHead(text) {
    const m = text.match(ROMAN);
    if (m) return { num: m[1], title: m[2] || '' };
    return { num: '', title: text };
  }

  heading(text) {
    const s = this.size;
    if (!this.atTop()) this.newPage();
    const hd = this.splitHead(text);
    this.chapterTitle = hd.title || (hd.num ? `Part ${hd.num}` : text);
    this.cur.chapter = this.chapterTitle;
    this.cur.chapterStart = true;
    this.chapters.push({ label: hd.num, title: hd.title || `Part ${hd.num}`, page: this.pages.length - 1 });
    this.y += s * 1.6;
    if (hd.num) {
      this.push({ k: 'text', font: `italic 300 ${Math.round(s * 2.9)}px ${F.disp}`, color: ACCENT, text: hd.num, x: CW / 2, y: this.y + s * 2.2, align: 'center' });
      this.y += s * 3.1;
    }
    if (hd.title) {
      const f = `600 ${Math.round(s * 1.22)}px ${F.disp}`;
      const lines = this.wrap(hd.title, CW - 60, f);
      lines.forEach((ln) => {
        this.push({ k: 'text', font: f, color: INK, text: ln, x: CW / 2, y: this.y + s * 1.2, align: 'center' });
        this.y += s * 1.5;
      });
    }
    this.push({ k: 'orn', y: this.y + s * 0.9 });
    this.y += s * 2.6;
  }

  sub(text) {
    const s = this.size;
    const f = `600 ${Math.round(s * 0.98)}px ${F.disp}`;
    const lines = this.wrap(text, CW, f);
    this.ensure(lines.length * s * 1.3 + this.lh * 2 + s);
    if (!this.atTop()) this.y += s * 0.9;
    lines.forEach((ln) => {
      this.push({ k: 'text', font: f, color: INK, text: ln, x: 0, y: this.y + s, align: 'left' });
      this.y += s * 1.3;
    });
    this.y += s * 0.4;
  }

  keyLine(text) {
    const s = this.size;
    const f = `italic 500 ${Math.round(s * 1.1)}px ${F.disp}`;
    const lh = s * 1.52;
    const lines = this.wrap(text, CW - 70, f);
    this.ensure(lines.length * lh + s * 1.2);
    if (!this.atTop()) this.y += s * 0.7;
    lines.forEach((ln) => {
      this.ensure(lh);
      this.push({ k: 'text', font: f, color: ACCENT, text: ln, x: CW / 2, y: this.y + s * 1.08, align: 'center' });
      this.y += lh;
    });
    this.y += s * 0.75;
  }

  list(blk) {
    const s = this.size;
    const f = `400 ${Math.round(s * 0.95)}px ${F.body}`;
    const lh = Math.round(this.lh * 0.96);
    const ind = 58;
    if (!this.atTop()) this.y += s * 0.25;
    blk.items.forEach((item, i) => {
      const lines = this.justifyLines(item, CW - ind, f, 0);
      this.ensure(Math.min(lines.length, 2) * lh);
      const marker = blk.t === 'ol' ? `${i + 1}.` : '•';
      this.push({ k: 'text', font: blk.t === 'ol' ? `500 ${Math.round(s * 0.92)}px ${F.disp}` : f, color: ACCENT, text: marker, x: ind - 18, y: this.y + s * 0.95, align: 'right' });
      lines.forEach((ln) => {
        this.ensure(lh);
        this.push({ ...ln, x: ind, y: this.y + s * 0.95 });
        this.y += lh;
      });
      this.y += s * 0.28;
    });
    this.y += s * 0.3;
  }

  note(text) {
    const s = this.size;
    const f = `italic 400 ${Math.round(s * 0.78)}px ${F.body}`;
    const lh = s * 1.28;
    const lines = this.wrap(text, CW, f);
    this.ensure(lh * Math.min(lines.length, 3));
    this.y += s * 0.8;
    lines.forEach((ln) => {
      this.ensure(lh);
      this.push({ k: 'text', font: f, color: MUTED, text: ln, x: 0, y: this.y + s * 0.8, align: 'left' });
      this.y += lh;
    });
  }

  figure(blk) {
    const s = this.size;
    const img = this.figures[blk.src];
    const maxW = CW - 20, maxH = 600;
    let w = maxW, h = img ? w * (img.height / img.width) : w * 0.7;
    if (h > maxH) { h = maxH; w = h * (img.width / img.height); }
    const capFont = `italic 400 ${Math.round(s * 0.76)}px ${F.body}`;
    const capLines = blk.caption ? this.wrap(blk.caption, CW - 130, capFont) : [];
    const capLH = Math.round(s * 1.22);
    this.ensure(h + capLines.length * capLH + s * 2.2);
    if (!this.atTop()) this.y += s * 0.6;
    this.push({ k: 'figure', src: blk.src, x: (CW - w) / 2, y: this.y, w, h });
    this.y += h + s * 0.45;
    capLines.forEach((ln) => {
      this.ensure(capLH);
      this.push({ k: 'text', font: capFont, color: MUTED, text: ln, x: CW / 2, y: this.y + s * 0.7, align: 'center' });
      this.y += capLH;
    });
    this.y += s * 0.9;
  }

  /* break a paragraph into justified lines */
  justifyLines(text, maxW, font, indent) {
    this.font(font);
    const space = this.w(' ');
    const words = text.split(/\s+/).filter(Boolean).map((t) => ({ t, w: this.w(t) }));
    const lines = [];
    let cur = [], width = 0, avail = maxW - indent;
    for (const wd of words) {
      const add = cur.length ? space + wd.w : wd.w;
      if (width + add > avail && cur.length) {
        lines.push({ words: cur, width, avail, first: lines.length === 0 });
        cur = [wd]; width = wd.w; avail = maxW;
      } else { cur.push(wd); width += add; }
    }
    if (cur.length) lines.push({ words: cur, width, avail, first: lines.length === 0, last: true });
    return lines.map((ln) => ({
      k: 'just', font, color: INK, words: ln.words, avail: ln.avail, space,
      justify: !ln.last && ln.words.length > 1, indent: ln.first ? indent : 0
    }));
  }

  para(text, noIndent) {
    const s = this.size;
    const f = `400 ${s}px ${F.body}`;
    const lines = this.justifyLines(text, CW, f, noIndent ? 0 : Math.round(s * 1.3));
    // avoid a lonely first line at the bottom of a page
    if (lines.length > 1) this.ensure(this.lh * 2); else this.ensure(this.lh);
    lines.forEach((ln, i) => {
      // avoid a lonely last line at the top of the next page
      if (i === lines.length - 2 && this.y + this.lh * 2 > BOTTOM && this.y + this.lh <= BOTTOM) { /* allow */ }
      this.ensure(this.lh);
      this.push({ ...ln, x: ln.indent, y: this.y + s * 0.98 });
      this.y += this.lh;
    });
    this.y += Math.round(s * 0.22);
  }

  /* ---------- painting ---------- */
  static paper(side) {
    Typesetter._paper = Typesetter._paper || {};
    if (Typesetter._paper[side]) return Typesetter._paper[side];
    const c = document.createElement('canvas');
    c.width = TW; c.height = TH;
    const x = c.getContext('2d');
    x.fillStyle = '#f5ead6';
    x.fillRect(0, 0, TW, TH);
    // warm, slightly uneven tone
    const r = rng(side === 'recto' ? 4 : 8);
    for (let i = 0; i < 14; i++) {
      const cx = r() * TW, cy = r() * TH;
      const g = x.createRadialGradient(cx, cy, 0, cx, cy, 300 + r() * 500);
      g.addColorStop(0, `rgba(${r() > 0.5 ? '255,250,238' : '226,205,170'},${0.04 + r() * 0.05})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g;
      x.fillRect(0, 0, TW, TH);
    }
    paperNoise(x, TW, TH, side === 'recto' ? 2 : 6, 1);
    // gutter shadow on the spine side, foxing on the outer edge
    const spineLeft = side === 'recto';
    const g1 = x.createLinearGradient(spineLeft ? 0 : TW, 0, spineLeft ? 120 : TW - 120, 0);
    g1.addColorStop(0, 'rgba(92,60,30,.30)');
    g1.addColorStop(0.35, 'rgba(92,60,30,.10)');
    g1.addColorStop(1, 'rgba(92,60,30,0)');
    x.fillStyle = g1; x.fillRect(0, 0, TW, TH);
    const g2 = x.createLinearGradient(spineLeft ? TW : 0, 0, spineLeft ? TW - 40 : 40, 0);
    g2.addColorStop(0, 'rgba(150,110,60,.16)');
    g2.addColorStop(1, 'rgba(150,110,60,0)');
    x.fillStyle = g2; x.fillRect(0, 0, TW, TH);
    const g3 = x.createLinearGradient(0, 0, 0, 30);
    g3.addColorStop(0, 'rgba(150,110,60,.14)'); g3.addColorStop(1, 'rgba(150,110,60,0)');
    x.fillStyle = g3; x.fillRect(0, 0, TW, 30);
    const g4 = x.createLinearGradient(0, TH, 0, TH - 30);
    g4.addColorStop(0, 'rgba(150,110,60,.14)'); g4.addColorStop(1, 'rgba(150,110,60,0)');
    x.fillStyle = g4; x.fillRect(0, TH - 30, TW, 30);
    Typesetter._paper[side] = c;
    return c;
  }

  sideOf(i) { return i % 2 === 0 ? 'recto' : 'verso'; }
  x0(i) { return this.sideOf(i) === 'recto' ? INNER : OUTER; }

  /* link rectangles in absolute canvas pixels */
  linksOf(i) {
    const p = this.pages[i];
    if (!p) return [];
    const x0 = this.x0(i);
    return p.links.map((l) => ({ ...l, x: l.x + x0 }));
  }

  render(i, foxImg) {
    const c = document.createElement('canvas');
    c.width = TW; c.height = TH;
    const x = c.getContext('2d');
    const side = this.sideOf(i);
    x.drawImage(Typesetter.paper(side), 0, 0);
    const p = this.pages[i];
    if (!p) return c;
    const x0 = this.x0(i);
    const s = this.size;
    x.textBaseline = 'alphabetic';

    if (p.kind === 'title') return this.renderTitle(x, foxImg), c;

    for (const it of p.items) {
      if (it.k === 'text') {
        x.font = it.font; x.fillStyle = it.color; x.textAlign = it.align;
        x.fillText(it.text, x0 + it.x, it.y);
        if (it.leader) {
          // dotted leader to the page number
          const tw = x.measureText(it.text).width;
          x.fillStyle = 'rgba(120,95,70,.55)';
          for (let dx = x0 + it.x + tw + 16; dx < x0 + it.leader - 62; dx += 14) x.fillRect(dx, it.y - 6, 3, 3);
        }
      } else if (it.k === 'just') {
        x.font = it.font; x.fillStyle = it.color; x.textAlign = 'left';
        const total = it.words.reduce((a, w) => a + w.w, 0);
        let gap = it.space;
        if (it.justify) {
          gap = (it.avail - total) / (it.words.length - 1);
          if (gap > it.space * 2.6) gap = it.space * 1.15;     // very loose line: don't stretch
        }
        let px = x0 + it.x;
        for (const w of it.words) { x.fillText(w.t, px, it.y); px += w.w + gap; }
      } else if (it.k === 'figure') {
        const img = this.figures[it.src];
        if (img) {
          x.save();
          x.shadowColor = 'rgba(45,33,24,.18)';
          x.shadowBlur = 12;
          x.shadowOffsetY = 5;
          x.drawImage(img, x0 + it.x, it.y, it.w, it.h);
          x.restore();
        } else {
          x.strokeStyle = 'rgba(138,116,97,.45)';
          x.setLineDash([6, 6]);
          x.strokeRect(x0 + it.x, it.y, it.w, it.h);
          x.setLineDash([]);
          x.fillStyle = MUTED;
          x.font = `italic 24px ${F.body}`;
          x.textAlign = 'center';
          x.fillText('Figure unavailable', x0 + it.x + it.w / 2, it.y + it.h / 2);
        }
      } else if (it.k === 'orn') {
        this.ornament(x, x0 + CW / 2, it.y);
      } else if (it.k === 'fox' && foxImg) {
        const fw = 220, fh = fw * (foxImg.height / foxImg.width);
        x.globalAlpha = 0.9;
        x.drawImage(foxImg, x0 + CW / 2 - fw / 2, it.y, fw, fh);
        x.globalAlpha = 1;
      }
    }

    // running head + folio
    if (p.kind === 'text' && !p.chapterStart) {
      x.font = `${Math.round(s * 0.56)}px ${F.type}`;
      x.fillStyle = MUTED;
      x.textAlign = 'center';
      const head = side === 'verso' ? this.book.title : p.chapter;
      x.fillText(spaced(head.length > 46 ? head.slice(0, 44) + '…' : head), x0 + CW / 2, 92);
      x.fillStyle = 'rgba(138,116,97,.35)';
      x.fillRect(x0 + CW / 2 - 40, 108, 80, 1.5);
    }
    if (p.kind === 'text' || p.kind === 'toc') {
      x.font = `italic 400 ${Math.round(s * 0.72)}px ${F.disp}`;
      x.fillStyle = MUTED;
      x.textAlign = 'center';
      x.fillText(String(i + 1), x0 + CW / 2, TH - 96);
    }
    return c;
  }

  ornament(x, cx, y) {
    x.save();
    x.strokeStyle = 'rgba(123,47,32,.55)';
    x.fillStyle = 'rgba(123,47,32,.75)';
    x.lineWidth = 2;
    x.beginPath(); x.moveTo(cx - 90, y); x.lineTo(cx - 16, y); x.moveTo(cx + 16, y); x.lineTo(cx + 90, y); x.stroke();
    x.beginPath(); x.moveTo(cx, y - 8); x.lineTo(cx + 8, y); x.lineTo(cx, y + 8); x.lineTo(cx - 8, y); x.closePath(); x.fill();
    x.beginPath(); x.arc(cx - 96, y, 3, 0, Math.PI * 2); x.arc(cx + 96, y, 3, 0, Math.PI * 2); x.fill();
    x.restore();
  }

  renderTitle(x, foxImg) {
    const b = this.book, x0 = INNER, cx = x0 + CW / 2;
    x.textAlign = 'center';
    x.fillStyle = MUTED;
    x.font = `22px ${F.type}`;
    x.fillText('F  O  X  I  C  E', cx, 250);
    x.fillStyle = INK;
    const f = `italic 400 82px ${F.disp}`;
    const lines = this.wrap(b.title, CW - 40, f);
    x.font = f;
    let y = 470 - (lines.length - 1) * 40;
    lines.forEach((l) => { x.fillText(l, cx, y); y += 96; });
    this.ornament(x, cx, y + 6);
    y += 80;
    if (b.subtitle) {
      x.fillStyle = MUTED;
      const sf = `italic 400 30px ${F.body}`;
      this.wrap(b.subtitle, CW - 120, sf).forEach((l) => { x.font = sf; x.fillText(l, cx, y); y += 44; });
    }
    if (b.originalTitle) {
      x.fillStyle = MUTED;
      x.font = `italic 400 26px ${F.body}`;
      x.fillText(b.originalTitle, cx, y + 2);
      y += 38;
    }
    if (foxImg) {
      const fw = 300, fh = fw * (foxImg.height / foxImg.width);
      x.drawImage(foxImg, cx - fw / 2, TH - 560, fw, fh);
    }
    x.fillStyle = MUTED;
    x.font = `italic 400 28px ${F.body}`;
    x.fillText('English translation', cx, TH - 250);
    x.font = `20px ${F.type}`;
    x.fillText(String(b.year || ''), cx, TH - 205);
    if (b.status) {
      x.fillStyle = ACCENT;
      x.font = `18px ${F.type}`;
      x.fillText(String(b.status).toUpperCase(), cx, TH - 160);
    }
  }
}

function spaced(t) { return t.toUpperCase().split('').join(' ').replace(/ {3}/g, '   '); }

/* Endpapers (inside of the covers) */
function endpaperCanvas(book, w = 768, h = 1092) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  x.fillStyle = '#e9d6b4';
  x.fillRect(0, 0, w, h);
  paperNoise(x, w, h, 13, 1.2);
  // small repeating leaf pattern in the book's colour
  x.fillStyle = book.cover.base;
  x.globalAlpha = 0.16;
  for (let yy = 30; yy < h; yy += 70) {
    for (let xx = (yy / 70) % 2 ? 20 : 55; xx < w; xx += 70) {
      x.save(); x.translate(xx, yy); x.rotate(-0.6);
      x.beginPath(); x.ellipse(0, 0, 14, 6, 0, 0, Math.PI * 2); x.fill();
      x.restore();
    }
  }
  x.globalAlpha = 1;
  // cloth turn-in around the edge
  x.strokeStyle = book.cover.base;
  x.lineWidth = 30;
  x.strokeRect(0, 0, w, h);
  return c;
}

/* A "motion blur" page used while riffling quickly */
function ghostCanvas(side) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 727;
  const x = c.getContext('2d');
  x.drawImage(Typesetter.paper(side), 0, 0, 512, 727);
  const r = rng(side === 'recto' ? 3 : 4);
  x.fillStyle = 'rgba(45,33,24,.22)';
  for (let y = 90; y < 640; y += 15) {
    const l = 60, w = 380 - (r() > 0.85 ? r() * 200 : r() * 20);
    x.fillRect(l, y, w, 4);
  }
  return c;
}

Object.assign(window.Fox, { TW, TH, loadReaderFonts, Typesetter, endpaperCanvas, ghostCanvas });
})();
