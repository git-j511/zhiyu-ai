'use strict';

// Reuse the original seven-day date array by ordinal, independently of the new exercises.
const pyStampKey='zhiyu.pycheckins.v1';
let pyStamps=loadStamps(pyStampKey,pythonWeek);
const dayLink=i=>'#pyweek/'+(i+1);
const solvedDays=()=>pythonWeek.filter(d=>testPassed(d,1)).length;
const trackStart=i=>i-i%10;
const pyLabels=[
  '初识','输出','变量','运算','分支','循环','筛选','列表','切片','元组',
  '字符串','集合','字典','函数','质数','参数','排序','类','继承','状态',
  '异常','序列化','CSV','列号','区域','模板','PDF','像素','通知','匹配',
  '生成器','HTML','布局','路径','管道','主键','表结构','更新','查询','权限',
  '排名','视图','索引','事务','分区','路由','模型','异步','会话','报表',
  '日志','中间件','字段','REST','分页','缓存','事件','定时','测试','上线',
  '采集','解析','并发','等待','清洗','指标','版本','形状','掩码','点积',
  '广播','对齐','填充','分组','合并','窗口','透视表','柱状图','折线图','分箱',
  '切分','近邻','决策树','贝叶斯','回归','聚类','集成','神经元','词袋','F1',
  '协作','容器','慢查询','接口','报名','测试','订单','性能','面试','结课'
];
function dailyBanner(){
  const s=weekStatus(pyStamps);
  return `<a class="daily-banner" href="#pyweek">
    <span class="art art-8" aria-hidden="true"></span>
    <div><h2>Python 100 天打卡</h2><p>${s.finished?'全部打卡完成，可随时复习':`第 ${s.current+1} 天 · ${pythonWeek[s.current].title}`}</p></div>
    <div class="daily-mini">已打卡 ${s.total} 天 · 已通过 ${solvedDays()} 题${progress(s.total,100)}</div>
    <span class="btn primary">${s.finished?'回顾课程':'进入计划'}</span></a>`;
}
function dailyState(i,s){
  if(pyStamps[i])return '已打卡';
  if(i<s.elapsed)return '可补卡';
  return i===s.elapsed?'今日任务':'提前预习';
}
function dailyStrip(i,s){
  const start=trackStart(i);
  return pythonWeek.slice(start,start+10).map(l=>{
    const k=l.i, passed=testPassed(l,1);
    const label=`第 ${k+1} 天 · ${l.title} · ${dailyState(k,s)}${passed?' · 已通过':''}`;
    return `<a href="${dayLink(k)}" class="${pyStamps[k]?'marked':''}" title="${label}" aria-label="${label}" ${k===i?'aria-current="step"':''}>
      <b>${pyStamps[k]?icon('check',15):''}${String(k+1).padStart(2,'0')}</b><span>${pyLabels[k]}</span>
      ${k===s.elapsed&&!pyStamps[k]?'<i></i>':passed&&!pyStamps[k]?'<i class="done-dot"></i>':''}</a>`;
  }).join('');
}
function dailyAction(i,s){
  const passed=testPassed(pythonWeek[i],1);
  if(pyStamps[i])return `<div class="signed-day">${icon('check',19)} 第 ${i+1} 天已打卡 · ${shortDate(pyStamps[i])}</div>
    ${!passed&&i<7?'<p>原有打卡已保留，今天的新编程题可以随时补练。</p>':''}
    ${s.finished?'<p>已集齐 100 天打卡！打开目录可以回顾每一天的代码。</p>':s.missed!==-1?`<a href="${dayLink(s.missed)}">去补第 ${s.missed+1} 天</a>`:''}`;
  if(i>s.elapsed){
    const msg=s.start?`${shortDate(s.start+i)} 开放打卡`:'从第 1 天打卡后按日开放';
    return `<p>${passed?'预习已通过，进度已记录。':'今天可以提前练习。'}${msg}。</p><a href="#pyweek">回到今日任务</a>`;
  }
  return `<button class="btn primary" data-action="py-stamp" data-day="${i}" ${passed?'':'disabled'}>${icon('check',18)}${i<s.elapsed?'补打第 '+(i+1)+' 天':'完成今日打卡'}</button>
    <p>${passed?'三组测试已通过，点击按钮记录打卡。':'提交代码并通过三组测试后，即可打卡。'}</p>`;
}
function dailyHeader(s){
  return `<div>已打卡 <b>${s.total}</b> / 100 天 <span>已通过 ${solvedDays()} 题</span></div>${progress(s.total,100)}`;
}
function dailyBadge(i,s){
  const date=pyStamps[i]??(s.start?s.start+i:null);
  return `<span>第 ${i+1} 天 · ${dailyState(i,s)}</span>${date?shortDate(date):''}`;
}
function dailyResult(i){
  return testPassed(pythonWeek[i],1)?`<span class="daily-passed">${icon('check',15)}已通过</span>`:'';
}
function refreshDaily(i){
  if(!$('.daily-plan'))return;
  const s=weekStatus(pyStamps);
  $('.daily-count').innerHTML=dailyHeader(s);
  $('.daily-badge').innerHTML=dailyBadge(i,s);
  $('.daily-result').innerHTML=dailyResult(i);
  $('.daily-action').innerHTML=dailyAction(i,s);
  $('.daily-strip').innerHTML=dailyStrip(i,s);
  $('.today-link').textContent=jumpLabel(s);
}
function stampDaily(i){
  const l=pythonWeek[i],s=weekStatus(pyStamps);
  if(!l||pyStamps[i]||i>s.elapsed||!testPassed(l,1))return;
  pyStamps[i]=s.today;
  try{localStorage.setItem(pyStampKey,JSON.stringify(pyStamps))}catch{persistent=false}
  if(location.hash==='#pyweek'&&weekStatus(pyStamps).current!==i)history.replaceState(null,'',dayLink(i));
  refreshDaily(i);
  tell(!persistent?'已打卡，记录仅在本页有效':weekStatus(pyStamps).finished?'恭喜完成 Python 100 天打卡！':`第 ${i+1} 天打卡成功！`);
  $('.signed-day')?.scrollIntoView({block:'nearest'});
}
function syncDaily(){
  const page=$('.daily-plan');
  if(page)refreshDaily(Number(page.dataset.index));
  else if(!document.querySelector('dialog[open]')&&$('.daily-banner, .py-hub')&&!$('.py-code:focus'))render(false);
}
window.addEventListener('storage',event=>{
  if(event.key!==pyStampKey&&event.key!==null)return;
  pyStamps=loadStamps(pyStampKey,pythonWeek);
  syncDaily();
});
async function runDemo(btn){
  const l=pythonWeek[btn.dataset.day],out=$('.demo-out');
  if(btn.disabled||!l)return;
  btn.disabled=true;
  out.hidden=false;
  out.textContent='正在运行…';
  try{
    const [res]=await pythonRun(l.demo,['']);
    out.textContent=res.error?explainPy(res.error):'输出\n'+res.out;
  }catch(e){out.textContent=e.message}
  finally{btn.disabled=false}
}
function chapterLinks(l){
  const labels={62:['网络请求','HTML 解析'],63:['多线程','多进程','异步 I/O','综合应用'],100:['GitHub 补充阅读']};
  return l.refs.map((path,k)=>{
    const url=pySource+'/blob/master/'+path.split('/').map(encodeURIComponent).join('/');
    return `<a href="${url}" target="_blank" rel="noopener noreferrer">${icon('book',16)}${labels[l.i+1]?.[k]||'阅读 GitHub 原课'} ↗</a>`;
  }).join('');
}
function jumpLabel(s){
  return s.finished?'回顾计划':s.elapsed>=100?'去补卡':'回到今天';
}
const singleColumn=window.matchMedia('(max-width:900px)');
function placeHints(){
  const hints=$('.daily-plan .daily-work .lab-hints');
  if(!hints)return;
  if(singleColumn.matches)$('.daily-code .problem').after(hints);
  else $('.daily-read').append(hints);
}
singleColumn.addEventListener('change',placeHints);
function dailyView(n){
  const s=weekStatus(pyStamps);
  const i=Number.isInteger(n)&&n>=1&&n<=pythonWeek.length?n-1:s.current;
  const l=pythonWeek[i],p=l.problems[0],start=trackStart(i);
  const artNo=[8,9,10,10,9,8,11,11,9,8][start/10];
  const today=jumpLabel(s);
  return `<div class="wrap subpage daily-plan" data-index="${i}">
    <div class="page-head">
      <div><h1><span>Python</span> 100 天打卡${glint}</h1>
      <p>每天一节微课，一道编程题。<a href="#week">切换到 AI 入门 7 天</a></p></div>
      <div class="daily-count">${dailyHeader(s)}</div>
    </div>
    <section class="daily-nav panel" aria-label="阶段导航">
      <div class="daily-toolbar">
        <div><button data-action="directory" aria-haspopup="dialog">${icon('grid',17)}全部目录</button>
        <strong>第 ${start+1}–${start+10} 天<span> · ${l.track}</span></strong></div>
        <div><a href="#pyweek" class="today-link">${today}</a>
          <div class="track-move">${start>0?`<a href="${dayLink(start-10)}" aria-label="上一阶段">‹</a>`:'<span>‹</span>'}
          ${start<90?`<a href="${dayLink(start+10)}" aria-label="下一阶段">›</a>`:'<span>›</span>'}</div>
        </div>
      </div>
      <nav class="daily-strip" aria-label="选择学习日期">${dailyStrip(i,s)}</nav>
    </section>
    <div class="daily-work py-section">
      <article class="panel daily-read">
        <div class="daily-lead">
          <div><div class="day-kicker daily-badge">${dailyBadge(i,s)}</div><h2>${esc(l.title)}</h2></div>
          <span class="art art-${artNo}" aria-hidden="true"></span>
        </div>
        <p class="daily-idea">${esc(l.idea)}</p>
        <div class="daily-example">
          <div><b>课堂示例</b><button data-action="run-demo" data-day="${i}">${icon('play',14)}运行示例</button></div>
          <pre>${esc(l.demo)}</pre>
          <pre class="demo-out" role="status" hidden></pre>
        </div>
        <div class="daily-refs"><a href="${studioLink(l,0)}">${icon('pencil',16)}在编译器中修改示例</a>${chapterLinks(l)}</div>
        ${analysisExamples[i+1]?dataExampleButton(i+1):i>=20&&i<99?'<p class="sim-note">站内用样例数据练习核心逻辑。工具安装与项目实践可参考原教程。</p>':''}
        ${dayBankEntry(i+1)}
        <div class="lab-hints">
          <details><summary>解题提示</summary><p>${esc(p.hint)}</p></details>
          <details><summary>参考解法</summary><pre>${esc(p.answer)}</pre></details>
        </div>
      </article>
      <section class="panel daily-code">
        <div class="daily-task-title"><span>${icon('pencil',17)}编程练习</span><div class="daily-result">${dailyResult(i)}</div></div>
        <div class="problem"><h2>${esc(p.name)}</h2><p>${esc(p.text)}</p>
        <div class="io-sample"><div>输入示例<pre>${esc(p.tests[0][0])}</pre></div><div>期望输出<pre>${esc(p.tests[0][1])}</pre></div></div></div>
        ${editor(l,1)}
        <div class="daily-action day-action" aria-live="polite">${dailyAction(i,s)}</div>
      </section>
    </div>
    <nav class="daily-links" aria-label="切换任务">
      ${i>0?`<a href="${dayLink(i-1)}">‹ 上一天<span> · ${esc(pythonWeek[i-1].title)}</span></a>`:'<a href="#python">‹ Python 练习室</a>'}
      ${i<99?`<a href="${dayLink(i+1)}">下一天<span> · ${esc(pythonWeek[i+1].title)}</span> ›</a>`:'<a href="#mine">我的学习 ›</a>'}
    </nav>
    <p class="week-help">${icon('clock',16)}<span>从首次打卡起，按本地日期每天开放一次新打卡。可提前学习，也可补卡。代码与进度仅保存在当前浏览器。判题只检查三组输出，写法可对照参考解法。</span></p>
    <p class="py-note">课程顺序参考骆昊的 <a target="_blank" rel="noopener noreferrer" href="${pySource}">Python-100-Days</a>，本站独立编写微课、示例与练习。<a href="#python">返回 Python 练习室</a></p>
    <dialog id="day-directory" aria-labelledby="directory-title">
      <header><div><h2 id="directory-title">100 天课程目录</h2><button data-action="close" class="icon-button" aria-label="关闭目录">${icon('close')}</button></div>
      <div><input id="day-find" type="search" placeholder="搜索天数、课程或习题" aria-label="搜索天数、课程或习题" maxlength="60">
      <select id="day-filter" aria-label="按进度筛选"><option value="all">全部进度</option><option value="makeup">可补卡</option><option value="stamped">已打卡</option><option value="todo">未通过</option><option value="passed">已通过</option></select></div></header>
      <div class="day-tree"></div>
    </dialog>
  </div>`;
}
function listDays(){
  const query=$('#day-find').value.trim().toLowerCase().replace(/\s/g,'');
  const filter=$('#day-filter').value,s=weekStatus(pyStamps);
  const current=Number($('.daily-plan').dataset.index);
  const content=trackNames.map((title,g)=>{
    const part=pythonWeek.slice(g*10,g*10+10);
    const choices=part.filter(l=>{
      const i=l.i,passed=testPassed(l,1);
      const matches=/^\d+$/.test(query)?Number(query)===i+1:
        [title,l.title,l.problems[0].name,pyLabels[i],'第'+(i+1)+'天','day'+(i+1)].some(x=>x.toLowerCase().replace(/\s/g,'').includes(query));
      const show={all:true,makeup:!pyStamps[i]&&i<s.elapsed,stamped:!!pyStamps[i],passed,todo:!passed};
      return matches&&show[filter];
    });
    return !choices.length?'':`<section><h3>${g*10+1}–${g*10+10} · ${title}<small>已打卡 ${part.filter(l=>pyStamps[l.i]).length}/10</small></h3>
      ${choices.map(l=>`<a href="${dayLink(l.i)}" ${l.i===current?'aria-current="step"':''}>
        <b>${String(l.i+1).padStart(2,'0')}</b><div>${esc(l.title)}<small>${esc(l.problems[0].name)}</small></div>
        <span>${testPassed(l,1)?icon('check',15)+' 已通过 · ':''}${dailyState(l.i,s)}</span></a>`).join('')}</section>`;
  }).join('');
  $('.day-tree').innerHTML=content||'<p>没有匹配的课程，请更换搜索词或筛选条件。</p>';
  $('.day-tree').scrollTop=0;
}
function openDays(){
  const dlg=$('#day-directory');
  $('#day-find').value='';
  $('#day-filter').value='all';
  $('#day-find').oninput=listDays;
  $('#day-filter').onchange=listDays;
  listDays();
  dlg.showModal();
  $('.day-tree [aria-current]')?.scrollIntoView({block:'center'});
}
