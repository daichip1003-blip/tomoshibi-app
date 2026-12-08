// 「灯す」演出のチェック：node team/tools/kindle.js <リポジトリ> <出力>
// 初回（必須のステータス入力）で「テスト」と入れて #stGo を押し、150ms後・1200ms後のスクショ、振動・oscillator・2回押し・効果音なしを確認する
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'); const ROOT = process.argv[2], OUT = process.argv[3];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, geolocation: { latitude: 35.0, longitude: 135.86 }, permissions: ['geolocation'] });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message + ' ' + e.stack)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(() => {
    window.__vib = []; navigator.vibrate = v => { window.__vib.push(v); return true; };
    window.__osc = 0; const o = AudioContext.prototype.createOscillator; AudioContext.prototype.createOscillator = function () { window.__osc++; return o.call(this); };
  });
  await p.route('**/*', r => { const u = r.request().url(); if (u.includes('mapbox-gl.js')) return r.fulfill({ body: fs.readFileSync(__dirname + '/mapmock.js'), contentType: 'text/javascript' }); if (u.includes('mapbox-gl.css')) return r.fulfill({ body: '' }); if (u.includes('geocode')) return r.fulfill({ body: '{}', contentType: 'application/json' }); if (u.startsWith('http://x/')) { const f = path.join(ROOT, new URL(u).pathname); if (fs.existsSync(f)) return r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.webp') ? 'image/webp' : 'text/html' }); } return r.continue(); });
  await p.goto('http://x/index.html'); await p.waitForTimeout(2500);
  // 初回の流れ：地図・meMarker がまだ無い状態で、必須のステータス入力
  await p.evaluate(() => { __T.S.onboarded = true; document.querySelector('#onb').classList.remove('on'); __T.openStatus(true); });
  await p.waitForTimeout(800);
  const pre = await p.evaluate(() => ({ marker: !!document.querySelector('.mk.me') }));
  await p.fill('#stIn', 'テスト');
  await p.evaluate(() => { window.__vib = []; window.__osc = 0; });
  // 表情は顔パッチの画像のファイル名（…-p-<表情>.webp）で区別する
  const exprOf = () => p.evaluate(() => { const i = document.querySelector('#stFlame .ava-p > i'); const m = i && /-p-(\w+)\.webp/.exec(i.style.backgroundImage || ''); return m ? m[1] : ''; });
  const exprBefore = await exprOf();
  await p.click('#stGo'); await p.click('#stGo', { force: true, timeout: 500 }).catch(() => {}); // 2回押し
  await p.waitForTimeout(150); await p.screenshot({ path: OUT + '/k-150.png' });
  const at150 = await p.evaluate(() => ({ rings: document.querySelectorAll('.kindle').length })); const exprAt150 = await exprOf(); Object.assign(at150, { exprBefore, exprAt150, exprChanged: !!exprBefore && !!exprAt150 && exprBefore !== exprAt150 });
  await p.waitForTimeout(1050); await p.screenshot({ path: OUT + '/k-1200.png' });
  const at1200 = await p.evaluate(() => ({ lit: !!document.querySelector('.mk.me.lit'), toast: document.querySelector('#toast').classList.contains('on') ? document.querySelector('#toast').textContent : '', vib: window.__vib, osc: window.__osc }));
  // 効果音「なし」にしてもう一度
  await p.evaluate(() => { __T.renderMe(); __T.openPage && __T.openPage('me'); });
  await p.waitForTimeout(500);
  await p.evaluate(() => document.querySelector('#meSfx .chip[data-v="0"]').click());
  await p.waitForTimeout(300); await p.screenshot({ path: OUT + '/k-me.png' });
  await p.evaluate(() => { window.__osc = 0; __T.openStatus(false); }); await p.waitForTimeout(400);
  await p.fill('#stIn', 'もう一回'); await p.evaluate(() => document.querySelector('#stGo').click()); await p.waitForTimeout(1300);
  const off = await p.evaluate(() => ({ osc: window.__osc, sfx: __T.S.sfx }));
  console.log(JSON.stringify({ pre, at150, at1200, off, errs }, null, 1)); await b.close();
})();
