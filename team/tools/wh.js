const { chromium } = require('playwright');const fs=require('fs'),path=require('path');const ROOT=process.argv[2],OUT=process.argv[3];
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});const p=await (await b.newContext({viewport:{width:390,height:844}})).newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('**/*',r=>{const u=r.request().url();if(u.includes('mapbox-gl.js'))return r.fulfill({body:fs.readFileSync(__dirname+'/mapmock.js'),contentType:'text/javascript'});if(u.includes('mapbox-gl.css'))return r.fulfill({body:''});if(u.startsWith('http://x/')){const f=path.join(ROOT,new URL(u).pathname);if(fs.existsSync(f))return r.fulfill({body:fs.readFileSync(f),contentType:f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':f.endsWith('.webp')?'image/webp':'text/html'})}return r.continue()});
await p.goto('http://x/index.html');await p.waitForTimeout(1500);
await p.evaluate(()=>{__T.S.onboarded=true;__T.S.status='テスト';__T.S.statusAt=Date.now();document.querySelector('#onb').classList.remove('on');__T.enterHome()});await p.waitForTimeout(2000);
await p.evaluate(()=>{__T.enterWorld();});await p.waitForTimeout(5000);await p.evaluate(()=>World.setTheme('day'));
for(let i=0;i<3;i++){await p.waitForTimeout(5000);await p.screenshot({path:OUT+'/wh'+i+'.png'})}
console.log(JSON.stringify(errs));await b.close()})();
