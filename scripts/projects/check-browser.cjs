'use strict';
// Requires Playwright and Edge. No requests to the deployed website are made.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true});
  try{
    const page=await browser.newPage({offline:true});
    const errors=[];
    page.on('pageerror',err=>errors.push(String(err)));
    await page.goto(pathToFileURL(path.resolve(__dirname,'../../dist/index.html')).href+'#projects');
    const result=await page.evaluate(async()=>{
      const lessons=projectLessons(),seen=new Set(),issues=[];
      let web=0,tests=0;
      for(const l of lessons){
        const s=projectFor(l);
        if(seen.has(s.i)||!s.files[s.target]||s.solution===s.files[s.target]||!s.tests.length||!s.files['sample.json']||!bankLink(l).startsWith('#project/'))issues.push('Wrong project '+l.title);
        seen.add(s.i);tests+=s.tests.length;
        for(const reference of [true,false]){
          const files=reference?{...s.files,[s.target]:s.solution}:s.files;
          let r={out:'',error:'',checks:s.tests.map(t=>({ok:reference,actual:JSON.stringify(t[2])}))};
          if(s.kind==='web'){
            if(reference)web++;
            const root=document.createElement('div');document.body.append(root);
            r=await runProjectWeb(s,files,true,root,new AbortController().signal);
            root.remove();
            if(r.error||r.checks.every(x=>x.ok)!==reference)issues.push([s.i,reference,r.error,r.checks]);
          }
          // For Python the companion test_projects.py runs the real jobs in isolated processes.
          // Here we independently check how the evidence and scores map to bank state.
          const grade=projectReport(l,s,r,files,'');
          if(!Number.isFinite(grade.score)||grade.passed!==reference||!bankDone(l)||reference!==(grade.score>=80))issues.push([s.i,grade.score]);
        }
      }
      if(seen.size!==Object.keys(projectCatalog).length)issues.push('Unlinked project');
      return {web,tests,n:seen.size,issues};
    });
    console.log(JSON.stringify(result));
    assert.deepEqual(errors,[]);
    assert.deepEqual(result.issues,[]);
    assert.equal(result.n,140);assert.equal(result.tests,340);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

