window.Fox = window.Fox || {};
(() => {
'use strict';
const { sound, drawCoverCanvas, drawBackCanvas, drawSpineCanvas, paperNoise, rng, Typesetter, TW, TH, loadReaderFonts, endpaperCanvas, ghostCanvas, FOX_URL, PFP_URL } = window.Fox;
const THREE = window.THREE;
/* ============================================================
   The reading desk — a papercraft 3D book you can inspect,
   open and read. Pages are inextensible paper strips driven
   by springs, so they lift, bow, flutter and settle.
   ============================================================ */

/* ---------- book dimensions (world units) ---------- */
const W = 1.0;            // page width
const H = 1.42;           // page height
const CT = 0.034;         // cover board thickness
const OV = 0.032;         // cover overhang
const GUT = 0.22;          // width of the curve into the gutter
const SU = 44, SV = 8;    // leaf mesh resolution
const PI = Math.PI;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (t) => t * t * (3 - 2 * t);
const dsmooth = (t) => 6 * t * (1 - t);
const lerp = (a, b, t) => a + (b - a) * t;

function loadImage(src) {
  return new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
}

/* ============================================================
   Leaf — one sheet of paper (front = recto, back = verso)
   ============================================================ */
class Leaf {
  constructor(parent) {
    const n = (SU + 1) * (SV + 1);
    const geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(n * 3);
    const uv = new Float32Array(n * 2);
    const idx = [];
    for (let j = 0; j <= SV; j++) {
      for (let i = 0; i <= SU; i++) {
        const k = j * (SU + 1) + i;
        uv[k * 2] = i / SU;
        uv[k * 2 + 1] = 1 - j / SV;
        if (i < SU && j < SV) {
          const a = k, b = k + 1, c = k + SU + 1, d = k + SU + 2;
          idx.push(a, c, b, b, c, d);
        }
      }
    }
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(idx);
    this.geo = geo;
    this.frontMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94, metalness: 0, side: THREE.FrontSide });
    this.backMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94, metalness: 0, side: THREE.BackSide });
    this.front = new THREE.Mesh(geo, this.frontMat);
    this.back = new THREE.Mesh(geo, this.backMat);
    // only one side casts a shadow (both sides share the same surface)
    this.frontMat.shadowSide = THREE.DoubleSide;
    this.front.castShadow = true;
    for (const m of [this.front, this.back]) { m.receiveShadow = true; parent.add(m); }
    this.xs = new Float32Array(SU + 1);
    this.ys = new Float32Array(SU + 1);
  }
  setTextures(front, back) {
    if (this.frontMat.map !== front) { this.frontMat.map = front; this.frontMat.needsUpdate = true; }
    if (this.backMat.map !== back) { this.backMat.map = back; this.backMat.needsUpdate = true; }
  }
  set visible(v) { this.front.visible = v; this.back.visible = v; }
  showSides(f, b) { this.front.visible = f; this.back.visible = b; }

  /*
    s = { theta, bend, twist, hinge, rTop, lTop, rFloor(x), lFloor(x) }
    theta  0 → lying on the right, π → lying on the left
    bend   how far the free edge leads (+) or trails (−) the spine
    twist  extra lead for one corner (grabbed corner)
  */
  shape(s) {
    const du = W / SU;
    const k = clamp(s.theta / PI, 0, 1);
    const dr = s.rTop - s.hinge, dl = s.lTop - s.hinge;
    for (let j = 0; j <= SV; j++) {
      const vn = (j / SV) * 2 - 1;
      const bend = s.bend + s.twist * vn;
      let x = 0, y = s.hinge;
      this.xs[0] = x; this.ys[0] = y;
      for (let i = 0; i < SU; i++) {
        const um = (i + 0.5) / SU;                         // segment midpoint (0..1)
        let psi = s.theta + bend * (Math.pow(um, 1.5) - 0.4);
        psi = clamp(psi, 0, PI);
        const g = um * W / GUT;
        const sl = g < 1 ? dsmooth(g) / GUT : 0;
        // follow the gutter curve exactly: sin(φ) = dy/du
        const rest = (1 - k) * Math.asin(Math.min(1, dr * sl)) - k * Math.asin(Math.min(1, dl * sl));
        const phi = psi + rest;
        x += Math.cos(phi) * du;
        y += Math.sin(phi) * du;
        // paper can't pass through the page stacks
        const floor = x >= 0 ? s.rFloor(x) : s.lFloor(-x);
        if (y < floor) y = floor;
        this.xs[i + 1] = x; this.ys[i + 1] = y;
      }
      const z = -H / 2 + (j / SV) * H;
      for (let i = 0; i <= SU; i++) {
        const p = (j * (SU + 1) + i) * 3;
        this.pos[p] = this.xs[i]; this.pos[p + 1] = this.ys[i]; this.pos[p + 2] = z;
      }
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.computeVertexNormals();
    this.geo.computeBoundingSphere();
  }
  dispose() {
    this.geo.dispose(); this.frontMat.dispose(); this.backMat.dispose();
    this.front.removeFromParent(); this.back.removeFromParent();
  }
}

/* ============================================================
   Procedural textures
   ============================================================ */
function canvasTex(c, renderer, repeat) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}

function deskCanvas() {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const x = c.getContext('2d');
  x.fillStyle = '#6b4329';
  x.fillRect(0, 0, 1024, 1024);
  const r = rng(77);
  // printed-paper wood grain: soft horizontal bands
  for (let i = 0; i < 90; i++) {
    const y = r() * 1024, h = 2 + r() * 14;
    x.fillStyle = `rgba(${r() > 0.5 ? '140,92,58' : '74,44,26'},${0.15 + r() * 0.25})`;
    x.beginPath();
    x.moveTo(0, y);
    for (let xx = 0; xx <= 1024; xx += 64) x.lineTo(xx, y + Math.sin(xx * 0.01 + i) * 5);
    x.lineTo(1024, y + h); x.lineTo(0, y + h); x.fill();
  }
  paperNoise(x, 1024, 1024, 91, 2.2);
  return c;
}

function edgeCanvas(vertical) {
  const c = document.createElement('canvas');
  c.width = vertical ? 256 : 8; c.height = vertical ? 8 : 256;
  const x = c.getContext('2d');
  x.fillStyle = '#efe2c8';
  x.fillRect(0, 0, c.width, c.height);
  const r = rng(vertical ? 5 : 6);
  for (let i = 0; i < 256; i += 4) {
    x.fillStyle = `rgba(120,90,55,${0.18 + r() * 0.22})`;
    if (vertical) x.fillRect(i, 0, 1, 8); else x.fillRect(0, i, 8, 1);
  }
  return c;
}

function flameCanvas() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 84, 2, 32, 76, 46);
  g.addColorStop(0, 'rgba(255,250,220,1)');
  g.addColorStop(0.25, 'rgba(255,214,120,.95)');
  g.addColorStop(0.6, 'rgba(240,130,40,.55)');
  g.addColorStop(1, 'rgba(240,120,40,0)');
  x.fillStyle = g;
  x.beginPath();
  x.moveTo(32, 6);
  x.bezierCurveTo(52, 50, 56, 90, 32, 122);
  x.bezierCurveTo(8, 90, 12, 50, 32, 6);
  x.fill();
  return c;
}

function glowCanvas() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,200,120,.55)');
  g.addColorStop(1, 'rgba(255,170,90,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return c;
}

/* ============================================================
   Reader
   ============================================================ */
class Reader {
  constructor(root) {
    this.root = root;
    this.canvasHost = root.querySelector('.reader-stage');
    this.ready = false;
    this.open = false;
    this.mode = 'inspect';           // 'inspect' | 'read'
    this.fontSize = 34;
    this.texCache = new Map();
    this.focus = 'both';
    this.turns = [];                 // leaves currently in the air
    this.ghostPool = [];
    this.pointer = { down: false, id: null, x: 0, y: 0, sx: 0, sy: 0, moved: false };
    this.spin = { yaw: 0, pitch: 0, vy: 0, vp: 0, flip: 0, flipT: 0 };
    this.cover = { a: 0, v: 0, target: 0 };
    this.place = 0;                  // 0 = floating (inspect), 1 = lying on the desk
    this.zoom = 1;
    this.clock = new THREE.Clock();
    this.stepTime = 0;
  }

  /* ---------- one-time 3D setup ---------- */
  async init() {
    if (this.ready) return true;
    try {
      this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch (e) {
      return false;
    }
    const r = this.renderer;
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.NeutralToneMapping;
    r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.canvasHost.appendChild(r.domElement);
    r.domElement.classList.add('reader-canvas');

    const scene = (this.scene = new THREE.Scene());
    scene.background = new THREE.Color(0x24170f);
    scene.fog = new THREE.Fog(0x24170f, 5.5, 11);

    this.camera = new THREE.PerspectiveCamera(30, 1, 0.05, 40);
    this.camTarget = new THREE.Vector3();
    this.camPos = new THREE.Vector3(0, 3.6, 2.4);

    /* light: a warm desk lamp + a candle */
    scene.add(new THREE.HemisphereLight(0xffe7c4, 0x3a2416, 0.95));
    const lamp = new THREE.DirectionalLight(0xffdcae, 2.2);
    lamp.position.set(-1.6, 4.2, 1.3);
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(2048, 2048);
    const sc = lamp.shadow.camera;
    sc.left = -2.4; sc.right = 2.4; sc.top = 2; sc.bottom = -2; sc.near = 0.5; sc.far = 10;
    lamp.shadow.bias = -0.0004;
    lamp.shadow.normalBias = 0.015;
    lamp.shadow.radius = 4;
    scene.add(lamp);
    this.lamp = lamp;

    /* desk */
    const desk = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 10),
      new THREE.MeshStandardMaterial({ map: canvasTex(deskCanvas(), r, [3, 2]), roughness: 0.96 })
    );
    desk.rotation.x = -PI / 2;
    desk.receiveShadow = true;
    scene.add(desk);

    // pool of lamplight on the desk
    const pool = new THREE.Mesh(
      new THREE.CircleGeometry(2.6, 48),
      new THREE.MeshBasicMaterial({ map: canvasTex(glowCanvas(), r), transparent: true, depthWrite: false, opacity: 0.55, blending: THREE.AdditiveBlending })
    );
    pool.rotation.x = -PI / 2; pool.position.set(-0.2, 0.001, -0.1);
    scene.add(pool);

    await this.buildProps();

    /* the book lives in two nested groups: pose (float/desk) → spin (orbit) */
    this.pose = new THREE.Group();
    this.spinG = new THREE.Group();
    this.bookG = new THREE.Group();
    this.pose.add(this.spinG);
    this.spinG.add(this.bookG);
    scene.add(this.pose);

    this.foxImg = await loadImage(FOX_URL);
    this.ghostTex = { recto: canvasTex(ghostCanvas('recto'), r), verso: canvasTex(ghostCanvas('verso'), r) };
    this.ghostTex.verso.wrapS = THREE.RepeatWrapping; this.ghostTex.verso.repeat.x = -1; this.ghostTex.verso.offset.x = 1;
    this.edgeTexH = canvasTex(edgeCanvas(false), r, [1, 1]);
    this.edgeTexV = canvasTex(edgeCanvas(true), r, [1, 1]);

    this.bindEvents();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.ready = true;
    return true;
  }

  /* little papercraft things on the desk */
  async buildProps() {
    const s = this.scene, r = this.renderer;
    const paper = (color, rough = 0.95) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 });
    const props = new THREE.Group();
    s.add(props);
    this.props = props;

    // candle
    const candle = new THREE.Group();
    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.03, 28), paper(0xb7783e, 0.7));
    saucer.position.y = 0.015;
    saucer.castShadow = true; saucer.receiveShadow = true;
    candle.add(saucer);
    const CANDLE_H = 0.4;
    try {
      const wax = await window.Fox.loadModel('candle');
      wax.scale.setScalar(CANDLE_H);
      wax.position.y = 0.03;
      candle.add(wax);
    } catch (e) {
      const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.065, CANDLE_H, 24), paper(0xf3e6c9));
      wax.position.y = CANDLE_H / 2 + 0.03; wax.castShadow = true; candle.add(wax);
    }
    const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(flameCanvas(), r), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    flame.scale.set(0.06, 0.12, 1); flame.position.y = 0.03 + CANDLE_H + 0.045;
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(glowCanvas(), r), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8 }));
    halo.scale.set(0.6, 0.6, 1); halo.position.y = 0.03 + CANDLE_H + 0.04;
    candle.add(flame, halo);
    const candleLight = new THREE.PointLight(0xffa860, 0.9, 3.2, 1.6);
    candleLight.position.y = 0.03 + CANDLE_H + 0.08;
    candle.add(candleLight);
    candle.position.set(-1.72, 0, -0.62);
    props.add(candle);
    this.flame = flame; this.halo = halo; this.candleLight = candleLight;

    // tea cup (real model)
    const cup = new THREE.Group();
    try {
      const model = await window.Fox.loadModel('teacup');
      model.scale.setScalar(0.34);
      model.rotation.y = -2.2;
      cup.add(model);
    } catch (e) { /* no cup */ }
    cup.position.set(1.74, 0, -0.58);
    props.add(cup);

    // pencil (real model, lying on the desk)
    const pencil = new THREE.Group();
    try {
      const model = await window.Fox.loadModel('pencil');
      model.scale.setScalar(0.78);
      model.rotation.z = PI / 2;
      model.position.set(0.39, 0, 0);
      pencil.add(model);
    } catch (e) { /* no pencil */ }
    pencil.position.set(1.15, 0.0, 0.66); pencil.rotation.y = 0.5;
    props.add(pencil);

    // a real sprig (periwinkle photoscan) lying on the desk
    const sprigUrl = window.Fox.SPRIG_URL;
    if (sprigUrl) {
      const sprigTex = await new THREE.TextureLoader().loadAsync(sprigUrl).catch(() => null);
      if (sprigTex) {
        sprigTex.colorSpace = THREE.SRGBColorSpace;
        sprigTex.anisotropy = 4;
        const sprigMat = new THREE.MeshStandardMaterial({ map: sprigTex, transparent: true, alphaTest: 0.35, roughness: 0.75, side: THREE.DoubleSide });
        const addSprig = (x, z, rot, size, flip) => {
          const m = new THREE.Mesh(new THREE.PlaneGeometry(size * 0.79, size), sprigMat);
          m.rotation.set(-PI / 2, 0, rot);
          if (flip) m.scale.x = -1;
          m.position.set(x, 0.006, z);
          m.castShadow = true; m.receiveShadow = true;
          props.add(m);
        };
        addSprig(-0.38, -1.12, 1.25, 0.62, false);
        addSprig(0.12, -1.05, -1.9, 0.5, true);
      }
    }

    // the sleeping fox sticker and the polaroid
    const tl = new THREE.TextureLoader();
    const foxTex = await tl.loadAsync(FOX_URL).catch(() => null);
    if (foxTex) {
      foxTex.colorSpace = THREE.SRGBColorSpace;
      const fox = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.36), new THREE.MeshStandardMaterial({ map: foxTex, transparent: true, alphaTest: 0.4, roughness: 0.9 }));
      fox.rotation.set(-PI / 2, 0, 0.12);
      fox.position.set(-1.62, 0.004, 0.62);
      fox.castShadow = true; fox.receiveShadow = true;
      props.add(fox);
    }
    const pfp = await tl.loadAsync(PFP_URL).catch(() => null);
    if (pfp) {
      pfp.colorSpace = THREE.SRGBColorSpace;
      pfp.magFilter = THREE.NearestFilter;
      const pol = new THREE.Group();
      const card = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.006, 0.52), paper(0xf7f1e4));
      const photo = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.31), new THREE.MeshStandardMaterial({ map: pfp, roughness: 0.7 }));
      photo.rotation.x = -PI / 2; photo.position.set(0, 0.0035, -0.06);
      card.castShadow = true; card.receiveShadow = true;
      pol.add(card, photo);
      pol.position.set(1.72, 0.004, 0.12); pol.rotation.y = -0.22;
      props.add(pol);
    }
  }

  /* ---------- book construction ---------- */
  async setBook(book) {
    this.book = book;
    this.clearBook();
    const r = this.renderer;
    await loadReaderFonts();

    this.figures = {};
    if (!book.locked) {
      for (const blk of book.content) {
        if (blk.t === 'figure' && blk.src && !this.figures[blk.src]) {
          const img = await loadImage((window.Fox.FIGURES || {})[blk.src] || blk.src);
          if (img) this.figures[blk.src] = img;
        }
      }
      this.ts = new Typesetter(book, this.fontSize, this.figures);
      this.P = this.ts.pages.length;
    } else {
      this.ts = null;
      this.P = 24;                 // a sealed book still has pages, just no words
    }
    this.L = this.P / 2;           // number of leaves
    this.T = clamp(0.085 / this.L, 0.0032, 0.009);   // visual leaf thickness
    this.nL = 0;                    // leaves turned to the left

    const front = canvasTex(await drawCoverCanvas(book), r);
    const back = canvasTex(await drawBackCanvas(book), r);
    const spine = canvasTex(await drawSpineCanvas(book), r);
    const end = endpaperCanvas(book);
    const endA = canvasTex(end, r), endB = canvasTex(end, r);
    endA.center.set(0.5, 0.5); endA.rotation = PI;          // inside of the front board
    back.center.set(0.5, 0.5); back.rotation = PI;
    const cloth = new THREE.MeshStandardMaterial({ color: new THREE.Color(book.cover.deep), roughness: 0.9 });
    this.mats = { front, back, spine, endA, endB, cloth };

    const bw = W + OV, bh = H + OV * 2;
    // back board (stays on the right, inside up)
    const backBoard = new THREE.Mesh(new THREE.BoxGeometry(bw, CT, bh), [
      cloth, cloth,
      new THREE.MeshStandardMaterial({ map: endB, roughness: 0.92 }),
      new THREE.MeshStandardMaterial({ map: back, roughness: 0.85 }),
      cloth, cloth
    ]);
    backBoard.position.set(bw / 2, CT / 2, 0);
    // front board hinged at the spine
    this.coverPivot = new THREE.Group();
    const frontBoard = new THREE.Mesh(new THREE.BoxGeometry(bw, CT, bh), [
      cloth, cloth,
      new THREE.MeshStandardMaterial({ map: front, roughness: 0.85 }),
      new THREE.MeshStandardMaterial({ map: endA, roughness: 0.92 }),
      cloth, cloth
    ]);
    this.coverPivot.add(frontBoard);
    this.frontBoard = frontBoard;
    // spine — a rounded strip that is visible while the book is closed
    const spineGeo = new THREE.CylinderGeometry(1, 1, bh, 24, 1, true, PI, PI);
    this.spineMesh = new THREE.Mesh(spineGeo, new THREE.MeshStandardMaterial({ map: spine, roughness: 0.88, side: THREE.DoubleSide }));
    this.spineMesh.rotation.x = PI / 2;
    for (const m of [backBoard, frontBoard, this.spineMesh]) { m.castShadow = true; m.receiveShadow = true; }
    this.bookG.add(backBoard, this.coverPivot, this.spineMesh);

    // page blocks (stacks) and the two visible top pages
    this.blockMats = [
      new THREE.MeshStandardMaterial({ map: this.edgeTexH, roughness: 0.95 }),
      new THREE.MeshStandardMaterial({ map: this.edgeTexV, roughness: 0.95 })
    ];
    this.rightBlock = new THREE.Mesh(new THREE.BufferGeometry(), this.blockMats);
    this.leftBlock = new THREE.Mesh(new THREE.BufferGeometry(), this.blockMats);
    for (const m of [this.rightBlock, this.leftBlock]) { m.castShadow = true; m.receiveShadow = true; this.bookG.add(m); }
    this.rightTop = new Leaf(this.bookG);
    this.leftTop = new Leaf(this.bookG);

    this.closedTop = this.topY(this.L);
    this.layoutCover();
    this.refreshStatic();
    this.updateUI();
    this.buildPlainText();
    this.buildToc();
  }

  clearBook() {
    if (!this.bookG) return;
    this.turns.forEach((t) => t.leaf.dispose());
    this.turns = [];
    this.ghostPool.forEach((g) => g.dispose());
    this.ghostPool = [];
    this.texCache.forEach((t) => t.dispose());
    this.texCache.clear();
    while (this.bookG.children.length) {
      const c = this.bookG.children.pop();
      c.traverse?.((o) => { o.geometry?.dispose?.(); });
    }
    if (this.mats) Object.values(this.mats).forEach((m) => m.dispose?.());
  }

  topY(n) { return CT + Math.max(0, n) * this.T + 0.0015; }
  get hinge() { return CT + 0.004; }

  /* the resting curve of a page lying on a stack of n leaves (u = distance from spine) */
  restY(u, top) {
    const g = u / GUT;
    return g >= 1 ? top : this.hinge + (top - this.hinge) * smooth(Math.max(0, g));
  }

  layoutCover() {
    const tt = this.closedTop;
    const bw = W + OV;
    this.coverPivot.position.set(0, (tt + CT) / 2, 0);
    this.frontBoard.position.set(bw / 2, tt / 2, 0);
    const rad = (tt + CT) / 2;
    this.spineMesh.scale.set(rad * 0.42, 1, rad);
    this.spineMesh.position.set(0, rad, 0);
  }

  /* stack of paper as an extruded slab following the gutter curve */
  blockGeometry(nLeaves, mirror) {
    if (nLeaves <= 0) return new THREE.BufferGeometry();
    const top = this.topY(nLeaves) - 0.0025;
    const pts = [];
    const N = 24;
    let x = 0, y = this.hinge;
    // integrate the same inextensible curve as a resting page
    pts.push(new THREE.Vector2(0, CT));
    const du = W / N;
    const dr = top - this.hinge;
    const ys = [[0, this.hinge]];
    for (let i = 0; i < N; i++) {
      const um = (i + 0.5) / N;
      const g = um * W / GUT;
      const sl = g < 1 ? dsmooth(g) / GUT : 0;
      const phi = Math.asin(Math.min(1, dr * sl));
      x += Math.cos(phi) * du; y += Math.sin(phi) * du;
      ys.push([x, y]);
    }
    ys.forEach(([px, py]) => pts.push(new THREE.Vector2(px, Math.max(CT, py - 0.002))));
    pts.push(new THREE.Vector2(x, CT));
    const shape = new THREE.Shape(pts.map((p) => new THREE.Vector2(mirror ? -p.x : p.x, p.y)));
    const geo = new THREE.ExtrudeGeometry(shape, { depth: H * 0.996, bevelEnabled: false, curveSegments: 1 });
    geo.translate(0, 0, -H * 0.498);
    // page-edge stripes: one line every few leaves
    const uv = geo.attributes.uv;
    const idx = geo.index;
    const sc = 1 / (this.T * 96);
    const [caps, sides] = geo.groups;
    const touch = (g, fn) => {
      const seen = new Set();
      for (let i = g.start; i < g.start + g.count; i++) {
        const v = idx ? idx.getX(i) : i;
        if (!seen.has(v)) { seen.add(v); fn(v); }
      }
    };
    if (caps) touch(caps, (v) => uv.setY(v, uv.getY(v) * sc));
    if (sides) touch(sides, (v) => uv.setX(v, uv.getX(v) * sc));
    return geo;
  }

  /* textures for pages (cached, least-recently-used) */
  pageTex(i) {
    const key = `${i}`;
    if (this.texCache.has(key)) {
      const t = this.texCache.get(key);
      this.texCache.delete(key); this.texCache.set(key, t);
      return t;
    }
    let t;
    if (!this.ts) {
      t = canvasTex(Typesetter.paper(i % 2 ? 'verso' : 'recto'), this.renderer);
    } else {
      t = canvasTex(this.ts.render(i, this.foxImg), this.renderer);
    }
    if (i % 2 === 1) { t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1; t.offset.x = 1; }
    this.texCache.set(key, t);
    while (this.texCache.size > 12) {
      const [k, old] = this.texCache.entries().next().value;
      old.dispose(); this.texCache.delete(k);
    }
    return t;
  }

  /* re-shape the stacks and the two lying pages after any change */
  refreshStatic() {
    const turningFwd = this.turns.filter((t) => !t.ghost && t.dir > 0).length;
    const turningBack = this.turns.filter((t) => !t.ghost && t.dir < 0).length;
    const nRight = this.L - this.nL - turningFwd;
    const nLeft = this.nL - turningBack;
    this.staticCounts = { nRight, nLeft };

    this.rightBlock.geometry.dispose();
    this.leftBlock.geometry.dispose();
    this.rightBlock.geometry = this.blockGeometry(nRight - 1, false);
    this.leftBlock.geometry = this.blockGeometry(nLeft - 1, true);

    const rTop = this.topY(nRight), lTop = this.topY(nLeft);
    const opts = this.shapeOpts(rTop, lTop);
    if (nRight > 0) {
      const leafIdx = this.L - nRight;
      this.rightTop.setTextures(this.pageTex(leafIdx * 2), this.pageTex(leafIdx * 2 + 1));
      this.rightTop.shape({ ...opts, theta: 0, bend: 0, twist: 0, rTop, lTop });
      this.rightTop.showSides(true, false);
    } else this.rightTop.visible = false;
    if (nLeft > 0) {
      const leafIdx = nLeft - 1;
      this.leftTop.setTextures(this.pageTex(leafIdx * 2), this.pageTex(leafIdx * 2 + 1));
      this.leftTop.shape({ ...opts, theta: PI, bend: 0, twist: 0, rTop, lTop });
      this.leftTop.showSides(false, true);
    } else this.leftTop.visible = false;

    // closed book: hide the inner pages' faces until the cover has moved
    const closed = this.cover.a < 0.02;
    this.leftTop.front.visible = false;
    if (closed && nRight > 0) this.rightTop.front.visible = this.cover.a > 0.001;
  }

  shapeOpts(rTop, lTop) {
    return {
      hinge: this.hinge,
      rFloor: (u) => this.restY(u, rTop) + 0.0012,
      lFloor: (u) => this.restY(u, lTop) + 0.0012
    };
  }

  /* ============================================================
     Turning pages
     ============================================================ */
  canNext() { return this.mode === 'read' && this.cover.a > PI * 0.96 && this.nL < this.L && !this.book.locked; }
  canPrev() { return this.mode === 'read' && this.cover.a > PI * 0.96 && this.nL > 0; }

  /* create a turn: dir +1 lifts the top right page, −1 lifts the top left page */
  startTurn(dir, state) {
    const peel = this.turns.find((t) => t.state === 'peel');
    if (peel && state !== 'peel') this.finishTurn(peel);
    if (this.turns.some((t) => !t.ghost)) return null;
    const leafIdx = dir > 0 ? this.nL : this.nL - 1;
    if (leafIdx < 0 || leafIdx >= this.L) return null;
    const leaf = new Leaf(this.bookG);
    leaf.setTextures(this.pageTex(leafIdx * 2), this.pageTex(leafIdx * 2 + 1));
    const t = {
      leaf, dir, leafIdx, state,
      theta: dir > 0 ? 0 : PI, omega: 0,
      bend: 0, bendV: 0, twist: 0, twistV: 0,
      target: dir > 0 ? 0 : PI, grabV: 0, grabX: W, ptrTheta: null,
      sounded: false, crossed: false, age: 0
    };
    this.turns.push(t);
    // prefetch the page that will be revealed underneath
    const under = dir > 0 ? (leafIdx + 1) * 2 : (leafIdx - 1) * 2 + 1;
    if (under >= 0 && under < this.P) this.pageTex(under);
    this.refreshStatic();
    return t;
  }

  next() {
    if (this.focus !== 'both' && this.focus === 'left') { this.setFocus('right'); sound.play('paperTap', { gain: 0.4 }); return; }
    // speed up a page that is already falling
    const live = this.turns.find((t) => !t.ghost && t.state === 'free' && t.dir > 0);
    if (live) { live.omega = Math.max(live.omega, 9); return; }
    if (!this.canNext()) { if (this.mode === 'read') this.bump(1); return; }
    const t = this.startTurn(1, 'free');
    if (!t) return;
    this.flick(t, 1);
  }

  prev() {
    if (this.focus !== 'both' && this.focus === 'right') { this.setFocus('left'); sound.play('paperTap', { gain: 0.4 }); return; }
    const live = this.turns.find((t) => !t.ghost && t.state === 'free' && t.dir < 0);
    if (live) { live.omega = Math.min(live.omega, -9); return; }
    if (!this.canPrev()) { if (this.mode === 'read') this.bump(-1); return; }
    const t = this.startTurn(-1, 'free');
    if (!t) return;
    this.flick(t, -1);
  }

  /* a flick from the edge — like a finger sliding under the corner */
  flick(t, dir) {
    t.target = dir > 0 ? PI : 0;
    t.omega = dir * (8.5 + Math.random() * 1.5);
    t.bend = dir * 0.9;
    t.twist = dir * (Math.random() - 0.5) * 0.5;
    t.sounded = true;
    sound.play('pageTurn', { gain: 0.85, rate: 0.95 + Math.random() * 0.12, pan: -dir * 0.18 });
  }

  /* nothing to turn: a tiny nudge of the cover */
  bump(dir) {
    this.spin.vp += 0.0;
    this.shakeT = 0.35;
    this.shakeDir = dir;
  }

  /* jump to a page with a riffle of flying leaves */
  jumpToPage(p, force) {
    if (!this.ts || (this.mode !== 'read' && !force)) return;
    this.endPeel(true);
    const target = clamp(Math.floor((p + 1) / 2), 0, this.L);
    if (target === this.nL || this.turns.some((t) => !t.ghost)) return;
    const dir = target > this.nL ? 1 : -1;
    const count = Math.min(Math.abs(target - this.nL), 7);
    if (Math.abs(target - this.nL) === 1 && !force) { dir > 0 ? this.next() : this.prev(); return; }
    sound.play('riffle', { gain: 0.9, pan: -dir * 0.15 });
    this.nL = target;
    this.refreshStatic();
    // ghosts only cover the leaves we skip; the final page is the last one to land
    for (let i = 0; i < count; i++) {
      const leaf = this.ghostPool.pop() || new Leaf(this.bookG);
      leaf.visible = true;
      leaf.setTextures(this.ghostTex.recto, this.ghostTex.verso);
      const t = {
        leaf, dir, ghost: true, state: 'free', delay: i * 0.065,
        theta: dir > 0 ? 0 : PI, omega: 0, target: dir > 0 ? PI : 0,
        bend: 0, bendV: 0, twist: (Math.random() - 0.5) * 0.4, twistV: 0, age: 0
      };
      leaf.visible = false;
      this.turns.push(t);
    }
    if (this.focus !== 'both') this.setFocus(dir > 0 ? 'left' : 'right');
    this.updateUI();
  }

  stepTurns(dt, last = true) {
    if (!this.turns.length) return;
    const { nRight, nLeft } = this.staticCounts;
    const rTop = this.topY(nRight) + this.T, lTop = this.topY(nLeft) + this.T;
    const opts = this.shapeOpts(rTop - this.T, lTop - this.T);
    const finished = [];
    for (const t of this.turns) {
      t.age += dt;
      if (t.ghost) {
        if (t.age < t.delay) continue;
        if (!t.launched) { t.launched = true; t.leaf.visible = true; t.omega = t.dir * 12; t.bend = t.dir * 0.8; }
      }
      const dragging = t.state === 'drag' || t.state === 'peel';
      /* main angle */
      if (dragging) {
        const k = t.state === 'peel' ? 90 : 260;
        const c = 2 * Math.sqrt(k) * 0.92;
        t.omega += (k * (t.target - t.theta) - c * t.omega) * dt;
      } else {
        // a soft spring carries the page over, air slows it, and gravity
        // pulls a raised sheet down toward whichever side it leans to
        const k = 26, c = 2 * Math.sqrt(k) * 0.62;
        const gravity = -Math.cos(t.theta) * 4;
        t.omega += (k * (t.target - t.theta) - c * t.omega + gravity) * dt;
      }
      t.theta += t.omega * dt;
      if (t.theta < 0) { t.theta = 0; if (t.omega < -2.5) this.landing(t); t.omega *= -0.12; }
      if (t.theta > PI) { t.theta = PI; if (t.omega > 2.5) this.landing(t); t.omega *= -0.12; }

      /* bowing of the sheet: leads while held, trails (and flutters) when free */
      let bt;
      if (t.state === 'peel') bt = t.peelBend || 0;
      else if (t.state === 'drag') bt = t.dir * (0.95 * Math.pow(Math.sin(t.theta), 0.7)) * t.grabLead - t.omega * 0.025;
      else bt = -t.omega * 0.085;
      const edge = Math.min(t.theta, PI - t.theta);
      if (edge < 0.25 && t.state !== 'peel') bt *= edge / 0.25 * 0.85 + 0.15;
      const kb = 170, cb = 15;
      t.bendV += (kb * (bt - t.bend) - cb * t.bendV) * dt;
      t.bend += t.bendV * dt;
      const tt = t.state === 'drag' ? t.dir * t.grabV * 0.45 * Math.sin(t.theta) : (t.state === 'peel' ? t.grabV * (t.peelBend || 0) * 0.6 : 0);
      t.twistV += (120 * (tt - t.twist) - 13 * t.twistV) * dt;
      t.twist += t.twistV * dt;

      // sound when a hand-dragged page crosses the middle
      if (t.state === 'drag' && !t.crossed && Math.abs(t.theta - PI / 2) < 0.2) {
        t.crossed = true;
        if (!t.sounded) { t.sounded = true; sound.play('pageSoft', { gain: 0.45 + Math.min(0.4, Math.abs(t.omega) * 0.05), pan: -t.dir * 0.1 }); }
      }

      if (!last) continue;
      t.leaf.shape({ ...opts, theta: t.theta, bend: t.bend, twist: t.twist, rTop, lTop });

      if (!dragging && Math.abs(t.theta - t.target) < 0.004 && Math.abs(t.omega) < 0.08 && Math.abs(t.bend) < 0.012 && Math.abs(t.bendV) < 0.15) finished.push(t);
      const rest = t.dir > 0 ? 0 : PI;
      if (t.state === 'peel' && t.cancelPeel && Math.abs(t.theta - rest) < 0.004 && Math.abs(t.bend) < 0.01 && Math.abs(t.omega) < 0.05) { t.target = rest; finished.push(t); }
    }
    finished.forEach((t) => this.finishTurn(t));
  }

  landing(t) {
    if (t.ghost) return;
    sound.play('paperTap', { gain: clamp(Math.abs(t.omega) * 0.04, 0.05, 0.22), rate: 1.2, minGap: 90 });
  }

  finishTurn(t) {
    this.turns.splice(this.turns.indexOf(t), 1);
    if (t.ghost) { t.leaf.visible = false; this.ghostPool.push(t.leaf); return; }
    t.leaf.dispose();
    if (t.dir > 0 && t.target === PI) this.nL += 1;
    if (t.dir < 0 && t.target === 0) this.nL -= 1;
    this.nL = clamp(this.nL, 0, this.L);
    this.refreshStatic();
    if (t.target !== (t.dir > 0 ? 0 : PI) && this.focus !== 'both') this.setFocus(t.dir > 0 ? 'left' : 'right');
    this.updateUI();
  }

  /* ============================================================
     Pointer interaction
     ============================================================ */
  bindEvents() {
    const el = this.renderer.domElement;
    this.ray = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();
    this.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    el.addEventListener('pointerdown', (e) => this.onDown(e));
    el.addEventListener('pointermove', (e) => this.onMove(e));
    el.addEventListener('pointerup', (e) => this.onUp(e));
    el.addEventListener('pointercancel', (e) => this.onUp(e));
    el.addEventListener('pointerleave', () => { if (!this.pointer.down) this.endPeel(); });
    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.zoom = clamp(this.zoom * (e.deltaY > 0 ? 1.08 : 0.93), 0.55, 1.6);
    }, { passive: false });
  }

  /* pointer → point on the page plane, in book space */
  hit(e) {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(this.ndc, this.camera);
    this.plane.constant = -(this.topY(this.L / 2) + this.pose.position.y);
    const p = new THREE.Vector3();
    if (!this.ray.ray.intersectPlane(this.plane, p)) return null;
    this.bookG.worldToLocal(p);
    return p;
  }

  onDown(e) {
    sound.unlock();
    const el = this.renderer.domElement;
    el.setPointerCapture(e.pointerId);
    Object.assign(this.pointer, { down: true, id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false, t: performance.now() });
    this.pointer.grab = null;
    if (this.mode === 'inspect') { this.spin.vy = 0; this.spin.vp = 0; el.style.cursor = 'grabbing'; return; }
    const p = this.hit(e);
    if (!p || Math.abs(p.z) > H / 2 + 0.05) return;
    this.pointer.grab = { x: p.x, z: p.z };
  }

  onMove(e) {
    const P = this.pointer;
    if (this.mode === 'inspect') {
      if (!P.down) return;
      const dx = e.clientX - P.x, dy = e.clientY - P.y;
      P.x = e.clientX; P.y = e.clientY;
      this.spin.yaw += dx * 0.009; this.spin.pitch = clamp(this.spin.pitch + dy * 0.007, -1.3, 1.3);
      this.spin.vy = dx * 0.009 * 60; this.spin.vp = dy * 0.007 * 60;
      return;
    }
    const p = this.hit(e);
    if (!P.down) { this.hover(p); return; }
    if (!P.moved && Math.hypot(e.clientX - P.sx, e.clientY - P.sy) > 5) {
      P.moved = true;
      this.beginDrag(P.grab, p);
    }
    if (P.moved && P.turn && p) this.dragTo(P.turn, p);
    P.x = e.clientX; P.y = e.clientY;
  }

  beginDrag(grab, p) {
    if (!grab) return;
    const dir = grab.x >= 0 ? 1 : -1;
    // catch a page that is still in the air
    let t = this.turns.find((tt) => !tt.ghost && tt.state !== 'done');
    if (t && t.state === 'peel' && t.dir !== dir) { this.finishTurn(t); t = null; }
    if (!t) {
      if (dir > 0 && !this.canNext()) return;
      if (dir < 0 && !this.canPrev()) return;
      t = this.startTurn(dir, 'drag');
      if (!t) return;
    }
    t.state = 'drag';
    t.cancelPeel = false;
    t.grabX = clamp(Math.abs(grab.x), 0.3, W);
    t.grabLead = clamp(Math.abs(grab.x) / W, 0.35, 1);
    t.grabV = clamp(grab.z / (H / 2), -1, 1);
    t.crossed = Math.abs(t.theta - PI / 2) < 0.2;
    t.sounded = false;
    this.pointer.turn = t;
    this.renderer.domElement.style.cursor = 'grabbing';
    sound.play('pageSoft', { gain: 0.3, rate: 1.06, pan: -dir * 0.1, minGap: 200 });
  }

  dragTo(t, p) {
    const x = clamp(p.x / t.grabX, -1, 1);
    t.target = Math.acos(x);
    t.grabV = lerp(t.grabV, clamp(p.z / (H / 2), -1, 1), 0.2);
  }

  onUp(e) {
    const P = this.pointer;
    if (!P.down) return;
    P.down = false;
    const el = this.renderer.domElement;
    if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
    el.style.cursor = '';
    if (this.mode === 'inspect') return;
    const t = P.turn;
    P.turn = null;
    if (t && P.moved) {
      // decide: finish or fall back, using where it is and how fast it moves
      const predicted = t.theta + t.omega * 0.2;
      const forward = t.dir > 0;
      const complete = forward ? predicted > PI / 2 : predicted < PI / 2;
      t.state = 'free';
      t.target = complete ? (forward ? PI : 0) : (forward ? 0 : PI);
      const speed = Math.abs(t.omega);
      if (complete) {
        if (!t.sounded) {
          t.sounded = true;
          if (speed > 3.5) sound.play('pageTurn', { gain: clamp(0.45 + speed * 0.05, 0.45, 0.95), rate: clamp(0.92 + speed * 0.015, 0.92, 1.12), pan: -t.dir * 0.18 });
          else sound.play('pageSoft', { gain: 0.6, pan: -t.dir * 0.12 });
        }
        if (Math.abs(t.omega) < 2.5) t.omega = t.dir * 2.5;
      } else {
        sound.play('pageSoft', { gain: 0.28, rate: 1.12, minGap: 150 });
      }
      return;
    }
    // a click (no drag)
    const p = this.hit(e);
    if (!p) return;
    if (this.clickLink(e)) return;
    if (this.focus !== 'both') {
      // single-page view: tap right half → forward, left half → back
      const r = el.getBoundingClientRect();
      if (e.clientX - r.left > r.width * 0.5) this.next(); else this.prev();
      return;
    }
    if (p.x > W * 0.45) { this.endPeel(true); this.next(); }
    else if (p.x < -W * 0.45) { this.endPeel(true); this.prev(); }
  }

  /* hovering near an outer edge curls the corner up a little */
  hover(p) {
    const el = this.renderer.domElement;
    if (!p || this.mode !== 'read' || this.cover.a < PI * 0.96) { el.style.cursor = ''; return; }
    const onLink = this.linkAt(p);
    const inside = Math.abs(p.z) < H / 2;
    const nearR = inside && p.x > W * 0.72 && p.x < W + 0.05 && this.canNext();
    const nearL = inside && p.x < -W * 0.72 && p.x > -W - 0.05 && this.canPrev();
    el.style.cursor = onLink ? 'pointer' : (nearR || nearL) ? 'grab' : '';
    let t = this.turns.find((tt) => tt.state === 'peel');
    if (nearR || nearL) {
      const dir = nearR ? 1 : -1;
      if (t && t.dir !== dir) { this.endPeel(true); t = null; }
      if (!t && !this.turns.some((tt) => !tt.ghost)) t = this.startTurn(dir, 'peel');
      if (t && t.state === 'peel') {
        const reach = clamp((Math.abs(p.x) - W * 0.72) / (W * 0.28), 0, 1);
        t.cancelPeel = false;
        t.peelBend = dir * (0.25 + reach * 0.35);
        t.target = dir > 0 ? 0.02 + reach * 0.05 : PI - 0.02 - reach * 0.05;
        t.grabV = clamp(p.z / (H / 2), -1, 1);
      }
    } else this.endPeel();
  }

  endPeel(now) {
    const t = this.turns.find((tt) => tt.state === 'peel');
    if (!t) return;
    if (now) { this.finishTurn(t); return; }
    t.cancelPeel = true;
    t.peelBend = 0;
    t.target = t.dir > 0 ? 0 : PI;
  }

  /* clickable contents entries on the open pages */
  linkAt(p) {
    if (!this.ts || !p || Math.abs(p.z) > H / 2) return null;
    const u = Math.abs(p.x) / W;
    if (u > 1) return null;
    const right = p.x > 0;
    const page = right ? this.nL * 2 : this.nL * 2 - 1;
    if (page < 0 || page >= this.P) return null;
    const ix = right ? u * TW : (1 - u) * TW;
    const iy = (p.z + H / 2) / H * TH;
    return this.ts.linksOf(page).find((l) => ix >= l.x && ix <= l.x + l.w && iy >= l.y && iy <= l.y + l.h) || null;
  }
  clickLink(e) {
    const l = this.linkAt(this.hit(e));
    if (!l) return false;
    this.jumpToPage(l.page);
    return true;
  }

  /* ============================================================
     Modes: inspect (closed, floating) ↔ read (open on the desk)
     ============================================================ */
  async show(book, mode = 'read') {
    const ok = await this.init();
    if (!ok) return false;
    const same = this.book && this.book.id === book.id;
    if (!same) await this.setBook(book);
    this.open = true;
    this.root.classList.add('is-open');
    this.root.setAttribute('aria-hidden', 'false');
    document.documentElement.classList.add('reader-lock');
    this.resize();
    if (!same) {
      // the book drops in from above
      this.place = 0; this.dropIn = 1;
      this.spin.yaw = -0.5; this.spin.pitch = 0; this.spin.vy = 2.2; this.spin.flip = 0; this.spin.flipT = 0;
      this.cover = { a: 0, v: 0, target: 0 };
      this.mode = 'inspect';
      if (mode === 'inspect') setTimeout(() => sound.play('bookPlace', { gain: 0.7 }), 420);
    }
    this.setMode(mode, true);
    if (!this.raf) this.loop();
    return true;
  }

  /* remove every leaf in the air; with liveOnly, ghosts may keep flying */
  clearTurns(liveOnly) {
    for (const t of [...this.turns]) {
      if (liveOnly && t.ghost) continue;
      this.turns.splice(this.turns.indexOf(t), 1);
      if (t.ghost) { t.leaf.visible = false; this.ghostPool.push(t.leaf); } else t.leaf.dispose();
    }
    if (this.pointer) this.pointer.turn = null;
    if (this.rightTop) this.refreshStatic();
  }

  hide() {
    if (!this.open) return;
    this.open = false;
    this.endPeel(true);
    this.clearTurns(true);
    this.root.classList.remove('is-open', 'show-plain', 'show-toc');
    this.root.setAttribute('aria-hidden', 'true');
    document.documentElement.classList.remove('reader-lock');
    sound.play(this.cover.a > 0.5 ? 'bookClose' : 'dropBook', { gain: 0.8 });
    sound.play('close', { gain: 0.6 });
  }

  setMode(mode, fromShow) {
    if (mode === 'read' && this.book.locked) {
      sound.play('locked');
      this.shakeT = 0.5; this.shakeDir = 1;
      this.toast('This one is still sealed. The manuscript isn’t ready yet.');
      mode = 'inspect';
    }
    const prev = this.mode;
    this.mode = mode;
    this.root.dataset.mode = mode;
    if (mode === 'read') {
      this.cover.target = PI;
      if (prev !== 'read' || fromShow) {
        sound.play('bookPlace', { gain: 0.7 });
        setTimeout(() => { if (this.mode === 'read') { sound.play('bookOpen', { gain: 0.9 }); sound.play('openBook', { gain: 0.55 }); } }, 380);
        sound.play('startReading', { fadeOut: { after: 2.8, dur: 2.4 }, minGap: 1500 });
      }
    } else {
      // every page must be back on the right before the cover may close
      const closeCover = () => {
        this.clearTurns();
        if (this.nL) { this.nL = 0; this.refreshStatic(); }
        this.cover.target = 0;
        this.updateUI();
      };
      if (prev === 'read' && this.nL > 0) {
        this.clearTurns(true);          // drop any page still in the air
        this.jumpToPage(0, true);       // riffle back to the start
        const t0 = performance.now();
        const wait = () => {
          if (this.mode !== 'inspect') return;
          if (this.turns.length && performance.now() - t0 < 1500) requestAnimationFrame(wait);
          else closeCover();
        };
        requestAnimationFrame(wait);
      } else closeCover();
      if (prev === 'read' && !fromShow) setTimeout(() => { sound.play('bookClose', { gain: 0.8 }); sound.play('closeBookUI', { gain: 0.5 }); }, this.nL > 0 ? 820 : 300);
    }
    this.updateUI();
  }

  /* turn the closed book over to show its back cover, or back again */
  flipBook(to) {
    if (this.mode !== 'inspect') return;
    this.spin.flipT = (to === undefined ? !this.spin.flipT : to) ? Math.PI : 0;
    this.spin.vy = 0;
    sound.play('paperTap', { gain: 0.5, rate: 0.9 });
    this.updateUI();
  }

  setFocus(f) { this.focus = f; }

  /* ---------- per-frame ---------- */
  loop() {
    this.raf = requestAnimationFrame(() => this.loop());
    if (!this.open) { cancelAnimationFrame(this.raf); this.raf = null; return; }
    const dt = Math.min(this.clock.getDelta(), 0.1);
    this.update(dt);
    this.renderer.render(this.scene, this.camera);
  }

  update(dt) {
    const reading = this.mode === 'read';
    // place: floating ↔ lying
    const pt = reading || this.cover.a > 0.05 ? 1 : 0;
    this.place += (pt - this.place) * Math.min(1, dt * 4.2);
    if (this.dropIn) this.dropIn = Math.max(0, this.dropIn - dt * 1.6);

    // inspect spin with inertia
    const S = this.spin;
    if (!this.pointer.down || reading) {
      S.yaw += S.vy * dt; S.pitch += S.vp * dt;
      S.vy *= Math.pow(0.04, dt); S.vp *= Math.pow(0.04, dt);
      if (reading) { S.yaw += (0 - S.yaw) * Math.min(1, dt * 5); S.pitch += (0 - S.pitch) * Math.min(1, dt * 5); }
      else S.pitch += (0 - S.pitch) * Math.min(1, dt * 0.8);
    }
    // keep yaw from winding up
    if (reading && Math.abs(S.yaw) > PI) S.yaw = Math.atan2(Math.sin(S.yaw), Math.cos(S.yaw));

    const w = this.place;
    const t = this.clock.elapsedTime;
    const bob = (1 - w) * (Math.sin(t * 1.3) * 0.025);
    const shake = this.shakeT > 0 ? Math.sin(this.shakeT * 60) * this.shakeT * 0.08 : 0;
    if (this.shakeT > 0) this.shakeT -= dt;

    // pose: book floats tilted toward the camera, then lies flat
    this.pose.position.set(0, lerp(0.55, 0, w) + bob + Math.pow(this.dropIn || 0, 2) * 1.4, lerp(0.15, 0, w));
    this.pose.rotation.set(lerp(0.72, 0, w), 0, 0);
    if (reading) S.flipT = 0;
    S.flip += (S.flipT - S.flip) * Math.min(1, dt * 6);
    this.spinG.rotation.set(S.pitch, S.yaw + shake, S.flip);
    // centre of rotation: the closed book's middle; open book: the spine
    const open = clamp(this.cover.a / PI, 0, 1);
    this.bookG.position.set(lerp(-W / 2, 0, Math.max(w * 0.4, open)), lerp(-this.closedTop / 2, 0, w), 0);

    // physics runs in small fixed steps, so it behaves the same at any frame rate
    const C = this.cover;
    const n = Math.max(1, Math.ceil(dt * 120));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      // cover hinge — a spring with a soft landing bounce
      const k = 34, c = 2 * Math.sqrt(k) * 0.7;
      C.v += (k * (C.target - C.a) - c * C.v) * h;
      C.a += C.v * h;
      if (C.a > PI) { C.a = PI; if (C.v > 1.2) sound.play('paperTap', { gain: 0.18, rate: 0.8, minGap: 400 }); C.v *= -0.2; }
      if (C.a < 0) { C.a = 0; C.v *= -0.2; }
      this.stepTurns(h, i === n - 1);
    }
    this.coverPivot.rotation.z = C.a;
    if (C.target === 0 && C.a < PI * 0.92 && (this.turns.length || this.nL)) {
      this.clearTurns();
      if (this.nL) { this.nL = 0; this.refreshStatic(); this.updateUI(); }
    }
    this.spineMesh.visible = C.a < 1.2;
    const wasClosed = this.wasClosed;
    this.wasClosed = C.a < 0.02;
    if (wasClosed !== this.wasClosed) this.refreshStatic();
    if (C.a > 0.001 && this.rightTop.front.visible === false && this.staticCounts.nRight > 0) this.rightTop.front.visible = true;

    // stop-motion candle (updates "on twos", 12 fps)
    this.stepTime += dt;
    if (this.stepTime > 1 / 12) {
      this.stepTime = 0;
      const f = 0.85 + Math.random() * 0.3;
      this.flame.scale.set(0.065 * (0.9 + Math.random() * 0.2), 0.14 * f, 1);
      this.flame.position.x = (Math.random() - 0.5) * 0.008;
      this.candleLight.intensity = 0.7 + f * 0.35;
      this.halo.material.opacity = 0.6 + f * 0.25;
    }

    this.updateCamera(dt);
  }

  updateCamera(dt) {
    const aspect = this.camera.aspect;
    const reading = this.mode === 'read';
    const portrait = aspect < 0.95;
    if (reading && portrait && this.focus === 'both') this.focus = this.nL === 0 ? 'right' : 'left';
    if (!portrait) this.focus = 'both';
    const vfov = (this.camera.fov * PI) / 180;
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect);
    let halfW, halfH, tx = 0, dir;
    if (reading) {
      dir = new THREE.Vector3(0, 1, 0.42).normalize();
      if (this.focus === 'both') { halfW = W + 0.16; halfH = H / 2 + 0.2; }
      else { halfW = W / 2 + 0.08; halfH = H / 2 + 0.12; tx = this.focus === 'left' ? -W / 2 : W / 2; }
    } else {
      dir = new THREE.Vector3(0, 0.82, 0.62).normalize();
      halfW = 1.05; halfH = 1.05;
    }
    const dist = Math.max(halfW / Math.tan(hfov / 2), halfH / Math.tan(vfov / 2)) * this.zoom * (reading ? 1.06 : 1.1);
    const target = new THREE.Vector3(tx, reading ? 0.02 : 0.35, reading ? 0.02 : 0);
    const want = target.clone().addScaledVector(dir, dist);
    const a = Math.min(1, dt * 3.2);
    this.camTarget.lerp(target, a);
    this.camPos.lerp(want, a);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);
  }

  resize() {
    if (!this.renderer) return;
    const w = this.canvasHost.clientWidth || window.innerWidth, h = this.canvasHost.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /* ============================================================
     DOM bits: page counter, contents, plain text, font size
     ============================================================ */
  updateUI() {
    const R = this.root;
    if (!this.book) return;
    R.querySelector('.reader-title').textContent = this.book.title;
    const counter = R.querySelector('.reader-count');
    if (this.mode !== 'read' || !this.ts) counter.textContent = this.book.locked ? 'sealed' : 'closed';
    else {
      const l = this.nL * 2 - 1, r = this.nL * 2;
      const parts = [];
      if (l >= 0) parts.push(l + 1);
      if (r < this.P) parts.push(r + 1);
      counter.textContent = `${parts.join(' and ')} of ${this.P}`;
    }
    R.querySelector('[data-act="prev"]').disabled = !(this.mode === 'read' && (this.nL > 0 || this.focus === 'right'));
    R.querySelector('[data-act="next"]').disabled = !(this.mode === 'read' && (this.nL < this.L || this.focus === 'left') && !this.book.locked);
    R.querySelector('[data-act="mode"]').textContent = this.mode === 'read' ? 'Close the book' : (this.book.locked ? 'Sealed' : 'Open the book');
    const fb = R.querySelector('[data-act="flip"]');
    if (fb) fb.textContent = this.spin.flipT ? 'Front cover' : 'Back cover';
    R.querySelectorAll('[data-needs-text]').forEach((b) => { b.disabled = !this.ts; });
    const pct = this.ts ? Math.round((this.nL / this.L) * 100) : 0;
    R.querySelector('.reader-progress span').style.width = `${pct}%`;
  }

  buildToc() {
    const list = this.root.querySelector('.reader-toc ol');
    list.innerHTML = '';
    if (!this.ts) return;
    this.ts.chapters.forEach((ch) => {
      const li = document.createElement('li');
      li.innerHTML = `<button type="button"><em>${ch.label || ''}</em><span>${ch.title}</span><b>${ch.page + 1}</b></button>`;
      li.querySelector('button').addEventListener('click', () => {
        this.root.classList.remove('show-toc');
        if (this.mode !== 'read') { this.setMode('read'); setTimeout(() => this.jumpToPage(ch.page), 900); }
        else this.jumpToPage(ch.page);
      });
      list.appendChild(li);
    });
  }

  buildPlainText() {
    const art = this.root.querySelector('.reader-plain article');
    const b = this.book;
    if (b.locked) { art.innerHTML = `<h1>${b.title}</h1><p class="plain-note">This manuscript is still being written.</p>`; return; }
    const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    let html = `<p class="plain-kicker">Foxice · translated from the ${b.original}${b.status ? ` · ${b.status}` : ''}</p><h1>${esc(b.title)}</h1>`;
    if (b.subtitle) html += `<p class="plain-sub">${esc(b.subtitle)}</p>`;
    if (b.originalTitle) html += `<p class="plain-sub">${esc(b.originalTitle)}</p>`;
    for (const blk of b.content) {
      if (blk.t === 'h') html += `<h2>${esc(blk.text)}</h2>`;
      else if (blk.t === 'sub') html += `<h3>${esc(blk.text)}</h3>`;
      else if (blk.t === 'key') html += `<p class="plain-key">${esc(blk.text)}</p>`;
      else if (blk.t === 'ol' || blk.t === 'ul') html += `<${blk.t}>${blk.items.map((i) => `<li>${esc(i)}</li>`).join('')}</${blk.t}>`;
      else if (blk.t === 'figure') html += `<figure class="plain-figure"><img src="${esc(blk.src)}" alt="${esc(blk.alt || '')}" loading="lazy">${blk.caption ? `<figcaption>${esc(blk.caption)}</figcaption>` : ''}</figure>`;
      else if (blk.t === 'note') html += `<p class="plain-note">${esc(blk.text)}</p>`;
      else html += `<p>${esc(blk.text)}</p>`;
    }
    art.innerHTML = html;
  }

  async setFontSize(delta) {
    if (!this.ts) return;
    const next = clamp(this.fontSize + delta, 28, 42);
    if (next === this.fontSize) return;
    const frac = this.nL / this.L;
    this.fontSize = next;
    sound.play('paperTap', { gain: 0.5 });
    this.turns.forEach((t) => t.leaf.dispose());
    this.turns = [];
    this.texCache.forEach((t) => t.dispose());
    this.texCache.clear();
    this.ts = new Typesetter(this.book, this.fontSize, this.figures);
    this.P = this.ts.pages.length;
    this.L = this.P / 2;
    this.T = clamp(0.085 / this.L, 0.0032, 0.009);
    this.nL = clamp(Math.round(frac * this.L), 0, this.L);
    this.closedTop = this.topY(this.L);
    this.layoutCover();
    this.refreshStatic();
    this.buildToc();
    this.updateUI();
  }

  toast(msg) {
    const el = this.root.querySelector('.reader-toast');
    el.textContent = msg;
    el.classList.add('is-on');
    clearTimeout(this._toast);
    this._toast = setTimeout(() => el.classList.remove('is-on'), 3200);
  }
}

Object.assign(window.Fox, { Reader });
})();
