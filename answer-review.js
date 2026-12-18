'use strict';

const writtenLink='#bank/t='+encodeURIComponent('问答与项目');
const writtenLessons=()=>bankList.filter(l=>l.lang==='text');
const writtenLimit=15000;
function writtenSummary(){
  const tasks=writtenLessons(),reviewed=tasks.filter(l=>projectFor(l)?bankState.projects[l.id]:bankState.grades[l.id]||bankState.interviews[l.id]);
  const passed=reviewed.filter(bankDone).length;
  return `<div class="written-progress">${icon('spark',19)}<b>AI 批改</b><a href="#interviews">模拟面试 ›</a><a href="#projects">项目实战 ›</a><span>已批改 ${reviewed.length} 题</span><strong>已通过 ${passed} / ${tasks.length}</strong></div>`;
}
function writtenBadge(l){
  const grade=bankState.grades[l.id];
  if(!grade)return '';
  return grade.passed?`<span class="done" title="已通过 · 最高分">${icon('check',15)}${grade.best} 分</span>`:
    `<span class="review" title="最近一次批改">${grade.last} 分</span>`;
}
function writtenCriteria(l){
  const q=l.problems[0],n=l.checks.length;
  const code=answerModel.rubrics[l.title]?.i;
  const lines=q.checks.map((c,i)=>{
    const pts=Math.round((i+1)*100/n)-Math.round(i*100/n);
    return `<li><span>${esc(c)}</span><small>${pts} 分</small></li>`;
  }).join('');
  const brief=code===3?'每个场景单独一行，用“否则”连接另一种结果。':code===239?'每行写一个平台及相应的数据类型。':
    code>=40&&code<=63?'可以直接粘贴命令。仅分析文字，不会执行命令。':'这里可提交文字说明和复盘。'+(projectFor(l)?'请在项目工作台运行测试，全部通过后计入进度。':'文字批改不会执行命令或访问外部文件。');
  return `<section class="written-criteria"><h2>评分要点 <small>满分 100 分</small></h2>
    <ul>${lines}</ul>
    <p>${projectFor(l)?'这里单独评估你的书面说明。项目成绩以工作台的运行测试和 AI 批改为准。':'总分达到 80 分且每项至少得一半分数即可通过。'}</p>
    </section><p class="written-brief">${brief}</p>`;
}
// No submitted content is sent to a server. Keep a compact summary, then
// reproduce detailed feedback only for the exact submitted draft on reload.
function writtenDigest(text){
  return bankKey(text)+'-'+text.length+'-'+bankKey(text.split('').reverse().join(''));
}
function writtenEditor(l,draft){
  const g=bankState.grades[l.id];
  const current=g&&g.hash===writtenDigest(draft);
  const result=current?answerEvaluator.grade(l.problems[0],draft,answerModel):null;
  return `<div class="written-editor" data-written="${l.id}">
    <div class="written-field">
      <textarea class="bank-notes" data-bank-note="${l.id}" maxlength="${writtenLimit}" aria-label="我的作答" rows="9" spellcheck="false" placeholder="写下思路、步骤或代码，再补充结果和验证方法。请勿填写密码、密钥或真实个人信息。">${esc(draft)}</textarea>
      <div class="written-tools">
        <button type="button" data-writing="import" title="读取本地 UTF-8 文本或代码">${icon('book',16)}导入文本</button>
        <input type="file" hidden accept=".txt,.md,.py,.sql,.js,.ts,.sh,.html,.css,.vue,.json,.csv,.ini" aria-label="选择文本文件">
        <button type="button" data-writing="undo" hidden>撤销导入</button>
        <small data-writing-count>${draft.length.toLocaleString('zh-CN')} / 15,000</small>
      </div>
    </div>
    ${localReview.panel()}
    <div class="written-submit">
      <button type="button" class="btn primary" data-writing="submit" title="Ctrl + Enter 提交批改">${icon('spark',18)}<span>${g?'重新批改':'提交 AI 批改'}</span></button>
      <span data-writing-save>${draft?'已保存至此浏览器':'草稿自动保存在本机'}</span>
    </div>
    <p class="written-error" role="alert" hidden></p>
    <div class="written-results" aria-live="polite" tabindex="-1">${result?writtenReport(l,result,g):writtenHistory(g)}</div>
    <details class="written-about"><summary>本机 AI 如何评分</summary><p>快速评分按本题概念、参考思路、参数和边界条件核对作答。启用千问后，评分要点占 75%，模型评阅占 25%。长答案会节选交给千问，原有要点仍按全文核对。结果只用于学习，可能误读替代解法或否定句。答案只在本浏览器处理，可对照参考思路复核。</p></details>
  </div>`;
}
function writtenHistory(g){
  return g?`<p class="written-history">草稿已修改，提交后更新反馈。上次 ${g.last} 分 · 最高 ${g.best} 分</p>`:'';
}
function writtenReport(l,base,g){
  const review=reviewModel.restore(g.review),r=reviewModel.combine(base,review);
  const diff=g.last-g.previous;
  const delta=g.previous==null?'首次批改':!diff?'与上次相同':(diff>0?'比上次提高 ':'比上次降低 ')+Math.abs(diff)+' 分';
  const next=r.rows.map((row,k)=>({...row,k})).sort((a,b)=>a.score/a.points-b.score/b.points)[0];
  const label=r.passed?'已通过':r.score>=80?'还有要点未达标':'建议修改后重试';
  const tips=r.invalid?'请用自己的话说明做法和依据。'+l.problems[0].hint:
    r.passed?'再核对「'+l.checks[next.k]+'」。可以结合本题提示复查。'+l.problems[0].hint:
    '先改进「'+l.checks[next.k]+'」。'+l.problems[0].hint;
  return `<section class="written-report ${r.passed?'pass':''}">
    <div class="written-head">
      <div class="written-points"><b>${r.score}</b><span> / 100</span></div>
      <div><h3>AI 评分 · ${label}</h3><small>${delta} · 最高 ${g.best} 分</small></div>
    </div>
    ${base.correction&&review?.source==='qwen'?'<p class="lr-correction"><b>优先核对</b> '+esc(base.correction)+'</p>':''}
    ${localReview.report(review,base.score)}
    <div class="written-breakdown">${r.rows.map((row,k)=>{
      const good=row.score>=row.points*.8;
      return `<div class="written-row ${good?'met':'needs'}">
        <h4><span>${esc(l.checks[k])}</span><b>${row.score} / ${row.points}</b></h4>
        ${row.evidence?`<blockquote>${esc(row.evidence)}</blockquote>`:''}
        ${row.tip&&!(row.tip===base.correction&&review?.source==='qwen')?`<p>${esc(row.tip)}</p>`:''}
      </div>`;
    }).join('')}</div>
    <div class="written-tip"><strong>${r.passed?'继续提升':'改进建议'}</strong><p>${esc(tips)}</p></div>
    <div class="written-actions"><button type="button" data-writing="revise">继续修改</button>
      <button type="button" data-writing="compare">对照参考思路</button></div>
  </section>`;
}

function writingError(root,message=''){
  const msg=$('.written-error',root);
  msg.textContent=message;msg.hidden=!message;
}
function writingChanged(area,saved){
  const root=area.closest('.written-editor');
  if(!root)return;
  if(root._grading)localReview.cancel();
  const g=bankState.grades[root.dataset.written];
  writingError(root);
  $('[data-writing-count]',root).textContent=area.value.length.toLocaleString('zh-CN')+' / 15,000';
  $('[data-writing-save]',root).textContent=saved?'草稿已保存至本机':'仅在当前页面有效';
  const report=$('.written-results',root);
  if(g&&g.hash===writtenDigest(area.value)){
    report.innerHTML=writtenReport(bankLessons.get(root.dataset.written),answerEvaluator.grade(
      bankLessons.get(root.dataset.written).problems[0],area.value,answerModel),g);
  }else if($('.written-report',report))report.innerHTML=writtenHistory(g);
}
async function submitWriting(root){
  const l=bankLessons.get(root.dataset.written),area=$('.bank-notes',root),answer=area.value;
  if(!answer.trim()){writingError(root,'请先写下你的作答。');area.focus();return}
  if(root._grading||localReview.busy())return;
  writingError(root);
  const buttons=$$('[data-writing="submit"],[data-writing="import"],[data-writing="undo"]',root);
  root._grading=true;
  buttons.forEach(b=>b.disabled=true);
  try{
    const base=answerEvaluator.grade(l.problems[0],answer,answerModel);
    const review=await localReview.evaluate(root,reviewModel.written(l,answer,base));
    if(!root.isConnected||area.value!==answer)return;
    if(!review){writingError(root,'本次批改已取消，草稿已保留。');return}
    const r=reviewModel.combine(base,review);
    const last=bankState.grades[l.id],hash=writtenDigest(answer);
    const g=bankState.grades[l.id]={
      hash,last:r.score,previous:last?.hash===hash?last.previous:last?.last,review,
      best:Math.max(last?.best||0,r.score),passed:r.passed||!!last?.passed
    };
    pyState.drafts[taskKey(l,1)]=answer;
    $('[data-writing-save]',root).textContent=savePython()?'草稿已保存至本机':'仅在当前页面有效';
    if(projectFor(l))bankSave();else recordBankResult(l,r.passed||!!bankState.interviews[l.id]?.passed);
    const report=$('.written-results',root);
    report.innerHTML=writtenReport(l,base,g);
    $('[data-writing="submit"] span',root).textContent='重新批改';
    report.focus({preventScroll:true});
    report.scrollIntoView({block:'nearest'});
  }catch(err){writingError(root,'批改未完成。'+err.message)}
  finally{root._grading=false;buttons.forEach(b=>b.disabled=false)}
}
document.addEventListener('keydown',e=>{
  if(e.isComposing||e.key!=='Enter'||!(e.metaKey||e.ctrlKey))return;
  const root=e.target.closest('.written-editor');
  if(root&&e.target.matches('textarea')){e.preventDefault();submitWriting(root)}
});
document.addEventListener('click',e=>{
  const btn=e.target.closest('[data-writing]');
  if(!btn)return;
  const root=btn.closest('.written-editor'),area=$('.bank-notes',root);
  switch(btn.dataset.writing){
    case 'submit':submitWriting(root);break;
    case 'revise':area.focus();area.scrollIntoView({block:'center'});break;
    case 'compare':{
      const answer=$('.lab-hints details:last-child',root.closest('.bank-detail'));
      answer.open=true;$('summary',answer).focus();answer.scrollIntoView({block:'center'});break;
    }
    case 'import':$('input[type=file]',root).click();break;
    case 'undo':
      area.value=root._previous??'';delete root._previous;btn.hidden=true;
      area.dispatchEvent(new Event('input',{bubbles:true}));area.focus();break;
  }
});
document.addEventListener('change',async e=>{
  const input=e.target;
  if(!input.matches('.written-editor input[type=file]'))return;
  const file=input.files[0],root=input.closest('.written-editor');
  input.value='';
  if(!file)return;
  try{
    if(file.size>writtenLimit*4)throw Error('文件过大，请截取 15,000 字以内的相关片段。');
    const value=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    if(value.length>writtenLimit)throw Error('文本超过 15,000 字，请只保留相关片段。');
    if(!value.trim()||value.includes('\x00'))throw Error('请选择有内容的文本文件。');
    if(!root.isConnected)return;
    const area=$('.bank-notes',root);
    root._previous=area.value;area.value=value;
    $('[data-writing="undo"]',root).hidden=false;
    area.dispatchEvent(new Event('input',{bubbles:true}));area.focus();
  }catch(error){writingError(root,error instanceof TypeError?'请导入 UTF-8 编码的文本或源代码文件。':error.message)}
});

