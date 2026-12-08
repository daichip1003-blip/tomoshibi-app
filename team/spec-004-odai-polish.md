# 指示書 spec-004（4周目）：毎晩のちいさなお題 ＋ 3周目の直し3件

保存先の案：`team/spec-004-odai-polish.md`

今回の対象は2件です。
- 【A】新しい機能「今夜のお題」。夜ごとに変わる一言のお題がステータス入力の上とホームにやさしく出て、答えるとそのまま灯せる。答えはマイページの「夜のことば」にたまる。
- 【B】3周目のチェック係から来た直し3件。
  - B-1：夜の惑星の輪が、左右の切れ端に見える
  - B-2：ホームの「約400m」の文字が吹き出しと重なる
  - B-3：昼のワールドで、広場カードが暗い紺のまま

最後に次の作業もしてください。
- `sw.js` の版を1つ上げる（`tomoshibi-v19` → `v20`）。
- `CLAUDE.md` に「第8弾」の段落を足す。
- `team/log.md` と `team/backlog.md` を更新する。

いつも守ること：
- スマホ（Android、WebGL1）で軽く動くことを最優先にする。
  - 新しい rAF ループやタイマーは作らない。
  - アニメーションは transform と opacity だけで作る。
- `MESH_FS` の uniform は16 vec4 で上限いっぱい。**1つも足さない**（B-1 は JS 側と頂点の行列だけで直す）。
- World の API（`init/start/stop/intro/flyTo/overview/focus/setTheme/setMe/setCounts/on`）と、テーマ名 `day/dusk/golden/night` は変えない。
- CLAUDE.md の「まだ決めていないこと」1〜7には触れない。
  - お題はプッシュ通知を送らない（3：通知の性格）。
  - 「15分離れたら」の動き（6）は変えない。
  - 連続日数（ストリーク）にもつなげない。
- デザインは CLAUDE.md の Soft UI に合わせる。
  - 押すボタンはプラムの丸いピル。面・ピルは白いすりガラス（`--milk`/`--milkE`/`--soft`）。選択状態は白いピル。
  - 夜は紺・紫、差し色は金。
  - **AIっぽくしない**：絵文字は使わない。キラキラ・グラデーション文字・虹色の光も使わない。
  - 上質さは、文字組み（Zen Maru Gothic、`palt`）、余白、細い線のアイコン、ゆっくりした呼吸の動きで出す。

---

## 【A】今夜のお題（data.js / app.js / index.html / styles.css）

### A-0. 判断：「お題」だけにする。流れ星は今回やらない
**理由**
- お題は「開く理由」と「答えるだけで灯せる」をいっしょに作れます（research 17・19・28：Duolingo の続けたくなる仕組み、BeReal の同じ時刻の一体感、Finch の責めない作り）。
- DOM と localStorage だけで作れるので軽いです。
- 流れ星はワールドやホームで描き直しが増えるので、別の周で行います。backlog に残す。

**やさしさのルール**
- 答えなくても何も起きない。
- 数字を赤くしない。「何夜連続」も出さない。
- ポイントも足さない（競わない）。
- ホームのピルは「1晩に1回だけ」出し、一度開いたら、答えても答えなくてもその夜はもう出さない。

### A-1. data.js：お題を48個（`TD.ODAI`）
**形と長さ**
- 形は `[お題, 答えの例1, 答えの例2]`。
- お題は **26文字以内**、答えの例は **20文字以内**（`#stIn` の maxlength が20のため）。
- 個数は **48** にする（下の A-2 の「17を掛ける」と互いに素であること。48 なら、同じお題が2夜続かず、48夜ですべてが1回ずつ出る）。

**文の決まり**
- 場所・本名・持ち物の値段など、個人が分かることを聞かない。
- 「がんばった？」のように責める聞き方をしない。
- 「今夜」「いま」の夜のことばで書く。
- ブランド名を入れない。

**そのまま使ってよい48個**（直すなら、上の決まりを守る）

```js
ODAI: [
  ['今夜の空は、どんな色？', '紺色で星がふたつ', 'くもりで月がにじむ'],
  ['いま、手のとどくところにある飲みもの', 'あったかい麦茶', '冷めたコーヒー'],
  ['今日いちばん、ほっとした瞬間', '湯船につかったとき', '帰り道の夕焼け'],
  ['いま、聞こえている音は？', '冷蔵庫のぶーん', '遠くの電車'],
  ['今夜のおともの音楽', 'ローファイを小さく', '雨音だけ'],
  ['あしたの自分に、ひとこと', 'ゆっくりでいいよ', '朝ごはん食べてね'],
  ['今日の「ちいさなできた」', '洗濯物をたたんだ', 'メールを1通返した'],
  ['いま、どんな格好でいる？', 'ふとんでごろん', 'ソファで丸まってる'],
  ['今夜の気持ちを、色で言うと？', 'うすいラベンダー', 'あったかい橙'],
  ['最近うれしかった、ちいさなこと', 'パンがうまく焼けた', '猫と目が合った'],
  ['窓の外、なにが見える？', '街灯がひとつ', '真っ暗でしずか'],
  ['今日食べたもので、いちばん好きだったもの', '鮭のおにぎり', 'コンビニのプリン'],
  ['寝る前に、かならずすること', '白湯をのむ', 'アラームを3つ'],
  ['いま、手の中にあるもの', 'スマホとみかん', 'ペンとノート'],
  ['今夜の気分を、天気で言うと？', 'くもりのち晴れ', 'しずかな小雨'],
  ['行ってみたい、夜の場所', 'オーロラの見える町', '屋上のプラネタリウム'],
  ['いま、いちばん会いたいもの', '実家の犬', '冬の海'],
  ['今日、だれかにありがとうを言えた？', '店員さんに言えた', 'まだ。明日言う'],
  ['部屋のなかで、いちばん好きな明かり', '机のスタンド', '窓からの月明かり'],
  ['眠れない夜に、思い出すこと', '子どものころの夏休み', '好きな映画の場面'],
  ['今夜のおやつ', 'チョコひとかけ', 'ホットミルク'],
  ['あしたの朝、楽しみなこと', '新しいパン', '晴れの予報'],
  ['今週の自分に、ごほうびをあげるなら', 'いい入浴剤', '昼まで寝る'],
  ['いま、そばにいるのは？', 'くまのぬいぐるみ', '寝ている家族'],
  ['ふと浮かんだ、なつかしい匂い', '金木犀', '図書室の本'],
  ['今日見た、いちばんきれいなもの', '水たまりの空', '信号待ちの夕日'],
  ['いま、読んでいるもの・見ているもの', '推しの配信', '読みかけの小説'],
  ['夜ふかしの理由を、ひとことで', 'ドラマが止まらない', 'なんとなく'],
  ['今日の自分に、やさしく点数をつけると？', '80点、えらい', 'いるだけで100点'],
  ['いま、あったかい？ つめたい？', '足だけつめたい', '毛布でぬくぬく'],
  ['今夜、星はいくつ見える？', '3つくらい', '雲で見えない'],
  ['最近、はじめたこと', '朝の散歩', '日記を一行'],
  ['子どものころ好きだった、夜のこと', '庭の花火', 'こっそり読む漫画'],
  ['いまの気持ちを、ひとつのことばで', 'まあまあ', 'ふわふわ'],
  ['好きな夜の過ごし方', '長風呂', 'ラジオを聞く'],
  ['今日、ちょっと笑ったこと', 'くしゃみが3連続', '猫の寝相'],
  ['あした晴れたら、なにをする？', '布団を干す', '遠回りして帰る'],
  ['いま、飲みたいもの', 'ココア', 'レモンの炭酸'],
  ['今夜の月は、見えた？', '細い月が見えた', 'まだ見てない'],
  ['この一年で、覚えている夜', '大みそかの鐘', '停電の夜'],
  ['灯の子に、今夜させたいこと', '星を数えてほしい', 'いっしょにお茶'],
  ['遠くのだれかに、送りたいことば', '元気でね', 'また会おう'],
  ['今日見つけた、ちいさなもの', '光る自販機', '月の形の雲'],
  ['ねむくなる、魔法のことば', 'おふとん', 'まあいっか'],
  ['今夜のBGMを選ぶなら', '波の音', '焚き火の音'],
  ['最近、だれかにやさしくされたこと', '席をゆずってもらった', 'すぐ返事がきた'],
  ['夜にだけ考えること', '宇宙の広さ', '来週の予定'],
  ['いまの部屋、どのくらいの温度？', 'ちょうどいい', 'ちょっと寒い'],
],
```

### A-2. app.js：今夜のお題を決める（端末の地域の時刻。同じ地域の人は同じお題）
**夜の番号**
- 昼の12時で切り替える。夜は日付をまたぐので、「12時間前の日付」をその夜の番号にする。
- 時計（`tickClock`）と同じく、端末の地域の時刻を使う（JST 固定にしない）。

```js
// 今夜のお題：12時に切り替わる「夜の番号」と、48個を17ずつ進めて決める（2夜続けて同じにならない）
const nightNum = (ms = Date.now()) => { const d = new Date(ms - 12 * 3600e3); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
const odaiAt = (ms = Date.now()) => { const n = nightNum(ms), N = D.ODAI.length, i = ((n * 17) % N + N) % N, o = D.ODAI[i]; return { n, i, q: o[0], eg: o.slice(1) }; };
```

**保存するもの**
- `defaults()` に `odaiLog: []` を足す。
- ほかは使うときに作る。

| キー | 中身 |
|---|---|
| `S.odai` | `{ n, a }`：今夜答えたか |
| `S.odaiLog` | `[{ n, q, a }]`：新しい順、最大30件。同じ `n` は上書き |
| `S.odaiSeen` | `n`：ホームのピルを開いた夜 |

**テスト用**
- `window.__T` に `nightNum`, `odaiAt`, `renderOdai: i => …（カードを i 番のお題で描く。確かめ用）` を足す。

### A-3. ステータス入力の上の「お題カード」（`#statusScr`）
**index.html**
- `.cr-sub` の段落と `<label class="field">` のあいだに `<button class="odai" id="stOdai" type="button"></button>` を足す。

**app.js**
1. `openStatus(required, opt = {})` に変える。既存の呼び出しはそのままでよい。
2. 新しく `let odaiOn = false;` を作る。`openStatus` の中で `odaiOn = !!opt.odai` にし、`renderOdai()` を呼ぶ。
3. `renderOdai(i)` の中身：
   - 今夜のお題 `o = i === undefined ? odaiAt() : 決め打ち` を作る。
   - `done = S.odai && S.odai.n === o.n` を見る。
   - `#stOdai` の innerHTML：
     - `<i class="od-ic">${ic(done ? 'check' : 'moon')}</i>`
     - `<span class="od-t"><small>${done ? '今夜のお題 ・ こたえた夜' : '今夜のお題'}</small><b>${esc(o.q)}</b></span>`
     - `<span class="od-go">${odaiOn ? 'えらび中' : 'こたえる'}</span>`
   - `.on` は `odaiOn` に合わせて付け外しする。
4. カードを押すと `odaiOn` を反転し、`V(8)` で振動、`renderOdai()` と `fillChips()` を呼ぶ。お題モードになったら `#stIn` にフォーカスする。
5. `fillChips()`（今のチップ作りを関数に出す）
   - `odaiOn` のときは `[...o.eg, ...D.SUGGEST.slice(0, 4)]`、そうでなければ今までの `D.SUGGEST`。
   - placeholder：お題モードでは `例：${o.eg[0]}`、そうでなければ `例：夜勤明けのコーヒー`。
   - 押したときの動き（入力欄に入れて `upd()`）は今と同じ。
6. `#stGo` を押したとき、`odaiOn` なら次の処理をする。それ以外の演出（とくん・光の輪・鈴の音・`glowMe`）は今のまま。
   - `const o = odaiAt(); S.odai = { n: o.n, a: v }; S.odaiLog = [{ n: o.n, q: o.q, a: v }, ...(S.odaiLog || []).filter(x => x.n !== o.n)].slice(0, 30); S.odaiSeen = o.n;`
   - toast を `今夜のことばで、灯がともりました` に変える。
   - 閉じたあとに `odaiOn = false`、`updOdaiPill()` を呼ぶ。
   - 自分の地図の吹き出しには、答え（=`S.status`）がそのまま出る。
7. 画面の高さが足りないとき（`max-height: 720px`）は、`#statusScr .cr-sub` を隠す。お題カードの分の高さを空けるためです。

### A-4. ホームの「今夜のお題」ピル（`#home`、1晩に1回だけ）
**index.html**
- `.hud-side` の後に次を足す。

```html
<button class="odai-pill" id="odaiPill"><i class="od-dot"></i><span>今夜のお題</span><b id="odaiQ"></b></button>
```

**`updOdaiPill()` を作る**
- 出す条件（すべて満たすとき `.on`）：
  - `homeReady`
  - `tone() !== 'day'`（夜のアプリなので、昼は出さない）
  - `S.odaiSeen !== n`
  - 今夜まだ答えていない
- `#odaiQ` にお題の文を入れる（1行、長いと「…」）。
- 呼ぶ場所：`applyTheme()` の最後（毎分）、`enterHome()` で地図を作った後（`setTimeout(updOdaiPill, 1200)`。地図が出てから少し遅れてふわっと出す）、答えた後。

**押したとき**
- `S.odaiSeen = n; save(); updOdaiPill(); openStatus(false, { odai: true });`
- 開いたら、答えなくてもその夜はもう出さない（責めない）。

**ほかの画面との関係**
- ワールド・ページ・シートの上では出ない。`#home` の中にあるので自然にそうなります。

### A-5. マイページ「夜のことば」
**index.html**
- `#meBub` の後に次を足す。

```html
<div class="label">夜のことば<span class="lbl-r" id="meOdaiN"></span></div><div class="odai-log" id="meOdai"></div>
```

**`renderMe()` で描くもの**
- 新しい順に最大5件。1行の中身：
  - 左：日付 `12/8`（`new Date(n*864e5)` の UTC の月と日、小さく #8A93BE）
  - 中：お題（11px、`--sub`）と、答え（15px、900、`--ink`）
- `#meOdaiN`：1件以上あるときだけ `これまで ${len} の夜` と出す。
  - 「連続」の言葉は使わない。0件のときは出さない。
- 0件のとき：`今夜のお題に答えると、ここに夜のことばがたまっていきます。` を `--sub` で1行。

### A-6. styles.css（最後に「第8弾：今夜のお題」の段落として足す）
目安の値です。見た目を合わせるための細かい調整はしてよい。

**お題カード `.odai`**
- 白いすりガラスのカード：
  - `display:flex;align-items:center;gap:12px;width:100%;margin:0 0 14px;padding:12px 12px 12px 12px;border-radius:22px;text-align:left;position:relative`
  - `background:var(--milk) padding-box,var(--milkE) border-box;border:1px solid transparent;box-shadow:var(--soft);color:var(--plumInk)`
- `.od-ic`
  - 36px の丸。灯ボタンと同じプラムの球：`radial-gradient(120% 120% at 35% 18%,#5D4C98,#33265E 55%,#221846)`
  - アイコンは金 `#FFD98A`、18px、線の太さ1.8。
- `.od-t small`：10.5px、900、`letter-spacing:.14em`、`#7A6FA6`
- `.od-t b`
  - Zen Maru Gothic、15px、900、`line-height:1.35`、`font-feature-settings:"palt" 1`
  - 2行まで（`-webkit-line-clamp:2`）
- `.od-go`：`margin-left:auto;flex:none;font-size:12px;font-weight:900;color:var(--plum);padding:6px 11px;border-radius:999px;background:rgba(46,33,80,.07)`
- `.odai.on`
  - 選んでいる物と同じ「光が縁を回る枠」にする。styles.css の `.sb.on::after,.wd.on::after,.sw.on i::after` に `.odai.on::after` を足すだけでよい。
  - `.od-go` は白地にプラムの文字。
- `.odai:active`：`transform:scale(.985)`

**ホームのピル `.odai-pill`**
- 置き方：
  - `position:absolute;z-index:4;left:50%;bottom:calc(var(--sB) + 100px)`
  - `max-width:calc(100% - 150px)`（左右の丸ボタン列に重ねない）
  - `height:40px;padding:0 14px 0 8px;display:flex;align-items:center;gap:8px;border-radius:999px`
- 見た目：白いすりガラス（`--milk`/`--milkE`/`--soft`）、`color:var(--plumInk);font-size:12px;font-weight:900;white-space:nowrap`
- 出方：
  - 普段は `opacity:0;pointer-events:none;transform:translate(-50%,8px)`
  - `.on` で `opacity:1;pointer-events:auto;transform:translate(-50%,0)`
  - `transition:opacity .6s, transform .6s var(--sp)`
- `span`：10.5px、`#7A6FA6`、`letter-spacing:.1em`
- `b`：`overflow:hidden;text-overflow:ellipsis`
- `.od-dot`
  - 24px のプラムの丸に、金の細い月（`::before` に ic の SVG の代わりの CSS 月でも、HTML に `ic('moon')` を入れてもよい）。
  - 呼吸の光：`::after` を金のぼかした円にして、`transform:scale` と `opacity` だけで10秒の周期（ふくらむ4秒・しぼむ6秒。research 27）。
  - box-shadow は動かさない（再描画が増えるため）。
- `prefers-reduced-motion` のときは呼吸を止める。

**マイページ `.odai-log`**
- 今の `.list` と同じ面（`var(--fill)` と `--edge`）で、1行の高さは60px前後。
- 行と行の間は `--line` の細い線。

### A の完成の条件
**新しく `team/tools/odai.js <repo> <out>` を作る。** shot3.js と同じ route とモックを使い、次を確かめて出力する。

1. **決め方**（`__T.odaiAt` で）
   - ある日の 20:00 と翌日の 03:00 が同じお題。
   - 同じ日の 11:59 と 12:01 は違うお題。
   - 60夜続けて調べて、隣どうしが同じお題になることが0回。
   - 最初の48夜が48種類すべて違う。
2. **データ**（node で data.js を読んで確かめる）
   - `TD.ODAI.length === 48`
   - お題はすべて26文字以内、答えの例はすべて20文字以内。
3. **ホーム**（`__T.setTone('night')`）
   - `#odaiPill.on` が見える。
   - ピルの矩形が `#dimBtn #locBtn #stampBtn #watchBtn .dock` のどれとも重ならない。
   - スクショ `h-odai.png`：地図の下、タブバーの少し上の真ん中に白いピルがあり、「今夜のお題」と1行のお題が読める。
4. **ステータス入力**
   - ピルを押すと `#statusScr.on`、`#stOdai.on` になり、チップの1つ目がお題の答えの例1になる。
   - スクショ `st-odai.png`：白いカードに、プラムの丸の金の月、2行以内のお題、光が縁を回る枠が見える。
5. **答える**
   - チップを押して `#stGo` を押し、1.5秒待つ。
   - `S.odai.n === __T.nightNum()`、`S.odaiLog.length === 1`、`#odaiPill` が `.on` ではない。
   - toast が `今夜のことばで、灯がともりました`。
   - 振動と鈴の音は kindle.js と同じく出る。
6. **マイページ**
   - `#meOdai` が1行。`#meOdaiN` が `これまで 1 の夜`。
   - スクショ `me-odai.png`。
7. **はみ出し**
   - 幅360pxの画面で、`__T.renderOdai(i)` を48個すべてで呼ぶ。
   - `.od-t b` の高さがどれも2行ぶん以内（`scrollHeight <= clientHeight+1`）。
8. **昼**
   - `__T.setTone('day')` でピルが出ない。
   - ステータス入力のカードは出る（スクショ `st-day.png`）。
9. **エラー**：odai.js、shot3.js、kindle.js のコンソールのエラーがすべて0。kindle.js の `exprChanged:true` も変わらない。

### A でやらないこと
- 通知・バッジ・音で答えをせかさない。「何夜連続」やポイントの上乗せも付けない。
- お題の答えを外に送らない（端末の中だけ）。
- 流れ星や願いごと、ワールドの中のお題は作らない（backlog に残す）。
- 新しい画像・フォント・ライブラリを足さない。

---

## 【B】3周目の直し

### B-1. 夜の惑星の輪を「後ろ半分 → 球 → 前半分」で描く（world.js）
**原因**
- 惑星の輪（`thin`、torus）を球より先に1枚で描いています。そのため、球が輪の手前側まで覆い、左右の切れ端だけが残って見えます。
- 深度は使わない方針（第7弾）なので、描く順番で直します。

**方法**
- 輪は自分の軸のまわりで回しても見た目が同じです。そこで「半分の輪」を1つ作り、毎フレーム、切れ目がカメラの視線と直角になるように回します。後ろ半分と前半分で同じ半分の輪を使います。

**変更**
1. `torus(R, r, seg, side, arc = Math.PI * 2)` に引数 `arc` を足し、`u = i / seg * arc` にする。今の呼び出しはそのままでよい。
2. `build()` で `const half = mesh(torus(1, 0.012, 48, 6, Math.PI));` を作る（u が 0〜π の半分で、中心は local の +z 側）。
3. 惑星ごとの skyObjs の並びを「`half`（`ringHalf:1, back:1`）→ 球 → `half`（`ringHalf:1, back:0`）」にする。
   - 輪の色・a・em・rough などの値は今の `thin` と同じ。
   - 今の `thin` の輪は消す。
4. `drawObj` の `uM` を `o.Mx || M4.compose(o.p, o.s, o.r)` にする（親なしのほうだけ）。
5. frame の skyObjs のループで、`o.ringHalf` のときだけ次を計算する。

```js
const R0 = M4.compose(o.p, [1, 1, 1], o.r), dx = camPos[0] - o.p[0], dy = camPos[1] - o.p[1], dz = camPos[2] - o.p[2];
const th = Math.atan2(R0[0] * dx + R0[1] * dy + R0[2] * dz, R0[8] * dx + R0[9] * dy + R0[10] * dz) + (o.back ? Math.PI : 0);
const c = Math.cos(th), s = Math.sin(th);
o.Mx = M4.mul(M4.compose(o.p, o.s, o.r), new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]));
```

   - 輪の半分では CULL_FACE を切る（今と同じ）。球だけ BACK。
   - 画面の外の判定は今のまま `o.p` で行う。
6. テスト用に `World.__planets` を足す（ゲッター）。返す値は、球ごとの `{ x, y, r, on }`。
   - x・y は画面の割合、r は画面上の半径の px。
   - `project()` を使い、半径は `o.s[0]` を投影の w で割った値でよい。

**完成の条件**
- `w.js` に `PLANET=1` を足す。夜で `__planets` のどれかが `on && r > 10` になるまで最大130秒待ち、そのまわりを `clip` で拡大したスクショ `w-planet.png` を撮る。
  - 輪が1本につながって見えること。
  - 球の手前を横切る弧が球の上に見え、球の後ろの弧は球に隠れて、左右に抜けること。
  - 球の手前で輪が途切れないこと。
- `World.__n`（夜）は前回の値 **+3 以内**（輪3本 → 半分の輪6つ）。
- 昼は惑星を描かない（`TH.sky0` が0）ので、昼の描画数は変わらないこと。
- コンソールのエラーが0。`MESH_FS` の uniform の数は変わらない。

**やらないこと**
- 深度テストや `gl.clear(DEPTH)` を戻さない。
- 空の大きな輪（`skyring`）は変えない。

### B-2. 「約400m」の文字を自分の灯の真下の小さなピルに（app.js / styles.css）
**原因**
- 今は自分の位置から150m南に、別の Marker（`diskLbl`）として文字を置いています。
- 縮尺・地図の向き・3D の傾きによって、自分や近くの人の吹き出し・足元の光の輪に重なります。

**変更**
1. `placeMarkers()` の `diskLbl` の Marker を消す（Marker が1つ減って軽くなる）。`let diskLbl` と `.remove()` の行も消す。
2. `marker(status, color, mine)` で、`mine` のときに `<i class="disk-l">約400m</i>` を `.mk` の中に足す。
3. CSS（今の `.disk-l` の行を置き換える）
   - 位置：`position:absolute;left:50%;top:calc(100% + 14px);transform:translateX(-50%)`
     - 足元の光の輪 `.ring`（bottom -6px、高さ16px）より下にする。
   - 見た目：`height:20px;padding:0 9px;border-radius:999px;display:flex;align-items:center;font:900 10px/1 "M PLUS Rounded 1c",sans-serif;letter-spacing:.06em;white-space:nowrap;pointer-events:none`
   - 夜：`background:rgba(12,16,44,.72);color:#FFE7AE;border:1px solid rgba(255,210,122,.35)`
   - 昼（`html[data-tone=day]`）：`background:var(--milk);color:var(--plumInk);border-color:rgba(255,255,255,.8);box-shadow:0 6px 14px -8px rgba(20,12,60,.5)`
   - 今の金の text-shadow の光は消す（AIっぽい光を減らす）。
4. `team/tools/mapmock.js` の Marker が `anchor` を使うようにする：`'top'` なら `translate(-50%,0)`、それ以外は今のまま。ほかの Marker の確かめを正しくするためです。

**完成の条件（shot3.js の `h.png`、night と day）**
- 「約400m」が自分の灯の足元のすぐ下に、小さなピルで見える。
- `.disk-l` の矩形が、どの `.mk-b`（自分と近くの人全員）とも、`#odaiPill` とも重ならない（evaluate で矩形の重なりが0）。
- 2D/3D を切り替えてもエラーが0。

**やらないこと**
- 円そのもの（`tm-me-*`）の大きさや色は変えない。
- 位置のぼかし（`S.fuzz`）は変えない。

### B-3. 昼のワールドの広場カードを、明るいすりガラスに（world.js 1行 / styles.css）
**変更**
1. world.js の `setTheme()` の最後を次にする。

```js
if (labels) { labels.dataset.theme = m; if (labels.parentNode) labels.parentNode.dataset.theme = m; }
```

   - `#wlb` の親＝`#world`。`w.js` も `World.setTheme` を直接呼ぶので、これで揃います。
2. styles.css で `#world[data-theme=day]` のときの見た目を足す。dusk・golden・night は今の紺のまま。

| 対象 | 昼の見た目 |
|---|---|
| `.wd`（広場カード） | `background:var(--milk) padding-box,var(--milkE) border-box;box-shadow:var(--soft);color:var(--plumInk)`。`.wd small` は `#5D6690` |
| `.w-panel` | 同じ白いすりガラス。`h3` は `--plumInk`、`p` と `.row small` は `#5D6690` |
| `.w-panel .btn.ghost` | `color:var(--plum);background:rgba(46,33,80,.06) padding-box,linear-gradient(180deg,rgba(46,33,80,.18),rgba(46,33,80,.06)) border-box`（白地で消えないように） |
| `.w-title`・`.w-hint`（ピル） | 白いすりガラス・プラムの文字。`.w-title small` は濃い金 `#A8741A` |

   - 選んだカードの「光が縁を回る枠」（`.wd.on::after`）はそのままでよい。

**完成の条件（`node team/tools/w.js <repo> <out> night,day,dusk 1`）**
- `w-day.png`
  - 下のカードが白いすりガラスで、名前と人数が濃い色で読める。
  - 上のタイトルのピルも白。
- `w-night.png`・`w-dusk.png`：カードは今までどおり紺。
- evaluate で確かめる：昼の `.wd` の `getComputedStyle(...).color` の明るさが0.35未満（濃い文字）。夜は0.7より大きい。
- 昼に広場をタップしたときのパネル（`w-nat.png` の前に `World.flyTo('stadium')` などで出す）でも、ボタンの文字が読める。

**やらないこと**
- ワールドの3Dの絵（WebGL）は B-1 以外で変えない。
- 大自然（golden）のときのカードは紺のまま。

---

## 最後に（創作役へ）
**CLAUDE.md の「第8弾」に書くこと**
- 今夜のお題
  - `TD.ODAI` は48個。夜の番号は昼12時で切り替わり、`(n*17)%48` で決まる（2夜続かない）。
  - ステータス入力の上の白いカード `#stOdai`（押すとお題モード：答えの例のチップ）。
  - ホームのピル `#odaiPill` は夜だけ・1晩に1回。
  - 答えは `S.odai`／`S.odaiLog`（30件）に入り、マイページの「夜のことば」に出る。
  - 通知・連続・ポイントはなし。確かめは `team/tools/odai.js`。
- 惑星の輪は半分の輪を毎フレーム回して「後ろ → 球 → 前」の順で描く（`o.Mx`、`World.__planets`）。uniform は16のまま。
- 「約400m」は自分の灯の中のピル（Marker を1つ減らした）。
- `#world[data-theme]` で、昼の広場カード・パネル・ピルは白いすりガラス。

**backlog.md**
- 「次の周で（3周目のチェック係より）」の輪・400m・昼のカードの3件に [x] を付ける（SHORE と MAPT の件はオーナー待ちのまま）。
- 「毎晩のちいさなお題」に [x] を付ける。
- 新しく案として足す：
  - お題に答えた夜は、地図の自分の吹き出しに小さな月の印を付ける
  - 月末の「夜のことば」ふりかえりカード（research 22）
  - 流れ星に願いごと（ホームとワールド、まれに、端末の中に保存）
  - お題を季節や行事（満月・七夕・大みそか）で差し替える

**オーナーにスマホで確かめてもらうこと（log.md に書く）**
- 夜にホームを開くと、タブバーの上に「今夜のお題」のピルが1回だけ出るか。
- 答えると灯がともり、マイページに「夜のことば」がたまるか。
- 「約400m」が自分の灯のすぐ下に読めるか。

### Critical Files for Implementation
- /home/user/tomoshibi-app/app.js（`openStatus`・`#stGo`、新しく `nightNum/odaiAt/renderOdai/fillChips/updOdaiPill`、`applyTheme`、`enterHome`、`renderMe`、`marker`/`placeMarkers` の `diskLbl` 削除、`defaults`、`window.__T`）
- /home/user/tomoshibi-app/data.js（`TD.ODAI` 48個）
- /home/user/tomoshibi-app/index.html（`#stOdai`、`#odaiPill`、`#meOdai`/`#meOdaiN`）
- /home/user/tomoshibi-app/styles.css（第8弾：`.odai`、`.odai-pill`、`.odai-log`、`.disk-l` の置き換え、`#world[data-theme=day]`、`.odai.on::after` を光る枠の選択子に追加）
- /home/user/tomoshibi-app/world.js（`torus` の `arc`、惑星の skyObjs の並び、frame の `o.Mx`、`drawObj` の `uM`、`setTheme` の `#world` への data-theme、`World.__planets`）
- /home/user/tomoshibi-app/team/tools/odai.js（新しく作る）、/home/user/tomoshibi-app/team/tools/w.js（`PLANET=1`）、/home/user/tomoshibi-app/team/tools/mapmock.js（Marker の anchor）
