'use strict';

// The runtime is bundled as text so a local file can start a fresh worker without fetching a script.
function runInWorker(){
  self.onmessage=async({data})=>{
    const {code,inputs}=data;
    const results=[];
    for(const stdin of inputs){
      const lines=stdin.split('\n');
      let out='';
      try{
        Sk.configure({
          __future__:Sk.python3,
          execLimit:1200,
          output(s){ if(out.length+s.length>8192)throw Error('输出过多，请检查循环。'); out+=s; },
          inputfun(){
            if(!lines.length)throw Error('输入已用完，请检查 input() 的次数。');
            return lines.shift();
          },
          read(path){
            if(Object.hasOwn(Sk.builtinFiles.files,path))return Sk.builtinFiles.files[path];
            throw Error('当前练习没有这个模块或文件。');
          }
        });
        await Sk.misceval.asyncToPromise(()=>Sk.importMainWithBody('<练习>',false,code,true));
        results.push({out:out.replace(/\r/g,'').trimEnd()});
      }catch(error){
        results.push({error:String(error).slice(0,500)});
        break;
      }
    }
    self.postMessage(results);
  };
}
let engineLoad, activeJob;
function engine(){
  if(window.skulptSource)return Promise.resolve(window.skulptSource);
  if(!engineLoad) engineLoad=new Promise((resolve,reject)=>{
    const s=document.createElement('script');
    s.src='vendor/skulpt.js';
    s.onload=()=>resolve(window.skulptSource);
    s.onerror=()=>{engineLoad=null;reject(Error('无法加载 Python 运行环境，请检查文件是否完整。'))};
    document.head.append(s);
  });
  return engineLoad;
}
function stopPython(){
  if(activeJob)activeJob('运行已停止。');
  stopStudio();
}
function useCPython(box,code){
  return bankLessons.has(box.dataset.lesson)||Object.hasOwn(pyState.drafts,'filename/'+box.dataset.key)||/\b(?:from|import)\s+[A-Za-z_]/.test(code);
}
async function pythonRun(code,inputs){
  const lib=await engine();
  stopPython();
  return new Promise((resolve,reject)=>{
    const setup='self.setImmediate=(fn,...args)=>setTimeout(fn,0,...args);self.clearImmediate=clearTimeout;\n';
    const blob=new Blob([setup,lib,'\n;(',runInWorker.toString(),')();'],{type:'text/javascript'});
    const url=URL.createObjectURL(blob);
    const worker=new Worker(url);
    const finish=(error,results)=>{
      clearTimeout(timer);worker.terminate();URL.revokeObjectURL(url);activeJob=null;
      if(error)reject(Error(error));else resolve(results);
    };
    const timer=setTimeout(()=>finish('运行超时。请检查循环能否结束。'),4200);
    activeJob=finish;
    worker.onerror=e=>{e.preventDefault();finish('运行环境启动失败。'+(e.message||'请刷新页面后重试。'))};
    worker.onmessage=e=>finish(null,e.data);
    worker.postMessage({code,inputs});
  });
}
const pyKey='zhiyu.python.v1';
let pyState={drafts:{},passed:[]};
function readPython(){
  try {
    const saved=JSON.parse(localStorage.getItem(pyKey));
    pyState={drafts:saved?.drafts||{},passed:Array.isArray(saved?.passed)?saved.passed:[]};
  }catch{}
}
readPython();
function savePython(){
  try{localStorage.setItem(pyKey,JSON.stringify(pyState));return true}
  catch{tell('浏览器无法保存，本次代码仅在当前页面有效');return false}
}
const taskKey=(l,tab)=>l.id+'/'+tab;
const labLesson=key=>dailyLessons.get(key)||bankLessons.get(key)||byId(key);
function testPassed(l,tab){return pyState.passed.includes(taskKey(l,tab))}
function pyRoute(l,tab){return slug(l)+'/'+tab}
function allChallenges(){
  return lessons.filter(l=>l.python).flatMap(l=>l.problems.map((p,i)=>({l,p,tab:i+1,passed:testPassed(l,i+1)})));
}
function nextPython(){
  const list=allChallenges();
  const next=list.find(item=>!item.passed)||list[0];
  return pyRoute(next.l,next.tab);
}
function pyHub(filter){
  const list=allChallenges(),cleared=list.filter(row=>row.passed).length;
  const visible=list.filter(row=>filter===1?!row.passed:filter===2?row.passed:true);
  const groups=pyCourses.map(c=>({c,items:visible.filter(row=>row.l.c===c)})).filter(g=>g.items.length);
  return `<div class="wrap subpage py-hub">
    <header class="py-intro">
      <div class="py-welcome"><h1><span>Python</span> 练习室${glint}</h1>
        <p>每天一课一练，从第一行代码到机器学习。</p>
        <div class="py-tally">已打卡 <strong>${weekStatus(pyStamps).total}</strong> / 100 天 · 专项练习 ${cleared} / ${list.length} 题${progress(weekStatus(pyStamps).total,100)}</div>
        <div class="actions"><a href="#pyweek" class="btn primary">${icon('quiz',18)}100 天打卡</a><a href="#compiler" class="btn secondary">${icon('play',17)}Python 编译器</a></div>
      </div>
      <div class="py-demo">${editor(null,0,true)}</div>
    </header>
    ${bankBanner()}
    <div class="section-top"><h2>Python 课程${glint}</h2><span class="py-meta">4 门课程 · 12 节微课</span></div>
    ${grid(pyCourses)}
    <div class="section-top library-head" id="py-tasks"><h2>专项编程题库</h2><a class="continue-lab" href="${nextPython()}">${cleared?'继续练习':'开始练习'} ›</a>
    ${tabs(['全部','未通过','已通过'],filter,'python')}</div>
    ${groups.length?`<div class="exercise-grid">${groups.map(({c,items})=>`<section class="exercise-group"><h2>${c.title}</h2>
      ${items.map(({l,p,tab,passed})=>`<a href="${pyRoute(l,tab)}"><span><em class="py-tag tag${tab}">${tab===1?'基础':'挑战'}</em>${p.name}</span><small class="${passed?'ok':''}">${passed?icon('check',15)+'已通过':'写代码'}</small></a>`).join('')}</section>`).join('')}</div>`:
      blank(filter===1?'所有编程题已通过':'还没有通过的编程题',filter===1?'可以回顾自己的解法，试试更简洁的写法。':'编写代码并提交，三组测试全部通过就会记录在这里。',nextPython(),'打开练习')}
    <p class="py-note">知识点顺序参考骆昊的 <a href="https://github.com/jackfrued/Python-100-Days" target="_blank" rel="noopener noreferrer">Python-100-Days</a> 基础部分。本站另行编写题目、示例和测试。练习使用 <a href="vendor/skulpt-LICENSE.txt" target="_blank" rel="noopener">Skulpt 1.2.0</a>，支持本课所需的 Python 3 基础语法，无需安装。</p>
  </div>`;
}
const introCode='name = "小屿"\ndays = 100\nprint(name, days * 15, "分钟")';
function editor(l,tab,mini=false){
  const p=l?.problems[tab-1],key=l?taskKey(l,tab):'demo';
  const code=pyState.drafts[key]??p?.initial??l?.prompt??introCode;
  const label=p?'练习代码':mini?'试着修改下面的代码':'示例代码';
  const sample=p?.tests?.[0]?.[0]??'',count=p?.tests?.length||0;
  return `<div class="lab ${mini?'mini-lab':''}" data-key="${key}" data-lesson="${l?.id||''}" data-tab="${tab}">
    <div class="lab-bar"><span><i></i><i></i><i></i>${mini?'hello.py':p?'practice.py':'example.py'}</span>
      <a class="open-studio" href="${studioLink(l,tab)}" title="在 Python 编译器中编辑当前代码">编译器 ↗</a>
      <button data-py="reset" title="恢复初始代码">${icon('refresh',15)}重置</button></div>
    <div class="code-shell"><textarea class="py-code" autocapitalize="off" autocorrect="off" spellcheck="false" autocomplete="off" wrap="off" aria-label="${label}" rows="${mini?3:Math.min(15,Math.max(5,code.split('\n').length+1))}" maxlength="10000">${esc(code)}</textarea></div>
    ${p&&!p.practical?`<label class="py-stdin">运行输入 <span>每行对应一次 input()</span><textarea aria-label="运行输入" rows="${Math.min(6,sample.split('\n').length)}" spellcheck="false" maxlength="10000">${esc(sample)}</textarea></label>`:''}
    <div class="lab-buttons"><button data-py="run" title="Ctrl + Enter 运行代码">${icon('play',15)}运行${mini?'试试':'代码'}</button>
      ${count||p?.practical?'<button data-py="judge">提交判题</button>':''}
      <button data-py="stop" hidden>停止</button>
      <button data-py="undo" hidden>${p?.practical?'撤销替换':'撤销重置'}</button>
    </div>
    <div class="py-output" role="status" aria-live="polite">${mini?'每天学 15 分钟。试着修改名字或天数。':count?'可自定义输入，提交时检查 '+count+' 组数据。':p?.practical?'示例文件已就绪。运行查看结果，提交后逐项判题。':'点击运行代码，查看输出。'}</div>
  </div>`;
}
function labSection(l,tab=0,compact=false){
  const p=l.problems[tab-1];
  return `<section class="py-section ${compact?'day-lab':''}" data-lesson="${l.id}" data-compact="${compact}">
    <div class="py-switch">${['示例','基础题','挑战题'].map((label,i)=>`<button type="button" data-py="switch" data-tab="${i}" aria-pressed="${tab===i}">${label}${i&&testPassed(l,i)?icon('check',15):''}</button>`).join('')}</div>
    ${p?`<div class="problem"><h3>${p.name}</h3><p>${esc(p.text)}</p>
      <div class="io-sample"><div>输入示例<pre>${esc(p.tests[0][0])}</pre></div><div>期望输出<pre>${esc(p.tests[0][1])}</pre></div></div></div>`:''}
    ${editor(l,tab)}
    <div class="lab-hints">${p?`<details><summary>解题提示</summary><p>${esc(p.hint)}</p></details><details><summary>参考解法</summary><pre>${esc(p.answer)}</pre></details>`:`<p>${esc(l.sample)}</p><details><summary>查看预期输出</summary><pre>${esc(l.output)}</pre></details>`}</div>
    <div class="lab-foot"><small>代码自动保存在本机 · Ctrl + Enter 运行</small><a href="#python">全部编程题</a></div>
  </section>`;
}
function explainPy(msg){
  const hints={SyntaxError:'检查英文引号、括号和行末的冒号。',IndentationError:'请给同一层的代码使用相同的缩进。',NameError:'检查变量名拼写，使用前需要先赋值。',TypeError:'检查数据类型，input() 读到的是字符串。',ValueError:'检查输入值是否符合转换要求。',TimeLimitError:'请检查循环能否正常结束。',ZeroDivisionError:'请检查有无除以零。',IndexError:'检查下标是否超出了列表的范围。',KeyError:'键可能不存在，试试字典的 get 方法。'};
  return (hints[msg.split(':')[0]]||'检查代码后再试一次。')+'\n'+msg;
}
async function tryCode(box,judge){
  const code=$('.py-code',box).value,l=labLesson(box.dataset.lesson),tab=Number(box.dataset.tab);
  const p=l?.problems[tab-1],out=$('.py-output',box);
  if(box.dataset.busy==='true')return;
  const inputs=judge?p.tests.map(test=>test[0]):[$('.py-stdin textarea',box)?.value??''];
  const stop=$('[data-py="stop"]',box);
  const busy=on=>{
    box.dataset.busy=String(on);stop.hidden=!on;
    $$('textarea,button:not([data-py="stop"])',box).forEach(el=>el.disabled=on);
  };
  busy(true);out.className='py-output';out.textContent='正在运行…';
  try{
    if(p?.practical){await runPractical(box,l,code,judge);return}
    let result;
    if(useCPython(box,code)){
      stopPython();
      out.textContent='正在启动 CPython 3.14…';
      const run=await executePython(code,judge?inputs:inputs[0],'practice.py',false,msg=>{out.textContent=msg||'正在运行…'});
      result=(judge?run.batch:[run]).map(row=>({error:row.error,items:row.items,out:row.out.replace(/\r/g,'').trimEnd()}));
    }else{
      result=await pythonRun(code,inputs);
    }
    if(!box.isConnected)return;
    const err=result.find(r=>r.error);
    if(err){out.textContent=useCPython(box,code)?err.error:explainPy(err.error);out.classList.add('failed');if(judge)recordBankResult(l,false);return}
    if(!judge){
      const row=result[0];
      out.textContent=row.out?'输出\n'+row.out:row.items?.length?'':'没有输出，试试 print()。';
      if(row.items?.length){
        const host=document.createElement('div');host.className='data-results';out.append(host);showVisuals(host,row.items);
      }
      return;
    }
    const rows=p.tests.map(([input,expected],i)=>({input,expected,actual:result[i].out,ok:result[i].out===expected}));
    const passed=rows.filter(r=>r.ok).length;
    const all=passed===rows.length;
    out.classList.add(all?'success':'failed');
    out.innerHTML=`<strong>${all?'全部通过！':'再试一次'} ${passed} / ${rows.length}</strong>`+rows.map((r,i)=>`<details ${r.ok?'':'open'}><summary>测试 ${i+1} · ${r.ok?'通过':'输出不一致'}</summary><pre>输入\n${esc(r.input)}\n期望\n${esc(r.expected)}\n你的输出\n${esc(r.actual||'（空）')}</pre></details>`).join('');
    if(all&&!testPassed(l,tab)){
      pyState.passed.push(box.dataset.key);savePython();
      if(dailyLessons.has(l.id))refreshDaily(l.i);
      else if(!l.bank){
        const btn=$('.py-switch [aria-pressed="true"]',box.closest('.py-section'));
        if(btn&&!btn.querySelector('svg'))btn.insertAdjacentHTML('beforeend',icon('check',15));
      }
    }
    recordBankResult(l,all);
  }catch(error){out.classList.add('failed');out.textContent=error.message}
  finally{busy(false)}
}
function cachePy(el){
  const box=el.closest('.lab');
  pyState.drafts[box.dataset.key]=el.value;
  savePython();
}
document.addEventListener('input',e=>{if(e.target.matches('.py-code'))cachePy(e.target)});
document.addEventListener('keydown',e=>{
  if(!e.target.matches('.py-code'))return;
  const el=e.target;
  if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();tryCode(el.closest('.lab'),false)}
  else if(e.key==='Enter'&&!e.isComposing){
    const line=el.value.slice(0,el.selectionStart).split('\n').pop();
    const spaces=line.match(/^ */)[0]+(line.trimEnd().endsWith(':')?'    ':'');
    if(spaces){e.preventDefault();el.setRangeText('\n'+spaces,el.selectionStart,el.selectionEnd,'end');cachePy(el)}
  }
});
document.addEventListener('click',e=>{
  const btn=e.target.closest('[data-py]');if(!btn)return;
  const action=btn.dataset.py;
  if(action==='switch'){
    const section=btn.closest('.py-section'),l=byId(section.dataset.lesson),tab=Number(btn.dataset.tab);
    stopPython();
    if(section.dataset.compact!=='true'&&!planReader(l))history.replaceState(null,'',pyRoute(l,tab));
    section.outerHTML=labSection(l,tab,section.dataset.compact==='true');return;
  }
  const box=btn.closest('.lab'),l=labLesson(box.dataset.lesson),area=$('.py-code',box);
  if(action==='run'||action==='judge')tryCode(box,action==='judge');
  if(action==='stop')stopPython();
  if(action==='reset'||action==='undo'){
    const tab=Number(box.dataset.tab),undo=$('[data-py="undo"]',box);
    if(action==='reset'){
      box._undo=area.value;area.value=l?.problems[tab-1]?.initial??l?.prompt??introCode;undo.hidden=false;
    }else{area.value=box._undo;undo.hidden=true}
    cachePy(area);
    const out=$('.py-output',box);out.className='py-output';out.textContent=action==='reset'?'已恢复初始代码。':'已恢复之前的代码。';
  }
});
window.addEventListener('storage',e=>{
  if(e.key!==pyKey&&e.key!==null)return;
  const count=pyState.passed.length;
  readPython();
  if(e.key===null)pyState={drafts:{},passed:[]};
  if(pyState.passed.length!==count&&e.key!==null)syncDaily();
});
