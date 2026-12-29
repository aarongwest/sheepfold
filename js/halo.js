// Particle art: scenes are clouds of grains that drift, lift and settle (WebGL).
// mount(el, scene, opts) draws into el; ground(el, base, lo, hi) lays the grain floor.
// Both return a cleanup function.

const TAU = Math.PI * 2;
const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const WHITE = [0.97, 0.95, 0.9];
const GOLD = [0.93, 0.75, 0.43];
const BLUE = [0.56, 0.66, 0.92];
const EMBER = [0.95, 0.55, 0.32];

/* ---------- builders ---------- */

function builder() {
  const out = [];
  const add = (p, c, l, g = 0, lid = [0, 0, 0]) =>
    out.push(p[0], p[1], p[2], c[0] * l, c[1] * l, c[2] * l, Math.random(), g, lid[0], lid[1], lid[2]);
  return { out, add };
}

const at = (c, ux, uy, x, y, z = 0) => [
  c[0] + ux[0] * x + uy[0] * y,
  c[1] + ux[1] * x + uy[1] * y,
  c[2] + ux[2] * x + uy[2] * y + z,
];

// one living eye: lids, white, iris, dark pupil, glint. Grains fold toward the middle to blink.
function eye(b, c, ux, uy, w, h, n, g, iris = GOLD) {
  const lidOf = (y) => [uy[0] * y, uy[1] * y, uy[2] * y];
  const half = (x) => h * Math.pow(Math.max(0, 1 - (x / w) ** 2), 0.8);
  const front = 0.004;
  for (let i = 0; i < n * 0.34; i++) { // lids
    const x = rnd(-w, w), y = (Math.random() < 0.5 ? -1 : 1) * half(x) * rnd(0.97, 1.08);
    b.add(at(c, ux, uy, x, y, front), WHITE, rnd(0.7, 1), g, lidOf(y));
  }
  const r = Math.min(h * 0.92, w * 0.45);
  for (let i = 0; i < n * 0.3; i++) { // white of the eye
    const x = rnd(-w, w), y = rnd(-1, 1) * half(x);
    if (Math.hypot(x, y) > r) b.add(at(c, ux, uy, x, y, front), WHITE, rnd(0.18, 0.42), g, lidOf(y));
  }
  for (let i = 0; i < n * 0.55; i++) { // iris, streaked
    const a = rnd(TAU), d = r * Math.sqrt(rnd(0.14, 1));
    const x = d * Math.cos(a), y = d * Math.sin(a);
    if (Math.abs(y) > half(x)) continue;
    const streak = 0.5 + 0.5 * Math.sin(a * 23 + Math.sin(a * 7) * 3);
    b.add(at(c, ux, uy, x, y, front * 2), iris, d > r * 0.86 ? 1 : 0.35 + 0.65 * streak, g, lidOf(y));
  }
  for (let i = 0; i < n * 0.04 + 2; i++) { // glint
    const x = -r * 0.3 + rnd(-r, r) * 0.1, y = r * 0.3 + rnd(-r, r) * 0.1;
    b.add(at(c, ux, uy, x, y, front * 3), WHITE, 1, g, lidOf(y));
  }
}

const dust = (b, n, r0, r1, g, c = WHITE) => {
  for (let i = 0; i < n; i++) {
    const a = rnd(TAU), d = rnd(r0, r1);
    b.add([Math.cos(a) * d, Math.sin(a) * d, rnd(-0.3, 0.3)], c, rnd(0.08, 0.5), g);
  }
};

/* ---------- transforms ---------- */

const I = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const rx = (a) => [1, 0, 0, 0, Math.cos(a), Math.sin(a), 0, -Math.sin(a), Math.cos(a)];
const ry = (a) => [Math.cos(a), 0, -Math.sin(a), 0, 1, 0, Math.sin(a), 0, Math.cos(a)];
const rz = (a) => [Math.cos(a), Math.sin(a), 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 1];
function mul(a, b) { // column major
  const o = new Array(9);
  for (let c = 0; c < 3; c++)
    for (let r = 0; r < 3; r++) o[c * 3 + r] = a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2];
  return o;
}

/* ---------- scenes ---------- */

// Ezekiel 1: wheels within wheels, their rings full of eyes
function wheels() {
  const b = builder();
  eye(b, [0, 0, 0], [1, 0, 0], [0, 1, 0], 0.4, 0.2, 9000, 0);
  const rings = [[0.55, 0.11, 11, 1], [0.76, 0.13, 15, 2], [0.99, 0.12, 21, 3]];
  for (const [R, W, eyes, g] of rings) {
    const n = Math.round(R * 7000);
    for (let i = 0; i < n; i++) {
      const a = rnd(TAU), edge = Math.random() < 0.55;
      const d = R + (edge ? (Math.random() < 0.5 ? -0.5 : 0.5) * W + rnd(-0.006, 0.006) : rnd(-0.5, 0.5) * W);
      b.add([Math.cos(a) * d, Math.sin(a) * d, rnd(-0.012, 0.012)], edge ? GOLD : WHITE, edge ? rnd(0.6, 1) : rnd(0.08, 0.3), g);
    }
    for (let k = 0; k < eyes; k++) {
      const a = (k / eyes) * TAU, tx = [-Math.sin(a), Math.cos(a), 0], out = [Math.cos(a), Math.sin(a), 0];
      eye(b, [out[0] * R, out[1] * R, 0.014], tx, out, W * 0.62, W * 0.36, 420, g, k % 3 ? GOLD : BLUE);
    }
  }
  dust(b, 5000, 0.2, 1.5, 4, GOLD);
  return {
    data: b.out,
    reach: 1.12,
    pose: (t) => [
      I,
      mul(ry(Math.sin(t * 0.23) * 1.0 + 0.35), mul(rx(Math.cos(t * 0.19) * 0.5), rz(t * 0.22))),
      mul(rx(Math.sin(t * 0.17) * 0.95 - 0.3), mul(ry(Math.cos(t * 0.13) * 0.45), rz(-t * 0.15))),
      mul(ry(Math.sin(t * 0.11 + 2) * 0.4), mul(rx(Math.sin(t * 0.09) * 0.35), rz(t * 0.08))),
      rz(t * 0.03),
    ],
  };
}

// Isaiah 6 / Revelation 4: six wings, two over the face, two to fly, two over the feet
function seraph() {
  const b = builder();
  const pivots = [];
  // angle of the bone, length, sweep of the tip, which side
  const wing = (g, base, ang, len, bend, side, tint, z) => {
    pivots[g] = base;
    const bone = (u) => {
      const a = ang + bend * u * u;
      return [base[0] + side * Math.cos(a) * len * u, base[1] + Math.sin(a) * len * u];
    };
    const F = 30;
    for (let f = 0; f < F; f++) {
      const u = 0.04 + (f / (F - 1)) * 0.96, o = bone(u);
      // feathers hang from the bone and turn outward toward the tip
      const fa = ang + bend * u * u - (ang < -0.2 ? -1 : 1) * (1.55 - 1.45 * u * u);
      const L = len * (0.2 + 0.34 * Math.sin(u * 2.4)) * (f % 2 ? 0.9 : 1);
      const d = [side * Math.cos(fa), Math.sin(fa)], nrm = [-d[1], d[0]];
      for (let i = 0; i < 190; i++) {
        const s = Math.random(), wd = 0.03 * Math.sin(Math.PI * Math.min(0.97, s * 0.92 + 0.04));
        const k = Math.random() < 0.4 ? (Math.random() < 0.5 ? -1 : 1) : Math.random() < 0.25 ? 0 : rnd(-1, 1);
        const x = o[0] + d[0] * L * s + nrm[0] * wd * k + side * 0.02 * s * s;
        const y = o[1] + d[1] * L * s + nrm[1] * wd * k - 0.03 * s * s;
        const l = (Math.abs(k) === 1 || k === 0 ? 0.85 : 0.3) * (1 - s * 0.35);
        b.add([x, y, z + f * 0.0016 + rnd(-0.004, 0.004)], s > 0.6 ? tint : WHITE, l, g);
      }
    }
    for (let k = 0; k < 5; k++) { // full of eyes within
      const u = 0.16 + k * 0.15, o = bone(u), o2 = bone(u + 0.02);
      const dx = o2[0] - o[0], dy = o2[1] - o[1], m = Math.hypot(dx, dy);
      let ux = [dx / m, dy / m, 0];
      if (ux[0] < 0) ux = [-ux[0], -ux[1], 0];
      const s = 0.058 - k * 0.006;
      eye(b, [o[0], o[1] - 0.02, z + 0.09], ux, [-ux[1], ux[0], 0], s, s * 0.55, 300, g);
    }
  };
  wing(1, [-0.07, 0.14, 0], 1.2, 0.95, -0.95, 1, EMBER, 0.06); // cross over the face
  wing(2, [0.07, 0.14, 0], 1.2, 0.95, -0.95, -1, EMBER, 0.09);
  wing(3, [0.1, 0.03, 0], 0.22, 1.2, 0.5, 1, GOLD, -0.08); // fly
  wing(4, [-0.1, 0.03, 0], 0.22, 1.2, 0.5, -1, GOLD, -0.08);
  wing(5, [-0.07, -0.13, 0], -1.2, 0.9, 0.95, 1, EMBER, 0.03); // cover the feet
  wing(6, [0.07, -0.13, 0], -1.2, 0.9, 0.95, -1, EMBER, 0.05);
  eye(b, [0, 0, 0.16], [1, 0, 0], [0, 1, 0], 0.17, 0.09, 2600, 0);
  for (let i = 0; i < 7000; i++) { // the burning one in the middle
    const y = rnd(-0.6, 0.62), w = 0.11 * Math.max(0, 1 - (y / 0.66) ** 2);
    const x = rnd(-w, w) + Math.sin(y * 19) * 0.012;
    if ((x / 0.19) ** 2 + (y / 0.1) ** 2 > 1) b.add([x, y, rnd(-0.05, 0.02)], Math.random() < 0.6 ? EMBER : GOLD, rnd(0.2, 0.75), 7);
  }
  dust(b, 4000, 0.3, 1.5, 0, GOLD);
  return {
    data: b.out,
    reach: 1.42,
    pivots,
    pose: (t) => {
      const beat = Math.sin(t * 1.1), slow = Math.sin(t * 0.55);
      return [
        I,
        rz(slow * 0.045), rz(-slow * 0.045),
        mul(ry(beat * 0.4), rz(beat * 0.17)), mul(ry(-beat * 0.4), rz(-beat * 0.17)),
        rz(-slow * 0.04), rz(slow * 0.04),
        I,
      ];
    },
  };
}

// Revelation 5: the Lamb, seven horns, eyes all over, standing in light
function lamb() {
  const S = 700;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const x = cv.getContext('2d', { willReadFrequently: true });
  const grey = (v) => `rgb(${v},${v},${v})`;
  const oval = (cx, cy, a, c, rot, v) => {
    x.fillStyle = grey(v);
    x.beginPath(); x.ellipse(cx, cy, a, c, rot, 0, TAU); x.fill();
  };
  const curl = (cx, cy, r, v) => { // wool: a disc with a lit upper rim
    oval(cx, cy, r, r, 0, v);
    x.strokeStyle = grey(Math.min(255, v + 95)); x.lineWidth = 3;
    x.beginPath(); x.arc(cx, cy, r - 2, Math.PI * 0.95, Math.PI * 1.85); x.stroke();
  };
  const leg = (cx, top, v) => {
    x.fillStyle = grey(v); x.beginPath();
    x.moveTo(cx - 17, top); x.lineTo(cx + 17, top); x.lineTo(cx + 9, 590); x.lineTo(cx - 9, 590); x.fill();
    oval(cx, 596, 14, 10, 0, 220);
  };
  [[262, 440, 70], [468, 440, 70]].forEach((l) => leg(...l));
  [[222, 445, 125], [426, 445, 125]].forEach((l) => leg(...l));
  oval(340, 390, 165, 100, 0, 95);
  for (let i = 0; i < 130; i++) { // body wool, edge first
    const a = i < 46 ? (i / 46) * TAU : rnd(TAU), d = i < 46 ? 1 : Math.sqrt(Math.random()) * 0.82;
    curl(340 + Math.cos(a) * 160 * d, 390 + Math.sin(a) * 94 * d, rnd(22, 34), 80 + rnd(30) + (1 - Math.sin(a) * d) * 30);
  }
  curl(505, 380, 30, 130); // tail
  for (let i = 0; i < 24; i++) curl(rnd(170, 250), rnd(270, 390), rnd(22, 30), 125 + rnd(30)); // neck
  oval(186, 262, 66, 76, -0.25, 160); // head
  oval(158, 312, 42, 34, -0.5, 185); // muzzle
  oval(147, 322, 9, 5, -0.5, 30); oval(172, 326, 8, 5, 0.3, 30);
  oval(112, 252, 52, 19, 0.45, 150); oval(272, 244, 56, 20, -0.5, 140); // ears
  for (let i = 0; i < 16; i++) curl(rnd(150, 232), rnd(186, 218), rnd(16, 22), 160);

  const b = builder();
  const P = (px, py, z = 0) => [(px - 340) / 300, (370 - py) / 300, z];
  // eyes all over: placed by hand so none collide
  const eyes = [
    [163, 250, 24], [216, 246, 22], [190, 208, 15],
    [222, 348, 21], [288, 326, 25], [360, 316, 20], [430, 336, 24], [478, 392, 19],
    [262, 392, 18], [330, 378, 27], [402, 398, 22], [222, 420, 17], [298, 446, 22], [368, 450, 19], [444, 446, 18],
    [222, 500, 9], [262, 505, 9], [426, 500, 9], [468, 505, 9],
  ];
  const d = x.getImageData(0, 0, S, S).data;
  for (let i = 0; i < 60000; i++) {
    const px = rnd(S), py = rnd(S), o = ((py | 0) * S + (px | 0)) * 4;
    if (!d[o + 3] || eyes.some((e) => ((px - e[0]) / (e[2] * 1.15)) ** 2 + ((py - e[1]) / (e[2] * 0.75)) ** 2 < 1)) continue;
    b.add(P(px, py, rnd(-0.02, 0.02)), WHITE, Math.min(1, (d[o] / 255) * 1.5), 0);
  }
  for (const [px, py, r] of eyes) eye(b, P(px, py, 0.04), [1, 0, 0], [0, 1, 0], r / 300, (r * 0.56) / 300, 120 + r * 14, 0);
  for (let k = 0; k < 7; k++) { // seven horns
    const a = 2.45 - k * 0.29, len = 62 + 44 * Math.sin((k / 6) * Math.PI);
    const bx = 192 + Math.cos(a) * 50, by = 226 - Math.sin(a) * 40;
    for (let i = 0; i < 420; i++) {
      const s = Math.random(), bend = a + (a - 1.57) * s * 0.7, w = 9 * (1 - s);
      const px = bx + Math.cos(bend) * len * s + rnd(-w, w), py = by - Math.sin(bend) * len * s + rnd(-w, w) * 0.5;
      b.add(P(px, py, 0.05), GOLD, rnd(0.5, 1), 0);
    }
  }
  for (let i = 0; i < 9000; i++) { // halo and rays, slowly turning
    const k = (Math.random() * 36) | 0, ring = i < 3500;
    const a = ring ? rnd(TAU) : (k / 36) * TAU + rnd(-0.012, 0.012);
    const r = ring ? rnd(0.86, 0.885) : rnd(0.93, k % 2 ? 1.14 : 1.34);
    b.add([Math.cos(a) * r, Math.sin(a) * r, -0.1], GOLD, ring ? rnd(0.45, 1) : rnd(0.15, 0.6) * (1.45 - r), 1);
  }
  dust(b, 4500, 0.9, 1.6, 1);
  return {
    data: b.out,
    reach: 1.2,
    pose: (t) => [ry(Math.sin(t * 0.21) * 0.16), rz(t * 0.035)],
  };
}

// a painting rebuilt as grains, keeping its own colour, fading out at the edges
function painting(img, opts) {
  const cols = opts.cols || 420, rows = Math.round((cols * img.height) / img.width);
  const cv = document.createElement('canvas');
  cv.width = cols; cv.height = rows;
  const x = cv.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0, cols, rows);
  const d = x.getImageData(0, 0, cols, rows).data;
  const out = [], half = img.height / img.width;
  const gain = opts.gain || 1.5;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const px = i + Math.random(), py = j + Math.random();
    const ex = (px / cols) * 2 - 1, ey = (py / rows) * 2 - 1;
    const edge = 1 - smooth(0.34, 1.08, Math.pow(Math.abs(ex) ** 3 + Math.abs(ey) ** 3, 1 / 3) + rnd(-0.12, 0.12));
    if (edge <= 0.02) continue;
    const o = j * cols * 4 + i * 4;
    const l = (d[o] * 0.3 + d[o + 1] * 0.59 + d[o + 2] * 0.11) / 255;
    const k = [0, 1, 2].map((n) => Math.min(1, (d[o + n] / 255) * gain * edge));
    out.push(ex, -ey * half, (l - 0.45) * 0.14, k[0], k[1], k[2], Math.random(), 0, 0, 0, 0);
  }
  for (let i = 0; i < 9000; i++) {
    const l = rnd(0.3, 0.75);
    out.push(rnd(-3.4, 3.4), rnd(-1.4, 1.4) * Math.max(half, 1.2), rnd(-0.1, 0.1), l, l, l, Math.random(), 0, 0, 0, 0);
  }
  return { data: out, reach: 1.02, box: [1, half], pose: (t) => [ry(Math.sin(t * 0.17) * 0.07)] };
}

function smooth(a, b, v) {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

const SCENES = { wheels, seraph, lamb };

/* ---------- renderer ---------- */

const NOISE =
  'float h(vec2 q){vec3 p=fract(q.xyx*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}' +
  'float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}';

const VS = `
attribute vec3 p, col, lid; attribute vec2 sg;
uniform mat3 R[8]; uniform vec3 P[8];
uniform vec2 res, mid; uniform float t, age, scale, size, gam, base; uniform vec3 ink;
varying vec4 c;
${NOISE}
void main(){
  float s=sg.x; int g=int(sg.y+.5);
  vec3 q=p;
  // blink: each eye on its own clock, found from where it sits
  float tl=length(lid);
  if(tl>0.){
    vec3 home=p-lid; float ph=h(floor(home.xy*240.+.5));
    float blink=pow(max(0.,sin(t*(.45+ph*.5)+ph*40.)),60.);
    q-=lid*blink*.94;
  }
  mat3 M=R[0]; vec3 o=P[0];
  for(int i=1;i<8;i++) if(i==g){ M=R[i]; o=P[i]; }
  q=M*(q-o)+o;
  float z=q.z, persp=1./(1.-z*.22);
  vec2 xy=q.xy*persp;
  vec2 f=p.xy*1.6+s*.001;
  float ang=n(f*2.1+vec2(t*.07,-t*.05))*12.566;
  float front=smoothstep(.62,.9,n(f*1.2+vec2(-t*.11,t*.03)));
  float calm=tl>0.?.15:1.;
  xy+=vec2(cos(ang),sin(ang))*(.0025+front*front*(.012+.06*s*s))*calm;
  xy.y+=front*s*s*.05*calm;
  // arrive: grains gather in from a wide swirl
  float in_=1.-smoothstep(0.,1.,clamp(age/(1.6+s*1.6),0.,1.));
  float a=s*6.283+in_*3.;
  xy+=vec2(cos(a),sin(a))*in_*(.4+1.3*fract(s*7.3));
  vec2 px=mid+vec2(xy.x,-xy.y)*scale;
  gl_Position=vec4(px.x/res.x*2.-1.,1.-px.y/res.y*2.,0,1);
  float lum=max(col.r,max(col.g,col.b));
  gl_PointSize=size*(.6+lum*.7+front*s*.6)*persp;
  float glint=pow(max(0.,sin(t*(.8+s*1.7)+s*90.)),40.)*step(.94,fract(s*17.));
  // one ink: brightness becomes opacity, never a second colour
  float depth=clamp(.82+z*.5,.35,1.);
  float al=clamp(base+pow(lum,gam)*.95+glint*.6,0.,1.);
  c=vec4(ink,al*depth*(1.-front*.3)*step(.012,lum));
}`;

const FS =
  'precision mediump float; varying vec4 c; void main(){vec2 d=gl_PointCoord-.5;float r=length(d);if(r>.5)discard;' +
  'float a=c.a*smoothstep(.62,.28,r);gl_FragColor=vec4(c.rgb*a,a);}';

function program(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
  gl.useProgram(p);
  return p;
}

// runs draw() while the canvas is on screen; one still frame for reduced motion
function animate(cv, fit, draw) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let raf = 0, seen = false, start = 0;
  const loop = (ms) => { start = start || ms; draw(ms / 1000, (ms - start) / 1000); raf = requestAnimationFrame(loop); };
  const run = () => {
    cancelAnimationFrame(raf);
    if (still) draw(20, 20);
    else if (seen) raf = requestAnimationFrame(loop);
  };
  const ro = new ResizeObserver(() => { fit(); run(); });
  const io = new IntersectionObserver((e) => { seen = e[0].isIntersecting; run(); }, { rootMargin: '80px' });
  ro.observe(cv); io.observe(cv);
  return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); };
}

function canvas(el) {
  const cv = document.createElement('canvas');
  cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
  el.appendChild(cv);
  return cv;
}

export function mount(el, name, opts = {}) {
  const cv = canvas(el);
  const gl = cv.getContext('webgl', { antialias: false });
  let stop = () => {}, dead = false;
  const cleanup = () => {
    dead = true; stop();
    if (gl) gl.getExtension('WEBGL_lose_context')?.loseContext();
    cv.remove();
  };
  if (!gl) return cleanup;
  const prog = program(gl, VS, FS);
  if (!prog) return cleanup;

  const begin = (scene) => {
    if (dead) return;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(scene.data), gl.STATIC_DRAW);
    const count = scene.data.length / 11;
    for (const [n, size, off] of [['p', 3, 0], ['col', 3, 12], ['sg', 2, 24], ['lid', 3, 32]]) {
      const a = gl.getAttribLocation(prog, n);
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, size, gl.FLOAT, false, 44, off);
    }
    const U = (n) => gl.getUniformLocation(prog, n);
    const uR = U('R[0]'), uP = U('P[0]'), uT = U('t'), uAge = U('age');
    const piv = new Float32Array(24);
    (scene.pivots || []).forEach((v, i) => v && piv.set(v, i * 3));
    gl.uniform3fv(uP, piv);
    const painted = name === 'painting';
    gl.uniform3fv(U('ink'), opts.ink || [1, 1, 1]);
    gl.uniform1f(U('gam'), opts.gam || (painted ? 2.2 : 1));
    gl.uniform1f(U('base'), painted ? 0 : 0.18);
    const rot = new Float32Array(72);
    const fit = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      cv.width = Math.round(cv.clientWidth * dpr); cv.height = Math.round(cv.clientHeight * dpr);
      if (!cv.width || !cv.height) return;
      gl.viewport(0, 0, cv.width, cv.height);
      const [bw, bh] = scene.box || [scene.reach, scene.reach];
      const w = cv.width, h = cv.height;
      const scale = scene.box
        ? Math.min((w / 2 / bw) * 1.3, (h * 1.06) / 2 / bh)
        : (Math.min(Math.max(w, h * 0.6), h) / 2 / scene.reach) * 1.08;
      gl.uniform2f(U('res'), cv.width, cv.height);
      gl.uniform2f(U('mid'), w / 2, h * (scene.box ? 0.49 : 0.41));
      gl.uniform1f(U('scale'), scale);
      // grain size follows how big the art is on screen
      gl.uniform1f(U('size'), scene.box ? (2 * scale) / (opts.cols || 420) * 1.25 : Math.max(1.3 * dpr, scale * 0.0062));
    };
    stop = animate(cv, fit, (t, age) => {
      scene.pose(t).forEach((m, i) => rot.set(m, i * 9));
      gl.uniformMatrix3fv(uR, false, rot);
      gl.uniform1f(uT, t + 32);
      gl.uniform1f(uAge, age);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.POINTS, 0, count);
      el.classList.add('lit');
    });
  };

  if (name === 'painting') {
    const img = new Image();
    img.onload = () => begin(painting(img, opts));
    img.src = opts.src;
  } else begin(SCENES[name]());
  return cleanup;
}

// a floor of drifting grain, computed per pixel so it never tiles
export function ground(el, base, lo, hi) {
  const cv = canvas(el);
  const gl = cv.getContext('webgl', { antialias: false });
  if (!gl) return () => cv.remove();
  const v3 = (c) => `vec3(${c.map((n) => n.toFixed(3)).join(',')})`;
  const fs = `precision highp float; uniform float t, cell;
  vec3 h3(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yzz)*q.zyx);}
  vec3 sheet(vec3 col, vec2 px, float ang, float sp, float ph){
    vec2 w=vec2(sin(px.y*.0061+t*.21+ph)+sin(px.x*.0037-t*.13+ph*2.), sin(px.x*.0053-t*.17+ph)+sin(px.y*.0043+t*.11+ph*3.));
    float c=cos(ang), s=sin(ang);
    vec2 g=mat2(c,s,-s,c)*(px+w*cell*6.+vec2(t*sp,-t*sp*.6)*cell)/cell;
    vec3 r=h3(floor(g)+ph*17.), r2=h3(floor(g)+ph*17.+41.);
    float d=length(fract(g)-.3-.4*r.xy), rad=.46+.16*r.z;
    return mix(col,mix(${v3(lo)},${v3(hi)},r2.x),smoothstep(rad+.14,rad-.14,d));
  }
  void main(){ vec2 px=gl_FragCoord.xy; vec3 col=${v3(base)};
    col=sheet(col,px,.62,.55,1.); col=sheet(col,px,-.41,-.35,2.); col=sheet(col,px,1.13,.22,3.);
    gl_FragColor=vec4(col,1.); }`;
  const prog = program(gl, 'attribute vec2 p; void main(){gl_Position=vec4(p,0,1);}', fs);
  if (!prog) return () => cv.remove();
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(a);
  gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const T = gl.getUniformLocation(prog, 't'), C = gl.getUniformLocation(prog, 'cell');
  const stop = animate(cv, () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(cv.clientWidth * dpr); cv.height = Math.round(cv.clientHeight * dpr);
    gl.viewport(0, 0, cv.width, cv.height);
    gl.uniform1f(C, 1.35 * dpr);
  }, (t) => { gl.uniform1f(T, t); gl.drawArrays(gl.TRIANGLES, 0, 3); });
  return () => { stop(); gl.getExtension('WEBGL_lose_context')?.loseContext(); cv.remove(); };
}
