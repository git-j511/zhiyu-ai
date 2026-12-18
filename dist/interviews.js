'use strict';

const ivCoach=createInterviewEngine(answerEvaluator,answerModel,interviewProbes);
const canInterview=l=>l?.lang==='text'&&!projectFor(l)&&!!ivCoach.pool(l.problems[0]);
const interviewLessons=()=>bankList.filter(canInterview);
const ivCurrent=(q,turns)=>reviewModel.followUp(ivCoach.next(q,turns),turns);
const ivScore=(q,turns,answer,skip)=>ivCoach.score(q,turns,answer,skip,ivCurrent(q,turns));
const ivId=l=>answerModel.rubrics[l.title].i;
const ivLink=l=>'#interview/'+l.id;
const ivKey=l=>'zhiyu.interview.v1.'+l.id;
const ivTopics=['Python 基础','并发编程','Linux 与工具','数据库与缓存','Web 与网络','数据与建模','工程实践'];
const ivIcons=['layers','refresh','grid','database','map','quiz','flag'];
const ivRounds=['主问题','第一次追问','第二次追问'];
const ivFilters={search:'',topic:-1,status:''};
function ivTopic(l){
  const n=ivId(l);
  if([26,27,28,162,163,164,165,219,228,229].includes(n))return 1;
  if(n>=40&&n<=65||n===218)return 2;
  if([66,67,155,156,178,179,187,189,220,221,233,235,268].includes(n))return 3;
  if(n>=169&&n<=177||n>=250&&n<=257)return 6;
  if([166,168,222].includes(n)||n>=236&&n<=249)return 5;
  if(n===147||n===161||n>=182&&n<=217||[230,232,234].includes(n))return 4;
  return 0;
}
function ivLoad(l){
  try{
    const saved=JSON.parse(localStorage.getItem(ivKey(l)));
    if(Array.isArray(saved?.answers)&&saved.answers.length<=ivRounds.length&&
       saved.answers.every(a=>a===null||typeof a==='string'&&a.trim()&&a.length<=4800)){
      return {answers:saved.answers,reviews:saved.answers.map((_,i)=>reviewModel.restore(saved.reviews?.[i])),draft:String(saved.draft||'').slice(0,4800),updated:Number(saved.updated)||0};
    }
  }catch{}
  return {answers:[],reviews:[],draft:'',updated:0};
}
function ivStatus(l,saved=ivLoad(l)){
  const grade=bankState.interviews[l.id];
  if(saved.updated&&saved.answers.length<ivRounds.length)return '进行中';
  return grade?.passed?'已通过':grade?'待加强':'未开始';
}
function interviewBadge(l){
  const g=bankState.interviews[l.id];
  return g.passed?`<span class="done">${icon('check',15)}面试 ${Number(g.best)} 分</span>`:
    `<span class="review">面试 ${Number(g.last)} 分</span>`;
}
function interviewEntry(l){
  const status=ivStatus(l),grade=bankState.interviews[l.id];
  const action=status==='进行中'?'继续面试':grade&&ivLoad(l).answers.length===3?'查看面试复盘':'AI 语音面试';
  return `<div class="iv-entry"><a href="${ivLink(l)}" data-voice-start="${l.id}" class="btn primary">${interviewVoice.symbol('mic',17)}${action}</a>
    <span>${grade?'面试最高 '+Number(grade.best)+' 分':'1 道主问题 · 2 轮追问'}</span></div>`;
}
function ivCatalogRows(){
  return interviewLessons().map(l=>{
    const saved=ivLoad(l);
    return {l,saved,status:ivStatus(l,saved),topic:ivTopic(l),grade:bankState.interviews[l.id]};
  });
}
function interviewIndex(){
  const rows=ivCatalogRows(),count=rows.length;
  const finished=rows.reduce((count,r)=>count+(Number(r.grade?.count)||0),0), passed=rows.filter(r=>r.grade?.passed).length;
  const resumes=rows.filter(r=>r.status==='进行中').sort((a,b)=>b.saved.updated-a.saved.updated);
  const start=resumes[0]||rows.find(r=>ivId(r.l)===26&&!r.grade)||rows.find(r=>!r.grade)||rows.find(r=>!r.grade.passed)||rows[0];
  const n=rows.reduce((sum,{l})=>sum+ivCoach.pool(l.problems[0]).length,0);
  return `<div class="wrap subpage iv-index">
    <nav class="crumb"><a href="#practice">练习场</a><span>/</span><a href="#bank">Python 百日题库</a><span>/</span>模拟面试</nav>
    <section class="iv-hero">
      <div class="iv-intro">
        <div class="iv-overline">${icon('spark',18)} Python · ${window.zhiyuBundledModel?'千问离线评分':'理论与开放题'}</div>
        <h1>AI 语音面试</h1>
        <p>听题后用普通话回答，核对转写再提交。AI 会结合你的回答追问两轮，并给出逐轮评分和建议。${window.zhiyuBundledModel?'':'在面试页启用本机千问，可获得更详细的点评。'}</p>
        <div class="iv-actions"><a class="btn primary" href="${ivLink(start.l)}" data-voice-start="${start.l.id}">${interviewVoice.symbol('mic',18)}${resumes.length?'继续面试':start.grade?'查看复盘':'开始语音面试'}</a><button class="btn secondary" data-iv-random>${icon('refresh',16)}随机抽题</button></div>
        <div class="iv-pick">${resumes.length?'上次练到':'推荐练习'} · ${esc(start.l.title)}</div>
      </div>
      <div class="iv-dashboard">
        <div class="iv-arc" style="--done:${passed/count*360}deg"><div><strong>${passed}<span> / ${count}</span></strong>已通过</div></div>
        <div class="iv-metrics"><div>已完成<strong>${finished} 场</strong></div><div>进行中<strong>${resumes.length} 场</strong></div><div>追问题库<strong>${n} 条</strong></div></div>
      </div>
    </section>
    <section class="iv-browser" aria-labelledby="iv-heading">
      <div class="iv-tools">
        <h2 id="iv-heading">面试题库 <span aria-live="polite" id="iv-count"></span></h2>
        <label class="iv-search">${icon('search',18)}<input type="search" aria-label="搜索面试题" placeholder="搜索题目、技术或天数" value="${esc(ivFilters.search)}"></label>
        <label class="iv-select"><select aria-label="按面试进度筛选">
          ${['','未开始','进行中','待加强','已通过'].map(v=>`<option value="${v}" ${v===ivFilters.status?'selected':''}>${v||'全部进度'}</option>`).join('')}
        </select></label>
      </div>
      <div class="iv-topics" role="group" aria-label="选择面试方向">${['全部',...ivTopics].map((t,i)=>`<button data-iv-topic="${i-1}" aria-pressed="${ivFilters.topic===i-1}">${t}</button>`).join('')}</div>
      <div class="iv-cards"></div>
    </section>
  </div>`;
}
function setupInterviewIndex(){
  const root=$('.iv-index'), all=ivCatalogRows(), search=$('.iv-search input',root), select=$('.iv-select select',root);
  let rows;
  function draw(){
    const q=bankNormalize(ivFilters.search);
    rows=all.filter(({l,status,topic})=>(!ivFilters.status||status===ivFilters.status)
      &&(ivFilters.topic<0||ivFilters.topic===topic)
      &&(!q||l.searchable.includes(q)||bankNormalize(ivTopics[topic]).includes(q)));
    $('#iv-count',root).textContent=rows.length+' 道';
    $$('[data-iv-topic]',root).forEach(el=>el.setAttribute('aria-pressed',String(Number(el.dataset.ivTopic)===ivFilters.topic)));
    $('[data-iv-random]',root).disabled=!rows.length;
    $('.iv-cards',root).innerHTML=rows.map(({l,saved,status,topic,grade})=>{
      const busy=status==='进行中';
      const info=busy?'第 '+(saved.answers.length+1)+' / 3 轮':grade?'最高 '+Number(grade.best)+' 分':bankDay(l);
      return `<a class="iv-card panel" data-voice-start="${l.id}" href="${ivLink(l)}" data-state="${status}">
        <div class="iv-category"><i class="iv-topic-${topic}">${icon(ivIcons[topic],17)}</i>${ivTopics[topic]}<span>${info}</span></div>
        <h3>${esc(l.title)}</h3>
        <div class="iv-card-foot"><span>${status==='已通过'?icon('check',15):''}${status==='未开始'?interviewVoice.symbol('wave',16)+'3 轮对话':status}</span>
        <b>${busy?'继续作答':saved.answers.length===3?'查看复盘':'开始面试'}</b></div>
      </a>`;
    }).join('')||`<div class="iv-empty panel"><h3>没有符合条件的面试题</h3><button class="btn secondary" data-iv-clear>清空筛选</button></div>`;
  }
  search.oninput=()=>{ivFilters.search=search.value;draw()};
  select.onchange=()=>{ivFilters.status=select.value;draw()};
  root.onclick=e=>{
    const btn=e.target.closest('button');if(!btn)return;
    if(btn.hasAttribute('data-iv-topic')){ivFilters.topic=Number(btn.dataset.ivTopic);draw()}
    if(btn.hasAttribute('data-iv-clear')){
      ivFilters.search=search.value='';ivFilters.status=select.value='';ivFilters.topic=-1;draw();
    }
    if(btn.hasAttribute('data-iv-random')&&rows.length){
      const pool=rows.filter(r=>!r.grade||r.status==='进行中');
      const bag=pool.length?pool:rows;
      const l=bag[Math.floor(Math.random()*bag.length)].l;
      interviewVoice.enter(l.id);location.hash=ivLink(l);
    }
  };
  draw();
}
function interviewRoom(id){
  const l=bankLessons.get(id);
  if(!canInterview(l))return `<div class="wrap subpage">${blank('这道题不在面试题库中','请选择一道理论或开放题。','#interviews','选择面试题')}</div>`;
  return `<div class="wrap subpage iv-room">
    <nav class="crumb"><a href="#interviews">‹ 面试题库</a><span>/</span>${ivTopics[ivTopic(l)]} ${favoriteButton(l)}</nav>
    <div class="iv-title"><h1>${esc(l.title)}</h1><a href="${bankLink(l)}">${icon('pencil',16)}切换到笔答</a></div>
    <div class="iv-stage"></div>
  </div>`;
}
function ivSide(l,turns){
  const g=bankState.interviews[l.id],done=turns.length===3;
  return `<aside class="iv-side">
    <div class="panel iv-track">
      <h2>本场进度 <span>${turns.length} / 3</span></h2>${progress(turns.length,3)}
      <ol>${ivRounds.map((name,i)=>{
        const t=turns[i];
        return `<li ${i===turns.length?'aria-current="step"':''} class="${t?'iv-finished':''}">
          <i>${t?icon('check',16):i+1}</i>
          <div><b>${name}</b><small>占总分 ${ivCoach.weights[i]}%</small></div>
          <span>${t?(t.skipped?'已跳过':t.score+' 分'):turns.length===i?'作答中':'待作答'}</span>
        </li>`;
      }).join('')}</ol>
      ${g?`<div class="iv-record">本题已完成 ${Number(g.count)} 次 <b>最高 ${Number(g.best)} 分</b></div>`:''}
    </div>
    <div class="iv-rules">
      <h3>${icon('bulb',18)} 面试说明</h3>
      <p>总分达到 80 分、每轮至少 50 分即通过。跳过本轮记 0 分。${done?'':'三轮结束后可对照参考思路复盘。'}</p>
      <p>千问精评会结合你的回答和评分要点设计追问。每轮要点占 75%，千问占 25%。快速评分由本机按要点选题、打分。</p>
      <p>按下语音作答才会请求麦克风权限。核对转写的术语、数字和代码后再提交，也可以直接打字。</p>
      <p>朗读需系统中文语音包。只保存文字和进度，不保存录音。${window.zhiyuBundledModel?'此版本在本机转写，无需联网。':'默认本机转写，手动切换到浏览器识别可能联网。'}</p>
    </div>
  </aside>`;
}
function ivDetails(q,t,i,full,expanded=false){
  return `<details class="iv-turn" ${expanded?'open':''}>
    <summary><span>第 ${i+1} 轮 · ${t.kind}</span><b class="${t.score>=80?'iv-green':'iv-amber'}">${t.skipped?'已跳过 · ':''}${t.score} 分</b></summary>
    <div class="iv-content">
      ${t.scenario?`<p class="lr-case">本轮情境 · ${esc(t.scenario)}</p>`:''}<h3>${esc(t.text)}</h3>
      <div class="iv-answer"><strong>我的回答</strong><p>${esc(t.answer||'本轮未作答')}</p></div>
      ${localReview.report(t.review,t.baseScore??t.score)}
      <div class="iv-breakdown">
        ${t.rows.map(r=>`<div><div class="iv-scale"><b>${esc(r.label)}</b><span>${r.value}%</span></div>
          ${progress(r.value,100)}${r.evidence?`<p>回答片段「${esc(r.evidence)}」</p>`:''}
          ${!t.invalid&&t.rows.length>1&&r.tip&&r.value<80?`<p>${esc(r.tip)}</p>`:''}</div>`).join('')}
      </div>
      ${t.matched.length?`<p class="iv-matches">已提及 ${t.matched.map(x=>`<span>${esc(x)}</span>`).join('')}</p>`:''}
      <div class="iv-advice"><b>${icon('bulb',16)} 改进建议</b><p>${esc(t.tip)}</p></div>
      ${full?`<div class="iv-example"><b>参考思路</b><p>${esc(ivCoach.solution(q,t.k))}</p></div>`:''}
    </div>
  </details>`;
}
function ivActive(l,turns,draft){
  const q=l.problems[0],n=turns.length,cur=ivCurrent(q,turns),last=turns.at(-1);
  return `<div class="iv-main">
    <section class="panel iv-dialog">
      <div class="iv-person">
        <span>${interviewVoice.symbol('wave',23)}</span><b>AI 面试官</b><small>第 ${n+1} / 3 轮 · ${cur.kind}</small>
      </div>
      ${last?`<div class="iv-last" role="status"><b>上轮 ${last.score} 分</b>${esc(last.correction||last.review?.advice||last.tip)}</div>`:''}
      ${cur.scenario?`<p class="lr-case">本轮情境 · ${esc(cur.scenario)}</p>`:''}
      ${cur.lead?`<p class="iv-lead">${esc(cur.lead)}</p>`:''}
      <h2 tabindex="-1" class="iv-current">${esc(cur.text)}</h2>
      ${interviewVoice.player()}
      <details class="iv-hint"><summary>${icon('bulb',17)} 给我提示</summary><p>${esc(cur.hint)}</p></details>
      <form class="iv-form">
        ${interviewVoice.controls()}
        <div class="iv-label"><label for="iv-answer">我的回答</label><span data-iv-saved>${draft?'已在本机保存草稿':'支持多行文本和代码'}</span></div>
        <textarea id="iv-answer" name="response" maxlength="4800" rows="4" aria-describedby="iv-error vc-policy" placeholder="${n?'结合追问里的条件，说明你的判断和理由。':'先说结论，再用一个例子或具体步骤解释原因。'}">${esc(draft)}</textarea>
        <div class="iv-meta"><span>Ctrl / ⌘ + Enter 提交</span><span data-iv-length>${draft.length} / 4800</span></div>
        ${localReview.panel()}
        <p id="iv-error" role="alert"></p>
        <div class="iv-actions">
          <button class="btn primary" type="submit">${n===2?'提交并查看复盘':'提交回答'}</button>
          <button type="button" data-iv-skip>跳过本轮</button>
          ${n?'<button type="button" data-iv-undo>重答上一轮</button>':''}
        </div>
      </form>
    </section>
    ${n?`<section class="iv-log panel"><h2>面试记录</h2>${turns.map((t,i)=>ivDetails(q,t,i,false)).join('')}</section>`:''}
  </div>`;
}
function ivReport(l,turns){
  const result=ivCoach.summary(turns), w=turns[result.weakest], weak=w.rows.reduce((a,b)=>a.value<=b.value?a:b);
  const all=interviewLessons(),next=all.slice(all.indexOf(l)+1).concat(all.slice(0,all.indexOf(l)));
  const same=next.filter(x=>ivTopic(x)===ivTopic(l));
  const target=same.find(x=>!bankState.interviews[x.id])||next.find(x=>!bankState.interviews[x.id])||same[0]||next[0];
  const advice=w.invalid?`重新练习「${weak.label}」。${w.k<0?l.problems[0].hint:'对照下方参考思路，先说出你会怎么做，再解释为什么。'}`:
    weak.value<80?w.tip:`围绕「${weak.label}」再举一个例子，解释你的结论有哪些限制。`;
  return `<div class="iv-main">
    <section class="iv-result panel">
      <div class="iv-result-head">
        <div><div class="iv-overline">${icon('spark',17)} AI 面试复盘</div>
          <h2 tabindex="-1" class="iv-current">${result.passed?'面试通过':'还需练习'}</h2>
        </div>
        <div class="iv-total" aria-label="综合得分 ${result.score} 分">${result.score}<span> / 100</span></div>
      </div>
      <p class="iv-formula">${turns.map((t,i)=>t.score+' × '+ivCoach.weights[i]+'%').join(' ＋ ')} ${turns.reduce((sum,t,i)=>sum+t.score*ivCoach.weights[i],0)%100?'≈':'='} ${result.score} 分</p>
      ${!result.passed&&result.score>=80?'<p>每一轮都要达到 50 分才能通过，请重新练习下方标出的轮次。</p>':''}
      <div class="iv-priority"><b>${result.score>=90&&result.passed?'进阶练习':'优先改进'} · 第 ${result.weakest+1} 轮</b>
        <p>${esc(advice)}</p>${w.review?.advice?`<p class="lr-recap">千问建议 · ${esc(w.review.advice)}</p>`:''}</div>
      <div class="iv-actions">
        <button class="btn primary" data-iv-repeat>${icon('refresh',16)}再练一次</button>
        <a class="btn secondary" data-voice-start="${target.id}" href="${ivLink(target)}">下一题</a>
        <button data-iv-export>下载复盘</button>
      </div>
      <p class="iv-next">下一题 · ${esc(target.title)}</p>
    </section>
    <section class="iv-log panel">
      <h2>逐轮复盘</h2>
      ${turns.map((t,i)=>ivDetails(l.problems[0],t,i,true,i===result.weakest)).join('')}
    </section>
  </div>`;
}
function ivDownload(l,turns){
  const r=ivCoach.summary(turns);
  const content=['知屿 AI 模拟面试 · '+l.title,'综合得分 '+r.score+' / 100 · '+(r.passed?'通过':'还需练习'),'本机模型估分，仅供练习。',''];
  turns.forEach((t,i)=>{
    content.push('第 '+(i+1)+' 轮 · '+t.kind+' · '+t.score+' 分（占 '+ivCoach.weights[i]+'%）',...(t.scenario?['本轮情境 · '+t.scenario]:[]),t.text,
      '我的回答',t.answer||'已跳过','评分要点',...t.rows.map(a=>a.label+' · '+a.value+'%'+(a.tip?' '+a.tip:'')),
      '建议',t.tip,...(t.review?.source==='qwen'?['评分要点 '+t.baseScore+' 分（75%） · 千问 '+t.review.score+' 分（25%）',t.review.advice]:[]),'参考思路',ivCoach.solution(l.problems[0],t.k),'');
  });
  const url=URL.createObjectURL(new Blob(['\ufeff',content.join('\r\n')],{type:'text/plain;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='知屿-面试复盘-'+bankNumber(l)+'.txt';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function setupInterview(id){
  const l=bankLessons.get(id),root=$('.iv-stage');if(!root||!canInterview(l))return;
  const saved=ivLoad(l),q=l.problems[0],turns=[],voice=interviewVoice.newRoom(id);
  let draft=saved.draft,localOK=true;
  saved.answers.forEach((answer,i)=>turns.push(reviewModel.applyTurn(ivScore(q,turns,answer,answer===null),saved.reviews[i])));
  function stash(){
    try{
      const answers=turns.map(t=>t.skipped?null:t.answer);
      localStorage.setItem(ivKey(l),JSON.stringify({answers,reviews:turns.map(t=>t.review||null),draft,updated:Date.now()}));
      localOK=true;
    }catch{localOK=false}
    const state=$('[data-iv-saved]',root);
    if(state)state.textContent=localOK?'已在本机保存草稿':'草稿未保存，请保留副本';
  }
  function finish(){
    const r=ivCoach.summary(turns),previous=bankState.interviews[l.id];
    bankState.interviews[l.id]={
      last:r.score,best:Math.max(previous?.best||0,r.score),passed:r.passed||!!previous?.passed,
      count:(previous?.count||0)+1,at:Date.now()
    };
    bankState.last=l.id;
    recordBankResult(l,r.passed||!!previous?.passed||!!bankState.grades[l.id]?.passed);
  }
  function draw(move=false){
    interviewVoice.leave();
    const done=turns.length===ivRounds.length;
    root.innerHTML=(done?ivReport(l,turns):ivActive(l,turns,draft))+ivSide(l,turns);
    localReview.refresh();
    if(!localOK)tell('当前浏览器未能保存对话。请复制回答或下载复盘。');
    if(move){
      $('.iv-current',root).focus({preventScroll:true});
      $('.iv-title').scrollIntoView({block:'start'});
    }
    if(done)return;
    const form=$('.iv-form',root),area=$('#iv-answer',root);
    area.value=draft;
    function clearCheck(){
      $('#iv-error',root).textContent='';
      $('[data-iv-skip]',root).textContent='跳过本轮';
      const undo=$('[data-iv-undo]',root);
      if(undo)undo.textContent='重答上一轮';
    }
    async function respond(skip){
      if(!form.isConnected||area.readOnly||localReview.busy())return;
      let t;
      try{t=ivScore(q,turns,area.value,skip)}
      catch(error){$('#iv-error',root).textContent=error.message;area.focus();return}
      const given=area.value;
      interviewVoice.leave();
      clearCheck();
      area.readOnly=true;
      const buttons=$$('button,select,input',root).filter(b=>!b.closest('.lr-panel'));
      buttons.forEach(b=>b.disabled=true);
      let result;
      try{
        result=skip?{source:'quick',reason:'已跳过，本轮计 0 分。'}:
          await localReview.evaluate(root,reviewModel.interview(q,ivCoach,turns,t));
      }catch(e){
        if(form.isConnected){draw();$('#iv-error',root).textContent='未能完成评阅。'+e.message}
        return;
      }
      if(!form.isConnected)return;
      if(!result||given!==area.value){
        voice.automatic=false;draw();$('#iv-error',root).textContent='已取消本轮评分，回答已保留。';return;
      }
      turns.push(reviewModel.applyTurn(t,result));
      draft='';stash();
      if(turns.length===ivRounds.length)finish();
      draw(true);
    }
    area.oninput=()=>{
      draft=area.value;clearCheck();
      $('[data-iv-length]',root).textContent=draft.length+' / 4800';
      stash();
    };
    area.onkeydown=e=>{
      if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&!e.isComposing&&!e.repeat){e.preventDefault();respond(false)}
    };
    form.onsubmit=e=>{e.preventDefault();respond(false)};
    interviewVoice.mount(root,voice,area);
    const skip=$('[data-iv-skip]',root);
    skip.onclick=()=>{
      if(skip.textContent==='确认跳过'){respond(true);return}
      clearCheck();skip.textContent='确认跳过';
      $('#iv-error',root).textContent='跳过后本轮记 0 分，本次面试将无法通过。再次点击确认。';
    };
    const undo=$('[data-iv-undo]',root);
    if(undo)undo.onclick=()=>{
      if(area.value&&undo.textContent!=='确认重答'){
        clearCheck();undo.textContent='确认重答';
        $('#iv-error',root).textContent='重答会清除本轮草稿，重新选择追问。再次点击确认。';return;
      }
      draft=turns.pop().answer;stash();draw(true);$('#iv-answer',root).focus();
    };
  }
  root.onclick=e=>{
    if(turns.length!==ivRounds.length)return;
    if(e.target.closest('[data-iv-export]'))ivDownload(l,turns);
    if(e.target.closest('[data-iv-repeat]')){
      turns.length=0;draft='';stash();draw(true);
    }
  };
  draw();
}

