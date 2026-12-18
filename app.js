'use strict';
const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => [...root.querySelectorAll(s)];
const esc = value => String(value).replace(/[&<>"']/g, ch => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
})[ch]);
const glyphs = {
  database:'<ellipse cx="12" cy="5" rx="8.5" ry="3.2"/><path d="M3.5 5v14c0 4.2 17 4.2 17 0V5M3.5 12c0 4.2 17 4.2 17 0"/>',
  search: '<circle cx="10.8" cy="10.8" r="7.6"/><path d="m16.4 16.4 4.6 4.6"/>',
  play: '<path d="M6 4.7Q6 2.8 7.8 3.8l12 7.2q1.65 1 0 2l-12 7.2Q6 21.2 6 19.3z" fill="currentColor" stroke-width="1.2"/>',
  map: '<path d="m2.5 5 6-2.4 7 2.4 6-2.4v16.2l-6 2.6-7-2.6-6 2.6zM8.5 2.8v16m7-13.6v16"/>',
  clock: '<circle cx="12" cy="12" r="9.3"/><path d="M12 6.5v5.7l3.6 2"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.7"/><rect x="14" y="3" width="7" height="7" rx="1.7"/><rect x="3" y="14" width="7" height="7" rx="1.7"/><rect x="14" y="14" width="7" height="7" rx="1.7"/>',
  refresh: '<path d="M20.5 10A8.5 8.5 0 0 0 6 6L3.5 9M3.5 4v5h5m-5 5A8.5 8.5 0 0 0 18 18l2.5-3m0 5v-5h-5"/>',
  book: '<path d="M12 5.5Q8.4 3.3 2 4.3v15q6.3-1.2 10 1 3.7-2.2 10-1v-15Q15.6 3.3 12 5.5zm0 0v14.8"/>',
  mark: '<path d="M5.4 4.7A2.2 2.2 0 0 1 7.6 2.5h8.8a2.2 2.2 0 0 1 2.2 2.2v16.6L12 17l-6.6 4.3z"/>',
  check: '<path d="m4.5 12 4.8 5L20 6.8" stroke-width="2.5"/>',
  menu: '<path d="M3 5h18M3 12h18M3 19h18"/>',
  close: '<path d="M5.5 5.5l13 13m0-13-13 13"/>',
  copy: '<rect width="12.5" height="13" rx="2.5" x="8.5" y="8.5"/><path d="M15 5V4a1.5 1.5 0 0 0-1.5-1.5H5A2.5 2.5 0 0 0 2.5 5v8.5A1.5 1.5 0 0 0 4 15h1"/>',
  bulb: '<path d="M8.6 16.8c0-3-3.9-3.3-3.9-8a7.3 7.3 0 1 1 14.6 0c0 4.6-3.9 5-3.9 8zm.5 3h5.8M11 22h2M12 16v-5l-2-2m2 2 2-2"/>',
  pencil: '<path d="m15.5 4.5 4 4M4 16 17 3a2 2 0 0 1 2.8 0L21 4.2A2 2 0 0 1 21 7L8 20l-5 1z"/>',
  spark: '<path d="M10 4c1.3 6.9 2.9 8 9 9-6 1-7.7 2.2-9 9-1.1-6.5-3.3-8-9-9 5.9-1 7.9-2.3 9-9Zm9-3v6m-3-3h6"/>',
  layers:'<path d="m12 2 10 5-10 5L2 7zm-10 10 10 5 10-5M2 17l10 5 10-5"/>',
  quiz:'<path d="M8 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-3"/><rect x="8" y="2" width="8" height="5" rx="2"/><path d="m8 14 2.5 2.5L16 11"/>',
  flag: '<path d="M5 21V4c5-5 9 5 15 0v10c-6 5-10-5-15 0"/>'
};
function icon(name, size=20) {
  return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+glyphs[name]+'</svg>';
}
$$('[data-icon]').forEach(e => e.outerHTML = icon(e.dataset.icon));
const glint = '<svg aria-hidden="true" class="glint" width="30" height="30" viewBox="0 0 30 30"><path d="M11 7q1.4 8.4 9.5 10Q12.4 18.4 11 27 9.5 18.5 1 17 9.6 15 11 7" fill="#FFBD27"/><path d="M22 0q1 6 7 7-6 1-7 7-1-6-7-7 6-1 7-7" fill="#3584FF"/></svg>';
const main = $('#content');
prepareBank();
const storageKey = 'zhiyu.learn.v1';
const getCourse = id => courses.find(c=>c.id===id);
const lessons = courses.flatMap(c=>c.lessons.map((l,i)=>({...l,c,i,id:c.id+'/'+(i+1)})));
const byId = key => lessons.find(l=>l.id===key);
const stages = [
  ['理解 AI，学会提问', '从生活中的例子开始，学习判断回答是否可信。',['start','prompt']],
  ['用 AI 完成日常任务','练习制作插画、整理会议记录和查证资料。',['image','work','research']],
  ['动手做自己的项目','从阅读计时器到活动策划，把想法拆成能验证的小步骤。',['code','agent','project']],
  ['用 Python 解决问题','在浏览器里运行代码，从第一行输出学到分类评估。',pyCourses.map(c=>c.id)]
];
const plan = stages.flatMap(s=>s[2].flatMap(cid=>lessons.filter(l=>l.c.id===cid)));
const emptyState = () => ({done:[], saved:[], wrong:[], history:[], drafts:{}});
let state = emptyState(), persistent = true;
function readState() {
  try {
    const data=JSON.parse(localStorage.getItem(storageKey));
    state=emptyState();
    if(!data) return;
    for(const k of ['done','saved','wrong','history']){
      if(Array.isArray(data[k])) state[k]=[...new Set(data[k].filter(k==='saved' ? getCourse : byId))];
    }
    if(data.drafts && typeof data.drafts==='object') state.drafts=data.drafts;
  } catch { persistent=false; }
}
readState();
function save() {
  try {localStorage.setItem(storageKey,JSON.stringify(state));}
  catch {if(persistent) tell('无法在浏览器中保存，进度仅在本页有效'); persistent=false;}
}
const done = id=>state.done.includes(id);
const totalDone = c => state.done.filter(id=>byId(id).c===c).length;
const courseLessons = c=>lessons.filter(l=>l.c===c);
const resume = c=>{
  const list=courseLessons(c);
  const recent=byId(state.history.find(id=>byId(id).c===c));
  return (recent && !done(recent.id) && recent) || list.find(l=>!done(l.id)) || recent || list[0];
};
function upNext() {
  const recent=byId(state.history[0]);
  if(!recent) return plan.find(l=>!done(l.id))||plan[0];
  if(totalDone(recent.c)<recent.c.lessons.length) return resume(recent.c);
  const pos=plan.indexOf(recent)+1;
  return [...plan.slice(pos),...plan.slice(0,pos)].find(l=>!done(l.id))||recent;
}
function addVisit(l) {
  state.history=[l.id,...state.history.filter(id=>id!==l.id)];
  save();
}
const slug = l=>'#learn/'+l.id;
const isFinished = c=>totalDone(c)===c.lessons.length;
let flashTimer;
function tell(text) {
  const toast=$('#toast');
  toast.textContent=text;
  toast.classList.add('visible');
  clearTimeout(flashTimer);
  flashTimer=setTimeout(()=>toast.classList.remove('visible'),2100);
}
function bookmark(c) {
  const on=state.saved.includes(c.id);
  const label=(on?'取消收藏':'收藏')+'《'+c.title+'》';
  return `<button class="bookmark icon-button" data-action="save" data-key="${c.id}" aria-pressed="${on}" title="${label}" aria-label="${label}">${icon('mark',20)}</button>`;
}
function art(c) { return 'art art-'+courses.indexOf(c); }
function progress(n,max) {
  return `<div class="progress" role="progressbar" aria-label="学习进度" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${n}"><span style="width:${100*n/max}%"></span></div>`;
}
function card(c) {
  const n=totalDone(c), max=c.lessons.length;
  const level=['零基础','入门','进阶'].indexOf(c.level);
  return `<article class="course">
    <a href="${slug(resume(c))}" class="card-link">
      <div class="cover"><span class="${art(c)}"></span>
        <span class="level lv-${level}"><i></i><i></i><i></i>${c.level}</span>
      </div>
      <div class="course-info"><h3>${c.title}</h3>
        <p>${c.summary}</p>
        <div class="meta"><span>${icon('book',16)} ${max} 节课</span><span>${icon('clock',16)} ${max*5} 分钟</span></div>
      </div>
    </a>
    ${bookmark(c)}
    ${n?`<div class="card-progress" title="已完成 ${n}/${max} 节">${progress(n,max)}</div>`:''}
  </article>`;
}
const grid = list=>'<div class="course-grid">'+list.map(card).join('')+'</div>';
const browse = (title,text,extra='')=>`<div class="page-head"><div><h1>${title}${glint}</h1><p>${text}</p></div>${extra}</div>`;
function blank(title, text, href='#courses',action='探索课程') {
  return `<div class="blank"><span>${icon('book',30)}</span><h2>${title}</h2><p>${text}</p><a href="${href}" class="btn primary">${action}</a></div>`;
}
let batch = 0;
const featuredList=[...courses.slice(0,3),courses[8],...courses.slice(4,8),courses[3],...courses.slice(9)];
function featured(){ return grid(featuredList.slice(batch*4,batch*4+4)); }
function todaysLesson(){
  const recommended=weekLesson();
  if(recommended)return recommended;
  const d=new Date();
  return lessons[Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000)%lessons.length];
}
function home() {
  const l=todaysLesson();
  return `<section class="hero"><div class="wrap hero-inside">
    <div class="hero-copy">
      <h1>从零开始学 <span>AI<svg class="sun-lines" aria-hidden="true" viewBox="0 0 57 55" fill="none"><path d="M8 24 13 4M23 32 43 13M31 46l21-3" stroke="currentColor" stroke-width="7" stroke-linecap="round"/></svg><svg class="swoosh" aria-hidden="true" viewBox="0 0 146 21" preserveAspectRatio="none"><path d="M2 14Q61-1 125 5q12 1 17 5c4 2 3 6-1 6Q78 8 6 20q-9 1-4-6Z" fill="#ffbf24"/></svg></span></h1>
      <p>从基础概念到实战应用，<span>每天 15 分钟，轻松掌握 AI 技能。</span></p>
      <div class="actions">
        <a class="btn primary" id="start" href="${slug(upNext())}">${icon('play',20)}${state.done.length===lessons.length?'复习课程':state.history.length?'继续学习':'开始学习'}</a>
        <a class="btn secondary" href="#path">${icon('map',21)}学习路径</a>
      </div>
    </div></div>
  </section>
  <div class="wrap home-content">
    ${weekBanner()}
    <section aria-label="精选课程">
      <div class="section-top"><h2>精选课程${glint}</h2>
        <div class="top-links"><button class="plain" data-action="batch">${icon('refresh',17)}换一批</button><a href="#courses">${icon('grid',17)}全部课程</a></div>
      </div>
      <div id="featured">${featured()}</div>
    </section>
    <section class="daily" aria-label="每日一练">
      <div class="daily-intro"><span class="daily-icon">${icon('quiz',29)}</span><div><h2>每日一练</h2><p>选自《${l.c.title}》</p></div></div>
      <div>${quiz(l,'daily')}</div>
    </section>
  </div>`;
}
const categories = ['全部',...new Set(courses.map(c=>c.category))];
function tabs(labels,idx,page){
  return `<nav class="tabs" aria-label="筛选">${labels.map((name,i)=>`<a href="#${page}/${i}" ${i===idx?'aria-current="true"':''}>${name}</a>`).join('')}</nav>`;
}
function catalog(idx) {
  if(!categories[idx]) idx=0;
  const list=courses.filter(c=>!idx||c.category===categories[idx]);
  return `<div class="wrap subpage">${browse('课程中心',courses.length+' 门课程，'+lessons.length+' 节微课。挑选一个感兴趣的主题开始吧。')}
    ${tabs(categories,idx,'courses')}${categories[idx]==='Python'?dailyBanner():''}${grid(list)}</div>`;
}
function pathView() {
  return `<div class="wrap subpage compact">${browse('学习路径','循序渐进学完 '+stages.length+' 个阶段，也可以随时挑选感兴趣的课程。',`<a href="${slug(upNext())}" class="btn primary">${icon('play',18)}${state.history.length?'继续学习':'开始学习'}</a>`)}
    <div class="road">${stages.map(([title,sub,ids],i)=>{
      const list=ids.map(getCourse),complete=list.every(isFinished);
      return `<section class="stage"><span class="stage-no ${complete?'passed':''}">${complete?icon('check'):i+1}</span>
        <h2>${title}</h2><p>${sub}</p>
        <div class="stage-items">${list.map(c=>`<a class="stage-card" href="${slug(resume(c))}">
          <span class="${art(c)}"></span><div><strong>${c.title}</strong><small>${isFinished(c)?'已完成':'已学 '+totalDone(c)+' / '+c.lessons.length+' 节'}</small>${progress(totalDone(c),c.lessons.length)}</div></a>`).join('')}</div>
        </section>`;
    }).join('')}</div></div>`;
}
function personal(idx) {
  const labels=['最近学习','我的收藏','已完成'];
  if(!labels[idx]) idx=0;
  const recent = [...new Set(state.history.map(id=>byId(id).c))];
  const list=[recent,state.saved.map(getCourse),courses.filter(isFinished)][idx];
  const empty=[['还没有学习记录','打开一门课程，就可以在这里接着上次的进度学。'],['还没有收藏课程','点课程卡片右下角的书签，把喜欢的课放到这里。'],['还没有完成的课程','答对一门课的全部随堂练习，即可完成这门课。']];
  return `<div class="wrap subpage">${browse('我的学习',persistent?'进度、收藏和草稿保存在当前浏览器中。':'当前浏览器未开启本地存储，进度仅在本页有效。')}
    ${weekBanner()}${dailyBanner()}${bankBanner(['','已收藏','已完成'][idx])}
    <div class="stats"><div><div class="stat-title">${icon('book')}学习进度</div><b>${state.done.length}</b> / ${lessons.length} 节课${progress(state.done.length,lessons.length)}</div>
    <div><div class="stat-title">${icon('flag')}完成课程</div><b>${courses.filter(isFinished).length}</b> / ${courses.length} 门</div>
    <div><div class="stat-title">${icon('mark')}收藏课程</div><b>${state.saved.length}</b> 门</div>
    <a href="#practice/1"><div class="stat-title">${icon('quiz')}待复习</div><b>${state.wrong.length+bankList.filter(l=>bankState.review[l.id]).length}</b> 道题</a></div>
    ${tabs(labels,idx,'mine')}${list.length?grid(list):blank(...empty[idx])}</div>`;
}

function quiz(l,mode) {
  const completed=done(l.id);
  return `<div class="quiz" data-lesson="${l.id}" data-mode="${mode}">
    ${mode!=='daily'?`<div class="quiz-head"><h2>${icon('quiz')}${mode==='quiz'?l.title:'随堂练习'}</h2><span class="passed-label" ${completed&&mode!=='week'?'':'hidden'}>${icon('check',16)}已完成</span></div>`:''}
    <h3>${l.question}</h3>
    <div class="options">${l.options.map((a,i)=>`<button class="answer" data-action="answer" data-pos="${i}"><span>${'ABC'[i]}</span>${a}</button>`).join('')}</div>
    <div class="feedback" role="status"></div>
    <div class="quiz-tail" ${mode==='week'?'hidden':''}>${mode==='daily'?`<a href="${slug(l)}">学习相关知识</a><a href="#practice">进入练习场</a>`:mode==='quiz'?`<a href="${slug(l)}">回顾本节课程</a><a href="#practice">全部练习</a>`:'<span>答对即可完成本节课程</span>'}</div>
  </div>`;
}
function respond(button) {
  const q=button.closest('.quiz'),l=byId(q.dataset.lesson),mode=q.dataset.mode;
  const pos=Number(button.dataset.pos), correct=l.correct===pos;
  const feedback=$('.feedback',q);
  $$('.answer',q).forEach(b=>b.classList.remove('incorrect'));
  button.classList.add(correct?'correct':'incorrect');
  feedback.className='feedback '+(correct?'right':'retry');
  if(correct) {
    $$('.answer',q).forEach(b=>b.disabled=true);
    feedback.innerHTML='<b>回答正确！</b>'+l.why;
    if(!done(l.id)) state.done.push(l.id);
    state.wrong=state.wrong.filter(k=>k!==l.id);
    addVisit(l);
    if(mode!=='daily') $('.passed-label',q).hidden=false;
    if(mode==='week'){
      updateAction(l);
    }else if(mode==='learn') {
      $('.reader-side').innerHTML=readerSide(l);
      $('.reader-nav').innerHTML=lessonNav(l);
      $('.quiz-tail',q).innerHTML='<span>本节已完成，进度已更新</span>';
    } else if(mode==='daily') {
      $('#start').href=slug(upNext());
      $('#start').innerHTML=icon('play',20)+(state.done.length===lessons.length?'复习课程':'继续学习');
      $('#featured').innerHTML=featured();
      $('.week-banner').outerHTML=weekBanner();
      if(l===weekLesson()) $('.quiz-tail',q).innerHTML='<a href="#week">查看今日打卡</a><a href="#practice">进入练习场</a>';
    } else {
      const n=state.wrong.length?byId(state.wrong[0]):lessons.find(x=>!done(x.id) && x!==l);
      const next=n?`<a class="btn primary" href="#quiz/${n.id}">${state.wrong.length?'复习下一道错题':'继续练习'}</a>`:'<a class="btn primary" href="#mine">查看学习成果</a>';
      $('.more-quiz').innerHTML=next;
    }
  }else{
    if(!state.wrong.includes(l.id)) state.wrong.unshift(l.id);
    save();
    if(mode==='week') updateAction(l);
    if(mode==='daily') $('.week-banner').outerHTML=weekBanner();
    feedback.innerHTML='<b>再试一次。</b> '+l.why;
  }
}
function practice(idx) {
  const labels=['全部练习','错题本','未完成'];
  if(!labels[idx]) idx=0;
  const list=[lessons,state.wrong.map(byId),lessons.filter(l=>!done(l.id))][idx];
  const first=list.find(l=>!done(l.id))||list[0];
  const groups=courses.map(c=>[c,list.filter(l=>l.c===c)]).filter(([,ls])=>ls.length);
  return `<div class="wrap subpage">
    ${browse('练习场','每道题都配有解析。答错的题会自动加入错题本，重做答对后移出。',first?`<a href="#quiz/${first.id}" class="btn primary">${icon('quiz',18)}${idx===1?'复习错题':'开始练习'}</a>`:'')}
    <div class="py-practice-tabs">${tabs(labels,idx,'practice')}<a href="#python">Python 专项练习 · ${allChallenges().filter(row=>row.passed).length}/24</a></div>
    ${bankBanner(['','待复习','未完成'][idx])}
    <a class="panel pj-browse" href="#interviews">${interviewVoice.symbol('mic')}AI 语音面试 <small>实时转写 · 两轮追问 · 自动评分</small><b>${interviewLessons().filter(l=>bankState.interviews[l.id]?.passed).length} / ${interviewLessons().length} ›</b></a>
    <a class="panel pj-browse" href="#projects">${icon('layers',18)}项目实战 <small>示例数据 · 在线运行 · AI 批改</small><b>${projectLessons().filter(bankDone).length} / ${projectLessons().length} ›</b></a>
    ${dailyBanner()}
    ${first?`<div class="exercise-grid">${groups.map(([c,ls])=>`<section class="exercise-group">
      <h2><span class="${art(c)}"></span>${c.title}</h2>
      ${ls.map(l=>`<a href="#quiz/${l.id}"><span>${l.title}</span>${state.wrong.includes(l.id)?'<small class="pending">待复习</small>':done(l.id)?'<small class="ok">'+icon('check',15)+'已完成</small>':'<small>去练习</small>'}</a>`).join('')}
    </section>`).join('')}</div>`:idx===1?blank('随堂练习暂无错题','百日题库的复习题可以从上方单独查看。','#practice','查看全部练习'):blank('随堂练习已完成','你已经答对全部 '+lessons.length+' 道随堂练习，可以随时回顾。','#mine','查看学习成果')}
  </div>`;
}
function quizView(l) {
  return `<div class="wrap subpage narrow"><nav class="crumb"><a href="#practice">练习场</a><span>/</span>${l.c.title}</nav>
    <section class="panel single-quiz">${quiz(l,'quiz')}</section><div class="more-quiz"></div></div>`;
}
function readerSide(l) {
  const c=l.c,n=totalDone(c);
  return `<div class="reader-thumb ${art(c)}"></div>
    <div class="side-info"><div class="side-heading"><h2>${c.title}</h2>${bookmark(c)}</div>
    <p>已完成 ${n} / ${c.lessons.length} 节</p>${progress(n,c.lessons.length)}</div>
    <nav class="contents" aria-label="课程目录">${courseLessons(c).map(x=>`<a href="${slug(x)}" ${x===l?'aria-current="page"':''}><span class="${done(x.id)?'complete':''}">${done(x.id)?icon('check',15):x.i+1}</span>${x.title}</a>`).join('')}</nav>`;
}
function lessonNav(l) {
  if(planReader(l)) return `<a class="btn secondary" href="#courses">课程中心</a><a class="btn primary" href="${weekLink(weekIndex(l.id))}">返回打卡计划</a>`;
  const seq=plan.indexOf(l);
  const prev=plan[seq-1], next=plan[seq+1];
  return `<a class="btn secondary" href="${prev?slug(prev):'#path'}">${prev?'上一节':'学习路径'}</a>
    ${state.done.length===lessons.length?'<a class="btn primary" href="#mine">查看学习成果</a>':next?`<a class="btn primary" href="${slug(next)}">${next.c===l.c?'下一节':'下一门课'}</a>`:'<a class="btn primary" href="#path">回到学习路径</a>'}`;
}
function reader(l) {
  addVisit(l);
  const task=parseInt(location.hash.split('/')[3],10);
  return `<div class="wrap subpage reading-page"><nav class="crumb">${planReader(l)?`<a href="${weekLink(weekIndex(l.id))}">7 天打卡 · 第 ${weekIndex(l.id)+1} 天</a>`:l.python?'<a href="#python">Python 练习室</a>':'<a href="#courses">课程中心</a>'}<span>/</span>${l.c.title}</nav>
    <div class="reading-layout"><aside class="reader-side panel">${readerSide(l)}</aside>
    <article class="reader-body panel">
      <div class="lesson-label">第 ${l.i+1} 节<span></span>${icon('clock',16)} 约 5 分钟</div>
      <h1>${l.title}</h1><p class="idea">${l.idea}</p>
      ${l.python?labSection(l,task===1||task===2?task:0):`<section class="example">
        <div class="example-top"><h2>${icon('spark',19)}示例提示词</h2><button class="plain" data-action="copy">${icon('copy',16)}复制</button></div>
        <div class="sample">${esc(l.prompt)}</div>
      </section>
      <section class="analysis"><h2>${icon('bulb')}示例与解析</h2><div class="sample${l.id==='code/2'?' mono':''}">${esc(l.sample)}</div></section>
      <section class="task"><h2>${icon('pencil')}动手试试</h2><p>${l.task}</p>
        <textarea maxlength="4000" rows="3" id="draft" data-key="${l.id}" aria-label="练习草稿" placeholder="在这里写下你的练习草稿…">${esc(state.drafts[l.id]||'')}</textarea>
        <small id="draft-info">${persistent?'草稿仅保存在当前浏览器':'草稿仅在本页有效'}</small></section>`}
      ${quiz(l,'learn')}
      <nav class="reader-nav">${lessonNav(l)}</nav>
    </article></div></div>`;
}

const searchDialog=$('#search-dialog'), input=$('#query');
function results() {
  const raw=input.value.trim();
  const norm=t=>t.toLowerCase().replace(/\s/g,'');
  const t=norm(raw);
  const matched=courses.filter(c=>norm([c.title,c.summary,c.category,c.tags,c.level].join(' ')).includes(t));
  const problems=t?allChallenges().filter(({p})=>norm(p.name+' '+p.text).includes(t)):[];
  const units=t?pythonWeek.filter(l=>norm(['第'+(l.i+1)+'天','Day'+(l.i+1),l.title,l.track,l.problems[0].name,l.idea].join(' ')).includes(t)):[];
  const planMatch=t&&'python100天打卡'.includes(t);
  const repo=t?bankList.filter(l=>l.searchable.includes(t)):[];
  const findBank=t&&'python百日题库'.includes(t);
  const findTutor=t&&/助手|离线|本地|千问|qwen|助教/.test(t);
  const findInterview=t&&(t.includes('面试')||['模拟','追问','开放题','理论题','interview','语音','转写','语音作答'].includes(t));
  const byText=t?lessons.filter(l=>norm([l.title,l.idea,l.prompt,l.task,l.question].join(' ')).includes(t)):[];
  const findSQL=t&&('sql编译器'.includes(t)||'mysql'.includes(t)||t==='hive');
  $('#results').innerHTML=(!t?`<h3>常用搜索</h3><div class="hot">${['Python','SQL','百日题库','AI 助手','语音面试','提示词','AI 绘画','大模型','编程','办公'].map(s=>`<button data-action="hot">${s}</button>`).join('')}</div>`:'')+
    (findTutor?`<h3>知屿 AI</h3><a class="result" href="#assistant">${icon('spark',18)}本地 AI 助手<small>千问 · 离线问答</small></a>`:'')+
    (findInterview?`<h3>AI 模拟面试</h3><a class="result" href="#interviews">${interviewVoice.symbol('mic')}语音面试与复盘<small>${interviewLessons().length} 道理论与开放题</small></a>`:'')+
    (findSQL?`<h3>SQL 实验室</h3><a class="result" href="#sql">${icon('database',18)}SQL 编译器<small>5 套示例库</small></a><a class="result" href="#bank/t=SQL">${icon('quiz',18)}SQL 专项练习<small>133 道自动判题</small></a>`:'')+
    (problems.length?`<h3>Python 编程题</h3>${problems.map(({l,p,tab})=>`<a href="${pyRoute(l,tab)}" class="result">${icon('pencil',18)}${p.name}<small>${tab===1?'基础题':'挑战题'}</small></a>`).join('')}`:'')+
    (matched.length?`<h3>${t?'匹配课程':'推荐课程'}</h3>${matched.slice(0,t?8:4).map(c=>`<a href="${slug(resume(c))}" class="result"><span class="${art(c)}"></span><strong>${c.title}</strong><small>${c.lessons.length} 节课</small></a>`).join('')}`:'')+
    (byText.length?`<h3>相关知识点</h3>${byText.map(l=>`<a href="${slug(l)}" class="result">${icon('book',18)}${l.title}<small>${l.c.title}</small></a>`).join('')}`:'')+
    (planMatch||units.length?`<h3>Python 100 天</h3>${planMatch?'<a class="result" href="#pyweek">100 天打卡计划<small>每日一课一练</small></a>':''}${units.map(l=>`<a class="result" href="#pyweek/${l.i+1}">${icon('book',18)}${esc(l.title)}<small>第 ${l.i+1} 天</small></a>`).join('')}`:'')+
    (repo.length||findBank?`<h3>Python 百日题库</h3><a class="result" href="${findBank?'#bank':'#bank/q='+encodeURIComponent(raw)}">进入题库 · ${findBank?bankList.length:repo.length} 题</a>${repo.slice(0,10).map(l=>`<a class="result" href="${bankLink(l)}">${icon('pencil',18)}${esc(l.title)}<small>${bankDay(l)}</small></a>`).join('')}`:'')+
    (!matched.length&&!byText.length&&!problems.length&&!units.length&&!planMatch&&!repo.length&&!findBank&&!findInterview&&!findSQL&&!findTutor?'<div class="no-results">没有找到相关课程，试试「提示词」或「绘画」</div>':'');
}
function search() {
  interviewVoice.interrupt();
  menu(false);
  input.value='';
  results();
  searchDialog.showModal();
  input.focus();
}
input.addEventListener('input',results);
$('#search-form').addEventListener('submit',e=>{
  e.preventDefault(); $('#results a')?.click();
});
function menu(show) {
  $('#mobile-nav').hidden=!show;
  const b=$('.menu-toggle');
  b.setAttribute('aria-expanded',String(show));
  b.setAttribute('aria-label',show?'收起导航':'展开导航');
  b.innerHTML=icon(show?'close':'menu');
}
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    tell('提示词已复制');
  }catch{
    const range=document.createRange(), selection=getSelection();
    range.selectNodeContents($('.example .sample'));selection.removeAllRanges();selection.addRange(range);
    let copied=false;
    try { copied=document.execCommand('copy'); }catch{}
    if(copied) selection.removeAllRanges();
    tell(copied?'提示词已复制':'提示词已选中，请手动复制');
  }
}
function render(scroll=true){
  localReview.cancel();
  stopPython();
  leaveSQL();
  leaveProject();
  interviewVoice.leave();
  const [p,a,b]=location.hash.slice(1).split('/');
  const page=p||'home', l=byId(a+'/'+b),idx=Number(a)||0;
  const views={
    home:['首页',home], courses:['课程中心',()=>catalog(idx)], path:['学习路径',pathView],
    week:['7 天 AI 入门打卡',()=>weekView(idx)],
    pyweek:['Python 100 天打卡',()=>dailyView(idx)],
    bank:['Python 百日题库',()=>bankView(a)],
    projects:['项目实战',()=>projectIndex()],
    interviews:['AI 语音面试',interviewIndex],
    assistant:['本地 AI 助手',localTutor.page],
    interview:[bankLessons.get(a)?.title||'AI 模拟面试',()=>interviewRoom(a)],
    project:[bankLessons.get(a)?.title||'项目工作台',()=>projectRoom(a)],
    question:[bankLessons.get(a)?.title||'拓展练习',()=>bankQuestion(a)],
    python:['Python 练习室',()=>pyHub(idx)],
    compiler:['Python 编译器',()=>studioPage(a,Number(b))],
    sql:['SQL 编译器',()=>sqlPage(null,a)],
    practice:['练习场',()=>practice(idx)], mine:['我的学习',()=>personal(idx)],
    learn:[l?.title,()=>reader(l)], quiz:[l?.title,()=>quizView(l)]
  };
  if(!Object.hasOwn(views,page)||!views[page][0]){location.replace('#home');return;}
  document.title=(page==='home'?'从零开始学 AI':views[page][0])+' · 知屿 AI';
  const section=page==='learn'?(planReader(l)?'week':l.python?'python':'courses'):['quiz','bank','question','projects','project','interviews','interview'].includes(page)?'practice':page==='pyweek'?'week':page==='sql'?'compiler':page;
  $$('header a:not(.brand)').forEach(e=>{
    if(e.hash==='#'+section) e.setAttribute('aria-current','page'); else e.removeAttribute('aria-current');
  });
  menu(false);
  $$('dialog[open]').forEach(d=>d.close());
  main.innerHTML=views[page][1]();
  localReview.refresh();
  if(page==='pyweek')placeHints();
  if(page==='compiler')setupStudio();
  if($('.sql-studio'))setupSQL();
  if(page==='project')setupProject(a);
  if(page==='projects')setupProjectIndex();
  if(page==='interviews')setupInterviewIndex();
  if(page==='interview')setupInterview(a);
  if(page==='assistant')localTutor.setup();
  if(scroll){
    $('#toast').classList.remove('visible');
    window.scrollTo(0,0);
    main.focus({preventScroll:true});
    if(page==='python'&&a)$('#py-tasks')?.scrollIntoView();
  }
}
document.addEventListener('click',e=>{
  const link=e.target.closest('a[href]');
  const button=e.target.closest('[data-action]');
  if(!e.target.closest('.header')) menu(false);
  if(link){
    if(link.classList.contains('skip')){e.preventDefault();main.focus();return;}
    if(link.closest('dialog'))link.closest('dialog').close();
    menu(false);
    if(link.hash===location.hash) {e.preventDefault();refreshWeekDate();window.scrollTo(0,0);}
    return;
  }
  if(e.target.tagName==='DIALOG'){
    const r=e.target.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close();
  }
  if(!button)return;
  const key=button.dataset.key;
  switch(button.dataset.action) {
    case 'menu':menu($('#mobile-nav').hidden);break;
    case 'search':search();break;
    case 'close':button.closest('dialog').close();break;
    case 'about':$('#about').showModal();break;
    case 'hot':input.value=button.textContent;results();input.focus();break;
    case 'batch':batch=(batch+1)%Math.ceil(featuredList.length/4);$('#featured').innerHTML=featured();break;
    case 'save':{
      const on=state.saved.includes(key);
      state.saved=on?state.saved.filter(k=>k!==key):[key,...state.saved];
      save();tell(on?'已取消收藏':'已添加到我的收藏');
      if(location.hash.startsWith('#mine'))render(false);
      else {
        const newButton=document.createElement('template');
        newButton.innerHTML=bookmark(getCourse(key));
        const el=newButton.content.firstElementChild;
        button.replaceWith(el);
        if(e.detail===0) el.focus({preventScroll:true});
      }
      break;
    }
    case 'answer':respond(button);break;
    case 'stamp':recordStamp(Number(button.dataset.day));break;
    case 'py-stamp':stampDaily(Number(button.dataset.day));break;
    case 'directory':openDays();break;
    case 'run-demo':runDemo(button);break;
    case 'redo':$('#week-quiz').innerHTML=quiz(byId(key),'week');break;
    case 'copy':copyText($('.example .sample').textContent);break;
  }
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape')menu(false);
  if($('dialog[open]')||e.target.matches('input,textarea,[contenteditable]'))return;
  if(e.key==='/'||((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k')){
    e.preventDefault();search();
  }
});
document.addEventListener('input',e=>{
  if(e.target.id==='draft') {
    state.drafts[e.target.dataset.key]=e.target.value;
    save();$('#draft-info').textContent=persistent?'草稿已自动保存到当前浏览器':'草稿仅在本页有效';
  }
});
window.addEventListener('storage',e=>{
  if(e.key!==storageKey && e.key!==weekKey && e.key!==null) return;
  if(e.key===weekKey||e.key===null) stamps=loadStamps();
  readState();
  if($('#draft:focus')){if($('.week-layout'))updateAction(byId(weekDays[$('.week-layout').dataset.day].lesson));return}
  if(!$('dialog[open], .studio, .bank-detail, .pj-room, .iv-room, .iv-index, .tu-page, .bank-page, .reading-layout') && (e.key===weekKey||$('.week-layout')||!$('.quiz .feedback:not(:empty)'))) render(false);
});
window.addEventListener('hashchange',()=>render());
render(false);
