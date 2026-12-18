'use strict';
// Generate the local training set. Only course material is read here.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const evaluator=require('../dist/answer-evaluator.js');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const sandbox={bankItems:[]};
for(const file of ['basics','webdb','advanced','extra'])vm.runInNewContext(read('dist/bank-'+file+'.js'),sandbox);
const items=sandbox.bankItems.filter(t=>t.lang==='text');
const lines=read('scripts/answer-concepts.txt').trim().split(/\r?\n/);
assert.equal(items.length,269);assert.equal(lines.length,items.length);
const rubrics={},freq=new Map();
for(const [i,q] of items.entries()){
  const [idx,...fields]=lines[i].split(' ');
  assert.equal(+idx,i);assert(!rubrics[q.title],q.title);
  const rows=fields.join(' ').split('|');
  assert.equal(rows.length,q.checks.length,q.title);
  rubrics[q.title]={i,rows};
  for(const term of evaluator.terms([q.text,q.answer,...q.checks].join('\n')))freq.set(term,(freq.get(term)||0)+1);
}
// Terms occurring in only one task use the default weight of 1.
const idf=Object.fromEntries([...freq].filter(([,n])=>n>1).map(([w,n])=>[w,+((1+Math.log(270/(1+n)))/(1+Math.log(135))).toFixed(4)]));
let seed=9133;
function random(){seed=Math.imul(seed,1664525)+1013904223>>>0;return seed/4294967296}
const pick=arr=>arr[Math.floor(random()*arr.length)];
function dataset(){
  const data=[];
  for(const [i,q] of items.entries()){
    const ctx=evaluator.context(q,rubrics[q.title],idf);
    function sample(text,score){
      const ev=evaluator.encode(ctx,text);
      for(const [row,e] of ev.entries()){
        const label=typeof score==='number'?score:score(e,row);
        data.push([i,...e.features.map(f=>+f.toFixed(5)),+label.toFixed(4)]);
      }
    }
    sample(q.answer,1);
    sample('我的做法是，'+q.answer+'。完成后检查结果。',1);
    sample(q.checks.join('。'),0);sample(q.text,0);sample(q.hint,.08);
    sample('我觉得是这样的，我已经做完了。',0);
    for(const n of [1,2,11,31])sample(items[(i+n)%items.length].answer,0);
    const sentences=q.answer.split(/[。；\n]/).filter(Boolean);
    const partial=e=>Math.min(.98,e.covered*.86+Math.min(.13,e.features[7]*.18));
    for(const s of sentences.slice(0,5))if(s!==q.answer)sample(s,partial);
    for(let j=0;j<5;j++){
      // Construct variants by replacing a term with an equivalent expression.
      let variant=q.answer;
      for(const c of ctx.criteria)for(const group of c.groups){
        const found=group.find(([s])=>s.length>=2&&variant.includes(s));
        if(found&&random()<.65)variant=variant.replace(found[0],()=>pick(group)[0]);
      }
      sample(variant,.99);
    }
    for(let j=0;j<26;j++){
      const clauses=[];
      const keep=[1,1,.9,.8,.5,.25,0][j%7];
      const marks=ctx.criteria.map(({groups},k)=>{
        const chance=j%7===6?Number(k===j%ctx.criteria.length):keep;
        const retained=groups.filter(()=>random()<chance).map(g=>pick(g)[0]);
        if(retained.length)clauses.push(retained.join(pick(['，','，然后','，再检查','、',' '])));
        return retained.length/groups.length;
      });
      const body=(j%3===1?'我会先确认':'')+clauses.join('。接下来，');
      sample(body,(e,n)=>Math.min(1,marks[n]*.78+e.covered*.2));
    }
  }
  return data;
}
if(require.main===module)process.stdout.write(JSON.stringify({rubrics,idf,examples:dataset()}));
module.exports={items,rubrics,idf,evaluator};

