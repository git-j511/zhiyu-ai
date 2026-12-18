'use strict';

// Each source entry ties an independent exercise to a fixed chapter location.
// Stable keys keep saved work attached to the same task when lists are sorted.
const bankItems=[],bankLessons=new Map(),bankList=[];
const bankRevision='44b2575bf42a02d0a38d9dada3f60335c95c5ec2';
const bankTracks=[
  ['基础语法与对象',1,20],['文件与自动化',21,30],['进阶与系统',31,35],
  ['数据库与 SQL',36,45],['Django 与 Web',46,60],['网络数据处理',61,65],
  ['数据分析与可视化',66,80],['机器学习',81,90],['项目与面试',91,100],['公开课与番外篇',0,0]
];
const bankStorage='zhiyu.bank.v1';
function bankRead(){
  let data;
  try{data=JSON.parse(localStorage.getItem(bankStorage))}catch{}
  return {saved:data?.saved||{},checks:data?.checks||{},grades:data?.grades||{},projects:data?.projects||{},interviews:data?.interviews||{},review:data?.review||{},last:data?.last||''};
}
let bankState=bankRead();
function bankSave(){
  try{localStorage.setItem(bankStorage,JSON.stringify(bankState))}
  catch{tell('请下载或复制重要代码。当前浏览器未能保存进度。')}
}
window.addEventListener('storage',e=>{
  if(e.key===bankStorage||e.key===null)bankState=bankRead();
});
const bankNormalize=t=>String(t).trim().toLowerCase().replace(/\s+/g,'');
const bankKey=text=>{
  let h=2166136261;
  for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619);
  return 'repo-'+(h>>>0).toString(36);
};
function prepareBank(){
  for(const item of bankItems){
    const {day,kind,title,text,tests,line}=item;
    const file=item.file||pythonWeek[day-1]?.refs[item.ref||0];
    const lang=item.lang||(tests?.length?'python':'text');
    const type=tests?.length?'自动判题':lang==='sql'?'SQL':lang==='python'?'编程实操':'问答与项目';
    const id=bankKey([file,line,title].join('#')),group=bankTracks.findIndex(([,a,b])=>day>=a&&day<=b);
    const p={...item,name:title,initial:item.initial||'',tests:tests?.map(t=>t.map(String))||[]};
    const lesson={id,day,file,line,kind,title,type,lang,group,problems:[p],checks:item.checks||[],bank:true,python:lang==='python',
      searchable:bankNormalize([title,text,kind,type,bankTracks[group][0],file.split('/').at(-1),day?'第'+day+'天':file.split('/')[0],'day'+day,...(p.practical?.files||[])].join(' '))};
    bankLessons.set(id,lesson);
    bankList.push(lesson);
  }
  bankList.sort((a,b)=>a.group-b.group||a.day-b.day||a.file.localeCompare(b.file,'zh')||a.line-b.line);
  bankList.forEach((l,i)=>l.no=i+1);
}
const bankTypes=['自动判题','编程实操','SQL','问答与项目'];
const bankDone=l=>projectFor(l)?!!bankState.projects[l.id]?.passed:testPassed(l,1)||!!bankState.grades[l.id]?.passed||!!bankState.interviews[l.id]?.passed||l.checks.length>0&&l.checks.every((_,i)=>bankState.checks[l.id]?.[i]);
const bankDay=l=>l.day?'第 '+l.day+' 天':l.file.startsWith('公开课')?'公开课':'番外篇';
const bankNumber=l=>String(l.no).padStart(3,'0');
const bankDayLink=day=>'#bank/d='+day;
let bankRoute='#bank';
const bankLink=l=>(projectFor(l)?'#project/':'#question/')+l.id;
function bankProgress(){
  return bankList.filter(bankDone).length;
}
function bankBanner(status=''){
  const n=bankProgress();
  const f=bankFilter();
  f.status=status;
  const count=filteredQuestions(f).length;
  return `<a class="daily-banner bank-banner" href="${bankUrl(f)}">
    <span class="art art-10" aria-hidden="true"></span>
    <div><h2>Python 百日题库</h2><p>${status?status+' · '+count+' 题':'来自 Python-100-Days 的练习与实战'}</p></div>
    <div class="daily-mini">已完成 ${n} / ${bankList.length} 题${progress(n,bankList.length)}</div>
    <span class="btn primary">${status==='待复习'?'查看复习题':'进入题库'}</span></a>`;
}
function dayBankEntry(day){
  const byDay=bankList.filter(l=>l.day===day);
  const sql=byDay.filter(l=>l.lang==='sql');
  const lab=sql.length?`<a class="day-more sql-daily" href="${bankDayLink(day)}&amp;t=SQL">${icon('database',18)}SQL 在线判题<span>${sql.filter(l=>testPassed(l,1)).length} / ${sql.length} 题</span></a>`:'';
  const practice=byDay.filter(l=>l.problems[0].practical);
  const exercises=practice.length?`<a class="day-more practice-daily" href="${bankDayLink(day)}&amp;t=编程实操">${icon('pencil',18)}编程实操判题<span>${practice.filter(l=>testPassed(l,1)).length} / ${practice.length} 题 ›</span></a>`:'';
  return byDay.length?`<a class="day-more" href="${bankDayLink(day)}">${icon('layers',18)}本课拓展练习<span>${byDay.filter(bankDone).length} / ${byDay.length} 题 ›</span></a>${lab}${exercises}`:'';
}
function bankVendorLink(l,label='原文'){
  const path=l.file.split('/').map(encodeURIComponent).join('/');
  const notebook=l.file.endsWith('.ipynb');
  const fragment=notebook?'':'?plain=1#L'+l.line;
  const suffix=notebook?'单元格 '+l.line:'第 '+l.line+' 行';
  return `<a class="origin" href="${pySource}/blob/${bankRevision}/${path}${fragment}" title="${esc(l.file)}" target="_blank" rel="noopener noreferrer">${label} · ${suffix} ↗</a>`;
}
function bankTag(l){
  if(projectFor(l))return '<span class="bank-tag pj-tag">项目实战</span>';
  return `<span class="bank-tag type-${bankTypes.indexOf(l.type)}">${l.type}</span>`;
}
function favoriteButton(l){
  const active=!!bankState.saved[l.id];
  return `<button class="bank-star" aria-label="${active?'取消收藏':'收藏'} ${esc(l.title)}" title="${active?'取消收藏':'收藏本题'}" aria-pressed="${active}" data-favorite="${l.id}">${icon('mark',19)}</button>`;
}
function bankStatus(l){
  if(projectFor(l))return projectBadge(l);
  if(bankState.interviews[l.id]&&(bankState.interviews[l.id].passed||!bankState.grades[l.id]))return interviewBadge(l);
  if(l.lang==='text'&&bankState.grades[l.id])return writtenBadge(l);
  if(bankDone(l))return `<span class="done">${icon('check',16)}${testPassed(l,1)?'已通过':'已自查'}</span>`;
  if(bankState.review[l.id])return '<span class="review">待复习</span>';
  const started=Object.hasOwn(pyState.drafts,taskKey(l,1))||bankState.checks[l.id]?.some(Boolean);
  return `<span>${started?'进行中':'未完成'}</span>`;
}
function bankFilter(raw){
  const params=new URLSearchParams(raw),get=k=>params.get(k)||'';
  const opts={q:get('q').slice(0,60),d:get('d'),group:get('g'),type:get('t'),status:get('s'),page:parseInt(get('p'),10)||1};
  if(!/^\d$/.test(opts.group)||!bankTracks[opts.group])opts.group='';
  if(opts.d!==''&&(!/^\d{1,3}$/.test(opts.d)||Number(opts.d)>100))opts.d='';
  if(opts.d!=='')opts.group=String(bankTracks.findIndex(([,a,b])=>Number(opts.d)>=a&&Number(opts.d)<=b));
  if(!bankTypes.includes(opts.type))opts.type='';
  if(!['未完成','已完成','已收藏','待复习'].includes(opts.status))opts.status='';
  return opts;
}
function bankUrl(f){
  const params=new URLSearchParams();
  for(const [name,val] of Object.entries({q:f.q,g:f.group,d:f.d,t:f.type,s:f.status,p:f.page>1?f.page:''})){
    if(val!=='')params.set(name,val);
  }
  return '#bank'+(params.size?'/'+params.toString():'');
}
function filteredQuestions(f){
  const q=bankNormalize(f.q);
  return bankList.filter(l=>
    (f.group===''||l.group===Number(f.group))&&(f.d===''||l.day===Number(f.d))
    &&(!f.type||l.type===f.type)&&(!q||l.searchable.includes(q)||bankNumber(l)===q)
    &&(!f.status||(f.status==='未完成'&&!bankDone(l))||(f.status==='已完成'&&bankDone(l))||
    (f.status==='已收藏'&&bankState.saved[l.id])||(f.status==='待复习'&&bankState.review[l.id])));
}
function bankOption(value,label,current){
  return `<option value="${esc(value)}" ${String(value)===current?'selected':''}>${esc(label)}</option>`;
}
function bankDayOptions(f){
  const days=Array.from(new Set(bankList.filter(l=>f.group===''||l.group===Number(f.group)).map(l=>l.day)));
  return bankOption('','全部天数',f.d)+days.map(n=>bankOption(n,n?'第 '+n+' 天':'公开课与番外篇',f.d)).join('');
}
function bankStart(f){
  const rows=filteredQuestions(f),last=bankLessons.get(bankState.last);
  const first=last&&rows.includes(last)&&!bankDone(last)?last:rows.find(l=>!bankDone(l))||rows[0];
  return first?`<a class="btn primary" href="${bankLink(first)}">${icon('play',15)}${first===last&&!bankDone(last)?'继续练习':'开始练习'}</a>`:'';
}
function bankView(raw){
  const f=bankFilter(raw),total=bankList.length,n=bankProgress();
  bankRoute=bankUrl(f);
  const tracks=bankTracks.map(([label,from,to],i)=>{
    const rows=bankList.filter(l=>l.group===i);
    return {label,period:from?`第 ${from}–${to} 天`:'补充练习',n:rows.length,done:rows.filter(bankDone).length,i};
  }).filter(t=>t.n);
  return `<div class="wrap subpage bank-page">
    <div class="page-head"><div><h1><span>Python</span> 百日题库${glint}</h1>
      <p>共 ${total} 题 · ${bankList.filter(l=>l.python).length} 道 Python 和 ${bankList.filter(l=>l.lang==='sql').length} 道 SQL 自动判题</p>
      <div class="bank-shortcuts"><a href="#interviews">${interviewVoice.symbol('mic',16)}${interviewLessons().length} 道 AI 语音面试</a><a href="#projects">${icon('play',16)}${projectLessons().length} 道项目实战</a><a href="${writtenLink}">${icon('spark',16)}${writtenLessons().length} 道问答与项目 · AI 批改</a><a href="${practiceLink}">${icon('pencil',16)}${practicalLessons().length} 道编程实操</a></div></div>
      <div class="studio-links"><a class="btn secondary sql-link" href="#sql">${icon('database',17)}SQL 编译器</a><a class="btn secondary" href="#pyweek">${icon('quiz',17)}100 天打卡</a><span data-bank-start>${bankStart(f)}</span></div>
    </div>
    <div class="bank-layout">
      <aside class="panel bank-side">
        <div class="bank-stat"><div>已完成 <b>${n}</b> / ${total} 题</div>${progress(n,total)}</div>
        <nav aria-label="按阶段选择题目">
          <button data-group="" aria-pressed="${f.group===''}">全部章节<span>${total}</span></button>
          ${tracks.map(t=>`<button data-group="${t.i}" aria-pressed="${f.group===String(t.i)}"><div><small>${t.period}</small>${t.label}</div><span>${t.done}/${t.n}</span></button>`).join('')}
        </nav>
      </aside>
      <div class="bank-main">
        <div class="bank-filters">
          <label>${icon('search',18)}<input data-filter="q" value="${esc(f.q)}" placeholder="搜索题目或知识点" type="search" maxlength="60" aria-label="搜索题库"></label>
          <select data-filter="group" aria-label="选择章节">${bankOption('','全部章节',f.group)}${tracks.map(t=>bankOption(t.i,t.label,f.group)).join('')}</select>
          <select data-filter="d" aria-label="选择学习天数">${bankDayOptions(f)}</select>
          <select data-filter="type" aria-label="题目类型">${bankOption('','全部题型',f.type)}${bankTypes.map(t=>bankOption(t,t==='自动判题'?'Python 输出题':t==='SQL'?'SQL 判题':t,f.type)).join('')}</select>
          <select data-filter="status" aria-label="练习状态">${bankOption('','全部状态',f.status)}${['未完成','已完成','已收藏','待复习'].map(t=>bankOption(t,t,f.status)).join('')}</select>
        </div>
        <div class="bank-list" aria-live="polite">${bankRows(f)}</div>
      </div>
    </div>
    <p class="py-note">题目依据骆昊的 <a href="${pySource}/tree/${bankRevision}" target="_blank" rel="noopener noreferrer">Python-100-Days</a> 课程和附录整理，本站重写题面、参考解法与测试。每题关联原始章节，拓展练习与 100 天打卡分别记录。<a href="#python">返回 Python 练习室</a></p>
  </div>`;
}
const bankPageSize=14;
function bankRows(f){
  const rows=filteredQuestions(f),pages=Math.ceil(rows.length/bankPageSize);
  f.page=Math.max(1,Math.min(f.page,pages));
  const first=(f.page-1)*bankPageSize;
  const narrowed=f.q||f.status||f.type||f.group!==''||f.d!=='';
  const paging=Array.from({length:pages},(_,i)=>i+1).filter(k=>k===1||k===pages||Math.abs(f.page-k)<2);
  return `${f.type==='编程实操'?practiceProgress():f.type==='问答与项目'?writtenSummary():''}<div class="bank-result"><b>${f.d&&f.d!=='0'?'第 '+f.d+' 天 · ':''}${rows.length} 道题</b>
    ${narrowed?'<button class="bank-reset" data-bank-reset>清除筛选</button>':''}
    ${rows.length?`<button class="bank-random" data-bank-random>${icon('refresh',15)}随机一题</button>`:''}</div>
    ${rows.length?`<div class="panel bank-rows">${rows.slice(first,first+bankPageSize).map(l=>`<div class="bank-row">
      <a href="${bankLink(l)}"><span class="bank-seq">${bankNumber(l)}</span>
        <div><h3>${esc(l.title)}</h3><small>${bankDay(l)} · ${esc(l.kind)}</small></div>
        ${bankTag(l)}<span class="bank-status">${bankStatus(l)}</span>
      </a>${favoriteButton(l)}</div>`).join('')}</div>`:
    '<div class="panel bank-empty">没有符合条件的题目。试试其他关键词或清除筛选。</div>'}
    ${pages>1?`<nav class="bank-pages" aria-label="翻页"><button aria-label="上一页" data-bpage="${f.page-1}" ${f.page===1?'disabled':''}>‹</button>
      ${paging.map((k,i)=>(i&&k>paging[i-1]+1?'<span>…</span>':'')+`<button data-bpage="${k}" ${f.page===k?'aria-current="page"':''}>${k}</button>`).join('')}
      <button aria-label="下一页" data-bpage="${f.page+1}" ${f.page===pages?'disabled':''}>›</button></nav>`:''}`;
}
function bankNeighbors(l){
  const directSQL=l.lang==='sql'&&bankRoute==='#bank';
  const directPractice=l.problems[0].practical&&bankRoute==='#bank';
  const directWritten=l.lang==='text'&&bankRoute==='#bank';
  let filtered=directSQL?sqlLessons():directPractice?practicalLessons():directWritten?writtenLessons():filteredQuestions(bankFilter(bankRoute.split('/')[1])),index=filtered.indexOf(l);
  if(index<0){filtered=bankList;index=filtered.indexOf(l)}
  const prev=filtered[index-1],next=filtered[index+1];
  return `<nav class="daily-links" aria-label="切换题目">${prev?`<a href="${bankLink(prev)}">‹ 上一题<span> · ${esc(prev.title)}</span></a>`:'<span></span>'}
    ${next?`<a href="${bankLink(next)}">下一题<span> · ${esc(next.title)}</span> ›</a>`:`<a href="${directPractice?practiceLink:directWritten?writtenLink:bankRoute}">返回题库 ›</a>`}</nav>`;
}
function bankQuestion(id){
  const l=bankLessons.get(id);
  if(!l)return `<div class="wrap subpage">${blank('找不到这道题','可以从目录按章节或题名查找。','#bank','进入题库')}</div>`;
  bankState.last=l.id;bankSave();
  if(l.lang==='sql')return sqlPage(l);
  const p=l.problems[0],auto=l.type==='自动判题';
  const title=l.day?pythonWeek[l.day-1].title:'补充课程';
  const draft=pyState.drafts[taskKey(l,1)]??p.initial;
  const from=l.day?`<a href="${dayLink(l.day-1)}">${icon('book',16)}第 ${l.day} 天 · ${esc(title)}</a>`:'';
  const back=bankRoute==='#bank'?(p.practical?practiceLink:l.lang==='text'?writtenLink:bankRoute):bankRoute;
  return `<div class="wrap subpage bank-detail" data-current-question="${l.id}">
    <nav class="crumb"><a href="${back}">‹ 返回题库</a><span>/</span>${bankDay(l)} · ${esc(l.kind)} ${favoriteButton(l)}</nav>
    <div class="daily-work py-section">
      <article class="panel daily-read">
        <div class="bank-line">${bankTag(l)}<small>NO. ${bankNumber(l)}</small><span class="bank-status">${bankStatus(l)}</span></div>
        <h1>${esc(l.title)}</h1>
        ${projectFor(l)?`<a class="btn primary" href="${bankLink(l)}">${icon('play',15)}进入项目工作台</a>`:''}
        ${canInterview(l)?interviewEntry(l):''}
        <p class="daily-idea">${esc(p.text)}</p>
        ${p.practical?practicalSamples(p):l.lang==='text'?writtenCriteria(l):''}
        ${auto?`<div class="io-sample"><div>输入示例<pre>${esc(p.tests[0][0]||'无输入')}</pre></div><div>期望输出<pre>${esc(p.tests[0][1]||'（空）')}</pre></div></div>`:''}
        <div class="daily-refs">${from}${bankVendorLink(l)}${(p.also||[]).map(alt=>bankVendorLink({file:alt.file||(alt.ref!=null&&pythonWeek[l.day-1]?.refs[alt.ref])||l.file,line:alt.line},'另见')).join('')}</div>
        <div class="lab-hints"><details><summary>解题提示</summary><p>${esc(p.hint)}</p></details>
        ${p.practical?`<details><summary>复盘要点</summary>${l.checks.map(t=>'<p>'+esc(t)+'</p>').join('')}</details>`:''}
        <details><summary>${auto||l.python?'参考解法':'参考思路'}</summary>${p.practical?`<button type="button" class="practice-load" data-use-answer="${id}">载入参考解法</button>`:''}<pre>${esc(p.answer)}</pre></details></div>
      </article>
      <section class="panel daily-code">
        <div class="bank-response"><h2>${icon('pencil',19)}${l.python?'编写代码':'我的作答'}</h2>
          <button data-review="${id}" aria-pressed="${!!bankState.review[id]}">${bankState.review[id]?'移出复习':'加入复习'}</button></div>
        ${l.python?editor(l,1):writtenEditor(l,draft)}
        ${p.practical?'<p class="bank-instruction">通过后自动记录，未通过的题会加入待复习。分析和解释请对照复盘要点自查。</p>':auto?`<p class="bank-instruction">提交后比对 ${p.tests.length} 组输出，通过后自动记录。答错的题会进入待复习列表。</p>`:
        ''}
      </section>
    </div>
    ${bankNeighbors(l)}
  </div>`;
}
function questionStatus(l){
  const root=$('.bank-detail');
  if(!root||root.dataset.currentQuestion!==l.id)return;
  $('.bank-status',root).innerHTML=bankStatus(l);
  const rev=$('[data-review]',root);
  rev.setAttribute('aria-pressed',String(!!bankState.review[l.id]));
  rev.textContent=bankState.review[l.id]?'移出复习':'加入复习';
}
function recordBankResult(l,passed){
  if(!l?.bank)return;
  if(passed)delete bankState.review[l.id];else bankState.review[l.id]=true;
  bankSave();questionStatus(l);
}
function updateBank(f,scroll=false){
  if(!$('.bank-page'))return;
  $('.bank-list').innerHTML=bankRows(f);
  $('[data-bank-start]').innerHTML=bankStart(f);
  bankRoute=bankUrl(f);
  if(location.hash!==bankRoute)history.replaceState(null,'',bankRoute);
  $$('[data-group]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.group===f.group)));
  $('[data-filter="d"]').innerHTML=bankDayOptions(f);
  $$('[data-filter]').forEach(el=>{const v=f[el.dataset.filter];if(el.value!==v)el.value=v});
  if(scroll)$('.bank-filters').scrollIntoView({block:'start'});
}
function currentFilters(){return bankFilter(bankRoute.split('/')[1])}
function setFilter(k,v){
  const f=currentFilters();
  f[k]=v;f.page=1;
  if(k==='group')f.d='';
  if(k==='d'&&v!=='')f.group=String(bankTracks.findIndex(([,a,b])=>+v>=a&&+v<=b));
  updateBank(f);
}
document.addEventListener('input',e=>{
  const el=e.target;
  if(el.matches('input[data-filter]'))setFilter('q',el.value);
  if(el.dataset.bankNote){
    pyState.drafts[taskKey(bankLessons.get(el.dataset.bankNote),1)]=el.value;
    writingChanged(el,savePython());
  }
});
document.addEventListener('change',e=>{
  const el=e.target;
  if(el.matches('select[data-filter]'))setFilter(el.dataset.filter,el.value);
});
document.addEventListener('click',e=>{
  const btn=e.target.closest('button');if(!btn)return;
  const d=btn.dataset;
  if(d.favorite){
    const l=bankLessons.get(d.favorite);
    if(bankState.saved[l.id])delete bankState.saved[l.id];else bankState.saved[l.id]=true;
    bankSave();
    if($('.bank-page')&&currentFilters().status==='已收藏')updateBank(currentFilters());
    else btn.outerHTML=favoriteButton(l);
    tell(bankState.saved[l.id]?'已收藏到题库':'已取消收藏');
  }
  if(d.review){
    if(bankState.review[d.review])delete bankState.review[d.review];else bankState.review[d.review]=true;
    bankSave();questionStatus(bankLessons.get(d.review));
  }
  if('group' in d)setFilter('group',d.group);
  if('bankReset' in d)updateBank(bankFilter());
  if(d.bpage)updateBank({...currentFilters(),page:+d.bpage},true);
  if('bankRandom' in d){
    const rows=filteredQuestions(currentFilters()),pending=rows.filter(l=>!bankDone(l));
    const pool=pending.length?pending:rows;
    if(pool.length)location.hash=bankLink(pool[Math.floor(Math.random()*pool.length)]);
  }
});
