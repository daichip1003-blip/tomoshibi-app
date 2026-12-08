# 指示書 spec-002（2周目）：ワールドの仕上げ ＋ 「灯す」の気持ちいい演出

対象は2件です。
- 【A】world.js：ワールドの仕上げと「生きている感じ」
- 【B】app.js・styles.css・index.html：「灯す」を押した瞬間の演出

最後に次の3つも行ってください。
- `sw.js` の版を1つ上げる（`tomoshibi-v17` → `v18`）。
- `CLAUDE.md` に「第6弾」の段落を1つ足す。
- `team/log.md` と `team/backlog.md` を更新する。

守ること：
- いちばん大事なのは、スマホ（Android、WebGL1）で軽く動くこと。
- app.js から呼んでいる World の API（`init/start/stop/intro/flyTo/overview/focus/setTheme/setMe/setCounts/on`）と、テーマ名 `day/dusk/golden/night` は変えない。
- CLAUDE.md の「まだ決めていないこと」1〜7には触れない。特に「残り火」という言葉と、通知の性格は使わない・決めない。

---

## 【A】ワールドの仕上げ（world.js）

### A-0. uniform の上限（最初に読むこと）
- `MESH_FS` の fragment uniform は、今ちょうど16 vec4 で上限いっぱいです。内訳は次のとおり。
  - ATMO の5個：`uL, uSunC, uFog, uSunG, uAtm`
  - 7個：`uCol, uEm, uCam, uSky, uGnd, uBandA, uBandB`
  - 4個：`uMatP, uF1, uF2, uF3`
- **今回は MESH_FS に uniform を1つも足しません。** A の変更は次の3つだけで行います。
  - JS 側の値（色・em・アルファ・形・テーマの数値）を変える。
  - 描く順番を変える。
  - 別のプログラム（新しく作る `P.bird`、既存の `CLOUD_FS`）を使う。
- CLOUD_FS に値を足すときも、float をばらばらに足さず vec4 にまとめること。

### A-1. 太陽を地平線の近くに、いつも見える方角に
**今の問題**
- 昼の太陽は `sun: [0.5, 0.48, 0.42]`（高さ約30°）で、画面に入りません。
- 普段の俯瞰（`overview()`：tgt `[0,30,0]`、dist 175、pitch 0.2、カメラの高さ約65）は、縦長の画面では左右にそれぞれ約17°しか見えません。そのうえカメラは `goal.yaw += dt*0.05` で回り続けるので、方角を固定すると太陽はほとんど画面に入りません。

**変更 1：テーマの太陽の高さ（`THEMES` の `sun` の y 成分）**
- 方角は、次の変更 2 で毎フレーム上書きします。

| テーマ | 太陽の向き（正規化前） | 高さ |
|---|---|---|
| day | `[-0.5, 0.24, -0.83]` | 約13° |
| dusk | `[-0.5, 0.12, -0.86]` | — |
| golden | `[-0.5, 0.08, -0.86]` | — |
| night | `[0.45, 0.36, -0.55]` のまま（月） | — |

**変更 2：`frame()` で太陽の方角をカメラに合わせる**
- 場所：blend の補間のすぐ後、`atmU` を使う前。
- 変数 `sunAz` を足し、初期値は `0.62` にする。
- `auto`（俯瞰で自動で回っている）のときだけ、`sunAz += (cam.yaw + 0.12 - sunAz) * (1 - Math.exp(-dt * 0.25))` でゆっくり追いかける。
- `flyTo`／`focus` 中（`auto=false`）は止めておく。こうすると、広場に寄ったときに影が回りません。
- そのあと `TH.L` の水平成分を差し替える。

```js
const hl = Math.hypot(TH.L[0], TH.L[2]) || 1;
TH.L = [-Math.sin(sunAz) * hl, TH.L[1], -Math.cos(sunAz) * hl];
```

- カメラが見ている向きは `(-sin yaw, -cos yaw)` です。この式で、太陽は画面の中央より少し横、ハブの上空に来ます。
  - 画面の外に出るときは、オフセット `0.12` の符号を逆にする。
  - ハブの真後ろに重なるときは、`0.12` を ±0.05 の範囲で調整する。
- `derive()` の `sc / gndc` は L.y にしか関係しないので、方角を上書きしても問題ありません。

**変更 3：昼の日差しを白に寄せる**
- 太陽が低いと `transmit()` の色が橙になりすぎるので、テーマに `sunW` を足す（day 0.7、dusk 0.15、golden 0、night 0）。
- `derive()` の `sc` を `transmit(L)` の結果と `[1, 0.96, 0.9]` を `sunW` で混ぜた値にする。

### A-2. 昼の露出を下げて白飛びを防ぐ（`THEMES.day`）
- `expo` 0.95 → **0.80**
- `sunI` 1.6 → **1.35**
- `hor` `#EEF2FF` → **`#DCE5F5`**
- `gc` `#F6F7FF` → **`#E7E9F1`**
- `glow` `#FFF1D6` → **`#F6E6CC`**
- 目安：昼のスクショで、平原の明るさ（画面下1/3の平均）が **0.72〜0.82** になること。外れたら `expo` を 0.72〜0.9 の範囲で調整する。
- 空の上の方は青、地平線は白っぽいかすみ、という差がはっきり見えること（雲が見えるための前提です）。

### A-3. 雲を「見える」ように（`build()` の clouds ループ、`frame()` の雲の描画、`CLOUD_FS`）
**今の問題**
- 雲の高さが70〜140、距離が260〜420で、ほとんど地平線のかすみに溶けています。
- 昼は白い雲が白いかすみの上にあるので、区別がつきません。

**配置（`build()`）**
- 16枚にする。
  - 遠い雲 12枚：`R = 190 + rnd()*150`、`y = 115 + rnd()*85`、`w = 150 + rnd()*120`。
  - 近い雲 4枚：`R = 120 + rnd()*50`、`y = 80 + rnd()*20`、`w = 70 + rnd()*30`。
  - `h = w * 0.42`。
- 方角は `a = i/16 * 2π + (rnd()-0.5) * 0.3` で、ほぼ均等に配る（どの向きを見ても、遠い雲が3〜5枚入るように）。
- 計算の確認：カメラの高さが約65、画面の上端は水平より約21°上です。y 115〜200 で距離約400なら、雲は画面の上から1/4〜1/2の帯に入ります。

**かすみの上限（`frame()`）**
- `uFogK` を `Math.min(0.4, 1 - Math.exp(-d * TH.fd))` にする。雲がかすみに完全には溶けないようにするためです。

**濃さ（`CLOUD_FS`）**
- 濃さの式を `(fb2(p*3.0)+s-0.45)*2.8` に変える（今は `-0.55` と `*2.4`）。
- 雲の底は少し暗くする。`c` を作った後に `c *= mix(0.78, 1.0, smoothstep(0.1, 0.6, vUv.y));` を足す。

**陰の色（`derive()`）**
- `T.shade` を `skyc*0.42 + gndc*0.2` にする（少し暗く）。

**夜**
- `uA` は0.55のまま。月の側のふちが光ること（太陽を方角で追いかけるので、`uSilver` はほぼいつも効きます）。

**描画数**
- +2 だけ。雲は1枚1回の描画のまま。

### A-4. 中央の太い輪3本・ハブのタイル輪・テラス・空の輪を、くすませて細く
**中央の輪3本（`build()` の `[[13,'#FF8FC8',…]…].forEach`）**
- 新しい細い輪のメッシュ `const torS = mesh(torus(1, 0.022, 96, 8));` を作り、`tor` の代わりに使う（管の太さ：今の0.06 → 0.022）。
- 色：`mute(c, 0.35)` → `mute(c, 0.7)`
- `em`：0.12 → 0.03
- METAL のまま、`rough` を 0.35 にする（真鍮の細い線に見えるように）。
- 衛星の球：
  - 大きさ 0.9 → 0.45
  - 色 `mute(c, 0.7)`
  - `em` 0.3 → 0.12

**ハブまわりのタイル輪（`// --- community tile rings ---`）**
- 色：3つに2つを `PLASTER`、残りを `mute(RC[…], 0.75)` にする。
- `em` 0.05 → 0
- 高さ `0.9 + (i*7%5)*0.12` → `0.45 + (i*7%5)*0.07`
- 太さ `1.25` → `1.1`
- 上下の波（`o.wave`）の幅 0.45 → 0.25

**テラス（`bakeCity` の terraces の行）**
- 色のある2段：
  - 色 `mute(…, 0.45)` → `mute(…, 0.78)`
  - `em` 0.08 → 0.02
  - 幅は `ann(0.86)/ann(0.9)` → `ann(0.975)`（細いふちの線にする）
  - 高さは白い段 + 0.15 だけにする（`2.9 → 2.75`、`1.8 → 1.75`）
- 白い段はそのまま。

**空の大きな輪（`// --- huge pale rings floating in the sky ---`）**
- 新しいメッシュ `mesh(torus(1, 0.006, 128, 6))` を使う（今の `thin` の半分の太さ）。
- `col` `#BFE6FF` → `mute('#BFE6FF', 0.55)`
- `em` 0.5 → 0.15
- `a` 0.4 → 0.22

### A-5. 惑星：昼と夕方は消す（夜はそのまま、golden はうっすら）
**テーマに足す値**
- `THEMES` に `sky0`（空に浮かぶ物の見え方）を足す：day 0、dusk 0.12、golden 0.4、night 1。
- `mixV` が数値を補間するので、テーマの切り替えは自然にフェードします。

**目印を付ける**
- 惑星の球と惑星の輪に `planet: 1`、空の大きな輪に `skyring: 1` を付ける。
- どちらも `objs` に入れず、新しい配列 `skyObjs` に入れる。`add()` に `{ list: skyObjs }` のような引数を足すか、add の後に objs から移す。

**描く順番：空のすぐ後、地面の前**
- 場所：`frame()` の空の `drawArrays` の直後。
- 手順：
  1. `gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);`
  2. 深度テストは切ったまま。
  3. `p = P.mesh; gl.useProgram(p.p); setLight(p);`
  4. 各物について：
     - 惑星：`k = TH.sky0`
     - 空の輪：`k = 0.5 + 0.5 * TH.sky0`
     - `k < 0.03` なら描かない。
     - 描くときは、その物の `a` を一時的に `a * k` にして `drawObj`。
  5. 終わったら BLEND を切る。
- **ここで描くのは、uniform を足さないためです。** `uF1.y`（uAlpha）を使い回すだけなので、MESH_FS は変わりません。
- 一番奥の物を先に描くので、手前の地面・町・雲が自然に上に重なります。
- 前の作りでは、ガラスの順番で描くと雲より手前に出ていました。この描き方ならその問題は起きません。

**メモ**
- MESH_FS のアルファにはフレネル（`Fe.g`）が足されます。そのため `a` が0でもふちがうっすら残ります。`sky0 < 0.03` で描かないのはこのためです。
- `glass` 用の配列から惑星と空の輪が外れることを確認すること。

### A-6. 生きている感じ：遠くを渡る鳥の群れ／夜は光の群れ（1回の描画）
**プログラム**
- 新しく `P.bird = prog(BIRD_VS, BIRD_FS)` を作る（MESH_FS は使わないので、uniform の上限は関係ありません）。

**バッファ**
- 28羽ぶんを `build()` で1回だけ作る。
- 中身は `aB = vec4(群れの中の位置 x, y, z, 位相)`。
  - x：-16〜16
  - z：-9〜9。先頭が細い、ゆるいV字にする（x が大きいほど z を後ろへ）。
  - y：-3〜3
  - 位相：0〜1
- 頂点は `gl.POINTS` で描く。

**BIRD_VS の考え方**
- uniform：`uVP`、`uOff`（群れの中心）、`uHd`（向きの cos・sin、vec2）、`uT`、`uPx`
- 各鳥の位置：`aB.xyz` に、ゆらぎ `sin(uT*0.7 + w*6.28)*1.2` を足す。
- `uHd` で群れの進む向きに回してから `uOff` を足す。
- 羽ばたき：`vF = 0.5 + 0.5*sin(uT*7.0 + w*40.0)` を varying で渡す。
- 点の大きさ：`gl_PointSize = clamp(uPx/gl_Position.w, 2.0, 14.0)`。画面上で鳥1羽が **6〜10px** になるよう `uPx` を調整する。

**BIRD_FS**
- uniform：`uBc`（vec4：rgb＋全体のアルファ）、`uMode`（0：鳥のシルエット、1：光）
- 鳥（昼・夕方）：
  - `q = gl_PointCoord - 0.5`
  - 翼の線 `y = abs(q.x) * mix(-0.5, 0.7, vF)` からの距離で、細い「V」を描く（幅約0.06、`abs(q.x) < 0.46`）。
  - 出力は乗算済み：`vec4(uBc.rgb*a, a)`
  - 色は、空の色を暗くした紺がかった灰色（`TH.shade * 0.35` 程度を JS で渡す）。真っ黒にはしない。
- 光（夜）：`PT_FS` と同じ、丸い芯＋やわらかい光。色は金 `#FFD27A` と白銀 `#E8F0FF` を交互にし、加算で描く。

**群れの動き（JS、`frame()`）**
- 群れを1つだけ持つ：`flock = { t0, az0, dir, R, y, dur }`。
- 渡るとき：
  - カメラの向きを基準に、向こう側の空を横切る（作った時点の `cam.yaw` を `az0` にする）。
  - `R = 230 + rnd()*60`、`y = 105 + rnd()*25`、`dur = 26`秒。
  - 方角は `az = az0 + dir * (-0.55 + 1.1*u)`（`u = (t - t0)/dur`）。
  - 位置は `[-Math.sin(az)*R, y + Math.sin(t*0.4)*3, -Math.cos(az)*R]`。
  - 向き `uHd` は、円の接線（`dir` の向き）。
  - 出てくるときと消えるときは、`uBc.a` を最初と最後の15%でフェードする。
- 渡り終えたら、20〜40秒の休み。休みのあいだは**描かない**（描画数0）。
- 1回目は `t = 3`秒から始める（チェック係のスクショ、6〜9秒のときに必ず写るように）。
- 場所が決まったあとは世界に固定する（カメラにくっつけない）。

**描く順番**
- 雲の後、glow の前。
- 深度テストはあり、深度の書き込みはなし（ハブや塔の後ろに隠れるように）。
- 昼・夕方は `ONE, ONE_MINUS_SRC_ALPHA`、夜は `ONE, ONE`。
- 渡っている間だけ描画数 +1。

**テスト用**
- `World.__flock` で、いまの状態（渡っている／休み）を見られるようにする。

### A の完成の条件（チェック係：`node team/tools/w.js <repo> <out> night,day,dusk 1`）
1. **昼のスクショ**
   - 空の上半分に、ふちがちぎれたやわらかい雲が **3枚以上**、青い空の上にはっきり見える（白い地平線のかすみとは区別できる）。
   - 地平線の少し上に、**太陽の円盤とまぶしさ**が見える。
   - 平原は白飛びしていない（明るさ 0.72〜0.82）。
   - 惑星は見えない。
2. **夕方（dusk）**：惑星はほぼ見えない（ごく薄い）。太陽は地平線のすぐ上で橙色。
3. **夜**：惑星はいままでどおり見える。月がハブの上の空に見える。雲は紺で、月の側のふちが光る。
4. **中央**：太い虹色の輪はなく、細い真鍮の線3本＋小さな衛星。タイル輪とテラスは漆喰の白が中心で、色はくすんだ差し色の線だけ。
5. **鳥**：どれか1枚のスクショ（昼か夕方）に、遠くの空を横切る鳥の群れ（V字の小さなシルエット）が写っている。夜のスクショでは、同じ群れが金と白銀の小さな光の列になっている。
6. **エラーと重さ**
   - コンソールのエラーが0。
   - `World.__n`（描画数）の増加は、前回と比べて +3 以内（雲 +2、鳥 +1）。
   - `World.fps` は前回と同じくらい。
   - `der` が無い端末でも動く（MESH_FS は変えていないので大丈夫なはずですが、確認すること）。
7. **広場**：`flyTo('nature')` 中は太陽の方角が止まり、影が回らない。

### A でやらないこと
- MESH_FS に uniform を足さない。uniform の宣言も ATMO も変えない。
- ポストプロセス・フレームバッファ・新しいテクスチャは作らない。
- クジラの形・色・泳ぎ方は変えない（今回は対象外。backlog に残す）。
- 雲を立体（ボリューム）にしない。数も20枚を超えない。
- 鳥を1羽ずつ別の描画にしない。羽の3Dメッシュも作らない。
- 夜のテーマの見た目（紺・紫、星、灯）は、惑星と細い輪を除いて変えない。

---

## 【B】「灯す」を押した瞬間の気持ちいい演出（app.js / styles.css / index.html）

### 今の流れ（app.js）
- ホーム中央の `#goLight` → `openStatus(false)`。初回や6時間たった後は `openStatus(true)`。
- `#stGo` の onclick（277行目あたり）では、次の順で処理しています。
  1. `S.status / statusAt / lit` を保存して `V([20,40,60])`
  2. `#statusScr` を閉じる
  3. 必須のときは `await enterHome()`
  4. `updateMe()` → `addPts(10)` → toast
- 初回は、地図と `meMarker` が `placeMarkers()`（地図の読み込み後）までできません。
- `liveAv()` は hero を返しますが、`openStatus` ではその戻り値を保存していません。

### B-1. 効果音の設定（「ミュート設定を尊重」）
今は音の設定がないので、マイページに足します。
- `defaults()` に `sfx: true` を足す。
- `index.html` のマイページの「地図とワールドの明るさ」の後に、次を足す（見た目は `#meTheme` と同じ白いピル）。

```html
<div class="label">効果音</div>
<div class="seg2" id="meSfx"><button class="chip" data-v="1">あり</button><button class="chip" data-v="0">なし</button></div>
```

- `renderMe()` では、`#meTheme` と同じ書き方で `S.sfx = c.dataset.v === '1'` を保存する。「あり」を押したときは、試しに `chime()` を1回鳴らす。

### B-2. 新しい関数（app.js の「effects」の段落に足す）
**`chime()`：WebAudio で合成する、やさしい鈴の音**
- `if (!S.sfx || document.hidden) return;`
- `AudioContext` は1つだけ作り、使い回す（`let sfxCtx`）。作るのは最初の1回だけで、押した瞬間（ユーザー操作の中）に作る。毎回 `resume()` を呼ぶ。
- 音：
  - 3音のアルペジオ：E5 659Hz → B5 988Hz → E6 1319Hz を、0 / 0.08 / 0.16 秒ずらして鳴らす。
  - 各音は、sine の基音に、×2.76 の sine（音量は基音の0.2）を重ねる（鈴の響き）。
  - 音量の形（エンベロープ）：0 → 12ms で 0.06（3音目は 0.04）→ `exponentialRampToValueAtTime(0.0008, +1.1s)`。
  - 1.2秒で `stop`。`onended` で disconnect する。
  - 全体に lowpass 3200Hz をかける。最大の音量は 0.06 程度にする（夜なので小さく）。
- `try/catch` で囲み、失敗しても何もしない。
- 通話用の `call.ctx` とは別のものにし、触らない。

**`kindle(x, y)`：光の輪が広がる（DOM＋CSS。動かすのは transform と opacity だけ）**
- `<div class="kindle" style="left:${x}px;top:${y}px"><b></b><i></i><i></i></div>` を body に足し、1400ms 後に消す。
- 火花：
  - `#fx` のキャンバスに、金 `255,210,122` と白の火花を22個足して `fxStart()` する。
  - 火花は上にふわっと昇る：`vx ±1.2`、`vy -1.2〜-3.2`、`g: -0.01`、`dr: 0.97`、`life: 50〜70`、`fade: 30`、`s: 1.6`。
  - `burst()` は振動が入って粒も多いので**使わない**。
- `matchMedia('(prefers-reduced-motion: reduce)').matches` のときは、火花を出さず、輪だけにする（CSS の既存の規則で輪もすぐ終わります）。

**`glowMe()`：地図の自分の灯を明るくする**
- `let litAt = 0` を足す。`glowMe()` では `litAt = Date.now()` にしてから、`meMarker` があれば次を行う。
  1. その要素に `lit` と `ping` のクラスを付ける。外して付け直すときは `void el.offsetWidth` を挟む。
  2. 2200ms 後にクラスを外す。
  3. `map.easeTo(Object.assign(VIEW(), { duration: 1000 }))` で、自分の灯を画面の中央に戻す。
- `placeMarkers()` で自分の marker を作るとき、`Date.now() - litAt < 4000` なら同じクラスを付ける（初回は地図の準備が後になるため）。

### B-3. `#stGo` の onclick を次の順にする
1. 空なら return。`$('#stGo').disabled = true`（2回押し防止。次に開いたときは `upd()` で元に戻ります）。
2. 保存は今のまま。振動を `V([20,40,60])` から、**やさしい「とくん」`V([12, 70, 24])`** に変える。
3. `stHero && stHero.setExpr('kirakira')`
   - そのために `openStatus` で `stHero = liveAv(f, S.color, 136, …)` として保存する。
4. `const r = $('#stFlame').getBoundingClientRect(); kindle(r.left + r.width / 2, r.top + r.height * 0.55); chime();`
   - アバターから光が広がるようにする。
5. `await sleep(420)`：ステータス画面の上で輪が広がるのを見せてから閉じる。
6. その後は今のまま：`#statusScr` を閉じる →（必須なら）`await enterHome()` → `updateMe()` → **`glowMe()`** → `addPts(10)` → toast。

### B-4. styles.css（`.mk.me .ring` の近くに足す）
```css
.kindle{position:fixed;z-index:169;width:0;height:0;pointer-events:none}
.kindle>*{position:absolute;left:-60px;top:-60px;width:120px;height:120px;border-radius:50%}
.kindle b{background:radial-gradient(closest-side,rgba(255,226,160,.85),rgba(255,190,90,.25) 60%,rgba(255,190,90,0));animation:kFlash .7s ease-out forwards}
.kindle i{border:2px solid rgba(255,214,130,.95);box-shadow:0 0 18px rgba(255,200,110,.6);animation:kRing 1s cubic-bezier(.2,.7,.2,1) forwards}
.kindle i+i{animation-delay:.16s;border-color:rgba(232,240,255,.8)}
@keyframes kFlash{0%{transform:scale(.3);opacity:0}25%{opacity:1}100%{transform:scale(1.8);opacity:0}}
@keyframes kRing{0%{transform:scale(.2);opacity:1}100%{transform:scale(4.2);opacity:0}}
.mk.me.lit::before{animation:litGlow 2s ease-out}
@keyframes litGlow{0%{transform:scale(.5);opacity:0}22%{transform:scale(2.6);opacity:1}100%{transform:scale(1);opacity:1}}
```
- `.mk::before`（471行目）にある既存の光の円を使い回す。
- `filter` はかけない（アバターのコマ送りと一緒に描き直しが走るため）。
- `.kindle` の z-index は `#fx`（170）・toast（180）より下にする。

### B の完成の条件
チェック係は Playwright で次の手順を行う。
1. `__T.openStatus(true)` を開く。
2. 入力欄に「テスト」と入れて `#stGo` を click する。
3. 押してから **150ms** 後と **1200ms** 後にスクショを撮る。

`navigator.vibrate` は、`page.addInitScript` で呼び出しを記録する関数に差し替えておく。WebAudio は `AudioContext.prototype.createOscillator` の呼び出し回数で確認する。

1. 150ms 後：ステータス画面のアバターを中心に、金と白銀の輪2本＋やわらかい光が広がっている。金の火花が上へ昇っている。アバターの表情がキラキラになっている。
2. 1200ms 後：ホームの地図で、自分の灯（50px）のまわりの光が大きく明るい（輪が通常より目立つ）。toast「あなたの灯がともりました」が出ている。
3. 振動 `[12,70,24]` が1回だけ記録されている。
4. `S.sfx = true` なら oscillator が6個（3音×2）作られている。マイページで「なし」にした後は0個。
5. 2回続けて押しても、演出は1回分だけ。
6. コンソールのエラーが0。地図のモックで `meMarker` がまだ無い初回でも、エラーにならない。

### B でやらないこと
- 音のファイル（mp3 など）を足さない。音は WebAudio の合成だけ。BGM も足さない。
- 振動を強くしたり長くしたりしない（合計100ms 程度まで）。
- 通知・「15分離れたら」・ストリークの仕組みには触れない（未決定の事項）。
- ワールドの World API は増やさない（ワールドの中での灯す演出は次回以降）。
- `burst()`・花火・流れ星など、既存のイベント演出は変えない。

---

## 最後に（創作役へ）
- `CLAUDE.md` に「第6弾」として、次の内容を短く書く。
  - 太陽はカメラの方角をゆっくり追いかける（俯瞰のときだけ）。
  - 空の物（惑星・空の輪）は `skyObjs` に分け、空のすぐ後に `TH.sky0` で薄くして描く。
  - 鳥・光の群れ `P.bird` は1回の描画。
  - 灯す演出：`kindle / chime / glowMe`、`S.sfx`。
  - MESH_FS の uniform は16のまま。
- `backlog.md`：
  - 「次の周で」の雲・輪・惑星・露出・太陽に [x] を付ける。
  - クジラのくすませは残す。
  - 機能の案の「灯したときの気持ちいい演出」に [x] を付ける。
  - 「ワールドの中での灯す演出（自分の灯が光る）」を新しく足す。

### Critical Files for Implementation
- /home/user/tomoshibi-app/world.js（`build()` の輪・タイル・雲・惑星・空の輪、`bakeCity()` のテラス、`THEMES` / `derive()`、`frame()` の描く順番・太陽の方角・鳥、`CLOUD_FS`、新しい `BIRD_VS/FS`）
- /home/user/tomoshibi-app/app.js（`defaults()`、`openStatus()`、`$('#stGo').onclick`、`placeMarkers()`、effects の段落に `kindle/chime/glowMe`、`renderMe()` の `#meSfx`）
- /home/user/tomoshibi-app/styles.css（`.kindle`、`.mk.me.lit`）
- /home/user/tomoshibi-app/index.html（マイページの「効果音」）
- /home/user/tomoshibi-app/team/tools/w.js（チェック用のスクショ）