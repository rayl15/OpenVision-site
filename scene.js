// The 3D story at the top of the home page: glasses, a photo, and an iPhone that opens up.
// Scroll position chooses the pose. Without WebGL the text still tells the whole story.
// It starts once the font is ready, because the phone's screen and the menu are drawn with it.
const startScene = () => {
  const show = document.querySelector('.show');
  const canvas = show.querySelector('canvas');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const T = window.THREE;
  let renderer;
  try {
    if (T) renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch { /* no WebGL */ }

  if (renderer) {
    show.classList.add('live');
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(30, 1, .1, 60);
    camera.position.z = 11;
    const V = (x, y, z) => new T.Vector3(x, y, z);
    const EM = 0x45d99a;

    // ---------- Studio reflections: a dark room with softboxes ----------
    {
      const room = new T.Scene();
      room.background = new T.Color(0x030806);
      const box = (color, power, w, h, x, y, z) => {
        const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power), side: T.DoubleSide }));
        m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
      };
      box(0xffffff, 9, 7, 1.6, 0, 7, 3);
      box(0xeafff6, 6, 1.2, 7, -7, 1, 3);
      box(EM, 7, 1.6, 6, 7, 0, -2);
      box(0xffffff, 3, 5, .5, 2, -1, 8);
      box(EM, 3, 8, 1, 0, -6, 0);
      const pm = new T.PMREMGenerator(renderer);
      scene.environment = pm.fromScene(room, .03).texture;
      pm.dispose();
    }
    const key = new T.DirectionalLight(0xffffff, 1.6); key.position.set(-3, 5, 6); scene.add(key);
    const rim = new T.PointLight(EM, 40, 18); rim.position.set(3, 1, -3); scene.add(rim);

    // ---------- Helpers ----------
    const mat = o => new T.MeshPhysicalMaterial(o);
    const frameMat = mat({ color: 0x0a0d0c, roughness: .34, metalness: .1, clearcoat: 1, clearcoatRoughness: .12 });
    const metal = mat({ color: 0x8fa39a, roughness: .25, metalness: 1 });
    const canvasTex = (w, h, draw) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      draw(c.getContext('2d'), w, h);
      const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
      return t;
    };
    const glowTex = canvasTex(256, 256, (g, w) => {
      const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      r.addColorStop(0, 'rgba(90,240,175,.9)'); r.addColorStop(.3, 'rgba(60,210,145,.32)'); r.addColorStop(1, 'rgba(40,180,120,0)');
      g.fillStyle = r; g.fillRect(0, 0, w, w);
    });
    const glow = (sx, sy, o) => {
      const s = new T.Sprite(new T.SpriteMaterial({ map: glowTex, transparent: true, opacity: o, blending: T.AdditiveBlending, depthWrite: false }));
      s.scale.set(sx, sy, 1); return s;
    };
    const rounded = (w, h, r) => {
      const s = new T.Shape(), x = -w / 2, y = -h / 2;
      s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
      s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
      s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
      s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
      return s;
    };
    // A flat rounded face with a picture on it
    const face = (w, h, r, m) => {
      const g = new T.ShapeGeometry(rounded(w, h, r), 20), p = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5);
      return new T.Mesh(g, m);
    };
    const slab = (w, h, r, d, m) => {
      const g = new T.ExtrudeGeometry(rounded(w, h, r), { depth: d, bevelEnabled: true, bevelSize: .025, bevelThickness: .025, bevelSegments: 5, curveSegments: 20 });
      g.translate(0, 0, -d / 2); return new T.Mesh(g, m);
    };

    // ---------- Glasses ----------
    const glasses = new T.Group();
    const leds = [];
    {
      const spline = (pts, closed) => new T.CatmullRomCurve3(pts.map(p => V(p[0], p[1], 0)), closed, 'centripetal').getPoints(150).map(p => new T.Vector2(p.x, p.y));
      const half = [[0, .3], [.4, .36], [.9, .57], [1.5, .63], [1.98, .6], [2.14, .5], [2.13, .28], [1.99, .14], [1.93, -.2], [1.66, -.63], [1.12, -.76], [.62, -.62], [.38, -.24], [.22, .02], [0, .08]];
      const outline = new T.Shape(spline([...half, ...half.slice(1, -1).reverse().map(p => [-p[0], p[1]])], true));
      const lens = [[.52, .3], [.95, .42], [1.45, .46], [1.75, .36], [1.76, -.08], [1.54, -.5], [1.12, -.62], [.72, -.5], [.51, -.14]];
      const bend = g => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - .055 * p.getX(i) ** 2); g.computeVertexNormals(); return g; };
      for (const s of [1, -1]) outline.holes.push(new T.Path(spline(lens.map(p => [p[0] * s, p[1]]), true)));
      const front = new T.ExtrudeGeometry(outline, { depth: .12, bevelEnabled: true, bevelSize: .04, bevelThickness: .06, bevelSegments: 10, curveSegments: 12 });
      const p = front.attributes.position, nm = front.attributes.normal;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i);
        p.setZ(i, p.getZ(i) - .055 * x ** 2);
        // Tilt the flat faces a little so highlights roll across them, as on polished acetate
        const n = V(nm.getX(i) + nm.getZ(i) * (.16 * x), nm.getY(i) + nm.getZ(i) * (.55 * y), nm.getZ(i)).normalize();
        nm.setXYZ(i, n.x, n.y, n.z);
      }
      glasses.add(new T.Mesh(front, frameMat));
      const lensMat = mat({ color: 0x0d5c40, roughness: .04, metalness: .15, transparent: true, opacity: .42, clearcoat: 1, envMapIntensity: 1.7, side: T.DoubleSide, depthWrite: false });
      for (const s of [1, -1]) {
        const g = bend(new T.ShapeGeometry(new T.Shape(spline(lens.map(q => [(1.13 + (q[0] - 1.13) * 1.03) * s, q[1] * 1.03]), true))));
        const m = new T.Mesh(g, lensMat); m.position.z = .06; glasses.add(m);

        // Temple arm: a side profile, given thickness
        const t = new T.Shape();
        t.moveTo(0, .13); t.bezierCurveTo(1, .15, 2, .1, 2.75, .06); t.bezierCurveTo(3.2, .02, 3.55, -.3, 3.78, -.66);
        t.bezierCurveTo(3.84, -.8, 3.66, -.88, 3.56, -.76); t.bezierCurveTo(3.35, -.45, 3.05, -.2, 2.65, -.15); t.bezierCurveTo(2, -.12, 1, -.17, 0, -.17); t.closePath();
        const tg = new T.ExtrudeGeometry(t, { depth: .09, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 5, curveSegments: 24 });
        tg.translate(0, 0, -.045); tg.rotateY(Math.PI / 2);
        const arm = new T.Mesh(tg, frameMat); arm.position.set(s * 2.06, .37, -.2); arm.rotation.y = s * .035; glasses.add(arm);
        const pin = new T.Mesh(new T.CapsuleGeometry(.022, .08, 6, 12), metal); pin.rotation.z = Math.PI / 2; pin.position.set(s * 1.68, .54, -.012); glasses.add(pin);

        // Camera on one side, light on the other
        const z = .175 - .055 * 1.95 ** 2;
        const ring = new T.Mesh(new T.TorusGeometry(.083, .014, 16, 48), metal); ring.position.set(s * 1.955, .42, z); glasses.add(ring);
        const eye = new T.Mesh(new T.CircleGeometry(.078, 40), mat({ color: s < 0 ? 0x061b2b : 0x0c1210, roughness: .05, metalness: .5, clearcoat: 1 })); eye.position.set(s * 1.955, .42, z + .003); glasses.add(eye);
        const dot = new T.Mesh(new T.CircleGeometry(s < 0 ? .026 : .04, 24), new T.MeshBasicMaterial({ color: s < 0 ? 0x3a7ea6 : 0xeafff5, transparent: true })); dot.position.set(s * 1.955, .42, z + .007); glasses.add(dot);
        if (s > 0) { const g2 = glow(.8, .8, 0); g2.position.set(s * 1.955, .42, z + .06); glasses.add(g2); leds.push(dot, g2); }
      }
      glasses.children.forEach(c => c.position.z += .5);
    }
    scene.add(glasses);

    // ---------- The orb from the app ----------
    const orb = new T.Group();
    const makeOrb = (group, n, r, thick, o) => {
      for (let i = 0; i < n; i++) {
        const pts = []; const a0 = i / n * Math.PI;
        for (let k = 0; k < 120; k++) { const a = k / 120 * Math.PI * 2; const x = Math.cos(a) * r, y = Math.sin(a) * r * .8; pts.push(V(x * Math.cos(a0) - y * Math.sin(a0), x * Math.sin(a0) + y * Math.cos(a0), Math.sin(a * 2 + i) * r * .1)); }
        group.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts, true), 160, thick, 6, true), new T.MeshBasicMaterial({ color: i % 2 ? 0x2fb980 : 0x7df0bf, transparent: true, opacity: o, blending: T.AdditiveBlending, depthWrite: false })));
      }
    };
    makeOrb(orb, 7, 2.15, .011, .5);
    const halo = glow(8, 8, .4); halo.position.z = -.6; orb.add(halo);
    orb.position.z = -2.6; scene.add(orb);

    // ---------- Pictures ----------
    const drawMenu = (g, x, y, w, h) => {
      g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); g.scale(w / 400, h / 300);
      const wood = g.createLinearGradient(0, 0, 400, 300); wood.addColorStop(0, '#c97248'); wood.addColorStop(1, '#7d3b23'); g.fillStyle = wood; g.fillRect(0, 0, 400, 300);
      g.strokeStyle = 'rgba(70,25,10,.25)'; g.lineWidth = 3; for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(0, i * 62); g.bezierCurveTo(130, i * 62 - 14, 260, i * 62 + 14, 400, i * 62 - 4); g.stroke(); }
      g.shadowColor = 'rgba(40,10,0,.5)'; g.shadowBlur = 22; g.shadowOffsetY = 10;
      g.fillStyle = '#f7ecd8'; g.beginPath(); g.arc(345, 238, 62, 0, 7); g.fill(); g.shadowBlur = 0; g.shadowOffsetY = 0; g.fillStyle = '#3e1c10'; g.beginPath(); g.arc(345, 238, 44, 0, 7); g.fill();
      g.shadowBlur = 22; g.shadowOffsetY = 10; g.rotate(.05); g.fillStyle = '#fff8e8'; g.fillRect(95, 16, 190, 250); g.shadowColor = 'transparent';
      g.fillStyle = '#7a2f1d'; g.textAlign = 'center'; g.font = '700 30px Figtree,sans-serif'; g.fillText('MENÙ', 190, 58);
      g.textAlign = 'left'; g.font = '500 17px Figtree,sans-serif'; g.fillStyle = '#4a2a1e';
      ['Zuppa di farro|9', 'Risotto ai funghi|14', 'Branzino al forno|19', 'Insalata verde|7', 'Panna cotta|8'].forEach((r, i) => { const [a, b] = r.split('|'); g.fillText(a, 112, 100 + i * 34); g.fillText(b, 248, 100 + i * 34); });
      g.restore();
    };
    const photoTex = canvasTex(800, 620, (g, w, h) => { g.fillStyle = '#f6fffa'; g.fillRect(0, 0, w, h); drawMenu(g, 24, 24, w - 48, h - 48); });
    // step 0: listening, 1: photo received, 2: answered
    const screens = [0, 1, 2].map(step => canvasTex(720, 1500, (g, w, h) => {
      const b = g.createLinearGradient(0, 0, 0, h); b.addColorStop(0, '#0b2a1f'); b.addColorStop(.5, '#05140e'); b.addColorStop(1, '#04100c'); g.fillStyle = b; g.fillRect(0, 0, w, h);
      g.fillStyle = '#000'; g.beginPath(); g.roundRect(w / 2 - 105, 34, 210, 58, 29); g.fill();
      g.fillStyle = '#eafff5'; g.font = '650 32px Figtree,sans-serif'; g.fillText('9:41', 70, 75);
      g.fillStyle = '#123c2c'; g.beginPath(); g.roundRect(48, 138, 330, 66, 33); g.fill(); g.fillStyle = '#45d99a'; g.beginPath(); g.arc(84, 171, 9, 0, 7); g.fill(); g.fillStyle = '#dffbee'; g.font = '600 29px Figtree,sans-serif'; g.fillText('On your phone', 108, 181);
      const bubble = (y, hh, c, t, ink, x, ww) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, ww, hh, 34); g.fill(); g.fillStyle = ink; g.font = '600 34px Figtree,sans-serif'; t.forEach((l, i) => g.fillText(l, x + 32, y + 56 + i * 46)); };
      if (step) { g.save(); g.beginPath(); g.roundRect(48, 244, w - 96, 460, 36); g.clip(); drawMenu(g, 48, 244, w - 96, 460); g.restore(); }
      bubble(step ? 746 : 244, 92, '#45d99a', ['What does this menu say?'], '#04130d', 172, 500);
      if (step === 1) bubble(866, 92, '#12352a', ['Reading the photo…'], '#b3cdc1', 48, 400);
      if (step === 2) bubble(866, 240, '#12352a', ['It’s in Italian. The mains', 'are mushroom risotto', 'for 14 and baked', 'sea bass for 19.'], '#eafff5', 48, 500);
      g.strokeStyle = '#45d99a'; g.lineWidth = 4; for (let i = 0; i < 6; i++) { g.save(); g.translate(w / 2, 1290); g.rotate(i * Math.PI / 6); g.globalAlpha = .75; g.beginPath(); g.ellipse(0, 0, 96, 76, 0, 0, 7); g.stroke(); g.restore(); }
      g.globalAlpha = 1; g.fillStyle = '#eafff5'; g.beginPath(); g.roundRect(w / 2 - 110, h - 34, 220, 9, 5); g.fill();
    }));

    // ---------- iPhone, in layers ----------
    const phone = new T.Group(), layers = {};
    {
      const W = 1.62, H = 3.38, R = .27;
      const add = (name, z, open, ...m) => { const g = new T.Group(); g.add(...m); g.userData = { z, open }; phone.add(g); layers[name] = g; };
      const bodyMat = mat({ color: 0x1b2925, roughness: .32, metalness: .85, clearcoat: .5 });
      add('body', 0, -1.25, slab(W, H, R, .13, bodyMat));
      const boardTex = canvasTex(720, 1500, (g, w, h) => {
        g.fillStyle = '#062419'; g.fillRect(0, 0, w, h); g.lineWidth = 4;
        const cx = w / 2, cy = 640;
        for (let i = 0; i < 22; i++) for (const s of [-1, 1]) { g.strokeStyle = i % 3 ? '#14654a' : '#45d99a'; const y0 = cy - 150 + i * 14, y1 = 90 + i * 62; g.beginPath(); g.moveTo(cx + s * 150, y0); g.lineTo(cx + s * (175 + Math.abs(11 - i) * 6), y0); g.lineTo(cx + s * (215 + Math.abs(11 - i) * 6), y1); g.lineTo(cx + s * 325, y1); g.stroke(); g.fillStyle = g.strokeStyle; g.beginPath(); g.arc(cx + s * 325, y1, 7, 0, 7); g.fill(); }
        g.fillStyle = '#0d3a2a'; for (const [x, y, a, b] of [[170, 960, 380, 150], [170, 1150, 175, 210], [375, 1150, 175, 210]]) { g.beginPath(); g.roundRect(x, y, a, b, 22); g.fill(); g.strokeStyle = '#1e7a59'; g.stroke(); }
      });
      const chip = slab(.72, .72, .09, .07, mat({ color: 0x0a1a14, roughness: .2, metalness: .7, clearcoat: 1 })); chip.position.set(0, .25, .08);
      const chipFace = face(.66, .66, .07, new T.MeshBasicMaterial({ transparent: true, map: canvasTex(512, 512, (g, w) => { g.fillStyle = '#071812'; g.fillRect(0, 0, w, w); g.strokeStyle = '#6ff0bb'; g.lineWidth = 7; g.translate(w / 2, w / 2); for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 6); g.globalAlpha = .85; g.beginPath(); g.ellipse(0, 0, 175, 138, 0, 0, 7); g.stroke(); } }) })); chipFace.position.set(0, .25, .145);
      const chipGlow = glow(2.6, 2.6, 0); chipGlow.position.set(0, .25, .2); layers.chipGlow = chipGlow;
      const board = slab(W - .14, H - .14, R - .06, .02, mat({ color: 0x0b3324, roughness: .4, metalness: .5 }));
      const boardFace = face(W - .16, H - .16, R - .07, mat({ map: boardTex, emissive: 0xffffff, emissiveMap: boardTex, emissiveIntensity: .7, roughness: .5 })); boardFace.position.z = .04;
      add('brain', -.12, -.25, board, boardFace, chip, chipFace, chipGlow);
      const photoIn = face(1.3, 1, .08, new T.MeshBasicMaterial({ map: photoTex, transparent: true, side: T.DoubleSide })); photoIn.position.y = .42;
      add('photo', .05, .62, photoIn);
      const screen = face(W - .05, H - .05, R - .02, new T.MeshBasicMaterial({ map: screens[0], transparent: true, side: T.DoubleSide }));
      const glass = face(W, H, R, mat({ color: 0xffffff, transparent: true, opacity: .1, roughness: .03, clearcoat: 1, envMapIntensity: 1.6, depthWrite: false })); glass.position.z = .012;
      const edge = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(rounded(W, H, R).getPoints(20).map(p => V(p.x, p.y, 0)), true, 'centripetal'), 220, .014, 8, true), metal);
      add('screen', .105, 1.5, screen, glass, edge);
      layers.photoIn = photoIn; layers.screenFace = screen;
    }
    scene.add(phone);

    // ---------- The photo in flight, and sound waves ----------
    const flying = face(1.05, .81, .06, new T.MeshBasicMaterial({ map: photoTex, transparent: true, side: T.DoubleSide }));
    scene.add(flying);
    const trail = Array.from({ length: 26 }, () => { const s = glow(.16, .16, .8); scene.add(s); return s; });
    const waves = Array.from({ length: 4 }, () => { const m = new T.Mesh(new T.TorusGeometry(1, .012, 8, 90), new T.MeshBasicMaterial({ color: 0x7df0bf, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false })); scene.add(m); return m; });

    // ---------- Poses, one for each screen of text ----------
    // g: glasses, p: phone -> [x, y, z, rotX, rotY, rotZ, scale]. open: phone layers. orb: opacity
    const poses = [
      { g: [-.28, .05, 0, .16, -.5, .02, .92], p: [1, -9, 0, .2, -.6, 0, .8], open: 0, orb: 1, wave: 0 },
      { g: [.42, 0, .3, .1, .55, -.03, .84], p: [1, -9, 0, .2, -.6, 0, .8], open: 0, orb: .35, wave: 1 },
      { g: [-.65, 1.15, 0, .22, .5, -.06, .62], p: [.75, -.95, 0, -.12, -.5, .06, .84], open: 0, orb: 0, wave: 0 },
      { g: [-.6, 4.6, -1, .3, .6, 0, .5], p: [0, 0, -.6, -.42, -.82, .12, .98], open: 1, orb: 0, wave: 0 },
      { g: [-.15, 1, .5, .12, -.55, .03, .72], p: [-.35, -1.05, -.2, -.1, .42, -.05, .76], open: 0, orb: .3, wave: 1 }
    ];
    const mix = (a, b, t) => a + (b - a) * t;
    const ease = t => t * t * (3 - 2 * t);
    const clamp = t => Math.min(1, Math.max(0, t));
    const target = { x: 0, y: 0 }, look = { x: 0, y: 0 };
    let p = -1, want = 0, wide = true, last = 0, t = 0, visible = true, queued = false;

    const place = (o, a, b, k) => {
      const v = a.map((n, i) => mix(n, b[i], k));
      o.position.set(v[0], v[1], v[2]); o.rotation.set(v[3], v[4], v[5]); o.scale.setScalar(v[6]);
    };
    const draw = dt => {
      const i = Math.min(poses.length - 2, Math.floor(p)), k = ease(clamp((p - i - .12) / .76)), a = poses[i], b = poses[i + 1];
      place(glasses, a.g, b.g, k); place(phone, a.p, b.p, k);
      if (!wide) { glasses.scale.multiplyScalar(.84); glasses.position.x *= .5; phone.position.x *= .7; }
      const drift = still.matches ? 0 : 1;
      look.x = mix(look.x, target.x, .07); look.y = mix(look.y, target.y, .07);
      glasses.rotation.y += look.x * .32 + Math.sin(t * .55) * .07 * drift; glasses.rotation.x += look.y * .16; glasses.position.y += Math.sin(t * .9) * .05 * drift;
      phone.rotation.y += look.x * .2 + Math.sin(t * .5) * .04 * drift; phone.rotation.x += look.y * .1; phone.position.y += Math.sin(t * .8 + 1) * .03 * drift;

      const open = mix(a.open, b.open, k);
      for (const n of ['body', 'brain', 'photo', 'screen']) layers[n].position.z = mix(layers[n].userData.z, layers[n].userData.open, open);
      const inside = open > .02;
      layers.brain.visible = layers.photo.visible = inside;
      layers.screenFace.material.opacity = mix(1, .9, open);
      layers.chipGlow.material.opacity = open * (.5 + .25 * Math.sin(t * 3) * drift);

      layers.screenFace.material.map = screens[p < 2.42 ? 0 : p < 3.45 ? 1 : 2];

      const o = mix(a.orb, b.orb, k);
      orb.visible = o > .01; orb.rotation.z = t * .12; orb.scale.setScalar((.85 + o * .15) * (wide ? 1 : .8));
      orb.children.forEach((c, n) => { c.material.opacity = (n === orb.children.length - 1 ? .4 : .5) * o; });

      // The photo leaves the glasses as you reach step 2 and lands on the phone
      glasses.updateMatrixWorld(); phone.updateMatrixWorld();
      const from = glasses.localToWorld(V(-1.95, .42, .5)), to = phone.localToWorld(V(0, .45, .3));
      const bendTo = from.clone().lerp(to, .5).add(V(.9, .9, 1.4)), path = new T.QuadraticBezierCurve3(from, bendTo, to);
      const f = clamp((p - 1.35) / 1.1), going = f > 0 && f < 1;
      flying.visible = going;
      if (going) { const e = ease(f); flying.position.copy(path.getPoint(e)); flying.scale.setScalar(mix(.12, 1, Math.min(1, e * 2)) * (e > .82 ? mix(1, .6, (e - .82) / .18) : 1)); flying.rotation.set(-.1, mix(.5, -.45, e), mix(-.25, .06, e)); flying.material.opacity = f > .92 ? (1 - f) / .08 : 1; }
      const beam = clamp((p - 1.45) * 4) * clamp((2.55 - p) * 4);
      trail.forEach((s, n) => { const u = (n / trail.length + t * .16 * drift) % 1; s.visible = beam > 0; s.position.copy(path.getPoint(u)); s.material.opacity = beam * Math.sin(u * Math.PI) * .9; });

      // Sound: into the glasses when you ask, out of them when you hear the answer
      const w = mix(a.wave, b.wave, k), ear = glasses.localToWorld(V(p > 3 ? 2.1 : -2.1, .3, -1.6));
      waves.forEach((m, n) => { let u = (n / 4 + t * .3 * drift) % 1; if (p < 2.5) u = 1 - u; m.visible = w > .02; m.position.copy(ear); m.rotation.y = .9 * (p > 3 ? 1 : -1); m.scale.setScalar(.15 + u * 1.15); m.material.opacity = w * Math.sin(u * Math.PI) * .7; });
      const lit = clamp((p - .4) * 3) * clamp((2.4 - p) * 3);
      leds[0].material.opacity = .25 + lit * .75; leds[1].material.opacity = lit;
      renderer.render(scene, camera);
    };
    const size = () => {
      const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
      renderer.setPixelRatio(Math.min(devicePixelRatio, w < 700 ? 1.75 : 2)); renderer.setSize(w, h, false);
      wide = w > 860; camera.aspect = w / h;
      // Keep the model beside the text on wide screens and above it on phones
      camera.position.z = wide ? Math.max(11, 17.5 / camera.aspect) : Math.max(13.5, 7.4 / camera.aspect);
      camera.setViewOffset(w, h, wide ? -w * .22 : 0, wide ? 0 : h * .19, w, h);
      camera.updateProjectionMatrix();
    };
    const read = () => { want = Math.min(poses.length - 1.001, Math.max(0, -show.getBoundingClientRect().top / (show.offsetHeight / poses.length))); };
    const frame = now => {
      queued = false;
      const dt = Math.min(.3, (now - last) / 1000 || .016); last = now; t += still.matches ? 0 : Math.min(dt, .05);
      read();
      p = p < 0 || still.matches ? want : p + (want - p) * (1 - Math.exp(-dt * 7));
      draw(dt);
      if (visible && !document.hidden && !still.matches) queue();
    };
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
    new ResizeObserver(() => { size(); queue(); }).observe(canvas);
    new IntersectionObserver(e => { visible = e[0].isIntersecting; if (visible) queue(); }).observe(show);
    document.addEventListener('visibilitychange', queue);
    addEventListener('scroll', queue, { passive: true });
    show.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !still.matches) { target.x = e.clientX / innerWidth * 2 - 1; target.y = e.clientY / innerHeight * 2 - 1; } });
    canvas.addEventListener('webglcontextlost', () => show.classList.remove('live'));
    size(); queue();
  }
};
Promise.race([
  Promise.all(['500', '600', '700'].map(w => document.fonts.load(w + ' 30px Figtree'))),
  new Promise(done => setTimeout(done, 1500))
]).then(startScene, startScene);
