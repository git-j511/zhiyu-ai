'use strict';

// Make the files visible to both editors and the isolated interpreter.
const practiceLink='#bank/t='+encodeURIComponent('编程实操');
const practicalLessons=()=>bankList.filter(l=>l.problems[0].practical);
function practiceProgress(){
  const lessons=practicalLessons(),n=lessons.filter(l=>testPassed(l,1)).length;
  return `<div class="practice-progress">${icon('pencil',18)}<b>编程实操</b><span>自带示例文件，支持在线判题</span><strong>已通过 ${n} / ${lessons.length}</strong></div>`;
}
const practicalRepeat=new Set(['filter','sum','top','groups','rank','frame','export','features','folds']);
function practicalRetest(id){
  if(id==='features'||id==='folds'){
    return {'passengers.csv':`cabin,sex,age,alive
3,F,30,1
1,M,35,0
3,M,20,0
2,M,45,1
1,F,27,0
3,F,9,0
3,M,10,1
2,F,12,1
3,F,11,0
1,F,31,0
2,M,25,1
1,M,3,0
`};
  }
  // 12 distinct channel counts exercise the 10-row cutoff without ties.
  const channels=['摄影','旅行','自然','运动','音乐','游戏','园艺','手工','历史','美食','动画','教育'];
  const rows=['频道,点赞'];
  for(let i=0;i<12;i++){
    for(let j=i;j<12;j++){
      const likes=rows.length===1?50000:(rows.length*13219)%100003;
      rows.push(channels[j]+','+likes);
    }
  }
  return {'videos.csv':rows.join('\n')+'\n'};
}

function practicalPayload(p,judge){
  const {id,files}=p.practical;
  return {id,judge,files:Object.fromEntries(files.map(name=>[name,practicalFiles[name]]))};
}

function practicalSamples(p){
  const {files,rule}=p.practical;
  return `<section class="practice-files" aria-label="本题示例文件">
    <div class="practice-heading"><strong>示例文件</strong><span>${icon('check',15)}运行时自动载入</span></div>
    ${files.map(name=>{
      const json=name.endsWith('.json'),rows=practicalFiles[name].trim().split('\n');
      return `<div class="practice-file">
        <span class="practice-ext">${json?'JSON':'CSV'}</span>
        <div><b>${esc(name)}</b><small>${json?'实验参数':(rows.length-1)+' 行 · '+rows[0].split(',').length+' 列'}</small></div>
        <button type="button" data-sample-preview="${name}" aria-label="预览 ${name}">预览</button>
        <button type="button" data-sample-save="${name}" aria-label="下载 ${name}">下载</button>
      </div>`;
    }).join('')}
    <div class="practice-rule"><strong>判题要求</strong><p>${esc(rule)}</p></div>
  </section>`;
}
function practicalDownload(name,text){
  const a=document.createElement('a');
  a.download=name;
  const url=URL.createObjectURL(new Blob([text],{type:name.endsWith('.csv')?'text/csv;charset=utf-8':'application/json'}));
  a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
}
function practicalPreview(name){
  const dialog=document.createElement('dialog');
  dialog.className='practice-preview';
  dialog.setAttribute('aria-label','预览 '+name);
  const content=practicalFiles[name];
  // These curated numeric and categorical fields have no escaped delimiters.
  const rows=content.trim().split('\n').map(line=>line.split(','));
  dialog.innerHTML=`<header><strong>${esc(name)}</strong><button type="button" data-sample-save="${name}">下载文件</button>
    <button type="button" class="icon-button" aria-label="关闭预览">${icon('close',20)}</button></header>
    <div tabindex="0">${name.endsWith('.json')?`<pre>${esc(content)}</pre>`:`<table>
      <thead><tr><th>#</th>${rows[0].map(x=>'<th>'+esc(x)+'</th>').join('')}</tr></thead>
      <tbody>${rows.slice(1).map((row,i)=>`<tr><th>${i+1}</th>${row.map(x=>'<td>'+esc(x)+'</td>').join('')}</tr>`).join('')}</tbody>
    </table>`}</div>`;
  $('.icon-button',dialog).onclick=()=>dialog.close();
  dialog.onclose=()=>dialog.remove();
  dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
  document.body.append(dialog);dialog.showModal();
}
document.addEventListener('click',e=>{
  const button=e.target.closest('[data-sample-preview],[data-sample-save],[data-use-answer]');
  if(!button)return;
  const {samplePreview,sampleSave,useAnswer}=button.dataset;
  if(samplePreview && Object.hasOwn(practicalFiles,samplePreview))practicalPreview(samplePreview);
  if(sampleSave && Object.hasOwn(practicalFiles,sampleSave))practicalDownload(sampleSave,practicalFiles[sampleSave]);
  if(useAnswer){
    const box=$('.lab',button.closest('.bank-detail'));
    if(!box||box.dataset.busy==='true')return;
    const area=$('.py-code',box);
    box._undo=area.value;
    area.value=bankLessons.get(useAnswer).problems[0].answer;
    area.rows=Math.min(18,area.value.split('\n').length+1);
    area.setSelectionRange(0,0);area.scrollTop=area.scrollLeft=0;cachePy(area);
    const undo=$('[data-py="undo"]',box);undo.hidden=false;
    const out=$('.py-output',box);
    out.className='py-output';out.textContent='已载入参考解法，可以运行查看结果，或撤销替换。';
    area.focus({preventScroll:true});box.scrollIntoView({block:'center'});
  }
});

function practicalResult(host,lesson,result,judge){
  if(typeof result.artifact==='string'){
    const btn=document.createElement('button');
    btn.className='practice-save';btn.textContent='下载生成的 counts.csv';
    btn.onclick=()=>practicalDownload('counts.csv',result.artifact);
    host.prepend(btn);
  }
  if(!judge)return;
  const checks=result.checks||[];
  const total=checks.length,passed=checks.filter(c=>c.ok).length;
  const ok=!result.error && total>0 && passed===total;
  if(ok&&!testPassed(lesson,1)){
    pyState.passed.push(taskKey(lesson,1));savePython();
  }
  recordBankResult(lesson,ok);
  if(!result.error){
    const title=total?(ok?'全部通过':'再试一次')+' · '+passed+' / '+total:'没有可判定的结果，请检查程序是否提前退出。';
    host.insertAdjacentHTML('afterbegin',`<section class="practice-grade ${ok?'passed':'failed'}">
      <strong>${title}</strong>
      ${checks.map(c=>`<div class="${c.ok?'pass':'miss'}"><b>${c.ok?'✓':'×'}</b><span>${esc(c.title)}
      ${c.ok?'':'<small>'+esc(c.tip)+'</small>'}</span></div>`).join('')}
    </section>`);
  }
  return ok;
}

async function runPractical(box,lesson,code,judge){
  const out=$('.py-output',box),task=lesson.problems[0];
  stopPython();out.textContent='正在启动 Python…';
  const r=await executePython(code,'','practice.py',false,msg=>{
    out.textContent=msg||(judge?'正在运行并检查结果…':'正在运行…');
  },null,practicalPayload(task,judge));
  if(!box.isConnected)return;
  out.classList.add('practice-output');
  out.replaceChildren();
  const host=document.createElement('div');
  host.className='data-results';out.append(host);
  showVisuals(host,r.items);
  const ok=practicalResult(host,lesson,r,judge);
  if(judge)out.classList.add(ok?'success':'failed');
  if(r.out||r.error||(!judge&&!r.items?.length&&!r.artifact)){
    const pre=document.createElement('pre');
    pre.textContent=[r.out?.trimEnd(),r.error].filter(Boolean).join('\n')||'已载入示例文件。用 print()、display() 或 plt.show() 展示结果。';
    if(r.error)pre.className='practice-error';
    out.append(pre);
  }
  out.scrollTop=0;
}

