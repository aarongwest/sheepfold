// Full-page particle scene: a painted scene rebuilt as drifting gold grains (WebGL),
// the same engine as zygur.com's hero.
// mount(host, {wide: {src, parts}, tall: {src, parts}}) returns a cleanup.
// A part is an outline in art pixels whose grains move together: kind 1 rock about c (amp rad),
// 2 bob (amp px), 3 drift sideways (amp px), 4 breathe about c, 5 turn round the ellipse ab/tilt at c.

const VS = `
attribute vec4 p; // u, v, luminance, seed
attribute float m; // 0 still, else the part it belongs to
uniform vec4 A[16], B[16]; // cx, cy, kind, amp / speed, a, b, tilt
uniform vec2 art;
uniform vec2 res, img, off; uniform float t, size;
varying vec4 c;
float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);
 return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
vec2 rot(vec2 v,float a){return vec2(cos(a)*v.x-sin(a)*v.y,sin(a)*v.x+cos(a)*v.y);}
vec2 move(vec2 q){
 if(m<.5) return q;
 int i=int(m+.5); vec4 a=A[i], b=B[i];
 vec2 d=q-a.xy; float w=sin(t*b.x+m*2.);
 if(a.z<1.5) return a.xy+rot(d,a.w*w);
 if(a.z<2.5) return q+vec2(0,a.w*w);
 if(a.z<3.5) return q+vec2(a.w*w,0);
 if(a.z<4.5) return a.xy+d*(1.+a.w*w);
 return a.xy+rot(rot(rot(d,-b.w)/b.yz,t*b.x)*b.yz,b.w);
}
void main(){
 float l=p.z, s=p.w;
 vec2 uv=p.xy, q=p.xy*vec2(1.78,1.);
 // slow flow field; a travelling front lifts grains off and lets them settle back
 float ang=n(q*3.2+vec2(t*.07,-t*.05))*12.566;
 float front=smoothstep(.56,.86,n(q*1.7+vec2(-t*.11,t*.03)));
 vec2 flow=vec2(cos(ang),sin(ang));
 float drift=.0015+front*front*(.02+.07*s*s);
 vec2 px=off+move(uv*art)/art*img+flow*drift*img.y;
 px.x+=sin(t*.23)*(l-.45)*img.y*.018;
 px.y-=front*s*s*img.y*.025;
 gl_Position=vec4(px.x/res.x*2.-1.,1.-px.y/res.y*2.,0,1);
 gl_PointSize=size*(.55+l*.75+front*s*.5);
 // gold dust: bronze shadows to champagne lights, silver flecks, sparkles
 vec3 k=mix(vec3(.30,.18,.07),vec3(.84,.63,.31),smoothstep(.17,.7,l));
 k=mix(k,vec3(1.,.91,.70),smoothstep(.62,.98,l));
 k*=.55+.9*h(vec2(s,l));
 k=mix(k,vec3(.88,.92,1.)*(.4+l*.75),step(.88,fract(s*53.1)));
 float spark=pow(max(0.,sin(t*(1.2+s*2.6)+s*90.)),18.)*step(.88,fract(s*17.));
 k+=spark*vec3(.95,.9,.78);
 gl_PointSize*=(.75+.5*fract(s*11.3))*(1.+spark*1.4);
 c=vec4(k,clamp(.3+l*.85+spark,0.,1.)*(1.-front*.3)*(1.-smoothstep(.56,.98,px.y/res.y)));
}`;

const FS = `precision mediump float; varying vec4 c; void main(){ vec2 d=gl_PointCoord-.5; float r=length(d); if(r>.5) discard;
 float lit=1.+max(0.,.35-length(d+vec2(.14,.16)))*1.3; float a=c.a*smoothstep(.65,.3,r); gl_FragColor=vec4(min(c.rgb*lit,1.)*a,a); }`;

function canvas(el) {
  const cv = document.createElement('canvas');
  cv.setAttribute('aria-hidden', 'true');
  el.appendChild(cv);
  return cv;
}

function program(gl, vs, fs) {
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(prog)); return null; }
  gl.useProgram(prog);
  return prog;
}

// is (x, y) inside the flat polygon [x0, y0, x1, y1, ...]
function inside(p, x, y) {
  let hit = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    if ((p[i + 1] > y) !== (p[j + 1] > y) && x < (p[j] - p[i]) * (y - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) hit = !hit;
  }
  return hit;
}

// draws while on screen; one still frame for reduced motion
let lowRes = false; // set when there is no graphics chip

function animate(cv, fit, draw) {
  const gl = cv.getContext('webgl');
  // no graphics chip: draw one still frame, a moving one would lock up the page
  const soft = (!!gl && (function (d) { return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(gl.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); })(gl.getExtension('WEBGL_debug_renderer_info')));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches || soft;
  let drawn = '';
  lowRes = soft;
  let raf = 0, seen = true;
  const loop = (ms) => { draw(ms / 1000 + 32); raf = requestAnimationFrame(loop); };
  const run = () => {
    cancelAnimationFrame(raf);
    const box = cv.clientWidth + 'x' + cv.clientHeight;
    if (soft && box === drawn) return; // each frame costs seconds here
    drawn = box;
    fit();
    if (reduce) draw(52);
    else if (seen) raf = requestAnimationFrame(loop);
  };
  const size = new ResizeObserver(run), view = new IntersectionObserver((e) => { seen = e[0].isIntersecting; run(); });
  size.observe(cv); view.observe(cv);
  run();
  return () => { cancelAnimationFrame(raf); size.disconnect(); view.disconnect(); };
}

export function mount(host, art) {
  const cv = canvas(host);
  const gl = cv.getContext('webgl', { antialias: false });
  const prog = gl && program(gl, VS, FS);
  if (!prog) return () => cv.remove();
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const U = {};
  for (const k of ['res', 'img', 'off', 't', 'size', 'art', 'A', 'B']) U[k] = gl.getUniformLocation(prog, k);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 20, 0);
  const locM = gl.getAttribLocation(prog, 'm');
  gl.enableVertexAttribArray(locM);
  gl.vertexAttribPointer(locM, 1, gl.FLOAT, false, 20, 16);
  let count = 0, cols = 0, cur = null, stop = null, gone = false;
  const pics = {};

  // one grain per ~2 device px
  function sample(pic, n, parts) {
    const A = new Float32Array(64), B = new Float32Array(64);
    parts.forEach((q, k) => {
      A.set([...q.c, q.kind, q.amp], k * 4 + 4);
      B.set([q.speed, ...(q.ab || [1, 1]), q.tilt || 0], k * 4 + 4);
    });
    gl.uniform4fv(U.A, A);
    gl.uniform4fv(U.B, B);
    gl.uniform2f(U.art, pic.width, pic.height);
    cols = n;
    const rows = Math.round(n * pic.height / pic.width);
    const c = document.createElement('canvas');
    c.width = n; c.height = rows;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(pic, 0, 0, n, rows);
    const d = x.getImageData(0, 0, n, rows).data, out = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) {
      const o = (j * n + i) * 4, l = (d[o] * 0.3 + d[o + 1] * 0.59 + d[o + 2] * 0.11) / 215;
      if (l < 0.17 || (l < 0.3 && Math.random() > 0.5)) continue; // ground stays empty
      const px = i + Math.random(), py = j + Math.random();
      const ax = px / n * pic.width, ay = py / rows * pic.height;
      out.push(px / n, py / rows, Math.min(l, 1), Math.random(), parts.findIndex((q) => inside(q.poly, ax, ay)) + 1);
    }
    count = out.length / 5;
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.STATIC_DRAW);
  }

  function load(src) {
    if (!pics[src]) { const im = new Image(); im.onload = () => { if (!gone) fit(); }; im.src = src; pics[src] = im; }
    return pics[src];
  }

  function fit() { // cover, top
    const dpr = lowRes ? 1 : Math.min(devicePixelRatio || 1, 2);
    const w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
    if (!w || !h) return;
    const view = w / h < 0.85 ? art.tall : art.wide, pic = load(view.src);
    if (!pic.complete || !pic.width) return;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    gl.viewport(0, 0, w, h);
    const k = Math.max(w / pic.width, h / pic.height), iw = pic.width * k, ih = pic.height * k;
    const n = Math.round(Math.max(500, Math.min(iw / 2.1, 1500)));
    if (view !== cur || Math.abs(n - cols) > cols * 0.1) {
      cur = view;
      sample(pic, n, view.parts || []);
    }
    gl.uniform2f(U.res, w, h);
    gl.uniform2f(U.img, iw, ih);
    gl.uniform2f(U.off, (w - iw) * 0.5, 0);
    gl.uniform1f(U.size, iw / cols * 1.1);
  }

  stop = animate(cv, fit, (t) => {
    gl.uniform1f(U.t, t);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (count) gl.drawArrays(gl.POINTS, 0, count);
  });
  return () => { gone = true; stop(); gl.getExtension('WEBGL_lose_context')?.loseContext(); cv.remove(); };
}

export const scene = {
  wide: {
    src: 'images/scene/wide.webp',
    parts: [
      {kind:3,c:[300,105],amp:22,speed:0.35,poly:[177,35,423,35,423,176,177,176]},
      {kind:2,c:[235,335],amp:18,speed:0.7,poly:[67,164,403,164,403,507,67,507]},
      {kind:2,c:[1340,340],amp:18,speed:1.0,poly:[1232,244,1448,244,1448,437,1232,437]},
      {kind:1,c:[1435,500],amp:0.13,speed:0.5,poly:[1332,443,1538,443,1538,557,1332,557]},
      {kind:4,c:[1420,115],amp:0.22,speed:1.1,poly:[1335,15,1500,15,1500,215,1335,215]},
      {kind:1,c:[130,900],amp:0.04,speed:0.6,poly:[5,722,295,722,295,924,5,924]},
      {kind:1,c:[430,905],amp:-0.035,speed:0.47,poly:[292,708,588,708,588,924,292,924]},
      {kind:1,c:[660,490],amp:0.03,speed:0.41,poly:[532,288,755,288,755,500,532,500]},
      {kind:3,c:[1500,760],amp:-18,speed:0.19,poly:[1340,590,1660,590,1660,924,1340,924]},
    ],
  },
  tall: {
    src: 'images/scene/tall.webp',
    parts: [
      {kind:3,c:[320,95],amp:18,speed:0.35,poly:[212,33,428,33,428,158,212,158]},
      {kind:2,c:[140,720],amp:14,speed:0.7,poly:[22,600,258,600,258,841,22,841]},
      {kind:2,c:[690,285],amp:14,speed:1.0,poly:[612,215,768,215,768,355,612,355]},
      {kind:4,c:[725,153],amp:0.22,speed:1.1,poly:[640,40,812,40,812,280,640,280]},
      {kind:1,c:[50,1320],amp:0.045,speed:0.6,poly:[0,1160,185,1160,185,1300,0,1300]},
      {kind:1,c:[110,1470],amp:-0.035,speed:0.47,poly:[80,1305,310,1305,310,1475,80,1475]},
      {kind:1,c:[320,520],amp:0.035,speed:0.41,poly:[200,395,310,395,310,520,200,520]},
      {kind:1,c:[590,510],amp:-0.03,speed:0.53,poly:[500,375,690,375,690,500,500,500]},
      {kind:3,c:[720,1420],amp:-16,speed:0.19,poly:[600,1270,840,1270,840,1576,600,1576]},
    ],
  },
};
