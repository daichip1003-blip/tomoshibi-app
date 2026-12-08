const { chromium } = require('playwright');const fs=require('fs'),path=require('path');const ROOT=process.argv[2],OUT=process.argv[3];
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,geolocation:{latitude:35.0,longitude:135.86},permissions:['geolocation']});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message+' '+e.stack));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.route('**/*',r=>{const u=r.request().url();if(u.includes('mapbox-gl.js'))return r.fulfill({body:fs.readFileSync(__dirname+'/mapmock.js'),contentType:'text/javascript'});if(u.includes('mapbox-gl.css'))return r.fulfill({body:''});if(u.includes('geocode'))return r.fulfill({body:JSON.stringify({features:[{properties:{name:'大津市'}}]}),contentType:'application/json'});if(u.startsWith('http://x/')){const f=path.join(ROOT,new URL(u).pathname);if(fs.existsSync(f))return r.fulfill({body:fs.readFileSync(f),contentType:f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':f.endsWith('.webp')?'image/webp':'text/html'})}return r.continue()});
await p.goto('http://x/index.html');await p.waitForTimeout(4000);
const t=await p.evaluate(()=>__T.tone());
for(const th of ['night','day','auto']){await p.evaluate(th=>{__T.S.theme=th;__T.applyTheme()},th);await p.waitForTimeout(1500);await p.screenshot({path:OUT+'/s-'+th+'.png'})}
await p.evaluate(()=>{__T.S.theme='auto';__T.S.onboarded=true;__T.S.status='夜勤明けのコーヒー';__T.S.statusAt=Date.now();document.querySelector('#onb').classList.remove('on');__T.enterHome()});
await p.waitForTimeout(5000);await p.screenshot({path:OUT+'/h.png'});
// 「約400m」のピル：自分と近くの人の吹き出し・今夜のお題のピルと重ならないか（夜・昼、2D/3D 切り替え）
const ov=()=>p.evaluate(()=>{const R=e=>e.getBoundingClientRect(),d=document.querySelector('.disk-l');if(!d)return{none:true};const a=R(d),hit=b=>Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));let s=0;document.querySelectorAll('.mk-b').forEach(e=>s+=hit(R(e)));const pl=document.querySelector('#odaiPill');return{disk:[a.left,a.top,a.width,a.height].map(Math.round),bubbles:Math.round(s),pill:pl&&pl.classList.contains('on')?Math.round(hit(R(pl))):0}});
const disk={};for(const tn of ['night','day']){await p.evaluate(t=>__T.setTone(t),tn);await p.waitForTimeout(900);disk[tn]=await ov();await p.screenshot({path:OUT+'/h-'+tn+'.png'})}
await p.click('#dimBtn');await p.waitForTimeout(600);await p.click('#dimBtn');await p.waitForTimeout(600);disk.dim=await ov();
// モックの地図は距離を約5.5分の1に縮めて置くので、近くの人の吹き出しが実際より近い。本物の縮尺（2D zoom 15.1、緯度35°）でも置き直して測る
disk.who=await p.evaluate(()=>{const a=document.querySelector('.disk-l').getBoundingClientRect();return[...document.querySelectorAll('.mk-b')].filter(e=>{const b=e.getBoundingClientRect();return b.right>a.left&&b.left<a.right&&b.bottom>a.top&&b.top<a.bottom}).map(e=>e.textContent)});
disk.real=await p.evaluate(()=>{const m=window.__map,k=512*Math.pow(2,15.1)/360,c=m.c;const me=document.querySelector('.mk.me');const mx=parseFloat(me.style.left),my=parseFloat(me.style.top);const lat0=c[1]*Math.PI/180;document.querySelectorAll('.mk:not(.me)').forEach((e,i)=>{const n=__T.S&&window.TD.NEARBY[i];if(!n)return;e.style.left=(mx+n.d[0]*k)+'px';e.style.top=(my-n.d[1]*k/Math.cos(lat0))+'px'});return 1});
disk.realOv=await ov();await p.evaluate(()=>__T.setTone(null));await p.waitForTimeout(300);
console.log('disk-l',JSON.stringify(disk));
await p.evaluate(()=>__T.enterWorld());await p.waitForTimeout(5000);
await p.evaluate(()=>World.flyTo('nature'));await p.waitForTimeout(4500);await p.screenshot({path:OUT+'/wn.png'});
console.log(t, JSON.stringify(errs));await b.close()})();
