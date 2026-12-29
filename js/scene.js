// Full-page particle scene: a painted scene rebuilt as drifting white grains (WebGL),
// the same engine as zygur.com's hero, with named parts of the picture moving.
// mount(host, {wide: {src, parts}, tall: {src, parts}}) returns a cleanup.

// motions
const SPIN = 1, ANGEL = 2, CLOUD = 3, STAR = 4, ROCK = 5, TURN = 6, FLOCK = 7, BREATHE = 8;

const VS = `
attribute vec4 p; // u, v, luminance, seed
attribute float m; // which part the grain belongs to, 0 = still
uniform vec4 uP[14]; // centre x,y, size, motion
uniform float uW[14]; // speed or half width
uniform vec2 res, img, off, art; uniform float t, size;
varying vec4 c;
float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);
 return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){
 float l=p.z, s=p.w, T=t-32., glow=0.;
 vec2 a=p.xy*art;
 int i=int(m+.5);
 if(i>0){
  vec4 P=uP[i]; float w=uW[i], k=P.w; vec2 d=a-P.xy;
  if(k<1.5){ float g=T*w*.5, cg=cos(g), sg=sin(g); a=P.xy+vec2(cg*d.x-sg*d.y, sg*d.x+cg*d.y); }
  else if(k<2.5){ float wing=clamp((abs(d.x)-w)/220.,0.,1.);
   a.y+=13.*sin(T*.55)+wing*wing*30.*sin(T*.6); a.x+=5.*sin(T*.27)-sign(d.x)*wing*wing*9.*(1.-cos(T*.6)); }
  else if(k<3.5){ a.x+=w*sin(T*.13+a.y*.012); a.y+=w*.3*sin(T*.19+a.x*.008); }
  else if(k<4.5){ float q=sin(T*1.1+w); a=P.xy+d*(1.+.09*q); glow=max(0.,q)*.45; }
  else if(k<5.5){ vec2 e=d/P.z; float cl=sqrt(max(.0004,1.-e.y*e.y));
   float lon=asin(clamp(e.x/cl,-1.,1.))+w*sin(T*.22); a.x=P.x+P.z*cl*sin(lon); }
  else if(k<6.5){ vec2 e=d/P.z; float dome=max(0.,1.-dot(e,e)), turn=.5-.5*cos(T*.3); a+=vec2(-1.,.4)*w*dome*turn; }
  else if(k<7.5){ float q=floor(a.x/110.)*2.3+floor(a.y/90.); a.y+=w*sin(T*.9+q); a.x+=w*.5*sin(T*.4+q); }
  else { a=P.xy+d*(1.+w*sin(T*1.1)); }
 }
 vec2 uv=a/art, q=p.xy*vec2(1.78,1.);
 float ang=n(q*3.2+vec2(t*.025,-t*.018))*12.566;
 float front=0.;
 vec2 flow=vec2(cos(ang),sin(ang));
 float drift=.001;
 vec2 px=off+uv*img+flow*drift*img.y;
 px.x+=sin(t*.23)*(l-.45)*img.y*.018;
 px.y-=front*s*s*img.y*.025;
 gl_Position=vec4(px.x/res.x*2.-1.,1.-px.y/res.y*2.,0,1);
 float spark=pow(max(0.,sin(t*(.35+s*.4)+s*90.)),6.)*step(.95,fract(s*17.))*.4;
 gl_PointSize=max(2.5,size*(.7+l*.65)*(.85+.3*fract(s*11.3))*(1.+spark*.5+glow*.4));
 float a0=clamp((.16+l*.95)*(.6+.8*h(vec2(s,l)))+spark+glow,0.,1.);
 vec3 k=mix(vec3(.45,.29,.11),vec3(.89,.72,.40),smoothstep(.17,.7,l));
 k=mix(k,vec3(1.,.91,.70),smoothstep(.62,.98,l));
 k*=.7+.6*h(vec2(s,l));
 k=mix(k,vec3(.88,.92,1.)*(.5+l*.7),step(.88,fract(s*53.1)));
 k+=spark*vec3(.95,.9,.78);
 c=vec4(min(k,1.),a0*.9*(1.-smoothstep(.56,.98,px.y/res.y)));
}`;

const FS = `precision mediump float; varying vec4 c; void main(){ vec2 d=gl_PointCoord-.5; float r=length(d); if(r>.5) discard;
 float a=c.a*smoothstep(.5,.15,r); gl_FragColor=vec4(c.rgb*a,a); }`;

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

// draws while on screen; one still frame for reduced motion
function animate(cv, fit, draw) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let raf = 0, seen = true;
  const loop = (ms) => { draw(ms / 1000 + 32); raf = requestAnimationFrame(loop); };
  const run = () => {
    cancelAnimationFrame(raf);
    fit();
    if (reduce) draw(52);
    else if (seen) raf = requestAnimationFrame(loop);
  };
  const size = new ResizeObserver(run), view = new IntersectionObserver((e) => { seen = e[0].isIntersecting; run(); });
  size.observe(cv); view.observe(cv);
  run();
  return () => { cancelAnimationFrame(raf); size.disconnect(); view.disconnect(); };
}

// a part is {c:[x,y], r:radius | [inner,outer] | box:[x0,y0,x1,y1] | el:[rx,ry], move, w}; first match wins
function partOf(parts, x, y) {
  for (let k = 0; k < parts.length; k++) {
    const q = parts[k];
    if (q.box) { if (x >= q.box[0] && x <= q.box[2] && y >= q.box[1] && y <= q.box[3]) return k + 1; continue; }
    if (q.el) { if (Math.hypot((x - q.c[0]) / q.el[0], (y - q.c[1]) / q.el[1]) < 1) return k + 1; continue; }
    const d = Math.hypot(x - q.c[0], y - q.c[1]);
    if (Array.isArray(q.r) ? d >= q.r[0] && d < q.r[1] : d < q.r) return k + 1;
  }
  return 0;
}

export function mount(host, art) {
  const cv = canvas(host);
  const gl = cv.getContext('webgl', { antialias: false });
  const prog = gl && program(gl, VS, FS);
  if (!prog) return () => cv.remove();
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const U = {};
  for (const k of ['uP', 'uW', 'res', 'img', 'off', 'art', 't', 'size']) U[k] = gl.getUniformLocation(prog, k);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  for (const [name, len, at] of [['p', 4, 0], ['m', 1, 16]]) {
    const loc = gl.getAttribLocation(prog, name);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, len, gl.FLOAT, false, 20, at);
  }
  let count = 0, cols = 0, cur = null, stop = null, gone = false;
  const pics = {};

  // one grain per ~2 device px
  function sample(pic, parts, n) {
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
      out.push(px / n, py / rows, Math.min(l, 1), Math.random(), partOf(parts, px / n * pic.width, py / rows * pic.height));
    }
    count = out.length / 5;
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.STATIC_DRAW);
  }

  function load(src) {
    if (!pics[src]) { const im = new Image(); im.onload = () => { if (!gone) fit(); }; im.src = src; pics[src] = im; }
    return pics[src];
  }

  function fit() { // cover, top
    const dpr = Math.min(devicePixelRatio || 1, 2);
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
      sample(pic, view.parts, n);
      const P = new Float32Array(56), W = new Float32Array(14);
      view.parts.forEach((q, i) => {
        const at = q.c || [0, 0];
        P.set([at[0], at[1], Array.isArray(q.r) ? q.r[1] : q.r || 1, q.move], (i + 1) * 4);
        W[i + 1] = q.w;
      });
      gl.uniform4fv(U.uP, P);
      gl.uniform1fv(U.uW, W);
      gl.uniform2f(U.art, pic.width, pic.height);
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
  wide: { src: 'images/scene/wide.jpg', parts: [
      {c: [1142, 150], r: 85, move: STAR, w: 0},
      {c: [840, 420], r: 150, move: TURN, w: 18},
      {c: [871, 230], r: 122, move: ROCK, w: .13},
      {box: [612, 325, 1045, 924], move: 0, w: 0},
      {c: [95, 370], el: [120, 200], move: CLOUD, w: 4},
      {box: [0, 610, 1660, 924], move: FLOCK, w: 6},
      {box: [0, 0, 1660, 450], move: CLOUD, w: 14},
    ] },
  tall: { src: 'images/scene/tall.jpg', parts: [
      {c: [387, 150], r: 95, move: STAR, w: 0},
      {c: [515, 760], r: 95, move: BREATHE, w: .02},
      {c: [420, 780], r: 125, move: TURN, w: 16},
      {c: [200, 92], r: 79, move: ROCK, w: .3},
      {box: [260, 665, 640, 1330], move: 0, w: 0},
      {c: [730, 710], el: [110, 170], move: CLOUD, w: 4},
      {box: [0, 1100, 840, 1576], move: FLOCK, w: 6},
      {box: [0, 60, 840, 600], move: CLOUD, w: 14},
    ] },
};
