
const showErr=m=>{const e=document.getElementById('err');e.style.display='block';e.textContent=m;setTimeout(()=>e.style.display='none',9000)};
addEventListener('error',e=>showErr('エラー: '+e.message));addEventListener('unhandledrejection',e=>showErr('エラー: '+(e.reason&&e.reason.message||e.reason)));
if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
if(typeof mapboxgl==='undefined')showErr('地図を読み込めません。通信を確認して、開き直してください');
else mapboxgl.accessToken='pk.eyJ1IjoiZGFpY2hpLXAxMDAzIiwiYSI6ImNteGJrOXhxYTBxdWgzMG9mYm4yZnNrMmIifQ.LmEH22sG7UPdyW-Iir4eQQ';
const $=id=>document.getElementById(id),STEP=.004,COL=['#6E5BD6','#3B4CA8','#FFD27A','#E8F0FF'],V=n=>navigator.vibrate&&navigator.vibrate(n),sleep=t=>new Promise(r=>setTimeout(r,t));
const face=m=>m==='h'?'<path d="M27 66q4-6 8 0M45 66q4-6 8 0" stroke="#3A2800" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M32 72q8 10 16 0Z" fill="#3A2800"/>':m==='s'?'<path d="M27 67h8M45 67h8" stroke="#3A2800" stroke-width="3" stroke-linecap="round"/><circle cx="40" cy="76" r="2.5" fill="#3A2800"/>':m==='o'?'<circle cx="31" cy="66" r="5" fill="#fff"/><circle cx="31" cy="66" r="2.6" fill="#3A2800"/><circle cx="49" cy="66" r="5" fill="#fff"/><circle cx="49" cy="66" r="2.6" fill="#3A2800"/><ellipse cx="40" cy="77" rx="3" ry="4" fill="#3A2800"/>':'<g class="eyes"><circle cx="31" cy="66" r="3.4" fill="#3A2800"/><circle cx="49" cy="66" r="3.4" fill="#3A2800"/></g><path d="M34 74q6 6 12 0" stroke="#3A2800" stroke-width="3" stroke-linecap="round" fill="none"/>';
const flame=(w,g=1,m='n')=>`<svg width="${w}" height="${w*1.25}" viewBox="0 0 80 100" style="overflow:visible"><defs><radialGradient id="gl" cx="50%" cy="60%" r="50%"><stop offset="0" stop-color="#FFD27A" stop-opacity=".6"/><stop offset="1" stop-color="#FFD27A" stop-opacity="0"/></radialGradient></defs>${g?'<circle class="glow" cx="40" cy="60" r="52" fill="url(#gl)"/>':''}<path d="M40 6C48 26 68 38 68 62a28 28 0 0 1-56 0C12 44 26 38 40 6Z" fill="#FFD27A"/><path d="M40 40C45 52 54 56 54 68a14 14 0 0 1-28 0c0-10 8-14 14-28Z" fill="#FFE9A0"/>${face(m)}<ellipse cx="25" cy="73" rx="4" ry="2.5" fill="#FFB347" opacity=".6"/><ellipse cx="55" cy="73" rx="4" ry="2.5" fill="#FFB347" opacity=".6"/></svg>`;
$('mascot').innerHTML=flame(120);$('ico').innerHTML=flame(14,0);
for(let i=0;i<46;i++){const s=document.createElement('i');s.className='star';const z=Math.random()*2.5+1;s.style.cssText=`left:${Math.random()*100}%;top:${Math.random()*100}%;width:${z}px;height:${z}px;animation-delay:${Math.random()*3}s;opacity:${Math.random()*.7+.2}`;$(i%2?'onb':'intro').prepend(s)}
const st=$('st');st.oninput=()=>{const v=st.value.trim();$('ct').textContent=st.value.length+'/20';$('go').disabled=!v;$('fd').classList.toggle('on',!!st.value);$('pv').textContent=v;$('pv').classList.toggle('on',!!v)};
const snap=v=>Math.round(v/STEP)*STEP;let myText='',me=[139.7,35.68],paint={},color=COL[0],left=3,pts=240,map,hearted=0;
setInterval(()=>$('clk').textContent=new Date().toLocaleTimeString('ja-JP',{timeZone:'Asia/Tokyo',hour12:false}),1000);
const locate=()=>new Promise(r=>{if(!navigator.geolocation)return r();navigator.geolocation.getCurrentPosition(p=>{me=[snap(p.coords.longitude),snap(p.coords.latitude)];r()},()=>r(),{timeout:2500,maximumAge:60000})});
function cells(){const f=[];for(let i=-7;i<=7;i++)for(let j=-9;j<=9;j++){const x=me[0]+i*STEP*1.2,y=me[1]+j*STEP,id=i+'_'+j,c=paint[id];f.push({type:'Feature',properties:{id,color:c||(foot[id]?'#FFD27A':'#fff'),op:c?.4:(foot[id]?.1+.07*Math.min(foot[id],4):.015),p:c?1:0},geometry:{type:'Polygon',coordinates:[[[x,y],[x+STEP*1.2,y],[x+STEP*1.2,y+STEP],[x,y+STEP],[x,y]]]}})}return{type:'FeatureCollection',features:f}}
function fx(el,t){const s=document.createElement('span');s.className='fx';s.textContent=t;el.appendChild(s);setTimeout(()=>s.remove(),1300)}
function addPts(n){const a=pts;pts+=n;const t0=performance.now();const step=t=>{const k=Math.min(1,(t-t0)/600);$('pt').textContent=Math.round(a+(pts-a)*k);k<1&&requestAnimationFrame(step)};requestAnimationFrame(step);const c=$('pt').parentNode;c.classList.remove('bump');void c.offsetWidth;c.classList.add('bump')}
const mk=(t,me,d)=>{const e=document.createElement('div');e.className='mk';e.innerHTML=`<div class="bb ${me?'me':''}" style="animation-delay:${d||0}s">${t}</div><div class="fw" style="--d:${d||0}s;--b:-${((Date.now()/1000)%6).toFixed(2)}s">${me?'<i class="ring"></i><i class="ring r2"></i>':''}${flame(me?54:34,me,me?(jh()<5?'s':'n'):'n')}</div>`;if(me)e.onclick=()=>selfTap(e);else e.onclick=()=>{V([20,30,20]);fx(e,'見てるよ');addPts(5)};return e};
let demos=[];function place(){demos.forEach(m=>m.remove());demos=[[.012,.006,'看病の夜'],[-.014,.004,'朝ラン 5km'],[.006,-.012,'テスト勉強'],[-.008,-.01,'帰り道']].map(([dx,dy,t],i)=>new mapboxgl.Marker({element:mk(t,0,i*.4+1.2),anchor:'bottom'}).setLngLat([me[0]+dx,me[1]+dy]).addTo(map))}
function ripple(lng,lat,c){const e=document.createElement('div');e.className='rp';e.style.setProperty('--c',c);const m=new mapboxgl.Marker({element:e}).setLngLat([lng,lat]).addTo(map);setTimeout(()=>m.remove(),950)}
function initMap(){if(typeof mapboxgl==='undefined'){$('top').classList.remove('hide');$('nav').classList.remove('hide');$('lyr').classList.remove('hide');$('scb').classList.remove('hide');$('cl').classList.remove('hide');return}map=new mapboxgl.Map({container:'map',style:'mapbox://styles/mapbox/dark-v11',center:[137.5,37.2],zoom:4.2,pitch:0,attributionControl:false,projection:'globe'});
map.addControl(new mapboxgl.AttributionControl({compact:true}),'top-left');
map.on('style.load',()=>{map.setFog({color:'#0A1228','high-color':'#1b2552','horizon-blend':.08,'space-color':'#04060e','star-intensity':.7});theme()});setInterval(()=>map&&map.isStyleLoaded()&&theme(),600000);
map.on('load',async()=>{map.addSource('c',{type:'geojson',data:cells()});
map.addLayer({id:'b3d',type:'fill-extrusion',source:'composite','source-layer':'building',filter:['==','extrude','true'],minzoom:14,paint:{'fill-extrusion-color':'#1d2850','fill-extrusion-height':['get','height'],'fill-extrusion-base':['get','min_height'],'fill-extrusion-opacity':.8}});
map.addLayer({id:'fill',type:'fill',source:'c',paint:{'fill-color':['get','color'],'fill-opacity':['get','op']}});
map.addLayer({id:'glow',type:'line',source:'c',filter:['==',['get','p'],1],paint:{'line-color':['get','color'],'line-width':4,'line-blur':4,'line-opacity':.7}});
map.addLayer({id:'ln',type:'line',source:'c',paint:{'line-color':'#FFD27A','line-opacity':.28}});
map.on('click','fill',e=>{if(tab!==1)return;if(stSel>=0){putStamp(e.lngLat);return}if(left<=0){V(80);fx($('s1'),'今日はおしまい');return}const id=e.features[0].properties.id;if(paint[id]===color)return;paint[id]=color;left--;$('left').textContent=left;map.getSource('c').setData(cells());ripple(e.lngLat.lng,e.lngLat.lat,color);V(25);addPts(10)});
await sleep(500);new mapboxgl.Marker({element:mk(myText,1),anchor:'bottom'}).setLngLat(me).addTo(map);place();
map.flyTo({center:me,zoom:14.8,pitch:58,bearing:-20,duration:6000,essential:true,curve:1.6});$('top').classList.remove('hide');$('nav').classList.remove('hide');$('lyr').classList.remove('hide');$('scb').classList.remove('hide');$('cl').classList.remove('hide')})}
$('go').onclick=async()=>{myText=$('st').value.trim();V(40);news();$('flash').classList.add('on');$('go').disabled=true;await Promise.all([locate(),sleep(1000)]);$('onb').classList.add('out');initMap();setTimeout(()=>$('onb').remove(),900)};
COL.forEach((c,i)=>{const d=document.createElement('i');d.style.background=c;d.className=i?'':'on';d.onclick=()=>{color=c;V(8);[...$('sw').children].forEach(x=>x.classList.remove('on'));d.classList.add('on')};$('sw').appendChild(d)});
const RK=[['北区三丁目',.86,'#E8F0FF'],['緑ヶ丘',.64,'#8E7CFF'],['あなたの区画',.48,'#FFD27A']];
$('rk').innerHTML=RK.map(([n,w,c],i)=>`<div class="row"><span>${i+1}位 ${n}</span><span style="color:var(--sub)">+${Math.round(w*25)} km</span></div><div class="bar"><b style="width:0;background:${c}"></b></div>`).join('');
let tab=0;[...$('nav').querySelectorAll('button')].forEach((b,i)=>b.onclick=()=>{tab=i;V(10);$('nav').style.setProperty('--i',i);$('ind').style.setProperty('--i',i);
[...$('nav').querySelectorAll('button')].forEach((x,j)=>x.classList.toggle('on',i===j));['s1','s2','s3','s4'].forEach((s,j)=>$(s).classList.toggle('on',i===j+1));
if(i===2)setTimeout(()=>$('rk').querySelectorAll('b').forEach((x,k)=>x.style.width=RK[k][1]*100+'%'),120);else $('rk').querySelectorAll('b').forEach(x=>x.style.width=0)});

$('join').onclick=()=>{V([30,40,30]);addPts(20);const cs=[...COL,'#fff'];for(let i=0;i<28;i++){const c=document.createElement('i');c.className='cf';const a=Math.random()*Math.PI-Math.PI;c.style.cssText=`background:${cs[i%5]};--x:${Math.cos(a)*(90+Math.random()*150)}px;--y:${Math.sin(a)*(120+Math.random()*190)}px;--r:${Math.random()*720}deg;margin-left:${Math.random()*40-20}px`;document.body.appendChild(c);setTimeout(()=>c.remove(),1500)}};

const PAL=h=>h<4||h>=21?['#0E1530','#141c44','#1a1438','#3a3f78']:h<7?['#2a1a3a','#3a2a6e','#2a2150','#8a6aa8']:h<16?['#2a3a78','#33468f','#2e2f6e','#7c8ad0']:['#2e2250','#5a3d8f','#2a2a5a','#b08acf'];
function theme(){const h=(+new Date().toLocaleString('en-GB',{timeZone:'Asia/Tokyo',hour:'2-digit',hour12:false}))%24,[l,w,p,r]=PAL(h);
map.getStyle().layers.forEach(y=>{try{const i=y.id;if(y.type==='background')map.setPaintProperty(i,'background-color',l);
else if(y.type==='fill'&&/water/.test(i))map.setPaintProperty(i,'fill-color',w);
else if(y.type==='fill'&&/park|landuse|wood|grass|national/.test(i))map.setPaintProperty(i,'fill-color',p);
else if(y.type==='line'&&/^(road|bridge|tunnel)/.test(i)&&!/case|oneway|link/.test(i))map.setPaintProperty(i,'line-color',r);
else if(y.type==='symbol'&&y.layout&&y.layout['text-field'])map.setLayoutProperty(i,'text-field',['coalesce',['get','name_ja'],['get','name']])}catch(e){}})}
const SL=[['夜は、ひとりじゃない','眠れない夜も、夜勤の帰り道も。同じ時間を過ごす誰かの光が、街に灯ってるよ。'],['光で、気配を感じる','いま何してるかを一言だけ。チャットもプロフィールもなし。光をタップして「見てるよ」を届けよう。'],['街を、みんなで染めよう','区画を色で染めて、ランニングで街どうし競って、ニュースや動画もそっと共有。']];let si=0;
function slide(){$('it').textContent=SL[si][0];$('ib').textContent=SL[si][1];$('ig').textContent=si<2?'つぎへ':'はじめる';[...$('dots').children].forEach((d,k)=>d.classList.toggle('on',k===si));const b=$('ibox');b.classList.remove('in');void b.offsetWidth;b.classList.add('in')}
$('dots').innerHTML='<i></i><i></i><i></i>';$('imas').innerHTML=flame(150);$('ig').onclick=()=>{V(15);if(si<2){si++;slide()}else{$('intro').classList.add('out');setTimeout(()=>$('intro').remove(),800)}};slide();
const pc=$('pc'),px=pc.getContext('2d'),PS=[];const rs=()=>{pc.width=innerWidth;pc.height=innerHeight};rs();addEventListener('resize',rs);
for(let i=0;i<46;i++)PS.push({x:Math.random()*innerWidth,y:Math.random()*innerHeight,r:Math.random()*1.8+.6,v:Math.random()*.4+.15,c:i%3?'255,201,60':'127,214,255',p:Math.random()*6});
(function lp(t){px.clearRect(0,0,pc.width,pc.height);PS.forEach(o=>{o.y-=o.v;o.x+=Math.sin(t/1800+o.p)*.25;if(o.y<-5){o.y=pc.height+5;o.x=Math.random()*pc.width}px.fillStyle=`rgba(${o.c},${.35+.35*Math.sin(t/700+o.p)})`;px.beginPath();px.arc(o.x,o.y,o.r,0,7);px.fill()});requestAnimationFrame(lp)})(0);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const NEWS0=[['明け方にかけて関東で冷え込み、霜に注意','https://www.jma.go.jp/'],['全国の天気と防災情報はこちら','https://www.jma.go.jp/']];
async function news(){let it=NEWS0;try{const r=await fetch('https://api.rss2json.com/v1/api.json?rss_url='+encodeURIComponent('https://www3.nhk.or.jp/rss/news/cat0.xml'));const j=await r.json();if(j.items&&j.items.length)it=j.items.slice(0,4).map(x=>[x.title,x.link])}catch(e){}
$('nl').innerHTML=it.map(([t,l],i)=>`<div class="nw"><a href="${esc(l)}" target="_blank" rel="noopener" style="color:var(--text);text-decoration:none;font-size:14px;line-height:1.5;display:block">${esc(t)}</a><button class="heart"><svg viewBox="0 0 24 24"><path d="M12 21s-8-5.200-8-11a4.600 4.600 0 0 1 8-3 4.600 4.600 0 0 1 8 3c0 5.800-8 11-8 11Z"/></svg><span>${20+i*7}</span></button></div>`).join('');
$('nl').querySelectorAll('.heart').forEach(b=>b.onclick=()=>{b.classList.toggle('on');const s=b.querySelector('span');s.textContent=+s.textContent+(b.classList.contains('on')?1:-1);V(20)})}
let vm;$('vp').onclick=()=>{const m=$('vu').value.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([\w-]{11})/);if(!m)return showErr('YouTubeのURLを入れてね');if(!map)return;vm&&vm.remove();const e=document.createElement('div');e.className='vd';
e.innerHTML=`<iframe width="100%" height="132" src="https://www.youtube-nocookie.com/embed/${m[1]}?autoplay=1&playsinline=1" allow="autoplay;encrypted-media;picture-in-picture" allowfullscreen style="border:0;display:block"></iframe><button class="x">×</button>`;
e.querySelector('.x').onclick=()=>{vm.remove();vm=null};vm=new mapboxgl.Marker({element:e,anchor:'bottom',offset:[0,-118]}).setLngLat(me).addTo(map);map.easeTo({pitch:40,duration:900});V(30)};

const jh=()=>(+new Date().toLocaleString('en-GB',{timeZone:'Asia/Tokyo',hour:'2-digit',hour12:false}))%24,foot={'0_0':1};
let taps=[];function selfTap(e){const n=Date.now();taps=taps.filter(x=>n-x<900);taps.push(n);if(taps.length>=3){taps=[];V([60,80,60]);$('sos').classList.add('on')}else{V(15);foot['0_0']++;fx(e,'ここにいるよ');map&&map.getSource('c')&&map.getSource('c').setData(cells())}}
$('sx').onclick=()=>$('sos').classList.remove('on');
function ritual(){const d=$('dawn');d.classList.remove('on');void d.offsetWidth;d.classList.add('on');document.body.classList.add('dawnm');setTimeout(()=>document.body.classList.remove('dawnm'),2800);V([30,50,80])}
$('ck').onclick=ritual;
setInterval(()=>{const d=new Date(new Date().toLocaleString('en-US',{timeZone:'Asia/Tokyo'}));if(d.getHours()===5&&!d.getMinutes()&&!d.getSeconds())ritual();document.body.classList.toggle('deep',d.getHours()<5)},1000);
function dust(){const cs=['#FFD27A','#E8F0FF','#fff'];for(let i=0;i<40;i++){const c=document.createElement('i');c.className='cf';const a=Math.random()*6.28,r=60+Math.random()*180;c.style.cssText=`left:50%;bottom:50%;width:6px;height:6px;border-radius:50%;background:${cs[i%3]};--x:${Math.cos(a)*r}px;--y:${Math.sin(a)*r}px;--r:0deg`;document.body.appendChild(c);setTimeout(()=>c.remove(),1500)}}
const oz=$('oz'),oc=oz.getContext('2d'),FP=new Path2D('M40 6C48 26 68 38 68 62a28 28 0 0 1-56 0C12 44 26 38 40 6Z');
let ozOn=0,lock=0,warp=0,arr=1,SX=0,SZ=0,A=0,JX=0,JY=0;const ozr=()=>{oz.width=innerWidth;oz.height=innerHeight};ozr();addEventListener('resize',ozr);
const NM=['看病の夜','朝ラン','帰り道','テスト勉強','夜勤明け','眠れない'],AV=[...Array(22)].map((_,i)=>{const r=300+Math.random()*1800,th=Math.random()*6.28;return{x:Math.cos(th)*r,z:Math.sin(th)*r,a:Math.random()*6.28,t:NM[i%6]}});
const hs=(i,j)=>{const s=Math.sin(i*127.1+j*311.7)*43758.5453;return s-Math.floor(s)};
const jsE=$('js'),kn=jsE.firstElementChild;
const jm=e=>{const r=jsE.getBoundingClientRect(),q=e.touches?e.touches[0]:e,dx=q.clientX-(r.left+r.width/2),dy=q.clientY-(r.top+r.height/2),d=Math.min(1,Math.hypot(dx,dy)/45),an=Math.atan2(dy,dx);JX=Math.cos(an)*d;JY=Math.sin(an)*d;kn.style.transform=`translate(${JX*40}px,${JY*40}px)`;e.preventDefault()},je=()=>{JX=JY=0;kn.style.transform=''};
['touchstart','touchmove'].forEach(n=>jsE.addEventListener(n,jm,{passive:false}));jsE.addEventListener('touchend',je);jsE.addEventListener('touchcancel',je);
function enterOZ(){if(lock||!map)return;lock=1;V([20,40,60]);dust();$('lyr').textContent='飛んでいます…';
map.flyTo({center:[137.5,35.5],zoom:1.5,pitch:0,bearing:0,duration:2000,essential:true});
setTimeout(()=>map.flyTo({zoom:.3,duration:1600,essential:true}),1900);
setTimeout(()=>{ozOn=1;oz.classList.add('on');$('map').classList.add('fade');$('js').classList.add('on');warp=1;arr=0;SX=SZ=A=0;V([40,60,40])},2900);
setTimeout(()=>{lock=0;$('lyr').textContent='光の層'},6000)}
function exitOZ(){if(lock)return;lock=1;ozOn=0;V([30,40]);dust();oz.classList.remove('on');$('js').classList.remove('on');$('map').classList.remove('fade');$('lyr').textContent='戻っています…';
map.flyTo({center:me,zoom:14.8,pitch:58,bearing:-20,duration:4500,essential:true});setTimeout(()=>{lock=0;$('lyr').textContent='現実の層'},4600)}
$('lyr').onclick=()=>ozOn?exitOZ():enterOZ();
function df(x,y,k,me){oc.save();oc.translate(x,y);oc.scale(k,k);oc.translate(-40,-92);if(me){const r=oc.createRadialGradient(40,62,0,40,62,80);r.addColorStop(0,'rgba(255,210,122,.75)');r.addColorStop(1,'rgba(255,210,122,0)');oc.fillStyle=r;oc.fillRect(-50,-30,180,180)}oc.fillStyle=me?'#FFD27A':'#FFE9A0';oc.fill(FP);oc.fillStyle='#3A2800';oc.beginPath();oc.arc(31,66,3.4,0,7);oc.arc(49,66,3.4,0,7);oc.fill();oc.restore()}
function bub(x,y,k,s,me){oc.font=`700 ${Math.max(10,Math.min(15,k*9))}px "M PLUS Rounded 1c",sans-serif`;const w=oc.measureText(s).width+16,h=Math.max(20,Math.min(28,k*14)),by=y-84*k-h-6;oc.fillStyle=me?'#FFD27A':'#fff';oc.beginPath();oc.roundRect(x-w/2,by,w,h,10);oc.fill();oc.fillStyle='#3A2800';oc.textAlign='center';oc.fillText(s,x,by+h*.68)}
(function ozl(t){requestAnimationFrame(ozl);if(!ozOn&&!oz.classList.contains('on'))return;const W=oz.width,H=oz.height,hz=H*.4,F=W*.95,Pl=PAL(jh());
A+=JX*.035;const sp=-JY*8;SX=Math.max(-2600,Math.min(2600,SX+Math.sin(A)*sp));SZ=Math.max(-2600,Math.min(2600,SZ+Math.cos(A)*sp));
arr=Math.min(1,arr+.007);const e=1-(1-arr)**3,CH=90+1100*(1-e)**2,cx=SX-Math.sin(A)*150,cz=SZ-Math.cos(A)*150,sa=Math.sin(A),ca=Math.cos(A);
const rz=(x,z)=>(x-cx)*sa+(z-cz)*ca,pj=(x,z,h=0)=>{const dx=x-cx,dz=z-cz,r=dx*sa+dz*ca;if(r<20)return null;const s=F/r;return{x:W/2+(dx*ca-dz*sa)*s,y:hz+(CH-h)*s,s,r}};
let g=oc.createLinearGradient(0,0,0,hz);g.addColorStop(0,'#03050b');g.addColorStop(1,Pl[1]);oc.fillStyle=g;oc.fillRect(0,0,W,hz);
g=oc.createLinearGradient(0,hz,0,H);g.addColorStop(0,Pl[0]);g.addColorStop(1,'#04060d');oc.fillStyle=g;oc.fillRect(0,hz,W,H-hz);
for(let i=0;i<70;i++){oc.fillStyle=`rgba(255,255,255,${.25+.35*Math.sin(t/900+i)})`;oc.fillRect((i*97.3+A*60)%W,(i*53.7)%(hz*.95),1.6,1.6)}
whale(W,hz,t);meteors(W,hz,t);
oc.strokeStyle='rgba(232,240,255,.4)';oc.lineWidth=1;const G=200,R=2200;
const sg=(x1,z1,x2,z2)=>{let r1=rz(x1,z1),r2=rz(x2,z2);if(r1<20&&r2<20)return;if(r1<20){const k=(20-r1)/(r2-r1);x1+=(x2-x1)*k;z1+=(z2-z1)*k}else if(r2<20){const k=(20-r2)/(r1-r2);x2+=(x1-x2)*k;z2+=(z1-z2)*k}const a=pj(x1,z1),b=pj(x2,z2);if(a&&b){oc.beginPath();oc.moveTo(a.x,a.y);oc.lineTo(b.x,b.y);oc.stroke()}};
for(let x=Math.floor((cx-R)/G)*G;x<cx+R;x+=G)sg(x,cz-R,x,cz+R);for(let z=Math.floor((cz-R)/G)*G;z<cz+R;z+=G)sg(cx-R,z,cx+R,z);
g=oc.createLinearGradient(0,hz,0,hz+H*.2);g.addColorStop(0,Pl[1]);g.addColorStop(1,'rgba(0,0,0,0)');oc.fillStyle=g;oc.fillRect(0,hz,W,H*.2);
const O=[];const TS=700,ci=Math.floor(cx/TS),cj=Math.floor(cz/TS);
for(let i=ci-4;i<=ci+4;i++)for(let j=cj-4;j<=cj+4;j++){const x=i*TS+hs(i,j)*400,z=j*TS+hs(j,i)*400;if(Math.hypot(x-SX,z-SZ)<200)continue;O.push({k:0,x,z,h:160+hs(i+9,j)*760,r:rz(x,z)})}
AV.forEach(a=>{a.a+=(Math.random()-.5)*.08;a.x+=Math.sin(a.a)*1.4;a.z+=Math.cos(a.a)*1.4;const d=Math.hypot(a.x,a.z);if(d>2400){a.a+=3.14}O.push({k:1,x:a.x,z:a.z,t:a.t,r:rz(a.x,a.z)})});
O.push({k:2,x:SX,z:SZ,t:myText||'ここにいるよ',r:rz(SX,SZ)});O.sort((a,b)=>b.r-a.r);
O.forEach(o=>{const p=pj(o.x,o.z);if(!p)return;oc.globalAlpha=Math.max(0,Math.min(1,1.4-o.r/2400));
if(o.k===0){const q=pj(o.x,o.z,o.h),w=44*p.s;if(!q)return;const gg=oc.createLinearGradient(0,q.y,0,p.y);gg.addColorStop(0,'rgba(255,255,255,.95)');gg.addColorStop(1,'rgba(150,130,255,.35)');oc.fillStyle=gg;oc.fillRect(p.x-w/2,q.y,w,p.y-q.y);oc.fillStyle=`rgba(255,226,150,${.7+.3*Math.sin(t/500+o.x)})`;oc.beginPath();oc.arc(q.x,q.y,Math.max(2,w*.8),0,7);oc.fill()}
else{const k=130/84*p.s;df(p.x,p.y,k,o.k===2);if(o.r<1100||o.k===2)bub(p.x,p.y,k,o.t,o.k===2)}});oc.globalAlpha=1;
if(warp>0){warp=Math.max(0,warp-.012);oc.strokeStyle=`rgba(200,230,255,${warp})`;oc.lineWidth=2;for(let i=0;i<110;i++){const an=i*2.399,r0=(1-warp)*W*.9*((i%7)+1)/7,r1=r0+W*.35*warp;oc.beginPath();oc.moveTo(W/2+Math.cos(an)*r0,H*.45+Math.sin(an)*r0);oc.lineTo(W/2+Math.cos(an)*r1,H*.45+Math.sin(an)*r1);oc.stroke()}}
oc.fillStyle='rgba(200,225,255,.85)';oc.font='700 11px "M PLUS Rounded 1c",sans-serif';oc.textAlign='center';oc.fillText('光の層 ― 光でできた、もうひとつの街（フィクション）',W/2,H*.11);
oc.fillStyle='rgba(200,225,255,.5)';oc.fillText('左のスティックで移動 ／ 空をタップで流星群',W/2,H*.135)})(0);

const WB=new Path2D('M10 55C20 20 80 5 130 25C160 35 185 30 205 10C200 35 195 45 210 70C190 60 170 62 150 72C110 95 40 95 10 55Z'),CT=[...Array(70)].map((_,i)=>[20+hs(i,3)*180,18+hs(i,7)*62,hs(i,11)]);
function whale(W,hz,t){const h=jh()+new Date().getMinutes()/60,wm=h>=5&&h<18?Math.sin((h-5)/13*Math.PI):0,s=W/230,mx=(a,b)=>Math.round(a+(b-a)*wm);oc.save();oc.translate(W/2-105*s+Math.sin(t/4000)*14,hz*.18+Math.sin(t/2600)*8);oc.scale(s,s);
const g=oc.createLinearGradient(0,0,0,95);g.addColorStop(0,`rgb(${mx(190,255)},${mx(200,210)},${mx(240,122)})`);g.addColorStop(1,`rgb(${mx(40,200)},${mx(46,120)},${mx(100,60)})`);oc.fillStyle=g;oc.shadowColor=wm>.3?'#FFD27A':'#E8F0FF';oc.shadowBlur=30;oc.fill(WB);oc.shadowBlur=0;
oc.save();oc.clip(WB);oc.fillStyle='rgba(232,240,255,.22)';[[55,45,26,14],[110,42,22,12],[150,58,18,9]].forEach(([a,b,c,d])=>{oc.beginPath();oc.ellipse(a,b,c,d,.3,0,7);oc.fill()});
CT.forEach(([a,b,c],i)=>{oc.fillStyle=c>.5?`rgba(255,210,122,${.5+.5*Math.sin(t/500+i)})`:`rgba(232,240,255,${.4+.4*Math.sin(t/700+i)})`;oc.fillRect(a,b,1.8,1.8)});oc.restore();oc.fillStyle='#0A1228';oc.beginPath();oc.arc(44,48,2.2,0,7);oc.fill();oc.restore()}
let MT=[],mtUntil=0;function meteors(W,hz){if((jh()===2||Date.now()<mtUntil)&&Math.random()<.08)MT.push({x:Math.random()*W*1.2,y:-10,l:60+Math.random()*80,v:6+Math.random()*5});
MT=MT.filter(m=>m.y<hz);MT.forEach(m=>{m.x-=m.v*.8;m.y+=m.v*.5;const g=oc.createLinearGradient(m.x,m.y,m.x+m.l*.8,m.y-m.l*.5);g.addColorStop(0,'rgba(255,230,170,1)');g.addColorStop(1,'rgba(255,230,170,0)');oc.strokeStyle=g;oc.lineWidth=2;oc.beginPath();oc.moveTo(m.x,m.y);oc.lineTo(m.x+m.l*.8,m.y-m.l*.5);oc.stroke()})}
oz.onclick=e=>{if(e.clientY<oz.height*.4){mtUntil=Date.now()+8000;V(20)}};
const sc=$('sc'),sx=sc.getContext('2d'),SG=new Set();let scOn=0,sd=0;sc.width=innerWidth;sc.height=innerHeight;
{const g=sx.createLinearGradient(0,0,0,sc.height);g.addColorStop(0,'#0A1228');g.addColorStop(.6,'#1A1030');g.addColorStop(1,'#2A1A3A');sx.globalAlpha=.95;sx.fillStyle=g;sx.fillRect(0,0,sc.width,sc.height);sx.globalAlpha=1}
const sm=e=>{const q=e.touches?e.touches[0]:e;sx.globalCompositeOperation='destination-out';sx.beginPath();sx.arc(q.clientX,q.clientY,34,0,7);sx.fill();const k=Math.floor(q.clientX/40)+','+Math.floor(q.clientY/40);if(!SG.has(k)){SG.add(k);addPts(1)}e.preventDefault()};
['touchstart','touchmove'].forEach(n=>sc.addEventListener(n,sm,{passive:false}));sc.addEventListener('mousedown',()=>sd=1);sc.addEventListener('mousemove',e=>sd&&sm(e));addEventListener('mouseup',()=>sd=0);
$('scb').onclick=()=>{scOn=!scOn;sc.classList.toggle('on',scOn);$('scb').textContent=scOn?'闇をなぞる中':'闇をなぞる';V(15)};
const STM=[['炎',()=>flame(30,0)],['星',()=>'<svg width="30" height="30" viewBox="0 0 24 24"><polygon points="12,2 15,9 22,9.500 16.500,14 18.500,21.500 12,17.500 5.500,21.500 7.500,14 2,9.500 9,9" fill="#FFD27A"/></svg>'],['アヒル',()=>'<svg width="34" height="30" viewBox="0 0 34 30"><ellipse cx="15" cy="20" rx="12" ry="8" fill="#E8F0FF"/><circle cx="24" cy="10" r="7" fill="#E8F0FF"/><path d="M29 10l6 2-6 3z" fill="#FFB347"/><circle cx="26" cy="8.500" r="1.400" fill="#0A1228"/></svg>']];
let stSel=-1,stamps=[];STM.forEach(([n,f],i)=>{const b=document.createElement('button');b.className='stb';b.setAttribute('aria-label',n);b.innerHTML=f();b.onclick=()=>{stSel=stSel===i?-1:i;[...$('stw').children].forEach((x,j)=>x.classList.toggle('on',j===stSel));[...$('sw').children].forEach(x=>x.classList.remove('on'));V(10)};$('stw').appendChild(b)});
[...$('sw').children].forEach(d=>d.addEventListener('click',()=>{stSel=-1;[...$('stw').children].forEach(x=>x.classList.remove('on'))}));
function putStamp(ll){const el=document.createElement('div');el.innerHTML=STM[stSel][1]();el.style.cssText='filter:drop-shadow(0 0 8px #FFD27A);animation:pop .5s var(--sp)';stamps.push({m:new mapboxgl.Marker({element:el}).setLngLat(ll).addTo(map),ts:Date.now()});V(25);addPts(3)}
setInterval(()=>{const n=Date.now();stamps=stamps.filter(s=>n-s.ts<864e5||(s.m.remove(),0))},60000);
const CN=['あなた','夜勤明け','朝ラン','看病の夜','受験生'];$('cring').innerHTML=CN.map((n,i)=>`<div class="cp"><div class="cb">${flame(30,0,i===1?'s':'n')}</div>${n}</div>`).join('');
setInterval(()=>{const ps=[...$('cring').children];ps.forEach(p=>p.classList.remove('tk'));if($('call').classList.contains('on')&&!$('cs').classList.contains('on'))ps[1+Math.floor(Math.random()*4)].classList.add('tk')},1300);
$('cl').onclick=()=>{$('call').classList.toggle('on');V(20)};$('cx').onclick=()=>{$('call').classList.remove('on');V(10)};
['cm','cs'].forEach(i=>$(i).onclick=()=>{$(i).classList.toggle('on');V(12)});
$('cv').onclick=()=>{const s=$('cscr');s.textContent=$('cu').value.trim()?'▶ みんなで同じ動画を見ます（ダミー表示）':'URLを入れてね';s.classList.add('on');V(15)};
