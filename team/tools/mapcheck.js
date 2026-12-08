// 地図のスタイルを Mapbox のスタイル仕様で確かめる：node team/tools/mapcheck.js <リポジトリ> <mapbox-gl-style-spec のパス>
// モックの地図で開き、時間帯（day/dawn/dusk/blue/night）ごとに自前レイヤー・霧・config を取り出して validate() する。
// 使ったプロパティが GL JS v3.9.0 で使えるか（sdk-support の js の版）も確かめる。experimental は警告だけ。
// ほかに：sunPos の確かめ、同じ時間帯で applyTheme() を2回呼んだときの setPaintProperty の回数、最初に降りてくるカメラ、2D/3D・ワールドの出入りのエラー。
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const ROOT = process.argv[2], SPEC = process.argv[3];
const spec = require(path.join(SPEC, fs.existsSync(path.join(SPEC, 'dist/index.cjs')) ? 'dist/index.cjs' : ''));
const GLJS = '3.9.0';
const ver = v => v.split('.').map(Number), newer = (a, b) => { const x = ver(a), y = ver(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
const usesData = v => JSON.stringify(v).includes('["get"');
const usesZoom = v => JSON.stringify(v).includes('["zoom"]');
function checkSupport(layers, fog) {
  const errors = [], warnings = [], R = spec.latest;
  const one = (sec, k, v, where) => {
    const d = R[sec] && R[sec][k]; if (!d) { errors.push(`${where}: ${k} は仕様にない`); return; }
    const s = d['sdk-support'] || {}, basic = s['basic functionality'] && s['basic functionality'].js;
    if (!basic) errors.push(`${where}: ${k} は GL JS で使えない`); else if (newer(basic, GLJS)) errors.push(`${where}: ${k} は GL JS ${basic} から（${GLJS} では使えない）`);
    if (usesData(v)) { const dd = s['data-driven styling'] && s['data-driven styling'].js; if (!dd) errors.push(`${where}: ${k} はデータで変えられない`); else if (newer(dd, GLJS)) errors.push(`${where}: ${k} のデータ駆動は ${dd} から`); }
    if (usesData(v) && usesZoom(v)) { const zf = s['zoom-and-feature'] && s['zoom-and-feature'].js; if (zf && newer(zf, GLJS)) errors.push(`${where}: ${k} の zoom＋データは ${zf} から`); }
    if (d.experimental) warnings.push(`${where}: ${k} は experimental`);
  };
  for (const l of layers) {
    for (const [k, v] of Object.entries(l.paint || {})) one('paint_' + l.type, k, v, l.id);
    for (const [k, v] of Object.entries(l.layout || {})) one('layout_' + l.type, k, v, l.id);
    for (const k of ['slot']) if (l[k] !== undefined) one('layer', k, l[k], l.id);
  }
  for (const [k, v] of Object.entries(fog || {})) one('fog', k, v, 'fog');
  return { errors, warnings };
}
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, geolocation: { latitude: 35.0, longitude: 135.86 }, permissions: ['geolocation'] });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message + ' ' + e.stack)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.route('**/*', r => { const u = r.request().url(); if (u.includes('mapbox-gl.js')) return r.fulfill({ body: fs.readFileSync(__dirname + '/mapmock.js'), contentType: 'text/javascript' }); if (u.includes('mapbox-gl.css')) return r.fulfill({ body: '' }); if (u.includes('geocode')) return r.fulfill({ body: '{}', contentType: 'application/json' }); if (u.startsWith('http://x/')) { const f = path.join(ROOT, new URL(u).pathname); if (fs.existsSync(f)) return r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.webp') ? 'image/webp' : 'text/html' }); } return r.continue(); });
  await p.goto('http://x/index.html'); await p.waitForTimeout(2000);
  await p.evaluate(() => { __T.S.onboarded = true; __T.S.status = 'テスト'; __T.S.statusAt = Date.now(); __T.S.map3d = true; document.querySelector('#onb').classList.remove('on'); __T.enterHome(); });
  await p.waitForTimeout(4000);
  const first = await p.evaluate(() => ({ init: { pitch: __map.o.pitch, zoom: __map.o.zoom }, ease: __map._ease && { pitch: __map._ease.pitch, zoom: __map._ease.zoom, bearing: __map._ease.bearing, duration: __map._ease.duration } }));
  const out = { tones: {}, first };
  for (const t of ['day', 'dawn', 'dusk', 'blue', 'night']) {
    const st = await p.evaluate(t => { __T.setTone(t); const n0 = __map._np; __T.applyTheme(); const again = __map._np - n0;
      const ls = __map._order.map(id => __map._l[id]); return { layers: JSON.parse(JSON.stringify(ls)), fog: __map._fog, cfg: __map._cfg, src: __map._src, again, view: __T.VIEW() }; }, t);
    const style = { version: 8, sources: { 'tm-dem': st.src['tm-dem'], 'tm-streets': st.src['tm-streets'], 'tm-me': { type: 'geojson', data: { type: 'FeatureCollection', features: [] } } }, fog: st.fog, layers: st.layers };
    const errors = spec.validate(style).map(e => e.message);
    const sup = checkSupport(st.layers, st.fog); errors.push(...sup.errors);
    if (!['day', 'dawn', 'dusk', 'night'].includes(st.cfg.lightPreset)) errors.push('lightPreset が ' + st.cfg.lightPreset);
    const hill = st.layers.find(l => l.id === 'tm-hill');
    out.tones[t] = { preset: st.cfg.lightPreset, hillDir: hill.paint['hillshade-illumination-direction'], applyAgainPaint: st.again, bearing3d: st.view.bearing, errors, warnings: sup.warnings.length };
  }
  out.warnings = checkSupport((await p.evaluate(() => __map._order.map(id => __map._l[id]))), null).warnings;
  out.sun = await p.evaluate(() => { const tz = 9 * 3600e3; const a = __T.sunPos(Date.UTC(2026, 11, 21, 12) - tz, 35.68, 139.77), b = __T.sunPos(Date.UTC(2026, 11, 21, 16, 20) - tz, 35.68, 139.77);
    return { noon: { az: +a.az.toFixed(1), el: +a.el.toFixed(1) }, t1620: { az: +b.az.toFixed(1), el: +b.el.toFixed(1) } }; });
  // 東京の南中は12月21日は約11:39（東経139.77°＋均時差）。12:00 はその約20分後なので、方位は 180 ではなく約185.5（NOAA の計算と同じ）
  out.sunOk = Math.abs(out.sun.noon.az - 185.5) <= 4 && Math.abs(out.sun.noon.el - 31) <= 2 && Math.abs(out.sun.t1620.az - 238) <= 6 && Math.abs(out.sun.t1620.el) <= 2;
  // 2D/3D の切り替え、ワールドへの出入り
  await p.evaluate(() => { __T.setTone(null); document.querySelector('#dimBtn').click(); }); await p.waitForTimeout(500);
  out.toggle2d = await p.evaluate(() => ({ terrain: __map._terrain, mass: __map._l['tm-mass'].layout.visibility, ease: __map._ease && __map._ease.pitch }));
  await p.evaluate(() => document.querySelector('#dimBtn').click()); await p.waitForTimeout(500);
  await p.evaluate(() => __T.enterWorld()); await p.waitForTimeout(5000); await p.evaluate(() => __T.exitWorld()); await p.waitForTimeout(1500);
  out.errs = errs;
  console.log(JSON.stringify(out, null, 1)); await b.close();
})();
