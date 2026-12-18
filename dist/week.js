'use strict';

// A plan day is an index into a lesson, not a second copy of its quiz or progress.
const aiDays = [
  {
    lesson:'start/1', label:'认识 AI', goal:'区分分类和生成，选一件适合交给 AI 的事。',
    task:'读书会收到了三条留言。请把「想换到周末」「报名页打不开」「能加场线上分享吗」分成建议和故障两类，再写一句给 AI 的任务说明。',
    hint:'建议有哪些？哪条是故障？请 AI 保留什么？',
    example:'建议是换到周末、加场线上分享。故障是报名页打不开。可以这样提问，「把下面三条留言按建议和故障分组，保留原文，不添加其他信息。」'
  },
  {
    lesson:'prompt/1', label:'写提示词', goal:'说清背景、任务和格式，让回答符合你的需要。',
    task:'把「帮我写条通知」改成一段清晰的提示词。读书会定在周六下午 3 点的社区书屋，面向第一次来的读者，通知需要发到群里。',
    hint:'给谁看？有哪些已知事实？希望输出多长？',
    example:'给第一次参加读书会的读者写一条群通知，告诉他们周六下午 3 点在社区书屋见。用轻松的语气，限 60 字，不补充未提供的报名方式。'
  },
  {
    lesson:'start/3', label:'核查信息', goal:'把 AI 的回答拆成能逐条验证的事实。',
    task:'原始通知只提到「周六下午 3 点在社区书屋见」。草稿却写着「周六下午 3 点到社区书屋二楼参加免费读书会」。找出没有依据的细节，并改写这条消息。',
    hint:'哪些细节需要核实？改写后还剩哪些信息？',
    example:'「二楼」和「免费」缺少依据。改写为「本周六下午 3 点，我们在社区书屋见！」楼层和费用待主办方确认。'
  },
  {
    lesson:'work/1', label:'办公提效', goal:'从会议记录中提取负责人、事项和截止时间。',
    task:'把筹备记录整理成待办清单。「周三小夏印好书单，阿禾联系场地，有人建议再加一个抽奖环节。」没有明确的截止时间就写待定。',
    hint:'事项｜负责人｜截止时间',
    example:'印好书单｜小夏｜周三\n联系场地｜阿禾｜待定\n抽奖仍在讨论，暂时不列为已分派的任务。'
  },
  {
    lesson:'image/2', label:'AI 绘画', goal:'写出一条能为标题留出空间的海报生图提示词。',
    task:'为读书会设计一张手机竖版海报背景。主角是一本打开的书，标题将在画面上方添加。请描述比例、主体位置、留白和色彩。',
    hint:'画面比例、主角、背景、光线、标题区…',
    example:'竖版 9∶16 水彩插画。下半部的窗台上摊着一本书，阳光从右侧照入。上方三分之一留出干净的淡蓝天空，便于后期添加深色标题，图中不出现文字。'
  },
  {
    lesson:'code/1', label:'辅助编程', goal:'把需求写成 AI 和你都能检查的测试例子。',
    task:'给读书会做一个发言计时器，只能输入 1 到 60 的整数分钟。请写三个输入和对应的预期结果，分别覆盖普通值、边界值和无效值。',
    hint:'输入什么，点击开始后应该看到什么？',
    example:'输入 3，显示 03:00。\n输入 1，显示 01:00。\n输入 0，提示输入 1 到 60 的整数，计时不启动。'
  },
  {
    lesson:'project/2', label:'创意实战', goal:'用同一组事实完成海报文案和群通知。',
    task:'把前几天的成果合到一起。请为周六下午 3 点、社区书屋的读书会写一个海报标题、一行时间地点和一条 60 字以内的群通知，再核对两份文案。',
    hint:'海报标题、时间地点、群通知、核对结果…',
    example:'海报标题｜一起翻开好书\n时间地点｜周六下午 3 点 · 社区书屋\n群通知｜本周六下午 3 点，欢迎到社区书屋参加读书会，第一次来的朋友也可以加入！\n核对｜时间和地点一致。'
  }
];

const weekDays=aiDays, weekKey='zhiyu.checkins.v1', weekPath='#week';
const dayLength = 86400000;
// Map local calendar dates to consecutive integers, even across a daylight-saving change.
function dateIndex(now = new Date()){
  return Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/dayLength;
}
function shortDate(index){
  const d=new Date(index*dayLength);
  return (d.getUTCMonth()+1)+' 月 '+d.getUTCDate()+' 日';
}
function loadStamps(key=weekKey,days=weekDays){
  try {
    const dates=JSON.parse(localStorage.getItem(key));
    return days.map((_,i)=>Number.isInteger(dates?.[i])&&dates[i]>0 ? dates[i]:null);
  }catch{return days.map(()=>null)}
}
let stamps=loadStamps();
function weekStatus(records=stamps){
  const today=dateIndex(),start=records[0];
  const elapsed=start===null?0:Math.max(0,today-start);
  const total=records.filter(Boolean).length;
  const missed=records.findIndex((s,i)=>!s&&i<elapsed);
  const current=elapsed<records.length?elapsed:missed>=0?missed:records.length-1;
  return {today,start,elapsed,total,missed,current,finished:total===records.length};
}
function weekIndex(key){
  return weekDays.findIndex(d=>d.lesson===key);
}
function weekLink(i){return weekPath+'/'+(i+1)}
function planReader(l){
  return location.hash===slug(l)+'/week' && weekIndex(l.id)!==-1;
}
function passedToday(l){
  return done(l.id)&&!state.wrong.includes(l.id);
}
function weekLesson(){
  const s=weekStatus();
  return s.finished?null:byId(weekDays[s.current].lesson);
}
function stampIcon(){
  return `<svg class="stamp-icon" width="55" height="55" viewBox="0 0 64 64" fill="none" aria-hidden="true">
  <g transform="rotate(-7 30 30)">
    <rect x="7" y="12" width="47" height="46" rx="11" fill="#1765F8"/>
    <rect x="9" y="13" width="43" height="41" rx="9" fill="#fff"/>
    <path d="M7 22Q7 10 19 10H42Q54 10 54 22V27H7Z" fill="#3980FF"/>
    <path d="M19 7v10M42 7v10" stroke="#1244AF" stroke-width="5.3" stroke-linecap="round"/>
    <path d="M23 34h15L29 48" stroke="#1765F8" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
  <circle cx="49" cy="46" r="13" fill="#FFBE25" stroke="#fff" stroke-width="2.5"/>
  <path d="m43.5 46 3.9 4 7.8-8" stroke="white" stroke-width="3.7" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
}
function dayState(i,s){
  if(stamps[i]) return '已打卡';
  if(i<s.elapsed) return '可补卡';
  if(i===s.current) return '今日';
  return '可预习';
}
function weekSteps(selected,mini=false){
  const s=weekStatus();
  return `<nav class="week-steps ${mini?'mini-steps':''}" aria-label="七天学习日程">${weekDays.map((day,i)=>{
    const checked=!!stamps[i],label=dayState(i,s);
    const shortName=day.short||['入门','提问','核查','办公','绘画','编程','实战'][i];
    const status=i>s.elapsed && s.start?shortDate(s.start+i):label;
    const name='第 '+(i+1)+' 天，'+day.label+'，'+label;
    const today=s.elapsed===i&&!checked;
    return `<a href="${weekLink(i)}" aria-label="${name}" title="${name}" class="day-step ${checked?'stamped':''} ${today?'is-today':''} ${i===selected?'selected':''}" ${i===selected?'aria-current="step"':''}>
      <span class="day-dot">${checked?icon('check',mini?17:20):i+1}</span>
      ${mini?'':`<span class="day-name">${day.label}</span><span class="day-short">${shortName}</span><span class="day-status">${status}</span>`}
    </a>`;
  }).join('')}</nav>`;
}
function weekBanner(){
  const s=weekStatus(),i=s.current,day=weekDays[i];
  const line=s.finished?'已完成全部 7 天，回顾你的练习作品':(i<s.elapsed?'待补卡':'第 '+(i+1)+' 天')+' · '+day.label+(stamps[i]?' · 今日已打卡':'');
  const button=s.finished?'查看成果':stamps[i]?'查看计划':i<s.elapsed?'去补打卡':passedToday(byId(day.lesson))?'去打卡':'今日任务';
  return `<section class="week-banner" aria-label="7 天 AI 入门打卡">
    <a class="banner-name" href="#week">${stampIcon()}<div><h2>7 天 AI 入门打卡</h2><p>${line}</p></div></a>
    ${weekSteps(i,true)}
    <div class="week-cta"><span>已打卡 <b>${s.total}</b> / 7 天</span><a href="#week" class="btn primary">${button}</a></div>
  </section>`;
}
function dayAction(i){
  const s=weekStatus(),l=byId(weekDays[i].lesson);
  const missing=i<s.elapsed;
  if(stamps[i]){
    const next=s.finished?'<a href="#path" class="btn secondary">探索学习路径</a>':s.missed>=0?`<a class="btn secondary" href="${weekLink(s.missed)}">补打第 ${s.missed+1} 天</a>`:i!==s.current?`<a class="btn secondary" href="${weekPath}">查看今日任务</a>`:i<6?`<a class="btn secondary" href="${weekLink(i+1)}">预习明天的任务</a>`:'';
    return `<div class="signed-day">${icon('check',20)}第 ${i+1} 天已打卡 · ${shortDate(stamps[i])}</div>${next}`;
  }
  if(i>s.elapsed){
    const unlock=s.start?shortDate(s.start+i)+' 开放打卡':'从第 1 天打卡后按日开放';
    return `<p>${unlock}，可以提前完成课程和练习。</p><a href="${weekPath}" class="btn secondary">查看今日任务</a>`;
  }
  const passed=passedToday(l);
  return `<button class="btn primary" data-action="stamp" data-day="${i}" ${passed?'':'disabled'}>${icon('check')} ${missing?'补打第 '+(i+1)+' 天':'完成今日打卡'}</button>
    <p>${passed?'已答对本节练习，点击按钮记录打卡。':'答对上面的练习题即可打卡，草稿选填。'}</p>`;
}
function weeklyQuiz(l){
  if(!passedToday(l)) return quiz(l,'week');
  return `<div class="quiz reviewed"><div class="quiz-head"><h2>${icon('quiz')}随堂练习</h2><span class="passed-label">${icon('check',16)}已完成</span></div>
    <h3>${l.question}</h3><div class="answer correct"><span>${'ABC'[l.correct]}</span>${l.options[l.correct]}</div>
    <div class="feedback right">${l.why}</div>
    <button class="plain redo" data-action="redo" data-key="${l.id}">${icon('refresh',16)}再练一次</button></div>`;
}
function weekView(n){
  const s=weekStatus(),i=Number.isInteger(n)&&n>=1&&n<=7?n-1:s.current;
  const day=weekDays[i],l=byId(day.lesson);
  const key='week-'+i;
  const stampDate=s.start?(stamps[i] && stamps[i]!==s.start+i?'原定 ':'')+shortDate(s.start+i):'';
  const heading=s.finished?'7 天入门计划已完成':'7 天 AI 入门打卡';
  const desc=s.finished?'你已完成全部 7 个学习任务。选择任意一天，回顾你的练习和草稿。':'每天约 15 分钟，学一节课，动手练一练。';
  const counter=`<div class="week-counter"><div>已打卡 <strong>${s.total}</strong> / 7 天</div>${progress(s.total,7)}</div>`;
  const dayLabel=stamps[i]?'已打卡':i===s.elapsed?'今日任务':i>s.elapsed?'提前预习':'待补打卡';
  return `<div class="wrap subpage week-view">${browse(heading,desc,counter)}
    <nav class="plan-tabs tabs" aria-label="选择打卡计划"><a href="#week" aria-current="true">AI 入门 7 天</a><a href="#pyweek">Python 100 天</a></nav>
    <section class="week-board panel">
      ${weekSteps(i)}
    </section>
    <div class="week-layout" data-day="${i}">
      <section class="panel day-work">
        <div class="day-kicker"><span>第 ${i+1} 天 · ${dayLabel}</span>${stampDate?' '+stampDate:''}</div>
        <h2>${day.goal}</h2>
        <a class="day-course" href="${slug(l)}/week">
          <span class="${art(l.c)}"></span>
          <div><small>${l.c.title} · 第 ${l.i+1} 节</small><h3>${l.title}</h3></div>
          <span class="lesson-open">${icon('book',17)}${done(l.id)?'复习课程':'阅读课程'}</span>
        </a>
        <p class="day-idea">${l.idea}</p>
        <section class="task">
          <h3>${icon('pencil',19)}动手练习</h3>
          <p>${day.task}</p>
          <textarea maxlength="4000" rows="3" id="draft" data-key="${key}" aria-label="第 ${i+1} 天练习草稿" placeholder="${day.hint}">${esc(state.drafts[key]||'')}</textarea>
          <small id="draft-info">${persistent?'选填 · 草稿仅保存在当前浏览器':'当前浏览器未开启存储，记录仅在本页有效'}</small>
          <details><summary>查看参考示例</summary><p>${day.example}</p></details>
        </section>
      </section>
      <aside class="panel day-check">
        <div id="week-quiz">${weeklyQuiz(l)}</div>
        <div class="day-action" aria-live="polite">${dayAction(i)}</div>
      </aside>
    </div>
    <p class="week-help">${icon('clock',16)}<span>从第一次打卡当天算起，每天按本地日期开放打卡。可以提前学习，漏掉的日子随时能补。打卡记录只保存在当前浏览器。</span></p>
  </div>`;
}
function updateAction(l){
  const box=$('.day-action');
  if(box)box.innerHTML=dayAction(weekIndex(l.id));
}
function recordStamp(index){
  const day=weekDays[index],s=weekStatus();
  if(!day||stamps[index]||s.elapsed<index||!passedToday(byId(day.lesson)))return;
  stamps[index]=s.today;
  try{localStorage.setItem(weekKey,JSON.stringify(stamps))}catch{persistent=false}
  // Preserve the day being viewed when a late check-in changes the default day.
  if(location.hash===weekPath && weekStatus().current!==index) history.replaceState(null,'',weekLink(index));
  render(false);
  const complete=weekStatus().finished;
  tell(!persistent?'打卡已记录，仅在本页有效':complete?'恭喜完成 7 天入门计划！':'第 '+(index+1)+' 天打卡成功！');
  $('.signed-day')?.scrollIntoView({block:'nearest'});
}
let lastCalendarDay=dateIndex();
function refreshWeekDate(){
  const now=dateIndex();
  if(lastCalendarDay===now) return;
  lastCalendarDay=now;
  if($('.week-layout, .week-banner, .daily-plan, .daily-banner'))render(false);
}
window.addEventListener('focus',refreshWeekDate);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshWeekDate()});
setInterval(refreshWeekDate,30000);
