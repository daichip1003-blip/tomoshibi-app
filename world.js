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
  // 行列：xxxTo(o, …) は書き込み先 o に書く（毎フレーム用、メモリを作らない）。xxx(…) は作るとき用
  const M4 = {
    mulTo(o, a, b) { for (let c = 0; c < 4; c++) { const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
        for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b0 + a[4 + r] * b1 + a[8 + r] * b2 + a[12 + r] * b3; } return o; },
    mul(a, b) { return M4.mulTo(new Float32Array(16), a, b); },
    perspTo(o, fov, asp, n, f) { const t = 1 / Math.tan(fov / 2), nf = 1 / (n - f); o.fill(0); o[0] = t / asp; o[5] = t; o[10] = (f + n) * nf; o[11] = -1; o[14] = 2 * f * n * nf; return o; },
    persp(fov, asp, n, f) { return M4.perspTo(new Float32Array(16), fov, asp, n, f); },
    lookAtTo(o, e, c, u) {
      let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2], l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
      let xx = u[1] * zz - u[2] * zy, xy = u[2] * zx - u[0] * zz, xz = u[0] * zy - u[1] * zx; l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
      const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
      o[0] = xx; o[1] = yx; o[2] = zx; o[3] = 0; o[4] = xy; o[5] = yy; o[6] = zy; o[7] = 0; o[8] = xz; o[9] = yz; o[10] = zz; o[11] = 0;
      o[12] = -(xx * e[0] + xy * e[1] + xz * e[2]); o[13] = -(yx * e[0] + yy * e[1] + yz * e[2]); o[14] = -(zx * e[0] + zy * e[1] + zz * e[2]); o[15] = 1; return o; },
    lookAt(e, c, u) { return M4.lookAtTo(new Float32Array(16), e, c, u); },
    composeTo(o, p, s, r) { // T * Ry * Rx * Rz * S
      const rx = r ? r[0] : 0, ry = r ? r[1] : 0, rz = r ? r[2] : 0;
      const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
      // R = Ry*Rx*Rz
      const m00 = cy * cz + sy * sx * sz, m01 = -cy * sz + sy * sx * cz, m02 = sy * cx;
      const m10 = cx * sz, m11 = cx * cz, m12 = -sx;
      const m20 = -sy * cz + cy * sx * sz, m21 = sy * sz + cy * sx * cz, m22 = cy * cx;
      o[0] = m00 * s[0]; o[1] = m10 * s[0]; o[2] = m20 * s[0]; o[3] = 0; o[4] = m01 * s[1]; o[5] = m11 * s[1]; o[6] = m21 * s[1]; o[7] = 0;
      o[8] = m02 * s[2]; o[9] = m12 * s[2]; o[10] = m22 * s[2]; o[11] = 0; o[12] = p[0]; o[13] = p[1]; o[14] = p[2]; o[15] = 1; return o;
    },
    compose(p, s, r) { return M4.composeTo(new Float32Array(16), p, s, r); },
    invTo(o, m) { const a = m;
      const b00 = a[0] * a[5] - a[1] * a[4], b01 = a[0] * a[6] - a[2] * a[4], b02 = a[0] * a[7] - a[3] * a[4], b03 = a[1] * a[6] - a[2] * a[5], b04 = a[1] * a[7] - a[3] * a[5], b05 = a[2] * a[7] - a[3] * a[6], b06 = a[8] * a[13] - a[9] * a[12], b07 = a[8] * a[14] - a[10] * a[12], b08 = a[8] * a[15] - a[11] * a[12], b09 = a[9] * a[14] - a[10] * a[13], b10 = a[9] * a[15] - a[11] * a[13], b11 = a[10] * a[15] - a[11] * a[14];
      let d = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06; if (!d) { o.fill(0); return o; } d = 1 / d;
      const o0 = (a[5] * b11 - a[6] * b10 + a[7] * b09) * d, o1 = (a[2] * b10 - a[1] * b11 - a[3] * b09) * d, o2 = (a[13] * b05 - a[14] * b04 + a[15] * b03) * d, o3 = (a[10] * b04 - a[9] * b05 - a[11] * b03) * d;
      const o4 = (a[6] * b08 - a[4] * b11 - a[7] * b07) * d, o5 = (a[0] * b11 - a[2] * b08 + a[3] * b07) * d, o6 = (a[14] * b02 - a[12] * b05 - a[15] * b01) * d, o7 = (a[8] * b05 - a[10] * b02 + a[11] * b01) * d;
      const o8 = (a[4] * b10 - a[5] * b08 + a[7] * b06) * d, o9 = (a[1] * b08 - a[0] * b10 - a[3] * b06) * d, o10 = (a[12] * b04 - a[13] * b02 + a[15] * b00) * d, o11 = (a[9] * b02 - a[8] * b04 - a[11] * b00) * d;
      const o12 = (a[5] * b07 - a[4] * b09 - a[6] * b06) * d, o13 = (a[0] * b09 - a[1] * b07 + a[2] * b06) * d, o14 = (a[13] * b01 - a[12] * b03 - a[14] * b00) * d, o15 = (a[8] * b03 - a[9] * b01 + a[10] * b00) * d;
      o[0] = o0; o[1] = o1; o[2] = o2; o[3] = o3; o[4] = o4; o[5] = o5; o[6] = o6; o[7] = o7; o[8] = o8; o[9] = o9; o[10] = o10; o[11] = o11; o[12] = o12; o[13] = o13; o[14] = o14; o[15] = o15; return o; },
    inv(m) { return M4.invTo(new Float32Array(16), m); },
    xfTo(o, m, x, y, z) { o[0] = m[0] * x + m[4] * y + m[8] * z + m[12]; o[1] = m[1] * x + m[5] * y + m[9] * z + m[13]; o[2] = m[2] * x + m[6] * y + m[10] * z + m[14]; o[3] = m[3] * x + m[7] * y + m[11] * z + m[15]; return o; },
    xf(m, v) { return M4.xfTo([0, 0, 0, 0], m, v[0], v[1], v[2]); },
  };
  const hex = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
  const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(1234567);
  // linear colour (gamma 2.0 — the shaders use the same sqrt at the end)
  const lin = h => hex(h).map(v => v * v);
  const lum = c => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
  // mute: pull a colour toward a warm grey of the same brightness (linear, returns linear)
  const mute = (h, k) => { const c = lin(h), g = lin('#B8B0A4'), s = lum(c) / lum(g); return c.map((v, i) => v + (g[i] * s - v) * k); };
  // sunlight after passing through the air (same formula as the sky shader)
  const transmit = L => { const od = 0.25 / (Math.max(L[1], 0) + 0.035), b = [0.17, 0.40, 1.0]; return b.map(x => Math.exp(-(x + 0.12) * od)); };
  const GL = h => 'vec3(' + lin(h).map(v => v.toFixed(4)).join(',') + ')';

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
  function torus(R, r, seg = 48, side = 14, arc = Math.PI * 2) { // arc < 2π で輪の一部（半分の輪は中心が local +z 側）
    const P = [], N = [], I = [];
    for (let i = 0; i <= seg; i++) { const u = i / seg * arc, cu = Math.cos(u), su = Math.sin(u);
      for (let j = 0; j <= side; j++) { const v = j / side * Math.PI * 2, cv = Math.cos(v), sv = Math.sin(v);
        P.push((R + r * cv) * cu, r * sv, (R + r * cv) * su); N.push(cv * cu, sv, cv * su); } }
    for (let i = 0; i < seg; i++) for (let j = 0; j < side; j++) { const a = i * (side + 1) + j, b = a + side + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
    return { P, N, I };
  }
  // smooth normals from faces (shared vertices)
  function computeNormals(g) {
    const N = new Array(g.P.length).fill(0), P = g.P;
    for (let i = 0; i < g.I.length; i += 3) {
      const a = g.I[i] * 3, b = g.I[i + 1] * 3, c = g.I[i + 2] * 3;
      const n = V3.cross([P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]]);
      for (const k of [a, b, c]) { N[k] += n[0]; N[k + 1] += n[1]; N[k + 2] += n[2]; }
    }
    for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
    g.N = N; return g;
  }
  // flat-shaded copy (each triangle its own vertices) — for crisp facets
  function facet(g) {
    const P = [], I = [];
    for (let i = 0; i < g.I.length; i++) { const k = g.I[i] * 3; P.push(g.P[k], g.P[k + 1], g.P[k + 2]); I.push(i); }
    return computeNormals({ P, I });
  }
  // rocky floating island: flat top (y=0.1), bevelled lip, ragged inverted cone with hanging spurs
  function rockIsland(seed) {
    const A = 36, RINGS = 14, P = [], I = [];
    const hs = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7 + seed * 74.7) * 43758.5453; return x - Math.floor(x); };
    const vn = (x, y, per) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      const h = (i, j) => hs(((i % per) + per) % per, j);
      return (h(xi, yi) * (1 - sx) + h(xi + 1, yi) * sx) * (1 - sy) + (h(xi, yi + 1) * (1 - sx) + h(xi + 1, yi + 1) * sx) * sy; };
    const spurs = [0, 1, 2, 3].map(k => [hs(k, 9) * A, 0.25 + hs(k, 5) * 0.35]);
    const depth = j => { let d = 0.8 + 0.35 * vn(j / A * 6, 3.3, 6); for (const [c, s] of spurs) { let dj = Math.abs(j - c); dj = Math.min(dj, A - dj); d += s * Math.exp(-dj * dj / 2.2); } return Math.max(0.7, Math.min(1.4, d)); };
    for (let i = 0; i < RINGS; i++) for (let j = 0; j < A; j++) {
      const a = j / A * Math.PI * 2; let r, y;
      if (i === 0) { r = 0; y = 0.1; } else if (i === 1) { r = 0.97; y = 0.1; } else if (i === 2) { r = 1; y = 0.06; }
      else {
        const u = (i - 2) / (RINGS - 3), t = i / (RINGS - 1), amp = 0.05 + 0.3 * t;
        const nz = vn(j / A * 9, i * 0.8 + seed, 9) * 0.65 + vn(j / A * 18, i * 1.7 + seed * 2, 18) * 0.35;
        const dj = depth(j); let spur = 0; for (const [c] of spurs) { let d = Math.abs(j - c); d = Math.min(d, A - d); spur = Math.max(spur, Math.exp(-d * d / 1.5)); }
        r = 0.99 * Math.pow(1 - u, 0.7 + spur * 0.5 * u) * (1 + amp * (nz - 0.5) * 2);
        if (i === RINGS - 1) r = 0.02 + 0.04 * hs(j, 2);
        y = -(0.02 + Math.pow(u, 0.9) * 1.05 * dj);
      }
      P.push(r * Math.cos(a), y, r * Math.sin(a));
    }
    for (let i = 0; i < RINGS - 1; i++) for (let j = 0; j < A; j++) { const a = i * A + j, b = i * A + (j + 1) % A, c = a + A, d = b + A; I.push(a, c, b, b, c, d); }
    const g = computeNormals({ P, I });
    if (g.N[1] < 0) for (let i = 0; i < g.N.length; i++) g.N[i] = -g.N[i];
    return g;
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
  const PREC = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`;
  // shared: linear light -> ACES -> saturation -> gamma 2.0, and aerial perspective
  const ATMO = `uniform vec3 uL,uSunC,uFog,uSunG; uniform vec4 uAtm;
vec3 tone(vec3 c){c*=uAtm.z;c=(c*(2.51*c+0.03))/(c*(2.43*c+0.59)+0.14);
 float l=dot(c,vec3(0.2126,0.7152,0.0722));c=mix(vec3(l),c,uAtm.w);return sqrt(clamp(c,0.0,1.0));}
vec3 fogC(vec3 d){float s=max(dot(d,uL),0.0);return uFog+uSunG*(pow(s,6.0)*0.5+pow(s,32.0)*0.6);}
vec3 atmo(vec3 c,vec3 wp,vec3 cam,float fn,float fd){vec3 v=wp-cam;float dist=length(v);
 float k=1.0-exp(-max(dist-abs(fn),0.0)*fd);if(fn>=0.0)k*=mix(1.0,0.6,smoothstep(0.0,90.0,wp.y));
 return mix(c,fogC(v/dist),k);}
`;
  const NOISE3 = `float h31(vec3 p){p=fract(p*0.3183099+0.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.0-2.0*f);
return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb3(vec3 p){float v=0.0,a=0.5;for(int i=0;i<4;i++){v+=a*n3(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=0.5;}return v;}
// fbm that fades out octaves smaller than a pixel (fp = pixel footprint in p units)
float fbL(vec3 p,float fp){float v=0.0,a=0.5;for(int i=0;i<4;i++){float w=1.0-smoothstep(0.2,0.5,fp);v+=a*mix(0.5,n3(p),w);p=p*2.03+vec3(1.7,9.2,3.1);a*=0.5;fp*=2.03;}return v;}
`;
  const NOISE2 = `float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
`;
  // material ids (uMatP.w): -1 plain, 0 plaster, 1 floating island, 2 metal, 3 old stone
  const MESH_FS = PREC + ATMO + NOISE3 + `varying vec3 vW,vN,vLp;varying vec4 vC;
uniform vec3 uCol,uEm,uCam,uSky,uGnd,uBandA,uBandB;uniform vec4 uMatP,uF1,uF2,uF3;
#define uRim uF1.x
#define uAlpha uF1.y
#define uFogN uF1.z
#define uFogD uF1.w
#define uEarth uF2.x
#define uBelly uF2.y
#define uTime uF2.z
#define uBand uF2.w
#define uBaseY uF3.x
#define uSeed uF3.y
#define uTopK uF3.z
void main(){float pxW=length(uCam-vW)*0.0026;float pxL=pxW/uF3.w;
if(uBand>0.5){float an=atan(vLp.z,vLp.x)*60.0;float y=vLp.y+0.5;float row=floor(y*9.0);
 float cell=h31(vec3(floor(an*(1.0+mod(row,3.0))),row,floor(uTime*1.5+row)));
 float on=step(0.58,cell)*step(0.12,fract(y*9.0))*step(fract(y*9.0),0.86);
 float edge=smoothstep(0.0,0.04,y)*smoothstep(1.0,0.96,y);float bar=step(0.9,fract(y*4.5+0.05));
 vec3 bc=mix(uBandA,uBandB,on*0.9+bar*0.5);bc=mix(uFog,bc,0.62*edge);gl_FragColor=vec4(tone(bc),1.0);return;}
vec3 N=normalize(vN);vec3 V=normalize(uCam-vW);if(dot(N,V)<0.0)N=-N;
vec3 base=uCol*vC.rgb;vec3 em=uEm+vC.rgb*vC.a;float earth=0.0;
float r=uMatP.x,mt=uMatP.y,bp=uMatP.z,h=0.0;
if(uEarth>0.5){earth=1.0;vec3 q=vLp*vec3(3.0,1.5,3.0);float n=fb3(q*1.7+3.0);float land=smoothstep(0.5,0.535,n);float up=-vLp.x;
 vec3 ocean=mix(${GL('#0B2545')},${GL('#1F5C8A')},smoothstep(-0.35,0.45,up));
 float n2v=n3(q*4.3);vec3 landC=mix(mix(${GL('#8A7650')},${GL('#7A7A48')},smoothstep(0.3,0.55,n2v)),${GL('#3E5A2C')},smoothstep(0.5,0.72,n2v));
 landC=mix(landC,${GL('#9A8E7C')},smoothstep(0.66,0.74,n));base=mix(ocean,landC,land);r=mix(0.28,0.85,land);
 float cw=smoothstep(0.58,0.8,n3(q*2.2+vec3(uTime*0.03,0.0,0.0))*0.6+n3(q*5.1)*0.4);base=mix(base,${GL('#E9ECEF')},cw*0.75);r=mix(r,0.9,cw);
 float belly=smoothstep(0.1,0.26,vLp.x)*uBelly;float gr=0.5+0.5*sin(vLp.z*70.0);base=mix(base,mix(${GL('#AEB8C4')},${GL('#7C8794')},gr*0.55),belly);r=mix(r,0.6,belly);
 float nk=1.0-smoothstep(0.3,0.9,uAtm.x);
 vec3 cq=floor(q*14.0);vec3 fq=fract(q*14.0)-0.5;float cl=step(0.8,h31(cq))*land*(1.0-cw)*(1.0-belly)*(1.0-smoothstep(0.1,0.22,length(fq)));em+=vec3(1.0,0.62,0.28)*cl*(0.775+0.225*sin(uTime*3.0+h31(cq+7.0)*40.0))*0.9*nk;}
else if(uMatP.w>2.5){ // old stone (ruin pillars)
 h=fbL(vLp*vec3(3.0,12.0,3.0)+uSeed,pxL*12.0);float st=mix(0.5+0.5*sin(vLp.y*30.0+h*6.0),0.5,smoothstep(0.1,0.3,pxL*30.0));
 base=mix(${GL('#8E8678')},${GL('#BDB4A4')},h)*mix(0.85,1.05,st);
 base=mix(base,${GL('#4F6A35')},smoothstep(0.0,-0.5,vLp.y)*smoothstep(0.3,0.7,h)*0.8);h+=st*0.2;}
else if(uMatP.w>1.5){}
else if(uMatP.w>0.5){ // floating island
 if(vLp.y<0.06){h=fbL(vLp*vec3(5.0,9.0,5.0)+uSeed,pxL*9.0);float st=mix(0.5+0.5*sin(vLp.y*38.0+h*7.0),0.5,smoothstep(0.1,0.3,pxL*38.0));
  base=mix(${GL('#5A5047')},${GL('#9C8F7E')},h)*mix(0.82,1.05,st);
  base=mix(base,${GL('#4F6A35')},smoothstep(0.55,0.85,N.y)*smoothstep(-0.3,0.05,vLp.y));
  r=0.9;bp=1.0;h+=st*0.25;}
 else if(uTopK>0.5){float g=fbL(vLp*vec3(14.0,1.0,14.0),pxL*14.0);base=mix(${GL('#4E6B2E')},${GL('#7F8F45')},g);
  base=mix(base,${GL('#A29A5C')},smoothstep(0.62,0.75,n3(vLp*4.0))*0.6);r=0.85;bp=0.3;h=g;}
 else{vec2 q=vLp.xz*22.0;q.y+=floor(q.x)*0.5;vec2 id=floor(q);vec2 f=fract(q);
  float gr=smoothstep(0.0,0.06,min(min(f.x,1.0-f.x),min(f.y,1.0-f.y)));float lo=smoothstep(0.05,0.2,pxL*22.0);gr=mix(gr,0.88,lo);
  base=${GL('#CFC7B8')}*(0.85+0.2*mix(h31(vec3(id,1.0)),0.5,lo))*mix(0.55,1.0,gr);r=0.7;bp=0.5*(1.0-lo);h=gr;}}
else if(uMatP.w>-0.5){float n0=n3(vW*0.35);h=n0*0.5+mix(n3(vW*3.1),0.5,smoothstep(0.2,0.5,pxW*3.1))*0.5;base*=0.9+0.18*n0;}
#ifdef BUMP
if(bp>0.0){vec3 dpx=dFdx(vW),dpy=dFdy(vW);float hx=dFdx(h),hy=dFdy(h);vec3 r1=cross(dpy,N),r2=cross(N,dpx);
float det=dot(dpx,r1);N=normalize(abs(det)*N-bp*sign(det)*(hx*r1+hy*r2));}
#endif
r=max(r,0.12);float a2=r*r*r*r;
float NdL=max(dot(N,uL),0.0),NdV=max(dot(N,V),0.001);vec3 H=normalize(uL+V);float NdH=max(dot(N,H),0.0);
float dd=NdH*NdH*(a2-1.0)+1.0;float D=a2/(dd*dd);
vec3 F0=mix(vec3(0.04),base,mt);vec3 F=F0+(1.0-F0)*pow(1.0-max(dot(H,V),0.0),5.0);
float k=(r+1.0)*(r+1.0)/8.0;float Vis=0.25/((NdL*(1.0-k)+k)*(NdV*(1.0-k)+k));
vec3 sun=uSunC*uAtm.x*NdL;
vec3 amb=mix(uGnd,uSky,N.y*0.5+0.5);
vec3 R=reflect(-V,N);vec3 env=mix(uGnd,uSky*1.3,smoothstep(-0.2,0.4,R.y));
vec3 Fe=F0+(1.0-F0)*pow(1.0-NdV,5.0)*(1.0-r);
float ao=mix(0.5,1.0,smoothstep(0.0,1.6,vW.y-uBaseY));
vec3 c=base*(1.0-mt)*(sun+amb*ao)+D*Vis*F*sun+env*Fe*ao*(1.0-r*0.6)+em;
float f=pow(1.0-NdV,3.0);c+=f*uRim*mix(uSky,vec3(0.6),0.3)+earth*pow(1.0-NdV,4.0)*vec3(0.25,0.45,0.9)*0.35;
c=atmo(c,vW,uCam,uFogN,uFogD);gl_FragColor=vec4(tone(c),clamp(uAlpha+Fe.g*(1.0-uAlpha)*0.8,0.0,1.0));}`;
  const FS_VS = `attribute vec2 p;varying vec2 vS;void main(){vS=p;gl_Position=vec4(p,0.9999,1.0);}`;
  const SKY_FS = PREC + ATMO + `varying vec2 vS;uniform mat4 uIVP;uniform vec3 uCam,uTop,uHor;uniform vec4 uHz;uniform vec2 uSt;
float h3(vec3 p){p=fract(p*0.3183099+0.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
vec3 scatter(vec3 d){float mu=dot(d,uL);float zv=max(d.y,0.0);
 vec3 bR=vec3(0.17,0.40,1.0);float bM=0.12;
 vec3 extS=exp(-(bR+bM)*0.25/(max(uL.y,0.0)+0.035));
 vec3 extV=exp(-(bR+bM)*0.25/(zv+0.035));
 float pR=0.75*(1.0+mu*mu);float g=0.76;float pM=(1.0-g*g)/(12.566*pow(1.0+g*g-2.0*g*mu,1.5));
 return (bR*pR+bM*pM*2.5)/(bR+bM)*(1.0-extV)*extS*uAtm.x;}
void main(){vec4 a=uIVP*vec4(vS,1.0,1.0);vec3 d=normalize(a.xyz/a.w-uCam);float mu=dot(d,uL);
vec3 sc=scatter(d);sc=max(mix(vec3(dot(sc,vec3(0.2126,0.7152,0.0722))),sc,1.5),0.0);
vec3 c=mix(sc,mix(uHor,uTop,pow(smoothstep(-0.02,uHz.w,d.y),0.8)),uHz.x);
if(d.y<0.0)c=fogC(d);else c=mix(c,fogC(d),exp(-d.y*uHz.y));
float disk=mix(smoothstep(0.99965,0.9999,mu)*40.0,smoothstep(0.9997,0.99985,mu)*6.0,uHz.z);
float lo=max(uHz.z,smoothstep(0.1,0.3,uL.y)),up=step(0.0,uL.y+0.02);vec3 sd=pow(uSunC,vec3(5.0));sd*=1.3/max(sd.r,0.001);
c=mix(c,sd,smoothstep(0.99965,0.9999,mu)*(1.0-lo)*up);
c+=uSunC*(disk*lo*lo*up+pow(max(mu,0.0),400.0)*1.5*(1.0-uHz.z*0.7)*mix(0.2,1.0,lo));
if(uSt.x>0.0){vec3 q=d*180.0;vec3 i=floor(q);float rr=h3(i);if(rr>0.985){vec3 f=fract(q)-0.5;float st=1.0-smoothstep(0.0,0.16,length(f));c+=vec3(st*uSt.x*0.5*(0.6+0.4*sin(uSt.y*3.0+rr*90.0)))*smoothstep(0.0,0.2,d.y);}}
gl_FragColor=vec4(tone(c),1.0);}`;
  const GROUND_VS = `attribute vec3 aP;uniform mat4 uVP;uniform vec3 uOff;varying vec3 vW;void main(){vW=aP+uOff;gl_Position=uVP*vec4(vW,1.0);}`;
  const GROUND_FS = PREC + ATMO + NOISE2 + `varying vec3 vW;uniform vec3 uGc,uLine,uGlow,uCam,uFlow,uSky;uniform vec2 uFg;
void main(){float dist=length(uCam-vW);float r=length(vW.xz);vec2 q=vW.xz/170.0;
float w=n2(q*1.3)*2.0+n2(q*2.9+7.0)*0.8;float fl=sin(w*5.0+r/55.0);
float rib=smoothstep(0.72,0.9,fl)*(1.0-smoothstep(0.93,1.0,fl))*smoothstep(40.0,90.0,r);
float rib2=smoothstep(0.96,0.995,sin(w*9.0-r/30.0))*0.6*smoothstep(40.0,90.0,r);
vec3 alb=uGc*(0.94+0.12*n2(vW.xz/60.0));alb*=1.0+(n2(vW.xz*0.8)-0.5)*0.12*(1.0-smoothstep(30.0,80.0,dist));
alb=mix(alb,uFlow*0.9,clamp(rib*0.75+rib2*0.4,0.0,1.0));
float big=smoothstep(0.012,0.0,abs(fract(r/64.0)-0.5)-0.488)*smoothstep(900.0,200.0,r)*0.5;alb=mix(alb,uLine,big);
alb=mix(alb,uGlow,exp(-r/40.0)*0.45);float rings=smoothstep(0.08,0.0,abs(fract(r/12.0)-0.5)-0.44)*exp(-r/90.0)*0.35;alb=mix(alb,uLine,rings);
vec3 V=normalize(uCam-vW);float NdV=max(V.y,0.0);
vec3 c=alb*(uSunC*uAtm.x*max(uL.y,0.0)+uSky)+uSunC*uAtm.x*0.25*pow(1.0-NdV,5.0)*pow(max(dot(reflect(-V,vec3(0,1,0)),uL),0.0),16.0);
c=atmo(c,vW,uCam,uFg.x,uFg.y);gl_FragColor=vec4(tone(c),1.0);}`;
  // soft noise clouds on camera-facing cards
  const CLOUD_FS = PREC + ATMO + NOISE2 + `varying vec2 vUv;uniform float uSeed,uTime,uA,uFogK,uSilver;uniform vec2 uSunUV;uniform vec3 uShade;
float fb2(vec2 p){float v=0.0,a=0.5;for(int i=0;i<4;i++){v+=a*n2(p);p=p*2.07+vec2(5.3,1.9);a*=0.5;}return v;}
float sh(vec2 u){vec2 q=(u-vec2(0.5,0.4))*vec2(1.0,2.0);return 1.0-length(q)*1.9;}
void main(){float s=sh(vUv);if(s<-0.35){gl_FragColor=vec4(0.0);return;}
 vec2 p=vUv*vec2(2.4,1.0)+vec2(uSeed,uSeed*1.7);p.x+=uTime*0.004;
 float d=clamp((fb2(p*3.0)+s-0.45)*2.8,0.0,1.0)*smoothstep(0.02,0.2,vUv.y)*smoothstep(0.0,0.2,vUv.x)*smoothstep(1.0,0.8,vUv.x)*smoothstep(1.0,0.85,vUv.y);
 if(d<0.003){gl_FragColor=vec4(0.0);return;}
 vec2 o=uSunUV*0.07;float d2=clamp((fb2((p+o*vec2(2.4,1.0))*3.0)+sh(vUv+o)-0.45)*2.8,0.0,1.0);
 float lit=exp(-d2*1.8);vec3 c=mix(uShade,uSunC*uAtm.x*0.9,lit)+uSunC*uAtm.x*pow(1.0-d,3.0)*0.6*uSilver;
 c*=mix(0.78,1.0,smoothstep(0.1,0.6,vUv.y));c=mix(c,uFog,uFogK);gl_FragColor=vec4(tone(c)*d*uA,d*uA);}`;
  // wind-blown grass: one triangle per blade, all in one draw
  const GRASS_VS = `attribute vec3 aP;attribute vec4 aC;uniform mat4 uVP;uniform vec3 uOff;uniform float uTime;varying float vTip,vR;varying vec3 vW;
void main(){vec2 wd=vec2(0.94,0.34);float tip=aC.z;
float gust=0.55+0.45*sin(dot(aC.xy,wd)*0.08-uTime*0.35);
float b=(0.6+0.5*sin(dot(aC.xy,wd)*0.45-uTime*1.7+aC.w*2.0))*gust*tip*tip;
vec3 p=aP+uOff;p.xz+=wd*b*0.32;p.y-=b*b*0.1;vTip=tip;vR=aC.w;vW=p;gl_Position=uVP*vec4(p,1.0);}`;
  const GRASS_FS = PREC + ATMO + `varying float vTip,vR;varying vec3 vW;uniform vec3 uCam,uSky;uniform vec2 uFg;
void main(){vec3 col=mix(${GL('#2F4320')},${GL('#8C9A4E')},vTip)*(0.85+0.3*vR);
vec3 c=col*(uSky*0.9+uSunC*uAtm.x*(0.35+0.5*vTip));
c+=uSunC*uAtm.x*pow(max(dot(normalize(vW-uCam),uL),0.0),3.0)*vTip*0.6;
c=atmo(c,vW,uCam,uFg.x,uFg.y);gl_FragColor=vec4(tone(c),1.0);}`;
  const BB_VS = `attribute vec2 aQ;uniform mat4 uVP;uniform vec3 uC,uR,uU;uniform vec2 uS;varying vec2 vUv;
void main(){vUv=aQ*0.5+0.5;vec3 p=uC+uR*aQ.x*uS.x*0.5+uU*vUv.y*uS.y;gl_Position=uVP*vec4(p,1.0);}`;
  const GLOW_FS = `precision mediump float;varying vec2 vUv;uniform vec3 uCol;uniform float uA;
void main(){vec2 q=vUv-vec2(0.5);float r=length(q)*2.0;float a=exp(-r*r*4.0)*uA*(1.0-smoothstep(0.8,1.0,r));gl_FragColor=vec4(uCol*a,0.0);}`;
  const SHADOW_FS = `precision mediump float;varying vec2 vUv;uniform float uA;uniform vec3 uCol;
void main(){float r=length(vUv-vec2(0.5))*2.0;float a=(1.0-smoothstep(0.15,1.0,r))*uA;gl_FragColor=vec4(uCol*a,a);}`;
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

  // uMe = 自分の灯の胸の位置(xyz)と、ホタルが寄ってくる半径(w)。uMk = 寄ってくる強さ（0 で何もしない。クジラのまわりの粒は 0）
  const AURA_VS = `attribute vec3 aP;attribute vec4 aC;uniform mat4 uVP;uniform vec3 uOff;uniform float uTime,uPx,uMk;uniform vec4 uMe;varying vec4 vC;
void main(){float a=uTime*(0.12+aC.a*0.25)+aC.a*6.28;float c=cos(a),s=sin(a);vec3 p=vec3(aP.x*c-aP.z*s,aP.y+sin(uTime*0.9+aC.a*20.0)*1.6,aP.x*s+aP.z*c)+uOff;
float tw=0.5+0.5*sin(uTime*(2.5+aC.a*3.0)+aC.a*50.0);float k=0.0;
if(uMk>0.0){vec3 dv=(p-uMe.xyz)*vec3(1.0,0.4,1.0);k=uMk*(1.0-smoothstep(uMe.w*0.6,uMe.w,length(dv)));
 float b=uTime*(2.2+aC.a*2.0)+aC.a*40.0;float rr=0.7+aC.a*0.9;
 p=mix(p,uMe.xyz+vec3(cos(b)*rr,0.25+sin(b*1.3)*0.45,sin(b)*rr),k*0.85);}
vC=vec4(aC.rgb*(1.0+k*1.4),max(tw,k));gl_Position=uVP*vec4(p,1.0);gl_PointSize=clamp(uPx*(0.7+aC.a)*(1.2+tw)*(1.0+k*0.8)/gl_Position.w,1.5,36.0);}`;
  // a far flock of birds (day/dusk: little V silhouettes) / lights (night): all 28 in one POINTS draw
  const BIRD_VS = `attribute vec4 aB;uniform mat4 uVP;uniform vec3 uOff;uniform vec2 uHd;uniform float uT,uPx;varying float vF,vK;
void main(){float w=aB.w;vec3 b=aB.xyz*vec3(1.7,1.8,2.6)+vec3(sin(uT*0.7+w*6.28),sin(uT*0.9+w*9.0)*0.5,cos(uT*0.6+w*5.0))*1.2;
vec3 f=vec3(uHd.x,0.0,uHd.y),sd=vec3(-uHd.y,0.0,uHd.x);vec3 p=uOff+sd*b.x+vec3(0.0,b.y,0.0)-f*b.z;
vF=0.5+0.5*sin(uT*7.0+w*40.0);vK=step(0.5,fract(w*7.0));gl_Position=uVP*vec4(p,1.0);gl_PointSize=clamp(uPx/gl_Position.w,2.0,14.0);}`;
  const BIRD_FS = `precision mediump float;varying float vF,vK;uniform vec4 uBc;uniform float uMode;
void main(){vec2 q=gl_PointCoord-0.5;
if(uMode>0.5){float r=length(q);float a=((1.0-smoothstep(0.0,0.16,r))+exp(-r*r*20.0)*0.55)*uBc.a*(0.75+0.25*vF);
 gl_FragColor=vec4(mix(vec3(1.0,0.824,0.478),vec3(0.91,0.94,1.0),vK)*a,0.0);return;}
float ax=abs(q.x);float sl=mix(-0.5,0.7,vF);float d=abs(-q.y-0.06-ax*sl)/sqrt(1.0+sl*sl);
float a=(1.0-smoothstep(0.035,0.075,d))*(1.0-smoothstep(0.38,0.46,ax));a=max(a,1.0-smoothstep(0.03,0.06,length(q+vec2(0.0,0.06))));a*=uBc.a;
gl_FragColor=vec4(uBc.rgb*a,a);}`;

  // ---------- engine ----------
  let birdBuf = null, flock = null, flockNext = 3, gl, cv, labels, W = 0, H = 0, DPR = 1, running = false, raf = 0, t0 = 0, last = 0;
  const P = {}; let meshes = {}, quad, bbq, ground, ptsBuf, ptsN = 0, extIdx;
  const cam = { yaw: 0.5, pitch: 0.3, dist: 140, tgt: [0, 34, 0] }, goal = { yaw: 0.5, pitch: 0.3, dist: 140, tgt: [0, 34, 0] };
  // 毎フレーム使い回す行列・作業用の配列（frame() の中でメモリを作らない）
  const proj = new Float32Array(16), view = new Float32Array(16), VP = new Float32Array(16), IVP = new Float32Array(16), TM = new Float32Array(16), TM2 = new Float32Array(16), ROT = new Float32Array(16);
  const camPos = [0, 0, 0], T3a = [0, 0, 0], T4 = [0, 0, 0, 0], LN = [0, 0, 1], right = [1, 0, 0], rightH = [1, 0, 0], UP3 = [0, 1, 0], ONE3 = [1, 1, 1], ZERO3 = [0, 0, 0];
  const byFar = (a, b) => b._d - a._d, byNear = (a, b) => a._d - b._d, ORB_C = [0, 29, 0], GLASS = [];
  let NAT = null, LA = [], idle = 0, theme = 'night', TH = null, auto = true, curT = 0, auraBuf, auraN = 0, ffBuf, ffN = 0, blend = null;
  const whale = { p: [0, 58, 0], r: [0, 0, 0], k: 1, M: new Float32Array(16) };
  const objs = [], skyObjs = [], flames = [], glows = [], shadows = [], spinners = [], clouds = [];
  let sunAz = 0.62, SUN_OFF = 0.12, der = null, dprCap = 2, dtAvg = 1 / 60, dtT = 0, dprDone = false, draws = 0;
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
  // material: rough, metal, bump, mat (-1 plain, 0 plaster, 1 island, 2 metal, 3 old stone); base = height of the surface it stands on (contact darkening)
  function add(m, o, list) { const x = Object.assign({ m, p: [0, 0, 0], s: [1, 1, 1], r: [0, 0, 0], col: '#ffffff', em: 0, rough: 0.65, metal: 0, bump: 0.12, mat: 0, rim: 0, a: 1, seed: 0, top: 0 }, o); x.c = Array.isArray(x.col) ? x.col : lin(x.col); (list || objs).push(x); return x; }
  const PLASTER = '#E9E4DA';
  const METAL = o => Object.assign({ mat: 2, metal: 1, rough: 0.3, bump: 0 }, o);

  // ---------- districts / content ----------
  const PAST = { pink: '#FF8FC8', mint: '#5EE0B5', sky: '#74C0FC', lemon: '#FFD43B', lav: '#B197FC', peach: '#FFA94D', rose: '#FF6B9A', blue: '#5C7CFA' };
  const DISTRICTS = [
    { id: 'nature', name: '大自然', sub: '夕暮れの草原と浮島。ホタルの中で、ゆっくり話す', col: '#9BE07A', kind: 'nature', go: null },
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
    const isls = [mesh(rockIsland(1.7)), mesh(rockIsland(4.3)), mesh(rockIsland(8.9))];
    const cyl = mesh(lathe([[0, -0.5], [0.94, -0.5], [1, -0.44], [1, 0.44], [0.94, 0.5], [0, 0.5]], 32));
    const tile = mesh(lathe([[0, 0], [0.88, 0], [1, 0.15], [1, 0.75], [0.86, 1], [0, 1]], 20));
    const cone = mesh(lathe([[0, 0], [1, 0], [0, 1]], 28));
    const dia = mesh(facet(lathe([[0, -1], [0.7, 0], [0, 0.8]], 6)));
    const half = mesh(torus(1, 0.012, 48, 6, Math.PI)), tor = mesh(torus(1, 0.06, 72, 10)), torT = mesh(torus(1, 0.22, 48, 14)), bx = mesh(box());
    const rimP = [[0.97, -0.04], [1, -0.02], [1, 0.02], [0.97, 0.04]];
    const rimM = mesh(lathe(rimP, 64)), lineM = mesh(lathe(rimP.map(([r, y]) => [r, y * 0.4]), 64));
    const prism = mesh(facet(lathe([[0, -0.5], [0.9, -0.5], [1, -0.45], [1, 0.45], [0.9, 0.5], [0, 0.5]], 8)));
    meshes = { sph, isls, cyl, tile, cone, dia, tor, torT, bx, rimM, lineM, prism };
    objs.length = skyObjs.length = flames.length = glows.length = shadows.length = spinners.length = 0;
    // island rim: thin brass edge + a thin line of light in the plaza colour (replaces the fat pastel donut)
    const rim = (put, R, y, col) => { put(METAL({ m: rimM, p: [0, y, 0], s: [R * 1.005, 4, R * 1.005], col: '#8C7A55' })); put({ m: lineM, p: [0, y - 0.28, 0], s: [R * 1.012, 4, R * 1.012], col, em: 0.5, rough: 0.4, mat: -1 }); };

    // --- central hub ---
    add(isls[0], { p: [0, 10, 0], s: [17, 8, 17], mat: 1, seed: 3.1, top: 0, base: -1000 });
    rim(o => add(o.m, o), 17, 10.6, '#FFD27A');
    add(cyl, { p: [0, 15.5, 0], s: [2.4, 9, 2.4], col: PLASTER, base: 10.8 });
    add(cyl, { p: [0, 12.2, 0], s: [5.5, 1.2, 5.5], col: PLASTER, base: 10.8 });
    add(torT, METAL({ p: [0, 20, 0], s: [3.6, 0.8, 3.6], col: '#C9A35A', em: 0.06, base: -1000 }));
    flames.push({ p: [0, 21.5, 0], w: 11, h: 13.75, col: 'tomoshibi', face: 1, seed: 1.3, speed: 0.55, a: 1, hub: 1 });
    glows.push({ p: [0, 19, 0], s: 42, col: hex('#FFB347'), a: 0.85 });
    const orb = add(sph, { p: [0, 29, 0], s: [9.5, 9.5, 9.5], col: '#DDE7FF', a: 0.12, rough: 0.12, rim: 0.6, glass: 1, mat: -1, base: -1000 });
    add(dia, { p: [0, 44, 0], s: [2.2, 3, 2.2], col: '#FFE066', em: 0.25, rough: 0.3, mat: -1, spin: 0.8, base: -1000 });
    glows.push({ p: [0, 41.5, 0], s: 12, col: hex('#FFE066'), a: 0.5 });
    const torS = mesh(torus(1, 0.022, 96, 8)); // thin brass lines (was a fat pastel tube)
    [[13, '#FF8FC8', [0.35, 0, 0.2], 0.25], [15.2, '#5EE0B5', [-0.3, 0, 0.4], -0.18], [17.4, '#74C0FC', [0.15, 0, -0.45], 0.12]].forEach(([R, c, r, sp], i) => {
      const ring = add(torS, METAL({ p: [0, 29, 0], s: [R, R, R], r, col: mute(c, 0.7), em: 0.03, rough: 0.35, base: -1000 })); spinners.push({ o: ring, sp, axis: 1 });
      const sat = add(sph, { p: [0, 29, 0], s: [0.45, 0.45, 0.45], col: mute(c, 0.7), em: 0.12, rough: 0.35, mat: -1, base: -1000 }); spinners.push({ o: sat, orbit: { R, tilt: r, sp: sp * 3, ph: i * 2 } });
    });
    shadows.push({ p: [0, 0.05, 0], s: 46, a: 0.16, h: 12 });

    // --- earth whale (breathes above the hub) ---
    const wbody = mesh(lathe([[0, -1], [0.07, -0.93], [0.16, -0.78], [0.29, -0.5], [0.39, -0.18], [0.44, 0.15], [0.44, 0.42], [0.4, 0.66], [0.32, 0.84], [0.2, 0.95], [0.09, 0.99], [0, 1]], 48));
    const W = o => add(o.m, Object.assign({ parent: whale, earth: 1, col: '#7FA0C8', rough: 0.35, mat: -1, bump: 0, rim: 0.25, base: -1000 }, o));
    W({ m: wbody, p: [0, 0, 0], s: [9.5, 13, 10], r: [0, 0, -Math.PI / 2], belly: 1 });
    W({ m: sph, p: [3.5, -3.2, 5.2], s: [4.2, 0.6, 1.7], r: [0, -0.6, -0.35], fin: 1 });
    W({ m: sph, p: [3.5, -3.2, -5.2], s: [4.2, 0.6, 1.7], r: [0, 0.6, -0.35], fin: 1 });
    W({ m: sph, p: [-14.2, 0.3, 2.8], s: [3.4, 0.6, 4.4], r: [0, 0.55, 0], fluke: 1 });
    W({ m: sph, p: [-14.2, 0.3, -2.8], s: [3.4, 0.6, 4.4], r: [0, -0.55, 0], fluke: 1 });
    [3.9, -3.9].forEach(z => { add(sph, { parent: whale, p: [8.6, -0.6, z], s: [0.62, 0.62, 0.62], col: '#0A1228', rough: 0.15, mat: -1, base: -1000 }); add(sph, { parent: whale, p: [8.9, -0.35, z * 1.05], s: [0.2, 0.2, 0.2], col: '#FFFFFF', em: 0.6, mat: -1, base: -1000 }); });
    glows.push({ follow: whale, s: 110, col: hex('#9FB4D8'), a: 0.16 });
    shadows.push({ follow: whale, s: 64, a: 0.07 });
    { const ap = [], ac = ['#FFD27A', '#E8F0FF', '#E8F0FF'];
      for (let i = 0; i < 140; i++) { const a = rnd() * Math.PI * 2, R = 18 + rnd() * 26, c = hex(ac[i % ac.length]); ap.push(Math.cos(a) * R, (rnd() - 0.5) * 26, Math.sin(a) * R, c[0], c[1], c[2], rnd()); }
      auraN = ap.length / 7; auraBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, auraBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(ap), gl.STATIC_DRAW); }

    // --- community tile rings ---
    const RC = Object.values(PAST);
    [[27, 34, 3], [31.5, 40, 3.6], [36, 46, 4.2]].forEach(([R, n, y], k) => {
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + k * 0.07;
        const o = add(tile, { p: [Math.sin(a) * R, y, Math.cos(a) * R], s: [1.1, 0.45 + (i * 7 % 5) * 0.07, 1.1], r: [0, -a, 0], col: i % 3 === 2 ? mute(RC[(i + k * 3) % RC.length], 0.75) : PLASTER, rough: 0.5, em: 0, base: y - 0.4 });
        o.wave = { base: y, ph: a * 3 + k };
      }
    });
    shadows.push({ p: [0, 0.04, 0], s: 92, a: 0.06, h: 4 });

    // --- districts ---
    DISTRICTS.forEach((d, i) => {
      const a = i / DISTRICTS.length * Math.PI * 2 + 0.2, R = 68, y = 11 + (i % 3) * 3.2;
      d.pos = [Math.sin(a) * R, y, Math.cos(a) * R]; d.cur = [d.pos[0], d.pos[1], d.pos[2]]; d.ang = a; d.bob = i * 0.9;
      const grp = [];
      const g = o => { const x = add(o.m, o); x.rel = [x.p[0], x.p[1], x.p[2]]; x.grp = d; grp.push(x); return x; };
      const nat = d.kind === 'nature';
      g({ m: isls[i % 3], p: [0, 0, 0], s: [9, 8, 9], mat: 1, seed: i * 7.3, top: nat ? 1 : 0, base: -1000 });
      rim(g, 9, 0.6, d.col);
      const c = d.col, cm = mute(c, 0.35), W_ = PLASTER;
      if (d.kind === 'dome') { g({ m: cyl, p: [0, 1.8, 0], s: [4.2, 2.0, 4.2], col: W_ }); g({ m: sph, p: [0, 2.8, 0], s: [4.4, 1.9, 4.4], col: cm, rough: 0.5 }); g({ m: sph, p: [3.5, 9.5, -1], s: [1.4, 1.4, 1.4], col: '#FFE066', em: 0.45, mat: -1 }); g({ m: cyl, p: [0, 5.0, 0], s: [0.5, 1.2, 0.5], col: W_ }); }
      if (d.kind === 'stadium') { g({ m: cyl, p: [0, 1.1, 0], s: [5.6, 0.5, 5.6], col: mute('#40C98A', 0.4) }); g({ m: torT, p: [0, 2.2, 0], s: [6.2, 6, 6.2], col: W_ }); for (let k = 0; k < 4; k++) { const b = k * Math.PI / 2 + 0.78; g(METAL({ m: cyl, p: [Math.sin(b) * 6.6, 5, Math.cos(b) * 6.6], s: [0.25, 8, 0.25], col: '#9A9AA2', rough: 0.45 })); g({ m: sph, p: [Math.sin(b) * 6.6, 9.2, Math.cos(b) * 6.6], s: [0.7, 0.7, 0.7], col: '#FFFFFF', em: 0.7, mat: -1 }); } }
      if (d.kind === 'theater') { g({ m: cyl, p: [0, 1.2, 0], s: [6, 0.8, 6], col: W_ }); g({ m: bx, p: [0, 6.2, -1.5], s: [5.6, 3.2, 0.3], col: '#1C2A55', rough: 0.35, mat: -1 }); g({ m: bx, p: [0, 6.2, -1.25], s: [5.1, 2.8, 0.06], col: mute('#74C0FC', 0.2), em: 0.55, mat: -1 }); g(METAL({ m: cyl, p: [0, 2.6, -1.5], s: [0.5, 2.4, 0.5], col: '#8C7A55' })); }
      if (d.kind === 'globe') { g({ m: sph, p: [0, 5.6, 0], s: [4.2, 4.2, 4.2], col: mute('#4DABF7', 0.35), rough: 0.35, mat: -1 }); g(METAL({ m: tor, p: [0, 5.6, 0], s: [5.2, 5.2, 5.2], r: [0.4, 0, 0.2], col: '#D8D4CC', em: 0.15 })); g(METAL({ m: tor, p: [0, 5.6, 0], s: [5.8, 5.8, 5.8], r: [-0.5, 0, -0.3], col: '#C9A35A', em: 0.15 })); g({ m: cyl, p: [0, 1.4, 0], s: [1.2, 1.4, 1.2], col: W_ }); }
      if (d.kind === 'tower') { g({ m: cyl, p: [0, 2.4, 0], s: [3.6, 3.2, 3.6], col: W_ }); g({ m: cyl, p: [0, 5.6, 0], s: [2.8, 3.2, 2.8], col: cm }); g({ m: cyl, p: [0, 8.6, 0], s: [2.1, 2.8, 2.1], col: W_ }); g({ m: cone, p: [0, 10, 0], s: [2.7, 3.4, 2.7], col: cm, rough: 0.5 }); }
      if (d.kind === 'track') { g({ m: torT, p: [0, 1.1, 0], s: [5.6, 1.5, 5.6], col: cm, rough: 0.6 }); g({ m: cyl, p: [0, 0.9, 0], s: [4.6, 0.3, 4.6], col: mute('#5EE0B5', 0.45) }); g(METAL({ m: cyl, p: [0, 3.5, 0], s: [0.3, 5, 0.3], col: '#9A9AA2', rough: 0.45 })); g({ m: cone, p: [0, 6, 0], s: [1.3, 1.6, 1.3], col: '#FFD43B', em: 0.3, mat: -1, rough: 0.4 }); }
      if (d.kind === 'lounge') { g({ m: cyl, p: [0, 3, 0], s: [4, 4.4, 4], col: W_ }); g({ m: sph, p: [0, 5.2, 0], s: [4.1, 1.6, 4.1], col: cm, rough: 0.5 }); g({ m: torT, p: [0, 3.2, 0], s: [4.15, 2, 4.15], col: '#FFF3BF', em: 0.6, mat: -1 }); }
      if (nat) {
        // 草の島（夕日に照らされた草原）＋ まわりに浮かぶ遺跡の小島。草はシェーダーの草地＋風の草（buildGrass）
        [[-3.2, 2.6, 0.4], [2.8, -3.4, 2.1], [3.6, 2.4, 4.4]].forEach(([x, z, ry], k) => g({ m: isls[(k + 1) % 3], p: [x, 0.55, z], s: [0.9, 0.5, 0.7], r: [Math.PI, ry, 0], mat: 1, seed: 11 + k * 3, base: -1000 }));
        d.isles = [[-15, 6, -6, 2.6], [14, 9, -9, 2], [11, 3, 12, 1.6], [-12, 11, 10, 1.3]];
        d.isles.forEach(([x, y, z, k], j) => {
          g({ m: isls[(j + 2) % 3], p: [x, y, z], s: [k * 1.9, k * 2.2, k * 1.9], r: [0, j * 1.7, 0], mat: 1, top: 1, seed: 20 + j * 5, base: -1000 });
          const top = y + 0.22 * k;
          [[-0.5, 0], [0.45, 0.25], [0.1, -0.5]].slice(0, j % 2 ? 2 : 3).forEach(([px, pz], q) => { const hgt = (j === 0 && q < 2 ? 1.15 : 0.9 + (q % 2) * 0.5) * k * 1.6, tl = () => (0.04 + rnd() * 0.08) * (rnd() < 0.5 ? -1 : 1);
            g({ m: prism, p: [x + px * k, top + hgt * 0.5 - 0.15 * k, z + pz * k], s: [0.17 * k, hgt, 0.17 * k], r: [tl(), rnd() * 3, tl()], mat: 3, rough: 0.85, bump: 0.6, seed: j * 3 + q, base: top }); });
          if (j === 0) g({ m: bx, p: [x - 0.03 * k, top + 1.77 * k, z + 0.12 * k], s: [0.62 * k, 0.08 * k, 0.13 * k], r: [0, -0.26, 0.04], mat: 3, rough: 0.85, bump: 0.6, seed: 2, base: -1000 });
        });
        g(METAL({ m: cyl, p: [0, 2.2, 0], s: [0.12, 2.8, 0.12], col: '#5A4A35', rough: 0.55 }));
        g({ m: sph, p: [0, 3.9, 0], s: [0.5, 0.5, 0.5], col: '#FFE7AE', em: 0.9, mat: -1 });
        d.mist = 1;
      }
      if (d.kind === 'stage') { g({ m: cyl, p: [0, 1.3, 0], s: [5, 1, 5], col: cm }); for (let k = 0; k < 3; k++) g({ m: dia, p: [(k - 1) * 3.2, 6 + (k % 2) * 1.5, 0], s: [0.9, 1.3, 0.9], col: ['#FFE066', '#FFFFFF', '#FF8FC8'][k], em: 0.45, spin: 1.2 + k * .3, mat: -1, rough: 0.3 }); }
      d.grp = grp;
      if (d.mist) { glows.push({ grp: d, rel: [0, 2, 0], s: 46, col: hex('#FFC79A'), a: 0.4 }); glows.push({ grp: d, rel: [6, 1, 4], s: 30, col: hex('#E8E2FF'), a: 0.22 }); glows.push({ grp: d, rel: [-7, 2, -3], s: 34, col: hex('#E8E2FF'), a: 0.2 }); glows.push({ grp: d, rel: [0, 4, 0], s: 12, col: hex('#FFE7AE'), a: 0.7 }); }
      glows.push({ grp: d, rel: [0, 3, 0], s: 26, col: hex(c), a: 0.35 });
      shadows.push({ grp: d, rel: [0, 0, 0], s: 21, a: 0.2, ground: 1 });
    });

    // --- fireflies over 大自然 (drawn with the orbiting-point shader, centred on the district) ---
    { const fp = [], fc = ['#E8FF9A', '#FFF3A0', '#C8FF8A', '#FFFBD8'];
      for (let i = 0; i < 70; i++) { const a = rnd() * Math.PI * 2, R = 3 + Math.sqrt(rnd()) * 16, c = hex(fc[i % fc.length]); fp.push(Math.cos(a) * R, 1 + rnd() * 8, Math.sin(a) * R, c[0] * 0.9, c[1] * 0.9, c[2] * 0.7, rnd()); }
      ffN = fp.length / 7; FFD = new Float32Array(fp); FFP = new Float32Array(ffN * 3); ffBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ffBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(fp), gl.STATIC_DRAW); }
    // --- clouds: 14 soft noise cards (far layer + a few near ones that drift over the far town) ---
    clouds.length = 0; // 16 cards spread evenly round the sky (any view sees 3-5 far ones)
    for (let i = 0; i < 16; i++) { const near = i % 4 === 3, a = i / 16 * Math.PI * 2 + (rnd() - 0.5) * 0.3, R = near ? 120 + rnd() * 50 : 190 + rnd() * 150, w = near ? 45 + rnd() * 20 : 70 + rnd() * 55;
      clouds.push({ p: [Math.sin(a) * R, near ? 80 + rnd() * 20 : 115 + rnd() * 85, Math.cos(a) * R], w, h: w * 0.42, seed: rnd() * 40 }); }
    // --- far planets (pale, hazed like a daytime moon) ---
    [[-470, 230, -620, 70, '#FFC9E3'], [560, 170, -480, 44, '#C5F6FA'], [110, 330, 700, 60, '#E5DBFF']].forEach(([x, y, z, r, c]) => { const ring = back => add(half, { p: [x, y, z], s: [r * 1.7, r * 1.7, r * 1.7], r: [0.35, 0, 0.25], col: back ? '#E8E4DC' : '#D9B26A', em: back ? 0.1 : 0.35, a: back ? 0.3 : 0.75, /* 前半分は球の上に重なるので、少し濃い真鍮・かすみ半分にして見えるように */ planet: 1, ringHalf: 1, back, far: 1, fogN: -1, fogF: back ? 950 : 3200, mat: -1, rough: 0.5, base: -1000 }, skyObjs);
      // 輪は「後ろ半分 → 球 → 前半分」の順に描く（深度を使わずに、球の手前を横切る弧が球の上に見える）
      ring(1); add(sph, { p: [x, y, z], s: [r, r, r], col: mute(c, 0.6), em: 0, planet: 1, ball: 1, far: 1, fogN: -1, fogF: 950, mat: -1, rough: 0.8, base: -1000 }, skyObjs); ring(0); });

    // --- avatars ---
    for (let i = 0; i < 30; i++) {
      const d = DISTRICTS[i % DISTRICTS.length], near = i < 16;
      const a = (near ? d.ang + (rnd() - 0.5) * 0.18 : rnd() * Math.PI * 2), R = near ? 68 + (rnd() - 0.5) * 22 : 22 + rnd() * 30;
      flames.push({ p: [Math.sin(a) * R, near ? d.pos[1] + 5 + rnd() * 9 : 8 + rnd() * 14, Math.cos(a) * R], w: 3.2, h: 4, col: FC[i % FC.length], face: 1, seed: rnd() * 9, speed: 0.6 + rnd() * 0.4, a: 1, bob: rnd() * 6, label: STATUSES[i % STATUSES.length], av: 1 });
    }
    // glitter (night only, gold + silver)
    const pts = [], cols = ['#FFD27A', '#E8F0FF'];
    for (let i = 0; i < 70; i++) { const a = rnd() * Math.PI * 2, R = 10 + Math.sqrt(rnd()) * 190; const c = hex(cols[i % cols.length]); pts.push(Math.sin(a) * R, rnd() * 90, Math.cos(a) * R, c[0], c[1], c[2], rnd()); }
    ptsN = pts.length / 7; ptsBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ptsBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW);
    // flock: 28 birds in a loose V (x across, z back from the leader, y up/down, phase)
    { const bp = []; for (let i = 0; i < 28; i++) { const x = (i === 0 ? 0 : (i % 2 ? 1 : -1) * (1 + Math.floor((i - 1) / 2) * 1.15)) + (rnd() - 0.5) * 0.8;
        bp.push(x, (rnd() - 0.5) * 6, Math.max(-9, Math.min(9, -9 + Math.abs(x) * 1.05 + (rnd() - 0.5) * 3)), rnd()); }
      birdBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, birdBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(bp), gl.STATIC_DRAW); }
    // me
    bakeCity();
    buildGrass();
    // --- horizon band (the world's edge: rows of light that flicker like data) ---
    add(mesh(lathe([[1, -0.5], [1, 0.5]], 160)), { p: [0, 9, 0], s: [900, 16, 900], band: 1, mat: -1, base: -1000 });
    // --- huge pale rings floating in the sky ---
    { const rg = mesh(torus(1, 0.006, 128, 6)); [[-300, 210, -520, 230, [1.25, 0.3, 0.1]], [380, 160, -430, 170, [1.4, -0.5, 0.2]], [120, 300, 560, 260, [1.1, 2.6, -0.2]], [-520, 140, 260, 150, [1.5, 1.2, 0.3]]].forEach(([x, y, z, r, rr]) => add(rg, { p: [x, y, z], s: [r, r * 4, r], r: rr, col: mute('#BFE6FF', 0.55), em: 0.15, a: 0.22, skyring: 1, far: 1, rim: 0.2, mat: -1, rough: 0.3, base: -1000 }, skyObjs)); }
    me = { p: [0, 9, 44], w: 4.4, h: 5.5, col: 'tomoshibi', face: 1, seed: 7.7, speed: 0.6, a: 1, bob: 0, label: 'あなた', me: 1, av: 1 };
    flames.push(me);
    // 広場に入ったときに島の上を歩く人たち（8人まで使い回す。ふだんは描かない）
    PZ.ppl.length = 0;
    for (let i = 0; i < 8; i++) { const f = { p: [0, -999, 0], w: 1.75, h: 2.2, col: FC[i % FC.length], face: 1, seed: rnd() * 9, speed: 0.55 + rnd() * 0.35, a: 1, av: 1, pz: 1, hide: 1 };
      flames.push(f); PZ.ppl.push({ f, x: 0, z: 0, tx: 0, tz: 0, wait: 0, next: 0, until: 0, on: 0, act: 0, name: '', lines: [], replies: [], li: 0, b: null }); }
    NAT = DISTRICTS.find(x => x.kind === 'nature') || null;
    // 物ごとの行列は1回だけ作る。動く物（dyn）だけ毎フレーム計算し直す
    spinners.forEach(sp => { sp.o.dyn = 1; });
    for (const o of objs.concat(skyObjs)) { o.M = new Float32Array(16); o.Mok = 0; o.dyn = o.dyn || !!(o.grp || o.wave || o.spin || o.fluke || o.fin); if (o.ringHalf) o.Mx = new Float32Array(16); }
  }
  let me = null;

  // ---------- 広場に入る（島の上を歩く・話す） ----------
  // 歩ける場所：[島の中心からの上面の高さ, 内側の半径（建物をよける）, 外側の半径]
  const WALK = { nature: [0.8, 1.2, 7.6], dome: [0.8, 5.0, 8.1], stadium: [1.35, 0, 4.2], theater: [1.6, 0.9, 5.4], globe: [0.8, 4.0, 8.1], tower: [0.8, 4.3, 8.1], track: [1.05, 0.8, 4.0], lounge: [0.8, 4.7, 8.1], stage: [0.8, 5.6, 8.1] };
  const PZ = { d: null, y: 0.8, r0: 0, r1: 8, me: [0, 0, 0], to: [0, 0, 0], ppl: [], meB: null, meUntil: 0, gap: 0, replyAt: 0, ffR: 3.4, ffUntil: 0, ffN: -1, mk: { x: 0, z: 0, t0: -9 }, moving: 0 };
  let FFD = null, FFP = null;
  const ME_W = 4.4, ME_H = 5.5;
  // 歩ける輪の中のランダムな点（島の中心から見た x,z を o に書く）
  function rndSpot(o) { const r0 = PZ.r0, r1 = PZ.r1, r = Math.sqrt(r0 * r0 + Math.random() * (r1 * r1 - r0 * r0)), a = Math.random() * Math.PI * 2; o.tx = Math.cos(a) * r; o.tz = Math.sin(a) * r; }
  function clampSpot(x, z, o) { let r = Math.hypot(x, z); if (r < 1e-3) { x = PZ.me[0]; z = PZ.me[2]; r = Math.hypot(x, z) || 1; }
    const k = r > PZ.r1 ? PZ.r1 / r : r < PZ.r0 ? PZ.r0 / r : 1; o[0] = x * k; o[2] = z * k; }
  function bubble(b, name, text) { if (!b) return; b.n.textContent = name; b.t.textContent = text; b.e.classList.add('on'); b.on = 1; }
  function unbubble(b) { if (b && b.on) { b.e.classList.remove('on'); b.on = 0; } }
  function exitPlaza() {
    if (!PZ.d) return; PZ.d = null;
    for (const pp of PZ.ppl) { pp.act = 0; pp.f.hide = 1; unbubble(pp.b); }
    unbubble(PZ.meB);
    for (const f of flames) if (f.av && !f.pz) f.hide = 0;
    if (me) { me.w = ME_W; me.h = ME_H; me.p[0] = 0; me.p[2] = 44; me.a = 1; }
  }
  function enter(id, o) {
    const d = DISTRICTS.find(x => x.id === id); if (!d || !gl) return false;
    o = o || {}; exitPlaza();
    const w = WALK[d.kind] || WALK.dome; PZ.d = d; PZ.y = w[0]; PZ.r0 = w[1]; PZ.r1 = w[2];
    const rs = PZ.r0 ? (PZ.r0 + PZ.r1) / 2 : PZ.r1 * 0.55;
    PZ.me[0] = PZ.to[0] = Math.sin(d.ang) * rs; PZ.me[2] = PZ.to[2] = Math.cos(d.ang) * rs;
    me.w = 1.9; me.h = 2.4;
    const people = (o.people || []).slice(0, PZ.ppl.length);
    PZ.ppl.forEach((pp, i) => { const q = people[i]; pp.act = q ? 1 : 0; pp.f.hide = q ? 0 : 1; unbubble(pp.b); if (!q) return;
      pp.name = q.u; pp.lines = q.lines && q.lines.length ? q.lines : ['こんばんは']; pp.replies = q.replies && q.replies.length ? q.replies : pp.lines; pp.li = Math.floor(Math.random() * pp.lines.length);
      if (q.c) pp.f.col = q.c; rndSpot(pp); pp.x = pp.tx; pp.z = pp.tz; rndSpot(pp); pp.wait = Math.random() * 3; pp.next = curT + 1.2 + i * 2.6 + Math.random() * 2; });
    // ほかの場所に浮かんでいる灯のうち、この島のまわりのものは隠す（島の上の人と見分けやすく）
    for (const f of flames) if (f.av && !f.pz && !f.me) f.hide = Math.hypot(f.p[0] - d.pos[0], f.p[2] - d.pos[2]) < 30 ? 1 : 0;
    PZ.gap = curT + 1; PZ.replyAt = 0; PZ.ffN = -1; PZ.ffUntil = 0; PZ.ffR = 3.4; PZ.mk.t0 = -9; unbubble(PZ.meB);
    auto = false; let yw = d.ang; while (yw - cam.yaw > Math.PI) yw -= Math.PI * 2; while (yw - cam.yaw < -Math.PI) yw += Math.PI * 2;
    goal.yaw = yw; goal.pitch = 0.36; goal.dist = 11.5; goal.tgt = [d.cur[0] + PZ.me[0], d.cur[1] + PZ.y + 1.3, d.cur[2] + PZ.me[2]];
    emit('enter', d); return true;
  }
  function leave() { if (PZ.d) { exitPlaza(); emit('leave'); } overview(); }
  function say(text) { if (!PZ.d || !text) return; bubble(PZ.meB, 'あなた', text); PZ.meUntil = curT + 6; PZ.replyAt = curT + 2 + Math.random() * 1.5; }
  // 毎フレーム：自分と島の人たちを動かす（メモリを作らない）
  function plazaStep(t, dt) {
    const d = PZ.d, cx = d.cur[0], cy = d.cur[1] + PZ.y, cz = d.cur[2];
    const dx = PZ.to[0] - PZ.me[0], dz = PZ.to[2] - PZ.me[2], L = Math.hypot(dx, dz);
    if (L > 0.02) { const st = Math.min(L, dt * (1.1 + Math.min(L, 3) * 0.8)); PZ.me[0] += dx / L * st; PZ.me[2] += dz / L * st; PZ.moving = 1; } else PZ.moving = 0;
    me.p[0] = cx + PZ.me[0]; me.p[1] = cy + (PZ.moving ? Math.abs(Math.sin(t * 6.5)) * 0.1 : 0); me.p[2] = cz + PZ.me[2]; me.a = 1;
    goal.tgt[0] = me.p[0]; goal.tgt[1] = cy + 1.3; goal.tgt[2] = me.p[2];
    goal.pitch = Math.max(0.1, Math.min(0.95, goal.pitch)); goal.dist = Math.max(6, Math.min(22, goal.dist));
    let near = null, nd = 1e9;
    for (const pp of PZ.ppl) { if (!pp.act) continue; const f = pp.f;
      if (pp.wait > 0) pp.wait -= dt;
      else { const ex = pp.tx - pp.x, ez = pp.tz - pp.z, el = Math.hypot(ex, ez);
        if (el < 0.05) { pp.wait = 2 + Math.random() * 5; rndSpot(pp); } else { const st = Math.min(el, dt * 0.55); pp.x += ex / el * st; pp.z += ez / el * st; } }
      f.p[0] = cx + pp.x; f.p[1] = cy; f.p[2] = cz + pp.z;
      const dm = Math.hypot(f.p[0] - me.p[0], f.p[2] - me.p[2]); if (dm < nd) { nd = dm; near = pp; }
      // 近い人ほどはっきり大きく、遠い人は薄く小さく
      const fa = Math.max(0.3, Math.min(1, 1.3 - dm / 9)); f.a = fa; const sc = 0.72 + 0.28 * fa; f.w = 1.75 * sc; f.h = 2.2 * sc;
      if (pp.b && pp.b.on && t > pp.until) unbubble(pp.b);
      if (t > pp.next && t > PZ.gap) { pp.li = (pp.li + 1) % pp.lines.length; bubble(pp.b, pp.name, pp.lines[pp.li]); pp.until = t + 5.5; pp.next = t + 10 + Math.random() * 14; PZ.gap = t + 2.4; }
    }
    if (PZ.meB && PZ.meB.on && t > PZ.meUntil) unbubble(PZ.meB);
    // 話しかけたら、いちばん近い人がひと言返す
    if (PZ.replyAt && t > PZ.replyAt) { PZ.replyAt = 0; if (near) { bubble(near.b, near.name, near.replies[Math.floor(Math.random() * near.replies.length)]); near.until = t + 5.5; near.next = Math.max(near.next, t + 8); PZ.gap = t + 2; } }
    // ホタル（大自然）：シェーダーと同じ式で位置を出して、寄ってきた数を数える
    if (d === NAT && FFD) {
      const goalR = 3.4 + 3.8 * Math.max(0, Math.min(1, (PZ.ffUntil - t) / 1.5)); PZ.ffR += (goalR - PZ.ffR) * (1 - Math.exp(-dt * 2));
      const T = t * 0.35, mx = me.p[0], my = me.p[1] + 1.2, mz = me.p[2], lim = PZ.ffR * 0.8; let n = 0;
      for (let i = 0; i < ffN; i++) { const j = i * 7, r = FFD[j + 6], a = T * (0.12 + r * 0.25) + r * 6.28, c = Math.cos(a), s = Math.sin(a);
        const x = FFD[j] * c - FFD[j + 2] * s + d.cur[0], y = FFD[j + 1] + Math.sin(T * 0.9 + r * 20) * 1.6 + d.cur[1], z = FFD[j] * s + FFD[j + 2] * c + d.cur[2];
        FFP[i * 3] = x; FFP[i * 3 + 1] = y; FFP[i * 3 + 2] = z;
        const ex = x - mx, ey = (y - my) * 0.4, ez = z - mz; if (ex * ex + ey * ey + ez * ez < lim * lim) n++; }
      if (n !== PZ.ffN) { PZ.ffN = n; emit('fireflies', n); }
    }
  }
  function plazaTap(x, y) {
    const r = cv.getBoundingClientRect(), nx = (x - r.left) / r.width * 2 - 1, ny = -((y - r.top) / r.height * 2 - 1);
    const a = M4.xf(IVP, [nx, ny, 1]), dir = V3.norm([a[0] / a[3] - camPos[0], a[1] / a[3] - camPos[1], a[2] / a[3] - camPos[2]]);
    const d = PZ.d, ys = d.cur[1] + PZ.y;
    // ホタルをタップ：ふわっと明るくなって、まわりのホタルが寄ってくる
    if (d === NAT && FFP) { for (let i = 0; i < ffN; i++) { if (!projTo(FFP[i * 3], FFP[i * 3 + 1], FFP[i * 3 + 2])) continue;
        if (Math.hypot(PJ[0] - (x - r.left), PJ[1] - (y - r.top)) < 36) { PZ.ffUntil = curT + 6; emit('ffcall'); break; } } }
    if (dir[1] >= -0.01) return;
    const k = (ys - camPos[1]) / dir[1]; if (k <= 0) return;
    const hx = camPos[0] + dir[0] * k - d.cur[0], hz = camPos[2] + dir[2] * k - d.cur[2];
    if (Math.hypot(hx, hz) > PZ.r1 + 6) return; // 島の外（遠く）をタップしたときは動かない
    clampSpot(hx, hz, PZ.to); PZ.mk.x = PZ.to[0]; PZ.mk.z = PZ.to[2]; PZ.mk.t0 = curT; emit('walk');
  }

  // ---------- wind-blown grass on 大自然 (one mesh, one draw) ----------
  let grassBuf = null, grassN = 0;
  function buildGrass() {
    const nd = DISTRICTS.find(x => x.kind === 'nature'); if (!nd) return;
    const v = [];
    const patch = (cx, cy, cz, R, n) => { for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * R, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      const h = 0.35 + rnd() * 0.5, w = 0.07 + rnd() * 0.06, t = rnd() * Math.PI, dx = Math.cos(t) * w * 0.5, dz = Math.sin(t) * w * 0.5, q = rnd(), lx = (rnd() - 0.5) * 0.12, lz = (rnd() - 0.5) * 0.12;
      v.push(x - dx, cy, z - dz, x, z, 0, q, x + dx, cy, z + dz, x, z, 0, q, x + lx, cy + h, z + lz, x, z, 1, q); } };
    patch(0, 0.8, 0, 9 * 0.92, 2200);
    (nd.isles || []).forEach(([x, y, z, k]) => patch(x, y + 0.22 * k, z, 0.92 * k * 1.9, 250));
    grassN = v.length / 7; grassBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, grassBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
  }

  // ---------- far city (one baked mesh = a few draw calls) ----------
  // OZ-like composition, our own shapes: honeycomb crowds, lantern houses, stacked towers, terraces, sky rings, horizon band.
  let city = [];
  function bakeCity() {
    const G_ = {
      hex: lathe([[0, 0], [0.92, 0], [1, 0.14], [1, 0.8], [0.9, 1], [0, 1]], 6),
      bulb: lathe([[0, 0], [0.62, 0], [0.66, 0.05], [0.66, 0.55], [0.72, 0.6], [0.72, 0.68], [0.6, 0.9], [0.35, 1.08], [0, 1.14]], 16),
      cap: lathe([[0, 0], [0.42, 0], [0.3, 0.32], [0.08, 0.7], [0, 0.76]], 12),
      band: torus(1, 0.07, 24, 6),
      cyl: lathe([[0, 0], [1, 0], [1, 1], [0, 1]], 16),
      ball: lathe(sphereProf(8), 12),
      ann: n => lathe([[n, 0], [1, 0], [1, 1], [n, 1]], 72),
    };
    const PC0 = ['#FF8FC8', '#5EE0B5', '#74C0FC', '#FFD43B', '#B197FC', '#FFA94D', '#FF6B9A', '#5C7CFA'], PC = PC0.map(c => mute(c, 0.45)), PB = PC0.map(c => mute(c, 0.2)), WH = lin('#ECE7DE');
    const out = []; let P = [], I = [], n = 0;
    const flush = () => { if (!I.length) return; const vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(P), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), gl.STATIC_DRAW); out.push({ vb, ib, c: I.length }); P = []; I = []; n = 0; };
    const put = (g, p, s, ry, col, em) => {
      const vc = g.P.length / 3; if (n + vc > 65000) flush();
      const c = Array.isArray(col) ? col : lin(col), cy = Math.cos(ry || 0), sy = Math.sin(ry || 0);
      for (let i = 0; i < vc; i++) { const x = g.P[i * 3] * s[0], y = g.P[i * 3 + 1] * s[1], z = g.P[i * 3 + 2] * s[2];
        let nx = g.N[i * 3] / s[0], ny = g.N[i * 3 + 1] / s[1], nz = g.N[i * 3 + 2] / s[2]; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        P.push(p[0] + x * cy + z * sy, p[1] + y, p[2] - x * sy + z * cy, nx * cy + nz * sy, ny, -nx * sy + nz * cy, c[0], c[1], c[2], em || 0); }
      for (const k of g.I) I.push(k + n); n += vc;
    };
    const free = (x, z, rr) => { const r = Math.hypot(x, z); if (r < 52 + rr) return false; for (const d of DISTRICTS) if (Math.hypot(x - d.pos[0], z - d.pos[2]) < 22 + rr) return false; return true; };
    // terraces stepping down from the hub (rainbow rims, like a stadium of plazas)
    [[44, 0.9, 2.6, WH], [44.6, 0.975, 2.75, mute('#B197FC', 0.78)], [52, 0.92, 1.6, WH], [52.5, 0.975, 1.75, mute('#74C0FC', 0.78)], [60, 0.95, 0.8, WH]].forEach(([R, k, h, c]) => put(G_.ann(k), [0, 0, 0], [R, h, R], 0, c, c === WH ? 0.0 : 0.02));
    // honeycomb crowds — everyone is a tile; far ones are bigger so the plain reads as endless
    for (let i = 0; i < 64; i++) {
      const a = rnd() * Math.PI * 2, R = 95 + Math.pow(rnd(), 0.8) * 560, cx = Math.sin(a) * R, cz = Math.cos(a) * R, k = 1.3 * (1 + R / 260), N = 14 + Math.floor(rnd() * 30);
      if (!free(cx, cz, 14 * k)) continue;
      const c1 = PC[i % PC.length], c2 = PC[(i + 3) % PC.length], ring = Math.ceil(Math.sqrt(N / 3));
      let m = 0;
      for (let q = -ring; q <= ring && m < N; q++) for (let r = Math.max(-ring, -q - ring); r <= Math.min(ring, -q + ring) && m < N; r++) {
        if (rnd() < 0.22) continue;
        const hx = (q + r / 2) * 1.86 * k, hz = r * 1.62 * k; const h = (0.35 + rnd() * 0.5) * k;
        const pick = rnd(); put(G_.hex, [cx + hx, 0, cz + hz], [k * 0.9, h, k * 0.9], Math.PI / 6, pick < 0.55 ? WH : pick < 0.8 ? c1 : c2, pick < 0.55 ? 0.0 : 0.06); m++;
      }
    }
    // lantern houses (white bulb + coloured cap + glowing band)
    for (let i = 0; i < 54; i++) {
      const a = rnd() * Math.PI * 2, R = 100 + Math.pow(rnd(), 0.7) * 560, x = Math.sin(a) * R, z = Math.cos(a) * R, k = (3.2 + rnd() * 5) * (1 + R / 380);
      if (!free(x, z, k * 1.2)) continue;
      const c = PC[(i * 5) % PC.length];
      const sy = k * (1.3 + rnd() * 0.7), top = sy * 1.14;
      put(G_.bulb, [x, 0, z], [k, sy, k], 0, WH, 0.0);
      put(G_.cap, [x, top * 0.97, z], [k * 0.75, k * 0.95, k * 0.75], 0, c, 0.1);
      put(G_.band, [x, sy * 0.32, z], [k * 0.665, k * 0.8, k * 0.665], 0, PB[(i * 5) % PB.length], 0.9);
    }
    // stacked towers on the horizon (discs, like a column of lanterns)
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * Math.PI * 2 + rnd() * 0.3, R = 380 + rnd() * 240, x = Math.sin(a) * R, z = Math.cos(a) * R, k = 5 + rnd() * 5;
      let y = 0; const lv = 4 + Math.floor(rnd() * 4);
      for (let j = 0; j < lv; j++) { const w = k * (1.25 - j * 0.11), h = k * (0.5 + (j % 2) * 0.5); put(G_.cyl, [x, y, z], [w, h, w], 0, j % 2 ? PC[(i + j) % PC.length] : WH, j % 2 ? 0.1 : 0.0); y += h; }
      put(G_.ball, [x, y + k * 0.7, z], [k * 0.7, k * 0.7, k * 0.7], 0, '#FFE7AE', 1.2);
    }
    flush(); city = out;
  }
  function drawCity(p) {
    gl.uniformMatrix4fv(p.u.uM, false, ID4); gl.uniformMatrix4fv(p.u.uPM, false, ID4); gl.uniform1f(p.u.uWave, 0); gl.uniform3f(p.u.uNS, 1, 1, 1);
    gl.uniform3f(p.u.uCol, 1, 1, 1); gl.uniform3f(p.u.uEm, TH.em * 0.25, TH.em * 0.25, TH.em * 0.35);
    gl.uniform4f(p.u.uMatP, 0.65, 0, 0.12, 0); gl.uniform4f(p.u.uF1, 0, 1, TH.fogN, TH.fd); gl.uniform4f(p.u.uF2, 0, 0, curT, 0); gl.uniform4f(p.u.uF3, 0, 0, 0, 1);
    gl.enableVertexAttribArray(p.a.aP); gl.enableVertexAttribArray(p.a.aN); gl.enableVertexAttribArray(p.a.aC);
    for (const c of city) { gl.bindBuffer(gl.ARRAY_BUFFER, c.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, c.ib);
      gl.vertexAttribPointer(p.a.aP, 3, gl.FLOAT, false, 40, 0); gl.vertexAttribPointer(p.a.aN, 3, gl.FLOAT, false, 40, 12); gl.vertexAttribPointer(p.a.aC, 4, gl.FLOAT, false, 40, 24);
      gl.drawElements(gl.TRIANGLES, c.c, gl.UNSIGNED_SHORT, 0); draws++; }
    gl.disableVertexAttribArray(p.a.aC); gl.vertexAttrib4f(p.a.aC, 1, 1, 1, 0); boundMesh = null;
  }

  const THEMES = {
    day: { top: '#2F6FE0', hor: '#C9DCF3', gc: '#E7E9F1', line: '#C9D6FF', glow: '#F6E6CC', flow: '#B9D4F6', bandA: '#2A1C3E', bandB: '#FF8A3D', sun: [-0.5, 0.24, -0.83], sunC: [1, 0.97, 0.93], sky: [0.9, 0.93, 1.0], gnd: [0.98, 0.92, 0.96], sunG: [1, 0.95, 0.8], stars: 0, em: 0.03, fogN: 175, fogF: 1920, sunI: 1.35, skyI: 0.55, expo: 0.9, sat: 1.1, tint: 0.9, hazeK: 14, gradTop: 0.26, sunW: 0.7, sky0: 0 },
    dusk: { top: '#5B54C8', hor: '#FFB8A8', gc: '#FCEEF2', line: '#F1C2D6', glow: '#FFE0C2', flow: '#E9C3D8', bandA: '#3A1E3E', bandB: '#FFB067', sun: [-0.5, 0.06, -0.86], sunC: [1, 0.78, 0.66], sky: [0.75, 0.72, 0.98], gnd: [1, 0.86, 0.84], sunG: [1, 0.62, 0.45], stars: 0.25, em: 0.04, fogN: 120, fogF: 1200, sunI: 1.3, skyI: 0.45, expo: 1.1, sat: 0.92, tint: 0.45, hazeK: 7, sunW: 0.15, sky0: 0.12 },
    golden: { top: '#1E1A5C', hor: '#FF9C78', gc: '#2E2650', line: '#7A5E9E', glow: '#FFB07A', flow: '#5A4680', bandA: '#24163A', bandB: '#FFC27A', sun: [-0.5, 0.04, -0.86], sunC: [1, 0.72, 0.5], sky: [0.5, 0.46, 0.82], gnd: [0.5, 0.36, 0.48], sunG: [1, 0.58, 0.38], stars: 0.55, em: 0.09, fogN: 115, fogF: 1290, sunI: 1.4, skyI: 0.35, expo: 1.15, sat: 0.95, tint: 0.5, hazeK: 6, sunW: 0, sky0: 0.4 },
    night: { top: '#050A1E', hor: '#2B1D63', gc: '#121032', line: '#5560C8', glow: '#3E2A6E', flow: '#26306E', bandA: '#0B0A22', bandB: '#FFD27A', sun: [0.45, 0.15, -0.55], sunC: [0.78, 0.82, 1.0], sky: [0.36, 0.38, 0.74], gnd: [0.15, 0.11, 0.32], sunG: [0.85, 0.82, 1.0], stars: 1, em: 0.1, fogN: 135, fogF: 1680, sunI: 0.18, skyI: 0.25, expo: 1.6, sat: 0.85, tint: 0.85, hazeK: 8, sunW: 0, sky0: 1 },
  };
  const mixV = (a, b, k) => typeof a === 'number' ? a + (b - a) * k : Array.isArray(a) ? a.map((x, i) => x + (b[i] - x) * k) : b;
  // physical-ish light for a theme: everything linear. L = sun (moon at night) direction.
  function derive(m, t) {
    const L = V3.norm(t.sun), night = m === 'night', tr = transmit(L), sw = t.sunW || 0, sc = night ? [0.6, 0.7, 1.0] : tr.map((v, i) => v + ([1, 0.96, 0.9][i] - v) * sw);
    const T = Object.assign({}, t, { flowC: lin(t.flow), bandA: lin(t.bandA), bandB: lin(t.bandB), topC: lin(t.top), horC: lin(t.hor), gcC: lin(t.gc), lineC: lin(t.line), glowC: lin(t.glow) });
    const skyL = t.sky.map(v => v * v);
    T.L = L; T.sc = sc; T.skyc = skyL.map(v => v * t.skyI);
    T.gndc = T.gcC.map((g, i) => g * sc[i] * t.sunI * Math.max(L[1], 0) * 0.3 + T.skyc[i] * 0.12);
    T.sg = sc.map(v => v * (night ? 0.15 : 0.6)); T.atm = [t.sunI, t.skyI, t.expo, t.sat]; T.hz = [t.tint, t.hazeK, night ? 1 : 0, t.gradTop || 0.55];
    T.fd = 2.6 / (t.fogF - t.fogN); T.night = night ? 1 : 0;
    // cloud shade and blob-shadow tint come from the sky light
    T.shade = T.skyc.map((v, i) => v * 0.42 + T.gndc[i] * 0.2);
    const mx = Math.max(...T.skyc) || 1; T.shc = night ? [0.02, 0.01, 0.08] : T.skyc.map(v => Math.sqrt(v / mx) * 0.32);
    return T;
  }
  function setTheme(m, fade) {
    const t = THEMES[m] || THEMES.night, T = derive(m, t);
    if (fade && TH && m !== theme) blend = { from: TH, to: T, t0: performance.now(), dur: 1600 }; else { blend = null; TH = T; }
    theme = m; if (labels) { labels.dataset.theme = m; if (labels.parentNode) labels.parentNode.dataset.theme = m; } }
  function atmU(p) { gl.uniform3fv(p.u.uL, LN); gl.uniform3fv(p.u.uSunC, TH.sc); gl.uniform3fv(p.u.uFog, TH.horC); gl.uniform3fv(p.u.uSunG, TH.sg); gl.uniform4fv(p.u.uAtm, TH.atm); }

  // ---------- labels ----------
  const LB = [];
  function makeLabels() {
    labels.innerHTML = '';
    LB.length = 0;
    DISTRICTS.forEach(d => { const e = document.createElement('button'); e.className = 'wl wl-d'; e.style.setProperty('--c', d.col);
      e.innerHTML = `<b>${d.name}</b><span><i></i>${(d.count || 0).toLocaleString()} 人</span>`; e.onclick = ev => { ev.stopPropagation(); flyTo(d.id); };
      labels.appendChild(e); LB.push({ e, d, off: 15, kind: 'd' }); });
    flames.filter(f => f.av && !f.pz).forEach(f => { const e = document.createElement('div'); e.className = 'wl wl-a' + (f.me ? ' me' : ''); e.textContent = f.label; labels.appendChild(e); LB.push({ e, f, kind: 'a' }); });
    LA = LB.filter(l => l.kind === 'a');
    // 広場の中の吹き出し（白い紙＋下のしっぽ。押せない）
    const mk = me => { const e = document.createElement('div'); e.className = 'wb' + (me ? ' me' : ''); e.setAttribute('aria-hidden', 'true');
      const n = document.createElement('small'), t = document.createElement('span'); e.appendChild(n); e.appendChild(t); labels.appendChild(e); return { e, n, t, on: 0, op: -1 }; };
    PZ.meB = mk(1); for (const pp of PZ.ppl) pp.b = mk(0);
  }
  function placeBubble(b, f) {
    const st = b.e.style;
    if (!b.on || !projTo(f.p[0], f.p[1] + f.h + 0.2, f.p[2])) { if (b.op !== 0) { st.opacity = 0; b.op = 0; } return; }
    const fa = f.me ? 1 : f.a, sc = Math.round(Math.max(0.68, Math.min(1, 13 / PJ[2])) * (0.8 + 0.2 * fa) * 100) / 100, op = Math.round(Math.max(0.45, fa) * 20) / 20;
    const x = Math.round(PJ[0] * 4) / 4, y = Math.round(PJ[1] * 4) / 4, z = 20000 - Math.round(PJ[2] * 10);
    if (op !== b.op) { st.opacity = op; b.op = op; }
    if (x !== b.x || y !== b.y || sc !== b.sc) { st.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-100%) scale(${sc})`; b.x = x; b.y = y; b.sc = sc; }
    if (z !== b.z) { st.zIndex = z; b.z = z; }
  }

  // ---------- input ----------
  const ptrs = new Map(); let downAt = 0, downPos = null, moved = 0, pinch0 = 0;
  function bindInput() {
    cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); downAt = performance.now(); downPos = [e.clientX, e.clientY]; moved = 0; auto = false; idle = 0;
      if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
    cv.addEventListener('pointermove', e => { if (!ptrs.has(e.pointerId)) return; const pr = ptrs.get(e.pointerId); const dx = e.clientX - pr[0], dy = e.clientY - pr[1]; ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      moved += Math.abs(dx) + Math.abs(dy);
      if (ptrs.size === 1) { goal.yaw -= dx * 0.006; goal.pitch = Math.max(0.06, Math.min(1.25, goal.pitch + dy * 0.004)); }
      else if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch0) goal.dist = Math.max(PZ.d ? 6 : 16, Math.min(PZ.d ? 22 : 360, goal.dist * pinch0 / d)); pinch0 = d; } });
    const up = e => { if (!ptrs.has(e.pointerId)) return; ptrs.delete(e.pointerId); pinch0 = 0;
      if (performance.now() - downAt < 300 && moved < 10 && ptrs.size === 0) pick(e.clientX, e.clientY); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', e => { e.preventDefault(); goal.dist = Math.max(PZ.d ? 6 : 16, Math.min(PZ.d ? 22 : 360, goal.dist * (1 + e.deltaY * 0.001))); }, { passive: false });
  }
  function pick(x, y) {
    if (PZ.d) { plazaTap(x, y); return; }
    const r = cv.getBoundingClientRect(), nx = (x - r.left) / r.width * 2 - 1, ny = -((y - r.top) / r.height * 2 - 1);
    const a = M4.xf(IVP, [nx, ny, 1]), p = [a[0] / a[3], a[1] / a[3], a[2] / a[3]], dir = V3.norm(V3.sub(p, camPos));
    { const oc = V3.sub(camPos, whale.p), b = V3.dot(oc, dir), h = b * b - (V3.dot(oc, oc) - 24 * 24); if (h > 0 && -b - Math.sqrt(h) > 0) { focus(whale.p, 78, 0.18); emit('whale'); return; } }
    let best = null, bt = 1e9;
    DISTRICTS.forEach(d => { const c = V3.add(d.cur || d.pos, [0, 3, 0]), oc = V3.sub(camPos, c), b = V3.dot(oc, dir), cc = V3.dot(oc, oc) - 12 * 12, h = b * b - cc; if (h > 0) { const t = -b - Math.sqrt(h); if (t > 0 && t < bt) { bt = t; best = d; } } });
    if (best) flyTo(best.id); else { const c = [0, 26, 0], oc = V3.sub(camPos, c), b = V3.dot(oc, dir), h = b * b - (V3.dot(oc, oc) - 18 * 18); if (h > 0) emit('hub'); }
  }
  function flyTo(id) {
    const d = DISTRICTS.find(x => x.id === id); if (!d) return;
    if (PZ.d) { exitPlaza(); emit('leave'); }
    auto = false; goal.tgt = V3.add(d.pos, [0, 6, 0]); goal.dist = 52; goal.pitch = 0.3; let yw = d.ang; while (yw - cam.yaw > Math.PI) yw -= Math.PI * 2; while (yw - cam.yaw < -Math.PI) yw += Math.PI * 2; goal.yaw = yw;
    emit('district', d);
  }
  function focus(pos, dist, pitch) { auto = false; goal.tgt = [pos[0], pos[1], pos[2]]; goal.dist = dist; goal.pitch = pitch; }
  function overview() { if (PZ.d) { exitPlaza(); emit('leave'); } auto = true; goal.tgt = [0, 30, 0]; goal.dist = 175; goal.pitch = 0.2; emit('overview'); }

  // ---------- render ----------
  // 大きさは resize イベントと ResizeObserver のときだけ測る（frame() の中では配置を測らない）
  function resize() { DPR = Math.min(G.devicePixelRatio || 1, 2, dprCap); const r = cv.getBoundingClientRect(); if (r.width > 0) { W = r.width; H = r.height; } cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); }
  function frame(now) {
    if (!running) return; raf = requestAnimationFrame(frame);
    const rawDt = (now - last) / 1000 || 0.016, t = (now - t0) / 1000, dt = Math.min(0.05, rawDt); last = now;
    // safety valve: if frames are slow after 3s, drop the resolution a step (once)
    dtAvg += (Math.min(rawDt, 0.25) - dtAvg) * 0.05; dtT += rawDt;
    if (!dprDone && dtT > 3) { dprDone = true; if (dtAvg > 0.024 && DPR > 1.25) { dprCap = Math.max(1.25, DPR - 0.25); resize(); } }
    draws = 0;
    idle += dt; if (auto) goal.yaw += dt * 0.05;
    if (blend) { let q = Math.min(1, (now - blend.t0) / blend.dur); q = q * q * (3 - 2 * q); const o = {}; for (const key in blend.to) o[key] = mixV(blend.from[key], blend.to[key], q); TH = o; if (q >= 1) { TH = blend.to; blend = null; } }
    // 太陽（月）の方角：俯瞰で回っているときだけ、カメラの向きをゆっくり追いかける（広場に寄ったら止める＝影が回らない）
    // 追いかけの速さ1.5で遅れは約0.03。SUN_OFF で太陽が画面の横の片側（中心から約40%）に来る（ハブやクジラの真後ろを避ける）
    if (auto) sunAz += (cam.yaw + SUN_OFF - sunAz) * (1 - Math.exp(-dt * 1.5));
    { const hl = Math.hypot(TH.L[0], TH.L[2]) || 1; TH.L[0] = -Math.sin(sunAz) * hl; TH.L[2] = -Math.cos(sunAz) * hl;
      const ll = Math.hypot(TH.L[0], TH.L[1], TH.L[2]) || 1; LN[0] = TH.L[0] / ll; LN[1] = TH.L[1] / ll; LN[2] = TH.L[2] / ll; }
    if (PZ.d) plazaStep(t, dt);
    const k = 1 - Math.exp(-dt * 3.2);
    cam.yaw += (goal.yaw - cam.yaw) * k; cam.pitch += (goal.pitch - cam.pitch) * k; cam.dist += (goal.dist - cam.dist) * k;
    for (let i = 0; i < 3; i++) cam.tgt[i] += (goal.tgt[i] - cam.tgt[i]) * k;
    const cp = Math.cos(cam.pitch);
    camPos[0] = cam.tgt[0] + Math.sin(cam.yaw) * cp * cam.dist; camPos[1] = cam.tgt[1] + Math.sin(cam.pitch) * cam.dist; camPos[2] = cam.tgt[2] + Math.cos(cam.yaw) * cp * cam.dist;
    if (camPos[1] < 2) camPos[1] = 2;
    M4.perspTo(proj, W < H ? 1.15 : 0.85, W / H, 1, 3200); M4.lookAtTo(view, camPos, cam.tgt, UP3);
    M4.mulTo(VP, proj, view); M4.invTo(IVP, VP);
    { const l = Math.hypot(view[0], view[4], view[8]) || 1; right[0] = view[0] / l; right[1] = view[4] / l; right[2] = view[8] / l;
      const h = Math.hypot(right[0], right[2]) || 1; rightH[0] = right[0] / h; rightH[1] = 0; rightH[2] = right[2] / h; }

    // animate
    for (const d of DISTRICTS) d.cur[1] = d.pos[1] + Math.sin(t * 0.7 + d.bob) * 0.9;
    for (const o of objs) {
      if (o.grp) { o.p[0] = o.grp.cur[0] + o.rel[0]; o.p[1] = o.grp.cur[1] + o.rel[1]; o.p[2] = o.grp.cur[2] + o.rel[2]; }
      if (o.wave) o.p[1] = o.wave.base + Math.sin(t * 1.3 + o.wave.ph) * 0.25;
      if (o.spin) o.r[1] = t * o.spin;
    }
    for (const s of spinners) {
      if (s.axis) s.o.r[1] = t * s.sp;
      if (s.orbit) { const { R, tilt, sp, ph } = s.orbit, a = t * sp + ph; T3a[0] = tilt[0]; T3a[1] = t * (sp / 3); T3a[2] = tilt[2]; M4.composeTo(TM, ORB_C, ONE3, T3a); M4.xfTo(T4, TM, Math.cos(a) * R, 0, Math.sin(a) * R); s.o.p[0] = T4[0]; s.o.p[1] = T4[1]; s.o.p[2] = T4[2]; }
    }
    if (me && !PZ.d) me.p[1] = 9 + Math.sin(t * 1.1) * 0.6;
    { // 真ん中の上空をくるくる回って泳ぎ続ける：進む向きに頭を向け、曲がる内側へ少し傾き、上下に波打つ
      const a0 = t * 0.11, R0 = 27 + Math.sin(t * 0.23) * 4, t1 = t + 0.4, a1 = t1 * 0.11, R1 = 27 + Math.sin(t1 * 0.23) * 4;
      const x0 = Math.cos(a0) * R0, y0 = 60 + Math.sin(t * 0.42) * 4.5, z0 = Math.sin(a0) * R0;
      const dx = Math.cos(a1) * R1 - x0, dy = 60 + Math.sin(t1 * 0.42) * 4.5 - y0, dz = Math.sin(a1) * R1 - z0, hz = Math.hypot(dx, dz) || 1e-4;
      const wig = Math.sin(t * 1.25) * 0.06;
      whale.k = 1.55 * (1 + Math.sin(t * 0.9) * 0.03); whale.p[0] = x0; whale.p[1] = y0; whale.p[2] = z0;
      whale.r[0] = 0.2 + Math.sin(t * 0.5) * 0.04; whale.r[1] = Math.atan2(-dz, dx) + wig; whale.r[2] = Math.atan2(dy, hz) * 0.8;
      T3a[0] = T3a[1] = T3a[2] = whale.k; M4.composeTo(whale.M, whale.p, T3a, whale.r); const fl = Math.sin(t * 1.25 - 1.4) * 0.22;
      for (const o of objs) if (o.fluke) { o.r[0] = fl * 0.35; o.r[2] = fl; } else if (o.fin) o.r[0] = Math.sin(t * 0.9) * 0.12 * Math.sign(o.p[2]); }
    curT = t;

    gl.viewport(0, 0, cv.width, cv.height);
    gl.clearColor(TH.horC[0], TH.horC[1], TH.horC[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    // sky
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.BLEND);
    let p = P.sky; gl.useProgram(p.p); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(p.a.p); gl.vertexAttribPointer(p.a.p, 2, gl.FLOAT, false, 0, 0);
    gl.uniformMatrix4fv(p.u.uIVP, false, IVP); gl.uniform3fv(p.u.uCam, camPos); gl.uniform3fv(p.u.uTop, TH.topC); gl.uniform3fv(p.u.uHor, TH.horC); atmU(p); gl.uniform4fv(p.u.uHz, TH.hz); gl.uniform2f(p.u.uSt, TH.stars, t);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); draws++;
    // sky objects (planets, huge rings): right after the sky, faded by TH.sky0 (gone by day, faint at dusk)
    // 深度は使わない（深度テスト・書き込み・深度の消去なし）。惑星の球は凸なので裏面を描かない（CULL_FACE）だけで正しく見える。
    // 惑星の輪は半分の輪を毎フレーム回し、切れ目を視線と直角にして「後ろ半分 → 球 → 前半分」の順に描く（o.Mx）。画面の外の物は描かない。
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    p = P.mesh; gl.useProgram(p.p); setLight(p); gl.disableVertexAttribArray(p.a.aC); gl.vertexAttrib4f(p.a.aC, 1, 1, 1, 0);
    for (const o of skyObjs) { const kk = o.planet ? TH.sky0 : 0.5 + 0.5 * TH.sky0; if (kk < 0.03) continue;
      const c = M4.xfTo(T4, VP, o.p[0], o.p[1], o.p[2]); if (c[3] <= 0) continue; const rr = Math.max(o.s[0], o.s[1], o.s[2]) * 2 / c[3] + 0.05;
      if (Math.abs(c[0] / c[3]) > 1 + rr || Math.abs(c[1] / c[3]) > 1 + rr) continue;
      if (o.ringHalf) { M4.composeTo(TM, o.p, ONE3, o.r); const R0 = TM, dx = camPos[0] - o.p[0], dy = camPos[1] - o.p[1], dz = camPos[2] - o.p[2];
        const th = Math.atan2(R0[0] * dx + R0[1] * dy + R0[2] * dz, R0[8] * dx + R0[9] * dy + R0[10] * dz) + (o.back ? Math.PI : 0), cs = Math.cos(th), sn = Math.sin(th);
        ROT.fill(0); ROT[0] = cs; ROT[2] = -sn; ROT[5] = 1; ROT[8] = sn; ROT[10] = cs; ROT[15] = 1;
        M4.mulTo(o.Mx, M4.composeTo(TM2, o.p, o.s, o.r), ROT); }
      if (o.ball) { gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); } else gl.disable(gl.CULL_FACE);
      const a0 = o.a; o.a = a0 * kk; drawObj(p, o); o.a = a0; }
    gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    // ground
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
    p = P.ground; gl.useProgram(p.p); gl.bindBuffer(gl.ARRAY_BUFFER, ground); gl.enableVertexAttribArray(p.a.aP); gl.vertexAttribPointer(p.a.aP, 3, gl.FLOAT, false, 0, 0);
    gl.uniformMatrix4fv(p.u.uVP, false, VP); gl.uniform3f(p.u.uOff, 0, 0, 0);
    gl.uniform3fv(p.u.uGc, TH.gcC); gl.uniform3fv(p.u.uLine, TH.lineC); gl.uniform3fv(p.u.uGlow, TH.glowC); gl.uniform3fv(p.u.uFlow, TH.flowC); gl.uniform3fv(p.u.uCam, camPos); gl.uniform3fv(p.u.uSky, TH.skyc); gl.uniform2f(p.u.uFg, TH.fogN, TH.fd); atmU(p);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); draws++;
    // shadows (blend on ground)
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    p = P.shadow; gl.useProgram(p.p); bindQuad(p); gl.uniformMatrix4fv(p.u.uVP, false, VP); gl.uniform3fv(p.u.uCol, TH.shc);
    { // shadows lean away from the sun and stretch when it is low
      const L = LN, ly = Math.max(L[1], 0.25), hl = Math.hypot(L[0], L[2]) || 1, srx = L[0] / hl, srz = L[2] / hl, sux = -srz, suz = srx, st = 1 + Math.min(1 / Math.max(L[1], 0.05) - 1, 3) * 0.35;
      const sa = theme === 'night' ? 1.6 : 1;
      gl.uniform3f(p.u.uR, srx, 0, srz); gl.uniform3f(p.u.uU, sux, 0, suz);
      const blob = (x, z, h, s, a) => { const cx = x - L[0] / ly * h * 0.5, cz = z - L[2] / ly * h * 0.5; gl.uniform3f(p.u.uC, cx - sux * s * 0.5, 0.06, cz - suz * s * 0.5); gl.uniform2f(p.u.uS, s * st, s); gl.uniform1f(p.u.uA, a); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); draws++; };
      for (const s of shadows) { const c = s.follow ? s.follow.p : s.grp ? s.grp.cur : s.p, h = s.follow ? s.follow.p[1] : s.grp ? s.grp.cur[1] : s.h || 0; blob(c[0], c[2], h, s.s, s.a * sa); }
      for (const f of flames) if (f.av && !f.hide && !f.pz && !(f.me && PZ.d)) blob(f.p[0], f.p[2], Math.min(f.p[1], 12), 3.2, 0.12);
    }
    // opaque meshes
    gl.disable(gl.BLEND); gl.depthMask(true);
    p = P.mesh; gl.useProgram(p.p); setLight(p);
    const glass = GLASS; glass.length = 0;
    gl.vertexAttrib4f(p.a.aC, 1, 1, 1, 0); drawCity(p);
    for (const o of objs) { if (o.glass) { glass.push(o); continue; } drawObj(p, o); }
    // grass (wind) on 大自然 — only when the camera is near enough to see blades
    { const nd = NAT; if (nd && grassBuf && (nd.cur[0] - camPos[0]) ** 2 + (nd.cur[1] - camPos[1]) ** 2 + (nd.cur[2] - camPos[2]) ** 2 < 260 * 260) {
      p = P.grass; gl.useProgram(p.p); gl.bindBuffer(gl.ARRAY_BUFFER, grassBuf);
      gl.enableVertexAttribArray(p.a.aP); gl.vertexAttribPointer(p.a.aP, 3, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(p.a.aC); gl.vertexAttribPointer(p.a.aC, 4, gl.FLOAT, false, 28, 12);
      gl.uniformMatrix4fv(p.u.uVP, false, VP); gl.uniform3fv(p.u.uOff, nd.cur); gl.uniform1f(p.u.uTime, t); gl.uniform3fv(p.u.uCam, camPos); gl.uniform3fv(p.u.uSky, TH.skyc); gl.uniform2f(p.u.uFg, TH.fogN, TH.fd); atmU(p);
      gl.drawArrays(gl.TRIANGLES, 0, grassN); draws++; gl.disableVertexAttribArray(p.a.aC); } }
    // 広場の中：足もとの影（島の上面に置く）と、タップした場所の小さな光
    if (PZ.d) {
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      p = P.shadow; gl.useProgram(p.p); bindQuad(p); gl.uniformMatrix4fv(p.u.uVP, false, VP); gl.uniform3fv(p.u.uCol, TH.shc); gl.uniform3f(p.u.uR, 1, 0, 0); gl.uniform3f(p.u.uU, 0, 0, 1);
      const ys = PZ.d.cur[1] + PZ.y + 0.04;
      gl.uniform3f(p.u.uC, me.p[0], ys, me.p[2] - 0.9); gl.uniform2f(p.u.uS, 1.8, 1.8); gl.uniform1f(p.u.uA, 0.45); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); draws++;
      for (const pp of PZ.ppl) { if (!pp.act) continue; const f = pp.f; gl.uniform3f(p.u.uC, f.p[0], ys, f.p[2] - 0.75); gl.uniform2f(p.u.uS, 1.5, 1.5); gl.uniform1f(p.u.uA, 0.4 * f.a); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); draws++; }
      const mt = t - PZ.mk.t0;
      if (mt < 1.2) { p = P.glow; gl.useProgram(p.p); bindQuad(p); gl.blendFunc(gl.ONE, gl.ONE); gl.uniformMatrix4fv(p.u.uVP, false, VP); gl.uniform3f(p.u.uR, 1, 0, 0); gl.uniform3f(p.u.uU, 0, 0, 1);
        const ms = 1.2 + mt * 1.6; gl.uniform3f(p.u.uC, PZ.d.cur[0] + PZ.mk.x, ys + 0.02, PZ.d.cur[2] + PZ.mk.z - ms / 2); gl.uniform2f(p.u.uS, ms, ms); gl.uniform3f(p.u.uCol, 1, 0.82, 0.48); gl.uniform1f(p.u.uA, 0.8 * (1 - mt / 1.2)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); draws++; }
      gl.disable(gl.BLEND); gl.depthMask(true);
    }
    // clouds (premultiplied, sorted far to near, no depth write)
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    { p = P.cloud; gl.useProgram(p.p); bindQuad(p); gl.uniformMatrix4fv(p.u.uVP, false, VP); gl.uniform3fv(p.u.uR, rightH); gl.uniform3f(p.u.uU, 0, 1, 0); atmU(p);
      const L = LN; gl.uniform2f(p.u.uSunUV, L[0] * rightH[0] + L[1] * rightH[1] + L[2] * rightH[2], L[1]); gl.uniform3fv(p.u.uShade, TH.shade); gl.uniform1f(p.u.uTime, t); gl.uniform1f(p.u.uA, TH.night ? 0.55 : 1);
      for (const c of clouds) c._d = Math.hypot(c.p[0] - camPos[0], c.p[1] - camPos[1], c.p[2] - camPos[2]);
      clouds.sort(byFar);
      for (const c of clouds) { const d = c._d; if (d < 150) continue; { const q = M4.xfTo(T4, VP, c.p[0], c.p[1], c.p[2]); if (q[3] < 1 || Math.abs(q[0] / q[3]) > 1 + c.w * 0.6 / q[3] * proj[0]) continue; } gl.uniform3f(p.u.uC, c.p[0], c.p[1] - c.h * 0.4, c.p[2]); gl.uniform2f(p.u.uS, c.w, c.h); gl.uniform1f(p.u.uSeed, c.seed);
        const sv = ((c.p[0] - camPos[0]) * L[0] + (c.p[1] - camPos[1]) * L[1] + (c.p[2] - camPos[2]) * L[2]) / d;
        gl.uniform1f(p.u.uFogK, Math.min(0.4, 1 - Math.exp(-d * TH.fd))); gl.uniform1f(p.u.uA, (TH.night ? 0.55 : 1) * Math.min(1, Math.max(0, (d - 150) / 110))); gl.uniform1f(p.u.uSilver, Math.pow(Math.max(sv, 0), 4)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); draws++; } }
    // the flock: crosses the far sky, then rests 20-40s (no draw while resting)
    if (!flock && t >= flockNext) {
      const dir = auto ? 1 : (Math.random() < 0.5 ? -1 : 1);
      // while the camera orbits (+0.05 rad/s) lead it so the flock drifts across the view instead of out of it
      flock = { t0: t, az0: cam.yaw + (auto ? 0.62 : 0), dir, R: 230 + Math.random() * 60, y: 105 + Math.random() * 25, dur: 26 };
    }
    if (flock) {
      const u = (t - flock.t0) / flock.dur;
      if (u >= 1) { flock = null; flockNext = t + 20 + Math.random() * 20; }
      else {
        const az = flock.az0 + flock.dir * (-0.55 + 1.1 * u), night = TH.night > 0.5, fa = Math.min(1, u / 0.15, (1 - u) / 0.15);
        p = P.bird; gl.useProgram(p.p); gl.bindBuffer(gl.ARRAY_BUFFER, birdBuf); gl.enableVertexAttribArray(p.a.aB); gl.vertexAttribPointer(p.a.aB, 4, gl.FLOAT, false, 0, 0);
        gl.uniformMatrix4fv(p.u.uVP, false, VP); gl.uniform3f(p.u.uOff, -Math.sin(az) * flock.R, flock.y + Math.sin(t * 0.4) * 3, -Math.cos(az) * flock.R);
        gl.uniform2f(p.u.uHd, -Math.cos(az) * flock.dir, Math.sin(az) * flock.dir); gl.uniform1f(p.u.uT, t); gl.uniform1f(p.u.uPx, H * DPR * (night ? 3.0 : 3.6));
        const sh = TH.shade; gl.uniform4f(p.u.uBc, Math.sqrt(sh[0] * 0.35), Math.sqrt(sh[1] * 0.35), Math.sqrt(sh[2] * 0.35), fa); gl.uniform1f(p.u.uMode, night ? 1 : 0);
        gl.depthMask(false); gl.blendFunc(gl.ONE, night ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
        gl.drawArrays(gl.POINTS, 0, 28); draws++; gl.disableVertexAttribArray(p.a.aB);
      }
    }
    // glows (additive, no depth write)
    gl.blendFunc(gl.ONE, gl.ONE);
    p = P.glow; gl.useProgram(p.p); bindQuad(p); gl.uniformMatrix4fv(p.u.uVP, false, VP); gl.uniform3fv(p.u.uR, right); gl.uniform3f(p.u.uU, 0, 1, 0);
    const ga = theme === 'night' ? 1 : theme === 'dusk' ? 0.8 : 0.55;
    for (const g of glows) { let cx, cy, cz; if (g.follow) { cx = g.follow.p[0]; cy = g.follow.p[1]; cz = g.follow.p[2]; } else if (g.grp) { cx = g.grp.cur[0] + g.rel[0]; cy = g.grp.cur[1] + g.rel[1]; cz = g.grp.cur[2] + g.rel[2]; } else { cx = g.p[0]; cy = g.p[1]; cz = g.p[2]; }
      gl.uniform3f(p.u.uC, cx, cy - g.s / 2, cz); gl.uniform2f(p.u.uS, g.s, g.s); gl.uniform3fv(p.u.uCol, g.col); gl.uniform1f(p.u.uA, g.a * ga); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    // flames (premultiplied), sorted back to front
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    p = P.flame; gl.useProgram(p.p); bindQuad(p); gl.uniformMatrix4fv(p.u.uVP, false, VP); gl.uniform3fv(p.u.uR, rightH); gl.uniform3f(p.u.uU, 0, 1, 0);
    for (const f of flames) f._d = (f.p[0] - camPos[0]) ** 2 + (f.p[1] - camPos[1]) ** 2 + (f.p[2] - camPos[2]) ** 2;
    flames.sort(byFar);
    let cur = p;
    for (const f of flames) {
      if (f.hide) continue;
      const y = f.p[1] + (f.bob !== undefined && !f.me ? Math.sin(t * 1.4 + f.bob) * 0.7 : 0); f.cy = y;
      const sp = f.av && SPR[f.col];
      const want = sp ? P.spr : P.flame;
      if (want !== cur) { cur = want; gl.useProgram(cur.p); bindQuad(cur); gl.uniformMatrix4fv(cur.u.uVP, false, VP); gl.uniform3fv(cur.u.uR, rightH); gl.uniform3f(cur.u.uU, 0, 1, 0); }
      gl.uniform3f(cur.u.uC, f.p[0], y, f.p[2]); gl.uniform2f(cur.u.uS, f.w, f.h);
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
    if (theme === 'night') { p = P.pts; gl.useProgram(p.p); gl.bindBuffer(gl.ARRAY_BUFFER, ptsBuf);
      gl.enableVertexAttribArray(p.a.aP); gl.vertexAttribPointer(p.a.aP, 3, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(p.a.aC); gl.vertexAttribPointer(p.a.aC, 4, gl.FLOAT, false, 28, 12);
      gl.uniformMatrix4fv(p.u.uVP, false, VP); gl.uniform3fv(p.u.uCam, camPos); gl.uniform1f(p.u.uTime, t); gl.uniform1f(p.u.uPx, H * DPR * 0.6);
      gl.drawArrays(gl.POINTS, 0, ptsN); draws++;
      gl.disableVertexAttribArray(p.a.aC); }
    p = P.aura; gl.useProgram(p.p); gl.bindBuffer(gl.ARRAY_BUFFER, auraBuf);
    gl.enableVertexAttribArray(p.a.aP); gl.vertexAttribPointer(p.a.aP, 3, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(p.a.aC); gl.vertexAttribPointer(p.a.aC, 4, gl.FLOAT, false, 28, 12);
    gl.uniformMatrix4fv(p.u.uVP, false, VP); gl.uniform3fv(p.u.uOff, whale.p); gl.uniform1f(p.u.uTime, t); gl.uniform1f(p.u.uMk, 0); gl.uniform4f(p.u.uMe, 0, 0, 0, 1); gl.uniform1f(p.u.uPx, H * DPR * (theme === 'night' ? 1.1 : 0.6));
    gl.drawArrays(gl.POINTS, 0, theme === 'night' ? auraN : Math.min(auraN, 36)); // 昼・夕方はキラキラを控えめに gl.disableVertexAttribArray(p.a.aC);
    { const nd = NAT; if (nd && ffN) { gl.bindBuffer(gl.ARRAY_BUFFER, ffBuf); gl.enableVertexAttribArray(p.a.aP); gl.vertexAttribPointer(p.a.aP, 3, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(p.a.aC); gl.vertexAttribPointer(p.a.aC, 4, gl.FLOAT, false, 28, 12);
      gl.uniform3fv(p.u.uOff, nd.cur); gl.uniform1f(p.u.uTime, t * 0.35);
      if (PZ.d === nd) { gl.uniform1f(p.u.uMk, 1); gl.uniform4f(p.u.uMe, me.p[0], me.p[1] + 1.2, me.p[2], PZ.ffR); } gl.uniform1f(p.u.uPx, H * DPR * 0.55); gl.drawArrays(gl.POINTS, 0, ffN); gl.disableVertexAttribArray(p.a.aC); } }
    gl.depthMask(true);
    updateLabels();
  }
  function bindQuad(p) { gl.bindBuffer(gl.ARRAY_BUFFER, bbq); gl.enableVertexAttribArray(p.a.aQ); gl.vertexAttribPointer(p.a.aQ, 2, gl.FLOAT, false, 0, 0); }
  function setLight(p) {
    boundMesh = null;
    gl.uniformMatrix4fv(p.u.uVP, false, VP); gl.uniform3fv(p.u.uCam, camPos); atmU(p); gl.uniform3fv(p.u.uSky, TH.skyc); gl.uniform3fv(p.u.uGnd, TH.gndc); gl.uniform3fv(p.u.uBandA, TH.bandA); gl.uniform3fv(p.u.uBandB, TH.bandB);
  }
  let boundMesh = null; const ID4 = new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
  function drawObj(p, o) {
    const m = o.m; if (boundMesh !== m) { gl.bindBuffer(gl.ARRAY_BUFFER, m.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib); gl.enableVertexAttribArray(p.a.aP); gl.vertexAttribPointer(p.a.aP, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(p.a.aN); gl.vertexAttribPointer(p.a.aN, 3, gl.FLOAT, false, 24, 12); boundMesh = m; }
    if (o.dyn || !o.Mok) { M4.composeTo(o.M, o.p, o.s, o.r); o.Mok = 1; }
    if (o.parent) { const k = o.parent.k; gl.uniformMatrix4fv(p.u.uM, false, o.M); gl.uniformMatrix4fv(p.u.uPM, false, o.parent.M); gl.uniform1f(p.u.uWave, 1); gl.uniform1f(p.u.uWT, curT * 1.25); gl.uniform3f(p.u.uNS, 1 / (k * o.s[0]), 1 / (k * o.s[1]), 1 / (k * o.s[2])); }
    else { gl.uniformMatrix4fv(p.u.uPM, false, ID4); gl.uniform1f(p.u.uWave, 0); gl.uniformMatrix4fv(p.u.uM, false, o.ringHalf ? o.Mx : o.M); gl.uniform3f(p.u.uNS, 1 / o.s[0], 1 / o.s[1], 1 / o.s[2]); }
    const em = o.em + (TH.em && !o.far ? TH.em * 0.6 : 0);
    gl.uniform3fv(p.u.uCol, o.c); gl.uniform3f(p.u.uEm, o.c[0] * em, o.c[1] * em, o.c[2] * em);
    const fn = o.fogN !== undefined ? o.fogN : o.far ? 900 : TH.fogN, ff = o.fogF !== undefined ? o.fogF : o.far ? 2400 : TH.fogN + 2.6 / TH.fd;
    gl.uniform4f(p.u.uMatP, o.rough, o.metal, o.bump, o.mat);
    gl.uniform4f(p.u.uF1, o.rim, o.a, fn, 2.6 / (ff - Math.abs(fn)));
    gl.uniform4f(p.u.uF2, o.earth ? 1 : 0, o.belly ? 1 : 0, curT, o.band ? 1 : 0);
    gl.uniform4f(p.u.uF3, o.base !== undefined ? o.base : o.grp ? o.grp.cur[1] + 0.8 : -1000, o.seed, o.top, Math.max(o.s[0], o.s[1], o.s[2]) * (o.parent ? o.parent.k : 1));
    gl.drawElements(gl.TRIANGLES, m.c, gl.UNSIGNED_SHORT, 0); draws++;
  }
  function project(v) { const c = M4.xf(VP, v); if (c[3] <= 0.1) return null; return [(c[0] / c[3] * 0.5 + 0.5) * W, (1 - (c[1] / c[3] * 0.5 + 0.5)) * H, c[3]]; }
  // 画面の位置を PJ に書く（毎フレーム用）。見えなければ false
  const PJ = [0, 0, 0];
  function projTo(x, y, z) { const c = M4.xfTo(T4, VP, x, y, z); if (c[3] <= 0.1) return false; PJ[0] = (c[0] / c[3] * 0.5 + 0.5) * W; PJ[1] = (1 - (c[1] / c[3] * 0.5 + 0.5)) * H; PJ[2] = c[3]; return true; }
  function updateLabels() {
    const tg = cam.tgt;
    for (const l of LA) l._d = Math.hypot(l.f.p[0] - tg[0], l.f.p[2] - tg[2]);
    LA.sort(byNear); const nShow = cam.dist < 70 ? 6 : 3;
    for (let i = 0; i < LA.length; i++) LA[i].show = i < nShow || LA[i].f.me;
    for (const l of LB) {
      let ok;
      if (PZ.d) ok = false; else if (l.kind === 'd') { const c = l.d.cur; ok = projTo(c[0], c[1] + l.off, c[2]); } else ok = l.show && projTo(l.f.p[0], (l.f.cy || l.f.p[1]) + l.f.h + 0.6, l.f.p[2]);
      const st = l.e.style;
      // 前回書いた値を覚えておき、変わったときだけ書く（位置0.25px・縮尺0.01・重なり順10・濃さ0.02 で丸める）
      if (!ok || PJ[0] < -80 || PJ[0] > W + 80 || PJ[1] < -40 || PJ[1] > H + 40) { if (l.op !== 0) { st.opacity = 0; l.op = 0; } if (l.pe !== 0) { st.pointerEvents = 'none'; l.pe = 0; } continue; }
      const sc = Math.round((l.kind === 'd' ? Math.max(0.62, Math.min(1.05, 90 / PJ[2])) : Math.max(0.7, Math.min(1, 60 / PJ[2]))) * 100) / 100;
      const op = l.kind === 'd' ? Math.round(Math.min(1, Math.max(0, 1.4 - PJ[2] / 260)) * 50) / 50 : 1;
      const x = Math.round(PJ[0] * 4) / 4, y = Math.round(PJ[1] * 4) / 4, z = 10000 - Math.round(PJ[2] / 10) * 10;
      if (op !== l.op) { st.opacity = op; l.op = op; }
      if (l.pe !== 1) { st.pointerEvents = 'auto'; l.pe = 1; }
      if (x !== l.x || y !== l.y || sc !== l.sc) { st.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-100%) scale(${sc})`; l.x = x; l.y = y; l.sc = sc; }
      if (z !== l.z) { st.zIndex = z; l.z = z; }
    }
    if (PZ.meB) { placeBubble(PZ.meB, me); for (const pp of PZ.ppl) if (pp.b) placeBubble(pp.b, pp.f); }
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
    der = gl.getExtension('OES_standard_derivatives');
    P.mesh = prog(MESH_VS, (der ? '#extension GL_OES_standard_derivatives : enable\n#define BUMP 1\n' : '') + MESH_FS); P.sky = prog(FS_VS, SKY_FS); P.ground = prog(GROUND_VS, GROUND_FS);
    P.cloud = prog(BB_VS, CLOUD_FS); P.grass = prog(GRASS_VS, GRASS_FS);
    P.glow = prog(BB_VS, GLOW_FS); P.shadow = prog(BB_VS, SHADOW_FS); P.flame = prog(BB_VS, G.Flame.FLAME_FS); if (G.Avatar) P.spr = prog(BB_VS, SPR_FS); P.pts = prog(PT_VS, PT_FS); P.aura = prog(AURA_VS, PT_FS); P.bird = prog(BIRD_VS, BIRD_FS);
    quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    bbq = quad;
    ground = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ground); const S = 2400; gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-S, 0, -S, S, 0, -S, -S, 0, S, S, 0, S]), gl.STATIC_DRAW);
    gl.enable(gl.CULL_FACE); gl.disable(gl.CULL_FACE);
    build(); setTheme(theme); makeLabels(); bindInput(); resize(); loadSprites();
    G.addEventListener('resize', () => running && resize());
    if (G.ResizeObserver) new ResizeObserver(() => { if (running) resize(); }).observe(cv);
    return true;
  }
  function start() { if (running || !gl) return; running = true; resize(); t0 = t0 || performance.now(); last = performance.now(); raf = requestAnimationFrame(frame); }
  function stop() { running = false; cancelAnimationFrame(raf); }
  function intro() { cam.dist = 460; cam.pitch = 1.15; cam.yaw = goal.yaw - 1.2; cam.tgt = [0, 40, 0]; overview(); }
  function setMe(o) { if (!me) return; if (o.color) { me.col = o.color; setMeSprite(o.color); } if (o.status) { me.label = o.status; const l = LB.find(x => x.f === me); if (l) l.e.textContent = o.status; } }
  function setCounts(map) { DISTRICTS.forEach(d => { d.count = map[d.id] || d.count; }); if (labels) makeLabels(); }
  G.World = { init, start, stop, intro, flyTo, overview, enter, leave, say, get plaza() { return PZ.d ? PZ.d.id : null; }, focusWhale: () => focus(whale.p, 78, 0.18), focus, setTheme, setMe, setCounts, DISTRICTS, on: (e, f) => (listeners[e] = listeners[e] || []).push(f), get ok() { return !!gl; }, get fps() { return 1 / dtAvg; }, get __n() { return draws; }, get __objs() { return objs.length; }, get __sun() { const q = TH && VP && project(V3.add(camPos, V3.mul(V3.norm(TH.L), 1000))); return { x: q ? +(q[0] / W).toFixed(3) : null, y: q ? +(q[1] / H).toFixed(3) : null, auto }; }, get __planets() { return skyObjs.filter(o => o.ball).map(o => { const q = VP && project(o.p); return q ? { x: +(q[0] / W).toFixed(3), y: +(q[1] / H).toFixed(3), r: +(o.s[0] / q[2] / Math.tan((W < H ? 1.15 : 0.85) / 2) * H / 2).toFixed(1), on: TH.sky0 >= 0.03 && q[0] > 0 && q[0] < W && q[1] > 0 && q[1] < H } : { x: null, y: null, r: 0, on: false }; }); }, get __plaza() { if (!PZ.d) return null; return { id: PZ.d.id, me: [+PZ.me[0].toFixed(2), +PZ.me[2].toFixed(2)], to: [+PZ.to[0].toFixed(2), +PZ.to[2].toFixed(2)], n: PZ.ppl.filter(q => q.act).length, names: PZ.ppl.filter(q => q.act).map(q => q.name), cols: PZ.ppl.filter(q => q.act).map(q => q.f.col), bubbles: PZ.ppl.filter(q => q.b && q.b.on).length + (PZ.meB && PZ.meB.on ? 1 : 0), meSay: PZ.meB && PZ.meB.on ? PZ.meB.t.textContent : '', ff: PZ.ffN, ffR: +PZ.ffR.toFixed(2), r: [PZ.r0, PZ.r1], cam: +cam.dist.toFixed(1) }; }, get __flock() { return flock ? { state: 'flying', u: +((curT - flock.t0) / flock.dur).toFixed(3), dir: flock.dir } : { state: 'resting', next: +flockNext.toFixed(1) }; } };
})(window);
