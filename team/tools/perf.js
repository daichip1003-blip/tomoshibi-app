// ワールドの重さを測る：node team/tools/perf.js <repo> <out> [night|day]
// 起動は w.js と同じ（モックの地図 → enterWorld）。入って8秒待ち、そのあと5秒間を数える。
// fps=World.fps / n=World.__n / dpr,ms=World.__q / f32PerFrame=1フレームあたりの new Float32Array の数 / mutPerFrame=#wlb の属性の書き換え数
// msRaf=frame() の JS 時間（rAF を包んで測る。直す前の比較用） / hitch=enterWorld から、入って2秒後までのいちばん長いフレーム間隔（init を含む）
// hitchRun=入ったあと2秒間のいちばん長いフレーム間隔 / errs=コンソールのエラー
// SLOW=1：World.__slow=30 にして6秒ごとに dpr を3回記録 → __slow=0 にして10秒後にもう一度（1秒ごとの値も slowTrace に出す）
// DSF=端末の画素比（既定3＝よくある Android）。SwiftShader なので fps の絶対値には意味がない。前後の比較と数で判定する。
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const ROOT = process.argv[2], OUT = process.argv[3] || '.', TH = process.argv[4] || 'night', DSF = +(process.env.DSF || 3);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: DSF, geolocation: { latitude: 35.0, longitude: 135.86 }, permissions: ['geolocation'] });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message + ' ' + e.stack)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(() => {
    const F = Float32Array; let n = 0;
    window.Float32Array = class extends F { constructor(...a) { super(...a); n++; } };
    window.__f32 = () => n;
    window.__mut = 0;
    document.addEventListener('DOMContentLoaded', () => { const el = document.querySelector('#wlb'); if (el) new MutationObserver(r => { window.__mut += r.length; }).observe(el, { attributes: true, subtree: true }); });
    // frame() の JS 時間（World.__q が無い直す前でも測れるように）
    const raf0 = window.requestAnimationFrame.bind(window); window.__fms = 0; window.__fcnt = 0;
    window.requestAnimationFrame = cb => cb && cb.name === 'frame' ? raf0(ts => { const a = performance.now(); cb(ts); window.__fms += performance.now() - a; window.__fcnt++; }) : raf0(cb);
  });
  await p.route('**/*', r => { const u = r.request().url(); if (u.includes('mapbox-gl.js')) return r.fulfill({ body: fs.readFileSync(__dirname + '/mapmock.js'), contentType: 'text/javascript' }); if (u.includes('mapbox-gl.css')) return r.fulfill({ body: '' }); if (u.includes('geocode')) return r.fulfill({ body: '{}', contentType: 'application/json' });
    if (u.startsWith('http://x/')) { const f = path.join(ROOT, new URL(u).pathname); if (fs.existsSync(f)) return r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.webp') ? 'image/webp' : 'text/html' }); } return r.continue(); });
  await p.goto('http://x/index.html'); await p.waitForTimeout(2000);
  await p.evaluate(() => { __T.S.onboarded = true; __T.S.status = 'テスト'; __T.S.statusAt = Date.now(); document.querySelector('#onb').classList.remove('on'); __T.enterHome(); });
  await p.waitForTimeout(2500);
  // hitch：enterWorld を呼んでから、ワールドが動き出して2秒後まで、ページ側の rAF でフレーム間隔を測る
  await p.evaluate(() => { window.__hit = { max: 0, run: 0, done: false }; let last = performance.now(), seen = 0;
    const loop = now => { const d = now - last; last = now; if (d > window.__hit.max) window.__hit.max = d;
      if (seen) window.__hit.run = Math.max(window.__hit.run, d);
      if (!seen && window.World && World.ok && World.__n > 0) seen = now;
      if (seen && now - seen > 2000) { window.__hit.done = true; return; } requestAnimationFrame(loop); };
    requestAnimationFrame(loop); __T.enterWorld(); });
  await p.evaluate(th => new Promise(res => { const w = () => window.World && World.ok ? (World.setTheme(th), res()) : setTimeout(w, 50); w(); }), TH);
  await p.waitForTimeout(8000);
  const snap = () => p.evaluate(() => ({ f32: __f32(), mut: __mut, fms: __fms, fcnt: __fcnt, t: performance.now() }));
  // 5秒間のフレーム数は、ページ側の rAF で数える
  await p.evaluate(() => { window.__F = 0; const l = () => { window.__F++; window.__Fr = requestAnimationFrame(l); }; window.__Fr = requestAnimationFrame(l); });
  const a = await snap(); await p.waitForTimeout(5000); const z = await snap();
  const F = await p.evaluate(() => { cancelAnimationFrame(window.__Fr); return window.__F; });
  const q = await p.evaluate(() => { const Q = World.__q || null; return { fps: +World.fps.toFixed(1), n: World.__n, dpr: Q ? +Q.dpr.toFixed(3) : null, ms: Q ? +Q.ms.toFixed(2) : null, q: Q, hit: window.__hit, cw: document.querySelector('#wcv').width }; });
  const out = { theme: TH, dsf: DSF, frames: F, fps: q.fps, n: q.n, dpr: q.dpr, ms: q.ms, msRaf: +((z.fms - a.fms) / Math.max(1, z.fcnt - a.fcnt)).toFixed(2),
    f32PerFrame: +((z.f32 - a.f32) / Math.max(1, F)).toFixed(2), mutPerFrame: +((z.mut - a.mut) / Math.max(1, F)).toFixed(2),
    hitch: Math.round(q.hit.max), hitchRun: Math.round(q.hit.run), canvasW: q.cw, q: q.q };
  if (process.env.SLOW) {
    const rd = () => p.evaluate(() => World.__q ? +World.__q.dpr.toFixed(3) : document.querySelector('#wcv').width / 390);
    const slow = [], trace = [];
    await p.evaluate(() => { World.__slow = 30; });
    for (let i = 0; i < 3; i++) { for (let s = 0; s < 6; s++) { await p.waitForTimeout(1000); trace.push(await rd()); } slow.push(await rd()); }
    await p.evaluate(() => { World.__slow = 0; });
    for (let s = 0; s < 10; s++) { await p.waitForTimeout(1000); trace.push(await rd()); }
    slow.push(await rd());
    out.slow = slow; out.slowTrace = trace; out.slowQ = await p.evaluate(() => World.__q || null);
  }
  await p.screenshot({ path: path.join(OUT, 'perf-' + TH + '.png') });
  out.errs = errs;
  console.log(JSON.stringify(out));
  await b.close();
})();
