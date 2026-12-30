// Ground made of drifting grain (WebGL), ported from zygur.com. Every pixel is computed from
// screen position, so there is no tile or wrap point that could show as a seam.
// The flat CSS colour stays as the fallback.
export function ground(host) {
  var cv = document.createElement('canvas');
  cv.style.cssText = 'display:block;width:100%;height:100%';
  cv.setAttribute('aria-hidden', 'true');
  var gl = cv.getContext('webgl', { antialias: false });
  if (!gl) return function () {};
  var FS = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH',
    'precision highp float;',
    '#else',
    'precision mediump float;',
    '#endif',
    'uniform float t, cell;',
    // sine-free hash: stays random at large coordinates
    'vec3 h3(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yzz)*q.zyx);}',
    'float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);',
    ' return mix(mix(h3(i).x,h3(i+vec2(1,0)).x,f.x),mix(h3(i+vec2(0,1)).x,h3(i+vec2(1,1)).x,f.x),f.y);}',
    // one sheet of grains: turned so the grid never lines up, bent by a slow flow
    'vec3 sheet(vec3 col, vec2 px, float ang, float sp, float ph){',
    ' vec2 w=vec2(sin(px.y*.0061+t*.55+ph)+sin(px.x*.0037-t*.34+ph*2.)+.5*sin((px.x+px.y)*.0113+t*.7),',
    '             sin(px.x*.0053-t*.43+ph)+sin(px.y*.0043+t*.29+ph*3.)+.5*sin((px.x-px.y)*.0097-t*.6));',
    ' float c=cos(ang), s=sin(ang);',
    ' vec2 g=mat2(c,s,-s,c)*(px+w*cell*6.+vec2(t*sp,-t*sp*.6)*cell)/cell;',
    ' vec3 r=h3(floor(g)+ph*17.), r2=h3(floor(g)+ph*17.+41.);',
    ' float d=length(fract(g)-.3-.4*r.xy);',
    ' float rad=.46+.16*r.z;',
    ' vec3 dot_=mix(vec3(.008,.028,.100),vec3(.085,.170,.385),r2.x*r2.x);',
    ' return mix(col,dot_,smoothstep(rad+.14,rad-.14,d));',
    '}',
    'void main(){',
    ' vec2 px=gl_FragCoord.xy;',
    ' vec3 col=vec3(.030,.068,.189);',
    ' col=sheet(col,px,.62,3.2,1.);',
    ' col=sheet(col,px,-.41,-2.4,2.);',
    ' col=sheet(col,px,1.13,1.6,3.);',
    // the same kind of travelling swell that lifts the white grains, kept faint
    ' float swell=smoothstep(.35,.85,n(px/(cell*100.)+vec2(-t*.22,t*.07)));',
    ' col*=.86+.42*swell;',
    ' gl_FragColor=vec4(col,1.);',
    '}'
  ].join('\n');
  function shader(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
  var prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, 'attribute vec2 p; void main(){gl_Position=vec4(p,0,1);}'));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return function () {};
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var at = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(at);
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  var T = gl.getUniformLocation(prog, 't'), C = gl.getUniformLocation(prog, 'cell');
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, raf = 0;
  // no graphics chip: draw one still frame, a moving one would lock up the page
  reduce = reduce || (function (d) { return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(gl.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); })(gl.getExtension('WEBGL_debug_renderer_info'));
  function draw(ms) { gl.uniform1f(T, ms / 1000); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  function loop(ms) { draw(ms); raf = requestAnimationFrame(loop); }
  function fit() {
    var dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(cv.clientWidth * dpr); cv.height = Math.round(cv.clientHeight * dpr);
    if (!cv.width || !cv.height) return;
    gl.viewport(0, 0, cv.width, cv.height);
    gl.uniform1f(C, 2.2 * dpr);
    cancelAnimationFrame(raf);
    if (reduce) draw(0); else raf = requestAnimationFrame(loop);
  }
  cv.addEventListener('webglcontextlost', function () { cancelAnimationFrame(raf); cv.remove(); });
  host.appendChild(cv);
  var size = new ResizeObserver(fit);
  size.observe(cv);
  return function () { cancelAnimationFrame(raf); size.disconnect(); gl.getExtension('WEBGL_lose_context')?.loseContext(); cv.remove(); };
}
