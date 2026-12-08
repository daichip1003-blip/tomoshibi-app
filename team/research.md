# リサーチメモ（大手アプリの良い点）

## 2026-12-07 リサーチ（最優先：①3Dをリアルに ②地図を立体・リアルに ③続けたくなる演出）
※ロゴ・キャラ・画像はまねず、「考え方」だけ取り入れる。スマホWebGLで軽いことを条件に選んだ。

### ① 3Dワールドを「おもちゃっぽい」→「本物みたい」に

1. **Unreal Engine の空（S. Hillaire の大気散乱）／Frostbite**
   - 良い点：空の色を「レイリー散乱（青）＋ミー散乱（太陽まわりの白い光暈）」で計算し、結果を小さな表（LUT）に焼いて使うので、低性能スマホからPCまで同じ方法で動く。速さは画面の解像度にほぼ左右されない。
   - ともしびでの取り入れ方：`world.js` の空を、太陽の高さ（`sunElev`）を入力にした「小さな空テクスチャ（例 64×32）」を数秒に1回だけ作り直す方式に。地平線ほど明るく白っぽく、太陽の方向にだけ暖色の光暈（ミー）を足す。夕暮れ・ブルーアワーが「グラデーションの板」ではなく本物の空に見える。毎フレームの計算はテクスチャを1回読むだけ。
   - 出典：https://diglib.eg.org/handle/10.1111/cgf14050 ／ https://blog.selfshadow.com/publications/s2020-shading-course/hillaire/s2020_pbs_hillaire_slides.pdf ／ https://www.ea.com/frostbite/news/physically-based-sky-atmosphere-and-cloud-rendering

2. **フォグの色を「太陽の向き」で変える（Unity The Blacksmith／Bevy の大気フォグ）**
   - 良い点：霧を一色にせず「光が減る色（extinction）」と「太陽光が散って足される色（inscattering）」に分ける。太陽の方を向くと霧が金色に、反対側は青くかすむ。
   - ともしびでの取り入れ方：今の「遠くほど空の色にかすむ」に、視線と太陽の向きの内積で `mix(青い霧, 金の霧, pow(max(dot(視線,太陽),0),8))` を足すだけ。大自然の夕暮れで太陽側がもやっと金色に光り、一気に実写っぽくなる。高さフォグ（低い所ほど濃い）も足すと浮島の下が霧の海に見える。
   - 出典：https://unity.com/blog/technology/atmospheric-scattering-in-the-blacksmith ／ https://www.github.com/bevyengine/bevy/blob/main/examples/3d/atmospheric_fog.rs

3. **フィルミックなトーンマッピング（ACES の近似式、Narkowicz）**
   - 良い点：明るい所をなめらかに白へ飛ばし、暗部に色を残す。映画っぽい「光の階調」が出て、CGのベタッとした色が消える。式は1行（5つの定数）で軽い。
   - ともしびでの取り入れ方：`world.js` の最後の色出力を「明るさ（露出）をかける→ACES近似→ガンマ」の順に統一。灯・灯籠・帯は1.0より明るい値で出して、自然に白く飛ばす（今は色が頭打ちでおもちゃっぽく見えやすい）。夜は露出を上げ、昼は下げる。
   - 出典：https://gist.github.com/knarkowicz/96200ae2ddeb648d0e07446679627bf0 ／ https://bruop.github.io/tonemapping

4. **色の仕上げ（カラーグレーディング用 LUT）**
   - 良い点：最後に色の対応表（LUT）を通すだけで、作品全体の「色の空気感」をそろえられる。後処理の中では安い部類。
   - ともしびでの取り入れ方：時間帯（night / blue / dawn / dusk / day）ごとに小さな LUT（16³を1枚の画像に並べたもの）を用意し、トーンマッピングの後に1回だけ引く。夜は影に紺・ハイライトに金、夕暮れは全体にピーチを少し。ブランド色（紺・金・白銀）が場面をまたいで統一される。軽くしたいなら LUT の代わりに「影・中間・ハイライトに色を足す3行の式」でもよい。
   - 出典：https://threejs.org/manual/en/webgpu-postprocessing ／ https://react-postprocessing.docs.pmnd.rs/effects/lut

5. **ブルーム（光のにじみ）はスマホでは縮小して1回だけ**
   - 良い点：three.js の UnrealBloomPass は画面サイズのままだとMacでも20fps程度まで落ちる報告あり。解像度を下げるのが一番効く。
   - ともしびでの取り入れ方：全画面ブルームは入れず、灯・灯籠・ホタルは「にじみ込みの光のスプライト（加算合成の丸い画像）」で表現する。どうしても入れるなら1/4解像度・明るい所だけ・ぼかし2段まで、低性能端末では自動でオフ。
   - 出典：https://discourse.threejs.org/t/unrealbloompass-poor-performance-on-macos-safari-with-intel/42606.md

6. **Ghost of Tsushima の草（GPUで一本ずつ、かたまりと風）**
   - 良い点：草をノイズで「かたまり（クランプ）」に分け、かたまりごとに高さ・色・向きを変える。根元から先へ曲がる。遠くは本数を半分にして幅を2倍にし、見た目の密度を保つ。風は正確さより「大きなうねり」を優先。
   - ともしびでの取り入れ方：大自然の草原の草を、1枚のメッシュ（細い三角形を数千本、インスタンス無しで焼き込み）にして、頂点シェーダーで `sin(時間＋位置×大きい波長)` の「風の帯」が草原を渡るように曲げる。根元は暗く先は夕日色（先端だけ逆光で光らせる）。遠くは草を描かず、地面のテクスチャに「なびきの明暗の帯」を流してごまかす。
   - 出典：https://gdcvault.com/play/1027214/contactUs ／ https://gdcvault.com/play/1027350/Blowing-from-the-West-Simulating ／ https://blog.playstation.com/2020/07/09/crafting-the-world-of-tsushima/

7. **風ノ旅ビト（Journey）の砂：まれで強いきらめき＋夕日の照り返し**
   - 良い点：きらめきは「少なく、でもとても明るく」。斜めから見た地面に夕日の照り返し（Ocean specular）を足して、広い地面に表情を出す。
   - ともしびでの取り入れ方：ワールドの平原（白／紺の地面）に、太陽（夜は月）の方向だけ帯状にうっすら照り返しを入れる。キラキラは今回減らした方針に合うよう、画面に数個だけ・視点が動いたときだけ瞬く程度に。
   - 出典：https://www.alanzucconi.com/2019/10/08/journey-sand-shader-1/ ／ https://gdcvault.com/play/1017742/Sand-Rendering-in

8. **Horizon Zero Dawn / Decima の雲（Nubis）の考え方を「軽量版」で**
   - 良い点：雲は形よりも「光の当たり方（太陽側が明るい縁、内側の銀の縁取り＝シルバーライニング、厚い所の暗さ）」で本物らしく見える。
   - ともしびでの取り入れ方：体積レイマーチはスマホでは重いので、雲は数枚の板（ビルボード）にノイズ画像を貼り、①太陽側の縁を明るく ②太陽の近くで縁を白く光らせる ③下側を少し暗く（空の色を混ぜる）の3つだけシェーダーで足す。地平線近くの雲ほど薄く空の色に溶かす。
   - 出典：https://advances.realtimerendering.com/s2017/Nubis%20-%20Authoring%20Realtime%20Volumetric%20Cloudscapes%20with%20the%20Decima%20Engine%20-%20Final%20.pdf

9. **Sky 星を紡ぐ子どもたち：プレイヤー中心の環境光**
   - 良い点：プレイヤーのまわりの環境（空・雲・地形）を簡易に描いた「環境マップ」で反射と間接光をまかない、場所や時間で光の色が自然に変わる（2026年のGDC講演）。
   - ともしびでの取り入れ方：アバター（`avatar3d.js`）と灯籠の家の陰影に、空テクスチャ（項目1）から「上からの空の色」「地面からの照り返しの色」「太陽の色」の3色だけ取り出して使う（半球ライト）。夕暮れの広場ではアバターの片側が金、反対が青紫になり、背景になじむ。描き置き画像（`ava/`）にも時間帯ごとの色かぶせ（乗算＋加算の薄い色）を当てると浮かなくなる。
   - 出典：https://gamedev.net/news/994-dynamic-environment-lighting-in-sky-children-of-the-light-gdcrewind-gdc2026/ ／ https://gdcvault.com/play/1026903/Art-of-Sky-Children-of

10. **あつまれ どうぶつの森：記号とリアルのバランス**
    - 良い点：全体はデフォルメ（記号的）だが、虫や魚など「近くでじっくり見るもの」だけ細かくリアルにして、全体の質感を上げている。
    - ともしびでの取り入れ方：全部をリアルにせず、「近くで見るもの」（自分の灯、島の地面、灯籠のガラス）だけ質感を上げる（ガラスのフレネル反射、金のふちのハイライト）。遠くの町や塔は今の焼き込み（`bakeCity`）のまま形を単純にし、霧と光で「リアルな空気」を出す。軽さと本物感を両立できる。
    - 出典：https://adamnorwood.com/?p=994 ／ https://gonintendo.com/stories/368281-animal-crossing-new-horizons-dev-team-talks-about-series-innovat

### ② 地図を立体的・リアルに

11. **Mapbox Standard の lightPreset（dawn / day / dusk / night）**
    - 良い点：プリセットを変えるだけで、色温度・影の向き・環境光と太陽光の強さが地図全体で切り替わる。夜は建物の足元の投光（flood light）や入口の明かりが灯る。実行中に `setConfigProperty('basemap','lightPreset','dusk')` で変更可。
    - ともしびでの取り入れ方：`tone()` の結果（night / blue / dawn / dusk / day）をそのまま lightPreset に対応させる（blue→dusk か night）。今の `tm-*` レイヤーの金の道・青い川と重ねても、影と環境光が本物の時間に合う。建物は `tm-mass` で丸めているので `show3dObjects` は不要なら false のまま。オーナーのスマホで要確認。
    - 出典：https://docs.mapbox.com/map-styles/standard/guides/ ／ https://docs.mapbox.com/map-styles/guides/standard-styles/

12. **Mapbox の fog（地平線の大気・星）**
    - 良い点：`setFog` で地平線の大気色（color）、上空の色（high-color）、宇宙の色（space-color）、境目のなめらかさ（horizon-blend）、星（star-intensity）を指定できる。公式例は昼と夜の2組を切り替えている。
    - ともしびでの取り入れ方：3D（ピッチをつけた）表示で、夜は high-color を紺、space-color を紫寄りの黒、star-intensity 0.6〜0.8、color は地上の明かりを映す薄い金。夕暮れは color をピーチ、horizon-blend を広めに。`applyTheme()` で時間帯ごとに切り替えれば、地図の奥がワールドの空とつながって見える。
    - 出典：https://docs.mapbox.com/style-spec/reference/fog/ ／ https://docs.mapbox.com/mapbox-gl-js/example/add-fog/

13. **Apple Maps の「詳細な都市体験」：夕暮れから月明かりのグロー**
    - 良い点：日が暮れると地図全体が月明かりのように淡く光り、3Dの建物に灯りがともる。夜の地図が「暗い」ではなく「美しい」。
    - ともしびでの取り入れ方：夜の地図を真っ暗にせず、台地（`tm-mass`）の上面にごく薄い青白い月光（白銀 #E8F0FF を数％）、側面は暗い紺にして形を見せる。月の出・月齢を計算して、満月の夜は少し明るくすると「本物の夜」感が出る。
    - 出典：https://www.apple.com/newsroom/2021/09/apple-maps-introduces-new-ways-to-explore-major-cities-in-3d/

14. **Google Earth / CesiumJS：太陽の位置で光、空と地上の光をまぜる（IBL）**
    - 良い点：時刻と場所から本物の太陽の向きを出し、1つの太陽光＋空からの環境光で3Dを照らす。
    - ともしびでの取り入れ方：すでに `sunElev / sunTimes` があるので、太陽の方位も計算して Mapbox の light（directional の方向）と hillshade の光の向き（`hillshade-illumination-direction`）を本物の太陽の方位に合わせる。夕方は西日が山の西側を照らし、地形の立体感が時刻で変わる。
    - 出典：https://cesium.com/blog/2025/02/20/leveling-up-lighting-in-cesiumjs-ibl-dynamic-environment-maps-ambient-occlusion/ ／ https://developers.google.com/maps/documentation/tile/3d-tiles?hl=ja

15. **Pokémon GO：本物の空と天気が地図に映る**
    - 良い点：地図の空が現地の実際の空（時間・天気）と同じになる。昼夜の切り替えは現地の日の出・日の入りで決まる。一方で「夜の空なのに地面が昼の緑のまま」という不自然さが指摘された。
    - ともしびでの取り入れ方：空だけでなく地面・道・水の色も同時に時間帯で変える（ともしびは `applyTheme()` でまとめて切り替え済み＝この失敗を避けられている、を維持）。将来、天気（雨・くもり）で霧の濃さや星の量を変える。雨の夜は灯がにじむ、など。
    - 出典：https://pokemongohub.net/post/news/new-real-time-sky-mechanic-live-dramatical-overhaul-of-pokemon-gos-map-visuals/ ／ https://bulbapedia.bulbagarden.net/wiki/Weather_%28GO%29

16. **Zenly：友達の名前を街の名前より優先する地図、遊び心の動き**
    - 良い点：独自地図で「友達の名前＞地名」の優先順位にした。地図上で友達の家を3Dでノックする演出など、実用アプリにない楽しさで差別化。
    - ともしびでの取り入れ方：地図のラベルは控えめにして、灯（人）が主役になるよう Standard の地名ラベルを夜は暗めに（`showPlaceLabels` や文字色を調整）。灯をタップしたら軽く揺れて「ぽっ」と明るくなる小さな反応を入れる（あいさつの代わり）。
    - 出典：https://techcrunch.com/2022/04/22/how-zenly-made-social-maps-cool-again-and-whats-next ／ https://blog.mapbox.com/clear-the-fog-with-zenly-fc7778b06c33

### ③ 続けたくなる機能・気持ちいい演出

17. **Duolingo：連続日数（ストリーク）と「ストリークフリーズ」**
    - 良い点：7日続いた人は翌日も続ける確率が2.4倍。休んでも途切れない「フリーズ」は、少しのゆとりがあるほうがやる気が続くという研究に基づく（2個まで持てるようにして日々の利用者が増加）。
    - ともしびでの取り入れ方：マイページの「連続日数」の球に、休んでも消えない「残り火」を1〜2個ためられる仕組み（夜を1回休んでも連続が守られる）。※「15分離れたら残り火」案（未決定）とは別物として、名前は要相談。責める通知はしない。
    - 出典：https://blog.duolingo.com/how-duolingo-streak-builds-habit ／ https://blog.duolingo.com/improving-the-streak ／ https://making.duolingo.com/how-streaks-keep-duolingo-learners-committed-to-their-language-goals

18. **Duolingo：連続記録のお祝いアニメーション**
    - 良い点：節目（7日、30日…）に炎のキャラが動くお祝い画面。キャラの口や表情を別の動きとして重ね、少ない素材で多くの反応を出す。
    - ともしびでの取り入れ方：自分の灯（`Avatar.hero()`）が節目の夜に「キラキラ」表情→灯籠の炎が一段大きくなる、の短い演出（2秒）。表情は既存の顔パッチを重ねるだけなので軽い。
    - 出典：https://blog.duolingo.com/world-character-visemes ／ https://rive.app/blog/duolingo-s-ai-powered-video-call-brings-lily-to-life

19. **BeReal：1日1回、みんな同じ時刻に届くお知らせ**
    - 良い点：同じ地域の全員に同じ瞬間に通知が来るので「今、みんなが同じことをしている」一体感がある。遅れて投稿もできるが「遅れた」と表示。
    - ともしびでの取り入れ方：その地域の「日の入り」の瞬間に、やさしい通知「日が沈みました。灯をひとつ。」（通知の性格は未決定なので案として）。日の入りは本物の太陽で計算済みなので実装しやすい。同じ時間に灯した人の数を地図に出すと一体感が増す。
    - 出典：https://en.wikipedia.org/wiki/BeReal ／ https://petapixel.com/bereal-guide/

20. **風ノ旅ビト（Journey）：言葉のいらない交流（ひとつのボタンの「鳴き声」）**
    - 良い点：交流をひとつのボタンにまとめ、押す長さで表現が変わる。名前は最後まで出ない。相手を「仲間」と感じやすく、荒れにくい。
    - ともしびでの取り入れ方：ワールドで知らない人の灯をタップ長押しすると、自分の灯が「ぽわん」と光って相手に届く（短押し＝小さな光、長押し＝大きな光）。吹き出しより気軽な最初の一歩になり、「話しませんか？」への前段階に使える。
    - 出典：https://gamedeveloper.com/audio/gdc-2012-how-i-journey-i-was-designed-to-facilitate-friendship ／ https://gamedeveloper.com/design/how-i-journey-i-eliminated-online-toxicity-with-a-simple-ping

21. **Sky：お互いの同意で少しずつ深まる関係（ろうそくを渡す）**
    - 良い点：友達になるには、近くの人にろうそくを1本差し出し、相手が受け取ったら成立（双方の同意）。チャットなどはさらに段階を踏んで解放。作者は「荒れない場づくりに必須」と説明。
    - ともしびでの取り入れ方：友達申請を「自分の灯を分ける」演出に（受け取ると相手の灯籠に小さな火が移る）。チャット→通話→位置を正確に見せる、の順に、お互いOKで一段ずつ開く（「友達の位置：お互いOKのときだけ正確に」案と相性がよい）。
    - 出典：https://pcgamer.com/games/mmo/sky-children-of-the-light-add-friend-text-chat ／ https://www.thatskygame.com/news/feature-spotlight-spirit-friendship-system

22. **Spotify Wrapped：ストーリー形式のふりかえりカード**
    - 良い点：自分のデータを縦長のカード（ストーリー形式）で1枚ずつ見せ、各カードは短い動き→止まった絵→「シェア」ボタン。そのままSNSに貼れる形。
    - ともしびでの取り入れ方：月末や年末に「わたしの夜」ふりかえり（灯した回数、よくいた時間帯、いちばん長く話した島、一番きれいだった日の入り）を、夜空の背景のカードで数枚。最後の1枚は灯のアバター入りの画像として保存・共有できる（位置は出さない）。
    - 出典：https://newsroom.spotify.com/2025-12-03/2025-wrapped-user-experience/ ／ https://engineering.atspotify.com/2024/1/exploring-the-animation-landscape-of-2023-wrapped

23. **Discord：いま誰が通話にいるかが外から見える**
    - 良い点（とユーザーの要望）：サーバーのアイコンにカーソルを合わせると誰が通話中か見える。利用者は「外からひと目で分かる表示」を強く求めている（通話中の人が見えないと入りにくい）。
    - ともしびでの取り入れ方：ワールドの広場カードやタブの「ワールド」アイコンに、いま通話中の島の数を小さな光の点で出す。島の上に浮く「人数と話題」（決定済み）を、ワールドの外（ホーム）からも見られるようにすると、ふらっと入りやすい。
    - 出典：https://support.discord.com/hc/es/community/posts/360043133892-As-a-Discord-user-I-would-like-to-be-able-to-see-an-indicator-in-the-server-sidebar-if-any-users-are-in-a-voice-channel-on-that-server

### メモ
- iquilezles.org（フォグの記事）と developer.arm.com（スマホの後処理の最適化）はこの環境のネットワーク設定で開けなかった。必要ならオーナーに許可を確認。
- 「残り火」の言葉は未決定事項6と重なるため、ストリーク保護の名前は別案（例：「灯の予備」）も含めて backlog で相談。

## 2周目（2026-12-08 リサーチ：①灯した瞬間の気持ちよさ ②夜・ひとりの時間へのやさしさ ③3Dの「生きている感じ」 ④地図の人の気配）
※ロゴ・キャラ・画像・固有の音はまねず、「考え方」だけ取り入れる。PWA（Android Chrome）でスマホが軽いことを条件に選んだ。

### ① 灯した瞬間・ボタンを押したときの演出

24. **Apple Pay の完了（音・触覚・動きを1つに合わせる）＋ Android の触覚の原則**
    - 良い点：Apple は Apple Pay の完了を「深刻すぎないが、はっきり完了と分かる」音として作り、チェックマークの動きと音・触覚を合わせた。触覚の強さ・鋭さはアニメーションの強さ・鋭さに合わせ、使いすぎない（大事な操作だけ）。Android の指針も「見た目・音・触覚をいっしょに設計」「ブーッという振動より、短くはっきりした振動」。
    - ともしびでの取り入れ方：触覚を使うのは「灯した瞬間」だけに絞る。灯ボタンを押す→炎が一度しぼむ（0.15秒）→ぽっと広がる光の輪（0.5秒）の「広がる瞬間」に `navigator.vibrate([12, 60, 18])` のような短い2拍。光の輪が大きいほど2拍目を少し長く。他のボタンには振動を付けない。マナーモードや端末の設定で鳴らない場合もあるので、光の演出だけでも気持ちよく完結させる。マイページに「ふるえ：オン/オフ」。※振動はユーザーが一度画面に触れた後でないと動かない（MDN）。
    - 出典：https://developer.apple.com/videos/play/wwdc2019/810 ／ https://developer.apple.com/design/human-interface-guidelines/playing-haptics ／ https://developer.android.com/develop/ui/views/haptics/haptics-principles ／ https://developer.mozilla.org/en-US/docs/Web/API/Navigator/vibrate

25. **Duolingo のモーション：音がなくても「ビート（拍）」がある、ごほうびを埋もれさせない**
    - 良い点：Duolingo のモーションチームは「どのアニメーションにも、音がなくても拍がある」「いちばんのごほうびの瞬間を他の動きに埋もれさせない」を原則にしている。節目の演出は少ない素材を組み合わせて作る。
    - ともしびでの取り入れ方：灯す演出を「ため（0.3秒、まわりが少し暗くなる）→ 点火（光の輪＋表情が『キラキラ』）→ 余韻（地図に自分の灯がふわっと降りる）」の3拍に整理。点火の瞬間は他のUI（タブバー・時計）を一瞬うすくして、灯だけが主役になるようにする。CSSの transform/opacity だけで作れて軽い。
    - 出典：https://blog.duolingo.com/streak-milestone-design-animation ／ https://60fpsdesign.substack.com/p/fun-in-every-frame

26. **Monument Valley：触れたときの音を、その場の音楽と同じ調で鳴らす**
    - 良い点：触れる・動かす操作ごとに小さなチャイムが鳴り、その音は場面のBGMと同じ調・同じリズムに合わせてある。効果音が音楽の一部になり、何度触っても耳障りにならない。方針は「軽く、環境的で、前向き」。
    - ともしびでの取り入れ方：灯ボタン・島タップ・吹き出し送信の音を、ペンタトニック（ド・レ・ミ・ソ・ラ）の柔らかいベル1種に統一し、押すたびに音の高さを順番に変える（同じ音の連打にしない）。島でBGMが流れているときは、そのBGMの調に合わせた音の組を使う（曲ごとに「調」を1つ持たせるだけ）。音は Web Audio で短い正弦波＋減衰を作れば音声ファイル不要で軽い。既定は音量小さめ。
    - 出典：https://audiokinetic.com/en/blog/behind-the-beautiful-sound-of-monument-valley-2-with-todd-baker ／ https://news.xbox.com/en-us/2025/07/18/how-monument-valley-3-uses-soundscapes-to-tell-its-story/ ／ https://mcvuk.com/development-news/heard-about-the-sounds-of-monument-valley

27. **Headspace：呼吸に合わせてふくらむ円（タイミングこそがデザイン）**
    - 良い点：呼吸の練習で、円が「吸う」でふくらみ「吐く」でしぼむ。吐くほうを長く（例：吸う4秒・止める2秒・吐く6秒、ease-in-out）すると落ち着く。「デザインそのものが最初の落ち着きの一服」という考え方。
    - ともしびでの取り入れ方：灯ボタンと自分の灯の「待機中の光」を、呼吸のリズム（約10〜12秒で1周、ふくらむ4秒・しぼむ6秒）でゆっくり明滅させる。今のせわしない点滅や速いループがあれば、このリズムに合わせる。15分離れたあとの「いま何してる？」画面も、まず円がひと呼吸してから質問が出るようにすると、責められている感じが消える。
    - 出典：https://blakecrosley.com/ja/guides/design/headspace ／ https://raw.studio/blog/how-headspace-designs-for-mindfulness/

### ② 夜・眠り・ひとりの時間に寄りそう設計

28. **Finch：罰しない、「自分のため」でなく「この子のため」でもいい**
    - 良い点：短いセルフケアで小さなペットが育ち、朝の気分チェックで冒険に出る。レビューでは「やらなくても罰されない・強制されない」「気が乗らなくても、この子のためならできる」が評価されている。
    - ともしびでの取り入れ方：灯さなかった夜があっても、灯の子は「しょんぼり」ではなく「おかえり」の表情で迎える（しょんぼりは自分で選んだときだけ）。連続が切れても数字を赤くしたり減った演出をしない。「灯の子が今夜は何をしてたか」（例：灯籠のそばで星を数えてた）を一言出すと、開く理由がやさしく生まれる。
    - 出典：https://apps.apple.com/app/id1528595748

29. **Calm Sleep ／ Sleep Cycle：眠りへの「下り坂」と、やさしい起こし方**
    - 良い点：Calm Sleep は「寝る前に落ち着く→眠る→すっきり起きる」を1日の流れとして用意する。一方で「夜中に明るく大きな音の画面で起こされた」というレビューもある。Sleep Cycle は眠りの浅い時間帯（10〜30分の幅）に、やわらかい音で少しずつ起こす。
    - ともしびでの取り入れ方：深夜（例：0時〜夜明け）は自動で「ねむりの灯」モード：画面の明るさとコントラストを一段落とし、白をやめて金と紺だけに、音は半分、通知は送らない。アプリを閉じるときに「おやすみ」を選ぶと灯がゆっくり小さくなって（10秒）眠る。夜明けの時刻（`sunTimes`）に近づくと、地図の空がゆっくり白んでいくのを次に開いたときに見せる（起こす通知はしない）。※通知の性格は未決定事項3なので、案として。
    - 出典：https://www.calm.com/blog/calm-sleep-press-release ／ https://apps.apple.com/app/id6714481749 ／ https://sleepcycle.com/features/smart-alarm-clock ／ https://support.sleepcycle.com/hc/en-us/articles/7858323091356-What-is-the-Smart-Alarm-Clock

30. **BeReal：いいね数を出さない、反応は「自分の顔」で返す（と、その落とし穴）**
    - 良い点：いいねボタンもフォロワー数もない。反応は自分の表情を撮った「RealMoji」。一方、研究では「本当に素のままか」を競い合う空気が生まれ、遅れて投稿すると「遅れた」と出ることが負担にもなった。
    - ともしびでの取り入れ方：灯への反応は数を出さず、自分の灯の8表情（顔パッチ）から1つ選んで返す（相手の灯のそばに小さく自分の表情が浮かぶ）。「何分前に灯したか」「遅れた」は出さない。ステータスの中身の「正しさ」を問う仕組みは作らない（「ほんとに勉強してる？」にならない）。
    - 出典：https://arxiv.org/html/2408.02883v3 ／ https://en.wikipedia.org/wiki/BeReal

31. **Locket：少人数（20人まで）・反応を数えない・月末のふりかえり**
    - 良い点：ホーム画面のウィジェットに親しい友達の写真が届く。友達は20人までにして「親しい場」を守る。反応は数えない・記録しないと明言。月末に自動でまとめ動画を作る。
    - ともしびでの取り入れ方：友達の上限を小さめ（例：20〜30人）にする案を backlog へ。Google Play 版ではホーム画面ウィジェット「今夜の灯」（友達の灯がいくつ灯っているかを小さな光の点で、名前や場所は出さない）を候補に（PWAではウィジェット不可）。月末のふりかえりは研究1周目の22（Wrapped）と合わせて「わたしの夜」に。
    - 出典：https://play.google.com/store/apps/details?id=com.locket.Locket ／ https://apps.apple.com/app/id1600525061

### ③ 3Dの世界の「生きている感じ」

32. **Sky 星を紡ぐ子どもたち：場所ごとに時間帯がある「生きたテーマパーク」**
    - 良い点：各エリアが日の出・昼・夕暮れ・夜など1日の時間帯を表し、夜は物語の山場に取ってある（夜の場所は図書館やプラネタリウムが発想元）。季節ごとに少しずつ新しいものが加わり「生きている遊園地」として育てている。空を泳ぐマンタのような生き物が、場所の印象を決める。
    - ともしびでの取り入れ方：5つのステージにそれぞれ「得意な時間帯」を持たせる（大自然＝夕暮れ、図書館の森＝星の夜、遊び場＝お祭りの宵、など）。ステージに入ると空がその時間帯へゆっくり移る（大自然の THEMES.golden と同じ仕組みを広げる）。季節（冬は雪、夏はホタル多め）で小物を1つ足すだけでも「毎回ちがう」が生まれる。
    - 出典：https://80.lv/articles/how-to-design-emotional-game-environments-for-sky-children-of-the-light/ ／ https://80.lv/articles/interview-a-deep-dive-into-the-art-of-sky-children-of-the-light-with-thatgamecompany ／ https://developer.apple.com/news/?id=zm47it7t

33. **風ノ旅ビト（Journey）：何もない景色の中の「遠くの人影」が生命のしるし**
    - 良い点：森や街は細かすぎて人が目立たなかったので、砂漠や雪原にした。何もない景色では遠くの小さな人影が「誰かいる」と強く感じられる。名前・チャット・ロビーなどの邪魔を取り除くことで、相手の存在そのものが意味を持つ。
    - ともしびでの取り入れ方：「近い人ほどはっきり見える」（決定済み）を強める。遠くの人は形を描かず、細い光の柱（縦長の加算スプライト1枚）だけにして、地平線のあちこちに灯の柱が立つ景色にする。人のまわりの背景（町・塔）は遠くほど霧で抜いて、灯の光が埋もれないようにする。名前は近づいたときだけ。
    - 出典：https://www.gamedeveloper.com/design/pixel-pilgrim-exploring-journey ／ https://mcvuk.com/development-news/jenova-chen-reveals-secrets-of-journey-design/ ／ https://blog.playstation.com/2011/01/11/jenova-chen-explains-journey-social-relevance-and-artistic-inspirations/

34. **鳥・魚・灯の群れ（Boids）を軽く：数十匹＋空間グリッド**
    - 良い点：「近づきすぎない・向きをそろえる・まとまる」の3つの単純なルールで本物らしい群れになる。CPU（JavaScript）でも1000匹60fpsの報告があり、空間グリッドで近所だけ調べるのが一番効く。WebGL1 には計算シェーダーがないので、少数ならCPUで十分。
    - ともしびでの取り入れ方：ワールドに①クジラのまわりを泳ぐ小さな光の魚の群れ（30〜40匹）②夕暮れの大自然を渡る鳥の群れ（20匹ほど、遠くを横切る）③広場と広場のあいだを行き交う「小さな灯の粒」（他の人の移動の気配）を追加。計算はJSで数十匹だけ・2フレームに1回、描画は点スプライトをまとめて1回（描画数+1〜3）。遠いときと低性能端末では止める。
    - 出典：https://github.com/jlfwong/gpu-boids ／ https://www.npmjs.com/package/boids ／ https://github.com/LowWeiLin/Boids

35. **Alto's Odyssey：天気・光・生き物の「ささやかなサプライズ」と、くすんだ遠景**
    - 良い点：昼夜で色の組み合わせが変わり、砂嵐・雨・太陽のきらめきなどがときどき起こる。開発者は「天気・光・野生生物にサプライズを詰め込む」ことと「時代を超えた落ち着いた全体」の両立を意識した。遠景は色をくすませて別の速さで動かし、奥行きを出す。
    - ともしびでの取り入れ方：ワールドに「まれに起こること」を数種類：流れ星（夜、数分に1回）、にわか雨のあとの虹（夕暮れ）、クジラが潮を吹く、満月の夜は月が大きい。どれも数秒で終わり、起きたときだけ描画。気づいた人が吹き出しで「見た？」と話すきっかけになる。
    - 出典：https://www.redbull.com/ca-en/altos-odyssey-ios-launch-interview ／ https://www.macstories.net/reviews/altos-odyssey-review-desert-tranquility/ ／ https://www.dice.com/career-advice/altos-odyssey-winning-mobile-game

### ④ 地図で人の気配を見せる工夫

36. **Snap Map：にぎわいのヒートマップと、時間で消える「いまの様子」アバター**
    - 良い点：投稿が多い場所は色の濃淡（青＝少し、オレンジ〜赤＝たくさん）で見える。友達のアバターは「いま何してるか」のポーズで出て、選んだ様子は4時間で自動的に消える。
    - ともしびでの取り入れ方：地図を引いたとき（ズームアウト）は個々の灯をやめて「灯のにじみ」（紺の地面に金色のやわらかい光だまり、多いほど明るい）で見せる。Mapbox の heatmap レイヤーで実現でき、色は青ではなく紺→金→白銀。少人数（例：5人未満）の場所は出さない・ぼかし範囲（400m）より細かくしない、でプライバシーを守る。ステータス（いま何してる）は日の出で自動で消える（今の「日没〜日の出だけ灯る」と同じ考え）。
    - 出典：https://techcrunch.com/2017/06/21/snap-map/amp/ ／ https://support.bitmoji.com/hc/en-us/articles/360025336031-Bitmoji-on-Snap-Map ／ https://docs.mapbox.com/style-spec/reference/layers/#heatmap

37. **Zenly／Bump：「どれくらいそこにいるか」と、電池にやさしい位置の取り方**
    - 良い点：Zenly は約2年かけて電池の消費を減らし、「友達が見たいときだけ位置を取る」方式にした。後継の Bump は電池残量・速さ・誰といるか・どれくらいそこにいるかを見せ、スマホを同時に振ると「いっしょにいる」を友達に知らせる。
    - ともしびでの取り入れ方：位置はアプリを開いたときと灯したときだけ取る（常に追いかけない）ことを方針として明記し、Google Play の説明にも書く。人の気配は「灯ってから○時間」のかわりに灯の明るさで見せる（灯したばかりは明るく、時間とともにやわらかく）。電池残量・速さ・誰といるかは、ともしびの「ぼかし」の方針と合わないので出さない。並んで灯す「ふたり灯」（同時に灯ボタンを押す）は友達機能の案として backlog へ。
    - 出典：https://techcrunch.com/2023/12/19/with-amos-third-app-the-makers-of-zenly-release-a-zenly-like-app ／ https://apps.apple.com/us/app/-/id6471519217 ／ https://www.slideshare.net/MaximeBraud/how-zenly-nailed-it-product-analysis

38. **Find My の「正確に探す」：遠くは矢印、近づくと脈打つ円に変わる**
    - 良い点：探す相手の方向をまず大きな矢印で示し、向きが合うと画面が明るくなって知らせる。手が届く距離まで来ると矢印をやめ、脈打つ円という別の表現に切り替える（距離に合わせて見せ方を変える）。
    - ともしびでの取り入れ方：地図で友達の灯を探すとき、画面の外にいる灯は画面のふちに小さな光の矢じり（方向だけ、距離は「近く／遠く」の2段階）を出す。地図をそちらへ動かして画面に入ると、矢じりが灯の脈動に変わる。正確な位置は出さないので「ぼかし」の方針と両立できる（未決定事項2「友達の位置」とあわせて相談）。
    - 出典：https://developer.apple.com/videos/play/wwdc2021/10245/ ／ https://developer.apple.com/design/human-interface-guidelines/spatial-interactions

### 2周目メモ
- 振動（Vibration API）は Android Chrome では使えるが iPhone の Safari では使えない。オーナーは Android なので確認可能。マナーモードでは鳴らないことがある。
- 「ねむりの灯」モード・友達の人数上限・ふたり灯・反応の表情返しは、未決定事項（通知の性格・友達の位置）に触れるので backlog に「案」として載せる。

## 3周目（2026-12-08 リサーチ：①Mapbox Standard 公式の立体・光の機能 ②水面 ③空と地上の色合わせ ④夜景を宝石のように）
※今の `app.js` はすでに lightPreset・fog・hillshade・terrain 1.6倍・`tm-mass`（flood light／AO／丸屋根）・水と川の光る線を使っている。ここでは「まだ使っていないもの」と「今の使い方の落とし穴」を中心に書いた。docs.mapbox.com はこの環境から直接開けないため、公式ページは検索結果の抜粋で確認（細かい値はオーナーのスマホで確認が必要）。

### ① Mapbox GL JS v3（Standard）公式の機能

39. **Mapbox Standard の設定項目の確認：`colorWater`／`colorGreenspace` は GL JS v3.11.1 から**
    - 良い点：Standard は `setConfigProperty('basemap', …)` で色・3D表示・テーマ（`theme`: default / faded / monochrome / custom）を切り替えられる。`show3dObjects` の他に `show3dBuildings / show3dTrees / show3dLandmarks / show3dFacades` で個別に出し入れでき、ランドマークのアイコン（`showLandmarkIcons`、東京は対応都市）もある。
    - ともしびでの取り入れ方：**要注意**。公式リファレンスでは `colorWater` は GL JS v3.11.1 以上。今の地図は v3.9.0 なので、`mapColors()` の `colorWater`・`colorGreenspace` が効いていない可能性が高い（夜の川が紺に見えないなら原因はこれ）。→ 指示役は「GL JS を v3.11 以上に上げる」か「水の色は自前の `tm-water` fill レイヤーで塗る」のどちらかを選ぶ。上げる場合は CSS と JS の版を揃え、SW のキャッシュ名も更新。`theme: 'faded'` は昼の淡い地図の土台に使える（昼は今の色指定を減らせる）。
    - 出典：https://docs.mapbox.com/map-styles/standard/api/ ／ https://docs.mapbox.com/map-styles/reference/standard/ ／ https://docs.mapbox.com/api/maps/changelog/

40. **lights API（directional＋ambient、影を落とす `cast-shadows`）と `measure-light`**
    - 良い点：光は「ambient（どこにも同じだけ当たる、影なし）」と「directional（太陽、平行光、影を落とせるのはこれだけ）」の2つ。directional の `direction` は［方位, 天頂からの角度］、`shadow-intensity` は0↔1の切り替えを想定。さらに式 `['measure-light','brightness']` で「今の明るさ（0〜1）」を読めるので、自分のレイヤーの色や光り方を光の明るさに合わせて自動で変えられる。
    - ともしびでの取り入れ方：今は `styleMap()` で tone ごとに `setPaintProperty` を何本も呼んでいる。灯・道の光・水の光の `line-opacity` や `*-emissive-strength` を `['interpolate',['linear'],['measure-light','brightness'],0,1, 0.4,0]` のような式にすると、lightPreset を変えるだけで夜は光り・昼は消える（コードが減り、切り替えもなめらか）。directional を自作する場合は本物の太陽の方位（`sunTimes` と同じ計算）を `direction` に入れると「本物の太陽で影が伸びる」が地図でも実現できるが、Standard の lightPreset の光を上書きするので、まず `measure-light` だけ採用し、自作の光は試作で比較する。影はスマホで重いので 3D のときだけ。
    - 出典：https://docs.mapbox.com/style-spec/reference/light/ ／ https://docs.mapbox.com/map-styles/standard/guides/ ／ https://docs.mapbox.com/android/maps/examples/android-view/display-3d-buildings-with-3d-lights/

41. **雨と雪（`setRain` / `setSnow`、GL JS v3.9.0 から、実験的）**
    - 良い点：画面に雨粒・雪の粒、ふちを暗くするビネット、雨粒のゆがみまで出せる。既定値が `measure-light` と zoom の式になっていて、暗いときは色が濃紺寄りに、zoom 11→13 で自然に現れる。設定は density / intensity / color / opacity / vignette / direction / droplet-size（雪は flake-size）。
    - ともしびでの取り入れ方：今の v3.9.0 のままで使える。Pokémon GO（研究15番）のように「本物の天気」を地図に。天気は Open-Meteo などキー不要のAPIで1時間に1回だけ取得し、雨のときだけ `setRain({density:0.35, intensity:0.6, color:'#8FA6D8', vignette:0.5, 'vignette-color':'#0A1228'})` のように、ともしびの紺に寄せた控えめな雨にする。雨の夜は「いま何してる？」のおすすめに「雨音を聞いてる」を出す、と演出をつなげる。重いので、`World.fps` と同じ考えで遅い端末は切る。
    - 出典：https://docs.mapbox.com/style-spec/reference/rain/ ／ https://docs.mapbox.com/mapbox-gl-js/example/rain/ ／ https://docs.mapbox.com/mapbox-gl-js/example/snow/ ／ https://docs.mapbox.com/playground/rain-and-snow/

42. **clip レイヤー（v3.5.0 から）と model レイヤー（glTF の3Dモデル）**
    - 良い点：clip レイヤーは多角形の範囲の中の「ラベル（symbol）」と「3Dモデル（木などのインスタンス）」を消せる。`clip-layer-scope: ['basemap']` で Standard 側だけ消して、自分のモデルは残せる。model レイヤーは `.glb` を地図上に置け、`model-emissive-strength`（0〜5、1で陰影なしの発光、1より上は周りも照らす）で夜に光らせられる。
    - ともしびでの取り入れ方：①自分のまわりの「約400m」の円の中だけ、地図の文字（店名など）を clip で消して、灯と光の円を主役にする（地図がすっきりし、ぼかした位置が「どの建物か」読まれにくくなる＝プライバシーにも効く）。②将来、イベントの場所に小さな「灯籠」の glb を1個だけ置き、`model-emissive-strength: 1.5` で周りをほんのり照らす。アバターは今の画像のままでよい（model は重いので数を出さない）。
    - 出典：https://docs.mapbox.com/mapbox-gl-js/example/clip-layer/ ／ https://docs.mapbox.com/mapbox-gl-js/example/clip-layer-building/ ／ https://docs.mapbox.com/style-spec/guides/using-3d-models/ ／ https://docs.mapbox.com/mapbox-gl-js/example/add-3d-models-using-geojson-source/

43. **sky レイヤーの大気（`sky-atmosphere-sun`）は非推奨、fog の地平線＋ terrain で代用**
    - 良い点：昔の sky レイヤーは太陽の位置を［方位, 天頂角］で指定でき大気散乱で空を描くが、v2.9 以降は fog が推奨、globe では使えず将来なくなる予定。terrain は `raster-dem` に `exaggeration` を掛けるだけ。
    - ともしびでの取り入れ方：空は sky レイヤーを足さず、今の `setFog` の `high-color`／`horizon-blend` を「本物の太陽の高さ」で連続的に補間する（今は night / day / その他の3段階）。tone の切り替わり時に段差が出ないよう、`sunElev` から fog の色を毎分少しずつ計算する。terrain 1.6倍は zoom が高いと山が誇張されすぎるので、2D/3D 切り替え時の `easeTo` の pitch とセットで見直す。
    - 出典：https://docs.mapbox.com/style-spec/reference/layers/ ／ https://docs.mapbox.com/mapbox-gl-js/example/add-terrain/ ／ https://docs.mapbox.com/mapbox-gl-js/example/add-fog/

### ② 水面・川・湖を美しく

44. **Stamen の「暗い地図」の材料：水は暗くしても「青のまま」、夜モードと黒モードは別物**
    - 良い点：明るい地図を反転すると水が汚い茶色になる。暗い地図は「公園は緑のまま・水は青のまま、明るさだけ落とす」。また「夜に見る低コントラストの地図」と「昼に使う高コントラストの黒い地図」は目的が違い、1つで両方はうまくいかない。
    - ともしびでの取り入れ方：夜の水は紺の大地（#1A2148）より「暗いけれど彩度の高い青（例 #0E2E6A）」にして、陸より一段沈ませる（今の #163A78 は陸より明るく浮いて見える可能性）。光る線（`tm-water-glow`）は岸だけに細く、水面の中はほぼ無地にする＝「黒い水面に岸の灯が映る」夜の川らしさ。ともしびは夜に使うアプリなので、低コントラストの「夜モード」側に寄せ、道の金も明るすぎないよう上限を決める。
    - 出典：https://stamen.com/stamens-dark-map-materials/ ／ https://stamen.com/more-ways-to-make-your-maps-go-dark-mode/

45. **ゲームの軽い水面：平らな板＋流れる法線＋フレネル（斜めほど空を映す）＋岸の泡**
    - 良い点：頂点を動かさず、平らな板の上で波の高さ関数の傾きを法線にして光らせる。色は深さのグラデーション、斜めに見るほど空の色を映す（フレネル）、岸だけ泡。鏡のような反射（もう一度描く）は重いので、空の色を1つ読むだけで十分きれい。スマホでは深度バッファを使う泡は重いことがあるので任意に。
    - ともしびでの取り入れ方：ワールド（`world.js`）の大自然に「小さな池・浮島から落ちる水」を足すときの作り方。①板1枚、②法線は小さなノイズ画像を2方向にずらして読む、③色 = mix(深い紺, `fogC` の空の色, フレネル)、④月（夜）・太陽（夕方）の方向にだけ細い光の道（スペキュラ）、⑤岸の泡は深度を使わず「島からの距離」を頂点に焼いておく。ホタルの光がぼんやり映ると夜らしい。描画数は1増えるだけ。
    - 出典：https://gamedev.net/shaderlab/37-stylized-water-surface/ ／ https://unity.com/blog/engine-platform/nature-shaders-with-shader-graph-in-2022-lts ／ https://forum.godotengine.org/t/making-a-water-shader-in-godot-mobile/107378

### ③ 空と地上の色を合わせる

46. **Apple 天気：太陽の位置・雲・雨で背景が何千通りに変わる（地面の見た目と空がいつも一致）**
    - 良い点：背景のアニメーションが「太陽の位置」と「降水」を正確に映し、晴れ・曇り・雨・雪・霧・雷を昼夜それぞれに描き分ける（数千通り）。雨が降っていないときは雨のレーダーを下に回すなど、画面の並びも天気で変わる。古い端末（A12より前）では細かいアニメを止める。
    - ともしびでの取り入れ方：`scene(host, tone)` の空・霧・ホタルと、地図の fog、ワールドの THEMES を「同じ1つの入力（太陽の高さ＋天気）」から作る。例えば雨なら、説明画面の空も少し灰色に、ホタルは減らし、地図には `setRain`、ワールドは霧を濃く。ホームの時計の文字盤の色も同じ空の色から取る。遅い端末（`World.fps` が低い）は空のアニメだけ止めて静止画にする。
    - 出典：https://techcrunch.com/?p=2162347 ／ https://9to5mac.com/2021/09/24/ios-15-weather-app-hands-on/ ／ https://www.macrumors.com/guide/ios-15-weather-app/

47. **地球の昼夜の境目（ターミネーター）を本物の太陽の位置で描くアプリ（Flightglobe など）**
    - 良い点：太陽の真下の点（subsolar point）を天文の式で求め、地球の昼と夜をシェーダーでなめらかに混ぜる。境目のすぐ内側が「いま夕焼けの場所」になる。宇宙に光る太陽も置く。
    - ともしびでの取り入れ方：地図を一番引いたとき（globe 表示）に、昼の側は淡く・夜の側は紺にして「いま夜の地域＝灯がともっている地域」をひと目で見せる。計算は `sunElev` と同じ式で、世界を粗い格子（例 経度5°×緯度5°）にした GeoJSON の fill に太陽の高さで透明度を付けるだけ（毎分更新）。夕焼け帯（太陽の高さ -6°〜0°）はピーチ色にする。「地球のどこかで、誰かが同じ夜を過ごしている」というアプリの芯がそのまま絵になる。
    - 出典：https://apps.apple.com/app/id6767959306 ／ https://dqydj.com/day-night-world-map/ ／ https://www.amcharts.com/demos/day-and-night-world-map/

### ④ 夜景の都市を宝石のように

48. **NASA Black Marble：街灯ひとつまで拾う「夜の地球」は、雲のない合成画像**
    - 良い点：VIIRS の夜の光は高速道路の街灯ひとつ分まで拾える。都市は「明るい芯＋ぼんやり広がる光」、道路は光の糸になって都市同士をつなぐ。雲がない合成なので、光だけがくっきり宝石のように見える。
    - ともしびでの取り入れ方：夜の地図の道を「太い道ほど明るく、細い道は点の連なり」にする今の方向は正しい。足りないのは「都市の芯の明るさ」：建物の密度（`tm-mass` の source と同じ building レイヤー）を heatmap にして、密集地だけ金〜白のにじみを足す（zoom 12 以下で出し、14 以上で消す）。引いたときは都市が宝石の粒、寄ると道の光の糸、さらに寄ると灯、の3段で見え方が変わる。
    - 出典：https://www.nasa.gov/black-marble ／ https://www.earthdata.nasa.gov/learn/backgrounders/nighttime-lights ／ https://svs.gsfc.nasa.gov/gallery/earthat-night-imagery/

49. **Mapbox の「ホタル（firefly）」技法と heatmap：暗い地の上で点を光らせる**
    - 良い点：John Nelson の firefly 技法は「暗く彩度を落とした下地＋明るい点＋その点のぼかした光の輪」を重ねるだけで、データが光って見える。heatmap レイヤーは点の重み・半径・強さを zoom で変えられる。
    - ともしびでの取り入れ方：地図の「他の人の灯」を、引いたとき（zoom 11 以下）は1人ずつのアバターではなく heatmap の光のにじみ（色は金→白銀、`heatmap-radius` は zoom で大きく）にまとめる。寄るとアバターに切り替わる。点の数が多くてもDOMのマーカーを作らないので軽く、プライバシー的にも「ぼんやり光の集まり」だけになる。下地（colorLand）は今より少し彩度を落として光を引き立てる。
    - 出典：https://blog.mapbox.com/glow-effect-the-firefly-technique-23eff7297075 ／ https://docs.mapbox.com/mapbox-gl-js/example/heatmap-layer/ ／ https://blog.mapbox.com/building-with-building-footprints-22ac88b863bf

50. **Apple Maps の夜：夕暮れに「月明かりのグロー」へ切り替わり、標高・道・ランドマークを手作業で描く**
    - 良い点：夕暮れになると月明かりの光をまとった夜の見た目に自動で切り替わる。都市は標高の起伏、道の細部、手作りのランドマークで「その街らしさ」を出す（全部の建物を同じ重さで描かない）。
    - ともしびでの取り入れ方：ともしびは「建物は一軒ずつ見せない」と決めているので、ランドマークも原則出さない。ただ Standard の `show3dLandmarks`（東京タワー等）だけを夜に光らせるのは「その街らしさ」として相性がよい候補 → 未決定なので backlog に案として載せ、オーナーに確認する。月明かりは、夜の `tm-mass` の屋根（上面）に白銀のごく薄い色を足し（`fill-extrusion-vertical-gradient` は既にあり）、足元の金の flood light と「上は月・下は灯」の2色にすると宝石感が出る。
    - 出典：https://www.apple.com/newsroom/2021/09/apple-maps-introduces-new-ways-to-explore-major-cities-in-3d/ ／ https://apple.com/ca/newsroom/2022/03/apple-maps-delivers-new-beautifully-detailed-experiences-to-explore-canadian-cities

### 3周目メモ
- **最優先の確認事項**：`colorWater`・`colorGreenspace` は公式では GL JS v3.11.1 から。今の v3.9.0 では効いていない可能性がある（39番）。
- 雨・雪（41番）は v3.9.0 で使える。天気APIは外部通信が増えるので、オーナーの方針確認（位置を外に送る範囲）が必要。
- ランドマーク（50番）は「建物を一軒ずつ見せない」の決定に触れるので、案として backlog へ。
- docs.mapbox.com はこの環境のネットワーク許可外で直接開けなかった（検索結果の抜粋で確認）。値の細部は公式ページで再確認すること。

## 4周目（2026-12-08 リサーチ：①毎日ちょっと開きたくなる「お題・ひとこと」 ②流れ星・願いごと・小さなサプライズ ③マイページ・記録の見せ方）
※ロゴ・キャラ・画像はまねず、「考え方」だけ取り入れる。通知の性格（未決定3）・15分離れたとき（未決定6）には触れず、どれも案として書く。

### ① 毎日ちょっと開きたくなる「小さなお題・ひとこと」

51. **Stoic：朝は「準備」、夜は「ふりかえり」。お題は日替わりで、自分で選び直せる**
    - 良い点：朝と夜で役割の違う短い書き込みを用意し、「考えるきっかけになる問い（prompt）」を毎回出す。どの問いを出すかは自分で選べる。一方レビューでは「同じ問いが何度も出る」「名言が日替わりで更新されなくなった」が不満として挙がっていて、お題は“ちゃんと毎日変わる”ことが大事だとわかる。
    - ともしびでの取り入れ方：「いま、何してる？」の下に、その夜だけの小さなお題を1行（例「今夜、いちばん明るかったものは？」「窓の外、何の音がする？」）。答えなくても灯せる（任意）。お題は 60〜90個を用意して日付から決め（同じ夜はみんな同じお題＝「誰かも同じ問いに答えている」感じ）、30日は同じものを出さない。時間帯 `tone()` で言い回しを変える（dusk：「今日の終わりに」、night：「眠る前に」）。答えは自分だけに見える小さな日記として保存（localStorage）。
    - 出典：https://apps.apple.com/us/app/stoic/id1312926037

52. **How We Feel（Yale の Mood Meter）：気分を「元気さ×心地よさ」の2軸・4色で選ぶ**
    - 良い点：まず4つの色の区画（元気で心地いい／元気で心地わるい／静かで心地いい／静かで心地わるい）から選び、次にその中の言葉を選ぶ2段階。色が濃いほど強い気持ち。言葉が見つからない人でも指1本で答えられ、あとで「分析」画面で傾向が見える。基本機能は無料。
    - ともしびでの取り入れ方：ステータス入力に任意の「今夜の灯の色あい」を1タップで足す案。横軸＝ほっとする↔ざわざわ、縦軸＝しずか↔げんき の小さなすりガラスの四角を指でなぞると、灯の炎の揺れ（静か＝ゆっくり、げんき＝はずむ）と色の温度（ほっと＝金、ざわざわ＝ラベンダー寄り）が変わるだけ。文字にしないので他人には「気分」ではなく「灯のゆらぎ」として届く（気分を言葉で公開しない＝やさしい）。記録は下の53・57の「夜のピクセル」に使える。
    - 出典：https://medicine.yale.edu/news-article/the-how-we-feel-app-helping-emotions-work-for-us-not-against-us/ ／ https://www.unh.edu/health/mood-meter ／ https://apps.apple.com/us/app/how-we-feel/id1562706384

53. **Duolingo：「デイリークエスト」3つ＋「フレンドクエスト」（2人で1つの目標）**
    - 良い点：毎日3つの小さな目標があり、全部できると宝箱。週1回、お互いフォローしている友達と自動でペアになり、2人で1つの目標を達成する（勉強している言語がちがってもOK）。友達がいない人も参加できるように自動マッチングを追加し、設定でオフにもできる。逆に2025年には「ペアの相手が勝手に変わる」不具合が不満を呼んだ。
    - ともしびでの取り入れ方：「今夜の小さな灯しごと」を3つだけ（例：①灯す ②誰かの灯に表情を返す ③ワールドの広場をひとつ歩く）。全部できたら、マイページの光る球がひとつ「ぽっ」と明るくなる程度のごほうび（ポイント加算は控えめ）。「ふたりの灯」：友達と2人で1週間に合わせて7回灯すと、2人の灯の間に細い光の糸が地図とワールドに出る（数字の競争にしない、オフにできる、ペアは自分で選ぶ）。
    - 出典：https://blog.duolingo.com/friends-quests/ ／ https://blog.duolingo.com/product-highlights/ ／ https://piunikaweb.com/2025/11/05/duolingo-friend-quest-bugged/

54. **Finch：鳥が「冒険から帰ってきて」短い発見を話してくれる**
    - 良い点：セルフケアで貯めたエネルギーで鳥が冒険に出て、帰ってくると「見つけたもの」を短い文章で話してくれる。選んだ答えで鳥の性格が少しずつ変わる。ふりかえりの書き込み欄（感謝・ひとりごと）もある。レビューでも「帰ってきた鳥の一言を読むのが楽しみ」と書かれている。
    - ともしびでの取り入れ方：灯した翌晩にアプリを開くと、灯の子が「ゆうべ、灯籠のそばで○○を見つけたよ」と1行話す（○○は前の夜に自分が灯した場所のまわりの時間帯・月の形・その夜のお題の答えから作る。例「月がまるかったから、川が金色だったよ」）。灯の子の表情は8種の中から内容に合うもの（きらきら・うっとり等）。文章は端末の中でテンプレートを組み合わせるだけ（サーバー不要）。28番（罰しない）と同じく、灯さなかった夜の翌日は話がないだけで、悲しい顔はしない。
    - 出典：https://www.engadget.com/apps/this-self-care-virtual-pet-is-helping-me-get-my-act-together-160027169.html ／ https://www.bustle.com/wellness/finch-app-review-features-price ／ https://apps.apple.com/app/id1528595748

### ② 夜空の流れ星・願いごと・小さなサプライズ

55. **あつまれ どうぶつの森：流れ星に願う→翌朝、浜辺に「星のかけら」**
    - 良い点：夜空に流れ星が来た瞬間にボタンを押すと願いごとをする（星が黄色くきらっとして届いたとわかる）。願った数だけ、次の朝に浜辺へ「星のかけら」が流れ着く。流れ星の夜は朝のお知らせで予告され、季節によってかけらの種類（星座）が変わる。「夜の行動が、次の日の小さな贈り物になる」つながりが気持ちいい。
    - ともしびでの取り入れ方：ホームの地図（夜のときだけ）と、ワールドの空に、まれに流れ星（1夜に数回、時刻は端末でランダム）。見つけてタップすると「願いごと」を一行書ける（書かなくてもタップだけでいい）。灯す演出の鈴（`chime()`）を1音だけ高く鳴らし、星が金にきらっとする。翌晩に開くと、灯籠の足元に「星のかけら」が1つ置いてあり、タップすると自分の願いごとが白銀の文字でもう一度浮かぶ。かけらはマイページに季節の星座の形で並ぶ（冬はオリオン等）。流れ星は SVG/CSS の1本の線で十分軽い。本物の流星群の日（ふたご座流星群 12月中旬など）は少し多めに。
    - 出典：https://play.nintendo.com/news-tips/comics/how-to-wish-on-a-star-animal-crossing-new-horizons/ ／ https://nookipedia.com/wiki/Star_fragment

56. **Sky 星を紡ぐ子どもたち：「今日のろうそく」は毎日べつの場所に灯る＋たまに起きる「闇の噴火」**
    - 良い点：毎日、ある1つのエリアにだけ「宝物のろうそく」が4本出て、エリアは日ごとに順番に移っていく。デイリークエストも同じ場所の近くで出るので、毎日ちがう景色を歩く理由が生まれる。さらに「シャードの噴火」がほぼ毎日、決まった時刻表なしにどこかで起きて、行けば少し多めのごほうび。
    - ともしびでの取り入れ方：ワールドの5つの広場（大自然・スタジアム・シアター・遊び場・図書館の森）を日替わりで「今夜の灯籠の広場」に。その広場にだけ小さな灯籠が3つ浮かび、ふれると火がうつる（ポイント少し）。広場カードの光る枠（`--ga`）をその夜だけ金に。日付から決めるのでサーバー不要、全員同じ広場になり「今夜は図書館の森にみんな集まる」が自然に起きる。たまの出来事（例：大自然でホタルが一斉に舞い上がる「ほたる時雨」）は不定期・予告なしの小さなサプライズとして1夜に1回まで。
    - 出典：https://sky-children-of-the-light.fandom.com/wiki/Quests ／ https://thatgamecompany.helpshift.com/hc/fr/17-sky-mobile-switch/faq/1099-what-are-shard-eruptions/ ／ https://pcgamer.com/games/mmo/sky-children-of-the-light-seasonal-candles-locations

57. **Pokémon Sleep：夜は寝るだけ、朝に「だれが来ていたか」の結果発表と、めずらしい寝顔の図鑑**
    - 良い点：夜の間は何もしなくていい。朝に開くと、カビゴンのまわりにポケモンが集まっていて「どんな寝顔だったか」がわかる。寝顔は★1〜★4のめずらしさがあり、集めると図鑑が埋まる。続けるほどめずらしいものが出やすくなる＝開く理由が「朝の結果発表」にある。
    - ともしびでの取り入れ方：灯した夜の翌日に開くと「ゆうべ、あなたの灯のそばを通った灯」の数を、地図の上に小さな光の足あとで一瞬見せる（人数の大きさは数字ではなく、光の粒の数・3段階）。めずらしさの要素は「灯の子の寝顔」に：明け方（`sunTimes` の夜明け）をまたいで灯していると、マイページに灯の子の「ねむり顔」のカードが1枚届く（月の形×季節で数十種類、★のめずらしさ付き）。描き置きは既存の顔パッチ（うっとり等）の色違い・小物違いで作り、新しい3D描画は増やさない。
    - 出典：https://www.pokemon.com/uk/app/pokemon-sleep ／ https://bulbapedia.bulbagarden.net/wiki/Sleep_style

### ③ マイページ・記録の見せ方

58. **Daylio：「Year in Pixels」— 1年を1日1マスの色で見せる**
    - 良い点：毎日の記録がその日の気分の色で自動的に1マスになり、1年が1枚の色のモザイクになる。活動を選ぶと、その活動をした日だけが光る。月ごとの折れ線や平均の棒グラフもあるが、パッと見て一番うれしいのはこの一枚。
    - ともしびでの取り入れ方：マイページに「わたしの夜空」：1年＝365個の小さな星（12列×約31行、または月ごとの円）。灯した夜だけ星が灯り、色は灯した時間帯（dusk＝橙、blue＝青、night＝金、dawn＝ラベンダー）か、52番の「灯の色あい」。灯さなかった夜は「暗い」のではなく、ごく淡い紺の点（空いている＝失敗ではない）。タップするとその夜のお題の答え（51）と願いごと（55）が出る。SVG 1枚（円365個）で軽い。12月末にはこの夜空をそのまま、1周目22（Wrapped）のふりかえりの最初の1枚にする。
    - 出典：https://en.wikipedia.org/wiki/Daylio ／ https://daylio.net/ ／ https://play.google.com/store/apps/details?id=net.daylio

59. **Apple Fitness（アクティビティリング）：3つの輪を「閉じる」気持ちよさ、休みの日は輪を一時停止できる**
    - 良い点：「ムーブ・エクササイズ・スタンド」の3つの輪が1日ぶんの進み具合を表し、閉じると祝ってくれる。目標は曜日ごとに変えられ、休みたい日は輪を一時停止できる（連続が切れない）。年に一度の「みんなで輪を閉じる日」には限定のバッジが出る。
    - ともしびでの取り入れ方：ホームの時計のリング（夜の進み具合）はそのままに、マイページの光る球の外側に細い「今週の灯の輪」（7つのしずく形の目盛り）。7つ全部でなく、自分で決めた回数（例：週3回）で輪が閉じる＝目標を自分で軽くできる。「お休みの週」ボタンで輪を止めても連続は切れない（1周目17のストリークフリーズと同じやさしさ）。年に一度の「みんなで灯す夜」（例：冬至の夜）は、その夜に灯した人だけ灯籠に小さな記念の飾りがつく。
    - 出典：https://www.apple.com/newsroom/2025/04/get-active-with-apple-watch/

60. **Strava：自分だけの「パーソナルヒートマップ」と、年末の「Year in Sport」**
    - 良い点：自分が走った道が地図の上で光る線として重なり、行った回数が多いほど明るい（見られるのは自分だけ）。年や種目で絞り込める。年末の Year in Sport は、その人の「目立ったところ」だけを選んでカードにし、ほかのアプリに共有できる（毎年 12 月上旬〜1 月下旬の期間限定）。
    - ともしびでの取り入れ方：マイページに「わたしの灯の地図」：自分が灯した場所を、地図の上に金の小さなにじみとして重ねる（自分だけが見られる・端末の中だけ、`S.fuzz` でぼかした位置のまま使う＝正確な場所は保存しない）。よく灯す場所ほど明るい。ほかの人には絶対に出さない。年末（12月中旬〜1月）だけ「わたしの夜 2026」：58の夜空・灯した回数・いちばん多かった時間帯・お気に入りの広場を4枚のカードにし、画像として保存できる（位置の地図はカードに入れない）。
    - 出典：https://support.strava.com/hc/en-us/articles/216918467-Personal-Heatmaps ／ https://medium.com/strava-engineering/personal-heatmaps-f51d15a0db2b ／ https://9to5mac.com/2023/12/15/stravas-personalized-year-in-sport-now-available/

### 4周目メモ
- 51（今夜のお題）・55（流れ星と星のかけら）・58（わたしの夜空）は、端末の中だけで作れてサーバー不要。3つがつながる（お題の答えと願いごとが夜空の星に入る）ので、まとめて1つの「夜の記録」として計画すると無駄がない。
- 53「ふたりの灯」・57「通った灯の数」は友達・他人の情報が要るので、サーバーができてから。友達の扱い（未決定1・2）にも関わるので案として backlog へ。
- 通知で予告する（どうぶつの森の朝の予告のような）案は、通知の性格（未決定3）に関わるので今回は書かない。アプリを開いたときに気づく形だけにした。
- 60 の「灯の地図」は位置の記録を端末に残すので、保存するのはぼかした位置だけ・消せるボタン付き、をオーナーに確認する。
- Apple Fitness のリングの演出の細部、Finch の冒険の文章の中身は公式の詳しい資料が見つからなかった（ストアの説明・レビュー記事で確認）。

## 5周目（ソーシャルな世界・広場・ゲームの本格調査）
これまでの調査は描画と「続けたくなる仕組み」が中心で、「みんなで過ごす場所が、なぜ分かりやすく楽しいか」をほとんど見ていなかった。今回は、知らない人と同じ場所で過ごすゲーム・アプリを、画面と操作の流れのレベルで見た。各項目は「何を見たか → なぜ効くか → ともしびで何を真似するか（形は別、コピーはしない）→ 出典」。
※この環境ではゲーム会社やニュースのページを直接開けない（ネットワークの許可外）ため、Web検索の結果の要約・抜粋で確かめた。数値はそこで確認できたものだけを書き、確認できなかったものは「未確認」と書いた。

### ① ソーシャルな3D世界

61. **Sky 星を紡ぐ子どもたち：知らない人は「名前も文字もない姿」から始まり、ろうそくを差し出して初めて「出会う」**
    - 見たこと：初めて会った人には名前も文字チャットもない。近づいてろうそくを差し出し、お互いに灯がつくと「出会い」になり、自分でその人に名前をつける。そこから「手をつなぐ → ハイタッチ → ハグ → 文字チャット」と、友情の星座でろうそくを払って一段ずつ解放する（文字チャットはろうそく3本、ハイタッチ・ハグのあと）。開発者は「匿名だと人は攻撃的になる。最初の身元をなくし、信頼を積んでから話せる設計にした」と説明している。
    - なぜ効く：最初に交わすのが言葉ではなく「光を差し出す」動作なので、荒らしが入り込みにくく、言葉が通じない相手ともつながれる。関係が深まるたびに新しい動作が増えるので、もう一度会いたくなる。
    - ともしびでは：ワールドで知らない人に最初にできることは「灯を分ける（タップで小さな火の粉が飛ぶ）」だけにする。お互いに分け合ったら「灯の縁（えにし）」ができ、自分だけが見える呼び名をつけられる。吹き出しの自由入力は、縁ができた相手か、定型のことば（66）から始める。「灯を分ける → 並んで座る → 一緒に歩く → 自由に話す」と段を作る。
    - 出典：https://www.pcgamer.com/games/mmo/sky-children-of-the-light-add-friend-text-chat ／ https://gamesbeat.com/jenova-chen-how-to-foster-positive-human-connections/ ／ https://www.bluestacks.com/blog/game-guides/sky-children-of-the-light/scol-beginner-guide-en.html ／ https://thatgamecompany.helpshift.com/hc/faq/1453-what-is-the-player-to-player-friendship-system-how-do-i-unlock-abilities-with-my-friend/

62. **Sky：チャット用の「ベンチ」（真ん中にろうそくがある石のベンチ）＝話す場所が物として置いてある**
    - 見たこと：まだ友達でない相手とは、各地にある小さな石のベンチ（真ん中にろうそく）に並んで座り、ろうそくを灯すとその場だけの1対1の文字チャットができる。人の多いベンチは、話したい人が集まる場所になっている。公開の文字チャット（全体チャット）は無い。
    - なぜ効く：「どこで話せるのか」が、ボタンでなく世界の中の物で分かる。座る＝話したい合図なので、話しかけてよいかどうかで迷わない。立ち去れば会話も終わる。
    - ともしびでは：各広場に「灯籠のベンチ（縁台）」を2〜3か所置く。座ると頭の上に小さな「お話しOK」の火が灯る。隣に誰かが座るとそこだけの会話になる（立てば終わり）。いまの「画面下の入力欄にいきなり打つ」を、「ベンチに座ると入力欄が出る」に変える。
    - 出典：https://www.appgamer.com/sky-children-of-the-light/strategy-guide/how-can-i-chat-with-other-players-in-sky-children-of-the-light ／ https://www.pcgamer.com/games/mmo/sky-children-of-the-light-add-friend-text-chat

63. **Sky：ことばの要らない「鳴き声（ホーン）」と、ろうそくを灯してあげる合図**
    - 見たこと：画面をタップするだけで短い鳴き声が出る。短く1回は「こんにちは」、何回も鳴らすと「わくわく・こっち見て」。他人のろうそくを灯してあげるのは「ありがとう・一緒にどう？」の合図。生き物も鳴き声や近さに反応する。
    - なぜ効く：文字を打たなくても、一番安い操作で「ここにいるよ」を伝えられる。言語の壁もない。
    - ともしびでは：アバターをタップすると「ぽっ」と灯が明るくなり、やさしい音が鳴る（`chime()` を短く）。2回で「ぽぽっ」（うれしい）。周りの人の灯籠も少しだけ明るく応える。ホタルも寄ってくる（`wzFF` の仕組みを流用）。
    - 出典：https://sky-project-b9d92.web.app/assets/articles/article-sky-social.html（ファンのまとめ） ／ https://sky-children-of-the-light.fandom.com/wiki/Expressions

64. **Sky：ハブ「ホーム」は小さな島。扉（ポータル）が行き先を示し、戻る輪がある**
    - 見たこと：ホームは水に囲まれた小さな島で、初心者も上級者も出発前にここに集まる。行き先はそれぞれの「扉」で選ぶ。直前にいた場所へ戻る小さな輪（リターンの祠）もある。操作は左半分で歩く・右半分でカメラ、右上を軽く触ると歯車が出て、そこから設定やホームへの扉が開く（普段はUIがほとんど見えない）。
    - なぜ効く：行き先が「メニューの文字」ではなく「世界の中の扉」なので、何がどこにあるか体で覚える。UIが隠れているので景色が主役。
    - ともしびでは：ワールドの真ん中の大時計のまわりを「ホーム」にし、5つの広場へは光の門（扉）で行く。門の上にその広場の絵と「いま◯人」。俯瞰の広場カード（`.wd`）の横スクロールは、門をタップできない人のための補助に下げる。ワールドの中では上のボタンを「戻る」1つだけにし、ほかは右上の小さな丸に畳む。
    - 出典：https://sky-children-of-the-light.fandom.com/wiki/Home ／ https://thatgamecompany.helpshift.com/hc/en/13-sky-beta/faq/401-how-do-i-access-the-utility-settings-menu-how-do-i-change-my-game-settings/ ／ https://www.gamezebo.com/reviews/sky-children-of-the-light-review-an-auditory-and-visual-masterpiece-that-were-blessed-to-have-on-mobile/

65. **あつまれ どうぶつの森：リアクションは8つの輪（ホイール）で、頭の上に絵で出る**
    - 見たこと：ボタン1つでリアクションの輪が開き、8つの枠に好きなリアクションを入れ替えられる。選ぶと自分のキャラの頭の上と周りに絵が出て、ボイスチャットなしでも気持ちが伝わる。リアクションは住民から1日1つずつ覚える（全部で44）。
    - なぜ効く：文字より速く、言葉が違う相手にも通じる。「覚える」楽しみもある。絵は吹き出しの文字と形が違うので、見間違えない。
    - ともしびでは：灯ボタン（ワールドでは右下）を長押しで6〜8個の「灯のしぐさ」の輪：ゆらゆら（うれしい）・ぱちぱち（すごい）・しゅん（さみしい）・ふわぁ（ねむい）・ぽっ（ありがとう）・？（はてな）。アバターの8表情（にっこり…はてな）と対応させれば、新しい絵を描かずに済む。毎晩1つ、お題（第8弾）に答えると新しいしぐさを1つ覚える。
    - 出典：https://www.gamesradar.com/au/animal-crossing-new-horizons-reactions/ ／ https://www.nintendolife.com/guides/animal-crossing-new-horizons-reactions-list-how-to-unlock ／ https://www.imore.com/animal-crossing-new-horizons-all-reactions-you-can-unlock

66. **Among Us の「クイックチャット」：決まった文の組み合わせだけで話せる安全なモード**
    - 見たこと：7つの分類（疑う・仲間・場所・発言・質問・返事など）から文を組み立てて送る。自分で文字は打てない。13歳未満とゲスト（アカウントなし）は自動でこのモード。
    - なぜ効く：荒らしやNGワードの心配がほぼ無いまま、ちゃんと会話のやり取りになる。日本語が苦手な人・外国の人とも通じる（訳すのは決まった文だけ）。
    - ともしびでは：知らない人への最初の吹き出しは「夜の定型文」から選ぶ：「こんばんは」「ねむれない」「いま勉強中」「おつかれさま」「いい夜だね」「おやすみ」＋今夜のお題の答え。定型文は前もって各言語に訳しておけるので、翻訳APIを呼ばずに外国の人とも通じる。自由入力は縁（61）ができてから。
    - 出典：https://among-us.fandom.com/wiki/Quick_Chat ／ https://www.internetmatters.org/hub/news-blogs/is-among-us-multiplayer-game-safe-for-children/ ／ https://www.esafety.gov.au/key-topics/esafety-guide/among-us

67. **あつまれ どうぶつの森：島に来てもらう入口は「空港の門」。門を閉じれば誰も来ない。道具を使えるのは「親友」だけ**
    - 見たこと：知らない人を呼ぶときは一時的なパスワード（ドードーコード）を渡す。島の持ち主は空港で「門を閉めて」と言えば新しい人が来なくなる。オンラインは最大8人。友達と「親友」を分け、島を壊せる道具（オノ・スコップ）は親友しか使えない。いっぽう、人が来るたびに流れる長い到着の演出は不評。
    - なぜ効く：「誰が入れるか」「何ができるか」が、世界の中の門と人の区分で分かる。一方で、演出が長すぎると集まる楽しさが削られる。
    - ともしびでは：島をつくる画面（公開範囲・最大人数）はそのままに、島の入口に「門の灯籠」を置き、灯っている＝入れる、消えている＝閉じた、と見た目で示す。島の主は門の灯籠をタップで開け閉め。入るときの演出は0.6秒以内（雲がほどけるだけ）。
    - 出典：https://en-americas-support.nintendo.com/app/answers/detail/a_id/49136/~/how-to-start-a-local-or-online-multiplayer-game-%28animal-crossing%3A-new-horizons%29 ／ https://gamesbeat.com/animal-crossing-new-horizons-online-guide-how-visiting-islands-works/ ／ https://kotaku.com/nintendo-has-made-animal-crossing-visits-as-annoying-as-1842886629

68. **あつまれ どうぶつの森：最初の1日は「テントを張る → 焚き火の歓迎会」。説明は案内役が行動の中でする**
    - 見たこと：起動するとたぬきちの案内役（まめきち・つぶきち）が島の設定を手伝い、最初の日はテントの場所を自分で選び、夜はみんなで焚き火を囲む。案内所（たぬきち）は24時間開いていて、困ったらそこへ行けばよい。DIYは作業台の前で教わる。
    - なぜ効く：説明の画面を読むのではなく、「場所を選ぶ」「集まる」という行動そのものが説明になる。迷ったら行く場所が1つ決まっている。
    - ともしびでは：説明3枚（`scene()`）の後、最初の夜は「自分の灯籠を置く場所を、ホームの島で選ぶ」→「焚き火のまわりに、いまワールドにいる人の灯が集まってくる（いなければ仮の灯）」で終える。困ったときの場所として、大時計の下に「灯守（ともりもり）」の小さな灯籠を置き、タップで遊び方の短い説明。
    - 出典：https://play.nintendo.com/news-tips/tips-tricks/animal-crossing-new-horizons-discover-tips/ ／ https://www.nintendo.com/au/news-and-articles/start-deserted-island-life-right-with-these-animal-crossing-new-horizons-tips/ ／ https://thonky.com/animal-crossing-new-horizons/your-first-day

69. **ZEPETO：ワールドの標準UIは「ホーム」と「チャット」だけ。吹き出しは話した人の頭の上に少しだけ出て消え、チャット欄は畳める**
    - 見たこと：ZEPETO のワールド（Unity製）で最初から用意されるUIは、ホームとチャットの2つだけ。そのほかは作る人に任される。チャットは最近の数行＋入力欄＋送信、話した人の頭の上に吹き出しが少しの間だけ出る。スマホでは一覧を畳める。「スマホ向けに最適化しているので、最初のアイデアを削った」と制作者。
    - なぜ効く：常に出ているUIが最小なので、景色と人が主役になる。会話は「頭の上（いま）」と「一覧（あとで読む）」の2段。
    - ともしびでは：未決定4（部屋のチャット：吹き出しで流れて、下から履歴を引き出せる）はこの形が正解に近い。ワールドの常設UIは「戻る」「灯ボタン（しぐさ・話す）」「履歴の取っ手」の3つだけにする。
    - 出典：https://naverz-group.readme.io/studio-world/docs/official_ui_faq ／ https://wikidocs.net/346410 ／ https://kr.linkedin.com/in/daeunkyliejung

70. **Roblox の吹き出しチャット：頭の上に出る・決まった時間で消える・カメラから遠いと出ない**
    - 見たこと：標準の吹き出しは頭の上に出て、しっぽ（三角）が付き、濃い灰色の文字。決まった時間で薄れて消え、カメラから一定の距離より遠い人の吹き出しは出ない。人気のたまり場（Brookhaven など）では、遊ぶより「20分しゃべって、着飾って、のんびりする」人が多いと開発者。
    - なぜ効く：近い人の声だけが聞こえる現実の感覚になり、画面が文字だらけにならない。たまり場の主役は「ゲーム」より「自分を見せる・眺める」こと。
    - ともしびでは：吹き出しは近い順に最大3つ、遠い人のものは「…」の小さな灯だけ（CLAUDE.md の「近い人ほどはっきり見える」と同じ考え）。8秒で消える。アバターの色・表情を変えて見せ合う「鏡の灯籠」を広場に置く（着せ替えはたまり場の主役）。
    - 出典：https://create.roblox.com/docs/chat/bubble-chat ／ https://www.gamedeveloper.com/design/roblox-devs-say-socialization-is-what-makes-the-creator-led-sandbox-tick

71. **Fortnite のパーティーワールド／パーティーアイランド：勝ち負けのない「ただ一緒にいる」専用の島**
    - 見たこと：もともと Fortnite で人と過ごすには試合やクリエイティブに入るしかなかった。そこで勝負のない「パーティーワールド」（ユーザーが作るたまり場）と、いつでも開いているパーティーアイランドを用意した。Epic の条件は「人と人のやり取りを生み、新しい友達ができるか、友達と新しい遊び方ができること」。
    - なぜ効く：「何もしなくていい場所」が公式にあると、試合の合間や一人のときも居られる。
    - ともしびでは：5つの広場とは別に、ハブ（大時計の下）を「何もしなくていい場所」として作り込む：焚き火・ベンチ・ホタル・流れ星。ゲームも通話もせず、灯を置いて眺めるだけで良い、を公式にする。
    - 出典：https://www.gamespot.com/articles/fornite-adds-party-worlds-to-give-you-a-space-to-hang-out-with-friends/1100-6498449/ ／ https://www.matthewball.co/all/epicprimer5

72. **原神：ワープポイントは「白いひし形に青い中心」、まだ使えない所は灰色。地図を開くと霧が晴れていく**
    - 見たこと：ワープポイントは地図上で形と色が決まったアイコンで、まだ起動していない所は灰色。七天神像やワープを起動すると、その周りの地図の霧が晴れる。マルチプレイは「メニュー → マルチプレイ → 参加を申請」で、最大4人。
    - なぜ効く：形と色だけで「行ける・まだ行けない」が分かる。霧が晴れる＝行ったことの記録が地図そのものになる。
    - ともしびでは：ワールドの全体地図（spec-005 の【D】）を作るときは、広場の門を「1つの形（灯籠のしずく）＋広場の色」に統一し、行ったことがない広場は灰色＋霧。一度行くと霧が晴れる。参加は「入れてもらう申請」ではなく、公開の島ならタップで入れる（申請は友達だけの島）。
    - 出典：https://www.hoyolab.com/article/5921298 ／ https://www.gamepur.com/guides/all-genshin-impact-icons-and-meanings ／ https://rpgsite.net/feature/12236-genshin-impact-multiplayer-guide-how-to-begin-co-op-mode-with-friends ／ https://kellielu.squarespace.com/blog/redesigning-genshin-impacts-open-world-exploration-waypoints-amp-currency

### ② 一緒に遊べる軽いミニゲーム

73. **あつまれ どうぶつの森「虫取り大会」：3分間で捕まえた数がポイント。網は壊れない**
    - 見たこと：係の人に話しかけると3分の制限時間が始まり、捕まえた虫ごとにポイント。10ポイントで景品1つ、合計200・300ポイントで銀・金のトロフィー。大会の3分の間は網が壊れない。
    - なぜ効く：短く、始め方が「話しかける」だけ、失敗しても損がない。景品が「回数」でたまるので下手でも続けられる。
    - ともしびでは：大自然の広場で「ホタル集め 3分」。指でなぞった線の上のホタルが灯籠に入る。集めた数が光る球（マイページ）に足される。同じ広場の人が集めたホタルは空に昇って星になり、みんなの合計で夜空が明るくなる（競争ではなく合計）。
    - 出典：https://www.gamespot.com/articles/animal-crossing-bug-off-guide-prizes-event-hours-t/1100-6479940/ ／ https://www.nintendolife.com/guides/animal-crossing-new-horizons-bug-off-event-date-start-time-flick-and-rewards-explained

74. **Fall Guys：1ラウンドが短く、目的がひと目で分かる。人数は「ちょうどいい混乱」の60人**
    - 見たこと：1回のショーは数ラウンドで、最後まで残っても約15分。どのラウンドが来るか分からない。開発者は「目的がとてもはっきり分かること」「操作の単純さ」を重視し、100人では簡単な面でも混みすぎてつまらなかったので60人にした。テレビのゲーム番組（風雲たけし城など）がもと。
    - なぜ効く：誰でも見た瞬間にルールが分かる。人数が多いこと自体が面白さになる。
    - ともしびでは：ゲームの説明は「1文＋絵1枚」で済むものだけを作る（ルール説明の画面は作らない）。人数が多いほど楽しくなる遊び（灯を同時に上げると大きな灯になる、など）を選ぶ。
    - 出典：https://gamesbeat.com/fall-guys-ultimate-knockout-how-mediatonic-crafted-a-cute-battle-royale/ ／ https://www.pcgamesn.com/fall-guys/player-count ／ https://www.digitaltrends.com/game-reviews/fall-guys-review/

75. **Club Penguin：ゲームが「部屋の中の物」として置いてある（そり滑りは山の上、4人まで）**
    - 見たこと：そり滑りはスキー山にあり、最大4人で順位ごとにコイン（20・10・5）。四目並べ（Find Four）やマンカラなどのテーブルゲームも部屋の机に置かれている。カードジツは、嵐の夜に謎の扉が開いて登場した（「最高のゲームデザインは、空の部屋と鍵のかかった扉」）。
    - なぜ効く：ゲームの場所に行く＝遊ぶ合図。机に座っている人を見れば「あそこで遊べる」と分かる。謎の扉は「次の夜」への期待になる。
    - ともしびでは：遊び場の広場に、「ちぐはぐ灯籠」の机（2〜4人）を物として置く。座っている人の灯が見えるので、空いていれば隣に座るだけで参加。新しいゲームは「閉じた扉」として先に置いておき、ある夜に開く。
    - 出典：https://clubpenguin.fandom.com/wiki/List_of_Games ／ https://www.rocketsnail.com/games/card-jitsu ／ https://www.gabtoschi.com/blog/club-penguin-minigame-ranking

76. **Gather：ゲームは「近づくか、触ると開く物」。テトリスなどを部屋に置ける**
    - 見たこと：Gather では、物に近づくか、クリックすると中身が開く（インタラクティブオブジェクト）。ブラウザのゲーム（コードネーム、お絵描きバトル、ゴルフ、テトリス）を物として置ける。
    - なぜ効く：ボタン一覧ではなく、場所と物で遊びを見つける。近くにいる人と自然に一緒になる。
    - ともしびでは：広場の物（机・ベンチ・スクリーン・望遠鏡）は、近づくと足元に光の輪が出て「◯◯で遊ぶ」の小さな札が出る。札は吹き出しと違う形（77のA節：四角に近い札＋アイコン）。
    - 出典：https://support.help.gather.town/articles/5512361772-interactive-objects ／ https://support.help.gather.town/articles/3885883749 ／ https://www.gather.town/blog/best-online-games-for-remote-teams-(free-easy-to-play)

77. **Discord Activities：通話の中のロケットのボタンから、ゲームや動画を一緒に始める**
    - 見たこと：ボイスチャンネルのロケットのボタンでアクティビティの棚が開く。最初は8つ（パターゴルフ「Putt Party」が無料）。ほかの人は「アクティビティに参加」で入る。お絵描き伝言ゲーム（Gartic Phone）、チェスなど。
    - なぜ効く：「話している人たち」に遊びを重ねるので、相手を探す手間がない。
    - ともしびでは：島で通話中（`.call`）に「重ねる」のボタン1つ → 棚（一緒に見る・ちぐはぐ灯籠・夜の絵しりとり）。CLAUDE.md の「動画やゲームも重ねて使える」の入口をここに決める。
    - 出典：https://discord.com/blog/server-activities-games-voice-watch-together ／ https://www.techradar.com/features/discord-activities-might-be-its-most-ingenious-addition-yet ／ https://docs.discord.com/developers/platform/activities

78. **Pokémon GO のレイド：その場の人とリモートの人が同じロビーに集まる（リモートは5人まで、全体20人）**
    - 見たこと：レイドには最大20人、リモートレイドパスで遠くから入れるのは5人まで。いっぱいなら新しいロビーに入る。ロビーの右上のグループコードで友達を呼べる。
    - なぜ効く：「知らない人と一緒に、短い時間だけ、同じ目標」を自然に作る。人数の上限で混みすぎない。
    - ともしびでは：「灯台を灯す」レイド風のイベント：夜の決まった時刻に、地図の上の大きな灯台に、その場の近くの人（ぼかした400m圏）と遠くの人が灯を送る。全員の灯の合計で灯台が灯り、ワールドの空に光の柱。上限は1つの灯台に20人、いっぱいなら次の灯台。
    - 出典：https://niantic.helpshift.com/hc/faq/2487-joining-raids-remotely ／ https://www.gamespot.com/articles/pokemon-go-remote-raids-how-to-get-remote-raid-pas/1100-6476848/

79. **Pikmin Bloom の「花植え」と「おおきな花」：みんなが植えた花が地図に残る。誰が植えたかは出ない**
    - 見たこと：歩くと花が植わり、地図の上で誰からも見える（誰が植えたかは出ない）。「おおきな花」の半径40mの中に植えると育ち、300本で咲く。人が多いほど早く咲く。「みんなと」モードでは近くの人の位置・Mii・ピクミンの隊列が見えるが、ユーザー名は出ない。
    - なぜ効く：知らない人と「同じものを育てた」感覚だけが残り、個人は特定されない。地図そのものが共同作品になる。
    - ともしびでは：灯した場所に小さな「灯の花」が一晩だけ残る（ぼかした位置、名前なし）。街の「大きな灯籠」（公園などに1つ）の周りで、その夜に灯した人の数が一定（例：30）を越えると、灯籠が咲いてワールドの空に花火。
    - 出典：https://pikminwiki.com/Flower_planting ／ https://niantic.helpshift.com/hc/faq/2855-how-to-plant-flowers ／ https://progameguides.com/pikmin-bloom/how-to-grow-big-flowers-in-pikmin-bloom/

80. **Sky のミニゲームと季節のお祭り：レースのコース、オリンピック風の競技場、飛び込み台やすべり台**
    - 見たこと：Sky には、谷のレースコース、村の瞑想の輪の中の競技場（オリンピック風）、夏のイベントの飛び込み台やすべり台、精霊と音楽を作る遊びなどがあり、季節ごとに「いくつかのミニゲーム → 最後に大きなお祭り」という流れ。
    - なぜ効く：本編とは別に、景色を楽しみながら知らない人と自然に並ぶ遊びがある。季節で入れ替わるので、また来る理由になる。
    - ともしびでは：大自然の広場に「ランタン流し」（川に灯籠を流して下流で並ぶ）と「すべり雲」（浮島から雲をすべって次の島へ）を置く。どちらも勝ち負けなし・1分以内。
    - 出典：https://www.pocketgamer.com/sky-children-of-the-light/olympics ／ https://www.pocketgamer.com/sky-children-of-the-light/days-of-feast ／ https://ginx.tv/en/sky-children-of-the-light/days-of-sunlight-2024-start-date-currency-rewards ／ https://massivelyop.com/?p=589346

#### ともしびの世界観に合うゲーム案 5つ（1回1〜3分・スマホ・知らない人と気軽に）
- **G1 ホタル集め（大自然・1〜4人・3分）**：指でなぞった光の線の上にいるホタルが、自分の灯籠に入る。同じ広場の人のホタルの合計で、空の星が増える（73・79）。勝ち負けは無く、最後に「今夜の空にホタル◯匹」。
- **G2 灯合わせ（どこでも・2〜8人・1分）**：画面の真ん中の灯籠が「とくん、とくん」と脈打つ。みんなで同じ拍でタップすると灯が大きくなる（拍がそろった人数で大きさが決まる）。そろうと鈴の音（`chime()`）が和音になる（74：人数が多いほど楽しい）。
- **G3 ランタン流し（大自然の川・何人でも・1〜2分）**：灯籠に一言（定型文66から）を書いて川に流す。ほかの人の灯籠が流れてきたら、すくうと「◯◯の夜から」と読める。すくってもらうと通知なしで灯が少し明るくなる（タイムカプセルの手紙の小さい版）。
- **G4 星つなぎ（図書館の森・2〜4人・2分）**：空の星を順番に1本ずつ線でつないで星座を作る。できた形に、みんなで定型の名前を選んで付ける（「ねむいくじら座」など）。その夜のワールドの空に一晩だけ残る。
- **G5 ちぐはぐ灯籠（遊び場・2〜4人・3分）**：既にある案を「机に座って遊ぶ」形に（75）。灯籠の欠けた模様を、手札のかけらで埋める。3分か全部埋まったら終わり、そろった模様の灯籠がワールドの空に上がる。

### ③ 地図アプリのゲーム化

81. **Pokémon GO：地図が主役で、ボタンは少数（メインメニュー・近く・トレーナー・相棒）**
    - 見たこと：地図ビューの上の要素は、メインメニュー（設定・ニュース・道具・図鑑・ショップ・バトル・ポケモン）、近くのポケモンとレイド、トレーナーのプロフィール（進み具合・友達）、相棒。2026年10月の更新で、地図の上の物（出会い・ジム・パワースポット・ポケストップ）が重ならないよう間隔を直した。
    - なぜ効く：ホーム＝地図で、そこからすべてが1タップ。物が重なると何も押せなくなるので、間隔を詰めすぎない。
    - ともしびでは：ホームの地図の上は「時計」「灯ボタン」「近くの夜（イベント）」「わたし」の4つに絞る。地図の上の他人の灯は、重なったら1つにまとめて数字（「3」）を出す。
    - 出典：https://niantic.helpshift.com/hc/faq/84-map-view ／ https://pokemongo.com/news/pgo-gameplay-update-oct-2026?hl=en

82. **Pokémon GO「パーティープレイ」と「ルート」：一緒に歩く人が地図に出る（1時間まで）、他の人が作った道をたどる**
    - 見たこと：パーティーは2〜4人、QRコードか番号で入る。メンバーは互いの地図にリアルタイムで出る（位置の共有は切れる）。1パーティー最大1時間。ルートは他のトレーナーが作った散歩道を地図の上でたどれる。
    - なぜ効く：「誰と」「どの道を」がそのまま地図に出る。時間の上限があるので位置を出しっぱなしにしない。
    - ともしびでは：未決定2（友達の位置）の答えの形：「今夜だけ一緒に灯す」（2〜4人・最大1時間・その間だけお互いの灯が正確に見える。時間が来たら自動でぼかしに戻る）。ルートは「夜の散歩道」：自分が歩いた夜の道を、名前なしで共有できる。
    - 出典：https://niantic.helpshift.com/hc/en/6-pokemon-go/faq/4310-what-is-party-play ／ https://serebii.net/pokemongo/partyplay.shtml ／ https://pokemongo.com/en/routes

83. **ドラゴンクエストウォーク：引いた地図は昔のドラクエの世界地図、寄ると現実の名所が出る。強い敵は最大12人で同時に戦う**
    - 見たこと：遠目ではドラクエの世界地図のような見た目、寄ると Google マップ風の名所が重なる（地図データは Mapbox を使っているという発表もある）。東京タワーや大阪城などの名所が地図に出る。ときどき強いモンスターが現れ、最大12人が同時に戦える。
    - なぜ効く：遠目は「ゲームの世界」、寄ると「自分の町」。2つの縮尺で役割を分けている。
    - ともしびでは：地図を引いたとき（zoom 11以下）は、町が「灯の集まり」になったワールド風の絵に切り替え、寄ると本物の道と川（今の `tm-*`）。縮尺で「世界」と「町」を分ける。
    - 出典：https://www.siliconera.com/dragon-quest-walk-takes-us-on-a-stroll-through-its-gameplay/ ／ https://mapbox.com/press-releases/mapbox-powers-dragon-quest-walk-with-advanced-mapping-technology ／ https://digitaltrends.com/gaming/dragon-quest-walk-ar-mobile-game-pokemon-go

84. **Zenly：開くと大きな地図に友達の顔。遊び心の絵（動く乗り物・生き物）と、行った所の霧が晴れる地図**
    - 見たこと：開くとすぐ大きな地図に自分と友達。顔をタップでその人へ。虹色・動く絵文字・地図の上の動く乗り物や生き物で「いちばん正確ではないが、いちばん遊び心のある地図」と言われた。行った所だけ晴れる「霧」。電池は、友達が見たときだけ位置を取りにいく工夫に2年かけた。2022年の作り直し（グラデーションと暗いモード中心）は「大人っぽくなった」と賛否。
    - なぜ効く：地図の上の「人の顔」と「動き」が主役で、情報の正確さより「いる感じ」を優先。作り直しで遊び心を減らしたら賛否が割れた＝「上品なグラデ」だけでは愛されない。
    - ともしびでは：他人の灯には小さな動き（ゆらぎ・たまに火の粉）を残し、地図の上に夜の生き物（フクロウ・ホタル・流れ星）を少しだけ。位置は端末側で、地図を開いている間だけ更新（電池）。
    - 出典：https://techcrunch.com/2022/04/22/how-zenly-made-social-maps-cool-again-and-whats-next/ ／ https://techcrunch.com/2022/05/18/social-maps-app-zenly-rolls-out-its-own-maps/amp/ ／ https://www.slideshare.net/MaximeBraud/how-zenly-nailed-it-product-analysis

85. **Snap Map：人の多い所が「熱」で光る（少ない＝青、多い＝赤）。位置は最初オフ、ゴーストモードは3時間／24時間／ずっと**
    - 見たこと：みんなの投稿が多い場所ほど熱の色が強い。友達はアバター（Actionmoji：何をしているかの姿）で出る。位置共有は初期設定でオフ。ゴーストモードは3時間・24時間・解除するまで、から選べる。
    - なぜ効く：個人を出さずに「いま、あそこがにぎやか」が分かる。隠れる時間を選べるのは安心。
    - ともしびでは：引いた地図では個々の灯ではなく「灯のにじみ」（少ない＝白銀、多い＝金）で見せる。「今夜は灯を地図に出さない」（ワールドだけ）を、3時間／今夜だけ／ずっと、から選べるようにする（Google Play の「断った人の代わりの使い方」にもなる）。
    - 出典：https://www.makeuseof.com/tag/how-to-use-snapchat-map ／ https://www.digitaltrends.com/social-media/how-to-turn-off-snapchat-map/ ／ https://www.npr.org/sections/goatsandsoda/2017/07/06/535076690/can-snapchats-new-snap-map-bring-the-world-closer-together

### ④ 「AIっぽくない」上質なUI

86. **あつまれ どうぶつの森：だれでも分かる記号（電球＝ひらめき）と、ゲームの中の物としてのスマホ（たぬきフォン）**
    - 見たこと：文字は多いが、電球（ひらめき）、汗、！などの誰でも分かる記号で気持ちを見せる。メニューは「島で使うスマホ」というゲームの中の物で、アイコンは平たい絵＋はっきりした1色の背景。「きれいでモダン」と評される。
    - なぜ効く：グロー・グラデ・すりガラスではなく、「絵の意味」と「1つの物としての一貫性」で上質に見える。
    - ともしびでは：アイコンは光らせず、平たい絵（線ではなく面）＋1色の丸。メニュー（マイページ・設定）を「灯籠の中の手帳」という1つの物にまとめ、紙の色（生成り）の面にする。
    - 出典：https://uxdesign.cc/animal-crossing-delight-by-design-e2c0a1a4d462 ／ https://www.engadget.com/animal-crossing-nookphone-user-review-roundup-130033026.html ／ https://screenrant.com/animal-crossing-fan-iphone-nookphone-mods/

87. **Sky：ミニマルな絵の方針と、普段はUIを隠す設計**
    - 見たこと：アートディレクターが「ミニマルな絵柄」と言い、UIは右上を触るまで出ない（64）。Apple のデザイン賞の紹介では「思いやりと寛大さのゲーム」。チームは Figma で絵と仕様を共有している。
    - なぜ効く：「足すより隠す」。光は世界の中（ろうそく・精霊）にだけあり、UIそのものは光らない。
    - ともしびでは：光らせるのは灯・灯籠・ホタル（世界の物）だけにし、UIの縁を回る光（`--ga`）は「いま選んでいる1つ」だけ（いまは色・広場カード・ストーリーボードの3か所）。
    - 出典：https://www.pocketgamer.biz/thatgamecompany-on-what-comes-next-for-sky-children-of-the-light-in-2024/ ／ https://80.lv/articles/interview-a-deep-dive-into-the-art-of-sky-children-of-the-light-with-thatgamecompany ／ https://developer.apple.com/news/?id=zm47it7t

88. **Among Us・Zenly の教訓：「分かりやすさ」と「遊び心」は、グラデーションの上品さより強い**
    - 見たこと：Among Us は矢印・強調・案内で「すぐ分かり、間違えにくい」ことが評価された。Zenly は遊び心の絵をグラデーション中心の上品な見た目に変えたら賛否が割れた（84）。ゲームの UI デザイナーの話では「UIは使う人を導くもので、使う人と中身の間に立ちはだかってはいけない」。
    - なぜ効く：上質さは「役割がはっきりしていること」から来る。全部が同じ光り方・同じ角丸だと、どれが押せるか分からなくなる。
    - ともしびでは：下の A 節の「形の役割分け」を先にやる。
    - 出典：https://uxdesign.cc/among-us-redefining-product-design-in-the-gaming-industry-bc369e2edef ／ https://techcrunch.com/2022/04/22/how-zenly-made-social-maps-cool-again-and-whats-next/ ／ https://80.lv/articles/senior-ui-ux-designer-on-creating-ui-for-games

### A. ボタン（押せる物の形・大きさ・反応）

89. **基準の数値（Apple・Material 3）**
    - Apple：押せる物は最低 44×44pt。Material 3：普通のボタンは見た目の高さ 40dp・角は完全な丸（高さの半分＝20dp）・押せる範囲は 48×48dp、押せる物どうしは 8dp 以上あける。アイコンは 24dp でも、まわりの余白で 48dp 押せればよい。ナビゲーションバー（下のタブ）は 80dp で、選んでいるタブにピル形の印（64×32dp と言われるが今回は未確認）。3〜5個が目安（Apple の公式ページでは未確認）。Material 3 Expressive（2025）では下のタブがもっと低い「フレキシブル」に変わった。
    - 出典：https://developer.apple.com/design/tips ／ https://phabricator.wikimedia.org/T331450 ／ https://material.io/design/layout/applying-density.html ／ https://support.google.com/accessibility/android/answer/7101858 ／ https://pub.dev/documentation/navigation_bar_m3e/latest/ ／ https://9to5google.com/2025/05/14/material-3-expressive-navigation/

90. **Duolingo：「下に厚い縁」の立体ボタン。押すと4px沈んで縁が消える**
    - 見たこと：押せる物にはすべて下側に約4pxの濃い縁（同じ色を暗くしたもの。例：緑 #58CC02 に対して押した色 #46A302 前後）。押すと 4px 下に動き、下の縁が0になる＝「本当に押し込んだ」見た目。正解・不正解・レッスンの終わりで別々の音（音で結果が分かる）。動きを減らす設定も守る。※第三者のまとめで、公式の資料ではない。
    - なぜ効く：「押せる物だけが厚みを持つ」ので、カードや吹き出しと見間違えない。押した瞬間に形が変わるので、音や振動がなくても手ごたえがある。
    - 出典：https://open-design.ai/systems/duolingo/ ／ https://www.webdesignhot.com/design.md/duolingo/ ／ https://dev.to/yossabourne/making-3d-button-with-haptic-effect-like-duolingo-in-swiftui-2mj9 ／ https://developer.apple.com/news/?id=jhkvppla

91. **ゲームの「押せる物」の区別（どうぶつの森・Sky・原神・Pokémon GO）**
    - どうぶつの森：リアクションは輪、会話は下の大きな吹き出し（しっぽつき）、選ぶものは吹き出しの横に縦に並ぶ短い文。形がそれぞれ違う。Sky：普段UIは出ず、押す物は世界の中のろうそく・ベンチ・扉。原神：地図のアイコンは「形＋色」で種類（ひし形＝ワープ）、灰色＝まだ。Pokémon GO：地図の上の丸いボタン数個だけ。
    - 共通点：**吹き出し（話）・札（物の名前）・ボタン（押す）が、違う形をしている**。どれも全部を同じ角丸の箱にはしていない。
    - 出典：65・64・72・81 の出典と同じ。

### B. フォント（日本語の書体と組み方）

92. **上質な日本語アプリ・ゲームの書体**
    - LINE：自社の書体「LINE Seed JP」（フォントワークスと共同開発、2023年度グッドデザイン賞）。角をほどよく丸めて硬さを和らげ、小さな文字でも読みやすい。日本語・英語・韓国語・繁体字・タイ語で字の大きさと線の太さをそろえている。**Google Fonts で無料（OFL）、Thin/Regular/Bold/ExtraBold**。
    - どうぶつの森：丸みのあるゴシック（フォントワークスの「ロダン」系と言われるが、公式の確認はなし）。原神・スターレイル：本文はクセのない黒体（ゴシック）＋欧文はサンセリフ、タイトルだけ飾りのある書体（日本語版の書体名は未確認）。Duolingo：丸いサンセリフ（Feather / DIN Round と言われる、未確認）。
    - 共通点：**本文は丸すぎない読みやすいゴシック、丸い・飾りのある書体は見出しやロゴだけ**。全部を太字にしない。
    - 出典：https://www.lycorp.co.jp/ja/news/release/020040/ ／ https://internet.watch.impress.co.jp/docs/news/2080437.html ／ https://en.fontworks.co.jp/news/2022/10/24/13546/ ／ https://madegooddesigns.com/animal-crossing-font/ ／ https://www.gcores.com/articles/175983 ／ https://fonts.googleblog.com/2021/10/zen_0361327225.html

93. **組み方（詰め・太さ・数字）**
    - `font-feature-settings:"palt"` は句読点やかなを詰めて締まって見えるが、書体やブラウザによって詰まりすぎることがある（OpenType の仕様でも「UIの既定はオフ」を推奨）。見出しには palt、本文・長い文には付けない、が安全。
    - 出典：https://ics.media/en/entry/14087/ ／ https://learn.microsoft.com/ja-jp/typography/opentype/otspec170/features_pt ／ https://bugzilla.mozilla.org/show_bug.cgi?id=1798297

### C. アプリの構成（タブ・いちばん大事な行動の場所）

94. **人気アプリのタブと「いちばん大事な行動」の場所**

| アプリ | 下のタブ（数） | いちばん大事な行動の場所 | ホームを開いた瞬間 |
|---|---|---|---|
| Sky | タブなし（0） | 世界の中（ろうそく・扉）。設定は右上を触ると出る | ホームの島に自分が立っている |
| どうぶつの森 | タブなし。スマホ（ボタン1つ）の中にアプリ | 島の中（話しかける・物に近づく） | 自分の島 |
| Pokémon GO | タブなし。地図の上の丸いボタン数個（メニュー・近く・トレーナー・相棒） | 地図の上の物をタップ | 地図 |
| BeReal | ほぼなし（上の左右に友達・自分） | 通知 → いきなりカメラ | 友達の今日の写真 |
| Discord（2023〜） | 4：サーバー／メッセージ／通知／あなた | 開いたサーバー・会話の中 | サーバーの一覧 |
| LINE | 5前後：ホーム／トーク／（VOOM→オープンチャット等、2026年に変更）／ニュース等／ウォレット | トーク | ホーム（友だち） |
| Instagram（2025〜） | 5：ホーム／リール／DM（真ん中）／検索／プロフィール。タブを横スワイプで移れる | 真ん中＝DM（投稿ボタンを真ん中から外した） | フィード |

    - 気づいたこと：**人と同じ場所で過ごすアプリ（Sky・どうぶつの森・Pokémon GO）は、そもそも下のタブを持たない**。世界（地図・島）が1枚あり、そこに物とボタン数個。タブが要るのは「一覧を切り替えるアプリ」（Discord・LINE）。Instagram は真ん中を「作る」から「話す（DM）」に変えた＝真ん中には毎日いちばん押すものを置く。
    - 出典：https://sky-children-of-the-light.fandom.com/wiki/Home ／ https://niantic.helpshift.com/hc/faq/84-map-view ／ https://petapixel.com/bereal-guide/ ／ https://discord.com/blog/improving-our-mobile-experience ／ https://techcrunch.com/2023/12/05/discord-app-redesign-mobile ／ https://help.line.me/line/smartphone?contentId=200001630 ／ https://about.fb.com/news/2025/09/in-india-instagram-debuts-a-reels-first-experience-for-its-mobile-app/ ／ https://dataconomy.com/?p=80060

### 5周目の結論（ともしびで採用する具体的な値・構成）

**A. ボタン：形で役割を分ける（いまは全部 `--r:28px` の同じ角丸の箱で、吹き出し・カード・ボタン・入力欄の見分けがつかない）**
- 押すボタン（主）：高さ 52px、完全な丸（`border-radius:26px`）、深いプラム、**下に 4px の濃い縁**（`box-shadow:0 4px 0 <プラムを暗くした色>`）。押すと `translateY(4px)`＋縁0、振動 `[8]`、音なし。すりガラス・グロー・グラデなし。1画面に1つだけ。
- サブのボタン：高さ 44px、完全な丸、白（昼）／紺（夜）の不透明な面＋1px の線、縁の厚みなし。押すと `scale(.96)`。
- 丸ボタン（アイコンだけ）：見た目 40px、押せる範囲 48px、アイコン 22px・線 2px。
- タブ：高さ 64px＋安全域。選んでいる印は白いピル 56×32px。ラベル 11px。
- 吹き出し（話）：白い面＋**しっぽ付き**、角丸 16px、文字は本文の書体・普通の太さ（500）、ふちも影もほぼなし。押せない（押せるのはアバター）。
- 札（物の名前・人数）：角丸 8px の小さな四角＋左にアイコン、紺の半透明、文字 12px。
- カード：角丸 20px、影は1段だけ（`0 8px 24px rgba(0,0,0,.25)`）。下の厚みは付けない（ボタンと見分けるため）。
- 縁を回る光（`--ga`）とすりガラスは、ワールド・地図の上に浮かぶもの、それも「いま選んでいる1つ」だけ。

**B. フォント**
- 本文・UI：**LINE Seed JP**（Google Fonts・無料。小さい字で読みやすく、少し丸い＝ともしびのやさしさに合う）。太さ 400（本文）／700（ボタン・見出し）。本文 15px・行間 1.7・字間 0.02em・palt なし。
- 見出し・時計・ロゴ・数字：**Zen Maru Gothic**（いま通り、太さ 700）。palt あり。数字は `font-variant-numeric:tabular-nums`。
- M PLUS Rounded 1c は外す（丸ゴシックが2つあると違いが中途半端で、読み込みも重い）。
- いまの `body{font-weight:700}`（全部太字）をやめる。全部が太いと見出しが立たず、「強く主張するAIっぽい画面」になる。
- 手紙・お題の答えなど「人のことば」だけ、手書き風の **Klee One**（Google Fonts）を試す（吹き出し・手紙で人のぬくもりが出る）。

**C. アプリの構成（作り直し案）**
- いま：下のタブ5つ（ワールド／広場／灯／手紙（準備中）／マイページ）。「ワールド」と「広場」が別のタブで、広場タブは部屋の一覧（チャット画面）＝自然を楽しむ前にチャットに行く。準備中のタブがある。
- 案：**タブをやめて、2つの「世界」を切り替える形にする**（Sky・Pokémon GO と同じ考え）。
  - ホーム＝地図（今夜の町）。上に時計、右下に「ワールドへ」の門ボタン、真ん中下に灯ボタン、左上に自分（マイページ・手紙は手帳の中）。
  - ワールド＝大時計のハブ（何もしなくていい場所、71）。5つの広場には光の門で行く（64）。広場の中の常設UIは「戻る」「灯ボタン（しぐさ・話す・遊ぶ）」「履歴の取っ手」だけ（69）。
  - 部屋の一覧（いまの「広場」タブ）は、ワールドの中の「掲示板の灯籠」にしまう（一覧が見たい人だけが開く）。
  - 手紙は準備ができるまで出さない（準備中のタブは置かない）。
- 最初の1分：①言語（5秒）→ ②説明は1枚だけ（「夜に、灯をひとつ」）→ ③自分の灯の色を選ぶ（10秒）→ ④「いま、何してる？」に答えて灯す（とくん、第6弾）→ ⑤地図で自分の灯が灯る → ⑥「ワールドにも灯がともりました」の門が光り、入るとハブの焚き火のまわりに他人の灯が集まってくる（68）。位置の許可は④の後（断っても⑥へ進める）。

### ともしびがいま一番まずい点トップ5と、直す順番
オーナーの不満（チャット画面ばかりで自然を楽しめない／広場が分からない／吹き出しとボタンの見分けがつかない／ゲームがない／AI感）と照らした。

1. **吹き出し・ボタン・カードが全部同じ形（角丸28pxのすりガラスの箱、全部太字）**：どれが押せるか分からない、AI感の一番の原因。→ A 節の「形の役割分け」と B 節の書体・太さを最初に直す（CSS だけで直せ、全画面に効く）。
2. **広場が「部屋の一覧（チャット画面）」から始まる**：自然を楽しむ前にチャットへ行かされる。→ C 節の構成：タブをやめ、ワールドのハブ→光の門→広場、にする。一覧は掲示板の灯籠へ。
3. **広場に入っても「何をする場所か」が分からない**：入力欄とチップが下に並ぶだけ。→ 広場に物を置く（ベンチ62・机75・門の灯籠67）。近づくと札（76）。入った瞬間に「1文＋絵1枚」の札（74）。
4. **知らない人と言葉以外でつながる手段がない（いきなり自由入力）**：話しかけるハードルが高く、荒らし対策も弱い。→ 灯を分ける（61）・タップで「ぽっ」（63）・しぐさの輪（65）・夜の定型文（66）。自由入力は縁ができてから。
5. **ゲームがない**：→ G1 ホタル集め・G2 灯合わせ から作る（どちらもサーバーなしで仮の灯を相手に作れ、1〜3分、勝ち負けなし）。その後 G3 ランタン流し、G5 ちぐはぐ灯籠の机。

直す順番：1（CSS・1〜2日）→ 4 のうちタップ「ぽっ」・しぐさの輪・定型文（仮の灯で動く）→ 2（構成）→ 3（広場に物）→ 5（G1・G2）。1 と 4 を先にするのは、サーバーなしで今すぐ見た目と触り心地が変わり、オーナーがスマホですぐ違いを感じられるから。

### 5周目メモ
- 今回はページを直接開けず（ゲーム会社・ニュースのサイトがこの環境のネットワークの許可外）、検索結果の要約で確かめた。Material 3 のタブの印の大きさ（64×32）、Apple のタブ数（3〜5）、Duolingo の書体名、どうぶつの森・原神の日本語の書体名は「未確認」。
- 61（段階的な解放）・66（定型文）・82（今夜だけ一緒に灯す）は未決定1・2に関わるので、オーナーの確認が要る。
- タブをやめる案（C）は大きな変更なので、まず「広場」タブをワールドの中に移すだけの小さい版から試すのも手。
