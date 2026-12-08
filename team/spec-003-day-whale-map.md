# 指示書 spec-003（3周目）：昼のワールドの仕上げとクジラ ＋ 本物の光の地図

今回の対象は2件です。
- 【A】world.js（と team/tools/kindle.js）：昼の空を青く、太陽と雲がいつも画面に入るように、夕方の低い太陽、空の物を軽く描く、クジラを本物の地球の色に
- 【B】app.js（地図の部分）、team/tools：Mapbox GL JS v3.9.0 の Standard で、本物の太陽に合った立体的な地図にする

最後に次の作業もしてください。
- `sw.js` の版を1つ上げる（`tomoshibi-v18` → `v19`）。
- `CLAUDE.md` に「第7弾」の段落を足す。
- `team/log.md` と `team/backlog.md` を更新する。

いつも守ること：
- スマホ（Android、WebGL1）で軽く動くことを最優先にする。
- World の API（`init/start/stop/intro/flyTo/overview/focus/setTheme/setMe/setCounts/on`）と、テーマ名 `day/dusk/golden/night` は変えない。
- CLAUDE.md の「まだ決めていないこと」1〜7には触れない。
- 地図の決定は守る：建物は一軒ずつ見せない台地（`tm-mass`）、灯は日没から日の出まで、昼の地図は淡い色。

---

## 【A】ワールドの昼の仕上げとクジラ（world.js）

### A-0. uniform の上限（最初に読むこと）
- `MESH_FS` の uniform は16 vec4 で、上限いっぱいです。**今回は1つも足さない。** 宣言も ATMO も変えない。
- クジラの夜の灯は、すでにある `uAtm.x`（テーマの sunI。夜0.18、昼1.35）から作る。
- `SKY_FS` は上限に余裕があるので、`uHz` を vec3 から vec4 に広げてよい（下の A-1）。

### A-1. 昼の空を青くする（灰色をなくす）
**原因**
- 普段の俯瞰では、画面に映る空は地平線から約21°上まで（`d.y` で0〜0.36）しかありません。
- `SKY_FS` の `mix(uHor,uTop,pow(smoothstep(-0.02,0.55,d.y),0.8))` だと、その範囲の6割近くが `uHor`（`#DCE5F5`、灰色がかった白）になります。そのうえ `exp(-d.y*uHz.y)` のかすみが重なるため、空が灰色に見えます。

**変更**
1. `uHz` を `vec4` にし、w にグラデーションが上の色になりきる高さ（`gradTop`）を入れる。
   - SKY_FS：`smoothstep(-0.02,0.55,d.y)` → `smoothstep(-0.02,uHz.w,d.y)`
   - `derive()`：`T.hz = [t.tint, t.hazeK, night ? 1 : 0, t.gradTop || 0.55]`
   - frame の `gl.uniform3fv(p.u.uHz, …)` を `uniform4fv` に変える。
   - `mixV` は配列も補間するので、テーマの切り替えはそのままなめらかに変わります。
2. `THEMES.day` を次の値にする。
   - `top: '#2F6FE0'`
   - `hor: '#C9DCF3'`（白ではなく淡い空色のかすみにする）
   - `tint: 0.9`
   - `hazeK: 14`（地平線のかすみを細い帯にする）
   - `gradTop: 0.26`
   - dusk・golden・night には `gradTop` を書かない（0.55 のまま）。
3. 平原の明るさ（画面の下1/3の平均）を **0.72〜0.82** にする。
   - まず下の「測る道具」で今の値を測る。
   - 次の順で直し、1回直すごとに測る。
     1. `expo` を 0.72〜0.9 の範囲で動かす。
     2. それでも外れるときは、`gc` を `#E7E9F1` から ±`#101010` の範囲で動かす。
   - `hor` を青くすると、遠くの地面のかすみも少し青くなります。これは自然な空気遠近なのでそのままでよい。
4. **測る道具**：`team/tools/lum.js <png> <y0割合> <y1割合>` を作る。
   - Playwright のページで PNG を `<img>` に読み込み、2D canvas の `getImageData` で輝度 `(0.2126R+0.7152G+0.0722B)/255` の平均を出す。
   - チェックは `lum.js w-day.png 0.67 1.0` で行う。数値を出すだけの道具です。

### A-2. 昼もカメラが回り、太陽と雲が必ず画面に入る
**原因**
- 追いかけの速さが `exp(-dt*0.25)` のため、カメラの回転（0.05 rad/秒）に対して太陽が約0.2 rad 遅れます。
- `SUN_OFF -0.06` と合わせると、太陽の位置はカメラの向きから約 -0.26 rad です。縦長の画面は左右に約±0.29 rad しか見えないので、太陽は画面の端ぎりぎりか外に出ます。

**変更**
1. `frame()` の追いかけの速さを 0.25 → **1.5** にする（遅れは約0.03 rad になる）。
2. `SUN_OFF` を **0.12** にする。
   - 太陽が画面の横幅の約40%の位置（中心から片側）に来ること。
   - ハブやクジラの真後ろに重なるときは、符号を逆にするか、0.08〜0.16 の範囲で調整する。
3. テスト用に `World.__sun` を足す（ゲッター）。返す値は次のとおり。
   - `camPos + V3.norm(TH.L)*1000` を `project()` した画面の座標 `{x, y}`（W・H に対する割合）
   - `auto`
4. 雲：遠い雲12枚の方角はそのまま均等にする。どの向きを見ても、画面の上半分に3枚以上入ることをスクショで確かめる。
   - 足りないときは、遠い雲の `R` を `190+rnd()*150` → `200+rnd()*110` に変える（近づけて画面に入りやすくする）。
   - 枚数は16のまま。
5. 自動で回るのは `overview()` 中（`auto=true`）だけ、は変えない。
   - w.js の流れ（`enterWorld` → `intro` → `overview`）では、昼でも `auto` が true のままであることを `World.__sun.auto` で確かめる。

### A-3. 夕方の太陽を地平線のすぐ上へ
1. `THEMES.dusk.sun` を `[-0.5, 0.06, -0.86]`（約3.5°）、`THEMES.golden.sun` を `[-0.5, 0.04, -0.86]`（約2.3°）にする。
2. 地平線を囲む光のデータ帯（`band`、上端は y=17、半径900）は、カメラから見て約 -3° にあります。なので円盤は帯の上に見えるはずです。
   - 遠くの塔や町に円盤が隠れるときは、SUN_OFF を ±0.04 動かして、隠れない方角にする。
3. 太陽が低いと地面への光が弱くなります。dusk の平原が暗すぎる場合（明るさ0.45未満）は、dusk の `sunI` を 1.3 → 1.45 にして補う。

### A-4. 空の物（惑星・空の輪）の描き方を軽くする
**今の作り**
- 惑星と空の輪を描くたびに、深度テストと深度の書き込みを入れています。
- 描いたあとに `gl.clear(gl.DEPTH_BUFFER_BIT)` を呼んでいます。画面全体をもう1回消すので、スマホでは無駄です。

**変更**
1. 深度テスト・深度の書き込み・`gl.clear(DEPTH)` をやめる。
2. 惑星の球だけ `gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK)` で裏面を描かない（球は凸なので、深度がなくても正しく見えます）。
   - 輪の部分では CULL_FACE を切る。
   - 描き終えたら CULL_FACE を切る。
3. lathe の面の向きが逆で、球が消えたり裏返ったりして見えるときは `gl.FRONT` にする。夜のスクショで確かめること。
4. 物の中心を `M4.xf(VP, p)` で投影し、画面の外（半径ぶんの余裕をとっても外）なら描かない。
5. 完成の目安：夜の描画数（`World.__n`）が前回と同じか、それより少ない。

### A-5. クジラの色を本物の地球に（パステルのおもちゃっぽさをなくす）
形・大きさ・泳ぎ方・`uWave` は変えません。変えるのは `MESH_FS` の `if(uEarth>0.5){…}` の中の定数と計算、`build()` のクジラまわりの値だけです。色はリニアで、`GL('#…')` を使って書く。

**MESH_FS の earth の中**
1. **海**
   - 深い青 `GL('#0B2545')` から浅い海 `GL('#1F5C8A')` へ。今の `up` による上下のグラデーションはそのまま使う。
   - 海の部分は `r=0.28`（少しつやを出す。太陽のハイライトが乗る）。
2. **陸**
   - `n2v=n3(q*4.3)` で土 `GL('#8A7650')`・乾いた草原 `GL('#7A7A48')`・森 `GL('#3E5A2C')` を混ぜる。
   - `n` が高いところ（`smoothstep(0.66,0.74,n)`）は岩肌 `GL('#9A8E7C')` にする。
   - 陸の部分は `r=0.85`。
   - 今のラベンダー白 `vec3(0.6,0.68,0.96)`／`vec3(0.92,0.95,1.0)` は消す。
3. **雲**
   - `float cw=smoothstep(0.58,0.8,n3(q*2.2+vec3(uTime*0.03,0.0,0.0))*0.6+n3(q*5.1)*0.4);`
   - `base=mix(base,GL('#E9ECEF'),cw*0.75);`、雲のところは `r` を 0.9 に寄せる。
   - n3 を2回使うだけにする（fb3 は使わない）。
4. **お腹（belly）**
   - 本物のクジラのお腹のような、灰色がかった淡い青 `GL('#AEB8C4')` にする。
   - 溝（うね）は `GL('#7C8794')` で、今の `gr` の模様を使う。
5. **`base*=base` を消す**
   - 上の色はすべて `GL()` でリニアになっているので、二重に暗くならないようにするためです。
6. **夜だけ都市の灯**
   - `float nk=1.0-smoothstep(0.3,0.9,uAtm.x);`（夜は1、昼・夕方・golden は0。テーマの切り替えでなめらかに変わる）
   - 灯のマスは `q*24.0`、しきい値 `0.8`。陸だけに出し、雲の下とお腹には出さない（`*(1.0-cw)`）。
   - 色はナトリウム灯 `vec3(1.0,0.62,0.28)`、強さは `0.9*nk`。瞬きは今の sin を半分の幅にする。
7. **ふちの光**
   - `earth*f*vec3(0.2,0.42,1.0)*0.9` を `earth*pow(1.0-NdV,4.0)*vec3(0.25,0.45,0.9)*0.35` にする（薄い大気の青い縁）。

**build() のクジラまわり**
- W の既定値：`rim 0.5 → 0.25`
- 目のハイライト：`em 1 → 0.6`
- クジラの glow：`#7C8CFF, a 0.4` → `#9FB4D8, a 0.16`
- まわりの粒（aura）の色：`#C9BEF5`（ラベンダー）を `#E8F0FF` に変える。

### A-6. kindle.js で表情の変化を確かめられるように（team/tools/kindle.js）
- 今の `expr` は `.ava-p` の className なので、表情は区別できません。
- 表情は、`#stFlame .ava-p > i` の `style.backgroundImage`（`…-p-hatena.webp` → `…-p-kirakira.webp`）で区別できます。
- 押す前と押して150ms後に、ファイル名の中の表情名（`/-p-(\w+)\.webp/`）を取り出し、`{exprBefore, exprAt150, exprChanged}` を出力する。
- 完成の条件：`exprBefore:'hatena'`、`exprAt150:'kirakira'`、`exprChanged:true`。

### A の完成の条件（`node team/tools/w.js <repo> <out> night,day,dusk,golden 1`）
1. **昼**
   - 空の上の方がはっきり青い（灰色ではない）。
   - 地平線のかすみは細い帯で、淡い空色。
   - 雲が3枚以上、青い空の上に見える。
   - `World.__sun` が x 0.1〜0.9、y 0.05〜0.45、`auto:true`。
   - `lum.js w-day.png 0.67 1.0` が **0.72〜0.82**。
2. **dusk・golden**：橙の太陽の円盤が、地平線（光の帯）のすぐ上に見える。
3. **夜**
   - 惑星はいままでどおりに見える（裏返りや欠けがない）。
   - `gl.clear(DEPTH)` がコードからなくなっている。
4. **クジラ**
   - 昼：深い青の海、土と緑の陸、白い雲、海に小さなつや。ラベンダーやパステルの部分がない。
   - 夜：陸に小さな橙の灯の点がまばらに見える。昼には灯がない。
5. **重さ**
   - コンソールのエラーが0。
   - `World.__n` が前回と同じか、それより少ない。
   - `World.fps` が前回と同じくらい。
   - `der`（凹凸の拡張）が無い場合でもシェーダーがコンパイルできる。
6. **kindle.js**：`exprChanged:true`。

### A でやらないこと
- MESH_FS に uniform を足さない。ポストプロセス、新しいテクスチャ、フレームバッファは作らない。
- クジラの形・泳ぎ方・大きさは変えない。テクスチャ画像も使わない。
- 雲の枚数を増やさない（16のまま）。
- 夜のテーマの紺と紫、星は変えない。

---

## 【B】本物の光の地図（app.js の地図の部分）

### B-0. 判断：GL JS は v3.9.0 のまま。水と緑と地面の色合いは自前のレイヤーで塗る
**理由**
- オーナーの要望は「v3.9.0 の Standard の機能で」です。
- 版を上げた場合の見た目と動きの変化は、この環境では確かめられません（api.mapbox.com が見えない）。オーナーのスマホで初めて壊れていると分かる危険があります。
- `colorWater` / `colorGreenspace`（おそらく `colorLand` も）は v3.11.1 からの config なので、v3.9.0 では効いていない可能性が高いです（research 39）。そこで、自前のレイヤーで確実に塗ります。
- `mapColors()` の config の指定は消さずに残す。効かない版でも無害で、将来版を上げたときにそのまま効きます。

**backlog に足すこと**
- 「GL JS を v3.11 以上に上げる（`index.html` の CSS と JS の CDN の版を両方、`sw.js` の版も上げる）。オーナーのスマホで前後を見比べてから」を案として足す。

**今回は使わないもの**
- `measure-light`（research 40）：v3.0 から使えるが、明るさの値がモックでは確かめられないので見送る。夜・昼の切り替えは、今までどおり tone から作る値 `k` で行う（テストできる）。
- clip レイヤー（42）・雨（41）・heatmap（49）・ランドマーク（50）：backlog の案に残す。

### B-1. 本物の太陽の方位を計算する
1. `sunElev` の計算を `sunPos(ms, lat, lng)` に広げ、`{el, az}` を返す。`sunElev` は `sunPos(...).el` を返す薄い関数として残す。
   - 方位（北から時計回りの度、0〜360）：

```js
const az = (Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(lat * RAD) - Math.sin(lat * RAD) * Math.cos(ha)) / RAD + 360) % 360;
```

   - `ha` は今の式の値をそのまま使う（atan2 なので、正規化しなくてよい）。
2. `const sunAzNow = () => { const [lng, lat] = here(); return sunPos(Date.now(), lat, lng).az; };`
3. 確かめる値（東京 139.77, 35.68）：
   - 2026-12-21 12:00 JST：az 180±4、el 31±2
   - 同じ日の 16:20 JST：az 238±6、el 0±2

### B-2. lightPreset を tone() に正しく対応させる（`preset()`）
| tone | lightPreset |
|---|---|
| day | `day` |
| dawn | `dawn` |
| dusk | `dusk` |
| blue | 太陽の高さが -4° 以上なら、昇っているときは `dawn`、沈むときは `dusk`。-4° 未満なら `night`（ブルーアワーの後半はもう暗いため） |
| night | `night` |

- マイページで「いつも夜」「いつも昼」を選んでいるときは、今のまま `night` / `day`。
- テスト用に `let toneX = null` を足し、`tone()` の最初で `if (toneX) return toneX;` とする。
  - `__T.setTone = t => { toneX = t; lastMapKey = ''; applyTheme(); }` を足す（本番では null のまま）。
  - blue のときに `preset()` が使う太陽の高さも、`toneX === 'blue'` なら -6 として扱う（テストで night になる）。

### B-3. 時間帯の色のまとめ（`MAPT[tone]`、表を1つにする）
app.js に定数 `MAPT` を作り、`styleMap()` はこの表から値を取るだけにする。

| tone | k（光） | tint の色／不透明度 | water | green の色／不透明度 | hill の影／明かり／アクセント／強さ | fog: color / high / space / blend / stars / range |
|---|---|---|---|---|---|---|
| day | 0 | `#FFFFFF`／0 | `#9CC6EC` | `#CFE6CF`／0.5 | `#7D8AA8`／`#FFFFFF`／`#B9C2DA`／0.5 | `#D6E6F8` / `#4F8FE6` / `#9EC4F2` / 0.08 / 0 / [1,12] |
| dawn | 0.25 | `#2A2E6A`／0.12 | `#7FA6D6` | `#9DB596`／0.35 | `#4A3A6A`／`#FFD9B8`／`#7A6A9A`／0.7 | `#F2D3C8` / `#8A9BE0` / `#3B4A9A` / 0.18 / 0.1 / [0.8,10] |
| dusk | 0.4 | `#2A2E6A`／0.18 | `#6E88C8` | `#8FA38A`／0.3 | `#3A2A5A`／`#FFC9A0`／`#6A5A8A`／0.7 | `#F0B8A0` / `#6A5BC0` / `#1E1E5C` / 0.2 / 0.2 / [0.8,9] |
| blue | 0.75 | `#141A44`／0.3 | `#1B3A78` | `#1E2E52`／0.45 | `#060A24`／`#4A54A0`／`#18204E`／0.55 | `#4A5A9E` / `#22307A` / `#0C1236` / 0.18 / 0.45 / [0.8,9] |
| night | 1 | `#0E1438`／0.4 | `#0E2E6A` | `#1A2A4A`／0.5 | `#04061A`／`#3E4686`／`#141A44`／0.45 | `#1A1E4A` / `#0E1438` / `#050818` / 0.12 / 0.75 / [0.8,9] |

- 夜の水は「陸より暗いが、色ははっきりした青」で、陸より一段沈ませる（research 44）。
- hillshade の光の向き：`hillshade-illumination-anchor: 'map'`（北が基準）にする。
  - day・dawn・dusk・blue は `sunAzNow()` を5°単位に丸めた値。
  - night は 315（月の代わり。起伏がいちばん読みやすい向き）。

### B-4. addMapLayers() に足すもの・変えるもの
足す順番が、そのまま重なりの順番になります（すべて slot `bottom` で、`tm-hill` より前に足す）。

1. **`tm-tint`**（type `background`、slot `bottom`）
   - 夜は地面を紺に寄せる（colorLand が効かない版の代わり）。
   - `background-color`・`background-opacity` は MAPT の tint の値。
2. **`tm-water`**（type `fill`、`source-layer: 'water'`）
   - `fill-color` は MAPT の water。
   - `fill-emissive-strength: 0.6*k`（夜に lightPreset が水を真っ黒にしないようにする）。
3. **`tm-green`**（type `fill`、`source-layer: 'landuse'`）
   - filter：`['match',['get','class'],['park','grass','wood','pitch','cemetery','scrub'],true,false]`
   - 色と不透明度は MAPT の green。
4. **`tm-hill`** は今のまま足し、paint に `'hillshade-illumination-anchor': 'map'` を足す。

**水面の表現：`tm-water-shore`**（line、`source-layer: 'water'`、slot `middle`、今の `tm-water-glow` の前）
- 岸の内側に、浅瀬の明るい帯を引く。
- 定数 `SHORE = 1` を作り、`line-offset: ['interpolate',['linear'],['zoom'],12,0.5*SHORE,15,2*SHORE,18,5*SHORE]`。
- `line-width` は Z(1,4,10)、`line-blur` は Z(1,3,8)。
- 色：昼 `#CFE7FA`、夜 `#2E5FA8`。不透明度 0.5。`line-emissive-strength: 1`。
- 帯が陸の側に出ていたら、`SHORE = -1` にする（オーナーのスマホで確かめる。指示書の最後の確認リストに入れる）。

**`tm-water-glow`**（岸の細い光）
- 幅を Z(0.8,2,5)、`line-blur` を Z(0.8,2,4) に細くする。
- 不透明度の基準は 0.55。

**道の光のメリハリ**（`tm-road-glow`／`tm-road-core`／`tm-road-dots`）
- 道の種類ごとに3段階にする。`match` を `['zoom']` の interpolate の出力の中に入れる。

| 段 | 道の種類 | glow の幅 | glow の色 | glow の不透明度 | core の幅 | core の色 | core の不透明度 |
|---|---|---|---|---|---|---|---|
| 大 | motorway, trunk | Z(3,10,28) | `#FFB65A` | 0.55 | Z(0.8,2,4.5) | `#FFE3A8` | 0.95 |
| 中 | primary, secondary | Z(2,7,20) | `#FFAE4A` | 0.42 | Z(0.5,1.4,3.2) | `#FFD58A` | 0.85 |
| 小 | tertiary, street, street_limited | Z(0,3,10) | `#E59A50` | 0.18 | Z(0.2,0.6,1.6) | `#D9B47A` | 0.45 |

- 不透明度は `['*', k, ['match', …]]` の形にする。
- 光の点（`tm-road-dots`）は motorway と trunk だけにする（大きな道だけが光の糸になる）。
- 夜の `tm-mass` の色は今のままでよい。dawn・dusk は `['interpolate',…,0,'#5A4E7E',26,'#8E7EA8']` にする（夕焼けの色の台地）。
- `flood-light-intensity` と `emissive-strength` は今のまま `k` を掛ける。

### B-5. styleMap() を MAPT から作り、変わらないときは何もしない
- `applyTheme()` は毎分呼ばれます。そのたびに `setConfigProperty`・`setPaintProperty` の十数本・`setFog` を呼ぶと、スマホでは無駄に描き直しが起きます。
- そこで `const key = tone() + '|' + hillDir + '|' + is3d();` を作り、`lastMapKey` と同じなら return する。
- `setConfigProperty('basemap','lightPreset',…)` も、値が変わったときだけ呼ぶ（`initMap` と `style.load` の中の呼び出しも同じ関数にまとめる）。
- hillshade の向きは5°単位に丸めてあるので、変わるのは数十分に1回程度です。

### B-6. 3D のカメラ
1. `VIEW()` の3D：`zoom 15.2`、`pitch 62`。
   - `bearing`：tone が dawn・dusk・blue のときは、太陽の方位を10°単位に丸めた値（夕焼けとかすみの方を向く）。それ以外は今の -18。
   - bearing は VIEW を使うとき（最初の表示、2D/3D の切り替え、`glowMe`）だけ決まる。毎分カメラが動くことはない。
2. 最初の1回だけの演出（地図の `load` の後、3D のとき）
   - `pitch 0、zoom 13.8` から `easeTo(VIEW(), duration 2200)` で、地図に降りてくる。
   - `prefers-reduced-motion` のとき、2D のとき、ワールドから戻ったときはしない。
   - 初期化は `Object.assign({}, VIEW(), {pitch:0, zoom:13.8})` で始める。
3. 地図がずっと回り続ける演出は**しない**（毎フレームの描き直しになり、電池を食うため）。

### B-7. 確認の道具（創作役が作る）
**1. `team/tools/mapmock.js` を広げる**
- `setPaintProperty(id,k,v)` → `_l[id].paint[k]=v`
- `setLayoutProperty` も同じように保存する。
- `setFog(o)` → `this._fog=o`
- `setConfigProperty(s,k,v)` → `this._cfg[k]=v`
- `easeTo(o)` → `this._ease=o`
- `window.__map=this`
- 既存の関数の名前は変えない。

**2. `team/tools/mapcheck.js <repo> <spec のパス>` を新しく作る**
- 使い方の例：`/tmp/claude-0/s/799153361210/scratchpad/spec/node_modules/@mapbox/mapbox-gl-style-spec`
- 手順：
  1. アプリをモックの地図で開き、`enterHome()` する。
  2. `__T.setTone` で day / dawn / dusk / blue / night を順に切り替える。
  3. それぞれで `__map._l`、`_fog`、`_cfg` を取り出す。
  4. `{version:8, sources:{tm-dem, tm-streets, tm-me}, fog, layers}` を組み立てて `validate()` する。
  5. 使った paint・layout のプロパティ全部について、spec の `sdk-support['basic functionality'].js` が **3.9.0 以下**であることを確かめる（spec が v14.36 で GL JS より新しいため）。`experimental` は警告として出すだけでよい。
  6. `lightPreset` が `day/dawn/dusk/night` のどれかであることを確かめる。
- 出力：tone ごとの `{preset, hillDir, errors:[]}`。
- 例：`line-blend-mode` は 3.21 からなので使えない。

### B の完成の条件
1. `node team/tools/mapcheck.js …`：5つの時間帯すべてで errors が0。v3.9.0 より新しいプロパティが0。
2. preset の対応：day→day、dawn→dawn、dusk→dusk、blue→night（テストの -6° の場合）、night→night。
3. `sunPos` が B-1 の確かめる値に合う（node で関数だけ取り出してもよいし、`__T` に出してもよい）。
4. `shot3.js` と `kindle.js` で、コンソールのエラーが0。
5. 同じ tone で `applyTheme()` を2回呼んでも、2回目は `setPaintProperty` が0回（モックで数える）。
6. 2D/3D の切り替え、ワールドへの出入りで、エラーが出ない。

**オーナーにスマホで確かめてもらうこと（log.md に書く）**
- 昼：淡い色で、水は空色、山の影が本物の太陽と反対側に落ちる。
- 夕方：ピーチ色のかすみの地平線と、西日の当たる山肌。
- 夜：紺の地面に、陸より暗い青の水。岸が細く光る。大きな道ほど明るい金。
- 岸の浅瀬の帯が水の内側に出ているか（外側なら `SHORE=-1`）。
- 最初に地図へ降りてくる動きが重くないか。

### B でやらないこと
- GL JS の版を上げない（backlog に案として書く）。
- `setLights`（Standard の lightPreset の光を壊すため）、影（cast-shadows）、雨と雪、clip、heatmap、sky レイヤー、`show3dObjects`・ランドマークは使わない。
- 建物を一軒ずつ見せない。灯（マーカー）の出る時間のルールは変えない。
- 水面を動かすアニメーション（毎フレームの描き直し）は作らない。

---

## 最後に（創作役へ）
**CLAUDE.md の「第7弾」に書くこと**
- 昼の空：`gradTop` と青いかすみ。
- 太陽の追いかけ：速さ1.5、`SUN_OFF`、`World.__sun`。
- 空の物は CULL_FACE で描き、深度を使わない。
- クジラは本物の地球の色で、夜だけ都市の灯（`uAtm.x` から作る）。
- 地図：v3.9.0 のまま自前の `tm-tint/tm-water/tm-green/tm-water-shore`、`MAPT` の表、`sunPos` の方位で hillshade（anchor は map）、preset の対応、styleMap は値が変わったときだけ、最初に降りてくるカメラ。
- `MESH_FS` の uniform は16のまま。

**backlog.md**
- 「次の周で（2周目のチェック係より）」の5件と「クジラのくすませ」に [x] を付ける。
- 「地図のリアル感と立体感」に [x] を付ける（オーナーの確認待ちと書き添える）。
- 新しく案として足す：GL JS を v3.11 以上へ、`measure-light`、clip で400mの円の中の文字を消す、雨の地図、引いたときの灯の heatmap、ランドマーク（オーナーの確認が必要）。

### Critical Files for Implementation
- /home/user/tomoshibi-app/world.js（`THEMES`/`derive()`、`SKY_FS` の `uHz`、`frame()` の太陽の追いかけと空の物の描き方、`MESH_FS` の earth、`build()` のクジラ）
- /home/user/tomoshibi-app/app.js（`sunElev`→`sunPos`、`tone`/`preset`、`initMap`、`mapColors`、`addMapLayers`、`styleMap`、`VIEW`、`MAPT`）
- /home/user/tomoshibi-app/team/tools/mapmock.js と、新しく作る /home/user/tomoshibi-app/team/tools/mapcheck.js
- /home/user/tomoshibi-app/team/tools/kindle.js、/home/user/tomoshibi-app/team/tools/w.js（と新しく作る lum.js）
- /home/user/tomoshibi-app/sw.js、/home/user/tomoshibi-app/CLAUDE.md、/home/user/tomoshibi-app/team/backlog.md