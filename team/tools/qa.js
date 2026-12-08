// ともしび QA：初めて使う人として全部の画面と流れをスマホの大きさで触って、おかしな所を記録する
// 使い方：node team/tools/qa.js <リポジトリの絶対パス> <出力フォルダ> [幅x高さ]   例：node team/tools/qa.js /home/user/tomoshibi-app /tmp/qa 360x740
// 出力：<出力>/<幅x高さ>/*.png と <出力>/<幅x高さ>/qa.json（各手順の結果・エラー・残っているタイマー・小さすぎるボタン・はみ出し）
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const ROOT = process.argv[2] || path.resolve(__dirname, '../..'), OUT0 = process.argv[3] || '/tmp/qa', SZ = (process.argv[4] || '360x740').split('x').map(Number);
const OUT = path.join(OUT0, SZ.join('x')); fs.mkdirSync(OUT, { recursive: true });
const R = { size: SZ.join('x'), steps: [], errs: [], notes: [] };
const note = (k, v) => { R.notes.push({ k, v }); console.log('・', k, typeof v === 'string' ? v : JSON.stringify(v)); };

// ページの中のタイマーを数える（setInterval が止まっているか見る）
const INIT = () => {
  const si = window.setInterval, ci = window.clearInterval; window.__iv = new Map();
  window.setInterval = function (f, ms, ...a) { const id = si.call(window, f, ms, ...a); window.__iv.set(id, { ms, src: (new Error().stack || '').split('\n')[2] || '' }); return id; };
  window.clearInterval = function (id) { window.__iv.delete(id); return ci.call(window, id); };
};
// いま見えている画面・ページ・シート
const VIS = () => {
  const on = s => [...document.querySelectorAll(s)].filter(e => e.classList.contains('on')).map(e => e.id);
  return { screens: on('.screen'), pages: on('.page'), sheets: on('.sheet'), status: document.querySelector('#statusScr').classList.contains('on'), err: (document.querySelector('#err') || {}).style && document.querySelector('#err').style.display === 'block' ? document.querySelector('#err').textContent : '' };
};
// 見えている押せる物で 44px 未満、画面の外にはみ出す物
const LAYOUT = () => {
  const W = innerWidth, H = innerHeight, small = [], out = [];
  const top = [...document.querySelectorAll('.page.on')].pop() || [...document.querySelectorAll('.screen.on')].pop() || document.body;
  const root = document.querySelector('.sheet.on') || (document.querySelector('#statusScr.on') || top);
  const name = e => (e.id ? '#' + e.id : '') + (e.className && e.className.baseVal === undefined ? '.' + String(e.className).trim().split(/\s+/).join('.') : '') + ' 「' + (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 14) + '」';
  root.querySelectorAll('button,a,input,[role=button],.chip,.mk').forEach(e => {
    const r = e.getBoundingClientRect(), cs = getComputedStyle(e); if (!r.width || cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) return;
    if (r.bottom < 0 || r.top > H || r.right < 0 || r.left > W) return;
    if ((r.width < 44 || r.height < 44) && !e.closest('.mk') && e.tagName !== 'INPUT') small.push(name(e) + ` ${Math.round(r.width)}x${Math.round(r.height)}`);
    if (r.right > W + 1 || r.left < -1) out.push(name(e) + ` x=${Math.round(r.left)}..${Math.round(r.right)}`);
  });
  const sw = document.scrollingElement.scrollWidth > W + 1;
  return { small: [...new Set(small)].slice(0, 40), out: out.slice(0, 20), hscroll: sw };
};

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const mk = async (o = {}) => {
    const ctx = await b.newContext(Object.assign({ viewport: { width: SZ[0], height: SZ[1] }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, geolocation: { latitude: 35.0, longitude: 135.86 }, permissions: ['geolocation'], locale: 'ja-JP', timezoneId: 'Asia/Tokyo' }, o));
    await ctx.addInitScript(INIT);
    await ctx.route('**/*', r => {
      const u = r.request().url();
      if (u.includes('mapbox-gl.js')) return ctx.__nomap ? r.abort() : r.fulfill({ body: fs.readFileSync(__dirname + '/mapmock.js'), contentType: 'text/javascript' });
      if (u.includes('mapbox-gl.css')) return r.fulfill({ body: '' });
      if (u.includes('geocode')) return r.fulfill({ body: JSON.stringify({ features: [{ properties: { name: '大津市' } }] }), contentType: 'application/json' });
      if (u.includes('mymemory')) return ctx.__offline ? r.abort() : r.fulfill({ body: JSON.stringify({ responseData: { translatedText: 'Hello (test)' } }), contentType: 'application/json' });
      if (u.startsWith('http://x/')) { if (ctx.__offline) return r.abort(); const f = path.join(ROOT, new URL(u).pathname); if (fs.existsSync(f) && fs.statSync(f).isFile()) return r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.webp') ? 'image/webp' : f.endsWith('.png') ? 'image/png' : 'text/html' }); return r.fulfill({ status: 404, body: '' }); }
      return r.abort();
    });
    const p = await ctx.newPage(); p.__ctx = ctx;
    p.on('pageerror', e => R.errs.push({ at: cur, e: e.message }));
    p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) R.errs.push({ at: cur, e: m.text() }); });
    return p;
  };
  let cur = 'boot', n = 0;
  const shot = async (p, nm) => { const f = path.join(OUT, String(++n).padStart(2, '0') + '-' + nm + '.png'); await p.screenshot({ path: f }); return f; };
  // 1手順：タップして、結果（見えている画面）を記録。タップできなければ（隠れている・外にある）失敗として残す
  const step = async (p, nm, fn, o = {}) => {
    cur = nm; let ok = true, why = '';
    try { await fn(); } catch (e) { ok = false; why = String(e.message).split('\n')[0].slice(0, 200); }
    await p.waitForTimeout(o.wait || 700);
    const v = await p.evaluate(VIS).catch(() => ({})), L = o.layout ? await p.evaluate(LAYOUT).catch(() => ({})) : undefined;
    const s = { nm, ok, why, vis: v, layout: L, shot: o.shot === false ? '' : await shot(p, nm.replace(/[^\w\-ぁ-んァ-ン一-龥]/g, '_')) };
    R.steps.push(s); console.log(ok ? 'OK ' : 'NG ', nm, JSON.stringify(v), why);
    return s;
  };
  const tap = (p, sel) => p.tap(sel, { timeout: 2500 });
  const timers = async (p, nm) => { const t = await p.evaluate(() => [...window.__iv.values()]); note('タイマー ' + nm, t.map(x => x.ms + 'ms ' + x.src.trim().replace(/\s*at\s*/, '').slice(0, 90))); return t; };

  // ===== 1. 初回起動 =====
  let p = await mk();
  await step(p, '01-起動', () => p.goto('http://x/index.html'), { wait: 400 });
  await step(p, '02-説明1', async () => {}, { wait: 3000, layout: true });
  await step(p, '03-ストーリーボード3枚目', () => tap(p, '#onbStory .sb:nth-child(3)'));
  await step(p, '04-ストーリーボード1枚目に戻る', () => tap(p, '#onbStory .sb:nth-child(1)'));
  await step(p, '05-つぎへ', () => tap(p, '#onbGo'));
  await step(p, '06-つぎへ', () => tap(p, '#onbGo'));
  await step(p, '07-はじめる→灯づくり', () => tap(p, '#onbGo'), { layout: true });
  await step(p, '08-灯づくり もどる', () => tap(p, '#crBack'));
  note('灯づくりから戻ったときの説明の番号・ボタン', await p.evaluate(() => ({ btn: document.querySelector('#onbGo').textContent })));
  await step(p, '09-スキップ→灯づくり', () => tap(p, '#onbSkip'));
  await step(p, '10-色を選ぶ', () => tap(p, '#crSw .sw:nth-child(2)'));
  await step(p, '11-名前', async () => { await tap(p, '#crName'); await p.fill('#crName', 'テスト灯'); });
  await step(p, '12-ことば English', () => tap(p, '#crLang .chip:nth-child(2)'), { layout: true });
  await p.evaluate(() => document.querySelector('#crGo').scrollIntoView());
  await step(p, '13-この灯でいく→ステータス', () => tap(p, '#crGo'), { layout: true });
  note('ステータス画面の閉じるボタン（初回）', await p.evaluate(() => getComputedStyle(document.querySelector('#stClose')).visibility));
  note('ステータスの裏に灯づくりが残っている', await p.evaluate(() => [...document.querySelectorAll('.screen.on')].map(e => e.id)));
  await step(p, '14-お題カード', () => tap(p, '#stOdai'));
  await step(p, '15-チップ', () => tap(p, '#stChips .chip:nth-child(1)'));
  await step(p, '16-灯す→ホーム', () => tap(p, '#stGo'), { wait: 4500, layout: true });
  cur = 'home';
  note('ホーム：英語を選んだのに画面は日本語のまま', await p.evaluate(() => ({ lang: __T.S.lang, tab: document.querySelector('#goRooms').textContent })));
  note('ホーム：地図の自分の灯', await p.evaluate(() => { const e = document.querySelector('.mk.me'); if (!e) return 'なし'; const r = e.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), t: e.textContent, tf: e.style.transform.slice(0, 60) }; }));
  note('ホーム：重なり（お題ピルと吹き出し・灯ボタン）', await p.evaluate(() => { const R = s => { const e = document.querySelector(s); return e ? e.getBoundingClientRect() : null; }; const a = R('#odaiPill'), d = R('.dock'), h = R('.hud-side'); const hit = (a, b) => a && b && !(a.right < b.left || a.left > b.right || a.bottom < b.top || a.top > b.bottom); return { pillOn: document.querySelector('#odaiPill').classList.contains('on'), pillDock: hit(a, d), pillSide: hit(a, h) }; }));
  await timers(p, 'ホーム');

  // ===== 2. ホームのボタン =====
  await step(p, '20-2D/3D', () => tap(p, '#dimBtn'));
  note('2D/3D ボタン文字・S.map3d', await p.evaluate(() => [document.querySelector('#dimBtn').textContent, __T.S.map3d]));
  await step(p, '21-2D/3D もどす', () => tap(p, '#dimBtn'));
  await step(p, '22-現在地', () => tap(p, '#locBtn'));
  note('現在地：地図の flyTo', await p.evaluate(() => window.__map && window.__map._fly));
  await step(p, '23-おしらせ', () => tap(p, '#bellBtn'), { layout: true });
  await step(p, '24-おしらせを閉じる（外をタップ）', () => p.touchscreen.tap(SZ[0] / 2, 40));
  await step(p, '25-スタンプ', () => tap(p, '#stampBtn'), { layout: true });
  await step(p, '26-スタンプを置く', () => tap(p, '#stampGrid .stamp:nth-child(2)'));
  note('置いたスタンプの数', await p.evaluate(() => document.querySelectorAll('.smk').length));
  await step(p, '27-ウォッチ', () => tap(p, '#watchBtn'), { layout: true });
  await step(p, '28-ウォッチ もどる', () => tap(p, '#watch [data-back]'));
  await step(p, '29-お題ピル', async () => { if (await p.evaluate(() => document.querySelector('#odaiPill').classList.contains('on'))) await tap(p, '#odaiPill'); else throw new Error('お題ピルが出ていない（昼・答え済み・見た夜）'); });
  await step(p, '30-ステータスを閉じる', async () => { if (await p.evaluate(() => document.querySelector('#statusScr').classList.contains('on'))) await tap(p, '#stClose'); });
  await step(p, '31-灯ボタン', () => tap(p, '#goLight'), { layout: true });
  await step(p, '32-灯 とじる', () => tap(p, '#stClose'));
  await step(p, '33-自分の灯を3回タップ→相談先', async () => { for (let i = 0; i < 3; i++) { await tap(p, '.mk.me'); await p.waitForTimeout(150); } }, { layout: true });
  await step(p, '34-相談先 とじる', () => tap(p, '#sSos [data-close]'));
  await step(p, '35-近くの灯をタップ', () => tap(p, '.mk:not(.me)'));
  await step(p, '36-手紙', () => tap(p, '#goLetter'));
  await step(p, '37-手紙 とじる', () => tap(p, '#sLetter [data-close]'));
  await step(p, '38-時計の左右', async () => {}, { layout: true });
  note('時計の左（イベント）', await p.evaluate(() => document.querySelector('#dialL').textContent + ' / ' + document.querySelector('#dialR').textContent + ' / ' + document.querySelector('#clkPlace').textContent));

  // ===== 3. 広場 =====
  await step(p, '40-広場タブ', () => tap(p, '#goRooms'), { layout: true });
  await step(p, '41-カテゴリ スポーツ', () => tap(p, '#cats .chip:nth-child(4)'));
  note('スポーツの部屋', await p.evaluate(() => [...document.querySelectorAll('#rAll .rc b,#rJoined .rc b')].map(e => e.textContent)));
  await step(p, '42-カテゴリ すべて', () => tap(p, '#cats .chip:nth-child(1)'));
  await step(p, '43-検索 夜', async () => { await tap(p, '#rq'); await p.fill('#rq', '夜'); });
  note('検索「夜」の結果', await p.evaluate(() => [...document.querySelectorAll('#rAll .rc b,#rJoined .rc b')].map(e => e.textContent)));
  note('検索中にカテゴリの選択', await p.evaluate(() => document.querySelector('#rq') === document.activeElement));
  await step(p, '44-検索 ない言葉', () => p.fill('#rq', 'zzzz'));
  note('検索で何も無いとき', await p.evaluate(() => ({ joinedLbl: getComputedStyle(document.querySelector('#rJoined').previousElementSibling).display, allLbl: getComputedStyle(document.querySelector('#rAll').previousElementSibling).display, cards: document.querySelectorAll('.rc').length, empty: document.querySelector('#rooms .pb').innerText.slice(-40) })));
  await p.fill('#rq', '');
  await step(p, '45-世界の窓 のぞいてみる', () => tap(p, '#heroRoom .btn'), { wait: 1200, layout: true });
  await timers(p, '部屋（世界の窓）');
  await step(p, '46-翻訳 オフ', () => tap(p, '#trTog'));
  await step(p, '47-翻訳 オン', () => tap(p, '#trTog'));
  await step(p, '48-原文', () => tap(p, '#msgs .tr button'));
  await step(p, '49-送信', async () => { await tap(p, '#msgIn'); await p.fill('#msgIn', 'こんばんは'); await tap(p, '#composer .send'); }, { wait: 3500 });
  note('送った後の翻訳行', await p.evaluate(() => [...document.querySelectorAll('#msgs .msg.mine .tr')].map(e => e.textContent).slice(-2)));
  await step(p, '50-空の送信', async () => { await p.fill('#msgIn', '   '); await tap(p, '#composer .send'); });
  await step(p, '51-部屋のスタンプ', () => tap(p, '#stkBtn'));
  await step(p, '52-スタンプ送る', () => tap(p, '#stampGrid .stamp:nth-child(3)'), { wait: 2500 });
  await step(p, '53-通話', () => tap(p, '#callBtn'), { wait: 1200, layout: true });
  await timers(p, '通話中');
  await step(p, '54-マイク', () => tap(p, '#cMic'), { wait: 1500 });
  await step(p, '55-聞き専', () => tap(p, '#cEar'));
  await step(p, '56-聞き専でマイク', () => tap(p, '#cMic'));
  await step(p, '57-通話スタンプ', () => tap(p, '#cStamp'));
  await step(p, '58-通話スタンプを選ぶ', () => tap(p, '#stampGrid .stamp:nth-child(1)'), { wait: 1500 });
  note('通話の画面が部屋の上を覆う：送信欄', await p.evaluate(() => { const c = document.querySelector('#call').getBoundingClientRect(), m = document.querySelector('#composer').getBoundingClientRect(); return { call: [Math.round(c.top), Math.round(c.bottom)], composer: [Math.round(m.top), Math.round(m.bottom)] }; }));
  await step(p, '59-そっと離れる', () => tap(p, '#cEnd'));
  await step(p, '60-部屋から戻る', () => tap(p, '#room [data-back]'));
  await timers(p, '部屋を出た後');
  await step(p, '61-観戦席（野球）', async () => { await tap(p, '#cats .chip:nth-child(4)'); await tap(p, '.rc:has-text("プロ野球")'); }, { wait: 2500, layout: true });
  await step(p, '62-応援ボタン', () => tap(p, '#reacts button:nth-child(1)'));
  await timers(p, '観戦席');
  await step(p, '63-観戦席で通話して戻る', async () => { await tap(p, '#callBtn'); await p.waitForTimeout(500); await tap(p, '#room [data-back]'); });
  await timers(p, '観戦席を出た後');
  await step(p, '64-広場→ワールドボタン', () => tap(p, '#worldFromRooms'), { wait: 4500 });
  note('広場から入ったワールド', await p.evaluate(() => ({ screens: [...document.querySelectorAll('.screen.on')].map(e => e.id), pages: [...document.querySelectorAll('.page.on')].map(e => e.id) })));
  await step(p, '65-ワールドから地図へ', () => tap(p, '#wBack'), { wait: 1500 });

  // ===== 4. ウォッチ =====
  await step(p, '70-ウォッチ', () => tap(p, '#watchBtn'));
  await step(p, '71-みんなで見る', () => tap(p, '#wseg button[data-t=together]'), { layout: true });
  await step(p, '72-URLなしで見る', () => tap(p, '#ytGo'));
  await step(p, '73-URLを入れて見る', async () => { await p.fill('#ytIn', 'https://youtu.be/dQw4w9WgXcQ'); await tap(p, '#ytGo'); }, { wait: 1500 });
  await step(p, '74-イベント', () => tap(p, '#wseg button[data-t=events]'), { layout: true });
  await step(p, '75-流星群をいま見る', () => tap(p, '#wtab-events .wcard:nth-child(1) .btn'), { wait: 1500 });
  await step(p, '76-スポーツ→観戦席', async () => { await tap(p, '#wseg button[data-t=sports]'); await tap(p, '#wtab-sports .wcard:nth-child(1)'); }, { wait: 1200 });
  note('ウォッチ→部屋 のページの重なり', await p.evaluate(() => [...document.querySelectorAll('.page.on')].map(e => e.id)));
  await step(p, '77-部屋もどる', () => tap(p, '#room [data-back]'));
  await step(p, '78-ウォッチもどる', () => tap(p, '#watch [data-back]'));
  await timers(p, 'ウォッチを閉じた後（動画のリアクション）');

  // ===== 5. マイページ =====
  await step(p, '80-マイページ', () => tap(p, '#goMe'), { layout: true });
  for (const [i, s] of [['81', '#meSw .sw:nth-child(3)'], ['82', '#meLang .chip:nth-child(1)'], ['83', '#meTheme .chip[data-v=day]'], ['84', '#meTheme .chip[data-v=night]'], ['85', '#meTheme .chip[data-v=auto]'], ['86', '#meSfx .chip[data-v="0"]'], ['87', '#meSfx .chip[data-v="1"]']]) await step(p, i + '-設定 ' + s, async () => { await p.locator(s).scrollIntoViewIfNeeded(); await tap(p, s); }, { wait: 500, shot: i === '83' });
  await p.evaluate(() => document.querySelector('#me .pb').scrollTo(0, 99999));
  await step(p, '88-マイページ下', async () => {}, { layout: true });
  await step(p, '89-相談先', () => tap(p, '#sosOpen'));
  await step(p, '90-相談先とじる', () => tap(p, '#sSos [data-close]'));
  await step(p, '91-マイページもどる', () => tap(p, '#me [data-back]'));
  note('色を変えた後の地図の自分の灯の数（二重にならないか）', await p.evaluate(() => document.querySelectorAll('.mk.me').length));

  // ===== 6. ワールド =====
  await step(p, '100-ワールドに入る', () => tap(p, '#goWorld'), { wait: 6000, layout: true });
  await timers(p, 'ワールド');
  const ds = await p.evaluate(() => World.DISTRICTS.map(d => ({ id: d.id, name: d.name, go: d.go })));
  note('広場の行き先', ds.map(d => d.name + '→' + JSON.stringify(d.go)));
  for (let i = 0; i < ds.length; i++) {
    const d = ds[i];
    await step(p, `101-${i}-広場 ${d.name}`, async () => { await p.locator(`#wStrip .wd:nth-child(${i + 1})`).scrollIntoViewIfNeeded(); await tap(p, `#wStrip .wd:nth-child(${i + 1})`); }, { wait: 2500, shot: i < 2 });
    const st = await step(p, `102-${i}-入る ${d.name}`, () => tap(p, '#wpGo'), { wait: 1500, shot: i < 3 });
    const what = await p.evaluate(() => ({ pages: [...document.querySelectorAll('.page.on')].map(e => e.id), room: document.querySelector('#rmName').textContent, wtab: [...document.querySelectorAll('#wseg button.on')].map(b => b.textContent).join(), plaza: window.World && World.plaza }));
    note(`「${d.name}」に入ると`, what);
    if (what.pages.length) { await step(p, `103-${i}-戻る`, async () => { for (const id of what.pages.reverse()) await tap(p, `#${id} [data-back]`); }, { shot: false }); }
    else if (await p.evaluate(() => !!document.querySelector('#wzBack') && getComputedStyle(document.querySelector('#wz')).display !== 'none')) await step(p, `103-${i}-島から戻る`, () => tap(p, '#wzBack'), { shot: false, wait: 1500 });
    else await step(p, `103-${i}-ほかを見る`, () => tap(p, '#wpBack'), { shot: false, wait: 1200 });
  }
  await step(p, '104-全体を見る', () => tap(p, '#wHome'), { wait: 1500 });
  await step(p, '105-ワールドで地図ボタン', () => tap(p, '#wBack'), { wait: 3000 });
  await timers(p, 'ワールドを出た後');
  note('ワールドを出た後もワールドが描いているか', await p.evaluate(() => new Promise(r => { const a = window.World && World.fps; setTimeout(() => r({ fps: window.World && World.fps, before: a }), 1200); })));
  // ワールドの広場のパネルを開いたまま地図に戻り、また入る
  await step(p, '106-もう一度ワールド', () => tap(p, '#goWorld'), { wait: 5500 });
  await step(p, '107-広場を開いたまま地図へ', async () => { await tap(p, '#wStrip .wd:nth-child(2)'); await p.waitForTimeout(1500); await tap(p, '#wBack'); }, { wait: 3000 });
  await step(p, '108-また入る（パネルが残るか）', () => tap(p, '#goWorld'), { wait: 5500 });
  note('また入ったときの広場の状態', await p.evaluate(() => ({ panel: document.querySelector('#wPanel').classList.contains('on'), strip: !document.querySelector('#wStrip').classList.contains('off'), plaza: World.plaza })));
  // ワールドの広場から部屋に入り、部屋の画面のまま地図に戻る経路があるか
  await step(p, '109-夜ふかし広場→入る（部屋）', async () => { await tap(p, '#wStrip .wd:nth-child(2)'); await p.waitForTimeout(1800); await tap(p, '#wpGo'); }, { wait: 1500 });
  await step(p, '110-部屋のもどる（ワールドに戻るか）', () => tap(p, '#room [data-back]'), { wait: 800 });
  await step(p, '111-地図へ', () => tap(p, '#wBack'), { wait: 3000 });

  // ===== 7. 戻るボタン（Android の戻る＝history.back） =====
  await step(p, '120-広場を開いて戻るボタン', async () => { await tap(p, '#goRooms'); await p.waitForTimeout(700); await p.goBack({ timeout: 3000 }).catch(() => {}); }, { wait: 1000 });
  note('戻るボタンの後のURL・history.length', await p.evaluate(() => [location.href, history.length]).catch(e => 'ページが無い ' + e.message));
  await p.close();

  // ===== 8. 開き直し（保存から再開） =====
  const ctx = R.ctx; p = await mk();
  await p.goto('http://x/index.html'); await p.waitForTimeout(400);
  // 1回目の流れを短く：灯したあと、部屋を開いたまま閉じる
  await p.evaluate(() => { const S = { tv: 2, onboarded: true, name: 'テスト', color: 'aobi', lang: 'ja', status: '眠れない', statusAt: Date.now(), joined: ['yofukashi', 'world'], msgs: {}, notif: [], seen: {}, stamps: [], odaiLog: [] }; localStorage.setItem('tomoshibi.v2', JSON.stringify(S)); });
  await step(p, '130-開き直す（灯して1時間以内）', () => p.reload(), { wait: 4500 });
  await step(p, '131-部屋を開いたまま開き直す', async () => { await p.evaluate(() => __T.openRoom('yofukashi')); await p.waitForTimeout(600); await p.reload(); }, { wait: 4500 });
  await step(p, '132-灯して7時間後に開き直す', async () => { await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('tomoshibi.v2')); S.statusAt = Date.now() - 7 * 3600e3; localStorage.setItem('tomoshibi.v2', JSON.stringify(S)); }); await p.reload(); }, { wait: 4500, layout: true });
  note('7時間後：最初に出る画面と閉じるボタン', await p.evaluate(() => ({ st: document.querySelector('#statusScr').classList.contains('on'), close: getComputedStyle(document.querySelector('#stClose')).visibility, title: document.querySelector('.st-title').textContent })));
  await step(p, '133-灯づくりの後・灯す前に閉じて開き直す', async () => { await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('tomoshibi.v2')); S.status = ''; S.statusAt = 0; localStorage.setItem('tomoshibi.v2', JSON.stringify(S)); }); await p.reload(); }, { wait: 4500 });
  await step(p, '134-ワールドの中で開き直す', async () => { await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('tomoshibi.v2')); S.status = 'x'; S.statusAt = Date.now(); localStorage.setItem('tomoshibi.v2', JSON.stringify(S)); }); await p.reload(); await p.waitForTimeout(4000); await tap(p, '#goWorld'); await p.waitForTimeout(5000); await p.reload(); }, { wait: 4500 });
  await p.close();

  // ===== 9. 位置情報を断る =====
  p = await mk({ permissions: [] });
  await p.goto('http://x/index.html'); await p.evaluate(() => localStorage.setItem('tomoshibi.v2', JSON.stringify({ tv: 2, onboarded: true, name: 'テスト', color: 'tomoshibi', lang: 'ja', status: '眠れない', statusAt: Date.now() })));
  await step(p, '140-位置情報なしで開く', () => p.reload(), { wait: 6000 });
  note('位置情報なし：時計の場所・地図の中心・案内', await p.evaluate(() => ({ place: document.querySelector('#clkPlace').textContent, center: window.__map && window.__map.c, loc: __T.S.loc, near: document.querySelector('#nearTxt').textContent })));
  await p.close();

  // ===== 10. 地図が読み込めない（オフラインで開く） =====
  p = await mk(); p.__ctx.__nomap = true;
  await p.goto('http://x/index.html'); await p.evaluate(() => localStorage.setItem('tomoshibi.v2', JSON.stringify({ tv: 2, onboarded: true, name: 'テスト', color: 'tomoshibi', lang: 'ja', status: '眠れない', statusAt: Date.now() })));
  await step(p, '150-地図なしで開く', () => p.reload(), { wait: 5000 });
  await step(p, '151-地図なしで現在地・2D/3D', async () => { await tap(p, '#locBtn'); await tap(p, '#dimBtn'); });
  await step(p, '152-地図なしでスタンプ', async () => { await tap(p, '#stampBtn'); await tap(p, '#stampGrid .stamp:nth-child(1)'); });
  // 途中でオフライン（ワールドの読み込み・翻訳）
  p.__ctx.__offline = true; await p.__ctx.setOffline(true);
  await step(p, '153-オフラインでワールド', () => tap(p, '#goWorld'), { wait: 4000 });
  note('オフラインでワールドに入れなかったあと', await p.evaluate(() => ({ warp: document.querySelector('#warp').className, screens: [...document.querySelectorAll('.screen.on')].map(e => e.id) })));
  await step(p, '154-オフラインでもう一度ワールド', () => tap(p, '#goWorld'), { wait: 4000 });
  await step(p, '155-オフラインで翻訳', async () => { await p.evaluate(() => __T.openRoom('world')); await p.waitForTimeout(800); await p.fill('#msgIn', 'テスト'); await tap(p, '#composer .send'); }, { wait: 7000 });
  await p.close();

  // ===== 11. 画面の回転（横向き） =====
  p = await mk({ viewport: { width: SZ[1], height: SZ[0] } });
  await p.goto('http://x/index.html'); await p.evaluate(() => localStorage.setItem('tomoshibi.v2', JSON.stringify({ tv: 2, onboarded: true, name: 'テスト', color: 'tomoshibi', lang: 'ja', status: '眠れない', statusAt: Date.now() })));
  await step(p, '160-横向き ホーム', () => p.reload(), { wait: 5000, layout: true });
  await step(p, '161-横向き 部屋', () => p.evaluate(() => __T.openRoom('yofukashi')), { wait: 1000, layout: true });
  await step(p, '162-横向き ステータス', () => p.evaluate(() => { history.back; __T.openStatus(false); }), { wait: 800, layout: true });
  await p.close();
  // 初回起動の横向き（説明・灯づくり）
  p = await mk({ viewport: { width: SZ[1], height: SZ[0] } });
  await step(p, '163-横向き 説明', () => p.goto('http://x/index.html'), { wait: 3500, layout: true });
  await step(p, '164-横向き 灯づくり', () => tap(p, '#onbSkip'), { layout: true });
  await p.close();

  // ===== 12. リセット =====
  p = await mk();
  await p.goto('http://x/index.html'); await p.evaluate(() => localStorage.setItem('tomoshibi.v2', JSON.stringify({ tv: 2, onboarded: true, name: 'テスト', color: 'tomoshibi', lang: 'ja', status: '眠れない', statusAt: Date.now() }))); await p.reload(); await p.waitForTimeout(4000);
  await step(p, '170-はじめからやり直す', async () => { await tap(p, '#goMe'); await p.evaluate(() => document.querySelector('#me .pb').scrollTo(0, 99999)); await p.waitForTimeout(300); await tap(p, '#resetBtn'); await tap(p, '#resetBtn'); }, { wait: 4000 });
  note('やり直し後', await p.evaluate(() => ({ ls: localStorage.getItem('tomoshibi.v2'), screens: [...document.querySelectorAll('.screen.on')].map(e => e.id) })));
  await p.close();

  fs.writeFileSync(path.join(OUT, 'qa.json'), JSON.stringify(R, null, 1));
  console.log('\nエラー', R.errs.length); R.errs.forEach(e => console.log('  ', e.at, '|', e.e.slice(0, 200)));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
