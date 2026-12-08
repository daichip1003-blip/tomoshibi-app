// 「今夜のお題」のチェック：node team/tools/odai.js <リポジトリ> <出力>
// 決め方（12時の切り替え・2夜続かない・48夜で48種類）、データの長さ、ホームのピル（重なり）、お題モードのステータス入力、
// 答えたあとの保存・toast・振動・鈴、マイページ「夜のことば」、幅360pxでのはみ出し、昼はピルを出さない、コンソールのエラーを確かめる。
// スクショ：h-odai.png / st-odai.png / me-odai.png / st-day.png
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'); const ROOT = process.argv[2], OUT = process.argv[3];
const ok = {}; const chk = (k, v, info) => { ok[k] = info === undefined ? !!v : { pass: !!v, info }; };
// 2. データ（node で data.js を読む）
{ const g = { window: {} }; new Function('window', fs.readFileSync(path.join(ROOT, 'data.js'), 'utf8'))(g.window); const O = g.window.TD.ODAI;
  chk('data.len48', O.length === 48, O.length);
  chk('data.q<=26', O.every(o => [...o[0]].length <= 26), Math.max(...O.map(o => [...o[0]].length)));
  chk('data.eg<=20', O.every(o => o.length === 3 && o.slice(1).every(s => [...s].length <= 20)), Math.max(...O.flatMap(o => o.slice(1).map(s => [...s].length)))); }
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, geolocation: { latitude: 35.0, longitude: 135.86 }, permissions: ['geolocation'] });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message + ' ' + e.stack)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(() => {
    window.__vib = []; navigator.vibrate = v => { window.__vib.push(v); return true; };
    window.__osc = 0; const o = AudioContext.prototype.createOscillator; AudioContext.prototype.createOscillator = function () { window.__osc++; return o.call(this); };
  });
  await p.route('**/*', r => { const u = r.request().url(); if (u.includes('mapbox-gl.js')) return r.fulfill({ body: fs.readFileSync(__dirname + '/mapmock.js'), contentType: 'text/javascript' }); if (u.includes('mapbox-gl.css')) return r.fulfill({ body: '' }); if (u.includes('geocode')) return r.fulfill({ body: JSON.stringify({ features: [{ properties: { name: '大津市' } }] }), contentType: 'application/json' }); if (u.startsWith('http://x/')) { const f = path.join(ROOT, new URL(u).pathname); if (fs.existsSync(f)) return r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.webp') ? 'image/webp' : 'text/html' }); } return r.continue(); });
  await p.goto('http://x/index.html'); await p.waitForTimeout(3000);
  // 1. 決め方（端末の地域の時刻で組み立てる）
  const rule = await p.evaluate(() => { const T = __T, at = (y, m, d, h, mi) => new Date(y, m, d, h, mi).getTime();
    const a = T.odaiAt(at(2026, 11, 8, 20, 0)), b = T.odaiAt(at(2026, 11, 9, 3, 0)), c = T.odaiAt(at(2026, 11, 8, 11, 59)), d = T.odaiAt(at(2026, 11, 8, 12, 1));
    let same = 0; const seen = new Set(); const base = at(2026, 11, 8, 22, 0);
    for (let k = 0; k < 60; k++) { const x = T.odaiAt(base + k * 864e5), y = T.odaiAt(base + (k + 1) * 864e5); if (x.i === y.i) same++; if (k < 48) seen.add(x.i); }
    return { eveSameAsNight: a.i === b.i && a.n === b.n, noonSwitch: c.i !== d.i, adjSame: same, first48: seen.size, nightNumNow: T.nightNum() }; });
  chk('rule.20時と翌3時が同じ', rule.eveSameAsNight); chk('rule.11:59と12:01が違う', rule.noonSwitch); chk('rule.隣が同じ0回', rule.adjSame === 0, rule.adjSame); chk('rule.48夜で48種類', rule.first48 === 48, rule.first48);
  // 3. ホーム（夜）
  await p.evaluate(() => { const S = __T.S; S.theme = 'auto'; S.onboarded = true; S.status = '夜勤明けのコーヒー'; S.statusAt = Date.now(); delete S.odai; delete S.odaiSeen; S.odaiLog = []; document.querySelector('#onb').classList.remove('on'); document.querySelector('#statusScr').classList.remove('on'); __T.setTone('night'); __T.enterHome(); });
  await p.waitForTimeout(5000); await p.evaluate(() => __T.setTone('night')); await p.waitForTimeout(900);
  const home = await p.evaluate(() => { const pill = document.querySelector('#odaiPill'), R = e => e.getBoundingClientRect(), pr = R(pill);
    const hit = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
    const ov = {}; ['#dimBtn', '#locBtn', '#stampBtn', '#watchBtn', '.dock', '#goLight .oc'].forEach(s => { ov[s] = Math.round(hit(pr, R(document.querySelector(s)))); });
    return { on: pill.classList.contains('on'), op: getComputedStyle(pill).opacity, q: document.querySelector('#odaiQ').textContent, rect: [pr.left, pr.top, pr.width, pr.height].map(Math.round), ov, oneLine: pill.querySelector('b').scrollHeight <= pill.querySelector('b').clientHeight + 1 }; });
  chk('home.ピルが出る', home.on && +home.op > 0.9, home); chk('home.重なり0', Object.values(home.ov).every(v => v === 0), home.ov);
  await p.screenshot({ path: OUT + '/h-odai.png' });
  // 4. ピルを押す → お題モード
  await p.click('#odaiPill'); await p.waitForTimeout(900);
  const st = await p.evaluate(() => { const o = __T.odaiAt(); return { scr: document.querySelector('#statusScr').classList.contains('on'), card: document.querySelector('#stOdai').classList.contains('on'), chip0: document.querySelector('#stChips .chip').textContent, eg0: o.eg[0], ph: document.querySelector('#stIn').placeholder, pillOn: document.querySelector('#odaiPill').classList.contains('on') }; });
  chk('status.お題モード', st.scr && st.card && st.chip0 === st.eg0, st);
  await p.screenshot({ path: OUT + '/st-odai.png' });
  // 5. 答える
  await p.evaluate(() => { window.__vib = []; window.__osc = 0; });
  await p.click('#stChips .chip'); await p.click('#stGo'); await p.waitForTimeout(1500);
  const ans = await p.evaluate(() => { const S = __T.S; return { odaiN: S.odai && S.odai.n, nightNum: __T.nightNum(), a: S.odai && S.odai.a, status: S.status, log: (S.odaiLog || []).length, pillOn: document.querySelector('#odaiPill').classList.contains('on'), toast: document.querySelector('#toast').textContent, vib: window.__vib, osc: window.__osc, bubble: (document.querySelector('.mk.me .mk-b') || {}).textContent }; });
  chk('answer.保存', ans.odaiN === ans.nightNum && ans.log === 1 && ans.status === ans.a && ans.bubble === ans.a, ans); chk('answer.ピルが消える', !ans.pillOn);
  chk('answer.toast', ans.toast === '今夜のことばで、灯がともりました', ans.toast); chk('answer.振動と鈴', JSON.stringify(ans.vib).includes('[12,70,24]') && ans.osc > 0, { vib: ans.vib, osc: ans.osc });
  // 6. マイページ
  await p.evaluate(() => { __T.renderMe(); __T.openPage('me'); }); await p.waitForTimeout(700);
  const me = await p.evaluate(() => { const e = document.querySelector('#meOdai'); e.scrollIntoView({ block: 'center' }); return { rows: e.querySelectorAll('.od-row').length, n: document.querySelector('#meOdaiN').textContent }; });
  await p.waitForTimeout(300);
  chk('me.1行', me.rows === 1, me); chk('me.これまで1の夜', me.n === 'これまで 1 の夜', me.n);
  await p.screenshot({ path: OUT + '/me-odai.png' });
  await p.evaluate(() => { document.querySelector('#me').classList.remove('on'); });
  // 7. はみ出し（幅360px、48個）
  await p.setViewportSize({ width: 360, height: 740 });
  await p.evaluate(() => __T.openStatus(false)); await p.waitForTimeout(500);
  const fit = await p.evaluate(() => { const bad = []; let maxH = 0; for (let i = 0; i < 48; i++) { __T.renderOdai(i); const b = document.querySelector('#stOdai .od-t b'); maxH = Math.max(maxH, b.clientHeight); if (b.scrollHeight > b.clientHeight + 1) bad.push(i); } return { bad, maxH, lineH: parseFloat(getComputedStyle(document.querySelector('#stOdai .od-t b')).lineHeight) }; });
  chk('fit.48個とも2行以内', fit.bad.length === 0 && fit.maxH <= fit.lineH * 2 + 1, fit);
  await p.screenshot({ path: OUT + '/st-odai-360.png' });
  // 8. 昼：ピルは出ない、カードは出る
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => { document.querySelector('#statusScr').classList.remove('on'); const S = __T.S; delete S.odai; delete S.odaiSeen; __T.setTone('day'); }); await p.waitForTimeout(900);
  const day = await p.evaluate(() => ({ pillOn: document.querySelector('#odaiPill').classList.contains('on') }));
  await p.evaluate(() => __T.openStatus(false)); await p.waitForTimeout(900);
  const dayCard = await p.evaluate(() => { const r = document.querySelector('#stOdai').getBoundingClientRect(); return r.height > 30 && getComputedStyle(document.querySelector('#stOdai')).display !== 'none'; });
  chk('day.ピルが出ない', !day.pillOn); chk('day.カードは出る', dayCard);
  await p.screenshot({ path: OUT + '/st-day.png' });
  chk('errors0', errs.length === 0, errs);
  const fails = Object.entries(ok).filter(([, v]) => !(v === true || v.pass)).map(([k]) => k);
  console.log(JSON.stringify({ ok, fails }, null, 1)); await b.close();
})();
