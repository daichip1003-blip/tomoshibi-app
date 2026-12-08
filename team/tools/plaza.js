// 広場に入る（第9弾）の確かめ：node team/tools/plaza.js <repo> <out> [nature,yofukashi,stadium]
// 起動は w.js と同じ（モックの地図 → enterWorld）。広場ごとに：パネル →「島に入る」→ スクショ p-<id>.png
// → 島の上をタップして歩く p-<id>-walk.png → 話す p-<id>-say.png → 戻る（俯瞰に戻ること）。
// 大自然はホタルをタップ・環境音（4種）も試す。最後にコンソールのエラーを出す。
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const ROOT = process.argv[2], OUT = process.argv[3] || '.', IDS = (process.argv[4] || 'nature,yofukashi,stadium').split(',');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, geolocation: { latitude: 35.0, longitude: 135.86 }, permissions: ['geolocation'] });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message + ' ' + e.stack)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.route('**/*', r => { const u = r.request().url(); if (u.includes('mapbox-gl.js')) return r.fulfill({ body: fs.readFileSync(__dirname + '/mapmock.js'), contentType: 'text/javascript' }); if (u.includes('mapbox-gl.css')) return r.fulfill({ body: '' }); if (u.includes('geocode')) return r.fulfill({ body: '{}', contentType: 'application/json' });
    if (u.startsWith('http://x/')) { const f = path.join(ROOT, new URL(u).pathname); if (fs.existsSync(f)) return r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.webp') ? 'image/webp' : 'text/html' }); } return r.continue(); });
  await p.goto('http://x/index.html'); await p.waitForTimeout(2000);
  await p.evaluate(() => { __T.S.onboarded = true; __T.S.status = 'テスト'; __T.S.statusAt = Date.now(); document.querySelector('#onb').classList.remove('on'); __T.enterHome(); });
  await p.waitForTimeout(2500);
  await p.evaluate(() => __T.enterWorld()); await p.waitForTimeout(6000);
  if (process.env.TH) await p.evaluate(t => World.setTheme(t), process.env.TH);
  const out = {};
  for (const id of IDS) {
    const r = {};
    await p.evaluate(id => World.flyTo(id), id); await p.waitForTimeout(2500);
    r.panel = await p.evaluate(() => ({ on: document.querySelector('#wPanel').classList.contains('on'), does: document.querySelector('#wpDoes').textContent, log: getComputedStyle(document.querySelector('#wpLog')).display }));
    await p.screenshot({ path: path.join(OUT, 'p-' + id + '-panel.png') });
    await p.click('#wpGo'); await p.waitForTimeout(3500);
    r.enter = await p.evaluate(() => ({ pz: World.__plaza, inplaza: document.querySelector('#world').classList.contains('inplaza'), sub: document.querySelector('#wzSub').textContent, page: !!document.querySelector('.page.on') }));
    await p.screenshot({ path: path.join(OUT, 'p-' + id + '.png') });
    // 島の上をタップ（画面の少し左上）→ 歩く
    const before = r.enter.pz.me;
    await p.mouse.click(130, 470); await p.waitForTimeout(2600);
    r.walk = await p.evaluate(() => World.__plaza); r.walk.moved = Math.hypot(r.walk.me[0] - before[0], r.walk.me[1] - before[1]).toFixed(2);
    await p.screenshot({ path: path.join(OUT, 'p-' + id + '-walk.png') });
    // 話す
    await p.fill('#wzIn', id === 'nature' ? 'ホタルがきれい。風の音もいいね' : 'こんばんは、はじめて来ました'); await p.click('#wzSay .btn'); await p.waitForTimeout(900);
    r.say = await p.evaluate(() => { const e = document.querySelector('#wlb .wb.me'), cs = getComputedStyle(e); return { pz: World.__plaza.meSay, op: cs.opacity, pe: cs.pointerEvents, bg: cs.backgroundColor, radius: cs.borderRadius, page: !!document.querySelector('.page.on') }; });
    await p.screenshot({ path: path.join(OUT, 'p-' + id + '-say.png') });
    await p.waitForTimeout(3000); r.reply = await p.evaluate(() => World.__plaza.bubbles);
    if (id === 'nature') {
      // ホタルのタップ（画面に出ているホタルを探してタップ）と環境音
      r.ffBefore = await p.evaluate(() => World.__plaza.ff);
      for (const k of ['rain', 'fire', 'wind', 'bugs']) { await p.click(`#wzSnd .chip[data-s=${k}]`); await p.waitForTimeout(300); r['snd_' + k] = await p.evaluate(k => document.querySelector(`#wzSnd .chip[data-s=${k}]`).classList.contains('on'), k); }
      await p.click('#wzMute'); r.muted = await p.evaluate(() => !document.querySelector('#wzSnd .chip.on'));
      await p.mouse.click(250, 520); await p.waitForTimeout(3500);
      r.ffAfter = await p.evaluate(() => World.__plaza); await p.screenshot({ path: path.join(OUT, 'p-nature-ff.png') });
    }
    await p.click('#wzBack'); await p.waitForTimeout(2500);
    r.leave = await p.evaluate(() => ({ pz: World.__plaza, inplaza: document.querySelector('#world').classList.contains('inplaza'), strip: !document.querySelector('#wStrip').classList.contains('off') }));
    out[id] = r;
  }
  await p.screenshot({ path: path.join(OUT, 'p-overview.png') });
  console.log(JSON.stringify(out, null, 1)); console.log('errs', JSON.stringify(errs));
  await b.close();
})();
