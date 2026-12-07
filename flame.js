/* ともしび — realistic flame renderer (WebGL, procedural noise)
   FLAME_FS is shared with the 3D world. Flame.strip() renders a seamless looping
   sprite strip that CSS animates with steps(), so every flame in the UI is the
   same real-time-looking fire without running WebGL per element. */
(function (G) {
  'use strict';
  const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.0-2.0*f);
 return mix(mix(h21(i),h21(i+vec2(1,0)),u.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),u.x),u.y);}
float fbm(vec2 p){float v=0.0,a=0.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<5;i++){v+=a*vnoise(p);p=m*p;a*=0.5;}return v;}
`;
  // uv: 0..1 (y up). uT: loop phase 0..1. Output: premultiplied rgba.
  const FLAME_FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vUv;
uniform float uT;      // loop phase 0..1
uniform float uSeed;
uniform vec3 uCore, uMid, uEdge, uBase;
uniform float uFace;   // 0 none, 1 face
uniform float uAlpha;
${NOISE}
vec4 flame(vec2 uv, float t){
  vec2 q=uv-vec2(0.5,0.13);
  float y=max(q.y,0.0);
  float n=fbm(vec2(q.x*3.2+uSeed, q.y*2.6-t*2.4));
  float n2=fbm(vec2(q.x*7.0-uSeed*1.7, q.y*6.0-t*4.3));
  float sway=(n-0.5)*0.42*smoothstep(0.0,0.75,y)+(n2-0.5)*0.12*y;
  q.x+=sway;
  float w=0.25*(1.0-smoothstep(0.0,0.82,y))*(0.62+0.9*smoothstep(-0.12,0.16,q.y));
  float body=1.0-abs(q.x)/max(w,0.001);
  body+=(n2-0.5)*0.85*smoothstep(0.05,0.7,y)-0.22*smoothstep(0.45,0.9,y);
  float bottom=smoothstep(-0.13,-0.02,q.y);
  float i=clamp(body,0.0,1.0)*bottom;
  float tongues=smoothstep(0.35,0.95,n2+0.25*y)*smoothstep(0.25,0.7,y)*smoothstep(0.0,0.25,body+0.25);
  i=max(i,tongues*0.7*(1.0-smoothstep(0.7,1.0,y)));
  vec3 col=mix(uEdge,uMid,smoothstep(0.05,0.45,i));
  col=mix(col,uCore,smoothstep(0.55,0.95,i));
  col=mix(col,vec3(1.0),smoothstep(0.88,1.0,i)*0.75);
  float baseGlow=smoothstep(0.12,0.0,abs(q.y+0.02))*smoothstep(0.2,0.0,abs(q.x));
  col=mix(col,uBase,baseGlow*0.28*smoothstep(0.2,0.6,i));
  float a=smoothstep(0.0,0.22,i);
  return vec4(col*a,a);
}
float ellipse(vec2 p,vec2 c,vec2 r){vec2 d=(p-c)/r;return 1.0-smoothstep(0.82,1.0,length(d));}
void main(){
  vec2 uv=vUv;
  float T=1.6;
  vec4 a=flame(uv,uT*T), b=flame(uv,uT*T-T);
  vec4 f=mix(a,b,smoothstep(0.0,1.0,uT));
  // soft halo
  vec2 hq=(uv-vec2(0.5,0.34))*vec2(1.25,1.0);
  float halo=exp(-dot(hq,hq)*14.0)*0.42;
  vec3 hc=mix(uEdge,uMid,0.55);
  f.rgb+=hc*halo*(1.0-f.a);
  f.a+=halo*(1.0-f.a)*0.3;
  if(uFace>0.5){
    float sw=(fbm(vec2(uSeed,uT*T*1.3))-0.5)*0.03;
    vec2 e=vec2(0.5+sw,0.33);
    float blink=1.0-0.88*smoothstep(0.86,0.9,uT)*(1.0-smoothstep(0.92,0.96,uT));
    vec2 er=vec2(0.042,0.056*blink);
    float L=ellipse(uv,e-vec2(0.075,0.0),er), R=ellipse(uv,e+vec2(0.075,0.0),er);
    float eyes=max(L,R);
    vec3 ink=vec3(0.16,0.06,0.03);
    f.rgb=mix(f.rgb,ink*f.a,eyes*0.96);
    float hl=max(ellipse(uv,e-vec2(0.086,-0.022),vec2(0.014,0.016*blink)),ellipse(uv,e+vec2(0.064,0.022),vec2(0.014,0.016*blink)));
    f.rgb=mix(f.rgb,vec3(f.a),hl*0.95);
    vec2 m=(uv-(e+vec2(0.0,-0.072)))/vec2(0.032,0.02);
    float mouth=(1.0-smoothstep(0.75,1.0,length(m)))*step(m.y,0.15);
    f.rgb=mix(f.rgb,vec3(0.5,0.12,0.06)*f.a,mouth*0.85);
  }
  gl_FragColor=f*uAlpha;
}`;
  const QUAD_VS = `attribute vec2 p;varying vec2 vUv;void main(){vUv=p*0.5+0.5;gl_Position=vec4(p,0.0,1.0);}`;

  // Color palettes: core, mid, edge, base (base = blue/violet foot for realism)
  const PAL = {
    tomoshibi: { name: 'ともしび', core: [1.0, 0.93, 0.62], mid: [1.0, 0.58, 0.12], edge: [0.93, 0.18, 0.05], base: [0.35, 0.45, 1.0], ui: '#FF7A1A' },
    aobi:      { name: 'あおび',   core: [0.86, 0.97, 1.0], mid: [0.32, 0.64, 1.0], edge: [0.18, 0.2, 0.9], base: [0.6, 0.4, 1.0], ui: '#3D7BFF' },
    sakura:    { name: 'さくら',   core: [1.0, 0.9, 0.96], mid: [1.0, 0.42, 0.72], edge: [0.72, 0.12, 0.6], base: [0.5, 0.4, 1.0], ui: '#FF4FA3' },
    tsuki:     { name: '月あかり', core: [1.0, 1.0, 1.0], mid: [0.78, 0.84, 1.0], edge: [0.5, 0.45, 0.95], base: [0.4, 0.6, 1.0], ui: '#8C8CFF' },
    wakaba:    { name: 'わかば',   core: [0.93, 1.0, 0.8], mid: [0.35, 0.92, 0.45], edge: [0.05, 0.6, 0.45], base: [0.3, 0.6, 1.0], ui: '#1FC77A' },
  };

  let gl = null, cvs = null, prog = null, U = {};
  function init() {
    if (gl) return true;
    cvs = document.createElement('canvas');
    gl = cvs.getContext('webgl', { premultipliedAlpha: true, preserveDrawingBuffer: true, alpha: true, antialias: false });
    if (!gl) return false;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, QUAD_VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FLAME_FS));
    gl.linkProgram(prog); gl.useProgram(prog);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    ['uT', 'uSeed', 'uCore', 'uMid', 'uEdge', 'uBase', 'uFace', 'uAlpha'].forEach(n => U[n] = gl.getUniformLocation(prog, n));
    return true;
  }
  const cache = {};
  /** Render a looping strip. Returns {url, w, h, n} (url is a blob/object URL or data URL). */
  function strip(color = 'tomoshibi', w = 120, face = true, n = 24) {
    const key = [color, w, face, n].join('|');
    if (cache[key]) return cache[key];
    const h = Math.round(w * 1.25);
    const out = document.createElement('canvas'); out.width = w * n; out.height = h;
    const c2 = out.getContext('2d');
    const P = PAL[color] || PAL.tomoshibi;
    if (init()) {
      cvs.width = w; cvs.height = h; gl.viewport(0, 0, w, h);
      gl.uniform3fv(U.uCore, P.core); gl.uniform3fv(U.uMid, P.mid); gl.uniform3fv(U.uEdge, P.edge); gl.uniform3fv(U.uBase, P.base);
      gl.uniform1f(U.uFace, face ? 1 : 0); gl.uniform1f(U.uSeed, 3.7); gl.uniform1f(U.uAlpha, 1);
      for (let i = 0; i < n; i++) {
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform1f(U.uT, i / n); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        c2.drawImage(cvs, i * w, 0);
      }
    } else { // no WebGL: simple gradient drop
      for (let i = 0; i < n; i++) { const g = c2.createRadialGradient(i * w + w / 2, h * .6, 2, i * w + w / 2, h * .55, w * .45); g.addColorStop(0, '#fff6c8'); g.addColorStop(.5, P.ui); g.addColorStop(1, 'rgba(0,0,0,0)'); c2.fillStyle = g; c2.fillRect(i * w, 0, w, h); }
    }
    const res = { url: out.toDataURL('image/png'), w, h, n };
    cache[key] = res;
    return res;
  }
  /** Make a DOM element that shows an animated flame (CSS steps). size = css px width. */
  function el(color = 'tomoshibi', size = 64, face = true, opts = {}) {
    const need = size * Math.min(2, G.devicePixelRatio || 1), tier = need <= 64 ? 64 : need <= 128 ? 128 : 256;
    const res = strip(color, tier, face);
    const d = document.createElement('i');
    d.className = 'flame' + (opts.cls ? ' ' + opts.cls : '');
    d.style.cssText = `--fw:${size}px;--fh:${size * 1.25}px;--fn:${res.n};background-image:url(${res.url});animation-delay:${-(opts.delay ?? Math.random()) }s`;
    return d;
  }
  G.Flame = { FLAME_FS, QUAD_VS, NOISE, PAL, strip, el };
})(window);
