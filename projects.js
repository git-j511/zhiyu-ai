'use strict';

const projectFor=l=>l?.lang==='text'?projectCatalog[answerModel.rubrics[l.title]?.i]:null;
const projectLessons=()=>bankList.filter(projectFor);
const projectKey=l=>'zhiyu.project.v1.'+l.id;
const projectNames={graphics:'Pillow',dj:'Django 5.2',sheets:'Excel',office:'Word / PPT',reports:'PDF',projectvue:'Vue 2',bulma:'Bulma',element:'Element UI',numpy:'NumPy'};
const projectEnv=s=>[s.kind==='web'?'浏览器':s.group.includes('数据库')?'Python · SQLite':'Python 3.14',...s.groups.map(g=>projectNames[g]).filter(Boolean),s.i===136?'ECharts':''].filter(Boolean).join(' · ');
function projectBadge(l){
  const g=bankState.projects[l.id];
  if(g)return g.passed?`<span class="done">${icon('check',15)}${g.best} 分</span>`:`<span class="review">${g.last} 分</span>`;
  return '<span class="pj-ready">在线运行</span>';
}
function projectIndex(){
  const lessons=projectLessons(),groups=[...new Set(lessons.map(l=>projectFor(l).group))];
  const total=lessons.length,n=lessons.filter(bankDone).length;
  const recent=bankLessons.get(bankState.last);
  const start=projectFor(recent)&&!bankDone(recent)?recent:lessons.find(l=>!bankDone(l))||lessons[0];
  return `<div class="wrap subpage pj-index">
    <nav class="crumb"><a href="${writtenLink}">‹ 问答与项目</a><span>/</span> 项目实战</nav>
    <div class="pj-hero">
      <div><h1>项目<span>实战</span>${glint}</h1>
        <p>${total} 个可运行项目 · ${lessons.reduce((a,l)=>a+projectFor(l).tests.length,0)} 个测试用例</p>
        <a class="btn primary" href="${bankLink(start)}">${icon('play',16)}${start===recent?'继续项目':'开始练习'}</a>
      </div>
      <div class="pj-track"><b>${n} <small>/ ${total}</small></b><span>已通过</span>${progress(n,total)}</div>
    </div>
    <div class="pj-filter"><div><label>${icon('search',17)}<input id="pj-find" placeholder="搜索项目、库或课程" aria-label="搜索项目"></label>
    <select id="pj-state" aria-label="按进度筛选"><option value="">全部进度</option><option value="todo">未完成</option><option value="passed">已通过</option><option value="retry">待改进</option></select></div>
    <nav aria-label="项目分类">${['全部',...groups].map((g,i)=>`<button data-pick="${i?esc(g):''}" aria-pressed="${!i}">${esc(g)}</button>`).join('')}</nav></div>
    <div id="pj-count" aria-live="polite"></div><div class="pj-grid"></div>
    <p class="pj-fine">项目来自原题库。方案、部署和面试等开放题可在 <a href="${writtenLink}">问答与项目</a> 中作答。</p></div>`;
}
function setupProjectIndex(){
  const root=$('.pj-index');
  function update(){
    const type=$('[data-pick][aria-pressed=true]',root).dataset.pick,f=$('#pj-state').value,q=bankNormalize($('#pj-find').value);
    const rows=projectLessons().filter(l=>{
      const s=projectFor(l),g=bankState.projects[l.id];
      return (!type||s.group===type)&&(!f||(f==='todo'?!g?.passed:f==='passed'?g?.passed:g&&!g.passed))&&bankNormalize(l.searchable+s.group+projectEnv(s)).includes(q);
    });
    $('#pj-count').textContent=rows.length+' 个项目';
    $('.pj-grid').innerHTML=rows.map(l=>{
      const s=projectFor(l);
      return `<a class="panel pj-card" href="${bankLink(l)}">
        <div><span>${icon(s.kind==='web'?'grid':s.group.includes('数据库')?'database':'layers',17)}${s.group}</span>${projectBadge(l)}</div>
        <h2>${esc(l.title)}</h2><small>${bankDay(l)} · ${Object.keys(s.files).length} 个文件 · ${s.tests.length} 项测试</small>
        <p>${projectEnv(s)} <b>进入项目 ›</b></p></a>`;
    }).join('')||'<p>没有符合条件的项目，试试其他关键词或分类。</p>';
  }
  root.addEventListener('input',update);
  root.addEventListener('click',e=>{
    const btn=e.target.closest('[data-pick]');if(!btn)return;
    $$('[data-pick]',root).forEach(b=>b.setAttribute('aria-pressed',b===btn));update();
  });update();
}
function projectRoom(id){
  const l=bankLessons.get(id),s=projectFor(l);
  if(!s)return '<div class="wrap subpage"><a href="#projects">返回项目目录</a></div>';
  bankState.last=id;bankSave();
  const lessons=projectLessons(),next=lessons[lessons.indexOf(l)+1];
  const g=bankState.projects[id];
  return `<div class="wrap subpage pj-room">
    <nav class="crumb"><a href="#projects">‹ 项目实战</a><span>/</span>${bankDay(l)} · ${s.group} ${favoriteButton(l)}
      <a href="#question/${id}" class="pj-write">书面作答与参考思路 ›</a></nav>
    <div class="pj-heading"><h1>${esc(l.title)}</h1><span id="pj-badge">${projectBadge(l)}</span></div>
    <p class="pj-story">${esc(l.problems[0].text)}</p>
    <div class="pj-meta"><span>${icon('layers',16)} ${projectEnv(s)}</span><span>${esc(s.note)}</span></div>
    <div class="pj-work">
      <section class="pj-source panel">
        <div class="pj-tools"><b>${icon('pencil',16)} <select id="pj-picker" aria-label="项目文件"></select></b>
          <button id="pj-new" ${s.kind==='web'?'hidden':''}>＋ 新文件</button>
          <button id="pj-answer">载入完整示例</button>
          <button id="pj-reset">重置</button><button id="pj-undo" hidden>撤销</button></div>
        <div class="pj-files" aria-label="切换文件"></div>
        <div class="pj-editor"><div aria-hidden="true"></div><textarea id="pj-code" wrap="off" autocapitalize="off" autocomplete="off" spellcheck="false" aria-label="项目代码"></textarea></div>
        <div class="pj-info"><span id="pj-saved"></span><span>Ctrl + Enter 运行</span></div>
        ${localReview.panel()}
        <div class="pj-actions"><button id="pj-stop" hidden>停止</button><button class="btn secondary" id="pj-run">${icon('play',16)} 运行项目</button>
          <button class="btn primary" id="pj-grade">${icon('spark',17)} 运行并批改</button></div>
        ${s.files['requests.json']?`<details class="pj-note pj-requests"><summary>调试 Django 请求</summary>
        <p>运行项目时会先执行 main.py 的示例，再依次处理 requests.json 中的本地请求。连续请求共用会话，响应依次写入控制台。测试评分使用题目初始数据。</p>
        <button id="pj-request">载入请求示例</button> <button id="pj-clear">清空请求</button></details>`:''}
        <details class="pj-note"><summary>补充实现思路或测试说明（选填）</summary>
          <textarea id="pj-notes" maxlength="2600" placeholder="我修改了哪些文件，怎样验证边界条件…" aria-label="项目说明"></textarea></details>
      </section>
      <section class="panel pj-results">
        <div class="pj-tabs"><button aria-pressed="true" data-pane="cases">测试用例 <b>${s.tests.length}</b></button>
          <button aria-pressed="false" data-pane="output">运行结果</button><button aria-pressed="false" data-pane="review">AI 批改</button></div>
        <div class="pj-status" role="status" id="pj-status"></div>
        <div class="pj-pane" id="pj-cases"></div>
        <div class="pj-pane" id="pj-output" hidden><div id="pj-preview"></div><div id="pj-files-out"></div>
          <pre id="pj-console">运行项目后在这里查看结果。</pre></div>
        <div class="pj-pane" id="pj-review" hidden><p>${g?`最近一次 ${g.last} 分 · 最高 ${g.best} 分。再次批改可查看详细反馈。`:'点击「运行并批改」，查看各项得分和改进建议。'}</p></div>
        <details class="pj-note"><summary>如何评分与保存</summary><p>试跑使用当前样例，批改使用固定的 sample.json 和初始请求。运行测试占 80 分。本机 AI 结合代码、运行记录和选填说明，按原题要点评估另外 20 分。所有用例通过才能完成项目。示例也可提交练习。自动评分可能漏判，请对照输出复核。</p>
        <p>编辑内容与成绩保存在本浏览器。运行时重新生成临时数据，输出文件请及时下载。使用虚构数据，不要输入口令或个人信息。</p></details>
      </section>
    </div>
    <div class="pj-bottom"><a href="#projects">‹ 所有项目</a><a href="vendor/analysis/PROJECT-LICENSE.txt" target="_blank" rel="noopener">依赖许可</a>
      ${next?`<a href="${bankLink(next)}">下一题 · ${esc(next.title)} ›</a>`:''}</div>
    </div>`;
}
function projectCases(s,r){
  return s.tests.map(([name,expression,expected,tip],i)=>{
    const c=r?.checks?.[i];
    return `<section class="pj-case ${c?c.ok?'pj-pass':'pj-fail':''}"><h3><span>${String(i+1).padStart(2,'0')}</span>${esc(name)}
      <b>${c?c.ok?'通过':'未通过':r?'未运行':'待运行'}</b></h3>
      <div>预期 <code>${esc(JSON.stringify(expected))}</code></div>
      ${c?`<div>实际 <code>${esc(c.actual)}</code></div>`:''}
      ${c&&!c.ok?`<p>${esc(tip)}</p>`:''}
      <details><summary>查看断言</summary><pre>${esc(expression)}</pre></details></section>`;
  }).join('');
}
function projectEvidence(l,s,r,files,notes){
  const evidence=s.tests.map(([title],i)=>{
    const c=r.checks[i];
    return c?(c.ok?'通过 ':'未通过 ')+title+' · '+c.actual:'';
  }).filter(Boolean);
  const other=Object.keys(files).filter(k=>k!==s.target&&files[k]!==s.files[k]&&k!=='sample.json');
  const input=[notes,...evidence,r.out.slice(0,700),files[s.target],...other.map(k=>files[k])].join('\n').slice(0,12000);
  return answerEvaluator.grade(l.problems[0],input.trim()||'未作答',answerModel);
}
function projectReport(l,s,r,files,notes,record=true,ai=projectEvidence(l,s,r,files,notes)){
  const n=s.tests.length,pass=s.tests.filter((_,i)=>r.checks[i]?.ok).length;
  const passed=!r.error&&pass===n;
  const review=reviewModel.verifyProject(r.review,s,r);
  const tests=Math.round(pass*80/n),quality=Math.round(reviewModel.combine(ai,review).score/5);
  const score=Math.min(passed?100:79,tests+quality);
  const g=bankState.projects[l.id]||{};
  if(record){
    bankState.projects[l.id]={passed:passed||!!g.passed,best:Math.max(g.best||0,score),last:score};
    recordBankResult(l,passed);
  }
  const weak=ai.rows.map((x,i)=>({...x,i})).sort((a,b)=>a.score/a.points-b.score/b.points)[0];
  const fix=s.tests.find((_,i)=>!r.checks[i]?.ok);
  const tip=r.error?'先修复运行错误，再运行测试。':fix?'「'+fix[0]+'」'+fix[3]:
    weak&&weak.score<weak.points?'补充说明「'+l.checks[weak.i]+'」。'+(weak.tip||l.problems[0].hint):l.problems[0].hint;
  const info=`<div class="pj-score ${passed?'pj-pass':'pj-fail'}"><strong>${score}<small> / 100</small></strong>
    <div><b>${passed?'项目已通过':r.error?'项目运行出错':'还有用例未通过'}</b><p>测试 ${tests} / 80 · AI ${quality} / 20</p></div></div>
    <div class="pj-tip"><b>${passed?'继续提升':'改进建议'}</b><p>${esc(tip)}</p>${r.error?`<pre>${esc(r.error)}</pre>`:''}</div>
    ${localReview.report(review,ai.score,true)}
    <h3>实际测试 · ${pass} / ${n} 通过</h3>${projectCases(s,r)}
    <h3>AI 要点分析</h3>${ai.rows.map((row,i)=>`<div class="pj-check"><b>${esc(l.checks[i])}</b><span>${Math.round(row.score/row.points*100)}%</span>
      ${row.tip?`<p>${esc(row.tip)}</p>`:''}</div>`).join('')}`;
  return {info,passed,score,pass};
}

// Isolate HTML and the DOM test harness from the application and local drafts.
const pjCSP=`<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; connect-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline' 'unsafe-eval' data:; form-action 'none'; base-uri 'none'">`;
function pjFrame(parent,interactive=true){
  const frame=document.createElement('iframe');
  frame.setAttribute('sandbox',interactive?'allow-scripts':'');
  frame.title='项目输出预览';frame.referrerPolicy='no-referrer';parent.append(frame);
  return frame;
}
function pjDecode(data){return new TextDecoder().decode(Uint8Array.from(atob(data),v=>v.charCodeAt(0)))}
function pjScript(source){
  return '<script src="data:text/javascript;base64,'+btoa(unescape(encodeURIComponent(source)))+'"></script>';
}
async function runProjectWeb(s,files,judge,parent,signal){
  const libs=Object.assign({},...await Promise.all(s.groups.map(loadDataGroup)));
  signal.throwIfAborted();
  const js=data=>data?'<script src="data:text/javascript;base64,'+data+'"></script>':'';
  const css=libs.bulma?pjDecode(libs.bulma):libs.theme?pjDecode(libs.theme).replace(/url\([^)]*?\.woff[^)]*?\)/g,'url(data:font/woff;base64,'+libs.icons+')'):'';
  const html=pjCSP+'<style>'+css+'\n'+files['style.css']+'</style>'+js(libs.vue)+js(libs.element)
    +pjScript(`const logs=[];
      const show=x=>{try{return typeof x==='string'?x:JSON.stringify(x)}catch{return String(x)}};
      window.addEventListener('error',e=>logs.push(e.message||'脚本错误'));
      window.addEventListener('unhandledrejection',e=>logs.push(String(e.reason)));
      const notes=[];
      console.log=(...a)=>{if(notes.length<100)notes.push(a.map(show).join(' ').slice(0,400))};`)
    +'<body>'+files['index.html']+pjScript('const sample=JSON.parse('+JSON.stringify(files['sample.json'])+');')
    +pjScript(files['api.js']||' ')+pjScript(files['app.js']||' ');
  const visible=pjFrame(parent);
  if(judge)visible.srcdoc=html;
  const frame=judge?pjFrame(parent):visible;
  if(judge)frame.className='pj-probe';
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>finish(null,'预览或测试超时，请检查页面脚本。'),18000);
    function finish(result,error){
      clearTimeout(timer);window.removeEventListener('message',receive);signal.removeEventListener('abort',abort);
      if(judge)frame.remove();
      if(error)reject(Error(error));else resolve(result);
    }
    const abort=()=>finish(null,'已停止运行。');
    function receive(e){
      if(e.source!==frame.contentWindow||e.data?.type!=='pj-result'||!Array.isArray(e.data.values))return;
      const checks=judge?s.tests.map((t,i)=>{
        const row=e.data.values[i];
        return {ok:row?.actual===JSON.stringify(t[2]),actual:String(row?.actual??row?.error??'未返回').slice(0,480)};
      }):[];
      finish({out:String(e.data.out||'').slice(0,12000),error:String(e.data.error||'').slice(0,1000),checks,artifacts:[]});
    }
    signal.addEventListener('abort',abort,{once:true});window.addEventListener('message',receive);
    frame.srcdoc=html+pjScript(`window.addEventListener('load',async()=>{
      const one=q=>document.querySelector(q),all=q=>[...document.querySelectorAll(q)];
      const tick=async()=>{await Promise.resolve();if(window.Vue)await Vue.nextTick();await new Promise(r=>setTimeout(r,12))};
      await tick();
      const values=[];
      for(const expr of ${JSON.stringify(judge?s.tests.map(x=>x[1]):[])}){
        try{const value=await eval('(async()=>('+expr+'))()');values.push({actual:JSON.stringify(value)})}
        catch(e){values.push({error:String(e)})}
      }
      parent.postMessage({type:'pj-result',values,out:notes.join('\\n'),error:logs.join('\\n')},'*');
    })`);
  });
}
function runProjectPython(s,files,judge,status){
  const packages=Object.entries({graphics:'pillow',numpy:'numpy',pdfbin:'pycryptodome',xmlbin:'lxml'})
    .filter(([g])=>s.groups.includes(g)).map(([,pkg])=>pkg);
  const payload={files,judge,setup:s.setup,tests:s.tests,prepare:s.prepare,fixture:s.fixture};
  return executePython('','','main.py',false,msg=>status(msg||'正在执行 main.py…'),null,null,{groups:s.groups,packages,payload,program:projectRunner});
}
async function pjOutputs(s,r,parent,signal){
  const box=$('#pj-files-out');
  $('#pj-console').textContent=[r.out,r.error].filter(Boolean).join('\n')||'运行完成，无控制台输出。';
  for(const f of r.artifacts||[]){
    const name=f.name;
    if(f.large){box.append(document.createTextNode(name+' 过大，未导出'));continue}
    const a=document.createElement('a');
    a.href='data:application/octet-stream;base64,'+f.data;a.download=name;
    a.textContent='↓ '+name+' · '+Math.max(.1,f.size/1024).toFixed(1)+' KB';box.append(a);
    if(/\.png$/i.test(name)){
      const pic=document.createElement('img');pic.alt=name;pic.src='data:image/png;base64,'+f.data;parent.append(pic);
    }else if(/\.html$/i.test(name)){
      const frame=pjFrame(parent,false);
      frame.srcdoc=pjCSP+'<style>body{font:15px/1.65 system-ui;color:#182c48;overflow-wrap:anywhere}a{pointer-events:none}</style>'+pjDecode(f.data);
    }else if(s.i===136&&name==='result.json'){
      const data=JSON.parse(pjDecode(f.data)),{echarts}=await loadDataGroup('echarts');
      signal.throwIfAborted();
      const frame=pjFrame(parent);
      frame.srcdoc=pjCSP+'<div id="chart" style="height:270px"></div><script src="data:text/javascript;base64,'+echarts+'"></script>'+pjScript(`
        const d=${JSON.stringify(data)},el=document.querySelector('#chart');
        if(!d.names?.length)el.textContent='暂无教师';
        else {const chart=echarts.init(el);chart.setOption({legend:{},grid:{left:38,right:16},xAxis:{type:'category',data:d.names},yAxis:{type:'value',min:0},series:[{type:'bar',name:'好评',data:d.good},{type:'bar',name:'差评',data:d.bad}]});
        new ResizeObserver(()=>chart.resize()).observe(el)}
      `);
    }
  }
}
let pjDetach=null;
function leaveProject(){pjDetach?.();pjDetach=null}
function setupProject(id){
  const l=bankLessons.get(id),s=projectFor(l);
  if(!s)return;
  const code=$('#pj-code'),notes=$('#pj-notes'),preview=$('#pj-preview'),saved=$('#pj-saved'),result=$('#pj-status');
  let files={...s.files},current=s.target,undo=null,controller=null,lastResult=false,dirty=false;
  try{
    const draft=JSON.parse(localStorage.getItem(projectKey(l)));
    if(draft){
      for(const [k,v] of Object.entries(draft.files)){
        if(typeof v==='string'&&(Object.hasOwn(files,k)||/^[a-zA-Z][\w-]*\.(py|txt|json|csv)$/.test(k)))files[k]=v;
      }
      notes.value=draft.notes||'';
    }
  }catch{}
  const status=(msg,kind='')=>{result.textContent=msg;result.className='pj-status '+kind};
  const reviewKey=projectKey(l)+'.review';
  const fingerprint=()=>bankKey(JSON.stringify([s.tests,files,notes.value]));
  const gradingFiles=()=>{
    const copy={...files};
    for(const name of ['sample.json','requests.json'])if(Object.hasOwn(s.files,name))copy[name]=s.files[name];
    return copy;
  };
  const save=()=>{
    const delta=Object.fromEntries(Object.entries(files).filter(([k,v])=>s.files[k]!==v));
    try{localStorage.setItem(projectKey(l),JSON.stringify({files:delta,notes:notes.value}));saved.textContent='已保存到本机'}
    catch{saved.textContent='保存失败，请复制代码备份'}
    if(lastResult&&!dirty){status('文件或说明已修改，下方为上次结果。请重新运行。');dirty=true}
  };
  const pane=key=>{
    $$('[data-pane]').forEach(b=>{b.setAttribute('aria-pressed',b.dataset.pane===key);$('#pj-'+b.dataset.pane).hidden=b.dataset.pane!==key});
  };
  $$('[data-pane]').forEach(b=>b.onclick=()=>pane(b.dataset.pane));
  function lines(){
    const bar=code.previousElementSibling;
    bar.textContent=Array.from({length:code.value.split('\n').length},(_,i)=>i+1).join('\n');
    bar.scrollTop=code.scrollTop;
  }
  code.onscroll=()=>code.previousElementSibling.scrollTop=code.scrollTop;
  code.oninput=()=>{files[current]=code.value;lines();save()};
  notes.oninput=save;
  code.onkeydown=e=>{
    if(e.key==='Tab'&&!e.shiftKey&&!code.readOnly){e.preventDefault();code.setRangeText('    ',code.selectionStart,code.selectionEnd,'end');code.oninput()}
    if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();run(false)}
  };
  const show=name=>{
    current=name;
    const keys=[...new Set([s.target,'main.py','sample.json',...Object.keys(files)])].filter(k=>Object.hasOwn(files,k));
    const tabs=$('.pj-files');
    const picker=$('#pj-picker');
    picker.innerHTML='<option value="">全部文件 ('+keys.length+')</option>'+keys.map(k=>`<option value="${esc(k)}">${esc(k)}</option>`).join('');
    picker.onchange=()=>{if(picker.value)show(picker.value)};
    tabs.innerHTML=keys.map(k=>`<button aria-pressed="${k===name}" data-file="${esc(k)}">${k===s.target?'✎ ':''}${esc(k)}</button>`).join('');
    $$('button',tabs).forEach(b=>b.onclick=()=>show(b.dataset.file));
    const active=$('[aria-pressed=true]',tabs);
    tabs.scrollLeft=Math.max(0,active.offsetLeft-tabs.offsetLeft-tabs.clientWidth/2);
    code.value=files[name];code.setAttribute('aria-label','编辑 '+name);code.scrollTop=code.scrollLeft=0;lines();
  };
  function replace(next,file=s.target,remark=notes.value){
    undo={files,current,notes:notes.value};$('#pj-undo').hidden=false;
    files=next;notes.value=remark;show(file);save();
  }
  $('#pj-reset').onclick=()=>replace({...s.files},s.target,'');
  $('#pj-undo').onclick=()=>{if(undo)replace(undo.files,undo.current,undo.notes)};
  $('#pj-answer').onclick=()=>{
    replace({...s.files,[s.target]:s.solution});saved.textContent='完整示例已载入 · 可撤销';
  };
  if(s.files['requests.json']){
    $('#pj-clear').onclick=()=>replace({...files,'requests.json':'[]\n'},'requests.json');
    $('#pj-request').onclick=()=>{
      const route=({97:'/hello/',120:'/admin/polls/subject/',121:'/admin/polls/teacher/',123:'/teachers/?sno=1',124:'/teachers/?sno=1',128:'/login/',130:'/login/',134:'/excel/',136:'/teachers_data/',138:'/teachers/',145:'/api/teachers/?sno=1',152:'/api/teachers/?sno=1',157:'/?phone=13800000000',180:'/articles/8/comments/',181:'/articles/8/comments/'})[s.i]||(s.group==='Django REST'?'/api/subjects/':'/');
      const reqs=[{method:'GET',path:route,login:true}];
      if(s.i===181)reqs.unshift({method:'POST',path:route,login:true,data:{body:'新评论'}});
      else if(s.i===149)reqs.unshift({method:'POST',path:route,login:true,data:{name:'数据实践'}});
      else if([126,133,140,160].includes(s.i))reqs.push(...[false,true].map(login=>({method:'POST',path:'/praise/',login,data:{tno:1}})));
      replace({...files,'requests.json':JSON.stringify(reqs,null,2)},'requests.json');
      saved.textContent='可编辑后点击运行项目';
    };
  }
  $('#pj-new').onclick=()=>{
    const name=prompt('新文件名，例如 utils.py')?.trim();if(!name)return;
    if(!/^[a-zA-Z][\w-]{0,50}\.(py|json|txt|csv)$/.test(name)||Object.hasOwn(files,name)){tell('请使用未占用的英文文件名，后缀为 py、json、txt 或 csv');return}
    replace({...files,[name]:''},name);code.focus();
  };
  function lock(on){
    $$('.pj-tools button,.pj-requests button,#pj-grade,#pj-run').forEach(b=>b.disabled=on);
    code.readOnly=notes.readOnly=on;$('#pj-stop').hidden=!on;
  }
  function stop(){
    if(!controller)return;
    localReview.cancel();controller.abort();controller=null;
    if(s.kind==='py')stopStudio();
    preview.replaceChildren();lock(false);status('已停止，草稿已保留。');
    $('#pj-review').textContent='已停止，本次不计分。';
  }
  async function run(judge){
    if(controller)return;
    const job=controller=new AbortController(),signal=job.signal;
    lock(true);dirty=false;lastResult=false;
    status('正在准备独立运行环境…','pj-busy');
    preview.replaceChildren();$('#pj-files-out').replaceChildren();$('#pj-console').textContent='';
    $('#pj-cases').innerHTML=projectCases(s);$('#pj-review').textContent=judge?'等待运行和测试完成…':'本次仅运行。点击「运行并批改」获取评分。';
    pane('output');
    try{
      const runFiles=judge?gradingFiles():{...files};
      const r=s.kind==='web'?await runProjectWeb(s,runFiles,judge,preview,signal):await runProjectPython(s,runFiles,judge,status);
      if(signal.aborted)return;
      await pjOutputs(s,r,preview,signal);
      if(signal.aborted)return;
      lastResult=true;
      if(judge){
        $('#pj-cases').innerHTML=projectCases(s,r);pane('cases');
        status('测试完成，正在评阅代码与运行结果…','pj-busy');
        const data=reviewModel.project(l,s,r,runFiles,notes.value);
        const base=projectEvidence(l,s,r,runFiles,notes.value);
        data.values=reviewModel.brief(base.rows);
        r.review=reviewModel.verifyProject(await localReview.evaluate($('.pj-room'),data),s,r);
        if(signal.aborted)return;
        if(!r.review){stop();return}
        const grade=projectReport(l,s,r,runFiles,notes.value,true,base);
        try{
          localStorage.setItem(reviewKey,JSON.stringify({
            hash:fingerprint(),out:r.out.slice(0,700),checks:r.checks,error:r.error,review:r.review
          }));
        }catch{saved.textContent='批改详情未能保存，请保留本页'}
        $('#pj-cases').innerHTML=projectCases(s,r);$('#pj-review').innerHTML=grade.info;
        $('#pj-badge').innerHTML=projectBadge(l);pane('review');
        status(`已批改 · ${grade.pass} / ${s.tests.length} 项通过 · ${grade.score} 分`+(files['sample.json']!==s.files['sample.json']||files['requests.json']!==s.files['requests.json']?' · 使用题目初始数据':''),grade.passed?'pj-pass':'pj-fail');
      }else status(r.error?'运行出错，请检查下方提示。':'运行完成 · 可继续修改或提交批改',r.error?'pj-fail':'pj-pass');
    }catch(e){
      if(!signal.aborted){status(e.message,'pj-fail');$('#pj-review').textContent='本次运行未完成，未记录分数。'}
    }finally{
      if(controller===job){
        controller=null;lock(false);
        if(matchMedia('(max-width:940px)').matches&&$('.pj-results').getBoundingClientRect().top>innerHeight*.61)
          $('.pj-results').scrollIntoView({block:'start'});
      }
    }
  }
  $('#pj-run').onclick=()=>run(false);
  $('#pj-grade').onclick=()=>run(true);$('#pj-stop').onclick=stop;
  pjDetach=stop;
  show(s.target);saved.textContent='自动保存在本机';
  $('#pj-cases').innerHTML=projectCases(s);
  status('试跑可修改 sample.json，批改使用题目初始数据。建议先检查 '+s.target+'。');
  try{
    const report=JSON.parse(localStorage.getItem(reviewKey));
    if(report?.hash===fingerprint()&&bankState.projects[l.id]){
      const grade=projectReport(l,s,report,gradingFiles(),notes.value,false);
      $('#pj-cases').innerHTML=projectCases(s,report);
      $('#pj-review').innerHTML=grade.info;
      lastResult=true;
      status('已恢复本次作答的反馈 · '+grade.pass+' / '+s.tests.length+' 项通过 · '+grade.score+' 分',grade.passed?'pj-pass':'pj-fail');
    }
  }catch{}
}

