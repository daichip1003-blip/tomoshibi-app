/* ともしび — app */
(function () {
  'use strict';
  const MAPBOX_TOKEN = 'pk.eyJ1IjoiZGFpY2hpLXAxMDAzIiwiYSI6ImNteGJrOXhxYTBxdWgzMG9mYm4yZnNrMmIifQ.LmEH22sG7UPdyW-Iir4eQQ';
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const V = n => { try { navigator.vibrate && navigator.vibrate(n); } catch (e) {} };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const AV = window.Avatar;
  // characters: pre-rendered 3D avatar everywhere (image playback, very light)
  const F = (c, s, face = true, o = {}) => AV.el(c, s, o);
  // big hero spots: touchable avatar (tap = react, drag = real 3D, loaded only then)
  const HEROES = new Set();
  function liveAv(host, c, size, o = {}) {
    HEROES.forEach(h => { if (!h.el.isConnected) { h.stop(); HEROES.delete(h); } });
    const h = AV.hero(host, c, size, { expr: o.expr, rotate: !!o.rotate, cls: o.cls });
    HEROES.add(h); return h;
  }
  // load a script once, on demand
  const need = (() => { const m = {}; return src => m[src] || (m[src] = new Promise((res, rej) => { const e = document.createElement('script'); e.src = src; e.async = false; e.onload = res; e.onerror = () => { delete m[src]; rej(new Error(src + ' を読み込めませんでした')); }; document.head.appendChild(e); })); })();
  const D = window.TD, PAL = AV.PAL;

  // ---------- errors ----------
  const showErr = m => { const e = $('#err'); e.textContent = m; e.style.display = 'block'; clearTimeout(showErr.t); showErr.t = setTimeout(() => e.style.display = 'none', 8000); };
  addEventListener('error', e => showErr('エラー: ' + e.message));
  addEventListener('unhandledrejection', e => showErr('エラー: ' + (e.reason && e.reason.message || e.reason)));

  // ---------- icons ----------
  const IC = {
    bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>', play: '<path d="M8 5.5v13l11-6.5z" fill="currentColor"/>',
    target: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.4" fill="currentColor"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
    map: '<path d="M3 6.5l6-2.5 6 2.5 6-2.5v13.5l-6 2.5-6-2.5-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>', home: '<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-5h4v5"/>',
    back: '<path d="M15 5l-7 7 7 7"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>', globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>', translate: '<path d="M3.5 5.5h9M8 3.5v2M5.5 5.5c.6 3 2.6 5.8 6 7.3M10.5 5.5c-.8 3.4-3.3 6.3-7 8"/><path d="M13 21l4-9 4 9M14.4 18h5.2"/>',
    send: '<path d="M4 12l16-8-6 16-3-7z" fill="currentColor"/>', link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>', heart: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',
    reset: '<path d="M4 12a8 8 0 1 0 3-6.2"/><path d="M4 4v5h5"/>', shield: '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="M9 12l2 2 4-4"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', pin: '<path d="M12 21s-6-6-6-11a6 6 0 0 1 12 0c0 5-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/>',
    device: '<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/>', cloud: '<path d="M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 9.5 4.3 4.3 0 0 0 7 18z"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', moon: '<path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"/>', book: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>',
    run: '<circle cx="14.5" cy="4.5" r="2"/><path d="M7 21l3.5-6 3 2.5V21M5 12l3.5-4h5l2 3.5 3 1M10.5 15l-1-4"/>', ball: '<circle cx="12" cy="12" r="9"/><path d="M5.5 6.5c3 2 3 9 0 11M18.5 6.5c-3 2-3 9 0 11"/>',
    star: '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>', tv: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M8 3l4 3 4-3"/>',
    cup: '<path d="M5 8h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16M8 3v2M11 3v2"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>', chev: '<path d="M9 5l7 7-7 7"/>',
    soccer: '<circle cx="12" cy="12" r="9"/><path d="M12 8.2l3.4 2.5-1.3 4h-4.2l-1.3-4z" fill="currentColor"/><path d="M12 3v5.2M15.4 10.7l5-1.6M14.1 14.7l3 4.2M9.9 14.7l-3 4.2M8.6 10.7l-5-1.6"/>',
    basket: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3v18M5.6 5.6c3 2.6 3 10.2 0 12.8M18.4 5.6c-3 2.6-3 10.2 0 12.8"/>',
    glove: '<path d="M13 2.5L4.5 14H11l-1 7.5L18.5 10H12z"/>',
    sticker: '<path d="M5 3.5h10.5L20 8v10.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2z"/><path d="M15.5 3.5V8H20"/><circle cx="9" cy="11" r="1.1" fill="currentColor"/><circle cx="14" cy="11" r="1.1" fill="currentColor"/><path d="M8.5 14.8c2 1.6 4.6 1.6 6.4 0"/>',
    phone: '<path d="M5 3.5h3.2l2 5-2.6 1.6a11 11 0 0 0 6.3 6.3l1.6-2.6 5 2v3.2a2 2 0 0 1-2 2A16.5 16.5 0 0 1 3 5.5a2 2 0 0 1 2-2z" fill="currentColor"/>',
    phonedown: '<path d="M2.5 13.5c5.3-4.7 13.7-4.7 19 0l-1.9 3.3-4.2-1.3v-2.9a10.5 10.5 0 0 0-6.8 0v2.9l-4.2 1.3z" fill="currentColor"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
    micoff: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M4 4l16 16"/>',
    headphones: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="5" height="7" rx="2" fill="currentColor"/><rect x="16" y="14" width="5" height="7" rx="2" fill="currentColor"/>',
    leaf: '<path d="M5 19c0-8 5-14 15-15-1 10-7 15-15 15z"/><path d="M5 19c3-4 6-7 10-10"/>', mail: '<rect x="3" y="5.5" width="18" height="13" rx="3"/><path d="M4 7.5l8 6 8-6"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 20.5a8 8 0 0 1 16 0"/>',
    spark: '<path d="M12 3v5M12 16v5M3 12h5M16 12h5M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  };
  const ic = n => `<svg class="ic" viewBox="0 0 24 24">${IC[n] || ''}</svg>`;
  const ORB = {
    globe: '<svg viewBox="0 0 48 48"><defs><linearGradient id="og1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8DD3FF"/><stop offset=".55" stop-color="#4D7CFF"/><stop offset="1" stop-color="#5B3BE8"/></linearGradient></defs><circle cx="24" cy="24" r="18" fill="url(#og1)"/><path d="M8.5 21c5 2.5 9-1.5 13 1.5s2 9 8 9 8-3.5 10-6.5M13.5 9.5c2 3.5-.5 6.5 3.5 8.5s8-1 10.5-6" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" opacity=".92"/><ellipse cx="17" cy="14" rx="6.5" ry="3.6" fill="#fff" opacity=".38"/><circle cx="37" cy="10" r="3" fill="#FFD43B"/></svg>',
    chat: '<svg viewBox="0 0 48 48"><defs><linearGradient id="og2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF9BD2"/><stop offset="1" stop-color="#7C5CFF"/></linearGradient><linearGradient id="og3" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFD25E"/><stop offset="1" stop-color="#FF7A1A"/></linearGradient></defs><path d="M6 13a7 7 0 0 1 7-7h14a7 7 0 0 1 7 7v7a7 7 0 0 1-7 7h-9l-7 6v-6.4A7 7 0 0 1 6 20z" fill="url(#og2)"/><path d="M21 26a6 6 0 0 1 6-6h9a6 6 0 0 1 6 6v5a6 6 0 0 1-3 5.2V42l-6-5h-6a6 6 0 0 1-6-6z" fill="url(#og3)"/><circle cx="14" cy="16.5" r="2" fill="#fff"/><circle cx="20" cy="16.5" r="2" fill="#fff"/><circle cx="26" cy="16.5" r="2" fill="#fff"/><ellipse cx="14" cy="10" rx="5" ry="2.2" fill="#fff" opacity=".35"/></svg>',
  };
  function hydrate(root = document) { root.querySelectorAll('[data-ic]').forEach(e => { e.outerHTML = ic(e.dataset.ic); }); root.querySelectorAll('[data-orb]').forEach(e => { e.innerHTML = ORB[e.dataset.orb]; e.removeAttribute('data-orb'); }); }

  // ---------- motion ----------
  document.addEventListener('pointerdown', e => { const t = e.target.closest('button,.chip,.wd,.rc,.wcard,.li,.mk,.smk,a.btn'); if (!t) return; const r = document.createElement('i'); r.className = 'ripple'; r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px'; document.body.appendChild(r); setTimeout(() => r.remove(), 700); }, { passive: true });
  const pop = (el, i = 0) => { el.classList.add('pop-in'); el.style.animationDelay = (i * 0.055).toFixed(3) + 's'; return el; };

  // ---------- stamps ----------
  let sid = 0;
  const STAMPS = [['flame', '灯'], ['star', 'ほし'], ['heart', 'ハート'], ['moon', 'おつきさま'], ['spark', 'きらきら'], ['miteru', '見てるよ'], ['otsukare', 'おつかれ'], ['oyasumi', 'おやすみ']];
  function stampSvg(k, s) {
    const n = ++sid, f = '"M PLUS Rounded 1c","Zen Maru Gothic",sans-serif';
    const face = (y, c = '#5A3200') => `<circle cx="42" cy="${y}" r="3.6" fill="${c}"/><circle cx="58" cy="${y}" r="3.6" fill="${c}"/><path d="M45 ${y + 8} q5 4.5 10 0" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round"/><ellipse cx="34" cy="${y + 7}" rx="4.5" ry="2.6" fill="#FF8FB1" opacity=".6"/><ellipse cx="66" cy="${y + 7}" rx="4.5" ry="2.6" fill="#FF8FB1" opacity=".6"/>`;
    const badge = (txt, a, b, ink, stroke) => `<svg viewBox="0 0 120 80" width="${s * 1.2}" height="${s * 0.8}"><defs><linearGradient id="b${n}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><g transform="rotate(-6 60 40)"><rect x="6" y="14" width="108" height="52" rx="26" fill="url(#b${n})" stroke="${stroke}" stroke-width="4"/><rect x="18" y="20" width="62" height="10" rx="5" fill="#fff" opacity=".4"/><text x="60" y="50" text-anchor="middle" font-size="22" font-weight="900" fill="${ink}" font-family='${f}'>${txt}</text></g></svg>`;
    const g = (a, b, c) => `<defs><radialGradient id="g${n}" cx="38%" cy="28%" r="80%"><stop offset="0" stop-color="${a}"/><stop offset=".5" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient></defs>`;
    if (k === 'star') return `<svg viewBox="0 0 100 100" width="${s}" height="${s}">${g('#FFF6D8', '#FFD27A', '#E39A2E')}<path d="M50 6L62.5 35.5 94 38.5 70 59.5 77.5 91 50 74.5 22.5 91 30 59.5 6 38.5 37.5 35.5Z" fill="url(#g${n})" stroke="#B9742A" stroke-width="3.5" stroke-linejoin="round"/><path d="M50 15l7 17-14 2z" fill="#fff" opacity=".6"/>${face(55)}</svg>`;
    if (k === 'heart') return `<svg viewBox="0 0 100 100" width="${s}" height="${s}">${g('#FFE0EA', '#FF7FA6', '#D23F6C')}<path d="M50 90C19 68 7 51 7 33 7 19 18 9 31 9c9 0 15 5 19 12 4-7 10-12 19-12 13 0 24 10 24 24 0 18-12 35-43 57z" fill="url(#g${n})" stroke="#A8305A" stroke-width="3.5"/><ellipse cx="30" cy="27" rx="11" ry="7" fill="#fff" opacity=".6" transform="rotate(-25 30 27)"/>${face(48, '#6B1230')}</svg>`;
    if (k === 'moon') return `<svg viewBox="0 0 100 100" width="${s}" height="${s}">${g('#FFFFFF', '#E8F0FF', '#9CA7D8')}<path d="M64 8A42 42 0 1 0 93 68 33 33 0 1 1 64 8z" fill="url(#g${n})" stroke="#7883B8" stroke-width="3.5"/><path d="M30 52q5 4 10 0M44 64q5 4 10 0" fill="none" stroke="#3B4170" stroke-width="3" stroke-linecap="round"/><ellipse cx="28" cy="62" rx="4.5" ry="2.6" fill="#FF8FB1" opacity=".6"/><circle cx="76" cy="22" r="4" fill="#FFD27A"/><circle cx="86" cy="36" r="2.5" fill="#FFD27A"/></svg>`;
    if (k === 'spark') { const st = (x, y, r, c) => `<path d="M${x} ${y - r}C${x + r * .18} ${y - r * .18} ${x + r * .18} ${y - r * .18} ${x + r} ${y}C${x + r * .18} ${y + r * .18} ${x + r * .18} ${y + r * .18} ${x} ${y + r}C${x - r * .18} ${y + r * .18} ${x - r * .18} ${y + r * .18} ${x - r} ${y}C${x - r * .18} ${y - r * .18} ${x - r * .18} ${y - r * .18} ${x} ${y - r}Z" fill="${c}" stroke="rgba(0,0,0,.18)" stroke-width="2"/>`; return `<svg viewBox="0 0 100 100" width="${s}" height="${s}">${st(40, 44, 32, '#FFD27A')}${st(74, 26, 17, '#E8F0FF')}${st(72, 74, 14, '#FF8FB1')}<circle cx="34" cy="36" r="5" fill="#fff" opacity=".8"/></svg>`; }
    if (k === 'miteru') return badge('見てるよ', '#FFEDC2', '#F4B44A', '#2B1A00', '#fff');
    if (k === 'otsukare') return badge('おつかれ', '#B4A8FF', '#6B57F0', '#fff', '#fff');
    if (k === 'oyasumi') return badge('おやすみ', '#5B6AD6', '#1C1660', '#FFE7AE', '#E8F0FF');
    return '';
  }
  function stampEl(k, s) { if (k === 'flame') return F(S.color, s * 0.8); const e = document.createElement('span'); e.style.display = 'inline-flex'; e.innerHTML = stampSvg(k, s); return e; }
  let stampCb = null;
  function pickStamp(sub, cb) {
    stampCb = cb; $('#stampSub').textContent = sub; const g = $('#stampGrid'); g.innerHTML = '';
    STAMPS.forEach(([k, n], i) => { const b = document.createElement('button'); b.className = 'stamp'; b.appendChild(stampEl(k, 54)); b.insertAdjacentHTML('beforeend', `<span>${n}</span>`); b.onclick = () => { V(15); closeSheet(); const f = stampCb; stampCb = null; f && f(k); }; g.appendChild(pop(b, i)); });
    openSheet('sStamp');
  }

  // ---------- state ----------
  const KEY = 'tomoshibi.v2';
  const genId = () => 'TMS-' + Array.from({ length: 2 }, () => String(Math.floor(1000 + Math.random() * 9000))).join('-');
  const defaults = () => ({ tv: 2, onboarded: false, name: '', id: genId(), color: 'tomoshibi', lang: 'ja', status: '', statusAt: 0, points: 0, streak: 0, lastDay: '', lit: 0, joined: ['yofukashi', 'world'], msgs: {}, theme: 'auto', sfx: true, notif: [], created: Date.now(), tr: true, seen: {}, stamps: [], odaiLog: [] });
  let S; try { S = Object.assign(defaults(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { S = defaults(); }
  if (S.tv !== 2) { if (S.theme === 'night') S.theme = 'auto'; S.tv = 2; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };

  // ---------- time (JST) ----------
  const jst = () => new Date(Date.now() + 9 * 3600e3); // use getUTC*
  const pad = n => String(n).padStart(2, '0');
  const jstStr = (sec = true) => { const d = jst(); return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}` + (sec ? ':' + pad(d.getUTCSeconds()) : ''); };
  const dayKey = d => `${d.getUTCFullYear()}-${d.getUTCMonth() + 1}-${d.getUTCDate()}`;
  // ---- 本物の太陽：場所と時刻から太陽の高さを計算し、時間帯（tone）を決める ----
  const RAD = Math.PI / 180;
  // 太陽の高さ el（度）と方位 az（北から時計回りの度、0〜360）
  function sunPos(ms, lat, lng) {
    const t = ms / 864e5 + 2440587.5 - 2451545.0;
    const L = (280.46 + 0.9856474 * t) % 360, g = ((357.528 + 0.9856003 * t) % 360) * RAD;
    const lam = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD, eps = (23.439 - 4e-7 * t) * RAD;
    const dec = Math.asin(Math.sin(eps) * Math.sin(lam)), ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam));
    const ha = ((280.46061837 + 360.98564736629 * t) % 360 + lng) * RAD - ra;
    const el = Math.asin(Math.sin(lat * RAD) * Math.sin(dec) + Math.cos(lat * RAD) * Math.cos(dec) * Math.cos(ha)) / RAD;
    const az = (Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(lat * RAD) - Math.sin(lat * RAD) * Math.cos(ha)) / RAD + 360) % 360;
    return { el, az };
  }
  const sunElev = (ms, lat, lng) => sunPos(ms, lat, lng).el;
  const here = () => S.loc || [139.7671, 35.6812];
  const elevNow = (ms = Date.now()) => { const [lng, lat] = here(); return sunElev(ms, lat, lng); };
  const sunAzNow = () => { const [lng, lat] = here(); return sunPos(Date.now(), lat, lng).az; };
  // 前後の日の出・日の入りを探す（10分刻み＋二分法、10分ごとにキャッシュ）
  let sunC = null;
  function sunTimes() {
    const now = Date.now(); if (sunC && now - sunC.at < 6e5) return sunC;
    const H0 = -0.833, f = ms => elevNow(ms) - H0;
    const cross = (a, b) => { for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if ((f(a) < 0) === (f(m) < 0)) a = m; else b = m; } return (a + b) / 2; };
    const out = { at: now };
    for (const dir of [1, -1]) {
      const pre = dir > 0 ? 'next' : 'last';
      let p = now, fp = f(p);
      for (let k = 1; k <= 216; k++) {
        const q = now + dir * k * 6e5, fq = f(q);
        if ((fp < 0) !== (fq < 0)) {
          const lo = Math.min(p, q), hi = Math.max(p, q), x = cross(lo, hi), up = f(hi) > f(lo);
          const key = pre + (up ? 'Rise' : 'Set'); if (!out[key]) out[key] = x;
          if (out[pre + 'Rise'] && out[pre + 'Set']) break;
        }
        p = q; fp = fq;
      }
    }
    return (sunC = out);
  }
  let toneX = null; // テスト用（__T.setTone）。本番では null のまま
  function tone() {
    if (toneX) return toneX;
    if (S.theme === 'night') return 'night'; if (S.theme === 'day') return 'day';
    const e = elevNow(), rising = elevNow(Date.now() + 12e5) > e;
    return e >= 8 ? 'day' : e >= 0 ? (rising ? 'dawn' : 'dusk') : e >= -8 ? 'blue' : 'night';
  }
  const phase = () => { const t = tone(); return t === 'day' ? 'day' : t === 'night' ? 'night' : 'dusk'; };
  // 地図の lightPreset：ブルーアワーは太陽が -4° 以上なら dawn/dusk、それより低ければもう暗いので night
  const preset = () => { const t = tone(); if (t !== 'blue') return t;
    const e = toneX === 'blue' ? -6 : elevNow(); if (e < -4) return 'night';
    return elevNow(Date.now() + 12e5) > elevNow() ? 'dawn' : 'dusk'; };
  let worldNature = false;
  function applyTheme() {
    const t = tone();
    $$('.scene').forEach(sc => { sc.dataset.tone = t; });
    $$('.sb').forEach(x => { x.dataset.tone = t; });
    document.documentElement.dataset.tone = t;
    if (window.World && World.ok && !worldNature) World.setTheme(phase(), true);
    if (map) styleMap();
    updOdaiPill();
  }

  // streak
  (function () { const today = dayKey(jst()), y = dayKey(new Date(jst().getTime() - 864e5)); if (S.lastDay !== today) { S.streak = S.lastDay === y ? S.streak + 1 : 1; S.lastDay = today; save(); } })();

  // ---------- ui helpers ----------
  function toast(text, color) { const t = $('#toast'); t.innerHTML = ''; if (color) { const a = document.createElement('i'); a.className = 'tav'; a.appendChild(F(color, 38, true, { bust: true })); t.appendChild(a); } const s = document.createElement('span'); s.textContent = text; t.appendChild(s); t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 3200); }
  function addPts(n, pop = true) { S.points += n; save(); if (pop) { const e = document.createElement('div'); e.className = 'pts-pop'; e.textContent = '+' + n; document.body.appendChild(e); setTimeout(() => e.remove(), 1400); } renderMeBits(); }
  const pages = []; // stack
  function openPage(id) { const p = $('#' + id); if (pages[pages.length - 1] === id) return; pages.push(id); p.classList.add('on'); p.style.zIndex = 40 + pages.length; V(8); }
  function closePage() { const id = pages.pop(); if (!id) return; $('#' + id).classList.remove('on'); V(6); if (id === 'room') leaveRoom(); if (id === 'watch') stopTheater(); }
  $$('[data-back]').forEach(b => b.onclick = closePage);
  let sheet = null;
  function openSheet(id) { closeSheet(); sheet = id; $('#' + id).classList.add('on'); $('#scrim').classList.add('on'); V(8); }
  function closeSheet() { if (!sheet) return; $('#' + sheet).classList.remove('on'); $('#scrim').classList.remove('on'); sheet = null; }
  $('#scrim').onclick = closeSheet; $$('[data-close]').forEach(b => b.onclick = closeSheet);
  function show(id) { $$('.screen').forEach(s => s.classList.toggle('on', s.id === id)); }

  // ---------- scene: 夕暮れの浮島・霧・ホタル（絵は一度描くだけ、動きは transform/opacity のみで軽い） ----------
  const SCENE_SVG = (() => {
    let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const island = (x, y, k, id) => {
      const t = (a, b) => `${(x + a * k).toFixed(1)} ${(y + b * k).toFixed(1)}`;
      const top = `M${t(-92, 6)} Q${t(-50, -10)} ${t(-6, -4)} Q${t(40, -12)} ${t(92, 4)}`;
      const under = ` L${t(86, 18)} L${t(74, 42)} L${t(58, 70)} L${t(40, 88)} L${t(24, 108)} L${t(12, 126)} L${t(2, 110)} L${t(-12, 92)} L${t(-28, 74)} L${t(-46, 56)} L${t(-66, 34)} L${t(-84, 20)} Z`;
      const ruins = `<path d="M${t(-40, -4)} V${t(-40, -56).split(' ')[1]} H${(x - 30 * k).toFixed(1)} V${(y - 4 * k).toFixed(1)} Z M${t(2, -6)} V${(y - 70 * k).toFixed(1)} H${(x + 12 * k).toFixed(1)} V${(y - 6 * k).toFixed(1)} Z M${t(24, -8)} V${(y - 52 * k).toFixed(1)} H${(x + 64 * k).toFixed(1)} V${(y - 6 * k).toFixed(1)} H${(x + 56 * k).toFixed(1)} V${(y - 38 * k).toFixed(1)} A${(12 * k).toFixed(1)} ${(12 * k).toFixed(1)} 0 0 0 ${(x + 32 * k).toFixed(1)} ${(y - 38 * k).toFixed(1)} V${(y - 7 * k).toFixed(1)} Z M${t(70, 0)} V${(y - 26 * k).toFixed(1)} H${(x + 78 * k).toFixed(1)} V${(y + 1 * k).toFixed(1)} Z"/>`;
      let bush = ''; for (let i = 0; i < 9; i++) { const bx = -84 + i * 21 + r() * 8, by = -4 - r() * 6; bush += `<circle cx="${(x + bx * k).toFixed(1)}" cy="${(y + by * k).toFixed(1)}" r="${((5 + r() * 7) * k).toFixed(1)}"/>`; }
      let roots = ''; for (let i = 0; i < 6; i++) { const rx = -60 + i * 22 + r() * 8, ry = 30 + i % 3 * 18; roots += `M${t(rx, ry)} q${(r() * 6 - 3) * k} ${18 * k} ${(r() * 4 - 2) * k} ${(26 + r() * 26) * k} `; }
      return `<g class="isl-${id}"><g fill="url(#rock)">${ruins}${bush}<path d="${top}${under}"/></g><path d="${roots}" fill="none" stroke="#1A1440" stroke-width="${(1.4 * k).toFixed(1)}" opacity=".8"/><path d="${top}" fill="none" class="rim" stroke-width="${(2.2 * k).toFixed(1)}" stroke-linecap="round"/></g>`;
    };
    let grass = '';
    for (let i = 0; i < 120; i++) { const x = r() * 400 - 5, h = 60 + r() * 170 * (0.4 + 0.6 * Math.abs(Math.sin(x / 60))), lean = (r() - 0.5) * 34; grass += `M${x.toFixed(1)} 850 Q${(x + lean * 0.3).toFixed(1)} ${(850 - h * 0.6).toFixed(1)} ${(x + lean).toFixed(1)} ${(850 - h).toFixed(1)} Q${(x + lean * 0.3 + 3).toFixed(1)} ${(850 - h * 0.55).toFixed(1)} ${(x + 6).toFixed(1)} 850 Z `; }
    // a few tall reeds in front, like the first frame of a film
    let reeds = ''; [[18, 520, 60], [34, 560, 40], [358, 600, -50]].forEach(([x, top, bend]) => { reeds += `M${x} 860 Q${x + bend * 0.2} ${(860 + top) / 2} ${x + bend} ${top} Q${x + bend * 0.25 + 4} ${(860 + top) / 2 + 20} ${x + 7} 860 Z `; });
    return `<svg viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs><linearGradient id="rock" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="rk1"/><stop offset=".45" class="rk2"/><stop offset="1" stop-color="#0C0A26"/></linearGradient>
      <linearGradient id="gr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="gr1"/><stop offset="1" stop-color="#07081C"/></linearGradient></defs>
      <g class="far">${island(62, 318, 0.38, 'b')}</g>
      <g class="near">${island(308, 168, 0.62, 'a')}</g>
      <path d="${grass}" fill="url(#gr)"/><path d="${reeds}" fill="#06071A"/>
    </svg>`;
  })();
  function scene(host, tone = 'dusk') {
    let sc = host.querySelector(':scope>.scene');
    if (!sc) {
      sc = document.createElement('div'); sc.className = 'scene'; sc.setAttribute('aria-hidden', 'true');
      let ff = ''; for (let i = 0; i < 12; i++) ff += `<i style="left:${(4 + Math.random() * 92).toFixed(1)}%;top:${(62 + Math.random() * 34).toFixed(1)}%;--t:${(5 + Math.random() * 6).toFixed(1)}s;--b:${(1.6 + Math.random() * 2.4).toFixed(1)}s;--d:${(-Math.random() * 8).toFixed(1)}s;--x:${(Math.random() * 60 - 30).toFixed(0)}px;--y:${(-20 - Math.random() * 50).toFixed(0)}px"></i>`;
      sc.innerHTML = `<i class="sky s-dusk"></i><i class="sky s-blue"></i><i class="sky s-night"></i><i class="sky s-dawn"></i><i class="sky s-day"></i><i class="stars"></i><i class="sun"></i><div class="art">${SCENE_SVG}</div><i class="mist m1"></i><i class="mist m2"></i><div class="ffs">${ff}</div><i class="veil"></i>`;
      host.classList.add('has-scene'); host.prepend(sc);
    }
    sc.dataset.tone = tone; return sc;
  }

  // ---------- splash ----------
  function splash() {
    liveAv($('#spF'), 'tomoshibi', 170, { expr: 'kirakira' });
    $('#spT').innerHTML = [...'ともしび'].map((c, i) => `<span style="animation-delay:${0.7 + i * 0.09}s">${c}</span>`).join('');
  }

  // ---------- onboarding ----------
  const SLIDES = [
    { h: 'ひとりじゃない夜に、<br>灯をひとつ。', p: '同じ時間を過ごしている誰かの灯が、<br>地図とワールドに灯ります。', hero: 'people' },
    { h: 'ことばの壁を、<br>こえていく。', p: '世界中の灯と、自動翻訳で話せます。<br>あなたは自分のことばのままで。', hero: 'lang' },
    { h: 'ひとつの灯で、<br>どこへでも。', p: '年齢も、性別も、住む場所も関係なく。<br>あなたの灯が、そのままIDになります。', hero: 'id' },
  ];
  let si = 0;
  function onbRender() {
    const s = SLIDES[si], hero = $('#onbHero'); $('#onbProg').style.width = ((si + 1) / 3 * 66) + '%';
    scene($('#onb'), tone());
    const sb = $('#onbStory');
    if (!sb.children.length) SLIDES.forEach((x, i) => { const b = document.createElement('button'); b.className = 'sb'; b.dataset.tone = tone(); b.setAttribute('aria-label', (i + 1) + '枚目'); b.innerHTML = `<i class="sky"></i><svg viewBox="0 0 96 54"><path d="M50 22q10-4 22-1t18 3l-3 4-6 8-7 9-3 6-3-6-6-8-7-6-6-5z" fill="#140F34"/><path d="M58 21v-9h3v9zm9 0v-13h3v13zm6 1v-7h3v7z" fill="#140F34"/><path d="M0 54V44q20-4 48-3t48 3v10z" fill="#0A0A22"/></svg><b>${i + 1}</b>`; b.onclick = () => { if (si === i) return; V(8); si = i; onbRender(); }; sb.appendChild(b); });
    [...sb.children].forEach((b, i) => b.classList.toggle('on', i === si));
    const txt = $('#onbTxt'); txt.classList.add('swap');
    setTimeout(() => { txt.querySelector('h2').innerHTML = s.h; txt.querySelector('p').innerHTML = s.p; txt.classList.remove('swap'); }, 180);
    hero.innerHTML = '<i class="pedestal"></i>';
    const main = document.createElement('div'); hero.appendChild(main); liveAv(main, S.color || 'tomoshibi', 160, { expr: ['nikkori', 'kirakira', 'wink'][si] });
    const orb = (x, y, html, d) => { const o = document.createElement('div'); o.className = 'orbit'; o.style.cssText = `left:calc(50% + ${x}px);top:calc(50% + ${y}px);animation-delay:${d}s`; const w = document.createElement('div'); w.style.cssText = 'transform:translate(-50%,-50%);animation:mkIn .7s var(--sp) backwards;animation-delay:' + (0.1 + d * 0.3) + 's'; if (typeof html === 'string') w.innerHTML = html; else w.appendChild(html); o.appendChild(w); hero.appendChild(o); return w; };
    if (s.hero === 'people') {
      [[-120, -110, 'aobi', '看病の夜'], [110, -130, 'sakura', 'テスト勉強'], [-130, 70, 'wakaba', '帰り道'], [120, 60, 'tsuki', '眠れない']].forEach(([x, y, c, t], i) => {
        const w = document.createElement('div'); w.style.cssText = 'display:flex;flex-direction:column;align-items:center'; w.innerHTML = `<span class="obub" style="font-size:12px;padding:6px 11px">${t}</span>`; w.appendChild(F(c, 46)); orb(x, y, w, i * 0.4);
      });
    } else if (s.hero === 'lang') {
      [[-96, -124, 'Hello', '英語'], [84, -96, '안녕하세요', '韓国語'], [-100, 44, 'Hola', 'スペイン語'], [96, 70, '你好', '中国語']].forEach(([w, l], i, a) => orb(a[i][0], a[i][1], `<span class="obub">${a[i][2]}<small>→ こんにちは</small></span>`, i * 0.5));
    } else {
      orb(0, 118, `<span class="obub" style="padding:10px 16px;background:linear-gradient(135deg,#2A1E86,#5B4CFF 55%,#FF7AA8);color:#fff;font-size:12px;letter-spacing:.2em">TOMOSHIBI ID</span>`, 0.2);
      [[-120, -90, 'device', 'スマホ'], [118, -96, 'globe', 'PC'], [-118, 40, 'tv', 'テレビ'], [118, 34, 'users', '広場']].forEach(([x, y, n, t], i) => orb(x, y, `<span class="obub">${ic(n)}${t}</span>`, i * 0.4));
    }
    $('#onbGo').textContent = si < 2 ? 'つぎへ' : 'はじめる';
  }
  $('#onbGo').onclick = () => { V(12); if (si < 2) { si++; onbRender(); } else goCreate(); };
  $('#onbSkip').onclick = goCreate;

  // ---------- create avatar ----------
  let crColor = S.color || 'tomoshibi', crLang = S.lang || 'ja', crLive = null;
  function goCreate() {
    show('create'); scene($('#create'), tone());
    const sw = $('#crSw'); sw.innerHTML = '';
    Object.entries(PAL).forEach(([k, p]) => { const b = document.createElement('button'); b.className = 'sw' + (k === crColor ? ' on' : ''); b.style.setProperty('--c', `radial-gradient(circle at 35% 30%, rgb(${p.core.map(x => x * 255 | 0)}), rgb(${p.mid.map(x => x * 255 | 0)}) 55%, rgb(${p.edge.map(x => x * 255 | 0)}))`); b.innerHTML = `<i></i>${p.name}`; b.onclick = () => { crColor = k; V(10); goCreateUpd(); }; sw.appendChild(b); });
    const lg = $('#crLang'); lg.innerHTML = ''; D.LANGS.forEach(l => { const c = document.createElement('button'); c.className = 'chip' + (l.id === crLang ? ' on' : ''); c.textContent = l.name; c.onclick = () => { crLang = l.id; V(8); [...lg.children].forEach(x => x.classList.toggle('on', x === c)); }; lg.appendChild(c); });
    $('#crName').value = S.name || ''; $('#crName').oninput = () => $('#crGo').disabled = !$('#crName').value.trim(); $('#crName').oninput();
    goCreateUpd();
  }
  function goCreateUpd() {
    const f = $('#crFlame'); if (crLive && f.contains(crLive.el)) { crLive.setColor(crColor); crLive.react('kirakira'); } else { f.innerHTML = ''; crLive = liveAv(f, crColor, 168, { rotate: true }); }
    const p = PAL[crColor]; $('#crGlow').style.setProperty('--gc', `rgba(${p.mid.map(x => x * 255 | 0)},.4)`);
    [...$('#crSw').children].forEach((b, i) => b.classList.toggle('on', Object.keys(PAL)[i] === crColor));
  }
  $('#crBack').onclick = () => { show('onb'); };
  $('#crGo').onclick = () => { S.name = $('#crName').value.trim().slice(0, 12); S.color = crColor; S.lang = crLang; S.onboarded = true; save(); V(20); openStatus(true); };

  // ---------- status (required) ----------
  let stRequired = false, stHero = null;
  // 今夜のお題：12時に切り替わる「夜の番号」と、48個を17ずつ進めて決める（2夜続けて同じにならない）
  const nightNum = (ms = Date.now()) => { const d = new Date(ms - 12 * 3600e3); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
  const odaiAt = (ms = Date.now()) => { const n = nightNum(ms), N = D.ODAI.length, i = ((n * 17) % N + N) % N, o = D.ODAI[i]; return { n, i, q: o[0], eg: o.slice(1) }; };
  let odaiOn = false, odaiFix;
  const odaiNow = () => { if (odaiFix === undefined) return odaiAt(); const o = D.ODAI[odaiFix]; return { n: nightNum(), i: odaiFix, q: o[0], eg: o.slice(1) }; };
  function renderOdai(i) {
    if (i !== undefined) odaiFix = i;
    const o = odaiNow(), done = !!(S.odai && S.odai.n === o.n), b = $('#stOdai');
    b.innerHTML = `<i class="od-ic">${ic(done ? 'check' : 'moon')}</i><span class="od-t"><small>${done ? '今夜のお題 ・ こたえた夜' : '今夜のお題'}</small><b>${esc(o.q)}</b></span><span class="od-go">${odaiOn ? 'えらび中' : 'こたえる'}</span>`;
    b.classList.toggle('on', odaiOn);
  }
  // 入力欄の下のチップ：お題モードでは答えの例を先に
  function fillChips() {
    const o = odaiNow(), ch = $('#stChips'), inp = $('#stIn'); ch.innerHTML = '';
    (odaiOn ? [...o.eg, ...D.SUGGEST.slice(0, 4)] : D.SUGGEST).forEach(s => { const c = document.createElement('button'); c.className = 'chip'; c.textContent = s; c.onclick = () => { inp.value = s; stUpd(); V(8); }; ch.appendChild(c); });
    inp.placeholder = odaiOn ? `例：${o.eg[0]}` : '例：夜勤明けのコーヒー';
    stUpd();
  }
  function stUpd() { const inp = $('#stIn'), v = inp.value.trim(); $('#stCt').textContent = inp.value.length + '/20'; $('#stGo').disabled = !v; $('#stBub').textContent = v; $('#stBub').classList.toggle('on', !!v); [...$('#stChips').children].forEach(c => c.classList.toggle('on', c.textContent === v)); }
  function openStatus(required, opt = {}) {
    stRequired = !!required; $('#statusScr').classList.add('on'); scene($('#statusScr'), tone());
    $('#stClose').style.visibility = stRequired ? 'hidden' : 'visible';
    const f = $('#stFlame'); f.innerHTML = ''; stHero = liveAv(f, S.color, 136, { expr: 'hatena', floor: 0 });
    odaiOn = !!opt.odai; odaiFix = undefined; renderOdai();
    const inp = $('#stIn'); inp.value = stRequired || odaiOn ? '' : (S.status || '');
    inp.oninput = stUpd; fillChips();
  }
  $('#stOdai').onclick = () => { odaiOn = !odaiOn; V(8); renderOdai(); fillChips(); if (odaiOn) $('#stIn').focus(); };
  $('#stClose').onclick = () => { if (!stRequired) $('#statusScr').classList.remove('on'); };
  $('#stGo').onclick = async () => {
    const v = $('#stIn').value.trim(); if (!v || $('#stGo').disabled) return;
    $('#stGo').disabled = true; // 2回押し防止（次に開いたときに stUpd() で戻る）
    S.status = v; S.statusAt = Date.now(); S.lit++; save(); V([12, 70, 24]); // やさしい「とくん」
    try { stHero && stHero.setExpr && stHero.setExpr('kirakira'); } catch (e) {}
    const r = $('#stFlame').getBoundingClientRect(); kindle(r.left + r.width / 2, r.top + r.height * 0.55); chime();
    await sleep(420); // 輪が広がるのを見せてから閉じる
    const wasReq = stRequired, wasOdai = odaiOn;
    if (wasOdai) { const o = odaiAt(); S.odai = { n: o.n, a: v }; S.odaiLog = [{ n: o.n, q: o.q, a: v }, ...(S.odaiLog || []).filter(x => x.n !== o.n)].slice(0, 30); S.odaiSeen = o.n; save(); }
    $('#statusScr').classList.remove('on');
    if (wasReq) { await enterHome(); }
    updateMe(); glowMe(); addPts(10);
    toast(wasOdai ? '今夜のことばで、灯がともりました' : 'あなたの灯がともりました', S.color);
    if (wasOdai) { odaiOn = false; updOdaiPill(); }
  };

  // ---------- home / map ----------
  let map = null, me = S.loc ? S.loc.slice() : [139.7671, 35.6812], meMarker = null, nearMarkers = [], homeReady = false;
  // 位置のぼかし：本当の位置を中心とした直径約400mの円の中のランダムな点に置く（端末の中だけで計算、日ごとに変わる）
  function blur(lng, lat) {
    const today = dayKey(jst());
    if (!S.fuzz || S.fuzz.d !== today) { const a = Math.random() * Math.PI * 2, r = 200 * Math.sqrt(Math.random()); S.fuzz = { d: today, x: Math.cos(a) * r, y: Math.sin(a) * r }; save(); }
    return [lng + S.fuzz.x / (111320 * Math.cos(lat * Math.PI / 180)), lat + S.fuzz.y / 110540];
  }
  async function locate() {
    if (!navigator.geolocation) return;
    await new Promise(r => navigator.geolocation.getCurrentPosition(p => { me = blur(p.coords.longitude, p.coords.latitude); S.loc = me.map(v => +v.toFixed(3)); sunC = null; save(); placeName(); r(); }, () => r(), { timeout: 6000, maximumAge: 300000 }));
  }
  async function enterHome() {
    show('home'); applyTheme();
    if (homeReady) return; homeReady = true;
    renderMeBits();
    await Promise.race([locate(), sleep(2500)]); tickClock(true); applyTheme();
    initMap(); startWatchers(); setTimeout(updOdaiPill, 1200);
  }
  // 町の名前（ぼかした位置で一度だけ調べる。失敗したら出さない）
  async function placeName() {
    if (S.place && S.place.k === S.loc.join()) return;
    try {
      const r = await fetch(`https://api.mapbox.com/search/geocode/v6/reverse?longitude=${S.loc[0]}&latitude=${S.loc[1]}&types=place,locality&language=ja&access_token=${MAPBOX_TOKEN}`);
      const j = await r.json(); const f = j.features && j.features[0];
      if (f) { S.place = { k: S.loc.join(), n: f.properties.name }; save(); tickClock(true); }
    } catch (e) {}
  }
  const is3d = () => S.map3d !== false;
  // 3D：夕方・夜明け・ブルーアワーは太陽の方角（10°単位）を向く。毎分は動かさない（VIEW を使うときだけ決まる）
  const VIEW = () => { if (!is3d()) return { center: me, zoom: 15.1, pitch: 0, bearing: 0 };
    const t = tone(), b = ['dawn', 'dusk', 'blue'].includes(t) ? Math.round(sunAzNow() / 10) * 10 : -18;
    return { center: me, zoom: 15.2, pitch: 62, bearing: ((b + 540) % 360) - 180 }; };
  function initMap() {
    const el = $('#map');
    if (!window.mapboxgl) { el.classList.add('nomap'); el.dataset.msg = '地図を読み込めませんでした。通信を確認して開き直してください。'; return; }
    try {
      mapboxgl.accessToken = MAPBOX_TOKEN;
      // 最初の1回だけ、真上から地図に降りてくる（3Dのとき。動きを減らす設定の人にはしない）
      const descend = is3d() && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
      lastPreset = preset(); lastMapKey = '';
      map = new mapboxgl.Map(Object.assign({ container: 'map', style: 'mapbox://styles/mapbox/standard', language: 'ja', projection: 'globe', antialias: true,
        config: { basemap: Object.assign({ lightPreset: lastPreset, showPointOfInterestLabels: false, showTransitLabels: false, showPedestrianRoads: false, show3dObjects: false }, mapColors()) }, attributionControl: false, logoPosition: 'top-left' }, descend ? Object.assign({}, VIEW(), { pitch: 0, zoom: 13.8 }) : VIEW()));
      map.addControl(new mapboxgl.AttributionControl({ compact: true }), 'top-left');
      map.on('style.load', () => { lastPreset = ''; lastMapKey = ''; addMapLayers(); styleMap(); });
      map.on('load', () => { placeMarkers(); if (descend) map.easeTo(Object.assign(VIEW(), { duration: 2200 })); });
      map.on('error', e => { if (e && e.error && /401|403|token/i.test(String(e.error.message || e.error.status))) showErr('地図のトークンを確認してください'); });
    } catch (e) { el.classList.add('nomap'); el.dataset.msg = 'この端末では地図を表示できませんでした。'; }
  }
  // 夜は紺の大地に金の道・青い川。昼は淡い色。地形（山・谷）は本物のデータに従う
  function mapColors() {
    return tone() === 'day'
      ? { colorLand: '#EEF0F7', colorWater: '#A9D0F2', colorGreenspace: '#D9EDD9', colorRoads: '#FFFFFF', colorTrunks: '#FFF0D2', colorMotorways: '#FFE2B0' }
      : { colorLand: '#1A2148', colorWater: '#163A78', colorGreenspace: '#1B2A50', colorRoads: '#3B3766', colorTrunks: '#5C4C72', colorMotorways: '#6E5670' };
  }
  const ROAD = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'street', 'street_limited'];
  const Z = (a, b, c) => ['interpolate', ['exponential', 1.5], ['zoom'], 10, a, 14, b, 18, c];
  // 時間帯ごとの地図の色（表は1つ）。k＝光（道・岸・台地の灯の強さ）。hill＝[影, 明かり, アクセント, 強さ]
  // （v3.9.0 では colorWater などの config が効かない可能性が高いので、水・緑・地面の色合いは自前のレイヤーで塗る）
  const MAPT = {
    day: { k: 0, tint: ['#FFFFFF', 0], water: '#9CC6EC', green: ['#CFE6CF', 0.5], hill: ['#7D8AA8', '#FFFFFF', '#B9C2DA', 0.5], shore: '#CFE7FA',
      fog: { color: '#D6E6F8', 'high-color': '#4F8FE6', 'space-color': '#9EC4F2', 'horizon-blend': 0.08, 'star-intensity': 0, range: [1, 12] } },
    dawn: { k: 0.25, tint: ['#2A2E6A', 0.12], water: '#7FA6D6', green: ['#9DB596', 0.35], hill: ['#4A3A6A', '#FFD9B8', '#7A6A9A', 0.7], shore: '#CFE7FA',
      fog: { color: '#F2D3C8', 'high-color': '#8A9BE0', 'space-color': '#3B4A9A', 'horizon-blend': 0.18, 'star-intensity': 0.1, range: [0.8, 10] } },
    dusk: { k: 0.4, tint: ['#2A2E6A', 0.18], water: '#6E88C8', green: ['#8FA38A', 0.3], hill: ['#3A2A5A', '#FFC9A0', '#6A5A8A', 0.7], shore: '#CFE7FA',
      fog: { color: '#F0B8A0', 'high-color': '#6A5BC0', 'space-color': '#1E1E5C', 'horizon-blend': 0.2, 'star-intensity': 0.2, range: [0.8, 9] } },
    blue: { k: 0.75, tint: ['#141A44', 0.3], water: '#1B3A78', green: ['#1E2E52', 0.45], hill: ['#060A24', '#4A54A0', '#18204E', 0.55], shore: '#2E5FA8',
      fog: { color: '#4A5A9E', 'high-color': '#22307A', 'space-color': '#0C1236', 'horizon-blend': 0.18, 'star-intensity': 0.45, range: [0.8, 9] } },
    night: { k: 1, tint: ['#0E1438', 0.4], water: '#0E2E6A', green: ['#1A2A4A', 0.5], hill: ['#04061A', '#3E4686', '#141A44', 0.45], shore: '#2E5FA8',
      fog: { color: '#1A1E4A', 'high-color': '#0E1438', 'space-color': '#050818', 'horizon-blend': 0.12, 'star-intensity': 0.75, range: [0.8, 9] } },
  };
  // 道は3段階（大：高速・幹線、中：主要道、小：生活道）。match を zoom の interpolate の出力に入れる
  const RM = (a, b, c) => ['match', ['get', 'class'], ['motorway', 'trunk'], a, ['primary', 'secondary'], b, c];
  const RZ = (a, b, c) => ['interpolate', ['exponential', 1.5], ['zoom'], 10, RM(a[0], b[0], c[0]), 14, RM(a[1], b[1], c[1]), 18, RM(a[2], b[2], c[2])];
  const SHORE = 1; // 岸の浅瀬の帯の向き（帯が陸の側に出ていたら -1 にする）
  // 山の陰の光の向き：夜は 315（月の代わりに、起伏がいちばん読みやすい向き）、ほかは本物の太陽の方位（5°単位）
  const hillDir = t => t === 'night' ? 315 : (Math.round(sunAzNow() / 5) * 5) % 360;
  function addMapLayers() {
    if (!map || map.getSource('tm-streets')) return;
    try {
      map.addSource('tm-dem', { type: 'raster-dem', url: 'mapbox://mapbox.mapbox-terrain-dem-v1', tileSize: 512, maxzoom: 14 });
      map.addSource('tm-streets', { type: 'vector', url: 'mapbox://mapbox.mapbox-streets-v8' });
      const M0 = MAPT[tone()] || MAPT.night;
      // 地面の色合い（夜は紺に寄せる）→ 水 → 緑 → 山の陰。足した順に重なる（すべて slot bottom）
      map.addLayer({ id: 'tm-tint', type: 'background', slot: 'bottom', paint: { 'background-color': M0.tint[0], 'background-opacity': M0.tint[1] } });
      map.addLayer({ id: 'tm-water', type: 'fill', source: 'tm-streets', 'source-layer': 'water', slot: 'bottom', paint: { 'fill-color': M0.water, 'fill-emissive-strength': 0.6 * M0.k } });
      map.addLayer({ id: 'tm-green', type: 'fill', source: 'tm-streets', 'source-layer': 'landuse', slot: 'bottom', filter: ['match', ['get', 'class'], ['park', 'grass', 'wood', 'pitch', 'cemetery', 'scrub'], true, false], paint: { 'fill-color': M0.green[0], 'fill-opacity': M0.green[1] } });
      map.addLayer({ id: 'tm-hill', type: 'hillshade', source: 'tm-dem', slot: 'bottom', paint: { 'hillshade-exaggeration': M0.hill[3], 'hillshade-shadow-color': M0.hill[0], 'hillshade-highlight-color': M0.hill[1], 'hillshade-accent-color': M0.hill[2], 'hillshade-illumination-direction': hillDir(tone()), 'hillshade-illumination-anchor': 'map' } });
      const road = ['match', ['get', 'class'], ROAD, true, false];
      const L = (id, layer, filter, paint, layout) => map.addLayer({ id, type: 'line', source: 'tm-streets', 'source-layer': layer, slot: 'middle', filter, layout: Object.assign({ 'line-cap': 'round', 'line-join': 'round' }, layout || {}), paint: Object.assign({ 'line-emissive-strength': 1 }, paint) });
      // 立体感：建物を一軒ずつではなく、低く丸めた「もっこりした台地」として盛り上げる（3Dのときだけ）
      const MH = ['min', ['*', ['coalesce', ['get', 'height'], 8], 0.45], 26];
      map.addLayer({ id: 'tm-mass', type: 'fill-extrusion', source: 'tm-streets', 'source-layer': 'building', slot: 'middle', minzoom: 13, filter: ['!=', ['get', 'underground'], 'true'],
        layout: { 'fill-extrusion-edge-radius': 0.6, visibility: is3d() ? 'visible' : 'none' },
        paint: { 'fill-extrusion-color': massColor(), 'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 13, 0, 14.5, MH], 'fill-extrusion-base': 0, 'fill-extrusion-opacity': 0.96, 'fill-extrusion-vertical-gradient': true,
          'fill-extrusion-ambient-occlusion-intensity': 0.45, 'fill-extrusion-ambient-occlusion-radius': 6, 'fill-extrusion-flood-light-color': '#FFB86A', 'fill-extrusion-flood-light-intensity': 0.35, 'fill-extrusion-flood-light-ground-radius': 14, 'fill-extrusion-flood-light-wall-radius': 6, 'fill-extrusion-emissive-strength': 0.25, 'fill-extrusion-rounded-roof': true } });
      // 岸の内側の浅瀬の明るい帯 → 岸の細い光
      L('tm-water-shore', 'water', ['all'], { 'line-color': M0.shore, 'line-width': Z(1, 4, 10), 'line-blur': Z(1, 3, 8), 'line-opacity': 0.5, 'line-offset': ['interpolate', ['linear'], ['zoom'], 12, 0.5 * SHORE, 15, 2 * SHORE, 18, 5 * SHORE] });
      L('tm-water-glow', 'water', ['all'], { 'line-color': '#4FA8FF', 'line-width': Z(0.8, 2, 5), 'line-blur': Z(0.8, 2, 4), 'line-opacity': 0.55 * M0.k });
      L('tm-river-glow', 'waterway', ['match', ['get', 'class'], ['river', 'canal', 'stream'], true, false], { 'line-color': '#5AB4FF', 'line-width': Z(2, 6, 16), 'line-blur': Z(2, 5, 12), 'line-opacity': 0.75 });
      // 道の光は3段階：大きな道ほど太く明るい金、生活道は控えめ
      L('tm-road-glow', 'road', road, { 'line-color': RM('#FFB65A', '#FFAE4A', '#E59A50'), 'line-width': RZ([3, 10, 28], [2, 7, 20], [0, 3, 10]), 'line-blur': Z(2, 6, 18), 'line-opacity': ['*', M0.k, RM(0.55, 0.42, 0.18)] });
      L('tm-road-core', 'road', road, { 'line-color': RM('#FFE3A8', '#FFD58A', '#D9B47A'), 'line-width': RZ([0.8, 2, 4.5], [0.5, 1.4, 3.2], [0.2, 0.6, 1.6]), 'line-opacity': ['*', M0.k, RM(0.95, 0.85, 0.45)] });
      L('tm-road-dots', 'road', ['match', ['get', 'class'], ['motorway', 'trunk'], true, false], { 'line-color': '#FFF4D8', 'line-width': Z(0.8, 2.2, 4.5), 'line-dasharray': [0.05, 3.2], 'line-opacity': 0.95 * M0.k });
      // 自分のまわり約400m（直径）の光の円
      map.addSource('tm-me', { type: 'geojson', data: meDisk() });
      map.addLayer({ id: 'tm-me-fill', type: 'fill', source: 'tm-me', slot: 'middle', paint: { 'fill-color': '#FFD27A', 'fill-opacity': 0.13, 'fill-emissive-strength': 1 } });
      map.addLayer({ id: 'tm-me-glow', type: 'line', source: 'tm-me', slot: 'middle', paint: { 'line-color': '#FFD27A', 'line-width': 7, 'line-blur': 7, 'line-opacity': 0.55, 'line-emissive-strength': 1 } });
      map.addLayer({ id: 'tm-me-line', type: 'line', source: 'tm-me', slot: 'middle', paint: { 'line-color': '#FFE7AE', 'line-width': 1.4, 'line-opacity': 0.9, 'line-emissive-strength': 1 } });
      setTerrain();
    } catch (e) { console.warn(e); }
  }
  function massColor() {
    const H = ['min', ['*', ['coalesce', ['get', 'height'], 8], 0.45], 26];
    const t = tone();
    return t === 'day' ? ['interpolate', ['linear'], H, 0, '#E9EAF4', 26, '#FFFFFF'] : t === 'dawn' || t === 'dusk' ? ['interpolate', ['linear'], H, 0, '#5A4E7E', 26, '#8E7EA8'] : ['interpolate', ['linear'], H, 0, '#1E2557', 26, '#3A4288'];
  }
  function meDisk() {
    const R = 200, ring = []; for (let i = 0; i <= 72; i++) { const a = i / 72 * Math.PI * 2; ring.push([me[0] + Math.cos(a) * R / (111320 * Math.cos(me[1] * RAD)), me[1] + Math.sin(a) * R / 110540]); }
    return { type: 'Feature', geometry: { type: 'Polygon', coordinates: [ring] } };
  }
  function setTerrain() { if (!map || !map.setTerrain) return; try { map.setTerrain(is3d() ? { source: 'tm-dem', exaggeration: 1.6 } : null); if (map.getLayer('tm-mass')) map.setLayoutProperty('tm-mass', 'visibility', is3d() ? 'visible' : 'none'); } catch (e) {} }
  // lightPreset は値が変わったときだけ設定する
  let lastPreset = '', lastMapKey = '';
  function setPreset() { const p = preset(); if (p === lastPreset || !map.setConfigProperty) return; lastPreset = p; try { map.setConfigProperty('basemap', 'lightPreset', p); } catch (e) {} }
  // MAPT の表から地図の色を作る。applyTheme() は毎分呼ばれるので、時間帯・山の陰の向き・2D/3D が同じなら何もしない
  function styleMap() {
    if (!map || !map.getLayer || !map.getLayer('tm-road-glow')) return;
    setPreset();
    const t = tone(), M = MAPT[t] || MAPT.night, k = M.k, hd = hillDir(t), key = t + '|' + hd + '|' + is3d();
    if (key === lastMapKey) return; lastMapKey = key;
    const P = (id, p, v) => { if (map.getLayer(id)) map.setPaintProperty(id, p, v); };
    try {
      Object.entries(mapColors()).forEach(([a, v]) => map.setConfigProperty('basemap', a, v));
      P('tm-tint', 'background-color', M.tint[0]); P('tm-tint', 'background-opacity', M.tint[1]);
      P('tm-water', 'fill-color', M.water); P('tm-water', 'fill-emissive-strength', 0.6 * k);
      P('tm-green', 'fill-color', M.green[0]); P('tm-green', 'fill-opacity', M.green[1]);
      P('tm-hill', 'hillshade-shadow-color', M.hill[0]); P('tm-hill', 'hillshade-highlight-color', M.hill[1]); P('tm-hill', 'hillshade-accent-color', M.hill[2]); P('tm-hill', 'hillshade-exaggeration', M.hill[3]);
      P('tm-hill', 'hillshade-illumination-direction', hd);
      P('tm-water-shore', 'line-color', M.shore);
      P('tm-water-glow', 'line-opacity', 0.55 * k); P('tm-river-glow', 'line-opacity', 0.75 * k);
      P('tm-road-glow', 'line-opacity', ['*', k, RM(0.55, 0.42, 0.18)]); P('tm-road-core', 'line-opacity', ['*', k, RM(0.95, 0.85, 0.45)]); P('tm-road-dots', 'line-opacity', 0.95 * k);
      if (map.getLayer('tm-mass')) { P('tm-mass', 'fill-extrusion-color', massColor()); P('tm-mass', 'fill-extrusion-flood-light-intensity', 0.35 * k); P('tm-mass', 'fill-extrusion-emissive-strength', 0.25 * k); }
      map.setFog(Object.assign({}, M.fog));
    } catch (e) {}
  }
  $('#dimBtn').onclick = () => { S.map3d = !is3d(); save(); V(10); $('#dimBtn').textContent = is3d() ? '2D' : '3D'; setTerrain(); styleMap(); map && map.easeTo(Object.assign(VIEW(), { duration: 900 })); };
  $('#dimBtn').textContent = is3d() ? '2D' : '3D';
  function marker(status, color, mine) {
    const e = document.createElement('div'); e.className = 'mk' + (mine ? ' me' : '');
    e.innerHTML = `<div class="mk-b"><span class="mk-t">${esc(status)}</span></div>`;
    const f = F(color, mine ? 50 : 31); e.appendChild(f);
    const s = document.createElement('i'); s.className = 'mk-s'; e.appendChild(s);
    if (mine) e.insertAdjacentHTML('beforeend', '<i class="ring"></i><i class="ring r2"></i><i class="disk-l">約400m</i>');
    return e;
  }
  function placeMarkers() {
    if (!map) return;
    nearMarkers.forEach(m => m.remove()); nearMarkers = [];
    D.NEARBY.forEach((n, i) => {
      const el = marker(n.s, n.c); el.style.animationDelay = (0.6 + i * 0.12) + 's';
      el.onclick = ev => { ev.stopPropagation(); V([15, 30, 15]); el.classList.remove('ping'); void el.offsetWidth; el.classList.add('ping'); const t = document.createElement('span'); t.className = 'fxt'; t.textContent = '見てるよ'; el.appendChild(t); setTimeout(() => t.remove(), 1500); if (!S.seen[n.s]) { S.seen[n.s] = 1; addPts(5); } else save(); };
      nearMarkers.push(new mapboxgl.Marker({ element: el, anchor: 'bottom' }).setLngLat([me[0] + n.d[0], me[1] + n.d[1]]).addTo(map));
    });
    if (meMarker) meMarker.remove();
    const el = marker(S.status, S.color, true); let taps = [];
    el.onclick = ev => { ev.stopPropagation(); const now = Date.now(); taps = taps.filter(t => now - t < 900); taps.push(now); if (taps.length >= 3) { taps = []; V([60, 80, 60]); openSheet('sSos'); } else { V(10); el.classList.remove('ping'); void el.offsetWidth; el.classList.add('ping'); } };
    if (Date.now() - litAt < 4000) el.classList.add('lit', 'ping'); // 灯した直後に地図ができた（初回）
    meMarker = new mapboxgl.Marker({ element: el, anchor: 'bottom' }).setLngLat(me).addTo(map);
    if (map.getSource && map.getSource('tm-me')) map.getSource('tm-me').setData(meDisk());
    $('#nearTxt').textContent = `近くに ${D.NEARBY.length} の灯`;
    renderStamps();
  }
  let stampMarkers = [];
  function renderStamp(s) {
    if (!map) return; const el = document.createElement('div'); el.className = 'smk'; el.appendChild(stampEl(s.k, 58));
    const h = Math.min(24, Math.max(1, Math.ceil((s.at + 864e5 - Date.now()) / 3600e3))); el.insertAdjacentHTML('beforeend', `<small>あと${h}時間</small>`);
    el.onclick = ev => { ev.stopPropagation(); V(10); el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; };
    stampMarkers.push(new mapboxgl.Marker({ element: el, anchor: 'bottom' }).setLngLat(s.ll).addTo(map));
  }
  function renderStamps() { stampMarkers.forEach(m => m.remove()); stampMarkers = []; S.stamps = (S.stamps || []).filter(s => Date.now() - s.at < 864e5); save(); S.stamps.forEach(renderStamp); }
  function dropStamp(k) { const s = { k, ll: [me[0] + (Math.random() - 0.5) * 0.004, me[1] + (Math.random() - 0.3) * 0.003], at: Date.now() }; S.stamps.push(s); save(); renderStamp(s); addPts(3); toast('スタンプを置きました。24時間で消えます', S.color); }
  $('#stampBtn').onclick = () => pickStamp('地図に置くと、24時間で消えます', dropStamp);
  function updateMe() {
    if (meMarker) { const b = meMarker.getElement().querySelector('.mk-t') || meMarker.getElement().querySelector('.mk-b'); b.textContent = S.status; }
    if (window.World && World.ok) World.setMe({ status: S.status, color: S.color });
    renderMeBits();
  }
  function renderMeBits() {
    const lo = $('#lightOrb'); if (lo && lo.dataset.c !== S.color && homeReady) { lo.innerHTML = ''; lo.appendChild(F(S.color, 60)); lo.dataset.c = S.color; }
    if ($('#me').classList.contains('on')) renderMe();
  }
  $('#goMe').onclick = () => { renderMe(); openPage('me'); };
  $('#goLetter').onclick = () => openSheet('sLetter');
  $('#bellBtn').onclick = () => { renderNotif(); $('#bellBadge').classList.remove('on'); openSheet('sNotif'); };
  $('#watchBtn').onclick = () => { openWatch('sports'); };
  $('#locBtn').onclick = () => { V(10); map && map.flyTo(Object.assign(VIEW(), { duration: 1400 })); };
  $('#goLight').onclick = () => openStatus(false);
  // ホームの「今夜のお題」ピル：夜だけ・1晩に1回（開いたら、答えなくてもその夜はもう出さない）
  function updOdaiPill() {
    const p = $('#odaiPill'); if (!p) return; const o = odaiAt();
    const on = homeReady && tone() !== 'day' && S.odaiSeen !== o.n && !(S.odai && S.odai.n === o.n);
    if (on && p.dataset.n !== String(o.n)) { $('#odaiQ').textContent = o.q; p.dataset.n = o.n; }
    p.classList.toggle('on', on);
  }
  $('#odaiPill').onclick = () => { const o = odaiAt(); S.odaiSeen = o.n; save(); updOdaiPill(); V(8); openStatus(false, { odai: true }); };
  $('#goRooms').onclick = () => { renderRooms(); openPage('rooms'); };
  $('#goWorld').onclick = () => enterWorld();
  $('#worldFromRooms').onclick = () => { closePage(); enterWorld(); };

  // clock
  // 丸い時計：まんなかに時刻、まわりの輪は「日の入り→日の出」（昼は「日の出→日の入り」）の進み具合
  const hm = ms => { const d = new Date(ms); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  const tzName = (() => { try { const p = new Intl.DateTimeFormat('ja-JP', { timeZoneName: 'long' }).formatToParts(new Date()).find(x => x.type === 'timeZoneName'); return p ? p.value.replace('標準時', '時間').replace('夏時間', '時間') : ''; } catch (e) { return ''; } })();
  let lastMin = -1;
  function tickClock(force) {
    const n = new Date(), m = n.getHours() * 60 + n.getMinutes();
    $('#wSub').textContent = hm(n);
    if (m === lastMin && !force) return; lastMin = m;
    $('#clkH').textContent = pad(n.getHours()); $('#clkM').textContent = pad(n.getMinutes());
    $('#clkPlace').textContent = [S.place && S.place.n, tzName].filter(Boolean).join('・');
    const st = sunTimes(), night = st.lastSet && (!st.lastRise || st.lastSet > st.lastRise);
    const a0 = night ? st.lastSet : st.lastRise, a1 = night ? st.nextRise : st.nextSet;
    const f = a0 && a1 ? Math.min(1, Math.max(0, (n - a0) / (a1 - a0))) : 0.5;
    $('#dialArc').style.strokeDasharray = `${(f * 100).toFixed(2)} 100`;
    const ang = (f * 360 - 90) * RAD; $('#dialDot').setAttribute('cx', (100 + 88 * Math.cos(ang)).toFixed(1)); $('#dialDot').setAttribute('cy', (100 + 88 * Math.sin(ang)).toFixed(1));
    $('#dial').classList.toggle('day', !night);
    $('#dialR').innerHTML = `<span>${night ? '夜明け' : '日の入り'}${ic(night ? 'sun' : 'moon')}</span><b>${a1 ? hm(a1) : '--:--'}</b>`;
    const ev = D.EVENTS.map(e => ({ e, ms: nextAt(e) })).sort((x, y) => x.ms - y.ms)[0];
    $('#dialL').innerHTML = ev ? `<span>${ev.e.name.slice(0, 6)}${ic('spark')}</span><b>${hm(Date.now() + ev.ms)}</b>` : '';
  }
  setTimeout(() => tickClock(true), 0);
  setInterval(() => { if (!document.hidden) tickClock(); const d = jst(); if (d.getUTCSeconds() === 0) { applyTheme(); eventCheck(d); } updateCountdowns(); }, 1000);

  // simulated "見てるよ" from others
  function startWatchers() {
    const tick = () => { setTimeout(() => { if ($('#home').classList.contains('on') && !document.hidden) { const w = D.WATCHERS[Math.floor(Math.random() * D.WATCHERS.length)], c = Object.keys(PAL)[Math.floor(Math.random() * 5)]; S.notif.unshift({ w, c, at: Date.now() }); S.notif = S.notif.slice(0, 30); save(); $('#bellBadge').classList.add('on'); toast(`「${w}」の灯が、あなたを見てる`, c); } tick(); }, 35000 + Math.random() * 40000); };
    setTimeout(() => { S.notif.unshift({ w: '看病の夜', c: 'wakaba', at: Date.now() }); save(); $('#bellBadge').classList.add('on'); toast('「看病の夜」の灯が、あなたを見てる', 'wakaba'); }, 9000);
    tick();
  }
  function renderNotif() {
    const l = $('#ntList'); l.innerHTML = '';
    if (!S.notif.length) { l.innerHTML = '<p class="s" style="color:var(--sub);padding:20px 0;text-align:center">まだありません</p>'; return; }
    S.notif.forEach(n => { const r = document.createElement('div'); r.className = 'nt'; const a = document.createElement('i'); a.className = 'av'; a.appendChild(F(n.c, 48, true, { bust: true })); r.appendChild(a); const m = Math.max(1, Math.round((Date.now() - n.at) / 60000)); pop(r, l.children.length); r.insertAdjacentHTML('beforeend', `<div><b>「${esc(n.w)}」の灯が見てる</b><small>${m < 60 ? m + '分前' : Math.round(m / 60) + '時間前'}</small></div>`); l.appendChild(r); });
  }

  // ---------- world ----------
  let worldInit = false, inWorld = false;
  const DCOUNT = () => { const o = id => (D.ROOMS.find(r => r.id === id) || {}).online || 0; return { nature: 2140, yofukashi: o('yofukashi'), stadium: o('baseball') + o('soccer') + o('basket') + o('fight'), theater: o('theater'), world: o('world'), study: o('study'), run: o('run'), night: o('nightshift'), oshi: o('oshi') }; };
  const DICON = { nature: 'leaf', dome: 'moon', stadium: 'ball', theater: 'tv', globe: 'globe', tower: 'book', track: 'run', lounge: 'cup', stage: 'star' };
  function initWorld() {
    if (worldInit) return World.ok; worldInit = true;
    if (!World.init($('#wcv'), $('#wlb'))) { showErr('この端末では3D表示ができませんでした'); return false; }
    World.setCounts(DCOUNT()); World.setTheme(phase()); World.setMe({ status: S.status, color: S.color });
    const st = $('#wStrip'); st.innerHTML = '';
    World.DISTRICTS.forEach(d => { const b = document.createElement('button'); b.className = 'wd'; b.style.setProperty('--c', d.col); b.style.setProperty('--c2', shade(d.col)); b.style.setProperty('--c3', d.col + '66');
      b.innerHTML = `<i class="gorb">${ic(DICON[d.kind])}</i><b>${d.name}</b><small>${(DCOUNT()[d.id] || 0).toLocaleString()} 人</small>`; b.onclick = () => { V(10); [...st.children].forEach(x => x.classList.toggle('on', x === b)); World.flyTo(d.id); }; st.appendChild(pop(b, st.children.length + 2)); });
    World.on('district', d => {
      worldNature = d.kind === 'nature'; World.setTheme(worldNature ? 'golden' : phase(), true);
      $('#wpIc').style.setProperty('--c', d.col); $('#wpIc').style.setProperty('--c2', shade(d.col)); $('#wpIc').innerHTML = ic(DICON[d.kind]);
      $('#wpName').textContent = d.name; $('#wpSub').textContent = d.sub;
      const row = $('#wpRow'); row.innerHTML = ''; ['tomoshibi', 'aobi', 'sakura', 'tsuki', 'wakaba'].forEach(c => row.appendChild(F(c, 36))); row.insertAdjacentHTML('beforeend', `<small>${(DCOUNT()[d.id] || 0).toLocaleString()} 人がいま灯してる</small>`);
      $('#wpDoes').textContent = (PLAZA[d.id] || {}).does || '';
      $('#wpGo').onclick = () => { V(15); World.enter(d.id, { people: plazaPeople(d.id) }); };
      const g = d.go; $('#wpLog').style.display = g ? '' : 'none';
      $('#wpLog').onclick = () => { if (!g) return; V(8); if (g.t === 'room') openRoom(g.id); else openWatch(g.tab); };
      $('#wPanel').classList.add('on'); $('#wStrip').classList.add('off'); $('#wHint').style.opacity = 0;
    });
    World.on('overview', () => { if (worldNature) { worldNature = false; World.setTheme(phase(), true); } $$('#wStrip .wd.on').forEach(x => x.classList.remove('on')); $('#wPanel').classList.remove('on'); $('#wStrip').classList.remove('off'); });
    World.on('enter', d => {
      worldNature = d.kind === 'nature'; World.setTheme(worldNature ? 'golden' : phase(), true);
      const pz = PLAZA[d.id] || {}; $('#world').classList.add('inplaza');
      $('#wzName').textContent = d.name; $('#wzSub').textContent = `${(World.__plaza || {}).n || 0}人がこの島に ・ ${pz.topic || d.sub}`;
      $('#wzNat').style.display = worldNature ? '' : 'none'; $('#wzFF').textContent = 'ホタルに近づくと、寄ってきます';
      const h = $('#wzHint'); h.classList.remove('go'); void h.offsetWidth; h.classList.add('go');
      $('#wPanel').classList.remove('on');
    });
    World.on('leave', () => { $('#world').classList.remove('inplaza'); ambStop(); $('#wzIn').blur(); });
    World.on('fireflies', n => { $('#wzFF').textContent = n > 0 ? `そばに来たホタル ${n}匹` : 'ホタルに近づくと、寄ってきます'; });
    World.on('ffcall', () => V(8));
    World.on('hub', () => toast('ともしびの灯台 ― みんなの灯が集まる場所', 'tomoshibi'));
    World.on('whale', () => { V([20, 40, 20]); toast('地球クジラ ― 世界中の灯をのせて泳いでいる', 'tsuki'); });
    return true;
  }
  const shade = h => { const n = parseInt(h.slice(1), 16); const f = x => Math.max(0, Math.round(x * 0.72)).toString(16).padStart(2, '0'); return '#' + f(n >> 16 & 255) + f(n >> 8 & 255) + f(n & 255); };
  async function enterWorld() {
    if (inWorld) return; inWorld = true; V([20, 40]);
    const w = $('#warp');
    const lib = Promise.all([need('flame.js'), need('world.js')]).catch(e => { showErr(e.message); return null; });
    if (map) { map.flyTo({ center: me, zoom: 1.4, pitch: 0, bearing: 0, duration: 1900, essential: true }); await sleep(1250); }
    streaks(); w.className = 'in'; await sleep(900);
    if (!(await lib) || !initWorld()) { w.className = 'out'; inWorld = false; return; }
    show('world'); World.setTheme(phase()); World.start(); World.intro();
    $('#wPanel').classList.remove('on'); $('#wStrip').classList.remove('off'); $('#wHint').style.opacity = 1; setTimeout(() => $('#wHint').style.opacity = 0, 5000);
    w.className = 'out';
  }
  async function exitWorld() {
    if (!inWorld) return; ambStop(); V(15); const w = $('#warp'); w.className = 'in'; await sleep(800);
    World.stop(); show('home'); inWorld = false;
    if (map) { map.jumpTo({ center: me, zoom: 2.4, pitch: 0, bearing: 0 }); map.flyTo(Object.assign(VIEW(), { duration: 2800, essential: true })); }
    w.className = 'out';
  }
  function streaks() { const w = $('#warp'); w.innerHTML = ''; for (let i = 0; i < 36; i++) { const s = document.createElement('i'); s.className = 'streak'; s.style.transform = `rotate(${i * 10}deg) translateY(${60 + Math.random() * 80}px)`; s.style.height = (80 + Math.random() * 160) + 'px'; w.appendChild(s); } }
  $('#wBack').onclick = exitWorld;
  $('#wHome').onclick = () => { V(8); World.overview(); };
  $('#wpBack').onclick = () => { V(8); World.overview(); };

  // ---------- 広場の中（第9弾） ----------
  // 島ごとの話題・できること・いる人。部屋（ROOMS）の会話から人を集め、足りない分を足す
  const PLAZA = {
    nature: { topic: '夕暮れの草原で、ひと休み', does: '草原を歩く ・ ホタルを集める ・ 雨音や虫の声を流す', rooms: [],
      extra: [['そよ', 'wakaba', '風が草をなでる音、いいね', '今日はここで深呼吸だけしにきた'], ['ほたる', 'tsuki', 'ホタル、こっちにも来た', 'ゆっくり歩くと寄ってくるよ'], ['ナギ', 'aobi', '焚き火の音にしてみた', '遠くの島に柱が立ってる'], ['こはる', 'sakura', '夕焼けがずっと続いてる', 'ここ、時間がゆっくり'], ['レオ', 'tomoshibi', 'こっちは雨の音にしてる', '草のにおいがしそう'], ['みお', 'wakaba', '虫の声、なつかしい', '草の上に寝ころびたい']] },
    yofukashi: { topic: '眠れない夜の、ゆるい雑談', does: '歩いて近づく ・ 吹き出しで話す', rooms: ['yofukashi', 'baby'], extra: [['ねこ舌', 'tsuki', 'ホットミルク派', 'あと30分だけ起きてる'], ['ソラ', 'wakaba', 'ラジオ聞きながら', '明日のこと考えると眠れない']] },
    stadium: { topic: '試合を見ながら、みんなで応援', does: '応援をひと言 ・ 近くの人と盛りあがる', rooms: ['baseball', 'soccer', 'basket', 'fight'], extra: [] },
    theater: { topic: '次に見る動画を、みんなで決める', does: 'スクリーンの前に集まる ・ 感想を話す', rooms: ['theater'], extra: [['しずく', 'aobi', 'この前の映画、泣いた', '字幕派？吹替派？'], ['カイ', 'wakaba', 'ポップコーン用意した', '次それ見たい'], ['ゆい', 'sakura', '前の席あいてるよ', 'エンドロールまで見る派'], ['ノア', 'tomoshibi', '短いアニメがいいな', '音量ちょうどいい']] },
    world: { topic: '世界のどこかと、いまの空を話す', does: '翻訳つきで話す ・ 時差をくらべる', rooms: ['world'], extra: [['Amir', 'tomoshibi', 'ドバイはまだ夜の11時', '星がよく見える']] },
    study: { topic: '黙って並んで、がんばる', does: '近くで勉強する ・ ひと言だけ励ます', rooms: ['study'], extra: [['ゆうき', 'tsuki', '数学あと2問', '25分たったら休憩'], ['あや', 'sakura', '単語カードめくってる', '眠くなってきた'], ['けい', 'wakaba', '資格の過去問中', 'がんばろう']] },
    run: { topic: '走った距離で、街どうし勝負', does: '今日の距離を話す ・ 応援しあう', rooms: ['run'], extra: [['みなみ', 'sakura', '雨でもちょっと走った', 'ストレッチ大事'], ['コウ', 'aobi', '10kmの壁', '朝ランの準備中'], ['Ana', 'tsuki', '今日は休足日', '明日走る'], ['ゆう', 'tomoshibi', '坂道つらかった', 'ナイスラン']] },
    night: { topic: '夜に働く人たちの、ひと休み', does: '休憩のひと言 ・ おつかれさまを言いあう', rooms: ['nightshift', 'care'], extra: [['ドライバー', 'aobi', '高速の休憩所から', 'あと2時間'], ['コンビニ店員', 'wakaba', '品出しおわった', 'おでんの湯気がいい'], ['警備のひと', 'tsuki', '見回り終わり', '缶コーヒー最高']] },
    oshi: { topic: '好きを、好きなだけ語りあう', does: '推しの話をする ・ いっしょに盛りあがる', rooms: ['oshi'], extra: [['まりん', 'tsuki', 'ライブ当選した', 'グッズ届いた'], ['ひなた', 'aobi', '配信あと10分', '新しい衣装すき'], ['Yuna', 'wakaba', '推しの誕生日カウントダウン', 'うちわ作ってる'], ['りお', 'tomoshibi', 'セトリ予想する？', 'それな']] },
  };
  function plazaPeople(id) {
    const pz = PLAZA[id] || { rooms: [], extra: [] }, by = new Map(), tx = m => m.ja || m.t;
    const get = m => { const q = by.get(m.u) || { u: m.u, c: m.c, lines: [], replies: [] }; by.set(m.u, q); return q; };
    pz.rooms.forEach(rid => { const r = D.ROOMS.find(x => x.id === rid); if (!r) return;
      (r.msgs || []).forEach(m => get(m).lines.push(tx(m)));
      (r.bots || []).forEach(m => { const q = get(m); q.replies.push(tx(m)); if (!q.lines.length) q.lines.push(tx(m)); }); });
    pz.extra.forEach(([u, c, a, b]) => { if (!by.has(u)) by.set(u, { u, c, lines: [a, b], replies: [] }); });
    const gen = ['わかる', 'いいね', 'うんうん', 'こんばんは'];
    return [...by.values()].slice(0, 7).map(q => Object.assign(q, { replies: q.replies.length ? q.replies.concat(gen.slice(0, 2)) : gen }));
  }
  // 吹き出しの NG ワード（いままで仕組みがなかったので、端末の中だけの簡単なもの）
  const NGW = /死ね|しね|殺す|ころす|きもい|キモい|うざい|ウザい/g;
  const ngf = t => t.replace(NGW, m => '＊'.repeat(m.length));
  $('#wzBack').onclick = () => { V(8); World.leave(); };
  $('#wzSay').onsubmit = e => { e.preventDefault(); const i = $('#wzIn'), v = ngf(i.value.trim()); if (!v) return; V(10); World.say(v); i.value = ''; i.blur(); };

  // 環境音（大自然）：ノイズとフィルタから WebAudio で合成。外部の音声ファイルなし。自分で選んだときだけ鳴る（効果音の設定とは別）
  const AMB = { ctx: null, out: null, cur: null, vol: 0.6, buf: {} };
  function ambCtx() {
    if (!AMB.ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; AMB.ctx = new AC(); AMB.out = AMB.ctx.createGain(); AMB.out.gain.value = AMB.vol * AMB.vol; AMB.out.connect(AMB.ctx.destination); }
    if (AMB.ctx.state === 'suspended') AMB.ctx.resume(); return AMB.ctx;
  }
  function ambBuf(c, k) {
    if (AMB.buf[k]) return AMB.buf[k];
    const n = c.sampleRate * 3, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let br = 0;
    if (k === 'white') for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    if (k === 'brown') for (let i = 0; i < n; i++) { br = (br + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = br * 3.5; }
    if (k === 'crack' || k === 'drop') { const p = k === 'crack' ? 0.0007 : 0.006, len = k === 'crack' ? 160 : 40;
      for (let i = 0; i < n - len; i++) if (Math.random() < p) { const a = (k === 'crack' ? 0.5 : 0.25) * (0.3 + Math.random()); for (let j = 0; j < len; j++) d[i + j] += (Math.random() * 2 - 1) * a * Math.exp(-j / (len / 5)); } }
    return (AMB.buf[k] = b);
  }
  function ambPlay(kind) {
    ambStop(); const c = ambCtx(); if (!c) return; const now = c.currentTime, N = [];
    const g = c.createGain(); g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(1, now + 1.2); g.connect(AMB.out);
    const src = k => { const s = c.createBufferSource(); s.buffer = ambBuf(c, k); s.loop = true; s.start(now, Math.random() * 2); N.push(s); return s; };
    const flt = (type, f, q) => { const x = c.createBiquadFilter(); x.type = type; x.frequency.value = f; if (q) x.Q.value = q; return x; };
    const gain = v => { const x = c.createGain(); x.gain.value = v; return x; };
    const osc = (type, f) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.start(now); N.push(o); return o; };
    const chain = (...a) => { for (let i = 0; i < a.length - 1; i++) a[i].connect(a[i + 1]); };
    if (kind === 'rain') { chain(src('white'), flt('highpass', 900), flt('lowpass', 6500), gain(0.32), g); chain(src('brown'), flt('lowpass', 320), gain(0.35), g); chain(src('drop'), flt('bandpass', 2800, 0.8), gain(0.5), g); }
    if (kind === 'fire') { chain(src('brown'), flt('lowpass', 380), gain(0.7), g); chain(src('crack'), flt('highpass', 1400), gain(0.55), g); }
    if (kind === 'wind') { const bp = flt('bandpass', 520, 0.9), wg = gain(0.9); chain(src('brown'), bp, wg, g);
      chain(osc('sine', 0.13), gain(300), bp.frequency); chain(osc('sine', 0.07), gain(0.35), wg.gain); }
    if (kind === 'bugs') { [[4300, 31, 0.6, 0.07], [5150, 24, 0.37, 0.05]].forEach(([f, am, ch, v]) => {
        const a = gain(0.5), b = gain(0.5); chain(osc('sine', f), a, b, gain(v), g); chain(osc('square', am), gain(0.5), a.gain); chain(osc('sine', ch), gain(0.5), b.gain); });
      chain(src('white'), flt('highpass', 7000), gain(0.04), g); }
    AMB.cur = { kind, g, N };
    $$('#wzSnd .chip').forEach(x => x.classList.toggle('on', x.dataset.s === kind));
  }
  function ambStop() {
    $$('#wzSnd .chip').forEach(x => x.classList.remove('on'));
    if (!AMB.cur) return; const c = AMB.ctx, { g, N } = AMB.cur, now = c.currentTime; AMB.cur = null;
    g.gain.cancelScheduledValues(now); g.gain.setValueAtTime(g.gain.value, now); g.gain.linearRampToValueAtTime(0, now + 0.6);
    N.forEach(n => { try { n.stop(now + 0.7); } catch (e) {} });
  }
  $$('#wzSnd .chip').forEach(b => { b.onclick = () => { V(8); if (AMB.cur && AMB.cur.kind === b.dataset.s) ambStop(); else ambPlay(b.dataset.s); }; });
  $('#wzVol').oninput = e => { AMB.vol = e.target.value / 100; if (AMB.out) AMB.out.gain.value = AMB.vol * AMB.vol; };
  $('#wzMute').onclick = () => { V(8); ambStop(); };

  // ---------- rooms ----------
  let cat = 'すべて';
  function roomCard(r) {
    const b = document.createElement('button'); b.className = 'rc'; b.style.setProperty('--c', r.col); b.style.setProperty('--c2', r.col2);
    b.innerHTML = `<div class="top"><i class="gorb" style="--c:${r.col};--c2:${r.col2}">${ic(r.icon)}</i>${r.live ? '<span class="live-tag">LIVE</span>' : r.langs.length > 1 ? `<span class="langs">${r.langs.slice(0, 3).map(l => `<i>${l.toUpperCase()}</i>`).join('')}</span>` : ''}</div><div class="flames"></div><b>${esc(r.name)}</b><small>${r.online.toLocaleString()} 人がいま灯してる</small>`;
    const fl = b.querySelector('.flames'); [...new Set(r.msgs.map(m => m.c))].slice(0, 3).forEach((c, i) => fl.appendChild(F(c, i === 1 ? 50 : 40, true)));
    b.onclick = () => openRoom(r.id); return b;
  }
  function renderRooms() {
    const cats = $('#cats'); cats.innerHTML = ''; D.CATS.forEach(c => { const b = document.createElement('button'); b.className = 'chip' + (c === cat ? ' on' : ''); b.textContent = c; b.onclick = () => { cat = c; V(6); renderRooms(); }; cats.appendChild(b); });
    const q = $('#rq').value.trim(); const ok = r => (cat === 'すべて' || r.cat === cat) && (!q || (r.name + r.desc).includes(q));
    const h = $('#heroRoom'); h.innerHTML = `<span class="tag">${ic('translate')}自動翻訳つき</span><h3>世界の窓</h3><p>英語・韓国語・中国語・スペイン語。<br>相手のことばが、日本語で届きます。</p><div class="bubs"><span>Hello from Toronto!</span><span>トロントからこんにちは！</span></div><button class="btn">のぞいてみる</button>`;
    h.querySelector('.btn').onclick = () => openRoom('world'); h.style.display = (cat === 'すべて' || cat === '世界') && !q ? '' : 'none';
    const jn = $('#rJoined'), al = $('#rAll'); jn.innerHTML = al.innerHTML = '';
    let ci = 0; D.ROOMS.filter(ok).forEach(r => (S.joined.includes(r.id) ? jn : al).appendChild(pop(roomCard(r), ci++)));
    pop(h, 0);
    jn.previousElementSibling.style.display = jn.children.length ? '' : 'none';
  }
  $('#rq').oninput = () => renderRooms();

  // ---------- room / chat ----------
  let room = null, botT = 0, liveT = 0;
  function openRoom(id) {
    room = D.ROOMS.find(r => r.id === id); if (!room) return;
    if (!S.joined.includes(id)) { S.joined.push(id); save(); }
    $('#rmIc').style.setProperty('--c', room.col); $('#rmIc').style.setProperty('--c2', room.col2); $('#rmIc').innerHTML = ic(room.icon);
    $('#rmName').textContent = room.name; $('#rmSub').textContent = `● ${room.online.toLocaleString()} 人がいま灯してる`;
    $('#trTog').classList.toggle('on', S.tr); $('#trTog').style.display = room.langs.some(l => l !== 'ja') ? '' : 'none';
    const mem = $('#rmMembers'); mem.innerHTML = ''; const users = [{ u: 'あなた', c: S.color }, ...uniq(room.msgs.concat(room.bots).map(m => ({ u: m.u, c: m.c })))];
    users.forEach(u => { const d = document.createElement('div'); d.className = 'm'; d.appendChild(F(u.c, 38)); d.insertAdjacentHTML('beforeend', `<span>${esc(u.u)}</span>`); mem.appendChild(d); });
    const lh = $('#liveHd'); lh.innerHTML = room.live ? `<div class="live-hd" style="--c:${room.col};--c2:${room.col2}"><span class="lv">LIVE</span><p>試合の映像は流れません。テレビや配信を見ながら、みんなで実況する観戦席です。</p></div>` : '';
    const rx = $('#reacts'); rx.classList.toggle('hide', !room.live); rx.innerHTML = ''; D.REACTS.forEach(r => { const b = document.createElement('button'); b.textContent = r.k; b.style.setProperty('--c', r.c); b.onclick = () => { V(12); flyer(r, $('#room'), true); addPtsQuiet(1); }; rx.appendChild(b); });
    renderMsgs(); openPage('room');
    clearInterval(liveT); if (room.live) liveT = setInterval(() => { if (Math.random() < 0.7) flyer(D.REACTS[Math.floor(Math.random() * D.REACTS.length)], $('#room')); if (Math.random() < 0.18) botSay(); }, 900);
  }
  const uniq = a => { const s = new Set(); return a.filter(x => !s.has(x.u) && s.add(x.u)); };
  function leaveRoom() { endCall(); clearInterval(liveT); clearTimeout(botT); room = null; }
  function addPtsQuiet(n) { S.points += n; save(); }
  function flyer(r, host, mine) {
    const e = document.createElement('span'); e.className = 'flyer'; e.textContent = r.k; e.style.setProperty('--c', r.c); e.style.setProperty('--dx', (Math.random() * 80 - 40) + 'px');
    const hb = host.getBoundingClientRect(); e.style.left = (mine ? 30 + Math.random() * (hb.width - 120) : Math.random() * (hb.width - 90)) + 'px'; e.style.bottom = (mine ? 150 : 120 + Math.random() * 40) + 'px';
    host.appendChild(e); setTimeout(() => e.remove(), 2300);
  }
  function msgEl(m) {
    const mine = !!m.mine, foreign = m.l !== 'ja' && m.ja;
    const w = document.createElement('div'); w.className = 'msg' + (mine ? ' mine' : '');
    if (!mine) { const a = document.createElement('i'); a.className = 'av'; a.appendChild(F(m.c, 36, true, { bust: true })); w.appendChild(a); }
    const col = document.createElement('div'); col.style.minWidth = '0';
    if (!mine) col.insertAdjacentHTML('beforeend', `<div class="who">${esc(m.u)}</div>`);
    if (m.stamp) { const sk = document.createElement('div'); sk.className = 'stk'; sk.appendChild(stampEl(m.stamp, 96)); col.appendChild(sk); w.appendChild(col); return w; }
    const showTr = foreign && S.tr;
    const bb = document.createElement('div'); bb.className = 'bb'; bb.textContent = showTr ? m.ja : m.t; col.appendChild(bb);
    if (showTr) { const tr = document.createElement('div'); tr.className = 'tr'; tr.innerHTML = `${ic('translate')}${D.LANG_NAME[m.l] || ''}から翻訳 ・ <button>原文</button>`; tr.querySelector('button').onclick = () => { let o = bb.querySelector('.orig'); if (o) o.remove(); else { o = document.createElement('div'); o.className = 'orig'; o.textContent = m.t; bb.appendChild(o); } }; col.appendChild(tr); }
    if (mine && m.out) { const tr = document.createElement('div'); tr.className = 'tr'; tr.innerHTML = `${ic('translate')}<span>${esc(m.out)}</span>`; col.appendChild(tr); }
    w.appendChild(col); return w;
  }
  function renderMsgs() {
    const box = $('#msgs'); box.innerHTML = '';
    if (room.langs.some(l => l !== 'ja')) box.insertAdjacentHTML('beforeend', `<div class="sys">${S.tr ? '自動翻訳オン ・ 相手には相手のことばで届きます' : '自動翻訳オフ ・ 原文で表示しています'}</div>`);
    const all = room.msgs.concat(S.msgs[room.id] || []);
    all.forEach((m, i) => { const e = msgEl(m); e.style.animationDelay = Math.min(i * 0.05, 0.4) + 's'; box.appendChild(e); });
    box.scrollTop = box.scrollHeight;
  }
  $('#trTog').onclick = () => { S.tr = !S.tr; save(); V(10); $('#trTog').classList.toggle('on', S.tr); renderMsgs(); };
  $('#composer').onsubmit = async e => {
    e.preventDefault(); const inp = $('#msgIn'), t = inp.value.trim(); if (!t || !room) return; inp.value = '';
    const m = { u: S.name || 'あなた', c: S.color, l: S.lang, t, mine: 1, at: Date.now() };
    (S.msgs[room.id] = S.msgs[room.id] || []).push(m); S.msgs[room.id] = S.msgs[room.id].slice(-60); save();
    const box = $('#msgs'), el = msgEl(m); box.appendChild(el); box.scrollTop = box.scrollHeight; V(8); addPtsQuiet(2);
    const target = room.langs.find(l => l !== S.lang); const r0 = room;
    if (target) {
      const tr = document.createElement('div'); tr.className = 'tr'; tr.innerHTML = `${ic('translate')}<span>${D.LANG_NAME[target] || target}に翻訳中…</span>`; el.lastChild.appendChild(tr);
      const out = await translate(t, S.lang, target);
      m.out = out ? `${D.LANG_NAME[target]}で届きます：${out}` : `${D.LANG_NAME[target]}への翻訳は、通信できるときに表示されます`; save();
      tr.querySelector('span').textContent = m.out;
    }
    if (room === r0) { clearTimeout(botT); botT = setTimeout(botSay, 900 + Math.random() * 1200); }
  };
  function sendStamp(k) {
    if (!room) return; const m = { u: S.name || 'あなた', c: S.color, l: S.lang, t: '', stamp: k, mine: 1, at: Date.now() };
    (S.msgs[room.id] = S.msgs[room.id] || []).push(m); S.msgs[room.id] = S.msgs[room.id].slice(-60); save();
    const box = $('#msgs'); box.appendChild(msgEl(m)); box.scrollTop = box.scrollHeight; addPtsQuiet(2);
    clearTimeout(botT); const r0 = room; botT = setTimeout(() => room === r0 && botSay(), 1000 + Math.random() * 1200);
  }
  $('#stkBtn').onclick = () => pickStamp('この部屋に送ります', sendStamp);
  function flyStamp(k, host, from) {
    const e = document.createElement('span'); e.className = 'flyer st'; e.style.setProperty('--dx', (Math.random() * 60 - 30) + 'px'); e.appendChild(stampEl(k, 72));
    const hb = host.getBoundingClientRect(), fb = from ? from.getBoundingClientRect() : { left: hb.width / 2, top: hb.height - 200, width: 0 };
    e.style.left = (fb.left - hb.left + fb.width / 2 - 36) + 'px'; e.style.top = (fb.top - hb.top - 40) + 'px'; host.appendChild(e); setTimeout(() => e.remove(), 2300);
  }
  // ---- call (demo; mic level is local only) ----
  const call = { on: false, mic: false, ear: false, stream: null, ctx: null, raf: 0, tk: 0 };
  function startCall() {
    if (!room) return; call.on = true; const g = $('#callGrid'); g.innerHTML = '';
    const ppl = [{ u: 'あなた', c: S.color, me: 1 }, ...uniq(room.msgs.concat(room.bots).map(m => ({ u: m.u, c: m.c }))).slice(0, 4)];
    ppl.forEach((p, i) => { const d = document.createElement('div'); d.className = 'cp' + (p.me ? ' me' : ''); const cc = document.createElement('i'); cc.className = 'cc'; cc.appendChild(F(p.c, 56, true, { bust: true })); if (p.me) cc.insertAdjacentHTML('beforeend', `<i class="mute">${ic('micoff')}</i>`); d.appendChild(cc); d.insertAdjacentHTML('beforeend', `<span>${esc(p.u)}</span>`); g.appendChild(pop(d, i)); });
    $('#callSub').textContent = `${ppl.length}人 ・ デモ`; $('#call').classList.add('on'); $('#callBtn').classList.remove('gold'); setMicUI(); V([20, 40]);
    clearInterval(call.tk); call.tk = setInterval(() => { const ps = [...g.querySelectorAll('.cp:not(.me)')]; ps.forEach(p => p.classList.remove('tk')); const a = ps[Math.floor(Math.random() * ps.length)]; if (a && Math.random() < 0.75) a.classList.add('tk'); }, 1400);
    toast('通話に入りました（デモ）', S.color);
  }
  function endCall() { if (!call.on) return; call.on = false; $('#call').classList.remove('on'); $('#callBtn').classList.add('gold'); clearInterval(call.tk); stopMic(); V(15); }
  async function startMic() {
    try {
      call.stream = await navigator.mediaDevices.getUserMedia({ audio: true }); const AC = window.AudioContext || window.webkitAudioContext; call.ctx = new AC();
      const an = call.ctx.createAnalyser(); an.fftSize = 512; call.ctx.createMediaStreamSource(call.stream).connect(an); const buf = new Uint8Array(an.fftSize); const meEl = $('#callGrid .cp.me');
      const loop = () => { if (!call.mic) return; an.getByteTimeDomainData(buf); let s = 0; for (const v of buf) { const x = (v - 128) / 128; s += x * x; } meEl && meEl.style.setProperty('--lv', Math.min(1, Math.sqrt(s / buf.length) * 6).toFixed(3)); call.raf = requestAnimationFrame(loop); }; loop(); return true;
    } catch (e) { toast('マイクを使えませんでした'); return false; }
  }
  function stopMic() { call.mic = false; cancelAnimationFrame(call.raf); if (call.stream) call.stream.getTracks().forEach(x => x.stop()); call.stream = null; if (call.ctx) call.ctx.close().catch(() => {}); call.ctx = null; const m = $('#callGrid .cp.me'); m && m.style.setProperty('--lv', 0); setMicUI(); }
  function setMicUI() { const b = $('#cMic'); b.classList.toggle('gold', call.mic); b.classList.toggle('off', !call.mic); b.innerHTML = ic(call.mic ? 'mic' : 'micoff'); $('#cMicL').textContent = call.mic ? 'マイク ON' : 'マイク OFF'; $('#cEar').classList.toggle('gold', call.ear); const m = $('#callGrid .cp.me .mute'); if (m) m.style.display = call.mic ? 'none' : ''; }
  $('#callBtn').onclick = () => call.on ? endCall() : startCall();
  $('#cMic').onclick = async () => { if (call.ear) { toast('聞き専のあいだはマイクを使えません'); V(60); return; } if (call.mic) { stopMic(); return; } call.mic = true; setMicUI(); V(12); if (!(await startMic())) { call.mic = false; setMicUI(); } };
  $('#cEar').onclick = () => { call.ear = !call.ear; if (call.ear && call.mic) stopMic(); setMicUI(); V(10); toast(call.ear ? '聞き専にしました' : '聞き専をやめました'); };
  $('#cStamp').onclick = () => pickStamp('通話のみんなに送ります', k => flyStamp(k, $('#room'), $('#callGrid .cp.me')));
  $('#cEnd').onclick = endCall;
  function botSay() {
    if (!room) return; const r0 = room, box = $('#msgs');
    const ty = document.createElement('div'); ty.className = 'msg'; ty.innerHTML = '<i class="av"></i><div class="bb typing"><i></i><i></i><i></i></div>';
    const b = room.bots[Math.floor(Math.random() * room.bots.length)]; ty.firstChild.appendChild(F(b.c, 36, true, { bust: true }));
    box.appendChild(ty); box.scrollTop = box.scrollHeight;
    setTimeout(() => { ty.remove(); if (room !== r0) return; const m = Object.assign({}, b, { at: Date.now() }, Math.random() < 0.22 ? { stamp: STAMPS[1 + Math.floor(Math.random() * 7)][0] } : {}); box.appendChild(msgEl(m)); box.scrollTop = box.scrollHeight; }, 1200 + Math.random() * 900);
  }
  const TRC = {};
  async function translate(text, from, to) {
    const k = from + to + text; if (TRC[k]) return TRC[k];
    try {
      const ctl = new AbortController(); setTimeout(() => ctl.abort(), 6000);
      const r = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${from}|${to === 'zh' ? 'zh-CN' : to}`, { signal: ctl.signal });
      const j = await r.json(); const out = j && j.responseData && j.responseData.translatedText;
      if (out && !/MYMEMORY|INVALID|QUERY LENGTH/i.test(out)) return (TRC[k] = out);
    } catch (e) {}
    return null;
  }

  // ---------- watch ----------
  let wtab = 'sports';
  function openWatch(tab) { renderWatch(); setWTab(tab || 'sports'); openPage('watch'); }
  function setWTab(t) {
    wtab = t; const i = ['sports', 'together', 'events'].indexOf(t); $('#wseg .ind').style.transform = `translateX(${i * 100}%)`;
    $$('#wseg button').forEach(b => b.classList.toggle('on', b.dataset.t === t)); ['sports', 'together', 'events'].forEach(x => $('#wtab-' + x).classList.toggle('hide', x !== t));
  }
  $$('#wseg button').forEach(b => b.onclick = () => { V(6); setWTab(b.dataset.t); });
  function renderWatch() {
    const sp = $('#wtab-sports'); sp.innerHTML = '';
    D.ROOMS.filter(r => r.live).forEach(r => { const b = document.createElement('button'); b.className = 'wcard'; b.style.setProperty('--c', r.col); b.style.setProperty('--c2', r.col2);
      b.innerHTML = `<i class="gorb" style="--c:${r.col};--c2:${r.col2}">${ic(r.sicon || r.icon)}</i><div><b>${esc(r.name)}</b><small>${esc(r.desc)}<br>● ${r.online.toLocaleString()} 人が観戦中</small></div><span class="go">${ic('chev')}</span>`; b.onclick = () => openRoom(r.id); sp.appendChild(pop(b, sp.children.length)); });
    const au = $('#audience'); if (!au.children.length) ['tomoshibi', 'aobi', 'sakura', 'tsuki', 'wakaba', 'tomoshibi'].forEach((c, i) => { const f = F(c, i === 2 ? 58 : 46); f.style.animationDelay = -i * 0.17 + 's'; au.appendChild(f); });
    const tr = $('#tReacts'); if (!tr.children.length) D.REACTS.forEach(r => { const b = document.createElement('button'); b.textContent = r.k; b.style.setProperty('--c', r.c); b.onclick = () => { V(12); flyer(r, $('#watch'), true); }; tr.appendChild(b); });
    renderEvents();
  }
  let thT = 0;
  $('#ytGo').onclick = () => {
    const m = $('#ytIn').value.match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([\w-]{11})/);
    if (!m) { toast('YouTubeのURLを入れてね'); V(60); return; }
    $('#theater').innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${m[1]}?autoplay=1&playsinline=1&rel=0" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen title="動画"></iframe>`;
    V(20); clearInterval(thT); thT = setInterval(() => { if (Math.random() < 0.5 && $('#watch').classList.contains('on')) flyer(D.REACTS[Math.floor(Math.random() * 5)], $('#watch')); }, 1500);
  };
  function stopTheater() { clearInterval(thT); }
  function nextAt(e) { const n = jst(); const t = new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate(), e.hour, e.min)); let ms = t - n; if (e.dow !== undefined) { let dd = (e.dow - n.getUTCDay() + 7) % 7; ms += dd * 864e5; if (ms < 0) ms += 7 * 864e5; } else if (ms < 0) ms += 864e5; return ms; }
  const fmtCd = ms => { const s = Math.floor(ms / 1000), h = Math.floor(s / 3600); return h >= 24 ? `${Math.floor(h / 24)}日 ${h % 24}時間` : `${h}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`; };
  function renderEvents() {
    const ev = $('#wtab-events'); ev.innerHTML = '';
    D.EVENTS.forEach(e => { const b = document.createElement('div'); b.className = 'wcard'; b.style.setProperty('--c', e.col); b.style.setProperty('--c2', shade(e.col));
      b.innerHTML = `<i class="gorb" style="--c:${e.col};--c2:${shade(e.col)}">${ic(e.id === 'dawn' ? 'sun' : e.id === 'meteor' ? 'spark' : 'star')}</i><div><b>${e.name}</b><small>${e.when}（日本時間）<br>${e.desc}</small></div><div class="cd"><small>あと</small><b data-cd="${e.id}">--</b></div>`;
      const go = document.createElement('button'); go.className = 'btn ghost sm'; go.style.cssText = 'position:absolute;right:16px;bottom:16px;width:auto;padding:0 16px;height:36px;font-size:12px'; go.textContent = 'いま見てみる'; go.onclick = () => runEvent(e.id); b.appendChild(go); b.style.paddingBottom = '64px';
      ev.appendChild(pop(b, ev.children.length)); });
    ev.insertAdjacentHTML('beforeend', '<div class="note">' + ic('clock') + '<span>イベントは日本時間で、全員の画面で同時に始まります。アプリを開いていれば自動で見られます。</span></div>');
    updateCountdowns();
  }
  function updateCountdowns() { $$('[data-cd]').forEach(b => { const e = D.EVENTS.find(x => x.id === b.dataset.cd); b.textContent = fmtCd(nextAt(e)); }); }
  function eventCheck(d) { D.EVENTS.forEach(e => { if (d.getUTCHours() === e.hour && d.getUTCMinutes() === e.min && (e.dow === undefined || d.getUTCDay() === e.dow)) runEvent(e.id); }); }

  // ---------- effects ----------
  const fx = $('#fx'), fc = fx.getContext('2d'); let fxP = [], fxNew = [], fxRun = false;
  function fxSize() { const d = Math.min(devicePixelRatio || 1, 2); fx.width = innerWidth * d; fx.height = innerHeight * d; fc.setTransform(d, 0, 0, d, 0, 0); }
  function fxLoop() { if (!fxP.length) { fxRun = false; fc.clearRect(0, 0, fx.width, fx.height); return; } fxRun = true; requestAnimationFrame(fxLoop); fc.clearRect(0, 0, innerWidth, innerHeight); fc.globalCompositeOperation = 'lighter';
    fxP = fxP.filter(p => { p.life -= 1; p.x += p.vx; p.y += p.vy; p.vy += p.g || 0; p.vx *= p.dr || 1; p.vy *= p.dr || 1; if (p.life <= 0) return false; const a = Math.min(1, p.life / p.fade);
      if (p.k === 'm') { const g = fc.createLinearGradient(p.x, p.y, p.x - p.vx * 9, p.y - p.vy * 9); g.addColorStop(0, `rgba(255,240,200,${a})`); g.addColorStop(1, 'rgba(255,200,150,0)'); fc.strokeStyle = g; fc.lineWidth = 2.4; fc.beginPath(); fc.moveTo(p.x, p.y); fc.lineTo(p.x - p.vx * 9, p.y - p.vy * 9); fc.stroke(); }
      else if (p.k === 'r') { if (p.life <= p.burstAt) { burst(p.x, p.y, p.col); return false; } fc.fillStyle = `rgba(255,220,160,${a})`; fc.beginPath(); fc.arc(p.x, p.y, 2.2, 0, 7); fc.fill(); }
      else { fc.fillStyle = `rgba(${p.col},${a})`; fc.beginPath(); fc.arc(p.x, p.y, p.s, 0, 7); fc.fill(); fc.fillStyle = `rgba(${p.col},${a * 0.25})`; fc.beginPath(); fc.arc(p.x, p.y, p.s * 3, 0, 7); fc.fill(); }
      return true; });
    if (fxNew.length) { fxP = fxP.concat(fxNew); fxNew = []; }
    fc.globalCompositeOperation = 'source-over'; }
  function fxStart() { if (!fxRun) { fxSize(); fxLoop(); } }
  const FWC = ['255,200,80', '255,111,181', '116,192,252', '177,151,252', '94,224,181', '255,255,255'];
  function burst(x, y, col) { const n = 70; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, s = 2 + Math.random() * 2.6; fxNew.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 0.035, dr: 0.985, life: 70 + Math.random() * 30, fade: 40, s: 1.8, col: Math.random() < .2 ? '255,255,255' : col }); } V(15); }
  // 灯したときの演出：光の輪（DOM＋CSS、transform/opacityだけ）＋ 上へ昇る金と白の火花
  function kindle(x, y) {
    const k = document.createElement('div'); k.className = 'kindle'; k.style.left = x + 'px'; k.style.top = y + 'px'; k.innerHTML = '<b></b><i></i><i></i>';
    document.body.appendChild(k); setTimeout(() => k.remove(), 1400);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    fxSize(); for (let i = 0; i < 22; i++) fxNew.push({ x: x + (Math.random() - 0.5) * 30, y: y + (Math.random() - 0.5) * 20, vx: (Math.random() - 0.5) * 2.4, vy: -1.2 - Math.random() * 2, g: -0.01, dr: 0.97, life: 50 + Math.random() * 20, fade: 30, s: 1.6, col: i % 3 ? '255,210,122' : '255,255,255' });
    fxP.push(fxNew.shift()); fxStart();
  }
  // やさしい鈴の音（WebAudioで合成。通話の call.ctx とは別）
  let sfxCtx = null;
  function chime() {
    if (!S.sfx || document.hidden) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      if (!sfxCtx) sfxCtx = new AC(); const c = sfxCtx; if (c.resume) c.resume();
      const t0 = c.currentTime + 0.02, lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200; lp.connect(c.destination);
      [[659, 0, 0.06], [988, 0.08, 0.06], [1319, 0.16, 0.04]].forEach(([f, d, peak]) => {
        const t = t0 + d, g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0008, t + 1.1); g.connect(lp);
        [[f, 1], [f * 2.76, 0.2]].forEach(([hz, v], j) => { const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = hz; let n = g;
          if (v !== 1) { n = c.createGain(); n.gain.value = v; n.connect(g); }
          o.connect(n); o.start(t); o.stop(t + 1.2); o.onended = () => { o.disconnect(); if (n !== g) n.disconnect(); if (j === 0) g.disconnect(); }; });
      });
      setTimeout(() => { try { lp.disconnect(); } catch (e) {} }, 1600);
    } catch (e) {}
  }
  // 地図の自分の灯を明るくして、画面の中央に戻す
  let litAt = 0;
  function glowMe() {
    litAt = Date.now(); if (!meMarker) return;
    const el = meMarker.getElement(); el.classList.remove('lit', 'ping'); void el.offsetWidth; el.classList.add('lit', 'ping');
    clearTimeout(glowMe.t); glowMe.t = setTimeout(() => el.classList.remove('lit', 'ping'), 2200);
    if (map) map.easeTo(Object.assign(VIEW(), { duration: 1000 }));
  }
  function runEvent(id) {
    closeSheet(); fxSize();
    if (id === 'meteor') { toast('流星群がはじまりました'); for (let i = 0; i < 46; i++) setTimeout(() => { fxP.push({ k: 'm', x: Math.random() * innerWidth * 1.3, y: -20, vx: -5 - Math.random() * 4, vy: 4 + Math.random() * 3, life: 90, fade: 30 }); fxStart(); }, i * 140); }
    if (id === 'fireworks') { toast('灯の花火大会！'); for (let i = 0; i < 9; i++) setTimeout(() => { const x = innerWidth * (0.15 + Math.random() * 0.7); fxP.push({ k: 'r', x, y: innerHeight + 10, vx: (Math.random() - .5) * .6, vy: -(9 + Math.random() * 3), g: 0.12, life: 80, burstAt: 22, fade: 10, col: FWC[i % FWC.length] }); fxStart(); }, i * 650); }
    if (id === 'dawn') { toast('いま、みんなで夜明けを見ている'); const o = document.createElement('div'); o.style.cssText = 'position:fixed;inset:0;z-index:169;pointer-events:none;background:radial-gradient(120% 70% at 50% 100%,#FFD27A 0%,rgba(255,150,120,.6) 40%,rgba(255,150,120,0) 80%);opacity:0;transition:opacity 1.4s'; document.body.appendChild(o); requestAnimationFrame(() => o.style.opacity = 1); setTimeout(() => o.style.opacity = 0, 2600); setTimeout(() => o.remove(), 4200); V([30, 60, 90]); }
  }

  // ---------- me ----------
  function renderMe() {
    const p = PAL[S.color];
    $('#idcard').innerHTML = `<div class="top"><span>TOMOSHIBI ID</span><span class="tagl">${ic('globe')}${(D.LANGS.find(l => l.id === S.lang) || {}).name || ''}</span></div>
      <div class="mid"><i class="ava" id="idAva"></i><div style="min-width:0"><h3>${esc(S.name || 'あなた')}</h3><div class="num">${S.id}</div><div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap"><span class="tagl">${ic('pin')}約400mにぼかし中</span></div></div></div>
`;
    const lit = S.statusAt && Date.now() - S.statusAt < 6 * 3600e3;
    $('#meBub').innerHTML = `<div class="rec"><div class="pt"><b>${S.points.toLocaleString()}</b><small>ポイント</small></div><div><b>${S.streak}</b><small>連続日数</small></div><div><b>${S.lit}</b><small>灯した回数</small></div></div><p class="rec-n${lit ? ' on' : ''}"><i></i>${lit ? '今夜も灯ってる' : 'まだ灯していない'}</p>`;
    const OL = S.odaiLog || [];
    $('#meOdaiN').textContent = OL.length ? `これまで ${OL.length} の夜` : '';
    $('#meOdai').innerHTML = OL.length ? OL.slice(0, 5).map(x => { const d = new Date(x.n * 864e5); return `<div class="od-row"><span class="od-d">${d.getUTCMonth() + 1}/${d.getUTCDate()}</span><div><small>${esc(x.q)}</small><b>${esc(x.a)}</b></div></div>`; }).join('') : '<p class="od-none">今夜のお題に答えると、ここに夜のことばがたまっていきます。</p>';
    $('#idAva').appendChild(F(S.color, 88, true, { bust: true }));
    const sw = $('#meSw'); sw.innerHTML = '';
    Object.entries(PAL).forEach(([k, q]) => { const b = document.createElement('button'); b.className = 'sw' + (k === S.color ? ' on' : ''); b.style.setProperty('--c', `radial-gradient(circle at 35% 30%, rgb(${q.core.map(x => x * 255 | 0)}), rgb(${q.mid.map(x => x * 255 | 0)}) 55%, rgb(${q.edge.map(x => x * 255 | 0)}))`); b.innerHTML = `<i></i>${q.name}`;
      b.onclick = () => { if (S.color === k) return; S.color = k; save(); V(12); renderMe(); renderMeBits(); placeMarkers(); updateMe(); toast(`灯の色を「${q.name}」にしました`, k); }; sw.appendChild(b); });
    const lg = $('#meLang'); lg.innerHTML = ''; D.LANGS.forEach(l => { const c = document.createElement('button'); c.className = 'chip' + (l.id === S.lang ? ' on' : ''); c.textContent = l.name; c.onclick = () => { S.lang = l.id; save(); V(8); renderMe(); }; lg.appendChild(c); });
    $$('#meTheme .chip').forEach(c => { c.classList.toggle('on', c.dataset.v === S.theme); c.onclick = () => { S.theme = c.dataset.v; save(); V(8); applyTheme(); renderMe(); }; });
    $$('#meSfx .chip').forEach(c => { c.classList.toggle('on', (c.dataset.v === '1') === !!S.sfx); c.onclick = () => { S.sfx = c.dataset.v === '1'; save(); V(8); if (S.sfx) chime(); renderMe(); }; });
    const P = [
      ['pin', '#74C0FC', '位置はぼかして使う', '正確な位置は保存せず、約400mの範囲のどこかに置き直して表示します。', 1],
      ['device', '#8E7CFF', '記録はこの端末の中だけ', '呼び名・会話・ポイントは、いまはこの端末にだけ保存されます。', 1],
      ['cloud', '#63E6BE', '外に送るのは最小限', '地図（Mapbox）・翻訳（MyMemory）・動画（YouTube）を使うときだけ、必要な情報を送ります。', 1],
      ['shield', '#FFD27A', '荒らしを入りにくく', '吹き出しは20文字まで。通報・ブロックはサーバー版で追加します。', 0],
      ['users', '#FF8FB1', 'ひとつのIDで、どの端末からも', 'スマホ・PC・タブレットから同じ灯で入れるようにするのは、サーバー版からです。', 0],
    ];
    $('#privacy').innerHTML = P.map(([i, c, b, s, ok]) => `<div class="li pop-in"><i class="gorb" style="--c:${c};--c2:${shade(c)}">${ic(i)}</i><div><b>${b}</b><small>${s}</small></div>${ok ? `<span class="ok">${ic('check')}</span>` : '<span class="tagl plan">予定</span>'}</div>`).join('');
  }
  $('#sosOpen').onclick = () => openSheet('sSos');
  let resetArm = 0; $('#resetBtn').onclick = () => { if (Date.now() - resetArm < 3000) { localStorage.removeItem(KEY); location.reload(); } else { resetArm = Date.now(); toast('もう一度押すと、すべて消えます'); V(40); } };

  // ---------- boot ----------
  hydrate(); applyTheme(); splash();
  si = 0;
  setTimeout(() => {
    $('#splash').classList.add('out'); setTimeout(() => $('#splash').remove(), 800);
    if (!S.onboarded) { show('onb'); onbRender(); }
    else if (!S.status || Date.now() - S.statusAt > 6 * 3600e3) { show('home'); enterHome(); openStatus(true); }
    else enterHome();
  }, 2500);
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  window.__T = { S, enterHome, applyTheme, tone, preset, sunPos, MAPT, VIEW, setTone: t => { toneX = t; lastMapKey = ''; applyTheme(); }, tickClock, startCall, pickStamp, sendStamp: k => sendStamp(k), dropStamp: k => dropStamp(k), openRoom, openWatch, enterWorld, exitWorld, runEvent, renderMe, openPage, openSheet, show, onbRender, goCreate, openStatus, nightNum, odaiAt, renderOdai: i => { renderOdai(i); }, updOdaiPill, setSlide: i => { si = i; onbRender(); } };
})();
