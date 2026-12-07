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
