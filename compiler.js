'use strict';

// The page only loads the runtime on demand. Each execution uses its own worker,
// interpreter, globals, standard streams and temporary filesystem.
function pythonStudioWorker(){
  function decode(encoded){
    let bytes;
    if(Uint8Array.fromBase64)bytes=Uint8Array.fromBase64(encoded);
    else{
      const raw=atob(encoded);
      bytes=new Uint8Array(raw.length);
      for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
    }
    return bytes;
  }
  async function unpack(encoded){
    const stream=new Blob([decode(encoded)]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  self.onmessage=async({data})=>{
    const {bundle,code,stdin,filename,syntax,science,csv,practical}=data;
    try{
      const files=Object.fromEntries(await Promise.all(Object.keys(bundle).map(async name=>[name,await unpack(bundle[name])])));
      const entry=name=>URL.createObjectURL(new Blob([files[name]],{type:'text/javascript'}));
      const loader=entry('pyodide.mjs'),module=entry('pyodide.asm.mjs');
      const base='https://python.invalid/';
      let wheels={};
      // Load the WASM and standard library entirely from this bundle, also on file:.
      self.fetch=async input=>{
        const url=String(input.url||input);
        if(url===base+'pyodide.asm.wasm')return new Response(files['pyodide.asm.wasm'],{headers:{'Content-Type':'application/wasm'}});
        if(url===base+'python_stdlib.zip')return new Response(files['python_stdlib.zip']);
        if(url.startsWith(base)){
          const file=url.slice(base.length);
          if(file.endsWith('.whl')&&Object.hasOwn(wheels,file))return new Response(decode(wheels[file]));
        }
        throw new Error('本地编译器未启用网络请求。');
      };
      const [{loadPyodide},{default:createPyodideModule}]=await Promise.all([import(loader),import(module)]);
      const py=await loadPyodide({
        indexURL:base, packageBaseUrl:base,createPyodideModule,
        lockFileContents:new TextDecoder().decode(files['pyodide-lock.json']),
        jsglobals:Object.create(null),env:{MPLBACKEND:'Agg',MPLCONFIGDIR:'/tmp/mpl'}
      });
      URL.revokeObjectURL(loader);URL.revokeObjectURL(module);
      if(data.sqlProgram){
        // The SQL worker never evaluates the input as Python. Keep only the
        // runtime warm. lab_main opens new in-memory databases per request.
        py.runPython(data.sqlProgram);
        const main=py.globals.get('lab_main');
        self.onmessage=event=>{
          try{
            self.postMessage({type:'result',value:JSON.parse(main(JSON.stringify(event.data)))});
          }catch(error){self.postMessage({type:'error',message:String(error).slice(-320)})}
        };
        self.postMessage({type:'ready'});
        return;
      }
      if(data.project){
        const {packages,payload,program}=data.project;
        wheels=await new Promise(resolve=>{
          self.onmessage=event=>{self.onmessage=null;resolve(event.data.wheels)};
          self.postMessage({type:'project-packages'});
        });
        if(packages.length)await py.loadPackage(packages,{messageCallback:()=>{}});
        py.runPython('import io, os, sys, zipfile, json\nsys.path.insert(0,"/tmp/deps")');
        for(const [name,asset] of Object.entries(wheels)){
          if(name.startsWith('extra-')&&name.endsWith('.zip')){
            py.FS.writeFile('/tmp/packages.zip',decode(asset));
            py.runPython('with zipfile.ZipFile("/tmp/packages.zip") as archive:\n    archive.extractall("/tmp/deps")');
            py.FS.unlink('/tmp/packages.zip');
          }
          if(name==='zhiyu-sc.ttf.gz')py.FS.writeFile('/tmp/zhiyu-sc.ttf',await unpack(asset));
        }
        wheels={};
        py.globals.set('_project_json',JSON.stringify(payload));
        self.postMessage({type:'ready'});
        const submission=JSON.parse(py.runPython(program));
        self.postMessage({type:'result',...submission});
        return;
      }
      py.globals.set('_source',code);
      py.globals.set('_name',filename);
      py.globals.set('_check',syntax);
      py.globals.set('_batch',Array.isArray(stdin));
      const names=syntax?[]:JSON.parse(py.runPython(science.detect));
      if(names.length){
        wheels=await new Promise(resolve=>{
          self.onmessage=event=>{self.onmessage=null;resolve(event.data.wheels)};
          self.postMessage({type:'libraries',names});
        });
        await py.loadPackage(names,{messageCallback:()=>{}});
        if(names.includes('matplotlib'))py.FS.writeFile('/tmp/zhiyu-sc.ttf',await unpack(wheels['zhiyu-sc.ttf.gz']));
        wheels={};
      }
      if(csv)py.FS.writeFile('data.csv',new Uint8Array(csv));
      py.globals.set('_requested',JSON.stringify(names));
      py.runPython(science.configure);
      function mountExercise(options){
        for(const [name,contents] of Object.entries(options.files))py.FS.writeFile(name,contents);
        py.globals.set('_lab_json',JSON.stringify(options));
        py.runPython('_practice = json.loads(_lab_json)');
      }
      py.runPython('_practice = None');
      if(practical){
        py.runPython(data.practicalProgram);
        mountExercise(practical);
      }
      self.postMessage({type:'ready'});
      const runner=science.render+String.raw`
import contextlib, io, json, linecache, sys, traceback

class Output(io.StringIO):
    def write(self, value):
        if self.tell() + len(value) > 48000:
            raise RuntimeError("输出超过 48000 个字符，请缩短输出后重试")
        return super().write(value)

def run():
    result = {"out": "", "error": "", "line": 0, "version": sys.version.split()[0]}
    stream = Output()
    sys.stdin = io.StringIO(_input)
    linecache.cache[_name] = (len(_source), None, _source.splitlines(True), _name)
    try:
        program = compile(_source, _name, "exec")
        if not _check:
            with contextlib.redirect_stdout(stream), contextlib.redirect_stderr(stream):
                execute_cell(program, result, stream)
    except SystemExit as exc:
        if exc.code not in (None, 0):
            result["error"] = "SystemExit: " + str(exc.code)
    except BaseException as exc:
        frames = exc.__traceback__.tb_next
        lines = [x.lineno for x in traceback.extract_tb(frames) if x.filename == _name] if frames else []
        result["line"] = getattr(exc, "lineno", 0) or (lines[-1] if lines else 0)
        result["error"] = "".join(traceback.format_exception(type(exc), exc, frames, limit=-8))[-3500:]
        if isinstance(exc, EOFError):
            result["error"] += "\n请在标准输入中补充数据，每个 input() 对应一行。"
    result["out"] = stream.getvalue()[:48000]
    return json.dumps(result, ensure_ascii=False)
run()
`;
      const runOne=input=>{
        py.globals.set('_input',input);
        return JSON.parse(py.runPython(runner));
      };
      const output=Array.isArray(stdin)?{batch:stdin.map(runOne)}:runOne(stdin);
      if(practical?.judge && data.resample && !output.error && output.checks?.length && output.checks.every(c=>c.ok)){
        // Keep the original output and exported file visible, even on a failed recheck.
        let ok=false;
        try{
          py.runPython('os.chdir(_exercise_dir)');
          if(py.FS.analyzePath('counts.csv').exists)py.FS.unlink('counts.csv');
          mountExercise({...practical,files:data.resample});
          const second=runOne('');
          ok=!!(!second.error && second.checks?.length && second.checks.every(c=>c.ok));
        }catch{}
        const hint=data.resample['videos.csv']?'请从文件计算，检查 50000 的边界、排序和取前十条的逻辑。':'请从文件分组计算，检查训练与验证集划分、平票和并列的处理。';
        output.checks.push({title:'更换样本复测',ok,tip:ok?'':'换一组记录后结果不一致。'+hint});
      }
      self.postMessage({type:'result',...output});
    }catch(error){self.postMessage({type:'error',message:String(error).slice(0,420)})}
  };
}
let pythonBundlePromise,studioJob;
function getPythonBundle(){
  if(window.zhiyuPython314)return Promise.resolve(window.zhiyuPython314);
  if(!pythonBundlePromise)pythonBundlePromise=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='vendor/python314.js';
    script.onload=()=>window.zhiyuPython314?resolve(window.zhiyuPython314):script.onerror();
    script.onerror=()=>{pythonBundlePromise=null;reject(Error('未能加载 Python，请检查网络或离线文件是否完整。'))};
    document.head.append(script);
  });
  return pythonBundlePromise;
}
function stopStudio(){
  if(studioJob)studioJob();
}
function executePython(code,stdin,filename,syntax=false,onStart=()=>{},csv=null,practical=null,project=null){
  stopStudio();
  return new Promise((resolve,reject)=>{
    let worker,workerURL,finished=false;
    const finish=(err,result)=>{
      if(finished)return;
      finished=true;
      clearTimeout(timer);worker?.terminate();
      if(workerURL?.startsWith('blob:'))URL.revokeObjectURL(workerURL);
      studioJob=null;
      if(err)reject(Error(err));else resolve(result);
    };
    studioJob=()=>finish('已停止运行。');
    let timer=setTimeout(()=>finish('Python 加载超时，请重试。'),45000);
    getPythonBundle().then(bundle=>{
      if(finished)return;
      const body='('+pythonStudioWorker.toString()+')()';
      // Local files have an opaque origin and cannot start a blob module worker in Chromium.
      workerURL=location.protocol==='file:'?'data:text/javascript;charset=utf-8,'+encodeURIComponent(body)
        :URL.createObjectURL(new Blob([body],{type:'text/javascript'}));
      worker=new Worker(workerURL,{type:'module'});
      worker.onmessage=({data})=>{
        if(data.type==='project-packages'&&project){
          clearTimeout(timer);
          timer=setTimeout(()=>finish('项目依赖加载超时，请重试。'),150000);
          onStart('正在载入项目环境…');
          Promise.all(project.groups.map(loadDataGroup)).then(parts=>{
            if(!finished)worker.postMessage({wheels:Object.assign({},...parts)});
          }).catch(e=>finish(e.message));
        }else if(data.type==='libraries'){
          clearTimeout(timer);
          timer=setTimeout(()=>finish('分析库加载超时，请检查网络或离线文件后重试。'),150000);
          onStart('正在加载 '+data.names.map(n=>scientificLibraries[n].label).join('、')+'…');
          localWheels(data.names).then(wheels=>{
            if(!finished)worker.postMessage({wheels});
          }).catch(e=>finish(e.message));
        }else if(data.type==='ready'){
          clearTimeout(timer);
          const limit=project?20:8;
          timer=setTimeout(()=>finish('运行超过 '+limit+' 秒，已停止。请检查循环的结束条件。'),limit*1000);
          onStart();
        }else if(data.type==='result')finish(null,data);
        else finish('Python 启动失败。'+data.message);
      };
      worker.onerror=e=>{e.preventDefault();finish('Python 工作线程启动失败。'+(e.message||''))};
      worker.postMessage({bundle,code,stdin,filename,syntax,science:sciencePython,csv,practical,project,
        practicalProgram:practical?practicalProgram:'',
        resample:practical?.judge&&practicalRepeat.has(practical.id)?practicalRetest(practical.id):null});
    }).catch(e=>finish(e.message));
  });
}

// Compiler routes are limited to lessons we know. The URL never contains executable source.
const studioLink=(lesson,tab)=>lesson?'#compiler/'+encodeURIComponent(lesson.id)+'/'+tab:'#compiler/hello';
const studioExamples=[
  ['你好，Python',`# 试着改一改标准输入
name = input()
print(f"你好，{name}！")

# 每天学习 15 分钟
minutes = 15
for day in range(1, 4):
    n = day * minutes
    print(f"累计学习 {n} 分钟")`,'小屿'],
  ['分析学习时长',`from statistics import mean, median

times = list(map(int, input().split()))
print("平均时长", round(mean(times), 1))
print("中位数", median(times))
print("最长时长", max(times))`,'15 10 25 20 40'],
  ['统计单词',`from collections import Counter

words = input().lower().split()
for word, count in Counter(words).most_common():
    print(f"{word} × {count}")`,'AI Python AI learning Python AI'],
  ['处理 JSON 数据',`import json

lessons = json.loads(input())
total = sum(row["minutes"] for row in lessons)
print(f"学习了 {len(lessons)} 节课，共 {total} 分钟")`,'[{"minutes":15},{"minutes":25}]'],
  ['预测分类',`# 三个最近样本投票
points = [(1, "A"), (3, "A"), (5, "B"), (8, "B")]
x = int(input())
nearest = sorted(points, key=lambda p: abs(p[0] - x))[:3]
labels = [label for _, label in nearest]
print("最近的三个点", nearest)
print("预测类别", max(labels, key=labels.count))`,'6']
];
let studioSource;
function studioContext(id='',tab=0){
  if(id==='analysis'&&Object.hasOwn(analysisExamples,tab)){
    const [lib,topic,code]=analysisExamples[tab];
    return {key:'analysis/'+tab,code,input:'',name:tab?'day_'+tab+'_analysis.py':'study_report.py',
      day:!!tab,guide:tab,back:tab?dayLink(tab-1):'#python',
      caption:(tab?'第 '+tab+' 天 · ':'')+lib+' · '+topic};
  }
  const l=labLesson(id.replace(/%2f/ig,'/'));
  if(l?.problems&&(!l.bank||l.python&&tab===1)&&Number.isInteger(tab)&&tab>=0&&tab<=l.problems.length){
    const daily=dailyLessons.has(l.id),p=l.problems[tab-1];
    if(l.bank&&l.python&&p)return {
      key:taskKey(l,tab),code:p.initial,input:p.tests[0]?.[0]||'',name:'exercise_'+bankNumber(l)+'.py',
      back:bankLink(l),caption:'百日题库 · '+l.title,task:p,openTask:!p.tests.length,practical:p.practical?l:null
    };
    return {
      key:taskKey(l,tab),code:p?p.initial:daily?l.demo:l.prompt,input:p?.tests[0][0]||'',
      name:daily?'day_'+String(l.i+1).padStart(2,'0')+(p?'':'_demo')+'.py':p?'practice.py':'example.py',
      back:daily?dayLink(l.i):pyRoute(l,tab),caption:(daily?'第 '+(l.i+1)+' 天 · ':'')+(p?p.name:l.title),
      task:p,day:daily
    };
  }
  if(id==='hello')return {key:'demo',code:introCode,input:'',name:'hello.py',back:'#python',caption:'Python 练习室'};
  return {key:'studio',code:studioExamples[0][1],input:studioExamples[0][2],name:'main.py',free:true,back:'#python',caption:'Python 练习室'};
}
function studioPage(id,tab){
  const c=studioSource=studioContext(id,tab);
  return `<div class="wrap subpage studio">
    <div class="page-head"><div><h1><span>Python</span> 编译器${glint}</h1>
      <p>${c.free?'在浏览器里运行代码，分析数据，绘制图表。':esc(c.caption)+(c.guide!==undefined?' · 独立草稿':' · 修改会同步到当前练习草稿。')}
        ${c.free||c.guide!==undefined?`<a href="${c.guide?bankDayLink(c.guide):c.free?'#bank':'#bank/g=6'}">${c.free?'百日题库':'配套练习'} ›</a>`:''}</p></div>
      <div class="studio-links">${c.free?'<a class="btn secondary sql-link" href="#sql">'+icon('database',18)+'SQL 编译器</a><a class="btn secondary" href="#pyweek">'+icon('quiz',17)+'100 天打卡</a>':'<a href="#compiler" class="btn secondary">自由编程</a>'}
      <a href="${c.back}" class="btn secondary">${c.practical?'返回实操题':c.openTask?'返回题目自查':c.task?'返回题目判题':c.day?'返回每日课程':'Python 练习室'}</a></div>
    </div>
    ${c.task?`<div class="studio-task panel"><strong>${icon('pencil',17)} ${esc(c.task.name)}</strong><span>${esc(c.task.text)}</span>${c.openTask?'':`<small>示例期望输出</small><pre>${esc(c.task.tests[0][1])}</pre>`}</div>`:''}
    ${c.free||c.guide!==undefined?analysisLinks(c.guide):''}
    <section class="studio-panel panel">
      <div class="studio-tools">
        <div>
        ${c.free?`<button data-studio="new">＋ 新建</button>
          <button data-studio="import">打开 .py</button><input hidden id="import-py" type="file" accept=".py,.txt,text/plain,text/x-python">
          <select aria-label="选择编程示例" id="samples"><option value="">示例程序</option>${studioExamples.map((item,k)=>`<option value="${k}">${item[0]}</option>`).join('')}</select>`:'<button data-studio="reset">'+icon('refresh',16)+'还原代码</button>'}
        <button data-studio="undo" hidden>撤销替换</button>
        </div>
        <div><button data-studio="save">${icon('layers',16)}下载 .py</button>
        <button data-studio="check" title="只编译，不执行程序">检查语法</button>
        <button data-studio="run" title="Ctrl + Enter 运行程序">${icon('play',16)}运行代码</button>
        ${c.practical?'<button data-studio="judge">提交判题</button>':''}
        <button data-studio="stop" hidden>■ 停止运行</button></div>
      </div>
      <div class="studio-grid">
        <section class="studio-code">
          <div class="studio-file"><span class="file-tag"><b>Py</b><span id="file-label"></span></span><span>CPython 3.14.2</span></div>
          <div class="source-frame">
            <pre class="line-nums" aria-hidden="true"></pre>
            <div class="studio-source">
              <pre id="paint" aria-hidden="true"></pre>
              <textarea id="source-py" aria-label="Python 源代码" wrap="off" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="80000"></textarea>
            </div>
          </div>
          <div class="studio-caption"><span id="caret-pos">行 1 · 列 1</span><span>Tab 缩进 · Ctrl + Enter 运行</span></div>
        </section>
        <div class="studio-console">
          ${c.practical?practicalSamples(c.task):''}
          <section class="studio-in" ${c.practical?'hidden':''}>
            <div class="input-head"><label for="studio-stdin">标准输入 <small>每行一次 input()</small></label>
              <button data-studio="csv" title="本地读取 UTF-8 文件，最多 5 MB">导入 CSV</button>
              <input type="file" accept=".csv,text/csv" hidden id="import-csv">
            </div>
            <textarea id="studio-stdin" rows="${c.guide!==undefined?1:2}" maxlength="16000" spellcheck="false" placeholder="运行前可在这里填写输入"></textarea>
            <div class="csv-attached" hidden><b></b><span>本页可用 pd.read_csv("data.csv") 读取</span>
              <button data-studio="csv-demo">载入读取示例</button><button data-studio="csv-remove">移除</button></div>
          </section>
          <section class="studio-out"><div><h2>运行结果</h2><button data-studio="clear">清空</button></div>
            <div id="studio-status" role="status"></div>
            <pre id="studio-output" tabindex="0" aria-label="程序输出"></pre>
            <div class="data-results"></div>
            <button data-studio="locate" hidden></button>
          </section>
        </div>
      </div>
      <div class="studio-info"><span id="save-status">${icon('check',16)}代码保存在此浏览器</span><span>每次独立运行 · 最长 8 秒</span></div>
    </section>
    <p class="py-note">使用 <a href="vendor/python-LICENSE.txt" target="_blank" rel="noopener">CPython 3.14.2</a>，按需加载 <a href="vendor/analysis/LICENSE.txt" target="_blank" rel="noopener">${Object.values(scientificLibraries).map(x=>x.label+' '+x.version).join('、')}</a>。<br>用 display(df) 预览表格，或用 plt.show() 显示图表。${c.practical?'每次运行都会恢复原始示例文件。提交后自动记录判题结果。':'导入的 CSV 仅在本页有效，切换页面后需重新选择。暂不支持自行安装其他包。'+(c.openTask?'返回题目按验收点自查。':c.task?'返回题目提交判题。':'')}</p>
  </div>`;
}
function highlightCode(code){
  const tokens=/#[^\n]*|(?:[frb]{0,2})(?:"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|\b(?:def|return|if|elif|else|for|while|in|break|continue|from|import|as|not|and|or|is|class|try|except|finally|with|pass|raise|yield|lambda|True|False|None|async|await|assert|global|del)\b|\b(?:sum|min|max|input|print|len|list|round|int|str|bool|dict|range|set|sorted|map|float|open|zip|enumerate|tuple|abs)\b|\b\d+(?:\.\d+)?\b/g;
  let out='',from=0;
  for(const match of code.matchAll(tokens)){
    const t=match[0],type=t[0]==='#'?'comment':/["']/.test(t)?'str':/^\d/.test(t)?'num':/^(sum|min|max|input|print|len|list|round|int|str|bool|dict|range|set|sorted|map|float|open|zip|enumerate|tuple|abs)$/.test(t)?'call':'word';
    out+=esc(code.slice(from,match.index))+'<span class="tok-'+type+'">'+esc(t)+'</span>';
    from=match.index+t.length;
  }
  return out+esc(code.slice(from))+'\n';
}
function setupStudio(){
  const c=studioSource,drafts=pyState.drafts,root=$('.studio');
  const src=$('#source-py'),stdin=$('#studio-stdin'),out=$('#studio-output'),marker=$('#studio-status');
  const nums=$('.line-nums'),paint=$('#paint'),file=$('#file-label');
  const cursorLabel=$('#caret-pos'),saveStatus=$('#save-status');
  const button=name=>$('[data-studio="'+name+'"]',root);
  const inKey='stdin/'+c.key,nameKey='filename/'+c.key;
  const visuals=$('.data-results',root),csvPanel=$('.csv-attached',root),csvInput=$('#import-csv');
  let previous=null,csv=null;
  src.value=drafts[c.key]??c.code;
  stdin.value=drafts[inKey]??c.input;
  file.textContent=drafts[nameKey]||c.name;
  function status(kind,text){
    marker.className=kind;
    marker.textContent=text;
  }
  function clear(){
    status('idle','点击「运行代码」查看输出');
    out.textContent='';button('locate').hidden=true;visuals.replaceChildren();
  }
  function syncScroll(){
    paint.scrollTop=nums.scrollTop=src.scrollTop;
    paint.scrollLeft=src.scrollLeft;
  }
  function caret(){
    const lines=src.value.slice(0,src.selectionStart).split('\n');
    cursorLabel.textContent=`行 ${lines.length} · 列 ${lines.at(-1).length+1}`;
  }
  function paintSource(){
    paint.innerHTML=highlightCode(src.value);
    nums.textContent=src.value.split('\n').map((_,i)=>i+1).join('\n')+'\n';
    syncScroll();caret();
  }
  function persist(){
    Object.assign(pyState.drafts,{[c.key]:src.value,[inKey]:stdin.value,[nameKey]:file.textContent});
    const ok=savePython();
    saveStatus.textContent=ok?'✓ 草稿已自动保存':'仅在本页有效，请下载备份';
  }
  function replace(code,input,name){
    previous=[src.value,stdin.value,file.textContent];
    src.value=code;stdin.value=input;file.textContent=name;
    src.setSelectionRange(0,0);src.scrollTop=src.scrollLeft=0;
    paintSource();persist();clear();button('undo').hidden=false;
  }
  function edit(text){
    src.setRangeText(text,src.selectionStart,src.selectionEnd,'end');
    src.dispatchEvent(new Event('input',{bubbles:true}));
    if(src.selectionStart===src.value.length)src.scrollTop=src.scrollHeight;
  }
  src.addEventListener('input',()=>{paintSource();persist();button('locate').hidden=true});
  stdin.addEventListener('input',persist);
  src.addEventListener('scroll',syncScroll);
  for(const e of ['click','select','keyup','input'])src.addEventListener(e,caret);
  src.addEventListener('keydown',e=>{
    if(e.isComposing||src.readOnly)return;
    if(e.key==='Tab'&&!e.shiftKey&&!e.ctrlKey){e.preventDefault();edit('    ')}
    if(e.key==='Enter'&&!e.ctrlKey&&!e.metaKey){
      const line=src.value.slice(0,src.selectionStart).split('\n').at(-1);
      const spaces=line.match(/^ */)[0]+(line.trimEnd().endsWith(':')?'    ':'');
      if(spaces){e.preventDefault();edit('\n'+spaces)}
    }
  });
  root.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();if(!src.readOnly)run(false)}
  });
  function busy(on){
    src.readOnly=stdin.readOnly=on;
    root.querySelectorAll('.studio-tools button:not([data-studio="stop"]), .studio-in button, select').forEach(el=>el.disabled=on);
    button('clear').disabled=on;
    button('run').hidden=on;button('stop').hidden=!on;
  }
  async function run(check,judge=false){
    if(src.readOnly)return;
    if(!src.value.trim()){clear();status('idle','先在编辑器里写一段代码。');src.focus();return}
    busy(true);clear();
    status('running',window.zhiyuPython314?'正在启动 Python…':'正在加载 Python 环境…');
    try{
      const exercise=c.practical&&!check?practicalPayload(c.task,judge):null;
      const r=await executePython(src.value,exercise?'':stdin.value,file.textContent,check,msg=>status('running',msg||(check?'正在检查语法…':judge?'正在运行并判题…':'正在运行…')),csv,exercise);
      if(!root.isConnected)return;
      out.textContent=r.out+(r.error?(r.out&&!r.out.endsWith('\n')?'\n':'')+r.error:'');
      showVisuals(visuals,r.items);
      const passed=exercise&&practicalResult(visuals,c.practical,r,judge);
      visuals.scrollTop=0;
      if(r.error){
        status('failed',check?'编译失败':'运行出错');
        if(r.line>0){
          const locate=button('locate');locate.hidden=false;
          locate.textContent='定位到第 '+r.line+' 行';
          locate.onclick=()=>{
            const lines=src.value.split('\n'),index=Math.min(lines.length,r.line)-1;
            const offset=lines.slice(0,index).reduce((n,x)=>n+x.length+1,0);
            src.focus();src.setSelectionRange(offset,offset+lines[index].length);
            src.scrollTop=Math.max(0,(index-3)*parseFloat(getComputedStyle(src).lineHeight));
            caret();
          };
        }
      }else if(judge){
        status(passed?'ok':'failed',passed?'判题通过 · 已记录':'本次未通过');
      }else{
        status('ok',check?'编译通过 · 未执行程序':'运行成功');
        if(!check&&!r.out&&!r.items?.length)out.textContent='程序没有输出。可以使用 print() 显示结果。';
      }
    }catch(e){status('failed',e.message)}
    finally{busy(false)}
  }
  if(c.free){
    $('#samples').onchange=e=>{
      const id=e.target.value;
      if(id!==''){const [,program,data]=studioExamples[id];replace(program,data,'main.py');e.target.value=''}
    };
    $('#import-py').onchange=async e=>{
      const f=e.target.files[0];e.target.value='';
      if(!f)return;
      if(f.size>320000||!/\.(py|txt)$/i.test(f.name)){tell('请选择 8 万字符以内的 .py 或 .txt 文件');return}
      try{
        const text=await f.text();
        if(text.length>80000||text.includes('\x00')){tell('请选择 8 万字符以内的 Python 文本文件');return}
        if(root.isConnected)replace(text,'',f.name.replace(/[^a-zA-Z0-9_\u4e00-\u9fff.-]/g,'_').replace(/\.(py|txt)$/i,'.py'));
      }catch{tell('读取失败，请选择 UTF-8 文本文件')}
    };
  }
  csvInput.onchange=async()=>{
    const f=csvInput.files[0];csvInput.value='';
    if(!f)return;
    if(!/\.csv$/i.test(f.name)||f.size>5*1024*1024){tell('请选择 5 MB 以内的 CSV 文件');return}
    try{
      csv=await f.arrayBuffer();
      if(!root.isConnected)return;
      $('b',csvPanel).textContent=f.name;
      csvPanel.hidden=false;
    }catch{tell('无法读取 CSV，请重新选择文件')}
  };
  root.addEventListener('click',e=>{
    const action=e.target.closest('[data-studio]')?.dataset.studio;
    switch(action){
      case 'csv':csvInput.click();break;
      case 'csv-demo':replace(csvDemo,'','read_csv.py');break;
      case 'csv-remove':csv=null;csvPanel.hidden=true;$('b',csvPanel).textContent='';clear();break;
      case 'new':replace('','','main.py');src.focus();break;
      case 'import':$('#import-py').click();break;
      case 'reset':replace(c.code,c.input,c.name);break;
      case 'undo':if(previous){replace(...previous);previous=null;button('undo').hidden=true}break;
      case 'check':run(true);break;
      case 'run':run(false);break;
      case 'judge':if(c.practical)run(false,true);break;
      case 'clear':clear();break;
      case 'stop':stopStudio();break;
      case 'save':{
        const link=document.createElement('a');
        link.href=URL.createObjectURL(new Blob([src.value],{type:'text/plain;charset=utf-8'}));
        link.download=file.textContent;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);break;
      }
    }
  });
  src.setSelectionRange(0,0);paintSource();clear();
}
