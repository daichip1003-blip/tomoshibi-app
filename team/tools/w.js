const { chromium } = require('playwright');const fs=require('fs'),path=require('path');const ROOT=process.argv[2],OUT=process.argv[3],THS=(process.argv[4]||'night').split(',');
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,geolocation:{latitude:35.0,longitude:135.86},permissions:['geolocation']});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message+' '+e.stack));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.route('**/*',r=>{const u=r.request().url();if(u.includes('mapbox-gl.js'))return r.fulfill({body:fs.readFileSync(__dirname+'/mapmock.js'),contentType:'text/javascript'});if(u.includes('mapbox-gl.css'))return r.fulfill({body:''});if(u.includes('geocode'))return r.fulfill({body:'{}',contentType:'application/json'});if(u.startsWith('http://x/')){const f=path.join(ROOT,new URL(u).pathname);if(fs.existsSync(f))return r.fulfill({body:fs.readFileSync(f),contentType:f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':f.endsWith('.webp')?'image/webp':'text/html'})}return r.continue()});
await p.goto('http://x/index.html');await p.waitForTimeout(2000);
await p.evaluate(()=>{__T.S.onboarded=true;__T.S.status='テスト';__T.S.statusAt=Date.now();document.querySelector('#onb').classList.remove('on');__T.enterHome()});
await p.waitForTimeout(2500);
await p.evaluate(()=>__T.enterWorld());await p.waitForTimeout(6000);
for(const th of THS){await p.evaluate(th=>World.setTheme(th),th);await p.waitForTimeout(800);await p.screenshot({path:OUT+'/w-'+th+'.png'})}
if(process.argv[5]){await p.evaluate(()=>World.flyTo('nature'));await p.waitForTimeout(4000);await p.screenshot({path:OUT+'/w-nat.png'});
await p.evaluate(a=>World.focus([0,20,0],a[0],a[1]),[+(process.env.D||260),+(process.env.PI||0.12)]);await p.waitForTimeout(4000);await p.screenshot({path:OUT+'/w-low.png'});}
console.log(JSON.stringify(errs));await b.close()})();
