const { chromium } = require('playwright');const fs=require('fs'),path=require('path');const ROOT=process.argv[2],OUT=process.argv[3];
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,geolocation:{latitude:35.0,longitude:135.86},permissions:['geolocation']});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message+' '+e.stack));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.route('**/*',r=>{const u=r.request().url();if(u.includes('mapbox-gl.js'))return r.fulfill({body:fs.readFileSync(__dirname+'/mapmock.js'),contentType:'text/javascript'});if(u.includes('mapbox-gl.css'))return r.fulfill({body:''});if(u.includes('geocode'))return r.fulfill({body:JSON.stringify({features:[{properties:{name:'大津市'}}]}),contentType:'application/json'});if(u.startsWith('http://x/')){const f=path.join(ROOT,new URL(u).pathname);if(fs.existsSync(f))return r.fulfill({body:fs.readFileSync(f),contentType:f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':f.endsWith('.webp')?'image/webp':'text/html'})}return r.continue()});
await p.goto('http://x/index.html');await p.waitForTimeout(4000);
const t=await p.evaluate(()=>__T.tone());
for(const th of ['night','day','auto']){await p.evaluate(th=>{__T.S.theme=th;__T.applyTheme()},th);await p.waitForTimeout(1500);await p.screenshot({path:OUT+'/s-'+th+'.png'})}
await p.evaluate(()=>{__T.S.theme='auto';__T.S.onboarded=true;__T.S.status='夜勤明けのコーヒー';__T.S.statusAt=Date.now();document.querySelector('#onb').classList.remove('on');__T.enterHome()});
await p.waitForTimeout(5000);await p.screenshot({path:OUT+'/h.png'});
await p.evaluate(()=>__T.enterWorld());await p.waitForTimeout(5000);
await p.evaluate(()=>World.flyTo('nature'));await p.waitForTimeout(4500);await p.screenshot({path:OUT+'/wn.png'});
console.log(t, JSON.stringify(errs));await b.close()})();
