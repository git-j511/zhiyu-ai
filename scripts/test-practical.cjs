'use strict';
// Run locally with Node, Playwright and Edge (or set BROWSER_CHANNEL=chrome).
// Uses the file:// build, including its embedded CPython and scientific wheels.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const dist=path.resolve(__dirname,'../dist');
const read=file=>fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n');
async function test(){
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true});
  try{
    const page=await browser.newPage();
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='log') console.log(m.text())});
    await page.goto(pathToFileURL(path.join(dist,'index.html')).href+'#bank');
    const data=await page.evaluate(()=>({
      files:practicalFiles,program:practicalProgram,
      ids:practicalLessons().map(l=>l.problems[0].practical.id),
      used:practicalLessons().flatMap(l=>l.problems[0].practical.files)
    }));
    assert.equal(data.ids.length,30);
    assert.equal(new Set(data.ids).size,30);
    assert.deepEqual(new Set(data.used),new Set(Object.keys(data.files)));
    for(const [name,body] of Object.entries(data.files)){
      assert.equal(body,read(path.join(dist,'samples',name)),name);
    }
    assert.equal(data.program,read(path.join(__dirname,'grade-practical.py')),'Rebuild with node scripts/bundle-practical.cjs');
    const result=await page.evaluate(async()=>{
      const failures=[];
      let passed=0,rejected=0,retested=0,charts=0;
      const changes={
        branch:['x < -1','x <= -1'],timing:['number=runs','number=runs//2'],
        fib:['sum(calls)','calls[-1]'],cache:['range(rounds)','range(1)'],
        box:['showmeans=True','showmeans=False'],sales:['.sum()','.mean()'],
        shares:['%.1f','%.0f'],waves:['np.cos','np.sin'],insets:['#13745f','#ac4b20'],
        fruit:['shadow=True','shadow=False'],bubble:['orders * 32','orders ** 2'],
        week:['24 - sleep','25 - sleep'],radar:['set_ylim(0, 100)','set_ylim(0, 90)'],
        pairs:['rows[:, i]','rows[:, j]'],regression:['[:3]','[:2]'],
        network:['score(valid):','0.42:'],cabin:['df.age < 18','df.age <= 9'],
        folds:['hits / len(rows)','0'],learning:['error(train[:n], valid)','0'],
        features:['hits / len(valid)','0'],filter:['> 50000','>= 50000'],
        sum:['df.loc[df["点赞"] > 50000, "点赞"].sum()','197000'],
        top:['.head(10)','.head(20)'],groups:['.size()','["点赞"].sum()'],
        rank:['.head(10)','.head(12)'],pie:['autopct="%.1f%%"','autopct=None'],
        frame:['name="数量"','name="合计"'],export:['index=False','index=True'],
        rose:['direction(-1)','direction(1)'],helix:['np.sin(t), t','np.sin(t), 2*t']
      };
      for(const lesson of practicalLessons()){
        const task=lesson.problems[0],id=task.practical.id;
        for(const file of task.practical.files)if(!task.initial.includes(file))failures.push([id,'missing starter file',file]);
        try{
          const run=source=>executePython(source,'','practice.py',false,()=>{},null,practicalPayload(task,true));
          const good=await run(task.answer);
          if(good.error||!good.checks?.length||!good.checks.every(c=>c.ok))failures.push([id,good.error?.slice(-200),good.checks?.filter(c=>!c.ok)]);
          else passed++;
          if(good.items?.some(x=>x.type==='chart'))charts++;
          if(good.checks?.some(c=>c.ok&&c.title.includes('复测')))retested++;
          if(id==='export'&&!good.artifact?.includes('科技,3'))failures.push([id,'missing artifact']);
          const wrong=task.answer.replace(...changes[id]);
          if(wrong===task.answer)throw Error('No change for negative test');
          const bad=await run(wrong);
          if(bad.error||!bad.checks?.some(c=>!c.ok&&c.tip))failures.push([id,'wrong solution',bad.error?.slice(-200)]);
          else rejected++;
          console.log(id,passed,rejected,failures.length);
        }catch(e){failures.push([id,e.message])}
      }
      return {passed,rejected,retested,charts,failures};
    });
    console.log(JSON.stringify(result));
    assert.deepEqual(errors,[]);
    assert.deepEqual(result,{passed:30,rejected:30,retested:9,charts:16,failures:[]});
  }finally{await browser.close()}
}
test().catch(err=>{console.error(err);process.exitCode=1});

