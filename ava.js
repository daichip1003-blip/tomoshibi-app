/* ともしび — avatar (lightweight)
   Plays the pre-rendered 3D avatar (ava/*.webp, 24 frames, 2.4s loop) with a
   compositor-only CSS animation (transform: steps), so dozens of avatars cost
   almost nothing. Expressions other than にっこり are a small "face patch"
   strip layered on top, perfectly in sync.
   The heavy real-time 3D renderer (avatar3d.js) is loaded only when someone
   turns a hero avatar with a finger, and is released again right after.
   - Avatar.el(color, size, {bust, expr, delay, cls})   small avatar element
   - Avatar.hero(host, color, size, {expr, rotate})      big touchable avatar
   - Avatar.strip(color)                                  image strip for WebGL (world) */
(function (G) {
  'use strict';
  const LOOP = 2.4, N = 24;
  const PAL = {
    tomoshibi: { name: 'ともしび', core: [1.0, 0.91, 0.72], mid: [1.0, 0.68, 0.42], edge: [0.99, 0.40, 0.29], ui: '#FF9A5C' },
    aobi:      { name: 'あおび',   core: [0.90, 0.97, 1.0], mid: [0.52, 0.76, 1.0], edge: [0.30, 0.44, 0.98], ui: '#5C8DFF' },
    tsuki:     { name: '月あかり', core: [1.0, 0.99, 0.96], mid: [0.82, 0.82, 1.0], edge: [0.56, 0.50, 0.96], ui: '#9A92FF' },
    wakaba:    { name: 'わかば',   core: [0.95, 1.0, 0.84], mid: [0.56, 0.92, 0.60], edge: [0.12, 0.66, 0.52], ui: '#2FC983' },
    sakura:    { name: 'さくら',   core: [1.0, 0.94, 0.94], mid: [1.0, 0.70, 0.78], edge: [0.92, 0.40, 0.56], ui: '#FF8FB0' },
  };
  const EXPR = { nikkori: 'にっこり', wink: 'ウインク', kirakira: 'キラキラ', bikkuri: 'びっくり', uttori: 'うっとり', warai: 'わらう', shonbori: 'しょんぼり', hatena: 'はてな' };
  const DPR = () => Math.min(2.5, G.devicePixelRatio || 1);
  const BASE = 'ava/';
  const idle = (f, ms) => setTimeout(() => (G.requestIdleCallback ? G.requestIdleCallback(f, { timeout: 2000 }) : f()), ms);
  const col = c => (PAL[c] ? c : 'tomoshibi');
  const fullUrl = (c, px) => BASE + col(c) + '-f' + (px <= 96 ? 88 : px <= 180 ? 160 : 320) + '.webp';
  const bustUrl = (c, px) => BASE + col(c) + '-b' + (px <= 100 ? 96 : 192) + '.webp';
  const patchUrl = (c, x) => BASE + col(c) + '-p-' + x + '.webp';

  // warm the HTTP cache once per url (decode happens off the main thread)
  const warm = {};
  function preload(url) { if (!warm[url]) { const i = new Image(); i.decoding = 'async'; i.src = url; warm[url] = i; } return warm[url]; }

  function patchEl(c, x) {
    const p = document.createElement('i'); p.className = 'ava-p';
    const s = document.createElement('i'); s.style.backgroundImage = `url(${patchUrl(c, x)})`; p.appendChild(s); return p;
  }
  /** small avatar element (drop-in for the old sprite element) */
  function el(color = 'tomoshibi', size = 64, opts = {}) {
    const bust = !!opts.bust, px = size * DPR();
    const d = document.createElement('i');
    d.className = 'flame ava' + (bust ? ' bust' : '') + (opts.cls ? ' ' + opts.cls : '');
    d.style.cssText = `--fw:${size}px;--fh:${bust ? size : Math.round(size * 1.25)}px;--d:${-(opts.delay ?? Math.random() * LOOP).toFixed(2)}s`;
    const s = document.createElement('i'); s.className = 'ava-s';
    s.style.backgroundImage = `url(${bust ? bustUrl(color, px) : fullUrl(color, px)})`;
    d.appendChild(s);
    const x = opts.expr; if (!bust && x && x !== 'nikkori' && EXPR[x]) d.appendChild(patchEl(color, x));
    return d;
  }
  function setExpr(d, color, x) {
    const old = d.querySelector('.ava-p'); old && old.remove();
    if (x && x !== 'nikkori' && EXPR[x]) d.appendChild(patchEl(color, x));
  }

  // ---- on-demand live 3D (drag to turn) ----
  let lib = null;
  function load3D() {
    if (G.Avatar3D) return Promise.resolve(G.Avatar3D);
    if (!lib) lib = new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'avatar3d.js'; s.async = true; s.onload = () => res(G.Avatar3D); s.onerror = rej; document.head.appendChild(s); });
    return lib;
  }

  /** big hero avatar: image playback; tap = react, drag = turn in real 3D */
  function hero(host, color = 'tomoshibi', size = 160, opts = {}) {
    const wrap = document.createElement('div'); wrap.className = 'ava-hero' + (opts.cls ? ' ' + opts.cls : '');
    wrap.style.cssText = `width:${size}px;height:${Math.round(size * 1.25)}px`;
    let c = col(color), base = opts.expr || 'nikkori', cur = base, rt = 0;
    const im = el(c, size, { expr: base, delay: 0 }); wrap.appendChild(im); host.appendChild(wrap);
    // preload the next sizes/expressions lazily so reactions are instant
    const pre = () => ['kirakira', 'warai', 'wink'].forEach(x => preload(patchUrl(c, x)));
    idle(pre, 1200);
    const show = x => { if (x === cur) return; cur = x; setExpr(im, c, x); };
    const api = {
      el: wrap,
      setColor(k) { c = col(k); const s = im.querySelector('.ava-s'); s.style.backgroundImage = `url(${fullUrl(c, size * DPR())})`; setExpr(im, c, cur); live && live.ctl.setColor(c); pre(); },
      setExpr(x) { base = x; show(x); live && live.ctl.setExpr(x); },
      react(x) {
        const pool = ['kirakira', 'warai', 'wink', 'uttori'];
        x = x || pool[Math.floor(Math.random() * pool.length)];
        show(x); live && live.ctl.react(x);
        wrap.classList.remove('hop'); void wrap.offsetWidth; wrap.classList.add('hop');
        clearTimeout(rt); rt = setTimeout(() => show(base), 1300);
        try { navigator.vibrate && navigator.vibrate(12); } catch (e) {}
      },
      stop() { endLive(true); },
    };
    // touch handling
    let live = null, down = false, sx = 0, moved = 0, idleT = 0;
    const endLive = now => {
      clearTimeout(idleT);
      if (!live) return;
      const L = live;
      const kill = () => { L.ctl.stop(); L.cv.remove(); if (live === L) live = null; im.style.opacity = ''; };
      if (now) kill(); else { L.cv.classList.add('out'); im.style.opacity = ''; setTimeout(kill, 260); }
    };
    if (opts.rotate !== false) {
      wrap.style.touchAction = 'pan-y';
      if (opts.rotate) idle(() => load3D().catch(() => {}), 1500);
      wrap.addEventListener('pointerdown', e => {
        down = true; sx = e.clientX; moved = 0; clearTimeout(idleT);
        wrap.setPointerCapture && wrap.setPointerCapture(e.pointerId);
        if (opts.rotate) load3D().catch(() => {});
      });
      wrap.addEventListener('pointermove', e => {
        if (!down) return; const dx = e.clientX - sx; moved = Math.max(moved, Math.abs(dx));
        if (!opts.rotate || moved < 6) return;
        if (!live && G.Avatar3D) {
          const cv = document.createElement('canvas'); cv.className = 'ava-live';
          cv.style.cssText = `width:${size}px;height:${Math.round(size * 1.25)}px`;
          wrap.appendChild(cv);
          const ctl = G.Avatar3D.mount(cv, { color: c, expr: cur, interactive: false, floor: 0, spark: 1, maxPixels: 160000 });
          if (!ctl.ok) { cv.remove(); return; }
          live = { cv, ctl, y0: ctl.state.yaw, x0: e.clientX };
          ctl.state.drag = true;
          requestAnimationFrame(() => { im.style.opacity = 0; });
        }
        if (live) { live.ctl.state.drag = true; live.ctl.state.yaw = live.y0 + (e.clientX - live.x0) / size * 3.2; }
      });
      const up = () => {
        if (!down) return; down = false;
        if (live) { live.ctl.state.drag = false; idleT = setTimeout(() => endLive(false), 1700); }
        else if (moved < 6) api.react();
      };
      wrap.addEventListener('pointerup', up); wrap.addEventListener('pointercancel', up);
    }
    return api;
  }

  /** image strip for the WebGL world: {canvas:<img>, n, ready(cb)} */
  const strips = {};
  function strip(color = 'tomoshibi') {
    const c = col(color); if (strips[c]) return strips[c];
    const img = new Image(); img.decoding = 'async';
    const res = { canvas: img, n: N, done: false, _cb: [], ready(f) { this.done ? f(this) : this._cb.push(f); } };
    img.onload = () => { res.done = true; res._cb.forEach(f => f(res)); res._cb.length = 0; };
    img.src = fullUrl(c, 88); // world sprites are small on screen
    return (strips[c] = res);
  }

  G.Avatar = { PAL, EXPR, LOOP, el, hero, strip, setExpr, preload, fullUrl, load3D };
})(window);
