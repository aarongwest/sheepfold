// Full-page particle scene: a painted scene rebuilt as drifting gold grains (WebGL),
// the same engine as zygur.com's hero.
// mount(host, {wide: {src}, tall: {src}}) returns a cleanup.

const VS = `
attribute vec4 p; // u, v, luminance, seed
uniform vec2 res, img, off; uniform float t, size;
varying vec4 c;
float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);
 return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){
 float l=p.z, s=p.w;
 vec2 uv=p.xy, q=p.xy*vec2(1.78,1.);
 // slow flow field; a travelling front lifts grains off and lets them settle back
 float ang=n(q*3.2+vec2(t*.07,-t*.05))*12.566;
 float front=smoothstep(.56,.86,n(q*1.7+vec2(-t*.11,t*.03)));
 vec2 flow=vec2(cos(ang),sin(ang));
 float drift=.0015+front*front*(.02+.07*s*s);
 vec2 px=off+uv*img+flow*drift*img.y;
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

export function mount(host, art) {
  const cv = canvas(host);
  const gl = cv.getContext('webgl', { antialias: false });
  const prog = gl && program(gl, VS, FS);
  if (!prog) return () => cv.remove();
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const U = {};
  for (const k of ['res', 'img', 'off', 't', 'size']) U[k] = gl.getUniformLocation(prog, k);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 16, 0);
  let count = 0, cols = 0, cur = null, stop = null, gone = false;
  const pics = {};

  // one grain per ~2 device px
  function sample(pic, n) {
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
      out.push(px / n, py / rows, Math.min(l, 1), Math.random());
    }
    count = out.length / 4;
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
      sample(pic, n);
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
  wide: { src: 'images/scene/wide.jpg' },
  tall: { src: 'images/scene/tall.jpg' },
};
