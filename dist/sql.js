'use strict';

// A reusable interpreter with a fresh private SQLite database for every script.
// Message input contains SQL and metadata, never an executable Python program.
let sqlWorker=null,sqlJob=null,sqlIdle;
function terminateSQL(){
  clearTimeout(sqlIdle);
  if(sqlWorker){
    sqlWorker.terminate();
    if(sqlWorker.url.startsWith('blob:'))URL.revokeObjectURL(sqlWorker.url);
    sqlWorker=null;
  }
}
function leaveSQL(){
  if(sqlJob)sqlJob.abort();
  clearTimeout(sqlIdle);
  if(sqlWorker)sqlIdle=setTimeout(terminateSQL,45000);
}
function requestSQL(request){
  if(sqlJob)sqlJob.abort();
  clearTimeout(sqlIdle);
  return new Promise((resolve,reject)=>{
    let timer;
    const finish=(err,value)=>{
      if(sqlJob!==job)return;
      clearTimeout(timer);sqlJob=null;
      if(err){terminateSQL();reject(new Error(err))}
      else{sqlIdle=setTimeout(terminateSQL,120000);resolve(value)}
    };
    const job=sqlJob={abort:()=>finish('已停止运行。')};
    const send=()=>{
      clearTimeout(timer);
      timer=setTimeout(()=>finish('执行超过 6 秒，已停止。请检查连接条件或递归终止条件。'),6000);
      sqlWorker.postMessage(request);
    };
    timer=setTimeout(()=>finish('SQL 引擎加载超时，请重试。'),45000);
    const bind=()=>{
      sqlWorker.onerror=e=>{e.preventDefault();finish('无法启动 SQL 引擎，请刷新页面重试。')};
      sqlWorker.onmessage=({data})=>{
        if(sqlJob!==job)return;
        if(data.type==='ready')send();
        else if(data.type==='result')finish('',data.value);
        else finish('SQL 引擎未能启动。'+data.message);
      };
    };
    if(sqlWorker){bind();send();return}
    getPythonBundle().then(bundle=>{
      if(sqlJob!==job)return;
      const body='('+pythonStudioWorker.toString()+')()';
      const url=location.protocol==='file:'?'data:text/javascript;charset=utf-8,'+encodeURIComponent(body)
        :URL.createObjectURL(new Blob([body],{type:'text/javascript'}));
      sqlWorker=new Worker(url,{type:'module'});
      sqlWorker.url=url;bind();
      sqlWorker.postMessage({bundle,sqlProgram});
    }).catch(()=>finish('未能加载 SQL 引擎。请检查网络或离线文件是否完整。'));
  });
}

const sqlDatabases={
  school:{name:'校园选课',label:'school',sample:`-- 统计每位学生的选课数，包含未选课的学生
SELECT s.stu_name AS 姓名, COUNT(r.rec_id) AS 选课数
FROM tb_student AS s
LEFT JOIN tb_record AS r ON r.stu_id = s.stu_id
GROUP BY s.stu_id, s.stu_name
ORDER BY 选课数 DESC, s.stu_id;`},
  srs:{name:'选课附录',label:'SRS',sample:`-- 附录使用 sid、cid 表示学号与课程号
SELECT cid AS 课程号, ROUND(AVG(score), 1) AS 平均分
FROM tb_record
GROUP BY cid
ORDER BY 课程号;`},
  hrs:{name:'员工人事',label:'HRS',sample:`-- 哪些部门还没有员工？
SELECT d.dname AS 部门, COUNT(e.eno) AS 人数
FROM tb_dept AS d
LEFT JOIN tb_emp AS e ON d.dno = e.dno
GROUP BY d.dno, d.dname
ORDER BY 人数 DESC;`},
  json:{name:'用户标签',label:'JSON',sample:`-- 找出喜欢电影的用户
SELECT user_id AS 编号, user_tags AS 标签
FROM tb_users_tags
WHERE JSON_CONTAINS(user_tags, '10');`},
  shop:{name:'电商交易',label:'Hive',sample:`-- 统计各品类的实付总额
SELECT goods_category AS 品类,
       ROUND(SUM(pay_amount), 2) AS 实付
FROM fact_user_trade
GROUP BY goods_category
ORDER BY 实付 DESC;`}
};
const sqlTables={tb_student:'学生',tb_college:'学院',tb_teacher:'教师',tb_course:'课程',tb_record:'选课',tb_temp:'临时数据',tb_dept:'部门',tb_emp:'员工',tb_test:'登录标识',tb_users_tags:'用户标签',dim_user_info:'用户信息',fact_user_trade:'交易明细',v_user_categories:'品类视图',v_user_categories_map:'笔数视图'};
function sqlSpec(p){
  if(!p)return {task:0,db:'school'};
  const db=p.title.startsWith('SRS ·')?'srs':p.title.startsWith('HRS ·')||p.day===42||p.day===41&&p.line>=158?'hrs':p.day===41?'json':p.day===45?'shop':'school';
  return {task:p.day*1000+p.line,db};
}
const sqlLessons=()=>bankList.filter(l=>l.lang==='sql');
function sqlProgress(){
  const list=sqlLessons();
  return list.filter(l=>testPassed(l,1)).length+' / '+list.length;
}
function sqlRules(l){
  if(!l)return '多条语句用分号分隔。每次运行从初始数据开始，表和数据的修改仅在本次脚本内有效。';
  const p=l.problems[0],t=l.day*1000+p.line;
  if(t===37009)return '创建并选择数据库后，用 -- 注释依次写出五张表的英文全名。';
  if(l.day===40)return '使用模拟账户和权限清单判题，不影响任何真实账号。';
  if(t===42138)return '模拟 MySQL 函数。支持单条 RETURN 表达式，提交时会测试不同的文本与长度。';
  if(t===42188)return '模拟 MySQL 过程。只写定义，系统会在一次性数据副本上调用并比较调薪前后的记录。';
  if(l.day===43)return '使用 SQLite 执行计划模拟对照。前缀索引转换为表达式索引。';
  if(l.day===45&&p.line<300)return '模拟 Hive 表定义与分区元数据。不会读取文件系统。';
  if(l.day===45&&[437,442].includes(p.line))return '本题模拟 Hive 抽样。使用固定种子或稳定分桶，在多组交易上验证抽样结果。';
  if(l.day===37||l.day===38||t===41025)return '按操作后的表结构或数据判题。每次运行重建练习库，修改不会保留。';
  if(l.day===45)return '使用 Hive 兼容函数与东八区时间。判题会切换数据，验证查询或视图结果。';
  return '按查询结果判题。保留重复记录，按题目要求比较列和行的顺序。';
}
function sqlGrid(data,caption){
  const value=v=>v===null?'<i>NULL</i>':v===''?'<i>空串</i>':esc(v);
  return `<div class="sql-set"><div class="sql-set-title"><b>${esc(caption||data.title)}</b><span>${data.rows.length} 行 · ${data.columns.length} 列</span></div>
    <div class="sql-scroll" tabindex="0" role="region" aria-label="${esc(caption||data.title)}">
      <table><thead><tr><th scope="col" class="sql-num">#</th>${data.columns.map(x=>`<th scope="col">${esc(x)}</th>`).join('')}</tr></thead>
      <tbody>${data.rows.map((row,i)=>`<tr><th scope="row" class="sql-num">${i+1}</th>${row.map(x=>`<td>${value(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>
      ${!data.rows.length?'<div class="sql-no-data">没有符合条件的记录</div>':''}</div></div>`;
}
function sqlExerciseInfo(l){
  const p=l.problems[0],t=sqlSpec(p).task;
  const main=p.text.split('\n')[0];
  const tip=t===37009?'请创建并选择 school 数据库，再用注释列出五张表的英文名称和建表顺序。':'';
  const more=(p.also||[]).map(alt=>bankVendorLink({file:alt.file||l.file,line:alt.line},'另见')).join('');
  return `<div class="sql-task-info">
    <div class="bank-line">${bankTag(l)}<small>NO. ${bankNumber(l)}</small><span class="bank-status">${bankStatus(l)}</span>${favoriteButton(l)}</div>
    <h1>${esc(l.title)}</h1><p>${esc(main)}</p>${tip?`<p>${tip}</p>`:''}
    ${p.text.includes('\n')?`<details class="sql-fields"><summary>字段说明</summary><p>${esc(p.text.split('\n').slice(1).join('\n'))}</p></details>`:''}
    <div class="sql-help">
      <details><summary>解题提示</summary><p>${esc(p.hint)}</p></details>
      <details><summary>验收要点</summary><ul>${l.checks.map(c=>`<li>${esc(c)}</li>`).join('')}</ul></details>
      <details><summary>参考解法</summary><pre>${esc(p.answer)}</pre><button data-sql="answer">载入参考解法</button></details>
    </div>
    <div class="daily-refs"><a href="${dayLink(l.day-1)}">${icon('book',16)}第 ${l.day} 天课程</a>${bankVendorLink(l)}${more}</div>
    </div>`;
}
function sqlPage(l,chosen){
  const question=!!l,spec=sqlSpec(l?.problems[0]);
  const db=question?spec.db:Object.hasOwn(sqlDatabases,chosen)?chosen:'school';
  const database=sqlDatabases[db],name=question?`练习 ${bankNumber(l)}`:'自由练习';
  const type=spec.task===42138||spec.task===42188||l?.day===40?'语法模拟':db==='shop'?'Hive 兼容':'MySQL 兼容';
  const returnLink=bankRoute;
  const key=question?taskKey(l,1):'sql/free/'+db;
  const initial=question?'':database.sample;
  const draft=pyState.drafts[key]??initial;
  const related=sqlLessons().filter(row=>sqlSpec(row.problems[0]).db===db);
  const selected=related.find(row=>row.problems[0].answer.startsWith('SELECT')&&!testPassed(row,1))||related.find(row=>!testPassed(row,1))||related[0];
  return `<div class="wrap subpage sql-studio ${l?'bank-detail sql-exercise':''}" data-current-question="${l?.id||''}" data-db="${db}">
    ${l?`<div class="sql-top"><nav class="crumb"><a href="${returnLink}">返回题库</a><span>/</span><a href="#bank/t=SQL">SQL 专项</a><span>/</span>第 ${l.day} 天</nav>
       <div><a href="#sql/${db}">${icon('database',17)}自由编程</a><button data-review="${l.id}" aria-pressed="${!!bankState.review[l.id]}">${bankState.review[l.id]?'移出复习':'加入复习'}</button></div></div>`:
    `<div class="page-head"><div><h1><span>SQL</span> 编译器${glint}</h1><p>选择示例库，查看表结构，写 SQL 查询数据。</p></div>
      <div class="studio-links"><a class="btn secondary" href="#compiler">Python 编译器</a>
      <a class="btn primary" href="#bank/t=SQL">${icon('quiz',17)}SQL 题库 · ${sqlLessons().length} 题</a></div></div>`}
    <div class="sql-layout">
      <aside class="sql-left panel">
        ${l?sqlExerciseInfo(l):''}
        <div class="sql-explorer">
          <div class="sql-label"><h2>${icon('database',19)}${l?'本题数据':'示例数据库'}</h2><span>${type}</span></div>
          ${question?`<div class="sql-db-name">${database.name}<small>${database.label}</small></div>`:
            `<div class="sql-pick"><select id="sql-db" aria-label="选择示例数据库">${Object.entries(sqlDatabases).map(([k,x])=>`<option value="${k}" ${k===db?'selected':''}>${x.name} · ${x.label}</option>`).join('')}</select></div>`}
          <button data-sql="toggle" aria-expanded="false">查看表结构与数据</button>
          <div class="sql-schema"><p>正在准备示例数据…</p></div>
          <small class="sql-tiny">展开查看字段，点击字段名插入代码。</small>
        </div>
        ${!l?`<div class="sql-suggest"><div><b>SQL 练习进度</b><span>${sqlProgress()}</span></div>${progress(sqlLessons().filter(x=>testPassed(x,1)).length,sqlLessons().length)}
         <a href="${bankLink(selected)}" data-sql-practice>${icon('pencil',17)}练一题 · ${esc(selected.title)}</a>
         <div class="sql-pick"><select id="sql-jump" aria-label="选择本库练习"><option value="">本库练习 · ${related.length} 题</option>${related.map(x=>`<option value="${x.id}">${testPassed(x,1)?'✓ ':''}${bankNumber(x)} · ${esc(x.title)}</option>`).join('')}</select></div></div>`:''}
      </aside>
      <section class="sql-space">
        <div class="sql-writer panel">
          <div class="sql-label"><h2>${icon('pencil',19)}${name}</h2><div class="sql-tools">
            <button data-sql="undo" hidden>撤销</button>
            <button data-sql="reset">${icon('refresh',15)}${question?'重置':'恢复示例'}</button>
            <button data-sql="save">${icon('layers',16)}下载 .sql</button>
          </div></div>
          <div class="sql-pad">
            <div class="sql-filename"><b>SQL</b>${l?'exercise_'+bankNumber(l):db}.sql<span>${database.label} · ${l?'题目副本':'练习副本'}</span></div>
            <div class="sql-edit"><pre class="sql-gutter" aria-hidden="true"></pre>
              <div><pre class="sql-color" aria-hidden="true"></pre><textarea id="sql-code" spellcheck="false" autocomplete="off" autocorrect="off" autocapitalize="off" wrap="off" aria-label="${l?'SQL 作答':'SQL 源代码'}" maxlength="30000" placeholder="在这里写 SQL，多条语句用分号分隔">${esc(draft)}</textarea></div></div>
            <div class="sql-cmd"><span>Ctrl + Enter 运行</span><button data-sql="stop" hidden>停止运行</button>
              <button data-sql="run" class="${l?'':'highlight'}">${icon('play',14)}运行 SQL</button>
              ${l?'<button data-sql="judge" class="highlight">提交判题</button>':''}</div>
          </div>
          <div class="sql-caption"><span id="sql-saved">${icon('check',15)}草稿保存在当前浏览器</span><span>每次运行恢复初始数据</span></div>
        </div>
        <div class="sql-result panel" aria-live="polite">
          <div class="sql-label"><h2>${icon('grid',18)}运行结果</h2><span id="sql-state">准备中</span></div>
          <div id="sql-output"><div class="sql-empty">${l?'运行可预览数据，提交后检查答案并记录进度。':'点击「运行 SQL」查看查询结果，也可以在示例库中预览数据表。'}</div></div>
        </div>
        <p class="sql-guide">${esc(sqlRules(l))}</p>
      </section>
    </div>
    ${l?bankNeighbors(l):''}
    <details class="sql-info"><summary>SQL 运行环境与判题说明</summary><p>程序在浏览器的 SQLite 内存库运行。支持常用查询、窗口函数、表与视图、数据写入和事务。使用 MySQL 或 Hive 语法时，仅兼容本课程所需的部分语句和函数。权限、存储过程、外部表、分区和抽样采用教学模拟，不连接真实服务器。每次最多执行 24 条语句，每份结果最多 200 行，超时会自动停止。</p>
    <p>自动判题比对查询结果或执行后的数据库状态。指定别名、排序或语法的题目还会检查相应要求。未指定排序的查询可按任意行序返回。大部分题目还会用边界数据复验。曾经手动自查的题目保留原记录，提交并通过后才计入 SQL 判题进度。</p></details>
  </div>`;
}
function sqlPaint(code){
  const tokens=/--[^\n]*|\/\*[\s\S]*?\*\/|'(?:''|[^'])*'|"(?:""|[^"])*"|`[^`]*`|\b(?:select|as|distinct|from|where|case|when|then|else|end|null|is|in|between|on|over|partition|exists|like|regexp|not|and|or|asc|desc|group|by|order|having|limit|offset|inner|right|left|outer|join|using|cross|union|all|with|update|set|insert|into|delete|values|explain|begin|commit|rollback|create|database|use|table|alter|drop|primary|unique|foreign|key|index|references|view|grant|revoke|default|function|procedure|return|unsigned|int|text|varchar|date)\b|\b[a-z_][a-z_0-9]*(?=\s*\()|\b\d+(?:\.\d+)?\b/gi;
  let html='',from=0;
  for(const match of code.matchAll(tokens)){
    const t=match[0],type=/^[-/]/.test(t)?'comment':/^['"`]/.test(t)?'literal':/^\d/.test(t)?'digit':/^\s*\(/.test(code.slice(match.index+t.length))?'fn':'keyword';
    html+=esc(code.slice(from,match.index))+`<span class="${type}">${esc(t)}</span>`;from=match.index+t.length;
  }
  return html+esc(code.slice(from))+'\n';
}
function sqlSchema(tables,open){
  if(!tables.length)return '<p>当前练习库为空。请按题目要求创建数据库或表。</p>';
  return tables.map((t,i)=>`<div class="sql-table">
      <div><button aria-expanded="${i===open}" data-show-columns="${i}">${icon('grid',16)}<b>${esc(t.name)}</b><span>${esc(sqlTables[t.name]||'')}</span></button>
      <button data-preview="${i}" aria-label="预览 ${esc(t.name)}">预览</button></div>
      <div class="sql-columns" ${open===i?'':'hidden'}>${t.columns.map((col,j)=>`<button data-column="${i}/${j}" title="插入 ${esc(col.name)}">
        <span>${esc(col.name)}${col.pk?'<i>主键</i>':''}</span><small>${esc(col.type||'表达式')}</small></button>`).join('')}</div></div>`).join('');
}
function setupSQL(){
  const root=$('.sql-studio'),db=root.dataset.db;
  const l=bankLessons.get(root.dataset.currentQuestion);
  const p=l?.problems[0],spec={...sqlSpec(p),db};
  const code=$('#sql-code',root),paint=$('.sql-color',root),gutter=$('.sql-gutter',root);
  const status=$('#sql-state',root),output=$('#sql-output',root),schema=$('.sql-schema',root);
  const btn=action=>$('[data-sql="'+action+'"]',root);
  const key=l?taskKey(l,1):'sql/free/'+db;
  let tables=[],previous='',working=false;
  const state=(s,tag='')=>{status.className=tag;status.textContent=s};
  function sync(){
    paint.scrollTop=gutter.scrollTop=code.scrollTop;
    paint.scrollLeft=code.scrollLeft;
  }
  function update(write=true){
    paint.innerHTML=sqlPaint(code.value);
    gutter.textContent=code.value.split('\n').map((_,i)=>i+1).join('\n')+'\n';
    sync();
    if(write){
      pyState.drafts[key]=code.value;
      $('#sql-saved',root).textContent=savePython()?'✓ 已自动保存草稿':'未能保存，请下载备份';
      if(!working&&output.querySelector('.sql-set,.sql-feedback,.sql-error'))state('已编辑 · 请重新运行');
    }
  }
  function replace(s,undo=false){
    previous=code.value;code.value=s;code.scrollTop=code.scrollLeft=0;
    code.setSelectionRange(0,0);code.focus();update();
    btn('undo').hidden=undo;
  }
  function insert(s){
    code.setRangeText(s,code.selectionStart,code.selectionEnd,'end');update();code.focus();
  }
  function busy(on,starting=false){
    working=on;
    btn('run').hidden=on&&!starting;
    if(l)btn('judge').hidden=on&&!starting;
    btn('stop').hidden=!on||starting;
    code.readOnly=on&&!starting;
    $$('button[data-sql]:not([data-sql="stop"]),button[data-preview],button[data-column]',root).forEach(b=>{
      b.disabled=on&&(!starting||['run','judge'].includes(b.dataset.sql));
    });
  }
  function fail(e){
    state('运行未完成','error');
    output.innerHTML=`<div class="sql-error">${esc(e.message)}</div>`;
  }
  async function load(){
    busy(true,true);
    try{
      const data=await requestSQL({...spec,action:'schema'});
      if(!root.isConnected)return;
      if(data.error)throw Error(data.error);
      tables=data.schema;
      const first=tables.findIndex(t=>(l?p.text:sqlDatabases[db].sample).includes(t.name));
      schema.innerHTML=sqlSchema(tables,first<0?0:first);
      state('已就绪','ok');
      status.title='SQLite '+data.version;
    }catch(error){
      if(root.isConnected){schema.innerHTML='<button data-sql="retry">重新加载示例库</button>';fail(error)}
    }finally{busy(false)}
  }
  function onResult(result,judge){
    if(result.error){fail(Error(result.error));return}
    const tablesHTML=group=>(group||[]).map(t=>sqlGrid(t)).join('');
    let markup='';
    if(judge){
      const won=result.passed;
      if(won&&!testPassed(l,1)){
        pyState.passed.push(key);savePython();
      }
      recordBankResult(l,won);
      const count=result.tests.filter(t=>t.ok).length;
      state(won?'已通过':'未通过',won?'ok':'error');
      markup=`<div class="sql-feedback ${won?'ok':'error'}"><strong>${won?'全部通过':'再试一次'} · ${count} / ${result.tests.length}</strong>
        <ul>${result.tests.map(t=>`<li>${t.ok?'✓':'×'} ${esc(t.label)}${t.message?' · '+esc(t.message):''}</li>`).join('')}</ul></div>`;
    }else state('运行成功','ok');
    output.innerHTML=markup+tablesHTML(result.results)+(result.expected?`<details class="sql-expected"><summary>对照预期结果</summary>${tablesHTML(result.expected)}</details>`:'');
  }
  async function run(judge){
    if(working)return;
    if(!code.value.trim()){
      state('等待输入');output.innerHTML='<div class="sql-empty">请先在编辑器里写一条 SQL。</div>';code.focus();return;
    }
    busy(true);state(judge?'正在判题…':'正在执行…');
    output.replaceChildren();
    try{
      const r=await requestSQL({...spec,action:judge?'judge':'run',answer:judge?p.answer:undefined,code:code.value});
      if(root.isConnected)onResult(r,judge);
    }catch(e){if(root.isConnected)fail(e)}
    finally{busy(false)}
  }
  code.addEventListener('input',()=>update());
  code.addEventListener('scroll',sync);
  code.addEventListener('keydown',e=>{
    if(e.isComposing||code.readOnly)return;
    if(e.key==='Tab'&&!e.shiftKey&&!e.ctrlKey){e.preventDefault();insert('  ')}
    if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();run(false)}
  });
  $('#sql-db',root)?.addEventListener('change',e=>{location.hash='#sql/'+e.target.value});
  $('#sql-jump',root)?.addEventListener('change',e=>{
    const target=bankLessons.get(e.target.value);
    if(target){bankRoute='#bank/t=SQL';location.hash=bankLink(target)}
  });
  root.addEventListener('click',e=>{
    if(e.target.closest('[data-sql-practice]'))bankRoute='#bank/t=SQL';
    const button=e.target.closest('button');if(!button)return;
    const d=button.dataset;
    if('showColumns' in d){
      const show=button.getAttribute('aria-expanded')!=='true';
      button.setAttribute('aria-expanded',show?'true':'false');
      button.closest('.sql-table').lastElementChild.hidden=!show;
    }
    if('column' in d){
      const [a,b]=d.column.split('/');insert(tables[a].columns[b].name);
    }
    if('preview' in d){
      const t=tables[d.preview];
      const dialog=document.createElement('dialog');dialog.className='sql-modal';
      dialog.setAttribute('aria-label','示例数据预览');
      dialog.innerHTML=`<header><b>${esc(t.name)}</b><button class="icon-button" aria-label="关闭预览">${icon('close')}</button></header>
        ${sqlGrid({columns:t.columns.map(col=>col.name),rows:t.rows},'初始数据')}
        <button class="btn secondary sql-insert">插入查询语句</button>`;
      $('header button',dialog).onclick=()=>dialog.close();
      $('.sql-insert',dialog).onclick=()=>{
        dialog.close();
        const pos=code.selectionStart;
        insert((pos&&code.value[pos-1]!=='\n'?'\n':'')+'SELECT * FROM '+t.name+' LIMIT 20;\n');
      };
      document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove());dialog.showModal();
    }
    switch(d.sql){
      case 'toggle':{
        const on=$('.sql-explorer',root).toggleAttribute('data-expanded');
        button.setAttribute('aria-expanded',String(on));
        button.textContent=on?'收起表结构与数据':'查看表结构与数据';break;
      }
      case 'stop':leaveSQL();break;
      case 'retry':load();break;
      case 'answer':replace(p.answer);break;
      case 'reset':replace(l?'':sqlDatabases[db].sample);break;
      case 'undo':replace(previous,true);break;
      case 'run':run(false);break;
      case 'judge':run(true);break;
      case 'save':{
        const link=document.createElement('a');
        link.href=URL.createObjectURL(new Blob([code.value],{type:'text/plain;charset=utf-8'}));
        link.download=l?'exercise_'+bankNumber(l)+'.sql':db+'.sql';link.click();
        setTimeout(()=>URL.revokeObjectURL(link.href),5000);break;
      }
    }
  });
  update(false);load();
}
