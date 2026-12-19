'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const dist = path.join(__dirname, '..', 'dist');
const touch = process.argv.includes('--touch');
const url = pathToFileURL(path.join(dist, 'index.html')).href+'#games';
const routes=['RRR','RUURR','RRDUUU','DDLLLLUU','LLUURRRRDDDD','RUULRDDLDDRRRRUURUU'];
const monsters=['0110','1001','10011','01010','01101','10110'];
const pixels=[...fs.readFileSync(path.join(dist,'kids-pixel.js'),'utf8').matchAll(/picture:\s*\[([\s\S]*?)\]/g)].map(m=>[...m[1].matchAll(/'([^']+)'/g)].map(e=>e[1]).join(''));
assert.equal(pixels.length,6);

const ids=['route','monster','pixel','memory'];
async function test() {
 const browser=await chromium.launch(process.platform==='win32'?{channel:'msedge'}:{});
 try{
 const p=await browser.newPage({viewport:touch?{width:375,height:790}:{width:1280,height:840},hasTouch:touch,isMobile:touch,reducedMotion:'reduce'});
 const errors=[];
 p.on('pageerror',err=>errors.push(String(err)));
 const press=async s=>{const b=typeof s==='string'?p.locator(s).first():s;if(touch)await b.tap();else await b.click()};
 const see=(s,t=8000)=>p.locator(s).first().waitFor({timeout:t});
 const progress=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('zhiyu.island.v1')));
 const won=async()=>{await see('.kg-reward[open]',15000)};
 async function play(id,i){
    if(id==='route'){
      for(const dir of routes[i])await press(`[data-kr-dir="${dir}"]`);
      await press('.kr-run');
    }
    if(id==='monster'){
      for(const house of monsters[i]){
        await see('.km-board[data-ready=yes]');
        await press('[data-house="'+house+'"]');
      }
    }
    if(id==='pixel'){
      const entries=[...pixels[i]].map((c,j)=>[c.toUpperCase(),j]).filter(([c,j])=>c!==pixels[i][j]);
      assert.equal(await p.locator('.kp-hole').count(),entries.length);
      let color='';
      for(const [c,n] of entries){
        if(color!==c){await press('[data-kp-color="'+c+'"]');color=c}
        await press('[data-kp-index="'+n+'"]');
      }
    }
    if(id==='memory'){
      await press('.kf-look');
      const labels=await p.locator('.kf-card').evaluateAll(bs=>bs.map(b=>b.getAttribute('aria-label').split('，')[1].replace('的影子','')));
      const names=[...new Set(labels)];
      assert.equal(names.length,[2,3,6,3,4,6][i]);
      const ns=names.map(name=>labels.flatMap((v,k)=>v===name?[k]:[]));
      await press('.kf-look');
      if(i===0){
        await press('[data-index="'+ns[0][0]+'"]');await press('[data-index="'+ns[1][0]+'"]');
        await see('.kf-try');await p.waitForFunction(()=>!document.querySelector('.kf-try'));
        assert.equal(await p.locator('.kf-match').count(),0);
      }
      for(const pair of ns)for(const n of pair)await press('[data-index="'+n+'"]');
      assert.equal(await p.locator('.kf-match').count(),labels.length);
    }
    await won();
 }

   await p.goto(url);
   await see('.kg-hall');
   assert.equal(await p.locator('.kg-choice').count(),24);
   await press('.kg-hall .kg-route .kg-list-link');
   await see('.kr-run');
   await press('[data-kg=sound]');assert.equal((await progress()).sound,false);
   await press('[data-kg=tip]');await see('.kg-hint[open]');await press('.kg-hint .kg-blue');
   await press('[data-kg=levels]');await see('.kg-chooser[open]');
   assert.equal(await p.locator('.kg-chooser .kg-choice').count(),6);
   await press('.kg-chooser .kg-x');
   let count=0;
   for(const id of ids){
     if(id!=='route')await press('.kg-hall .kg-'+id+' .kg-list-link');
     for(let i=0;i<(6);i++){
       const h=`#games/${id}/${i+1}`;
       await see(`.kg-room[data-game="${id}"][data-level="${i+1}"] .kg-stage > *`);
       assert.ok(p.url().endsWith(h),'Wrong route '+p.url());
       await play(id,i);
       let result=await progress();
       assert.ok(result.stars.includes(h));assert.equal(result.stars.length,++count);
       assert.equal(result.sound,false);
       console.log('WIN',h,result.stars.length,(await p.locator('.kg-reward h2').innerText()));
       if(i===0&&id==='route'){
         await press('[data-kg=again]');await play(id,i);
         assert.equal((await progress()).stars.length,count);
         await press('.kg-x');await press('[data-kg=reward]');await won();
       }
       if(i===5){
         assert.match(await p.locator('.kg-reward h2').innerText(),/勋章/);
       }
       await press('.kg-reward .kg-blue');
       if(i===5)await see('.kg-hall');
     }
   }
   await p.reload({waitUntil:'domcontentloaded',timeout:60000});await see('.kg-hall',18000);
   assert.equal(await p.locator('.kg-won').count(),count);
   await press('.kg-loot');assert.equal(await p.locator('.kg-book .kg-emblem:not(.kg-locked)').count(),4);
   await press('.kg-book .kg-x');
   await press('[data-kg=random]');await see('.kg-room');
   assert.equal((await progress()).stars.length,count);

   assert.deepEqual(errors,[]);
   console.log('All 24 levels and four badges passed.');
 }finally{
   await browser.close();
 }
}
test().catch(error=>{console.error(error);process.exitCode=1});
