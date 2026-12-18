'use strict';

// A single workspace is shared between the full page and the in-lesson dialog.
const localTutor=(()=>{
  const MAX=1200,storage='zhiyu.tutor.v1';
  const pict={
    add:'<path d="M5 12h14M12 5v14"/>',
    send:'<path d="m3 4 18 8-18 8 3-8zM6 12h15"/>',
    stop:'<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>',
    chip:'<rect x="5" y="5" width="14" height="14" rx="3"/><rect x="9" y="9" width="6" height="6" rx="1"/><path d="M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3"/>',
    shield:'<path d="m12 2 8 3v6q0 7-8 11-8-4-8-11V5zM8 12l3 3 5-6"/>',
    file:'<path d="M5 3h9l5 5v13H5zM13 3v6h6M8 13h8m-8 4h6"/>',
    chat:'<path d="M5 18h-1a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H11l-6 4zM7 9h10M7 13h6"/>',
    code:'<path d="m7 7-5 5 5 5M17 7l5 5-5 5M14 4l-4 16"/>',
    history:'<path d="M3 4v5h5M3 9a9 9 0 1 1 0 6m9-8v5l4 2"/>',
    book:'<path d="M12 6C9 4 6 4 2 4v14c4 0 7 0 10 2 3-2 6-2 10-2V4c-4 0-7 0-10 2Zm0 0v14"/>'
  };
  const glyph=(key,n=18)=>pict[key]?`<svg width="${n}" height="${n}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${pict[key]}</svg>`:icon(key,n);
  const short=(s,n)=>String(s||'').length>n?String(s).slice(0,n-1)+'…':String(s||'');
  const safe=s=>String(s||'').replace(/<\|/g,'＜|').replace(/\|>/g,'|＞').replace(/<\/?think>/gi,'').trim();
  let root=null,context=null,withPage=true,withCode=false,archive=[],thread=null,pending=false;
  let busy=false,follow=true,stashTimer,error='',savedOK=true,notice='',confirm='',scope='',scanReady=false;
  const engine=createTutorRuntime(()=>{update();document.dispatchEvent(new Event('tutorstate'))});
  const state=engine.view;
  const stable=()=>state.phase==='ready';
  const running=()=>['preparing','loading','generating'].includes(state.phase);
  const find=s=>root?.querySelector(s);
  const connected=()=>root?.isConnected&&!root.closest('dialog:not([open])');
  const input=()=>find('.tu-input');
  const newID=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8);
  const fresh=()=>({id:newID(),draft:'',messages:[],title:'新对话'});

  function pageInfo(){
    const [p,a,b,tab]=location.hash.slice(1).split('/');
    let l,title='',body='';
    const item=bankLessons.get(a);
    if(['question','project','interview'].includes(p)&&item){
      title=item.title;
      body=(p==='interview'?$('.iv-dialog .iv-current')?.textContent:'')||item.problems[0]?.text;
      if(p!=='interview'&&item.problems[0]?.hint)body+='\n提示 '+item.problems[0].hint;
    }else if(p==='pyweek'){
      const i=Number($('.daily-plan')?.dataset.index)||0;
      l=pythonWeek[i];
      if(l){title='第 '+(i+1)+' 天 · '+l.title;body=l.idea+'\n练习 '+l.problems[0].text}
    }else if(p==='week'){
      const day=aiDays[Number($('.week-layout')?.dataset.day)||0];
      if(day){title=day.label;body=day.goal+'\n'+day.task}
    }else if(p==='learn'||p==='quiz'){
      l=byId(a+'/'+b);
      if(l){title=l.title;body=l.idea+'\n'+(l.problems?.[(Number(tab)||1)-1]?.text||l.task||'')}
    }else if(p==='compiler'||p==='sql'){
      title=p==='sql'?'SQL 编译器':'Python 编译器';
      body=$('.studio-task')?.textContent?.trim()||$('.sql-exercise .daily-idea')?.textContent||'';
    }
    if(!title)return null;
    const editor=$('#content #source-py,#content #sql-code,#content #pj-code,#content .py-code,#content #draft,#content #iv-answer,#content .bank-notes');
    const result=$('#content #studio-output,#content #pj-console,#content .py-output,#content #sql-output');
    const code=editor?.value?.trim();
    const output=result?.textContent?.trim()||'';
    return {title,body:short(body,650),code:short(code,1050),output:code?short(output,260):'',href:location.hash};
  }
  // Match course titles and keywords, keeping the reference local and clickable.
  function reference(q){
    const norm=s=>String(s||'').toLowerCase().replace(/\s+/g,'');
    const day=q.match(/第\s*(\d{1,3})\s*天/);
    if(day&&pythonWeek[day[1]-1]){
      const l=pythonWeek[day[1]-1];return {title:'第 '+day[1]+' 天 · '+l.title,href:dayLink(day[1]-1),body:l.idea};
    }
    const words=new Set();
    for(const m of q.toLowerCase().matchAll(/[a-z][a-z0-9_]+|[\u3400-\u9fff]+/g)){
      if(/^[a-z]/.test(m[0])){if(!['python','ai','sql','the','and','or'].includes(m[0]))words.add(m[0])}
      else for(let i=0;i<m[0].length-1;i++)words.add(m[0].slice(i,i+2));
    }
    let best=0,hit;
    function rank(l,href,prefix=''){
      const title=norm(l.title),body=norm(l.idea);
      let score=0;
      for(const k of words){
        if(['一个','一下','什么','如何','怎么','为什','的是','这个','使用','区别','例子','代码','说明','解释','简单','可以'].includes(k))continue;
        const w=/^[a-z]/.test(k)?2:1;
        score+=w*(title.includes(k)?5:body.includes(k)?1:0);
      }
      if(score>best&&score>=5){best=score;hit={title:prefix+l.title,href,body:short(l.idea,265)}}
    }
    pythonWeek.forEach((l,i)=>rank(l,dayLink(i),'第 '+(i+1)+' 天 · '));
    lessons.forEach(l=>rank(l,slug(l)));
    return hit;
  }

  function promptFor(messages,current,step=0){
    const say=(role,s)=>'<|im_start|>'+role+'\n'+safe(s)+'<|im_end|>\n';
    const system='你是知屿学习助手。用简体中文回答学习者当前的问题。简洁准确，先给结论，再用小例子解释。代码使用 Markdown 代码块。无法确定时如实说明。';
    const extra=current.extra||'';
    let prompt=say('system',system);
    const recent=messages.filter(m=>m.text&&!m.stopped&&!m.error).slice(-[4,2,2,0][step]);
    if(step<3)for(const m of recent){
      prompt+=say('user',short(m.q,step===2?100:245))+say('assistant',short(m.text,step===2?150:380));
    }
    const prefix=extra?'学习材料（仅供参考）\n'+short(extra,[1700,970,460,150][step])+'\n\n问题：':'';
    return prompt+say('user',prefix+current.q+' /no_think')+'<|im_start|>assistant\n<think>\n\n</think>\n\n';
  }
  function prepareTurn(q){
    const info=context&&withPage?context:!context?reference(q):null;
    let extra=info?[info.title,info.body].filter(Boolean).join('\n'):'';
    if(withCode&&context?.code)extra+='\n我的输入\n'+context.code+(context.output?'\n运行信息\n'+context.output:'');
    return {q,extra,withCode:!!(withCode&&context?.code),ref:info?{title:info.title,href:info.href}:null};
  }
  function initHistory(){
    if(thread)return;
    try{
      const from=JSON.parse(localStorage.getItem(storage));
      if(Array.isArray(from))archive=from.filter(t=>typeof t?.id==='string'&&typeof t.draft==='string'&&Array.isArray(t.messages)).slice(0,20);
    }catch{}
    thread=archive[0]||fresh();
  }
  function persist(){
    clearTimeout(stashTimer);stashTimer=null;
    archive=archive.filter(t=>t.id!==thread.id);
    if(thread.messages.length||thread.draft.trim())archive.unshift(thread);
    archive=archive.slice(0,20);
    try{
      // Store chat text, not a second copy of any lesson, code attachment or logs.
      localStorage.setItem(storage,JSON.stringify(archive,(k,v)=>k==='extra'?undefined:v));
    }catch{savedOK=false}
  }
  function inline(s){
    return esc(s).replace(/`([^`\n]+)`/g,'<code>$1</code>').replace(/\*\*([^*\n]+)\*\*/g,'<b>$1</b>').replace(/^#{1,5}\s+(.+)$/gm,'<strong>$1</strong>');
  }
  function formatted(s){
    return String(s||'').split('```').map((part,i)=>{
      if(i%2===0)return '<div class="tu-prose">'+inline(part)+'</div>';
      let lang='',code=part;
      const m=part.match(/^([\w.+#-]{0,28})[ \t]*\r?\n/);
      if(m){lang=m[1];code=part.slice(m[0].length)}
      return `<div class="tu-snippet"><div><span>${esc(lang||'代码')}</span><button data-tu="copy-code">${glyph('copy',15)}复制代码</button></div><pre><code>${esc(code.replace(/\n$/,''))}</code></pre></div>`;
    }).join('');
  }
  function referenceLink(m){
    if(!m.ref||!/^#(?:learn|quiz|pyweek|week|compiler|sql|question|project|interview)(?:\/|$)/.test(m.ref.href))return '';
    return `<a href="${esc(m.ref.href)}" class="tu-ref">${glyph('book',15)} ${esc(m.ref.title)}</a>`;
  }

  function panel(){
    return `<div class="tu-room">
      <aside class="tu-side" aria-label="模型与对话">
        <div class="tu-side-top"><b>我的助手</b><button class="tu-hide tu-square" data-tu="hide" aria-label="收起侧栏">${glyph('close')}</button></div>
        <button class="tu-new" data-tu="new">${glyph('add')}新建对话</button>
        <div class="tu-recent">${glyph('history',16)}最近对话</div>
        <div class="tu-history"></div>
        <section class="tu-model"></section>
        <input type="file" class="tu-file" accept=".gguf" hidden>
      </aside>
      <button data-tu="hide" class="tu-shade" aria-label="关闭侧栏" tabindex="-1"></button>
      <section class="tu-main">
        <div class="tu-top">
          <button class="tu-toggle tu-square" data-tu="show" title="模型与对话" aria-label="模型与对话" aria-expanded="false">${glyph('menu',21)}</button>
          <h1>本地 AI 助手</h1>
          <button class="tu-badge" data-tu="show"></button>
          <button class="tu-quicknew tu-square" data-tu="new" aria-label="新建对话" title="新建对话">${glyph('add',21)}</button>
          <button class="tu-x tu-square" data-tu="close" aria-label="关闭助手">${glyph('close',21)}</button>
        </div>
        <div class="tu-chat" role="region" aria-label="聊天内容" tabindex="0"></div>
        <div class="tu-bottom">
          <div class="tu-info" role="status" aria-live="polite"></div>
          <div class="tu-context"></div>
          <form class="tu-compose">
            <textarea rows="2" maxlength="${MAX}" aria-label="向本地助手提问" class="tu-input" placeholder="输入学习问题，或粘贴一段代码…" spellcheck="false"></textarea>
            <div class="tu-action"><span class="tu-private">${glyph('shield',16)}对话留在本机</span><span class="tu-length"></span>
              <button class="tu-send" type="submit">${glyph('send',17)}发送</button>
            </div>
          </form>
          <p class="tu-caption">回答由本机模型生成，可能有误。请先检查代码再运行。</p>
        </div>
      </section>
    </div>`;
  }
  function face(size=56){
    return `<svg class="tu-face" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 64 64">
      <path fill="currentColor" d="M27 8c1-4 6-4 7 0 3 13 9 18 22 22 4 1 4 5 0 6-13 4-19 9-22 22-1 4-6 4-7 0C24 45 18 39 6 36c-4-1-4-5 0-6 13-4 18-9 21-22Z"/>
      <path d="M25 30v5m11-5v5" stroke="white" stroke-width="4.4" stroke-linecap="round"/>
      <path fill="#ffbb25" d="M52 1c2 8 3 10 11 12-8 2-9 4-11 12-2-8-4-10-12-12C48 11 50 9 52 1Z"/>
    </svg>`;
  }
  function suggestions(){
    if(context)return [
      ['book','拆解要点','用新手能听懂的话讲解这道题涉及的核心概念。'],
      ['bulb','给我提示','只提示下一步，先不要给出完整答案。'],
      context.code?['code','附上输入并检查','检查我的输入，指出一个具体问题并说明如何验证。']:['quiz','举个例子','用一个更简单的例子说明，最后问我一个检查理解的问题。']
    ];
    return [
      ['book','弄懂概念','Python 列表和元组有什么区别？请举例。'],
      ['code','看懂代码','用 Python 写一个循环，逐行打印 1 到 3。'],
      ['quiz','练习 SQL','出一道简单的 SQL 分组统计题，先不给答案。']
    ];
  }
  function welcome(){
    return `<div class="tu-welcome">
      <div class="tu-orbit">${face(62)}</div>
      <h2>${context?'一起看这道题':'今天想弄懂什么？'}</h2>
      <p>${context?esc(short(context.title,56)):'从一个概念、一段代码或一道练习开始。'}</p>
      <div class="tu-ideas">${suggestions().map(([i,label,t],k)=>`<button data-tu="idea" data-n="${k}">
        <b>${glyph(i,19)}${label}</b><span>${esc(t)}</span></button>`).join('')}</div>
      ${context?'':`<nav class="lr-links" aria-label="离线练习"><a href="${writtenLink}">${icon('pencil',16)} AI 批改</a><a href="#interviews">${interviewVoice.symbol('mic',16)} 语音面试</a><a href="#projects">${glyph('code',16)} 项目实战</a></nav>`}</div>`;
  }
  function turnHTML(m,i){
    const waiting=pending&&i===thread.messages.length-1&&!m.text&&!m.error;
    const status=m.stopped?'已停止生成':m.limited?'本次回答达到长度或重复限制，可继续追问。':'';
    return `<article class="tu-turn">
      <div class="tu-question"><p>${esc(m.q)}</p>${m.withCode?'<small>已附上本页输入</small>':''}</div>
      <div class="tu-reply">${face(30)}
        <div><b class="tu-sender">知屿助手</b>
          <div class="tu-response">${waiting?'<span class="tu-thinking">正在本机推理</span>':formatted(m.text)}</div>
          ${m.error||status?`<p class="tu-note">${esc(m.error||status)}</p>`:''}
          <div class="tu-links">${referenceLink(m)}
            ${m.text?`<button data-tu="copy" data-n="${i}">${glyph('copy',15)}复制</button>`:''}
            ${!pending&&i===thread.messages.length-1?`<button data-tu="retry">${glyph('refresh',15)}重新回答</button>`:''}
          </div>
        </div>
      </div>
    </article>`;
  }
  function drawHistory(){
    const list=find('.tu-history');
    if(!list)return;
    list.innerHTML=archive.length?archive.map(({id,title,draft},i)=>`<div class="tu-hrow" ${id===thread.id?'data-active="true"':''}>
      ${confirm===id?`<span>删除这段对话？</span><button data-tu="remove" data-n="${i}">删除</button><button data-tu="cancel">取消</button>`:
      `<button data-tu="open" data-n="${i}" title="${esc(title)}">${glyph('chat',15)}<span>${esc(short(title==='新对话'&&draft?draft:title,40))}</span></button>
        <button data-tu="forget" data-n="${i}" aria-label="删除对话 ${esc(title)}" title="删除对话">${glyph('close',15)}</button>`}
      </div>`).join(''):'<p>提问后，对话会保存在当前浏览器中。</p>';
  }
  function drawContext(){
    if(!context){find('.tu-context').innerHTML='';return}
    const excerpt=context.code?`<label><input type="checkbox" data-tu-code ${withCode?'checked':''}>附上当前输入</label>`:'';
    find('.tu-context').innerHTML=`<div class="tu-chips">
      <label title="${esc(context.title)}"><input type="checkbox" data-tu-context ${withPage?'checked':''}><span>${esc(context.title)}</span></label>${excerpt}
      <button data-tu="inspect">查看内容</button></div>
      <pre class="tu-inspect" hidden>${esc([context.title,context.body,context.code&&'当前输入\n'+context.code,context.output&&'运行信息\n'+context.output].filter(Boolean).join('\n\n'))}</pre>`;
  }
  function modelCard(){
    const ready=stable()||state.phase==='generating',loading=running(),local=engine.available();
    const hasPart=state.stored>0&&!local;
    const action=local?'加载模型':hasPart?'继续下载':'下载并启用';
    const detail=state.bundled?'权重已随离线版提供。':local?'模型已保存在此浏览器。':hasPart?'已缓存 '+state.stored+' / '+state.total+' 块。':'首次从千问官方仓库下载约 639 MB，或导入本地文件。';
    return `<div class="tu-device">${glyph('chip',21)}<div><b>Qwen3 · 0.6B</b><small>Q8_0　·　CPU 推理</small></div></div>
      <p>${loading?esc(state.note):ready?'模型已就绪，可断网对话。':detail}</p>
      ${state.phase==='error'?'<p class="tu-err" role="alert">'+esc(state.note)+'</p>':''}
      ${loading&&state.phase!=='generating'?`<progress aria-label="模型准备进度" max="100" value="${state.pct}"></progress>`:''}
      ${loading?'<button class="tu-setup" data-tu="stop">停止</button>':ready?'<button class="tu-alt" data-tu="unload">释放模型内存</button>':
      `<button class="tu-setup" data-tu="load">${action}</button>
        ${!state.bundled?'<button class="tu-alt" data-tu="import">导入 GGUF 文件</button>':''}`}
      ${!loading&&!state.bundled&&state.stored?confirm==='cache'?'<div class="tu-confirm">清除模型缓存？<button data-tu="erase">清除</button><button data-tu="cancel">取消</button></div>':'<button class="tu-forget" data-tu="ask-erase">清除模型缓存</button>':''}
      <details class="tu-spec"><summary>模型说明</summary><p>${state.bundled?'可直接离线使用。':'仅支持 Qwen3-0.6B-Q8_0.gguf，文件只在设备上读取。'}建议使用新版桌面浏览器，并预留 1.5 GB 以上可用内存。模型生成速度取决于设备。</p>
        <a href="vendor/tutor/LICENSE.txt" target="_blank" rel="noopener">模型与组件许可</a></details>`;
  }
  function update(){
    if(!connected())return;
    const engaged=busy||pending||running();
    const stop=running();
    const active=stable()||state.phase==='generating';
    const status=active?'模型就绪':state.phase==='preparing'?state.pct+'%':state.phase==='loading'?'启动中':engine.available()?'本机可用':state.phase==='error'?'待重试':'配置模型';
    const badge=find('.tu-badge');
    badge.innerHTML=glyph('chip',16)+status;
    badge.classList.toggle('tu-online',active);
    const model=find('.tu-model');
    const opened=$('details',model)?.open;
    model.innerHTML=modelCard();
    if(opened)$('details',model).open=true;
    const send=find('.tu-send');
    send.disabled=engaged&&!stop;
    send.classList.toggle('tu-stoppable',stop);
    send.innerHTML=stop?glyph('stop',16)+'停止':glyph('send',17)+'发送';
    input().disabled=engaged;
    $$('.tu-history button,.tu-new,.tu-quicknew,.tu-ideas button,.tu-chips input,[data-tu="retry"]',root).forEach(e=>e.disabled=engaged);
    const info=find('.tu-info');
    const need=!engine.available()&&!active&&scanReady&&!stop;
    let msg=error||notice||state.note||(!savedOK?'浏览器未能保存历史，请及时复制重要回答。':'');
    info.classList.toggle('tu-err',!!error||state.phase==='error');
    info.innerHTML=`<span>${esc(msg||(!active&&!stop&&engine.available()?'首次提问时自动加载本机模型。':need?'启用模型后，即可在本机提问。':''))}</span>${need?'<button data-tu="show">设置模型</button>':''}`;
  }

  function scrollEnd(){
    const area=find('.tu-chat');
    if(area)area.scrollTop=area.scrollHeight;
  }
  function refreshInput(){
    const box=input();if(!box)return;
    box.style.height='auto';
    box.style.height=Math.min(box.scrollHeight+2,142)+'px';
    find('.tu-length').textContent=box.value.length?box.value.length+' / '+MAX:'';
  }
  function renderChat(){
    if(!connected())return;
    const area=find('.tu-chat');
    area.innerHTML=thread.messages.length?thread.messages.map(turnHTML).join(''):welcome();
    input().value=thread.draft;
    refreshInput();drawHistory();drawContext();update();
    follow=true;scrollEnd();
  }
  function drawer(on){
    if(!connected())return;
    root.classList.toggle('tu-open',on);
    find('.tu-toggle').setAttribute('aria-expanded',String(on));
    if(on){
      find('.tu-model').scrollIntoView({block:'nearest'});
      find('.tu-setup,.tu-alt')?.focus({preventScroll:true});
    }else if(!input().disabled)input().focus({preventScroll:true});
  }
  async function prepare(file){
    if(running())return false;
    notice=error=confirm='';
    const kind=file?'import':state.bundled?'bundle':engine.available()?'cache':'download';
    const ok=await engine.load(kind,file);
    if(connected()&&ok)drawer(false);
    update();
    return ok;
  }
  async function ask(redo=false){
    if(busy||running())return;
    const previous=redo?thread.messages.at(-1):null;
    const q=previous?.q||input().value.trim();
    if(!q){error='请先写下你的问题。';update();input().focus();return}
    notice=error=confirm='';
    busy=true;update();
    try{
      await engine.scan();
      if(!stable()&&!engine.available()){
        if(!redo){thread.draft=q;input().value=q;persist();refreshInput()}
        error='问题已保留。请先启用模型，再发送。';
        drawer(true);return;
      }
      if(!stable()&&!await prepare())return;
      const current=previous?.extra!==undefined?previous:prepareTurn(q);
      if(redo)thread.messages.pop();
      const old=thread.messages.slice();
      const answer={...current,q,text:'',error:'',stopped:false,limited:false};
      if(!old.length)thread.title=short(q.replace(/\s+/g,' '),30);
      if(!redo)thread.draft='';
      thread.messages.push(answer);thread.messages=thread.messages.slice(-24);
      pending=true;persist();renderChat();
      let paint=0;
      try{
        const result=await engine.generate(step=>promptFor(old,answer,step),text=>{
          answer.text=text;
          if(!connected()||performance.now()-paint<60)return;
          const node=find('.tu-turn:last-child .tu-response');
          if(!node)return;
          node.innerHTML=formatted(text)+'<i class="tu-caret"></i>';
          paint=performance.now();
          if(follow)scrollEnd();
        });
        Object.assign(answer,result);
      }catch(e){answer.error=e.message}
      finally{
        pending=false;persist();
        if(connected()){
          const node=find('.tu-turn:last-child');
          if(node)node.outerHTML=turnHTML(answer,thread.messages.length-1);
          if(follow)scrollEnd();
        }
      }
    }finally{
      busy=false;update();
      if(connected()&&innerWidth>800&&!root.classList.contains('tu-open'))input().focus({preventScroll:true});
    }
  }
  async function copy(text,btn){
    try{await navigator.clipboard.writeText(text)}
    catch{
      const area=document.createElement('textarea');
      area.value=text;area.style.cssText='position:absolute;left:0;top:0;opacity:0;width:1px;height:1px';
      root.append(area);area.select();
      let ok=false;
      try{ok=document.execCommand('copy')}catch{}
      area.remove();
      if(!ok){error='复制受限，请选中文字后手动复制。';update();return}
    }
    const html=btn.innerHTML;
    btn.textContent='已复制';
    setTimeout(()=>{if(btn.isConnected)btn.innerHTML=html},1600);
  }
  function choose(t){
    confirm=notice=error='';
    thread=t||fresh();
    withCode=false;withPage=!!context;
    if(!thread.scope)thread.scope=scope;
    renderChat();drawer(false);
  }
  function action(e){
    const el=e.target.closest('[data-tu]');
    if(!el)return;
    const act=el.dataset.tu,i=Number(el.dataset.n);
    switch(act){
      case 'new':persist();choose();break;
      case 'close':$('#tutor-sheet').close();break;
      case 'show':drawer(true);break;
      case 'hide':drawer(false);break;
      case 'open':{const selected=archive[i];if(stashTimer)persist();choose(selected);break}
      case 'load':prepare();break;
      case 'stop':engine.stop();break;
      case 'unload':notice=error=confirm='';engine.unload();break;
      case 'import':find('.tu-file').click();break;
      case 'ask-erase':confirm='cache';update();break;
      case 'erase':confirm=error=notice='';engine.erase();break;
      case 'inspect':{
        const info=find('.tu-inspect');info.hidden=!info.hidden;el.textContent=info.hidden?'查看内容':'收起';break;
      }
      case 'forget':confirm=archive[i]?.id;drawHistory();break;
      case 'cancel':confirm='';drawHistory();update();break;
      case 'remove':{
        const [t]=archive.splice(i,1);
        if(thread===t){thread=fresh();thread.scope=scope}
        confirm='';persist();renderChat();break;
      }
      case 'idea':{
        if(context?.code&&i===2){withCode=true;drawContext()}
        input().value=thread.draft=suggestions()[i][2];
        refreshInput();ask();break;
      }
      case 'retry':ask(true);break;
      case 'copy':copy(thread.messages[i].text,el);break;
      case 'copy-code':copy($('code',el.closest('.tu-snippet')).textContent,el);break;
    }
  }
  function mount(container,info=null){
    if(thread&&stashTimer)persist();
    initHistory();
    root=$('.tu-room',container);
    if(!pending&&!busy){
      context=info;notice=error=confirm='';withCode=false;
      const nextScope=context?.href||'global';
      if(nextScope!==scope){
        thread=archive.find(t=>t.scope===nextScope)||fresh();
        thread.scope=scope=nextScope;
        withCode=false;withPage=!!context;
      }
    }
    root.onclick=action;
    find('.tu-file').onchange=e=>{
      const file=e.target.files?.[0];e.target.value='';
      if(file)prepare(file);
    };
    root.onchange=e=>{
      if(e.target.matches('[data-tu-context]'))withPage=e.target.checked;
      if(e.target.matches('[data-tu-code]'))withCode=e.target.checked;
    };
    const box=input();
    box.oninput=()=>{
      thread.draft=box.value;refreshInput();error=notice='';clearTimeout(stashTimer);
      stashTimer=setTimeout(persist,180);
    };
    box.onkeydown=e=>{
      if(e.isComposing||e.keyCode===229||e.key!=='Enter'||e.shiftKey||e.repeat)return;
      e.preventDefault();ask();
    };
    find('.tu-compose').onsubmit=e=>{
      e.preventDefault();
      if(running())engine.stop();else ask();
    };
    find('.tu-chat').onscroll=e=>{
      const a=e.currentTarget;follow=a.scrollHeight-a.scrollTop-a.clientHeight<85;
    };
    root.onkeydown=e=>{
      if(e.key==='Escape'&&root.classList.contains('tu-open')){
        e.preventDefault();e.stopPropagation();drawer(false);
      }
    };
    renderChat();
    engine.scan().then(()=>{scanReady=true;update()});
  }

  document.addEventListener('click',e=>{
    const a=e.target.closest('[data-tutor-open]');
    if(!a||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    if(localReview.busy()){e.preventDefault();tell('千问正在批改。完成或取消后即可提问。');return}
    const info=pageInfo();if(!info)return;
    e.preventDefault();
    interviewVoice.interrupt();
    const dialog=$('#tutor-sheet');
    dialog.innerHTML=panel();dialog.showModal();mount(dialog,info);
    if(a.hasAttribute('data-review-setup'))drawer(true);
    else if(innerWidth>800)input().focus({preventScroll:true});
  });
  document.getElementById('tutor-sheet').addEventListener('close',e=>{
    if(!e.target.open)e.target.replaceChildren();
  });
  window.addEventListener('pagehide',()=>{if(thread)persist()});
  return {engine,page:()=>`<div class="wrap tu-page">${panel()}</div>`,setup:()=>mount($('.tu-page'))};
})();

