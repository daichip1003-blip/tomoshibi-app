/* ともしび — ともしびワールド (光の層)
   A small WebGL engine: glossy lit meshes, sky, ground, fog, blob shadows,
   live procedural flames, glitter. Navigation is app-like: drag to look around,
   pinch to zoom, tap a plaza to fly there. Labels are crisp HTML. */
(function (G) {
  'use strict';
  // ---------- math (column-major) ----------
  const V3 = {
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
    lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  };
  const M4 = {
    mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
    persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2), nf = 1 / (n - f); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) * nf, -1, 0, 0, 2 * f * n * nf, 0]); },
    lookAt(e, c, u) { const z = V3.norm(V3.sub(e, c)), x = V3.norm(V3.cross(u, z)), y = V3.cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V3.dot(x, e), -V3.dot(y, e), -V3.dot(z, e), 1]); },
    compose(p, s, r) { // T * Ry * Rx * Rz * S
      const [rx, ry, rz] = r || [0, 0, 0];
      const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
      // R = Ry*Rx*Rz
      const m00 = cy * cz + sy * sx * sz, m01 = -cy * sz + sy * sx * cz, m02 = sy * cx;
      const m10 = cx * sz, m11 = cx * cz, m12 = -sx;
      const m20 = -sy * cz + cy * sx * sz, m21 = sy * sz + cy * sx * cz, m22 = cy * cx;
      return new Float32Array([m00 * s[0], m10 * s[0], m20 * s[0], 0, m01 * s[1], m11 * s[1], m21 * s[1], 0, m02 * s[2], m12 * s[2], m22 * s[2], 0, p[0], p[1], p[2], 1]);
    },
    inv(m) { const a = m, o = new Float32Array(16);
      const b00 = a[0] * a[5] - a[1] * a[4], b01 = a[0] * a[6] - a[2] * a[4], b02 = a[0] * a[7] - a[3] * a[4], b03 = a[1] * a[6] - a[2] * a[5], b04 = a[1] * a[7] - a[3] * a[5], b05 = a[2] * a[7] - a[3] * a[6], b06 = a[8] * a[13] - a[9] * a[12], b07 = a[8] * a[14] - a[10] * a[12], b08 = a[8] * a[15] - a[11] * a[12], b09 = a[9] * a[14] - a[10] * a[13], b10 = a[9] * a[15] - a[11] * a[13], b11 = a[10] * a[15] - a[11] * a[14];
      let d = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06; if (!d) return o; d = 1 / d;
      o[0] = (a[5] * b11 - a[6] * b10 + a[7] * b09) * d; o[1] = (a[2] * b10 - a[1] * b11 - a[3] * b09) * d; o[2] = (a[13] * b05 - a[14] * b04 + a[15] * b03) * d; o[3] = (a[10] * b04 - a[9] * b05 - a[11] * b03) * d;
      o[4] = (a[6] * b08 - a[4] * b11 - a[7] * b07) * d; o[5] = (a[0] * b11 - a[2] * b08 + a[3] * b07) * d; o[6] = (a[14] * b02 - a[12] * b05 - a[15] * b01) * d; o[7] = (a[8] * b05 - a[10] * b02 + a[11] * b01) * d;
      o[8] = (a[4] * b10 - a[5] * b08 + a[7] * b06) * d; o[9] = (a[1] * b08 - a[0] * b10 - a[3] * b06) * d; o[10] = (a[12] * b04 - a[13] * b02 + a[15] * b00) * d; o[11] = (a[9] * b02 - a[8] * b04 - a[11] * b00) * d;
      o[12] = (a[5] * b07 - a[4] * b09 - a[6] * b06) * d; o[13] = (a[0] * b09 - a[1] * b07 + a[2] * b06) * d; o[14] = (a[13] * b01 - a[12] * b03 - a[14] * b00) * d; o[15] = (a[8] * b03 - a[9] * b01 + a[10] * b00) * d; return o; },
    xf(m, v) { const x = v[0], y = v[1], z = v[2]; return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14], m[3] * x + m[7] * y + m[11] * z + m[15]]; },
  };
  const hex = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
  const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(1234567);

  // ---------- geometry ----------
  function lathe(prof, seg = 32) {
    const n = prof.length, P = [], N = [], I = [];
    const nrm = []; // per profile point normal in (r,y)
    for (let i = 0; i < n; i++) {
      const a = prof[Math.max(0, i - 1)], b = prof[Math.min(n - 1, i + 1)];
      let dr = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dr, dy) || 1; nrm.push([dy / l, -dr / l]);
    }
    for (let i = 0; i < n; i++) for (let j = 0; j <= seg; j++) {
      const t = j / seg * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), [r, y] = prof[i], [nr, ny] = nrm[i];
      P.push(r * c, y, r * s); N.push(nr * c, ny, nr * s);
    }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
    return { P, N, I };
  }
  const sphereProf = (k = 18) => Array.from({ length: k + 1 }, (_, i) => { const t = i / k * Math.PI; return [Math.sin(t), -Math.cos(t)]; });
  function torus(R, r, seg = 48, side = 14) {
    const P = [], N = [], I = [];
    for (let i = 0; i <= seg; i++) { const u = i / seg * Math.PI * 2, cu = Math.cos(u), su = Math.sin(u);
      for (let j = 0; j <= side; j++) { const v = j / side * Math.PI * 2, cv = Math.cos(v), sv = Math.sin(v);
        P.push((R + r * cv) * cu, r * sv, (R + r * cv) * su); N.push(cv * cu, sv, cv * su); } }
    for (let i = 0; i < seg; i++) for (let j = 0; j < side; j++) { const a = i * (side + 1) + j, b = a + side + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
    return { P, N, I };
  }
  function box() {
    const P = [], N = [], I = []; const f = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    f.forEach((n, k) => { const u = n[1] ? [1, 0, 0] : [0, 1, 0], v = V3.cross(n, u), b = P.length / 3;
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, c]) => { P.push(n[0] + u[0] * a + v[0] * c, n[1] + u[1] * a + v[1] * c, n[2] + u[2] * a + v[2] * c); N.push(...n); });
      I.push(b, b + 1, b + 2, b, b + 2, b + 3); });
    return { P, N, I };
  }

  // ---------- shaders ----------
  const MESH_VS = `attribute vec3 aP;attribute vec3 aN;attribute vec4 aC;uniform mat4 uVP,uM,uPM;uniform vec3 uNS;uniform float uWave,uWT;varying vec3 vW,vN,vLp;varying vec4 vC;
void main(){vec4 l=uM*vec4(aP,1.0);vec3 n=(uM*vec4(aN*uNS,0.0)).xyz;
if(uWave>0.0){float x=l.x;float wt=smoothstep(9.0,-17.0,x);float ph=0.21*x+uWT;
 float A=uWave*(0.35+2.6*wt*wt);l.y+=A*sin(ph);float sl=A*0.21*cos(ph)+uWave*2.6*2.0*wt*(-1.0/26.0)*sin(ph);
 l.z+=uWave*0.5*wt*sin(ph*0.5+1.3);n=normalize(vec3(n.x-sl*n.y,n.y,n.z));}
vec4 w=uPM*l;vW=w.xyz;vLp=aP;vC=aC;vN=(uPM*vec4(n,0.0)).xyz;gl_Position=uVP*w;}`;
  const MESH_FS = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec3 vW,vN,vLp;varying vec4 vC;
uniform vec3 uCol,uEm,uCam,uSun,uSunC,uSky,uGnd,uFog,uBandA,uBandB;uniform float uSpec,uShin,uRim,uAlpha,uFogN,uFogF,uEarth,uBelly,uTime,uBand;
float h31(vec3 p){p=fract(p*0.3183099+0.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.0-2.0*f);
return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb3(vec3 p){float v=0.0,a=0.5;for(int i=0;i<4;i++){v+=a*n3(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=0.5;}return v;}
void main(){
if(uBand>0.5){float an=atan(vLp.z,vLp.x)*60.0;float y=vLp.y+0.5;float row=floor(y*9.0);
 float cell=h31(vec3(floor(an*(1.0+mod(row,3.0))),row,floor(uTime*1.5+row)));
 float on=step(0.58,cell)*step(0.12,fract(y*9.0))*step(fract(y*9.0),0.86);
 float edge=smoothstep(0.0,0.04,y)*smoothstep(1.0,0.96,y);float bar=step(0.9,fract(y*4.5+0.05));
 vec3 bc=mix(uBandA,uBandB,on*0.9+bar*0.5);bc=mix(uFog,bc,0.62*edge);gl_FragColor=vec4(bc,1.0);return;}
vec3 N=normalize(vN);vec3 V=normalize(uCam-vW);if(dot(N,V)<0.0)N=-N;vec3 L=normalize(uSun);
vec3 base=uCol*vC.rgb;vec3 em=uEm+vC.rgb*vC.a;float earth=0.0;
if(uEarth>0.5){earth=1.0;vec3 q=vLp*vec3(3.0,1.5,3.0);float n=fb3(q*1.7+3.0);float land=smoothstep(0.5,0.535,n);float up=-vLp.x;
 vec3 ocean=mix(vec3(0.06,0.12,0.4),vec3(0.17,0.38,0.92),smoothstep(-0.35,0.45,up));
 vec3 landC=mix(vec3(0.6,0.68,0.96),vec3(0.92,0.95,1.0),smoothstep(0.54,0.68,n));base=mix(ocean,landC,land);
 float belly=smoothstep(0.1,0.26,vLp.x)*uBelly;float gr=0.5+0.5*sin(vLp.z*70.0);base=mix(base,mix(vec3(0.86,0.89,1.0),vec3(0.66,0.7,0.95),gr*0.55),belly);
 vec3 cq=floor(q*15.0);vec3 fq=fract(q*15.0)-0.5;float cl=step(0.72,h31(cq))*land*(1.0-belly)*(1.0-smoothstep(0.1,0.22,length(fq)));em+=vec3(1.0,0.8,0.42)*cl*(0.55+0.45*sin(uTime*3.0+h31(cq+7.0)*40.0))*1.2;}
float w=max((dot(N,L)+0.35)/1.35,0.0);vec3 hemi=mix(uGnd,uSky,N.y*0.5+0.5);
vec3 c=base*(hemi*0.72+uSunC*w*0.55);vec3 H=normalize(L+V);
c+=uSunC*pow(max(dot(N,H),0.0),uShin)*uSpec;float f=pow(1.0-max(dot(N,V),0.0),3.0);
c+=f*uRim*mix(uSky,vec3(1.0),0.6)+earth*f*vec3(0.45,0.65,1.0)*1.1;c*=mix(0.8,1.0,smoothstep(0.0,5.0,vW.y));c+=em;
float fd=smoothstep(uFogN,uFogF,length(uCam-vW));c=mix(c,uFog,fd*0.92);gl_FragColor=vec4(c,clamp(uAlpha+f*(1.0-uAlpha)*0.75,0.0,1.0));}`;
  const FS_VS = `attribute vec2 p;varying vec2 vS;void main(){vS=p;gl_Position=vec4(p,0.9999,1.0);}`;
  const SKY_FS = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vS;uniform mat4 uIVP;uniform vec3 uCam,uTop,uHor,uSun,uSunG;uniform float uStars,uTime;
float h3(vec3 p){p=fract(p*0.3183099+0.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
void main(){vec4 a=uIVP*vec4(vS,1.0,1.0);vec3 d=normalize(a.xyz/a.w-uCam);
float t=smoothstep(-0.02,0.55,d.y);vec3 c=mix(uHor,uTop,pow(t,0.8));
float s=max(dot(d,normalize(uSun)),0.0);c+=uSunG*(pow(s,8.0)*0.35+pow(s,400.0)*1.2);
if(uStars>0.0){vec3 q=d*180.0;vec3 i=floor(q);float r=h3(i);if(r>0.985){vec3 f=fract(q)-0.5;float st=1.0-smoothstep(0.0,0.16,length(f));c+=vec3(st*uStars*(0.6+0.4*sin(uTime*3.0+r*90.0)))*smoothstep(0.0,0.2,d.y);}}
gl_FragColor=vec4(c,1.0);}`;
  const GROUND_VS = `attribute vec3 aP;uniform mat4 uVP;uniform vec3 uOff;varying vec3 vW;void main(){vW=aP+uOff;gl_Position=uVP*vec4(vW,1.0);}`;
  const GROUND_FS = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec3 vW;uniform vec3 uGc,uLine,uGlow,uFog,uCam,uFlow;uniform float uFogN,uFogF;
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
void main(){float dist=length(uCam-vW);float r=length(vW.xz);vec2 q=vW.xz/170.0;
float w=n2(q*1.3)*2.0+n2(q*2.9+7.0)*0.8;float fl=sin(w*5.0+r/55.0);
float rib=smoothstep(0.72,0.9,fl)*(1.0-smoothstep(0.93,1.0,fl))*smoothstep(40.0,90.0,r);
float rib2=smoothstep(0.96,0.995,sin(w*9.0-r/30.0))*0.6*smoothstep(40.0,90.0,r);
vec3 c=mix(uGc,uFlow,clamp(rib*0.75+rib2*0.4,0.0,1.0));
float big=smoothstep(0.012,0.0,abs(fract(r/64.0)-0.5)-0.488)*smoothstep(900.0,200.0,r)*0.5;c=mix(c,uLine,big);
c=mix(c,uGlow,exp(-r/40.0)*0.45);float rings=smoothstep(0.08,0.0,abs(fract(r/12.0)-0.5)-0.44)*exp(-r/90.0)*0.35;c=mix(c,uLine,rings);
float fd=smoothstep(uFogN,uFogF,dist);c=mix(c,uFog,fd*0.97);gl_FragColor=vec4(c,1.0);}`;
  const BB_VS = `attribute vec2 aQ;uniform mat4 uVP;uniform vec3 uC,uR,uU;uniform vec2 uS;varying vec2 vUv;
void main(){vUv=aQ*0.5+0.5;vec3 p=uC+uR*aQ.x*uS.x*0.5+uU*vUv.y*uS.y;gl_Position=uVP*vec4(p,1.0);}`;
  const GLOW_FS = `precision mediump float;varying vec2 vUv;uniform vec3 uCol;uniform float uA;
void main(){vec2 q=vUv-vec2(0.5);float r=length(q)*2.0;float a=exp(-r*r*4.0)*uA*(1.0-smoothstep(0.8,1.0,r));gl_FragColor=vec4(uCol*a,0.0);}`;
  const SHADOW_FS = `precision mediump float;varying vec2 vUv;uniform float uA;uniform vec3 uCol;
void main(){float r=length(vUv-vec2(0.5))*2.0;float a=pow(max(1.0-r,0.0),2.0)*uA;gl_FragColor=vec4(uCol*a,a);}`;
  // 3D avatar sprites (frames rendered by Avatar into a strip texture)
  const SPR_FS = `precision mediump float;varying vec2 vUv;uniform sampler2D uTex;uniform float uF,uN,uA;
void main(){vec2 uv=vec2((uF+clamp(vUv.x,0.002,0.998))/uN,1.0-vUv.y);gl_FragColor=texture2D(uTex,uv)*uA;}`;
  const PT_VS = `attribute vec3 aP;attribute vec4 aC;uniform mat4 uVP;uniform vec3 uCam;uniform float uTime,uPx;varying vec4 vC;
void main(){vec3 p=aP;p.y=mod(aP.y+uTime*(0.6+aC.a*1.2),90.0);p.x+=sin(uTime*0.4+aC.a*20.0)*1.5;
float tw=0.5+0.5*sin(uTime*(2.0+aC.a*3.0)+aC.a*40.0);vC=vec4(aC.rgb,tw);gl_Position=uVP*vec4(p,1.0);
gl_PointSize=clamp(uPx*(0.6+aC.a)*(1.2+tw)/gl_Position.w,1.0,40.0);}`;
  const PT_FS = `precision mediump float;varying vec4 vC;void main(){vec2 d=abs(gl_PointCoord-0.5);
float core=1.0-smoothstep(0.0,0.22,length(d));float cross=(1.0-smoothstep(0.0,0.05,min(d.x,d.y)))*(1.0-smoothstep(0.1,0.5,max(d.x,d.y)));
float a=max(core,cross*vC.a)*(0.45+0.55*vC.a);gl_FragColor=vec4(vC.rgb*a,0.0);}`;

  const AURA_VS = `attribute vec3 aP;attribute vec4 aC;uniform mat4 uVP;uniform vec3 uOff;uniform float uTime,uPx;varying vec4 vC;
void main(){float a=uTime*(0.12+aC.a*0.25)+aC.a*6.28;float c=cos(a),s=sin(a);vec3 p=vec3(aP.x*c-aP.z*s,aP.y+sin(uTime*0.9+aC.a*20.0)*1.6,aP.x*s+aP.z*c)+uOff;
float tw=0.5+0.5*sin(uTime*(2.5+aC.a*3.0)+aC.a*50.0);vC=vec4(aC.rgb,tw);gl_Position=uVP*vec4(p,1.0);gl_PointSize=clamp(uPx*(0.7+aC.a)*(1.2+tw)/gl_Position.w,1.5,36.0);}`;

  // ---------- engine ----------
  let gl, cv, labels, W = 0, H = 0, DPR = 1, running = false, raf = 0, t0 = 0, last = 0;
  const P = {}; let meshes = {}, quad, bbq, ground, ptsBuf, ptsN = 0, extIdx;
  const cam = { yaw: 0.5, pitch: 0.3, dist: 140, tgt: [0, 34, 0] }, goal = { yaw: 0.5, pitch: 0.3, dist: 140, tgt: [0, 34, 0] };
  let VP, IVP, camPos = [0, 0, 0], idle = 0, theme = 'night', TH = null, auto = true, curT = 0, auraBuf, auraN = 0, ffBuf, ffN = 0, blend = null;
  const whale = { p: [0, 58, 0], r: [0, 0, 0], k: 1, M: null };
  const objs = [], flames = [], glows = [], shadows = [], spinners = [];
  const listeners = {};
  const emit = (e, d) => (listeners[e] || []).forEach(f => f(d));

  function prog(vs, fs) {
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o) + '\n' + s.slice(0, 200)); return o; };
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    const at = {}, m = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); for (let i = 0; i < m; i++) { const a = gl.getActiveAttrib(p, i); at[a.name] = gl.getAttribLocation(p, a.name); }
    return { p, u, a: at };
  }
  function mesh(g) {
    const vb = gl.createBuffer(), ib = gl.createBuffer(), n = g.P.length / 3, d = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) { d.set(g.P.slice(i * 3, i * 3 + 3), i * 6); d.set(g.N.slice(i * 3, i * 3 + 3), i * 6 + 3); }
    gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(g.I), gl.STATIC_DRAW);
    return { vb, ib, c: g.I.length };
  }

  // scene object helpers
  function add(m, o) { const x = Object.assign({ m, p: [0, 0, 0], s: [1, 1, 1], r: [0, 0, 0], col: '#ffffff', em: 0, spec: 0.45, shin: 40, rim: 0.35, a: 1 }, o); x.c = hex(x.col); objs.push(x); return x; }

  // ---------- districts / content ----------
  const PAST = { pink: '#FF8FC8', mint: '#5EE0B5', sky: '#74C0FC', lemon: '#FFD43B', lav: '#B197FC', peach: '#FFA94D', rose: '#FF6B9A', blue: '#5C7CFA' };
  const DISTRICTS = [
    { id: 'nature', name: '大自然', sub: '夕暮れの草原と浮島。ホタルの中で、ゆっくり話す', col: '#9BE07A', kind: 'nature', go: { t: 'room', id: 'yofukashi' } },
    { id: 'yofukashi', name: '夜ふかし広場', sub: '眠れない夜の、ゆるい雑談', col: PAST.lav, kind: 'dome', go: { t: 'room', id: 'yofukashi' } },
    { id: 'stadium', name: 'スタジアム', sub: 'スポーツをみんなで観戦', col: PAST.mint, kind: 'stadium', go: { t: 'watch', tab: 'sports' } },
    { id: 'theater', name: 'シアター', sub: '動画をいっしょに見る', col: PAST.sky, kind: 'theater', go: { t: 'watch', tab: 'together' } },
    { id: 'world', name: '世界の窓', sub: '自動翻訳で世界とつながる', col: PAST.blue, kind: 'globe', go: { t: 'room', id: 'world' } },
    { id: 'study', name: '学びの塔', sub: '勉強・受験・資格', col: PAST.peach, kind: 'tower', go: { t: 'room', id: 'study' } },
    { id: 'run', name: 'ランナーズ', sub: '走った距離で街どうし勝負', col: PAST.rose, kind: 'track', go: { t: 'room', id: 'run' } },
    { id: 'night', name: '夜勤ラウンジ', sub: '夜に働く人たちの休憩所', col: PAST.lemon, kind: 'lounge', go: { t: 'room', id: 'nightshift' } },
    { id: 'oshi', name: '推し活ステージ', sub: '好きを語りあう', col: PAST.pink, kind: 'stage', go: { t: 'room', id: 'oshi' } },
  ];
  const STATUSES = ['夜勤明けのコーヒー', '眠れない', '看病の夜', 'テスト勉強', '朝ラン5km', '推しの配信待ち', '帰り道', '夜泣き対応中', '論文あと少し', '星を見てる', 'Night shift done', '시험 공부 중', 'No puedo dormir', '在加班'];
  const FC = ['tomoshibi', 'tomoshibi', 'aobi', 'sakura', 'tsuki', 'wakaba'];

  function build() {
    const sph = mesh(lathe(sphereProf(20), 32));
    const isl = mesh(lathe([[0, -1], [0.18, -0.86], [0.42, -0.55], [0.7, -0.24], [0.9, -0.06], [0.985, -0.01], [1, 0.03], [0.99, 0.07], [0.95, 0.09], [0, 0.1]], 40));
    const cyl = mesh(lathe([[0, -0.5], [0.94, -0.5], [1, -0.44], [1, 0.44], [0.94, 0.5], [0, 0.5]], 32));
    const tile = mesh(lathe([[0, 0], [0.88, 0], [1, 0.15], [1, 0.75], [0.86, 1], [0, 1]], 20));
    const cone = mesh(lathe([[0, 0], [1, 0], [0, 1]], 28));
    const dia = mesh(lathe([[0, -1], [0.7, 0], [0, 0.8]], 6));
    const tor = mesh(torus(1, 0.06, 72, 10)), torT = mesh(torus(1, 0.22, 48, 14)), bx = mesh(box());
    meshes = { sph, isl, cyl, tile, cone, dia, tor, torT, bx };
    objs.length = flames.length = glows.length = shadows.length = spinners.length = 0;

    // --- central hub ---
    add(isl, { p: [0, 10, 0], s: [17, 8, 17], col: '#FFFFFF', spec: 0.25 });
    add(torT, { p: [0, 11.6, 0], s: [16.6, 3, 16.6], col: '#C9BCFF', spec: 0.8, shin: 60, em: 0.06 });
    add(cyl, { p: [0, 15.5, 0], s: [2.4, 9, 2.4], col: '#F3F0FF' });
    add(cyl, { p: [0, 12.2, 0], s: [5.5, 1.2, 5.5], col: '#FFFFFF' });
    add(torT, { p: [0, 20, 0], s: [3.6, 2, 3.6], col: '#FFD43B', em: 0.12, spec: 0.9, shin: 80 });
    flames.push({ p: [0, 21.5, 0], w: 11, h: 13.75, col: 'tomoshibi', face: 1, seed: 1.3, speed: 0.55, a: 1, hub: 1 });
    glows.push({ p: [0, 19, 0], s: 42, col: hex('#FFB347'), a: 0.85 });
    const orb = add(sph, { p: [0, 29, 0], s: [9.5, 9.5, 9.5], col: '#DDE7FF', a: 0.12, spec: 1.4, shin: 120, rim: 1.1, glass: 1 });
    add(dia, { p: [0, 44, 0], s: [2.2, 3, 2.2], col: '#FFE066', em: 0.25, spec: 1, shin: 90, spin: 0.8 });
    glows.push({ p: [0, 41.5, 0], s: 12, col: hex('#FFE066'), a: 0.5 });
    [[13, '#FF8FC8', [0.35, 0, 0.2], 0.25], [15.2, '#5EE0B5', [-0.3, 0, 0.4], -0.18], [17.4, '#74C0FC', [0.15, 0, -0.45], 0.12]].forEach(([R, c, r, sp], i) => {
      const ring = add(tor, { p: [0, 29, 0], s: [R, R, R], r, col: c, em: 0.35, spec: 0.9, shin: 70 }); spinners.push({ o: ring, sp, axis: 1 });
      const sat = add(sph, { p: [0, 29, 0], s: [0.9, 0.9, 0.9], col: c, em: 0.3, spec: 1 }); spinners.push({ o: sat, orbit: { R, tilt: r, sp: sp * 3, ph: i * 2 } });
    });
    shadows.push({ p: [0, 0.05, 0], s: 46, a: 0.16 });

    // --- earth whale (breathes above the hub) ---
    const wbody = mesh(lathe([[0, -1], [0.07, -0.93], [0.16, -0.78], [0.29, -0.5], [0.39, -0.18], [0.44, 0.15], [0.44, 0.42], [0.4, 0.66], [0.32, 0.84], [0.2, 0.95], [0.09, 0.99], [0, 1]], 48));
    const W = o => add(o.m, Object.assign({ parent: whale, earth: 1, spec: 0.9, shin: 70, rim: 0.7 }, o));
    W({ m: wbody, p: [0, 0, 0], s: [9.5, 13, 10], r: [0, 0, -Math.PI / 2], belly: 1 });
    W({ m: sph, p: [3.5, -3.2, 5.2], s: [4.2, 0.6, 1.7], r: [0, -0.6, -0.35], fin: 1 });
    W({ m: sph, p: [3.5, -3.2, -5.2], s: [4.2, 0.6, 1.7], r: [0, 0.6, -0.35], fin: 1 });
    W({ m: sph, p: [-14.2, 0.3, 2.8], s: [3.4, 0.6, 4.4], r: [0, 0.55, 0], fluke: 1 });
    W({ m: sph, p: [-14.2, 0.3, -2.8], s: [3.4, 0.6, 4.4], r: [0, -0.55, 0], fluke: 1 });
    [3.9, -3.9].forEach(z => { add(sph, { parent: whale, p: [8.6, -0.6, z], s: [0.62, 0.62, 0.62], col: '#0A1228', spec: 1.4, shin: 120, rim: 0.2 }); add(sph, { parent: whale, p: [8.9, -0.35, z * 1.05], s: [0.2, 0.2, 0.2], col: '#FFFFFF', em: 1 }); });
    glows.push({ follow: whale, s: 110, col: hex('#7C8CFF'), a: 0.4 });
    shadows.push({ follow: whale, s: 64, a: 0.07 });
    { const ap = [], ac = ['#FFD27A', '#E8F0FF', '#FFE7AE', '#B4A8FF', '#FF8FB1'];
      for (let i = 0; i < 140; i++) { const a = rnd() * Math.PI * 2, R = 18 + rnd() * 26, c = hex(ac[i % ac.length]); ap.push(Math.cos(a) * R, (rnd() - 0.5) * 26, Math.sin(a) * R, c[0], c[1], c[2], rnd()); }
      auraN = ap.length / 7; auraBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, auraBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(ap), gl.STATIC_DRAW); }

    // --- community tile rings ---
    const RC = Object.values(PAST);
    [[27, 34, 3], [31.5, 40, 3.6], [36, 46, 4.2]].forEach(([R, n, y], k) => {
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + k * 0.07;
        const o = add(tile, { p: [Math.sin(a) * R, y, Math.cos(a) * R], s: [1.25, 0.9 + (i * 7 % 5) * 0.12, 1.25], r: [0, -a, 0], col: RC[(i + k * 3) % RC.length], spec: 0.7, shin: 60, em: 0.05 });
        o.wave = { base: y, ph: a * 3 + k };
      }
    });
    shadows.push({ p: [0, 0.04, 0], s: 92, a: 0.06 });

    // --- districts ---
    DISTRICTS.forEach((d, i) => {
      const a = i / DISTRICTS.length * Math.PI * 2 + 0.2, R = 68, y = 11 + (i % 3) * 3.2;
      d.pos = [Math.sin(a) * R, y, Math.cos(a) * R]; d.ang = a; d.bob = i * 0.9;
      const grp = [];
      const g = o => { const x = add(o.m, o); x.rel = [x.p[0], x.p[1], x.p[2]]; x.grp = d; grp.push(x); return x; };
      g({ m: isl, p: [0, 0, 0], s: [9, 8, 9], col: '#FFFFFF', spec: 0.25 });
      g({ m: torT, p: [0, 0.6, 0], s: [8.8, 1.2, 8.8], col: d.col, em: 0.1, spec: 0.9 });
      const c = d.col;
      if (d.kind === 'dome') { g({ m: sph, p: [0, 0.8, 0], s: [4.6, 4.2, 4.6], col: c, spec: 0.9, shin: 70 }); g({ m: sph, p: [3.5, 9.5, -1], s: [1.4, 1.4, 1.4], col: '#FFE066', em: 0.45 }); g({ m: cyl, p: [0, 5.4, 0], s: [0.5, 1.2, 0.5], col: '#FFFFFF' }); }
      if (d.kind === 'stadium') { g({ m: cyl, p: [0, 1.1, 0], s: [5.6, 0.5, 5.6], col: '#40C98A' }); g({ m: torT, p: [0, 2.2, 0], s: [6.2, 6, 6.2], col: '#FFFFFF', spec: 0.6 }); for (let k = 0; k < 4; k++) { const b = k * Math.PI / 2 + 0.78; g({ m: cyl, p: [Math.sin(b) * 6.6, 5, Math.cos(b) * 6.6], s: [0.25, 8, 0.25], col: '#E9E4FF' }); g({ m: sph, p: [Math.sin(b) * 6.6, 9.2, Math.cos(b) * 6.6], s: [0.7, 0.7, 0.7], col: '#FFFFFF', em: 0.7 }); } }
      if (d.kind === 'theater') { g({ m: cyl, p: [0, 1.2, 0], s: [6, 0.8, 6], col: '#E7F5FF' }); g({ m: bx, p: [0, 6.2, -1.5], s: [5.6, 3.2, 0.3], col: '#1C2A55', spec: 1.2, shin: 90 }); g({ m: bx, p: [0, 6.2, -1.25], s: [5.1, 2.8, 0.06], col: '#74C0FC', em: 0.55 }); g({ m: cyl, p: [0, 2.6, -1.5], s: [0.5, 2.4, 0.5], col: '#FFFFFF' }); }
      if (d.kind === 'globe') { g({ m: sph, p: [0, 5.6, 0], s: [4.2, 4.2, 4.2], col: '#4DABF7', spec: 1, shin: 80 }); g({ m: tor, p: [0, 5.6, 0], s: [5.2, 5.2, 5.2], r: [0.4, 0, 0.2], col: '#FFFFFF', em: 0.4 }); g({ m: tor, p: [0, 5.6, 0], s: [5.8, 5.8, 5.8], r: [-0.5, 0, -0.3], col: '#FFD43B', em: 0.4 }); g({ m: cyl, p: [0, 1.4, 0], s: [1.2, 1.4, 1.2], col: '#FFFFFF' }); }
      if (d.kind === 'tower') { g({ m: cyl, p: [0, 2.4, 0], s: [3.6, 3.2, 3.6], col: '#FFFFFF' }); g({ m: cyl, p: [0, 5.6, 0], s: [2.8, 3.2, 2.8], col: c }); g({ m: cyl, p: [0, 8.6, 0], s: [2.1, 2.8, 2.1], col: '#FFFFFF' }); g({ m: cone, p: [0, 10, 0], s: [2.7, 3.4, 2.7], col: c, spec: 0.8 }); }
      if (d.kind === 'track') { g({ m: torT, p: [0, 1.1, 0], s: [5.6, 1.5, 5.6], col: c, spec: 0.6 }); g({ m: cyl, p: [0, 0.9, 0], s: [4.6, 0.3, 4.6], col: '#5EE0B5' }); g({ m: cyl, p: [0, 3.5, 0], s: [0.3, 5, 0.3], col: '#FFFFFF' }); g({ m: cone, p: [0, 6, 0], s: [1.3, 1.6, 1.3], r: [0, 0, 0], col: '#FFD43B', em: 0.3 }); }
      if (d.kind === 'lounge') { g({ m: cyl, p: [0, 3, 0], s: [4, 4.4, 4], col: '#FFFFFF' }); g({ m: sph, p: [0, 5.2, 0], s: [4.1, 2.8, 4.1], col: c, spec: 1, shin: 70 }); g({ m: torT, p: [0, 3.2, 0], s: [4.15, 2, 4.15], col: '#FFF3BF', em: 0.6 }); }
      if (d.kind === 'nature') {
        // 草の島（夕日に照らされた草原）＋ まわりに浮かぶ遺跡の小島
        g({ m: cyl, p: [0, 0.95, 0], s: [8.2, 0.5, 8.2], col: '#8FD47E', spec: 0.15, rim: 0.6 });
        [[-3.2, 2.6], [2.8, -3.4], [3.6, 2.4], [-2.4, -3.2], [0.4, 4.4]].forEach(([x, z], k) => g({ m: sph, p: [x, 1.5, z], s: [1.4 + k % 2 * 0.5, 0.9, 1.4], col: k % 2 ? '#6FC27A' : '#A6DE86', spec: 0.1 }));
        [[-15, 6, -6, 2.6], [14, 9, -9, 2], [11, 3, 12, 1.6], [-12, 11, 10, 1.3]].forEach(([x, y, z, k], j) => {
          g({ m: isl, p: [x, y, z], s: [k * 1.9, k * 2.2, k * 1.9], col: '#9A8CC8', spec: 0.15, rim: 0.7 });
          g({ m: cyl, p: [x, y + 0.45 * k, z], s: [k * 1.7, 0.18 * k, k * 1.7], col: '#8ED07E', spec: 0.1 });
          [[-0.5, 0], [0.45, 0.25], [0.1, -0.5]].slice(0, j % 2 ? 2 : 3).forEach(([px, pz], q) => g({ m: cyl, p: [x + px * k, y + (0.9 + q * 0.25) * k, z + pz * k], s: [0.16 * k, (0.9 + (q % 2) * 0.5) * k, 0.16 * k], col: '#E6DDF5', spec: 0.3 }));
          if (j === 0) g({ m: bx, p: [x - 0.05 * k, y + 1.75 * k, z - 0.12 * k], s: [1.2 * k, 0.14 * k, 0.24 * k], col: '#E6DDF5', spec: 0.3 });
        });
        g({ m: cyl, p: [0, 2.2, 0], s: [0.22, 2.4, 0.22], col: '#C9B48A' });
        g({ m: sph, p: [0, 3.9, 0], s: [0.7, 0.7, 0.7], col: '#FFE7AE', em: 0.9 });
        d.mist = 1;
      }
      if (d.kind === 'stage') { g({ m: cyl, p: [0, 1.3, 0], s: [5, 1, 5], col: c }); for (let k = 0; k < 3; k++) g({ m: dia, p: [(k - 1) * 3.2, 6 + (k % 2) * 1.5, 0], s: [0.9, 1.3, 0.9], col: ['#FFE066', '#FFFFFF', '#FF8FC8'][k], em: 0.45, spin: 1.2 + k * .3 }); }
      d.grp = grp;
      if (d.mist) { glows.push({ grp: d, rel: [0, 2, 0], s: 46, col: hex('#FFC79A'), a: 0.4 }); glows.push({ grp: d, rel: [6, 1, 4], s: 30, col: hex('#E8E2FF'), a: 0.22 }); glows.push({ grp: d, rel: [-7, 2, -3], s: 34, col: hex('#E8E2FF'), a: 0.2 }); glows.push({ grp: d, rel: [0, 4, 0], s: 12, col: hex('#FFE7AE'), a: 0.7 }); }
      glows.push({ grp: d, rel: [0, 3, 0], s: 26, col: hex(c), a: 0.35 });
      shadows.push({ grp: d, rel: [0, 0, 0], s: 22, a: 0.13, ground: 1 });
    });

    // --- fireflies over 大自然 (drawn with the orbiting-point shader, centred on the district) ---
    { const fp = [], fc = ['#E8FF9A', '#FFF3A0', '#C8FF8A', '#FFFBD8'];
      for (let i = 0; i < 70; i++) { const a = rnd() * Math.PI * 2, R = 3 + Math.sqrt(rnd()) * 16, c = hex(fc[i % fc.length]); fp.push(Math.cos(a) * R, 1 + rnd() * 8, Math.sin(a) * R, c[0] * 0.9, c[1] * 0.9, c[2] * 0.7, rnd()); }
      ffN = fp.length / 7; ffBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ffBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(fp), gl.STATIC_DRAW); }
    // --- clouds ---
    for (let i = 0; i < 18; i++) { const a = rnd() * Math.PI * 2, R = 230 + rnd() * 140, y = 22 + rnd() * 70, cx = Math.sin(a) * R, cz = Math.cos(a) * R, sc = 0.8 + rnd() * 1.4;
      for (let k = 0; k < 6; k++) { const r = (2.4 + rnd() * 3.4) * sc; add(sph, { p: [cx + (k - 2.5) * 3.1 * sc, y + rnd() * 2.2 * sc, cz + (rnd() - 0.5) * 4 * sc], s: [r, r * 0.82, r], col: '#FFFFFF', spec: 0.05, rim: 0.5, em: 0.06, cloud: 1 }); } }
    // --- far planets ---
    [[-470, 230, -620, 70, '#FFC9E3'], [560, 170, -480, 44, '#C5F6FA'], [110, 330, 700, 60, '#E5DBFF']].forEach(([x, y, z, r, c]) => { add(sph, { p: [x, y, z], s: [r, r, r], col: c, em: 0.15, far: 1 }); add(torT, { p: [x, y, z], s: [r * 1.7, r * 0.5, r * 1.7], r: [0.35, 0, 0.25], col: '#FFFFFF', em: 0.3, far: 1 }); });

    // --- avatars ---
    for (let i = 0; i < 30; i++) {
      const d = DISTRICTS[i % DISTRICTS.length], near = i < 16;
      const a = (near ? d.ang + (rnd() - 0.5) * 0.18 : rnd() * Math.PI * 2), R = near ? 68 + (rnd() - 0.5) * 22 : 22 + rnd() * 30;
      flames.push({ p: [Math.sin(a) * R, near ? d.pos[1] + 5 + rnd() * 9 : 8 + rnd() * 14, Math.cos(a) * R], w: 3.2, h: 4, col: FC[i % FC.length], face: 1, seed: rnd() * 9, speed: 0.6 + rnd() * 0.4, a: 1, bob: rnd() * 6, label: STATUSES[i % STATUSES.length], av: 1 });
    }
    // glitter
    const pts = [], cols = ['#FFD43B', '#FF6FB5', '#FFFFFF', '#74C0FC', '#FFA94D', '#B197FC'];
    for (let i = 0; i < 200; i++) { const a = rnd() * Math.PI * 2, R = 10 + Math.sqrt(rnd()) * 190; const c = hex(cols[i % cols.length]); pts.push(Math.sin(a) * R, rnd() * 90, Math.cos(a) * R, c[0], c[1], c[2], rnd()); }
    ptsN = pts.length / 7; ptsBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ptsBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW);
    // me
    bakeCity();
    // --- horizon band (the world's edge: rows of light that flicker like data) ---
    add(mesh(lathe([[1, -0.5], [1, 0.5]], 160)), { p: [0, 9, 0], s: [900, 16, 900], band: 1 });
    // --- huge pale rings floating in the sky ---
    { const rg = mesh(torus(1, 0.012, 96, 6)); [[-300, 210, -520, 230, [1.25, 0.3, 0.1]], [380, 160, -430, 170, [1.4, -0.5, 0.2]], [120, 300, 560, 260, [1.1, 2.6, -0.2]], [-520, 140, 260, 150, [1.5, 1.2, 0.3]]].forEach(([x, y, z, r, rr]) => add(rg, { p: [x, y, z], s: [r, r * 4, r], r: rr, col: '#BFE6FF', em: 0.5, a: 0.4, glass: 1, far: 1, rim: 0.2 })); }
    me = { p: [0, 9, 44], w: 4.4, h: 5.5, col: 'tomoshibi', face: 1, seed: 7.7, speed: 0.6, a: 1, bob: 0, label: 'あなた', me: 1, av: 1 };
    flames.push(me);
  }
  let me = null;

  // ---------- far city (one baked mesh = a few draw calls) ----------
  // OZ-like composition, our own shapes: honeycomb crowds, lantern houses, stacked towers, terraces, sky rings, horizon band.
  let city = [];
  function bakeCity() {
    const G_ = {
      hex: lathe([[0, 0], [0.92, 0], [1, 0.14], [1, 0.8], [0.9, 1], [0, 1]], 6),
      bulb: lathe([[0, 0], [0.5, 0], [0.52, 0.22], [0.78, 0.3], [0.97, 0.58], [1, 0.88], [0.9, 1.2], [0.62, 1.46], [0.3, 1.6], [0, 1.64]], 18),
      cap: lathe([[0, 0], [0.42, 0], [0.3, 0.32], [0.08, 0.7], [0, 0.76]], 12),
      band: torus(1, 0.07, 24, 6),
      cyl: lathe([[0, 0], [1, 0], [1, 1], [0, 1]], 16),
      ball: lathe(sphereProf(8), 12),
      ann: n => lathe([[n, 0], [1, 0], [1, 1], [n, 1]], 72),
    };
    const PC = ['#FF8FC8', '#5EE0B5', '#74C0FC', '#FFD43B', '#B197FC', '#FFA94D', '#FF6B9A', '#5C7CFA'];
    const out = []; let P = [], I = [], n = 0;
    const flush = () => { if (!I.length) return; const vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(P), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), gl.STATIC_DRAW); out.push({ vb, ib, c: I.length }); P = []; I = []; n = 0; };
    const put = (g, p, s, ry, col, em) => {
      const vc = g.P.length / 3; if (n + vc > 65000) flush();
      const c = hex(col), cy = Math.cos(ry || 0), sy = Math.sin(ry || 0);
      for (let i = 0; i < vc; i++) { const x = g.P[i * 3] * s[0], y = g.P[i * 3 + 1] * s[1], z = g.P[i * 3 + 2] * s[2];
        let nx = g.N[i * 3] / s[0], ny = g.N[i * 3 + 1] / s[1], nz = g.N[i * 3 + 2] / s[2]; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        P.push(p[0] + x * cy + z * sy, p[1] + y, p[2] - x * sy + z * cy, nx * cy + nz * sy, ny, -nx * sy + nz * cy, c[0], c[1], c[2], em || 0); }
      for (const k of g.I) I.push(k + n); n += vc;
    };
    const free = (x, z, rr) => { const r = Math.hypot(x, z); if (r < 52 + rr) return false; for (const d of DISTRICTS) if (Math.hypot(x - d.pos[0], z - d.pos[2]) < 22 + rr) return false; return true; };
    // terraces stepping down from the hub (rainbow rims, like a stadium of plazas)
    [[44, 0.9, 2.6, '#FFFFFF'], [44.6, 0.86, 2.9, '#B197FC'], [52, 0.92, 1.6, '#FFFFFF'], [52.5, 0.9, 1.8, '#74C0FC'], [60, 0.95, 0.8, '#FFFFFF']].forEach(([R, k, h, c]) => put(G_.ann(k), [0, 0, 0], [R, h, R], 0, c, c === '#FFFFFF' ? 0.02 : 0.12));
    // honeycomb crowds — everyone is a tile; far ones are bigger so the plain reads as endless
    for (let i = 0; i < 64; i++) {
      const a = rnd() * Math.PI * 2, R = 95 + Math.pow(rnd(), 0.8) * 560, cx = Math.sin(a) * R, cz = Math.cos(a) * R, k = 1.3 * (1 + R / 260), N = 14 + Math.floor(rnd() * 30);
      if (!free(cx, cz, 14 * k)) continue;
      const c1 = PC[i % PC.length], c2 = PC[(i + 3) % PC.length], ring = Math.ceil(Math.sqrt(N / 3));
      let m = 0;
      for (let q = -ring; q <= ring && m < N; q++) for (let r = Math.max(-ring, -q - ring); r <= Math.min(ring, -q + ring) && m < N; r++) {
        if (rnd() < 0.22) continue;
        const hx = (q + r / 2) * 1.86 * k, hz = r * 1.62 * k; const h = (0.35 + rnd() * 0.5) * k;
        const pick = rnd(); put(G_.hex, [cx + hx, 0, cz + hz], [k * 0.9, h, k * 0.9], Math.PI / 6, pick < 0.55 ? '#FFFFFF' : pick < 0.8 ? c1 : c2, pick < 0.55 ? 0.02 : 0.1); m++;
      }
    }
    // lantern houses (white bulb + coloured cap + glowing band)
    for (let i = 0; i < 54; i++) {
      const a = rnd() * Math.PI * 2, R = 100 + Math.pow(rnd(), 0.7) * 560, x = Math.sin(a) * R, z = Math.cos(a) * R, k = (3.2 + rnd() * 5) * (1 + R / 380);
      if (!free(x, z, k * 1.2)) continue;
      const c = PC[(i * 5) % PC.length];
      put(G_.bulb, [x, 0, z], [k, k * (0.9 + rnd() * 0.5), k], 0, '#FFFFFF', 0.02);
      const top = k * 1.6 * (0.9 + 0.25);
      put(G_.cap, [x, top * 0.96, z], [k * 0.9, k * 1.1, k * 0.9], 0, c, 0.18);
      put(G_.band, [x, k * 0.95, z], [k * 1.0, k, k * 1.0], 0, c, 0.6);
    }
    // stacked towers on the horizon (discs, like a column of lanterns)
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * Math.PI * 2 + rnd() * 0.3, R = 380 + rnd() * 240, x = Math.sin(a) * R, z = Math.cos(a) * R, k = 5 + rnd() * 5;
      let y = 0; const lv = 4 + Math.floor(rnd() * 4);
      for (let j = 0; j < lv; j++) { const w = k * (1.25 - j * 0.11), h = k * (0.5 + (j % 2) * 0.5); put(G_.cyl, [x, y, z], [w, h, w], 0, j % 2 ? PC[(i + j) % PC.length] : '#FFFFFF', j % 2 ? 0.16 : 0.02); y += h; }
      put(G_.ball, [x, y + k * 0.7, z], [k * 0.7, k * 0.7, k * 0.7], 0, '#FFE7AE', 0.9);
    }
    flush(); city = out;
  }
  function drawCity(p) {
    gl.uniformMatrix4fv(p.u.uM, false, ID4); gl.uniformMatrix4fv(p.u.uPM, false, ID4); gl.uniform1f(p.u.uWave, 0); gl.uniform3fv(p.u.uNS, [1, 1, 1]);
    gl.uniform1f(p.u.uEarth, 0); gl.uniform1f(p.u.uBelly, 0); gl.uniform3fv(p.u.uCol, [1, 1, 1]); gl.uniform3fv(p.u.uEm, TH.em ? [TH.em * 0.5, TH.em * 0.5, TH.em * 0.6] : [0, 0, 0]);
    gl.uniform1f(p.u.uSpec, 0.5); gl.uniform1f(p.u.uShin, 50); gl.uniform1f(p.u.uRim, 0.4); gl.uniform1f(p.u.uAlpha, 1);
    gl.enableVertexAttribArray(p.a.aP); gl.enableVertexAttribArray(p.a.aN); gl.enableVertexAttribArray(p.a.aC);
    for (const c of city) { gl.bindBuffer(gl.ARRAY_BUFFER, c.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, c.ib);
      gl.vertexAttribPointer(p.a.aP, 3, gl.FLOAT, false, 40, 0); gl.vertexAttribPointer(p.a.aN, 3, gl.FLOAT, false, 40, 12); gl.vertexAttribPointer(p.a.aC, 4, gl.FLOAT, false, 40, 24);
      gl.drawElements(gl.TRIANGLES, c.c, gl.UNSIGNED_SHORT, 0); }
    gl.disableVertexAttribArray(p.a.aC); gl.vertexAttrib4f(p.a.aC, 1, 1, 1, 0); boundMesh = null;
  }

  const THEMES = {
    day: { top: '#5C9BFF', hor: '#EEF2FF', gc: '#F6F7FF', line: '#C9D6FF', glow: '#FFF1D6', flow: '#B9D4F6', bandA: '#2A1C3E', bandB: '#FF8A3D', sun: [0.45, 0.75, 0.35], sunC: [1, 0.97, 0.93], sky: [0.9, 0.93, 1.0], gnd: [0.98, 0.92, 0.96], sunG: [1, 0.95, 0.8], stars: 0, em: 0.03, fogN: 175, fogF: 1920 },
    dusk: { top: '#5B54C8', hor: '#FFB8A8', gc: '#FCEEF2', line: '#F1C2D6', glow: '#FFE0C2', flow: '#E9C3D8', bandA: '#3A1E3E', bandB: '#FFB067', sun: [-0.6, 0.18, -0.5], sunC: [1, 0.78, 0.66], sky: [0.75, 0.72, 0.98], gnd: [1, 0.86, 0.84], sunG: [1, 0.62, 0.45], stars: 0.25, em: 0.04, fogN: 120, fogF: 1200 },
    golden: { top: '#1E1A5C', hor: '#FF9C78', gc: '#2E2650', line: '#7A5E9E', glow: '#FFB07A', flow: '#5A4680', bandA: '#24163A', bandB: '#FFC27A', sun: [-0.75, 0.16, -0.4], sunC: [1, 0.72, 0.5], sky: [0.5, 0.46, 0.82], gnd: [0.5, 0.36, 0.48], sunG: [1, 0.58, 0.38], stars: 0.55, em: 0.09, fogN: 115, fogF: 1290 },
    night: { top: '#050A1E', hor: '#2B1D63', gc: '#121032', line: '#5560C8', glow: '#3E2A6E', flow: '#26306E', bandA: '#0B0A22', bandB: '#FFD27A', sun: [0.35, 0.62, -0.45], sunC: [0.78, 0.82, 1.0], sky: [0.36, 0.38, 0.74], gnd: [0.15, 0.11, 0.32], sunG: [0.85, 0.82, 1.0], stars: 1, em: 0.1, fogN: 135, fogF: 1680 },
  };
  const mixV = (a, b, k) => typeof a === 'number' ? a + (b - a) * k : Array.isArray(a) ? a.map((x, i) => x + (b[i] - x) * k) : b;
  function setTheme(m, fade) {
    const t = THEMES[m] || THEMES.night, T = Object.assign({}, t, { flowC: hex(t.flow), bandA: hex(t.bandA), bandB: hex(t.bandB), topC: hex(t.top), horC: hex(t.hor), gcC: hex(t.gc), lineC: hex(t.line), glowC: hex(t.glow) });
    if (fade && TH && m !== theme) blend = { from: TH, to: T, t0: performance.now(), dur: 1600 }; else { blend = null; TH = T; }
    theme = m; if (labels) labels.dataset.theme = m; }

  // ---------- labels ----------
  const LB = [];
  function makeLabels() {
    labels.innerHTML = '';
    LB.length = 0;
    DISTRICTS.forEach(d => { const e = document.createElement('button'); e.className = 'wl wl-d'; e.style.setProperty('--c', d.col);
      e.innerHTML = `<b>${d.name}</b><span><i></i>${(d.count || 0).toLocaleString()} 人</span>`; e.onclick = ev => { ev.stopPropagation(); flyTo(d.id); };
      labels.appendChild(e); LB.push({ e, d, off: 15, kind: 'd' }); });
    flames.filter(f => f.av).forEach(f => { const e = document.createElement('div'); e.className = 'wl wl-a' + (f.me ? ' me' : ''); e.textContent = f.label; labels.appendChild(e); LB.push({ e, f, kind: 'a' }); });
  }

  // ---------- input ----------
  const ptrs = new Map(); let downAt = 0, downPos = null, moved = 0, pinch0 = 0;
  function bindInput() {
    cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); downAt = performance.now(); downPos = [e.clientX, e.clientY]; moved = 0; auto = false; idle = 0;
      if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
    cv.addEventListener('pointermove', e => { if (!ptrs.has(e.pointerId)) return; const pr = ptrs.get(e.pointerId); const dx = e.clientX - pr[0], dy = e.clientY - pr[1]; ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      moved += Math.abs(dx) + Math.abs(dy);
      if (ptrs.size === 1) { goal.yaw -= dx * 0.006; goal.pitch = Math.max(0.06, Math.min(1.25, goal.pitch + dy * 0.004)); }
      else if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch0) goal.dist = Math.max(16, Math.min(360, goal.dist * pinch0 / d)); pinch0 = d; } });
    const up = e => { if (!ptrs.has(e.pointerId)) return; ptrs.delete(e.pointerId); pinch0 = 0;
      if (performance.now() - downAt < 300 && moved < 10 && ptrs.size === 0) pick(e.clientX, e.clientY); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', e => { e.preventDefault(); goal.dist = Math.max(16, Math.min(360, goal.dist * (1 + e.deltaY * 0.001))); }, { passive: false });
  }
  function pick(x, y) {
    const r = cv.getBoundingClientRect(), nx = (x - r.left) / r.width * 2 - 1, ny = -((y - r.top) / r.height * 2 - 1);
    const a = M4.xf(IVP, [nx, ny, 1]), p = [a[0] / a[3], a[1] / a[3], a[2] / a[3]], dir = V3.norm(V3.sub(p, camPos));
    { const oc = V3.sub(camPos, whale.p), b = V3.dot(oc, dir), h = b * b - (V3.dot(oc, oc) - 24 * 24); if (h > 0 && -b - Math.sqrt(h) > 0) { focus(whale.p, 78, 0.18); emit('whale'); return; } }
    let best = null, bt = 1e9;
    DISTRICTS.forEach(d => { const c = V3.add(d.cur || d.pos, [0, 3, 0]), oc = V3.sub(camPos, c), b = V3.dot(oc, dir), cc = V3.dot(oc, oc) - 12 * 12, h = b * b - cc; if (h > 0) { const t = -b - Math.sqrt(h); if (t > 0 && t < bt) { bt = t; best = d; } } });
    if (best) flyTo(best.id); else { const c = [0, 26, 0], oc = V3.sub(camPos, c), b = V3.dot(oc, dir), h = b * b - (V3.dot(oc, oc) - 18 * 18); if (h > 0) emit('hub'); }
  }
  function flyTo(id) {
    const d = DISTRICTS.find(x => x.id === id); if (!d) return;
    auto = false; goal.tgt = V3.add(d.pos, [0, 6, 0]); goal.dist = 52; goal.pitch = 0.3; let yw = d.ang; while (yw - cam.yaw > Math.PI) yw -= Math.PI * 2; while (yw - cam.yaw < -Math.PI) yw += Math.PI * 2; goal.yaw = yw;
    emit('district', d);
  }
  function focus(pos, dist, pitch) { auto = false; goal.tgt = [pos[0], pos[1], pos[2]]; goal.dist = dist; goal.pitch = pitch; }
  function overview() { auto = true; goal.tgt = [0, 30, 0]; goal.dist = 175; goal.pitch = 0.2; emit('overview'); }

  // ---------- render ----------
  function resize() { DPR = Math.min(G.devicePixelRatio || 1, 2); const r = cv.getBoundingClientRect(); W = r.width; H = r.height; cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); }
  function frame(now) {
    if (!running) return; raf = requestAnimationFrame(frame);
    const t = (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    if (cv.width !== Math.round(cv.getBoundingClientRect().width * DPR)) resize();
    idle += dt; if (auto) goal.yaw += dt * 0.05;
    if (blend) { let q = Math.min(1, (now - blend.t0) / blend.dur); q = q * q * (3 - 2 * q); const o = {}; for (const key in blend.to) o[key] = mixV(blend.from[key], blend.to[key], q); TH = o; if (q >= 1) { TH = blend.to; blend = null; } }
    const k = 1 - Math.exp(-dt * 3.2);
    cam.yaw += (goal.yaw - cam.yaw) * k; cam.pitch += (goal.pitch - cam.pitch) * k; cam.dist += (goal.dist - cam.dist) * k; cam.tgt = V3.lerp(cam.tgt, goal.tgt, k);
    const cp = Math.cos(cam.pitch);
    camPos = V3.add(cam.tgt, [Math.sin(cam.yaw) * cp * cam.dist, Math.sin(cam.pitch) * cam.dist, Math.cos(cam.yaw) * cp * cam.dist]);
    if (camPos[1] < 2) camPos[1] = 2;
    const proj = M4.persp(W < H ? 1.15 : 0.85, W / H, 1, 3200), view = M4.lookAt(camPos, cam.tgt, [0, 1, 0]);
    VP = M4.mul(proj, view); IVP = M4.inv(VP);
    const right = V3.norm([view[0], view[4], view[8]]), rightH = V3.norm([right[0], 0, right[2]]);

    // animate
    DISTRICTS.forEach(d => { d.cur = [d.pos[0], d.pos[1] + Math.sin(t * 0.7 + d.bob) * 0.9, d.pos[2]]; });
    for (const o of objs) {
      if (o.grp) o.p = V3.add(o.grp.cur, o.rel);
      if (o.wave) o.p[1] = o.wave.base + Math.sin(t * 1.3 + o.wave.ph) * 0.45;
      if (o.spin) o.r = [o.r[0], t * o.spin, o.r[2]];
    }
    for (const s of spinners) {
      if (s.axis) s.o.r = [s.o.r[0], t * s.sp, s.o.r[2]];
      if (s.orbit) { const { R, tilt, sp, ph } = s.orbit, a = t * sp + ph; const v = [Math.cos(a) * R, 0, Math.sin(a) * R]; const m = M4.compose([0, 29, 0], [1, 1, 1], [tilt[0], t * (sp / 3), tilt[2]]); const w = M4.xf(m, v); s.o.p = [w[0], w[1], w[2]]; }
    }
    if (me) me.p[1] = 9 + Math.sin(t * 1.1) * 0.6;
    { // 真ん中の上空をくるくる回って泳ぎ続ける：進む向きに頭を向け、曲がる内側へ少し傾き、上下に波打つ
      const path = u => { const a = u * 0.11, R = 27 + Math.sin(u * 0.23) * 4; return [Math.cos(a) * R, 60 + Math.sin(u * 0.42) * 4.5, Math.sin(a) * R]; };
      const p0 = path(t), p1 = path(t + 0.4), dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2], hz = Math.hypot(dx, dz) || 1e-4;
      const wig = Math.sin(t * 1.25) * 0.06;
      whale.k = 1.55 * (1 + Math.sin(t * 0.9) * 0.03); whale.p = p0; whale.r = [0.2 + Math.sin(t * 0.5) * 0.04, Math.atan2(-dz, dx) + wig, Math.atan2(dy, hz) * 0.8];
      whale.M = M4.compose(whale.p, [whale.k, whale.k, whale.k], whale.r); const fl = Math.sin(t * 1.25 - 1.4) * 0.22;
      for (const o of objs) if (o.fluke) o.r = [fl * 0.35, o.r[1], fl]; else if (o.fin) o.r = [Math.sin(t * 0.9) * 0.12 * Math.sign(o.p[2]), o.r[1], o.r[2]]; }
    curT = t;

    gl.viewport(0, 0, cv.width, cv.height);
    gl.clearColor(...TH.horC, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    // sky
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.BLEND);
    let p = P.sky; gl.useProgram(p.p); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(p.a.p); gl.vertexAttribPointer(p.a.p, 2, gl.FLOAT, false, 0, 0);
    gl.uniformMatrix4fv(p.u.uIVP, false, IVP); gl.uniform3fv(p.u.uCam, camPos); gl.uniform3fv(p.u.uTop, TH.topC); gl.uniform3fv(p.u.uHor, TH.horC); gl.uniform3fv(p.u.uSun, TH.sun); gl.uniform3fv(p.u.uSunG, TH.sunG); gl.uniform1f(p.u.uStars, TH.stars); gl.uniform1f(p.u.uTime, t);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // ground
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
    p = P.ground; gl.useProgram(p.p); gl.bindBuffer(gl.ARRAY_BUFFER, ground); gl.enableVertexAttribArray(p.a.aP); gl.vertexAttribPointer(p.a.aP, 3, gl.FLOAT, false, 0, 0);
    gl.uniformMatrix4fv(p.u.uVP, false, VP); gl.uniform3fv(p.u.uOff, [0, 0, 0]);
    gl.uniform3fv(p.u.uGc, TH.gcC); gl.uniform3fv(p.u.uLine, TH.lineC); gl.uniform3fv(p.u.uGlow, TH.glowC); gl.uniform3fv(p.u.uFlow, TH.flowC); gl.uniform3fv(p.u.uFog, TH.horC); gl.uniform3fv(p.u.uCam, camPos); gl.uniform1f(p.u.uFogN, TH.fogN); gl.uniform1f(p.u.uFogF, TH.fogF);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // shadows (blend on ground)
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    p = P.shadow; gl.useProgram(p.p); bindQuad(p); gl.uniformMatrix4fv(p.u.uVP, false, VP); gl.uniform3fv(p.u.uCol, theme === 'night' ? [0.02, 0.01, 0.08] : [0.42, 0.36, 0.7]);
    for (const s of shadows) { const c = s.follow ? [s.follow.p[0], 0.06, s.follow.p[2]] : s.grp ? [s.grp.cur[0], 0.06, s.grp.cur[2]] : s.p; gl.uniform3fv(p.u.uC, [c[0], 0.06, c[2] + s.s * 0.5]); gl.uniform3fv(p.u.uR, [1, 0, 0]); gl.uniform3fv(p.u.uU, [0, 0, -1]); gl.uniform2fv(p.u.uS, [s.s, s.s]); gl.uniform1f(p.u.uA, s.a * (theme === 'night' ? 1.6 : 1)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    for (const f of flames) if (f.av) { gl.uniform3fv(p.u.uC, [f.p[0], 0.07, f.p[2] + 1.6]); gl.uniform2fv(p.u.uS, [3.2, 3.2]); gl.uniform1f(p.u.uA, 0.12); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    // opaque meshes
    gl.disable(gl.BLEND); gl.depthMask(true);
    p = P.mesh; gl.useProgram(p.p); setLight(p);
    const glass = [];
    gl.vertexAttrib4f(p.a.aC, 1, 1, 1, 0); drawCity(p);
    for (const o of objs) { if (o.glass) { glass.push(o); continue; } drawObj(p, o); }
    // glows (additive, no depth write)
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
    p = P.glow; gl.useProgram(p.p); bindQuad(p); gl.uniformMatrix4fv(p.u.uVP, false, VP); gl.uniform3fv(p.u.uR, right); gl.uniform3fv(p.u.uU, [0, 1, 0]);
    const ga = theme === 'night' ? 1 : theme === 'dusk' ? 0.8 : 0.55;
    for (const g of glows) { const c = g.follow ? g.follow.p : g.grp ? V3.add(g.grp.cur, g.rel) : g.p; gl.uniform3fv(p.u.uC, [c[0], c[1] - g.s / 2, c[2]]); gl.uniform2fv(p.u.uS, [g.s, g.s]); gl.uniform3fv(p.u.uCol, g.col); gl.uniform1f(p.u.uA, g.a * ga); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    // flames (premultiplied), sorted back to front
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    p = P.flame; gl.useProgram(p.p); bindQuad(p); gl.uniformMatrix4fv(p.u.uVP, false, VP); gl.uniform3fv(p.u.uR, rightH); gl.uniform3fv(p.u.uU, [0, 1, 0]);
    const fs = flames.map(f => ({ f, d: V3.dot(V3.sub(f.p, camPos), V3.sub(f.p, camPos)) })).sort((a, b) => b.d - a.d);
    let cur = p;
    for (const { f } of fs) {
      const y = f.p[1] + (f.bob !== undefined && !f.me ? Math.sin(t * 1.4 + f.bob) * 0.7 : 0); f.cy = y;
      const sp = f.av && SPR[f.col];
      const want = sp ? P.spr : P.flame;
      if (want !== cur) { cur = want; gl.useProgram(cur.p); bindQuad(cur); gl.uniformMatrix4fv(cur.u.uVP, false, VP); gl.uniform3fv(cur.u.uR, rightH); gl.uniform3fv(cur.u.uU, [0, 1, 0]); }
      gl.uniform3fv(cur.u.uC, [f.p[0], y, f.p[2]]); gl.uniform2fv(cur.u.uS, [f.w, f.h]);
      if (sp) {
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sp.tex); gl.uniform1i(cur.u.uTex, 0);
        gl.uniform1f(cur.u.uF, Math.floor((((t * f.speed * 0.9) / G.Avatar.LOOP + f.seed) % 1) * sp.n)); gl.uniform1f(cur.u.uN, sp.n); gl.uniform1f(cur.u.uA, f.a);
      } else {
        const pal = G.Flame.PAL[f.col];
        gl.uniform1f(cur.u.uT, ((t * f.speed / 1.6) + f.seed) % 1); gl.uniform1f(cur.u.uSeed, f.seed); gl.uniform3fv(cur.u.uCore, pal.core); gl.uniform3fv(cur.u.uMid, pal.mid); gl.uniform3fv(cur.u.uEdge, pal.edge); gl.uniform3fv(cur.u.uBase, pal.base); gl.uniform1f(cur.u.uFace, f.face); gl.uniform1f(cur.u.uAlpha, f.a);
      }
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    // glass
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    p = P.mesh; gl.useProgram(p.p); setLight(p); for (const o of glass) drawObj(p, o);
    // glitter
    gl.blendFunc(gl.ONE, gl.ONE);
    p = P.pts; gl.useProgram(p.p); gl.bindBuffer(gl.ARRAY_BUFFER, ptsBuf);
    gl.enableVertexAttribArray(p.a.aP); gl.vertexAttribPointer(p.a.aP, 3, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(p.a.aC); gl.vertexAttribPointer(p.a.aC, 4, gl.FLOAT, false, 28, 12);
    gl.uniformMatrix4fv(p.u.uVP, false, VP); gl.uniform3fv(p.u.uCam, camPos); gl.uniform1f(p.u.uTime, t); gl.uniform1f(p.u.uPx, H * DPR * (theme === 'night' ? 0.6 : 0.42));
    gl.drawArrays(gl.POINTS, 0, ptsN);
    gl.disableVertexAttribArray(p.a.aC);
    p = P.aura; gl.useProgram(p.p); gl.bindBuffer(gl.ARRAY_BUFFER, auraBuf);
    gl.enableVertexAttribArray(p.a.aP); gl.vertexAttribPointer(p.a.aP, 3, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(p.a.aC); gl.vertexAttribPointer(p.a.aC, 4, gl.FLOAT, false, 28, 12);
    gl.uniformMatrix4fv(p.u.uVP, false, VP); gl.uniform3fv(p.u.uOff, whale.p); gl.uniform1f(p.u.uTime, t); gl.uniform1f(p.u.uPx, H * DPR * 1.1);
    gl.drawArrays(gl.POINTS, 0, auraN); gl.disableVertexAttribArray(p.a.aC);
    { const nd = DISTRICTS.find(x => x.kind === 'nature'); if (nd && ffN) { gl.bindBuffer(gl.ARRAY_BUFFER, ffBuf); gl.enableVertexAttribArray(p.a.aP); gl.vertexAttribPointer(p.a.aP, 3, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(p.a.aC); gl.vertexAttribPointer(p.a.aC, 4, gl.FLOAT, false, 28, 12);
      gl.uniform3fv(p.u.uOff, nd.cur || nd.pos); gl.uniform1f(p.u.uTime, t * 0.35); gl.uniform1f(p.u.uPx, H * DPR * 0.55); gl.drawArrays(gl.POINTS, 0, ffN); gl.disableVertexAttribArray(p.a.aC); } }
    gl.depthMask(true);
    updateLabels();
  }
  function bindQuad(p) { gl.bindBuffer(gl.ARRAY_BUFFER, bbq); gl.enableVertexAttribArray(p.a.aQ); gl.vertexAttribPointer(p.a.aQ, 2, gl.FLOAT, false, 0, 0); }
  function setLight(p) {
    boundMesh = null;
    gl.uniformMatrix4fv(p.u.uVP, false, VP); gl.uniform1f(p.u.uTime, curT); gl.uniform3fv(p.u.uCam, camPos); gl.uniform3fv(p.u.uSun, TH.sun); gl.uniform3fv(p.u.uSunC, TH.sunC); gl.uniform3fv(p.u.uSky, TH.sky); gl.uniform3fv(p.u.uGnd, TH.gnd); gl.uniform3fv(p.u.uFog, TH.horC); gl.uniform1f(p.u.uFogN, TH.fogN); gl.uniform1f(p.u.uFogF, TH.fogF); gl.uniform3fv(p.u.uBandA, TH.bandA); gl.uniform3fv(p.u.uBandB, TH.bandB); gl.uniform1f(p.u.uBand, 0);
  }
  let boundMesh = null; const ID4 = new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
  function drawObj(p, o) {
    const m = o.m; if (boundMesh !== m) { gl.bindBuffer(gl.ARRAY_BUFFER, m.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib); gl.enableVertexAttribArray(p.a.aP); gl.vertexAttribPointer(p.a.aP, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(p.a.aN); gl.vertexAttribPointer(p.a.aN, 3, gl.FLOAT, false, 24, 12); boundMesh = m; }
    if (o.parent) { const k = o.parent.k; gl.uniformMatrix4fv(p.u.uM, false, M4.compose(o.p, o.s, o.r)); gl.uniformMatrix4fv(p.u.uPM, false, o.parent.M); gl.uniform1f(p.u.uWave, 1); gl.uniform1f(p.u.uWT, curT * 1.25); gl.uniform3fv(p.u.uNS, [1 / (k * o.s[0]), 1 / (k * o.s[1]), 1 / (k * o.s[2])]); }
    else { gl.uniformMatrix4fv(p.u.uPM, false, ID4); gl.uniform1f(p.u.uWave, 0); gl.uniformMatrix4fv(p.u.uM, false, M4.compose(o.p, o.s, o.r)); gl.uniform3fv(p.u.uNS, [1 / o.s[0], 1 / o.s[1], 1 / o.s[2]]); }
    gl.uniform1f(p.u.uEarth, o.earth ? 1 : 0); gl.uniform1f(p.u.uBelly, o.belly ? 1 : 0); gl.uniform1f(p.u.uBand, o.band ? 1 : 0);
    const em = o.em + (TH.em && !o.far ? TH.em * 0.6 : 0);
    gl.uniform3fv(p.u.uCol, o.c); gl.uniform3fv(p.u.uEm, [o.c[0] * em, o.c[1] * em, o.c[2] * em]);
    gl.uniform1f(p.u.uSpec, o.spec); gl.uniform1f(p.u.uShin, o.shin); gl.uniform1f(p.u.uRim, o.rim); gl.uniform1f(p.u.uAlpha, o.a);
    if (o.far) { gl.uniform1f(p.u.uFogN, 900); gl.uniform1f(p.u.uFogF, 2400); }
    gl.drawElements(gl.TRIANGLES, m.c, gl.UNSIGNED_SHORT, 0);
    if (o.far) { gl.uniform1f(p.u.uFogN, TH.fogN); gl.uniform1f(p.u.uFogF, TH.fogF); }
  }
  function project(v) { const c = M4.xf(VP, v); if (c[3] <= 0.1) return null; return [(c[0] / c[3] * 0.5 + 0.5) * W, (1 - (c[1] / c[3] * 0.5 + 0.5)) * H, c[3]]; }
  function updateLabels() {
    const tg = cam.tgt;
    const av = LB.filter(l => l.kind === 'a').map(l => ({ l, d: Math.hypot(l.f.p[0] - tg[0], l.f.p[2] - tg[2]) })).sort((a, b) => a.d - b.d);
    const show = new Set(av.slice(0, cam.dist < 70 ? 6 : 3).map(x => x.l)); LB.forEach(l => { if (l.f && l.f.me) show.add(l); });
    for (const l of LB) {
      let v, vis = true;
      if (l.kind === 'd') v = V3.add(l.d.cur || l.d.pos, [0, l.off, 0]); else { v = [l.f.p[0], (l.f.cy || l.f.p[1]) + l.f.h + 0.6, l.f.p[2]]; vis = show.has(l); }
      const s = vis && project(v);
      if (!s || s[0] < -80 || s[0] > W + 80 || s[1] < -40 || s[1] > H + 40) { l.e.style.opacity = 0; l.e.style.pointerEvents = 'none'; continue; }
      const sc = l.kind === 'd' ? Math.max(0.62, Math.min(1.05, 90 / s[2])) : Math.max(0.7, Math.min(1, 60 / s[2]));
      l.e.style.opacity = l.kind === 'd' ? Math.min(1, Math.max(0, 1.4 - s[2] / 260)) : 1; l.e.style.pointerEvents = 'auto';
      l.e.style.transform = `translate3d(${s[0].toFixed(1)}px,${s[1].toFixed(1)}px,0) translate(-50%,-100%) scale(${sc.toFixed(3)})`; l.e.style.zIndex = String(10000 - Math.round(s[2]));
    }
  }

  // ---------- avatar sprite textures ----------
  const SPR = {};
  function loadSprites() {
    if (!G.Avatar || !P.spr) return;
    const cols = [...new Set(flames.filter(f => f.av).map(f => f.col))];
    cols.forEach(c => {
      const res = G.Avatar.strip(c);
      const up = () => {
        let t = SPR[c] && SPR[c].tex;
        if (!t) t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, res.canvas);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        SPR[c] = { tex: t, n: res.n };
      };
      res.ready(up);
    });
  }
  function setMeSprite(c) { if (G.Avatar && P.spr && !SPR[c]) { flames.push({ av: 1, col: c, ghost: 1 }); loadSprites(); flames.pop(); } }

  // ---------- public ----------
  function init(canvas, labelLayer) {
    cv = canvas; labels = labelLayer;
    gl = cv.getContext('webgl', { antialias: true, alpha: false, premultipliedAlpha: true });
    if (!gl) return false;
    P.mesh = prog(MESH_VS, MESH_FS); P.sky = prog(FS_VS, SKY_FS); P.ground = prog(GROUND_VS, GROUND_FS);
    P.glow = prog(BB_VS, GLOW_FS); P.shadow = prog(BB_VS, SHADOW_FS); P.flame = prog(BB_VS, G.Flame.FLAME_FS); if (G.Avatar) P.spr = prog(BB_VS, SPR_FS); P.pts = prog(PT_VS, PT_FS); P.aura = prog(AURA_VS, PT_FS);
    quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    bbq = quad;
    ground = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ground); const S = 2400; gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-S, 0, -S, S, 0, -S, -S, 0, S, S, 0, S]), gl.STATIC_DRAW);
    gl.enable(gl.CULL_FACE); gl.disable(gl.CULL_FACE);
    build(); setTheme(theme); makeLabels(); bindInput(); resize(); loadSprites();
    G.addEventListener('resize', () => running && resize());
    return true;
  }
  function start() { if (running || !gl) return; running = true; t0 = t0 || performance.now(); last = performance.now(); raf = requestAnimationFrame(frame); }
  function stop() { running = false; cancelAnimationFrame(raf); }
  function intro() { cam.dist = 460; cam.pitch = 1.15; cam.yaw = goal.yaw - 1.2; cam.tgt = [0, 40, 0]; overview(); }
  function setMe(o) { if (!me) return; if (o.color) { me.col = o.color; setMeSprite(o.color); } if (o.status) { me.label = o.status; const l = LB.find(x => x.f === me); if (l) l.e.textContent = o.status; } }
  function setCounts(map) { DISTRICTS.forEach(d => { d.count = map[d.id] || d.count; }); if (labels) makeLabels(); }
  G.World = { init, start, stop, intro, flyTo, overview, focusWhale: () => focus(whale.p, 78, 0.18), focus, setTheme, setMe, setCounts, DISTRICTS, on: (e, f) => (listeners[e] = listeners[e] || []).push(f), get ok() { return !!gl; } };
})(window);
