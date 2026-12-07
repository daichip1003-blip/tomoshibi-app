# 指示書：ともしびワールドを「おもちゃ」から「本物の景色」へ（world.js 1サイクル分）

対象ファイルは **world.js だけ**です（最後に sw.js の版を1つ上げ、CLAUDE.md に1段落を足す）。app.js から呼ぶ API（`World.init/start/stop/intro/flyTo/overview/focus/setTheme/setMe/setCounts/on`）と、テーマ名 `day/dusk/golden/night` は変えないこと。
最優先はスマホ（Android, WebGL1）で軽く動くこと。ポストプロセス用のフレームバッファは作らず、トーンマッピングは各シェーダーの最後で行う。

---

## 0. 共通の土台（最初に作る）

### 0-1. 色の扱いを「リニア計算 → ACES → ガンマ」に統一する
- JS：`lin = h => hex(h).map(v => v * v)` を追加する（ガンマ2.0の近似。速いうえに、シェーダー側と同じ式でそろう）。
  - `add()` の `x.c = hex(x.col)` は `lin(x.col)` に変える。
  - `bakeCity` の `put()` で使う `hex(col)` も `lin(col)` に変える。
  - `setTheme()` の `topC/horC/gcC/lineC/glowC/flowC/bandA/bandB` もすべて `lin()` で変換する。`sun / sky / gnd` などの配列もリニアとして扱う（各要素を2乗する）。
- GLSL：共通の文字列 `ATMO` を1つ作り、MESH_FS・SKY_FS・GROUND_FS・CLOUD_FS・GRASS_FS の先頭（precision の直後）に連結する。

```glsl
uniform vec3 uL,uSunC,uFog,uSunG; uniform vec4 uAtm; // uAtm = (sunI, skyI, expo, sat)
vec3 tone(vec3 c){c*=uAtm.z;c=(c*(2.51*c+0.03))/(c*(2.43*c+0.59)+0.14);
 float l=dot(c,vec3(0.2126,0.7152,0.0722));c=mix(vec3(l),c,uAtm.w);return sqrt(clamp(c,0.0,1.0));}
vec3 fogC(vec3 d){float s=max(dot(d,uL),0.0);return uFog+uSunG*(pow(s,6.0)*0.5+pow(s,32.0)*0.6);}
vec3 atmo(vec3 c,vec3 wp,vec3 cam,float fn,float fd){vec3 v=wp-cam;float dist=length(v);
 float k=1.0-exp(-max(dist-fn,0.0)*fd);k*=mix(1.0,0.6,smoothstep(0.0,90.0,wp.y));
 return mix(c,fogC(v/dist),k);}
```

- `uFogN/uFogF` の代わりに `fn = fogN`、`fd = 2.6/(fogF-fogN)` を渡す。`o.far` のときに一時的に差し替える処理はそのまま残す（値だけ、この新しい式の形にする）。
- シェーダー内に直接書いてある色（クジラの地球の色など）は `c*c` でリニアにしてから使う。
- 地平線の光の帯（`uBand` の早期 return）も、最後を `gl_FragColor=vec4(tone(bc),1.0)` にする（bandA/B はリニア化済みのものを使う）。
- 発光（`em`）はリニアの値に足してから tone を通す。

### 0-2. テーマに物理パラメータを足す（THEMES）
`sun` は正規化してから使う。`uL` は太陽の向き（夜は月の向き）。

| テーマ | sunI | skyI | expo | sat | tint | hazeK |
|---|---|---|---|---|---|---|
| day | 1.6 | 0.55 | 0.95 | 0.90 | 0.25 | 9 |
| dusk | 1.3 | 0.45 | 1.10 | 0.92 | 0.45 | 7 |
| golden | 1.4 | 0.35 | 1.15 | 0.95 | 0.50 | 6 |
| night | 0.18 | 0.25 | 1.6 | 0.85 | 0.85 | 8 |

- 夜の `sunC` は月の光として `[0.6,0.7,1.0]` に固定する。
- 夜以外の `sunC` は、JS の関数 `transmit(L)`（GLSL の大気の式と同じ式）で計算する。こうすると、太陽が低いほど自動で橙になる。

```js
const transmit = L => { const od = 0.25 / (Math.max(L[1], 0) + 0.035), b = [0.17, 0.40, 1.0];
  return b.map(x => Math.exp(-(x + 0.12) * od)); };
```

- `uSky`（空からの光）= リニアにしたテーマの `sky` × skyI。
- `uGnd`（地面の照り返し）= `gcC * sunC * sunI * max(L.y,0) * 0.3 + sky * 0.12`。これを JS で計算する。
- `uFog` = テーマの `hor`（リニア）。`uSunG` = sunC × 0.6（夜は 0.15）。
- `blend` の補間（`mixV`）は新しく足した数値にもそのまま効くので、そのまま使う。
- 露出は、昼の平原が画面上でおよそ 0.85〜0.93 の明るさになるよう、スクショを見て ±0.1 の範囲で調整してよい。

---

## 1. 物理っぽい空（SKY_FS を書き換える）

```glsl
vec3 scatter(vec3 d){float mu=dot(d,uL);float zv=max(d.y,0.0);
 vec3 bR=vec3(0.17,0.40,1.0);float bM=0.12;
 vec3 extS=exp(-(bR+bM)*0.25/(max(uL.y,0.0)+0.035));
 vec3 extV=exp(-(bR+bM)*0.25/(zv+0.035));
 float pR=0.75*(1.0+mu*mu);float g=0.76;float pM=(1.0-g*g)/(12.566*pow(1.0+g*g-2.0*g*mu,1.5));
 return (bR*pR+bM*pM*8.0)/(bR+bM)*(1.0-extV)*extS*uAtm.x;}
```

`main` の流れ：
1. `c = mix(scatter(d), mix(uHor,uTop,pow(smoothstep(-0.02,0.55,d.y),0.8)), uTint)`。テーマのグラデーションは「色味の補正」として混ぜる。夜は tint を 0.85 にして、OZの紺・紫を残す。
2. 地平線のかすみ：`c = mix(c, fogC(d), exp(-max(d.y,0.0)*uHazeK))`。`d.y<0` のときは `fogC(d)` だけにする。
   - これでメッシュや地面の霧と、空の地平の色がぴったり同じになり、継ぎ目が消える（ここが一番大事）。
3. 太陽の円盤：
   - `float disk=smoothstep(0.99965,0.9999,mu);`
   - `c += uSunC*disk*40.0*step(0.0,uL.y+0.02)` に、周辺のまぶしさ `uSunC*pow(max(mu,0.0),400.0)*1.5` を足す。
   - 夜は月として、`0.9997〜0.99985`、強さ 6 にする。
4. 星は今のまま（夜だけ）。最後に `gl_FragColor=vec4(tone(c),1.0)`。

- 渡す uniform：`uTint, uHazeK`（vec2 にまとめてよい）と、`uTop/uHor`（リニア）。古い `uSunG` の pow(s,8) の足し算は消す。

---

## 2. ライティングと素材（MESH_FS を書き換える）

### 2-1. ライティングのモデル（ランバート＋Blinn＋リムを置き換える）
uniform は `uMatP = vec4(rough, metal, bump, mat)` と `uBaseY` を足す。`uSpec/uShin` は消す。`uRim` はガラスとクジラだけで使う（初期値 0）。

```glsl
float r=max(uMatP.x,0.12);float a2=r*r*r*r;
float NdL=max(dot(N,uL),0.0),NdV=max(dot(N,V),0.001);vec3 H=normalize(uL+V);float NdH=max(dot(N,H),0.0);
float dd=NdH*NdH*(a2-1.0)+1.0;float D=a2/(dd*dd);
vec3 F0=mix(vec3(0.04),base,uMatP.y);vec3 F=F0+(1.0-F0)*pow(1.0-max(dot(H,V),0.0),5.0);
float k=(r+1.0)*(r+1.0)/8.0;float Vis=0.25/((NdL*(1.0-k)+k)*(NdV*(1.0-k)+k));
vec3 sun=uSunC*uAtm.x*NdL;
vec3 amb=mix(uGnd,uSky,N.y*0.5+0.5);
vec3 R=reflect(-V,N);vec3 env=mix(uGnd,uSky*1.3,smoothstep(-0.2,0.4,R.y));
vec3 Fe=F0+(1.0-F0)*pow(1.0-NdV,5.0)*(1.0-r);
float ao=mix(0.5,1.0,smoothstep(0.0,1.6,vW.y-uBaseY));
vec3 c=base*(1.0-uMatP.y)*(sun+amb*ao)+D*Vis*F*sun+env*Fe*ao*(1.0-r*0.6)+em;
c=atmo(c,vW,uCam,uFogN,uFogD); gl_FragColor=vec4(tone(c), alpha);
```

- `uBaseY` はその物が乗っている面の高さ（接地の暗さ用）。
  - 広場のグループの物は `d.cur[1]+0.8`、中央の物は 10.8、町（drawCity）は 0。
  - 何にも乗っていない物（クジラ・空の輪など）は -1000。
  - `add()` に `base` を足し、grp の物は毎フレーム `grp.cur[1]+0.8` を渡す。
- 今の `c*=mix(0.8,1.0,smoothstep(0,5,vW.y))` は消す（ao に置き換え）。
- ガラス（`o.glass`）の alpha は `uAlpha + Fe.g*(1-uAlpha)*0.8` に置き換える。

### 2-2. 凹凸（バンプ）：OES_standard_derivatives を使う
- `init` で `const der = gl.getExtension('OES_standard_derivatives')` を呼ぶ。
  - あれば MESH_FS の**1行目**に `#extension GL_OES_standard_derivatives : enable\n#define BUMP 1\n` を付ける。
  - 無ければ付けない。その場合はバンプなしで動くこと。
- 高さ `h` を素材ごとに作り、次の式で法線を曲げる（Mikkelsen 式）。

```glsl
#ifdef BUMP
vec3 dpx=dFdx(vW),dpy=dFdy(vW);float hx=dFdx(h),hy=dFdy(h);vec3 r1=cross(dpy,N),r2=cross(N,dpx);
float det=dot(dpx,r1);N=normalize(abs(det)*N-uMatP.z*sign(det)*(hx*r1+hy*r2));
#endif
```

### 2-3. 素材（`uMatP.w` で分ける。uniform の分岐なので軽い）
- **0 漆喰・塗り（初期値）**
  - `h=n3(vW*0.9)*0.6+n3(vW*3.1)*0.4`、`base*=0.9+0.18*n3(vW*0.35)`。
  - rough 0.65、bump 0.12。町（drawCity）もこれ。
- **1 浮島**（ローカル座標 `vLp` を使う。`uSeed` を足す）
  - 側面と下面（`vLp.y<0.06`）は岩：
    - `h=fb3(vLp*vec3(5,9,5)+uSeed)`、`st=0.5+0.5*sin(vLp.y*38.0+h*7.0)`
    - `base=mix(L(#5A5047),L(#9C8F7E),h)*mix(0.82,1.05,st)`
    - 上向きの面に苔：`base=mix(base,L(#4F6A35),smoothstep(0.55,0.85,N.y)*smoothstep(-0.3,0.05,vLp.y))`
    - rough 0.9、bump 1.0、高さは `h+st*0.25`。
  - 上面（`vLp.y>=0.06`）は `uTop` で分ける（`uSeed` と `uTop` は vec2 にまとめてよい）。
    - **草**：`g=fb3(vLp*vec3(14,1,14))`、`base=mix(L(#4E6B2E),L(#7F8F45),g)`。枯れたまだら `mix(base,L(#A29A5C),smoothstep(0.62,0.75,n3(vLp*4.0))*0.6)`。rough 0.85、bump 0.3。
    - **石畳**：`vec2 q=vLp.xz*22.0;vec2 id=floor(q+vec2(0,floor(q.x)*0.5));vec2 f=fract(...)`。目地 `gr=smoothstep(0.0,0.06,min(min(f.x,1.0-f.x),min(f.y,1.0-f.y)))`。`base=L(#CFC7B8)*(0.85+0.2*h31(vec3(id,1.0)))*mix(0.55,1.0,gr)`。rough 0.7、bump 0.5（h=gr）。
- **2 金属のふち**：`metal=1`、rough 0.3、base は真鍮 `#B89A62` などの色、bump 0。
- **3 古い石（遺跡の柱）**：岩の式を細かく（`vLp*vec3(3,12,3)`）、色は `#BDB4A4`〜`#8E8678`、下ほど苔。rough 0.85、bump 0.6。
- クジラ（`uEarth`）は今の模様のまま、rough 0.35、新しいライティングで照らす。

- **パックのルール**：float の uniform は vec4 にまとめる。WebGL1 の uniform 数の上限への対策。
- **重さのルール**：`fb3` を使うのは素材 1 と 3 だけ。0 は `n3` を2回まで。

---

## 3. 形：丸すぎるものを角のある形へ

### 3-1. 岩の浮島 `rockIsland(seed)` を新しく作る（`lathe` の隣）
- 輪 14本 × 角 36。上面は y=0.1 の平らな円。ふちは面取り（r1.0/y0.06 → r0.97/y0.1）。下は不規則な逆円すいにする。
- 各頂点の半径は `r *= 1 + amp(t)*(noise(j,i)-0.5)` にする。
  - `t` は上0〜下1。`amp = 0.05 + 0.3*t`。noise は角と輪の hash を補間したもの。
- 下の先端の深さは角ごとに `0.7〜1.4` 倍に変える。数か所、垂れ下がる岩の突起になるようにする。
- 法線は `computeNormals(g)` を新しく作り、面法線を頂点に足して計算する。
- seed を変えた3種類を作る（`isl1/isl2/isl3`）。中央・9つの広場・大自然の遺跡の小島の `isl` をすべて置き換える。広場ごとに順番に割り当てる。
- 素材は 1。中央は石畳、大自然と遺跡の小島は草、それ以外の広場は石畳。

### 3-2. パステルの太いドーナツを消す
- 島のふちの `torT`（中央 [16.6,3,16.6]、広場 [8.8,1.2,8.8]）を次の2本に置き換える。
  - **金属のふち**：`lathe([[0.97,-0.04],[1,-0.02],[1,0.02],[0.97,0.04]],64)`、島の半径×1.005、素材2、色 `#8C7A55`。
  - **細い光の線**：同じ形を縦 0.4 倍にしたもの。色は広場の色、em 0.5、rough 0.4。広場の見分けはこの線で残す。
- 中央の金のトーラス [3.6,2,3.6] は細身（[3.6,0.8,3.6]）にし、素材2（金 `#C9A35A`）にする。中央の空の輪3本（tor）は素材2、em 0.12。

### 3-3. 建物
- **dome**：球 [4.6,4.2,4.6] を、胴の cyl [4.2,2.0,4.2]（y1.8）＋低いドーム sph [4.4,1.9,4.4]（y2.8）に変える。
- **lounge**：sph [4.1,2.8,4.1] を [4.1,1.6,4.1] に変える。
- 建物の白は漆喰の `#E9E4DA`（素材0）にする。色の帽子・屋根はくすませる（3-5）。
- **tower** の cone は屋根として rough 0.5。
- **町の `G_.bulb`**（灯籠の家）は丸い球をやめて、次の形にする：
  `[[0,0],[0.62,0],[0.66,0.05],[0.66,0.55],[0.72,0.6],[0.72,0.68],[0.6,0.9],[0.35,1.08],[0,1.14]]`、角 16。
  胴＋軒＋低いドームの形。`top` の計算もこの高さに合わせて直す。

### 3-4. 大自然
- 草色の cyl（s 8.2×0.5）と、草色の潰れた球5つを消す（島の草の上面に任せる）。
- 代わりに小さな岩：`rockIsland` を [0.9,0.5,0.7] 程度の大きさで3つ置き、半分埋める。
- 遺跡の小島の上の草色の cyl も消す。
- 柱は `prism = lathe([[0,-0.5],[0.9,-0.5],[1,-0.45],[1,0.45],[0.9,0.5],[0,0.5]],8)`（八角柱・面取り）にし、素材3。各柱を r で 0.04〜0.12 ずつ傾けて、古さを出す。梁（box）も素材3。

### 3-5. 色の彩度を下げる
- `mute(h,k)` を新しく作る：リニアで、同じ明るさの暖かい灰色 `#B8B0A4` 寄りへ k だけ混ぜる。
- 対象は次の3つ。
  - 町のタイル・帽子・塔の色（`PC`）：k=0.45。
  - 中央の周りのタイル輪（`RC`）：k=0.45。
  - 広場の色を使う面（光の線以外）：k=0.35。
- 遠くの惑星：色は k=0.6、em 0。fogN/F を強くして（700/1800）、昼の月のようにかすませる。太いトーラスの輪は細い `torus(1,0.012)` に変え、a 0.3。

---

## 4. 本物っぽい雲（球の雲 108個を消す → ビルボード14枚）
- `build()` の「clouds」のループ（sph×6×18）を削除する。
- 新しく `CLOUD_FS` と `clouds[]` を作る。BB_VS をそのまま使い、右向きは `rightH`、上向きは `[0,1,0]`。

```glsl
// uniforms: uSeed, uTime, uA, uSunUV(=vec2(dot(L,rightH),L.y)), uShade(雲の影色=uSky*0.55+uGnd*0.3 をJSで), uFogK
float sh(vec2 u){vec2 q=(u-vec2(0.5,0.4))*vec2(1.0,2.0);return 1.0-length(q)*1.7;}
void main(){float s=sh(vUv);if(s<-0.35){gl_FragColor=vec4(0.0);return;}
 vec2 p=vUv*vec2(2.4,1.0)+uSeed;p.x+=uTime*0.004;
 float d=clamp((fb2(p*3.0)+s-0.55)*2.4,0.0,1.0)*smoothstep(0.02,0.2,vUv.y);
 float d2=clamp((fb2((p+uSunUV*0.07)*3.0)+sh(vUv+uSunUV*0.07)-0.55)*2.4,0.0,1.0);
 float lit=exp(-d2*1.8);vec3 c=mix(uShade,uSunC*uAtm.x*0.9,lit)+uSunC*pow(1.0-d,3.0)*0.35*max(-uSunUV.x*sign(...),0.0);
 c=mix(c,uFog,uFogK);gl_FragColor=vec4(tone(c)*d*uA,d*uA);}
```

- `fb2` は 2D の値ノイズ、4オクターブ。
- 銀色のふちは、太陽が雲の後ろにあるとき（カメラ→雲と太陽の向きの dot が大きいとき）に JS で `uSilver` を計算して渡し、それで重みを付ける。
- 置き方：
  - 遠い層：10枚、R 260〜420、y 70〜140、幅 110〜220、高さは幅×0.45。
  - 近い層：4枚、R 150〜240、y 30〜50、幅 60〜90。遠くの町に少しかかるようにして、奥行きを出す。
- 描画：オパーク（不透明物）の後、glow の前。depth テストあり、depth 書き込みなし。`blendFunc(ONE, ONE_MINUS_SRC_ALPHA)`。遠い順に並べる。
- uFogK は JS で `1-exp(-dist*fd)` を計算して渡す。
- 夜は uA 0.55 にし、紺の雲に月のふちが出るようにする。

---

## 5. 大自然：風でなびく草（インスタンスなしで1回の描画）
- `buildGrass()` を新しく作る。三角形1枚を草1本にした、1つのメッシュ。
  - 大自然の島の上面（半径 0.92×島の半径、y は上面の高さ）に 2200本。
  - 遺跡の小島4つの上面に、各 250本。
  - 全部の頂点は 1万未満。
- 属性：
  - `aP` = 広場の中心から見た、休んでいるときの位置。
  - `aC` = (根元x, 根元z, tip 0/1, rand)。根元の2頂点は tip=0、先端は tip=1。
- 草1本の大きさ：高さ 0.35〜0.85、幅 0.07〜0.13。向きはランダム。
- GRASS_VS：

```glsl
vec2 wd=vec2(0.94,0.34);float tip=aC.z;
float gust=0.55+0.45*sin(dot(aC.xy,wd)*0.08-uTime*0.35);
float b=(0.6+0.5*sin(dot(aC.xy,wd)*0.45-uTime*1.7+aC.w*2.0))*gust*tip*tip;
vec3 p=aP+uOff;p.xz+=wd*b*0.32;p.y-=b*b*0.1;vTip=tip;vR=aC.w;vW=p;gl_Position=uVP*vec4(p,1.0);
```

- GRASS_FS：
  - `col=mix(L(#2F4320),L(#8C9A4E),vTip)*(0.85+0.3*vR)`
  - `c=col*(uSky*0.9+uSunC*uAtm.x*(0.35+0.5*vTip))`
  - 逆光で透ける光を足す：`+uSunC*uAtm.x*pow(max(dot(normalize(vW-uCam),uL),0.0),3.0)*vTip*0.6`
  - そのあと `atmo` → `tone`。
- 描画：オパークの直後。CULL なし、ブレンドなし。`uOff = nd.cur`（島の上下の揺れに乗る）。カメラと大自然の距離が 260 を超えたら描かない。
- ホタル・霧の glow は今のまま。

---

## 6. 地面・影・粒

### GROUND_FS
- 色むら：`alb = uGc*(0.94+0.12*n2(vW.xz/60.0))`。近くの細かいむら `n2(vW.xz*0.8)*0.06` は距離 80 で消す。
- 流れる帯の模様は「少し暗い石の帯」として、`mix(alb, uFlow*0.9, ...)` で今の模様の式のまま使う。
- 照らし方：`c = alb*(uSunC*uAtm.x*max(uL.y,0.0) + uSky)` に、太陽側の地平の照り返しを足す：
  `+ uSunC*uAtm.x*0.25*pow(1.0-NdV,5.0)*pow(max(dot(reflect(-V,vec3(0,1,0)),uL),0.0),16.0)`
- uGlow のリング・中央の光は今の式のまま。最後に `atmo` → `tone`。

### 影（SHADOW）
- 太陽の反対側へずらして伸ばす：中心 = `p.xz - L.xz/max(L.y,0.25)*h*0.5`（h は物の高さ。島は y、クジラは p[1]）。
- `uR` = 太陽の水平方向、`uU` = その直角方向。`uS = [s*(1+min(1/L.y-1,3)*0.35), s]`。
- 影の色は固定値をやめて JS で作る：`uCol = 1-(uSky のリニア値を正規化したもの)` に近い色。昼は青紫寄り。夜は今の値。

### 粒
- キラキラ（pts 200）：昼と dusk は描かない。夜は 70個にし、色は金 `#FFD27A` と白銀 `#E8F0FF` の2色だけ。
- クジラのまわりの粒（aura）の色も、金・白銀・淡いラベンダーの3色に絞る。

---

## 7. 重さの安全弁
- `frame()` で平均の dt を記録する。開始3秒後に平均が 24ms を超えたら `DPR = max(1.25, DPR-0.25)` にして `resize()` する（最大1回）。
- `World` に `get fps()` を足して、平均 fps を返す（チェック用）。
- 描画数：雲（-108 +14）なので、全体では前より減ること。`objs.length` を console.log せずに、`World.__n` で見られるようにする。
- 頂点バッファは 65000 頂点未満、Uint16 のまま。

---

## 完成の条件（`node team/tools/w.js <repo> <out> day,dusk,golden,night 1` と、草の確認用に1秒ずらした追加の1枚）
1. **day**：
   - 空は天頂が深い青で、地平線に向かって白いかすみになる。太陽の方向に小さな白い円盤と、そのまわりのぼんやりした光が見える。
   - 平原は白いが、真っ白に飛ばない。遠くは空の地平の色に溶けて、地平線に継ぎ目が見えない。
2. **浮島**：
   - 下側は灰茶の岩肌で、シルエットがギザギザ。色むら・地層の筋・苔があり、垂れ下がる岩の突起がある。
   - 上面は石畳か草。パステルの太いドーナツが1つも無く、細い金属のふち＋細い光の線になっている。
3. **影**：太陽と反対側にずれて伸びている。物の足元（建物の根元・町の家の根元）が少し暗い。
4. **雲**：球の集まりに見えない。ふちがちぎれた柔らかい形で、太陽側が明るく、下が灰色。近い雲が遠くの町に少しかかる。
5. **golden と w-nat**：
   - 太陽が低く、光が橙。逆光で草の先が金色に透けている。
   - 1秒ずらした2枚で、草の先が動いている。遺跡の柱が八角の石で、少し傾いている。
6. **night**：紺と紫のOZの夜の色が保たれ、月の円盤と星がある。灯籠の家の光る帯と、地平線の光の帯が光っている。
7. **全体**：
   - 色がパステルの原色ではなく、くすんだ自然な色。クジラの地球の模様はそのまま見える。
   - OZの構図（平原・ハチの巣のタイル・灯籠の家・地平線の光の帯・空の輪・真ん中の灯籠とクジラ）が全部残っている。
8. コンソールのエラーが0、シェーダーのコンパイルエラーが0。
9. `der` が無い経路でも動くこと：一時的に `der=null` にして1回スクショを撮り、確認したら戻す。
10. `World.fps` を前と比べ、swiftshader での低下が3割以内。

---

## やらないこと
- シャドウマップ、フレームバッファのポストエフェクト（ブルーム・FXAA・SSAO）、インスタンス描画の拡張、外部テクスチャ画像の読み込み、WebGL2 専用の機能。
- カメラ操作・入力・ラベル（`updateLabels`）・`pick`・`flyTo` の変更。app.js、flame.js、ava.js の変更。
- クジラの泳ぎ方・形の変更（ライティングだけ新しくする）。中央の灯籠の炎・ガラスの球の構成の変更。
- 新しいファイルの追加。DPR の上限を2より上げること。
- 地図（Mapbox）の変更（今回はワールドだけ）。CLAUDE.md の「まだ決めていないこと」に触れること。

## 仕上げ
- sw.js の版を1つ上げる。
- CLAUDE.md の第4弾の下に「第5弾：リアルなワールド」として1段落を足す。内容は次のとおり：
  - ACES＋大気散乱の空、太陽円盤、岩の浮島（`rockIsland`）、素材 `uMatP`、ノイズの雲のビルボード、風の草（`buildGrass`）、影が太陽でずれる、色の彩度を下げた、DPR の安全弁。
- backlog の最優先の1つ目にチェックを付け、残り（ホタルの改善・水面・地図）は残しておく。

### 実装で中心になるファイル
- /home/user/tomoshibi-app/world.js（全部の変更。中心はシェーダーの文字列 `MESH_FS / SKY_FS / GROUND_FS`、新しい `CLOUD_FS / GRASS_VS / GRASS_FS / ATMO`、関数 `build / bakeCity / setTheme / setLight / drawObj / frame / init`、新しい関数 `rockIsland / computeNormals / buildGrass / transmit / mute / lin`）
- /home/user/tomoshibi-app/team/tools/w.js（チェック用のスクショ。変更しない）
- /home/user/tomoshibi-app/sw.js（版を上げる）
- /home/user/tomoshibi-app/CLAUDE.md（記録を追記する）
- /home/user/tomoshibi-app/app.js（読むだけ。`setTheme(phase()/'golden')` の呼び方を確認するため）