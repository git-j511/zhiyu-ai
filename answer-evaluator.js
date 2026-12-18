'use strict';

// Domain-specific, browser-only answer scorer. The feature extractor is shared
// with scripts/prepare-answers.cjs. Submitted text is data, never executable.
const answerEvaluator=(()=>{
  const clean=s=>String(s).normalize('NFKC').toLowerCase().replace(/[\s\u200b-\u200f\ufeff]+/g,'')
    .replace(/[，、]/g,',').replace(/[“”‘’"'\x60]/g,'').replace(/[。；;]/g,'.');
  function terms(raw){
    const words=new Set();
    for(const match of raw.normalize('NFKC').toLowerCase().matchAll(/[\u3400-\u9fff]+|[\w]+(?:\.[\w]+)*|==|[<>!]=|->|\+=/gu)){
      const word=match[0];
      if(/^[\u3400-\u9fff]/u.test(word)){
        for(let i=0;i<word.length-1;i++)words.add(word.slice(i,i+2));
      }else words.add(word);
    }
    return words;
  }
  function similarity(a,b,idf){
    let shared=0,aa=0,bb=0;
    for(const t of a)aa+=idf[t]||1;
    for(const t of b){
      const w=idf[t]||1;
      bb+=w;
      if(a.has(t))shared+=w;
    }
    return [shared/(bb||1),shared/Math.sqrt(aa*bb||1)];
  }
  function context(task,entry,idf){
    const question=terms(task.text),answer=terms(task.answer);
    const fresh=new Set([...answer].filter(t=>!question.has(t)));
    const criteria=entry.rows.map((rule,i)=>({
      target:terms(task.checks[i]),groups:rule.split(' ').filter(Boolean).map(
        token=>token.split('~').filter(Boolean).map(t=>[t,clean(t)]))
    }));
    return {criteria,question,answer,fresh,idf};
  }
  function encode(ctx,text){
    const raw=clean(text),words=terms(text);
    const spans=text.split(/[。\n；;！？!?]+/).map(t=>t.trim()).filter(Boolean).slice(0,180)
      .map(s=>({text:s,flat:clean(s),words:terms(s)}));
    const [recall,sim]=similarity(words,ctx.answer,ctx.idf);
    const [novel]=similarity(words,ctx.fresh,ctx.idf);
    const [,copy]=similarity(words,ctx.question,ctx.idf);
    const evidence=ctx.criteria.map(({groups,target})=>{
      const matched=groups.map(g=>g.find(([,s])=>s&&raw.includes(s))?.[0]);
      const covered=matched.filter(Boolean).length/groups.length;
      const missing=groups.flatMap((g,i)=>matched[i]?[]:[g[0][0]]);
      const [targetRecall,targetSim]=similarity(words,target,ctx.idf);
      let best='',top=0,strongest=0,alignment=0;
      for(const span of spans){
        const hits=groups.filter(g=>g.some(([,s])=>s&&span.flat.includes(s))).length/groups.length;
        const [rel]=similarity(span.words,target,ctx.idf);
        strongest=Math.max(strongest,hits);
        alignment=Math.max(alignment,rel);
        const quality=hits+.7*rel;
        if(quality>top){best=span.text;top=quality}
      }
      return {matched,missing,covered,best,strongest,alignment,targetRecall,targetSim};
    });
    const mean=evidence.reduce((a,b)=>a+b.covered,0)/evidence.length;
    const density=Math.min(1,raw.length/(Math.max(1,ctx.answer.size)*1.6));
    const outside=[...words].filter(t=>!ctx.question.has(t)).length/Math.max(words.size,1);
    for(const e of evidence)e.features=[e.covered,e.strongest,e.alignment,e.targetRecall,e.targetSim,
      recall,sim,novel,copy,mean,density,outside,Math.min(1,words.size/10),Math.min(spans.length/4,1)];
    return evidence;
  }
  function predict(net,input){
    // Source builds use observable evidence. An optional local training build
    // supplies its own net and keeps using the same grading and safety checks.
    if(!net?.length){
      const [covered,strongest,alignment,target,targetSim,recall,sim,fresh]=input;
      const evidence=.70*covered+.10*strongest+.10*alignment+.10*target;
      const reference=Math.min(recall,sim);
      return Math.min(1,Math.max(evidence,reference,.60*covered+.25*targetSim+.15*fresh));
    }
    let x=input;
    for(const [index,layer] of net.entries()){
      const prev=x;
      x=layer.w.map((coeffs,j)=>{
        const v=coeffs.reduce((n,w,k)=>n+w*prev[k],layer.b[j]);
        return index===net.length-1?1/(1+Math.exp(-v)):Math.tanh(v);
      });
    }
    return x[0];
  }

  // High-impact differences whose meanings may be lost during normalization.
  // Only inspect submitted text. Commands, SQL and project snippets never run.
  function inspect(i,text,e){
    const s=clean(text),raw=text.normalize('NFKC'),issues=[];
    const flag=(row,tip)=>{if(!issues[row])issues[row]=tip};
    const expect=(ok,row,tip)=>{if(!ok)flag(row,tip)};
    if(i===0){
      expect(/windows|mac|linux|win\d+|ubuntu|微软系统|苹果系统|win系统|win\s+\d+/i.test(text)&&/(?:python3?|py(?:-3)?)(?:--version|-v)/.test(s),0,'写明你用的操作系统，再给出终端中实际运行的检查命令。');
      expect(/python(?:版本|的版本|主版本|版本号)?(?:为|是|:)?3\.\d|解释器.{0,6}3\.\d|python3\.\d|python--version.{0,12}3\.\d/.test(s),1,'补上解释器实际回显的版本号，至少包含主版本与次版本。');
      expect(/pip(?:版本|的版本|版本号)?(?:为|是|:)?\d+\.\d|pip--version.{0,10}\d+\.\d/.test(s),2,'贴出 pip 的版本号，说明它对应哪个 Python 环境。请省略用户名和路径。');
      expect(/-mpip|pip3?(?:--version|-v)|pip命令/.test(s),2,'写明查看 pip 版本的命令，并核对它所属的解释器。');
      const versions=[...s.matchAll(/python(?:版本|的版本|主版本|版本号)?(?:为|是|:)?([23]\.\d+)/g)].map(m=>m[1]);
      if(new Set(versions).size>1&&!/不一致|不匹配|不同|不相同|不对应|切换|纠正/.test(s))flag(2,'两个回显中的 Python 次版本不同。请核对 pip 所属环境并说明如何修正。');
    }
    if(i===3||i===239){
      const lines=[...new Set(text.split(/[。；;\n]/).map(x=>x.trim().replace(/^[（(]?\d+[)）.、\s:：]+/,'')).filter(x=>x.length>=4))];
      if(i===3){
        const complete=lines.filter(t=>/否则|不然|反之|else|不满足|不成立|未达到|不通过|失败时|反面|若不/i.test(t));
        expect(lines.length>=5,0,'分行写出五个不同的判断场景，每行一个。');
        expect(complete.length>=5,1,'每个场景都写清条件成立与不成立时分别做什么。可用“否则”连接。');
      }else{
        const count=Math.max(lines.length,new Set(text.split(/[、；;\n。]/).map(t=>t.trim()).filter(t=>t.length>5)).size);
        expect(count>=10,0,'请分行列出十个不同的候选平台，每项写明能提供的数据类型。');
      }
    }
    if(i===5){
      expect(/不超过|不大于|至多|≤|<=|不能都大于|不可能都大于|小于等于|少有一个.*小于/.test(s),1,'由 n = a × b 且 a ≤ b 推出 a² ≤ n。为什么两个因子不能同时超过 √n？');
      expect(/(?:^|\D)(?:4|9|25|49|121|169|289|361|529|841|961)(?!\d)|素数的平方|质数的平方/.test(s),2,'举一个素数的平方，说明不检查根号处会漏掉哪个因子。');
    }
    if(i===21&&/宽\d+/.test(s)&&!/宽153/.test(s))flag(0,'先用右边界减左边界，再按原宽的三分之二向下取整。');
    if(i===23){
      expect(/kwargs|\*\*\w+|关键字参数/.test(s)&&/return|返回/.test(s),0,'检查关键字参数能否传给原函数，调用结果是否原样返回。');
      expect(/__name__|函数名/.test(s)&&/perf_counter|monotonic|计时|时间|秒/.test(s),1,'记录实际调用的函数名与两次读数之差。');
      expect(/finally|异常|抛错/.test(s),2,'检查原函数抛错的路径，确保耗时仍有记录且异常能继续传递。');
    }
    if(i===27&&/不需要锁|不用加锁|无需加锁|不必加锁/.test(s))flag(0,'同一笔读、改、写需要整体互斥，单独保护写入会丢失更新。');
    if(i===40)expect(/cd\.\.\/\.\.|cd\.\.[.&]*cd\.\./.test(s),1,'用相对路径表示两层父目录，再用 pwd 验证。');
    if(i===45&&!s.includes('tee-a'))flag(1,'检查 tee 的追加参数，避免覆盖已有记录。');
    if(i>=46&&i<=51){
      const target=['2apitaya','2iwaxberry','3d','2,4d','s/a/@/','s/a/@/g'][i-46];
      const cmd=s.replace(/sed-e/g,'sed').replace(/\\/g,'');
      expect(cmd.includes('sed'+target)&&!(i===50&&cmd.includes('s/a/@/g')),0,
        i<48?'核对第 2 行的地址、插入方向与水果名称。':i<50?'核对要略过的起止行号。':'检查替换式末尾的 g，它决定处理首处还是全部匹配。');
      if(/sed\s+-\S*i/.test(raw))flag(1,'题目只要求输出结果，去掉原地修改文件的参数。');
    }
    if(i>=52&&i<=55&&e[0].missing.length)flag(0,'检查记录号、字段编号或比较运算符，区分 NR、$2 和 $NF 的作用。');
    if(i===56&&!(/-M\s*100/.test(raw)&&/-W\s*15/.test(raw)&&/-I\s*7/.test(raw)))flag(0,'注意区分大写选项，逐项核对使用周期、预警期和非活动天数。');
    if(i===62&&(!/求和|累加|sum|total|\+=|[a-z0-9]+\+[a-z0-9$]+/.test(s)||!/echo|printf|输出/.test(s)))flag(0,'请写出区间内数字的累加过程，最后输出总和。只循环生成编号不够。');
    if(i===66&&/可以直接删除|能够直接删除|不受外键限制|关闭外键检查后删除/.test(s)&&!/不可以直接|不能够直接/.test(s))flag(0,'区分移除行与删除被引用的表，检查子表的外键定义是否仍然存在。');
    if(i===67&&/不允许.*null|必须非空|必须为非空/.test(s))flag(1,'将引用列置空的前提是该列允许 NULL。');
    if(i>=70&&i<=92&&/(?:execute\s*\(\s*f['"]|\.execute\([^)]*\.format\(|\.execute\(\s*['"][^\n]+['"]\s*(?:\+|%))/i.test(raw))flag(1,'将语句与动态参数分别传入 execute，避免把输入拼入语句。');
    if(i===74&&(/\.fetchall\(/.test(s)||!/fetchone|for(?:row|\w+)in(?:cur|cursor)|迭代游标|逐行读取/.test(s)))flag(0,'请用游标逐行获取部门，避免一次读取整张表。');
    if(i>=87&&i<=92&&!/recipient_id|收件人/.test(s))flag(1,'把当前登录用户限定为收件人，仅按消息编号筛选不足以校验归属。');
    if(i>=102&&i<=119){
      const key=i>=118?'teacher':'subject';
      expect(s.includes(key+'.objects.'),1,'检查模型类和管理器，本题应通过 '+(i>=118?'Teacher':'Subject')+'.objects 构造查询。');
      if(e[0].missing.length&&i!==102)flag(0,'检查查询方法、关键字参数和目标值。'+(i>=106&&i<=109?'精确、包含、开头与结尾匹配的查找后缀不同。':''));
      if(e[1].missing.length)flag(1,'核对过滤范围、返回类型或条数，特别检查没有匹配项时的行为。');
      if(i===114&&/order_by\(-/.test(s))flag(0,'负号表示降序。本题要求从小到大排列。');
      if(i===116&&/order_by\(-/.test(s))flag(0,'先按编号升序排列，再取最前面的三个对象。');
      if(i===103&&!/(?:pk|no)=2(?!\d)/.test(s))flag(0,'先按题目指定的唯一编号过滤。');
      if(i===118&&!/subject(?:_id|__pk|__no)?=1(?!\d)/.test(s))flag(0,'请检查学科外键及其编号，避免过滤成教师编号。');
    }

    if(i===153&&/所有用户共享|共用用户.*缓存/.test(s))flag(2,'只缓存公开数据，个性化响应要按用户隔离。');
    if(i===167&&/所有迭代器都是生成器|迭代器一定是生成器|生成器不是迭代器/.test(s))flag(0,'生成器满足迭代器协议，反向包含关系并不成立。');
    if(i===168&&/奇异矩阵(?:也|仍)?(?:可以|能|有逆)/.test(s))flag(1,'奇异矩阵不可逆，应单独讨论方程是否有解。');
    if(i===11&&(!/编号|序号|enumerate|索引|从0|下标/.test(s)||!/print|输出|打印|显示|读出|读取|p\.text|paragraph\.text/.test(s)))flag(0,'保留空段落并打印从 0 开始的序号，注意区分段落和字形片段。');
    if(i===70&&!/insertinto|插入|新增/.test(s))flag(0,'请检查操作类型，给三个字段绑定新值后插入部门记录。');
    if(i===72&&!/deletefromtb_dept|删除部门/.test(s))flag(0,'请针对指定部门编号写出删除语句，注意参数元组需要保留逗号。');
    if(i===73&&!/updatetb_dept|更新部门|修改部门/.test(s))flag(0,'需要按编号更新指定部门的两个字段。请核对操作类型与 WHERE 条件。');
    if(i===80&&!/deletefrom|删除|移除/.test(s))flag(0,'核对操作类型。需要在练习事务中按唯一编号移除联系人。');
    if(i===84&&!/locate|like|instr|包含|片段/.test(s))flag(0,'检查能否匹配出现在姓名中间的关键词。');
    if(i>=87&&i<=92){
      const one=/(?:where|and|\.)id=|消息(?:编号|id)|指定消息|单封/.test(s);
      if([88,89,91].includes(i)&&!one)flag(0,'除收件人外还需限定消息编号，目标是单封消息。');
      if([87,90,92].includes(i)&&one)flag(0,'请按当前收件人的消息集合操作，去掉对单个消息编号的限制。');
      if(i===87&&!/is_read=0|未读/.test(s))flag(0,'只取尚未阅读的消息，检查已读状态的筛选条件。');
      if(i===88&&!/body|正文/.test(s))flag(0,'打开单封消息时应取回标题和正文。');
      if(i===89&&(!/is_read=1|标记已读/.test(s)||!/is_read=0|未读/.test(s)))flag(0,'只给指定的未读消息更新阅读标记，保持删除标记不变。');
      if(i===90&&/is_read=/.test(s))flag(0,'收件箱需要同时展示已读和未读消息。保留状态列，但不要按它过滤。');
      if(i>=91&&!/deleted=1|标记删除|软删除/.test(s))flag(0,'本题要求改变删除标记。只改已读状态仍会让消息留在收件箱。');
    }
    if(i>=105&&i<=119&&/\.(?:update|delete|create)\(/.test(s))flag(0,'这是一道读取数据的题，请去掉写入操作并构造只读查询。');
    if((i===114||i===115)&&/\[\d*:\d+\]/.test(s))flag(1,'题目要求列出全部学科，请去掉限制条数的切片。');
    if(i===122&&!/intro|简介|介绍|is_hot|热门/.test(s))flag(1,'给学科首页补上简介、热门标志，以及带有各自编号的教师页链接。');
    if(i===200&&/put(?:是|用于|用来|表示|:)?(?:局部|部分)|patch(?:是|用于|用来|表示|:)?(?:完整|整体)/.test(s))flag(0,'核对完整替换与局部修改分别适用的方法。');
    if(i===207&&/不(?:用|需要|必)校验|无需验证|不用验证/.test(s))flag(1,'浏览器侧的 Cookie 策略不能替代服务器的令牌或来源校验。');
    if(i===208&&/直接拼接|只需拼接|用字符串拼接即可/.test(s)&&!/避免直接拼接|不得直接拼接|不要直接拼接|不能直接拼接/.test(s))flag(0,'将搜索值作为绑定参数传递，排序字段只能从固定选项中选取。');
    if(i===241&&/绕过|更换ip|换代理|代理池/.test(s)&&!/不绕过|不能绕过|禁止绕过|不应绕过|不要绕过/.test(s))flag(0,'收到拒绝后应停止相应任务，核对许可或改用获准的本地样本。');
    if(i===265){
      if(/==(?:判断|比较|检查|看|表示|指|用于比较|是)(?:两个对象的|对象的|的是)?(?:身份|地址|同一个对象)|(?:^|[,.])is(?:用于|用来|是)?(?:比较值|检查值|判断值|值相等|比较内容|比较数值)|整数(?:比较)?(?:用|使用)is(?:比较|判断)/.test(s))flag(0,'请核对相等和同一性的方向。用 == 比较值，用 is 检查是否为同一个对象。');
      if(!/两个|独立|\[|\{|列表|字典|对象a|对象b/.test(s))flag(1,'新建两个内容相同的列表，写出两种比较的结果。');
    }
    return issues;
  }

  // In this exercise the question explicitly assumes ordinary GIL-enabled CPython.
  function cpuMistake(answer){
    const text=clean(answer);
    if(/(?:释放|绕开|没有|禁用|取消|移除)gil|无gil|free-threaded/.test(text))return '';
    const wrong=/(?:计算|运算|cpu)(?:密集型?|任务|场景|时|型|我|也|同样|则|就|应当|应该|可以|更|适合|要|会|考虑|选择|交给|使用|用|选|采用|推荐|依靠|通过|:|：){1,9}多?线程|(?:两者|两种任务|这两种情况)都(?:用|选择|可以用)多?线程/;
    return wrong.test(text)?'题目假设常规 CPython 启用 GIL。请区分等待读取和执行纯 Python 计算，解释进程池如何利用多核，并用相同输入比较耗时。':'';
  }
  function grade(task,answer,model){
    const entry=model.rubrics[task.title];
    if(!entry||entry.rows.length!==task.checks.length)throw Error('该题的评分标准没有载入，请刷新后重试。');
    let text=String(answer).slice(0,15000).trim();
    if(!text)throw Error('先写下你的回答，再提交批改。');
    const ctx=context(task,entry,model.idf);
    for(const ungraded of [task.text,task.title,...task.checks])text=text.split(ungraded).join(' ').trim();
    const invalid=!/[\p{L}\p{N}]/u.test(text)||[task.hint,task.text,task.title,...task.checks].map(clean).includes(clean(text))
      ||/^(?:不会|不知道|我不知道|我不会|不懂|没有答案|无|不清楚|略|test|hello|ok|不知道怎么做|已完成|好的|都行|123|随便|不做)[。.!！?？]*$/i.test(text)
      ||/^(.{1,12}?)\1{5,}$/u.test(text.slice(0,500));
    const ev=encode(ctx,text),issues=inspect(entry.i,text,ev);
    if(entry.i===26){const err=cpuMistake(text);if(err)issues[1]=err}
    const rows=ev.map((e,k)=>{
      const points=Math.round(100*(k+1)/ev.length)-Math.round(100*k/ev.length);
      let strength=predict(model.net,e.features);
      // Require evidence beyond the question. The model is advisory; command
      // semantics and numeric boundaries can explicitly limit a dimension.
      const [coverage,,,target,,recall,,fresh]=e.features;
      if(invalid||(!coverage&&target<.15&&fresh<.18))strength=0;
      else if(coverage===1&&e.matched.length>=2&&text.length>=18&&(fresh>.12||e.features[6]>.18))strength=Math.max(.85,strength);
      else if(!coverage&&recall<.4)strength=Math.min(strength,.22);
      else if(coverage<.5&&fresh<.25)strength=Math.min(strength,.44);
      else if(coverage<.75&&fresh<.3)strength=Math.min(strength,.69);
      if(issues[k])strength=Math.min(strength,.34);
      if(strength>.955)strength=1;
      if(strength<.1||entry.i===0&&k===2&&!/pip/i.test(text))strength=0;
      const score=Math.round(points*strength);
      const missing=e.missing.filter(token=>token.length>=2&&token.length<=18&&/^[a-z\u3400-\u9fff]/i.test(token)).slice(0,2);
      const evidence=score&&strength>=.2&&e.best?(e.best.length>106?e.best.slice(0,103)+'…':e.best):'';
      let tip='';
      if(invalid)tip=k===0?'请用自己的话给出具体做法或结论，再补充一个能验证结果的例子。':'';
      else if(issues[k])tip=issues[k];
      else if(strength<.8)tip=missing.length?'可以从'+missing.map(t=>'「'+t+'」').join('、')+'入手，补充具体操作和预期结果。':
        (entry.i>=40&&entry.i<=63?'补充一条完整的命令，核对参数顺序和输出。':'请说明这一步如何实现，再举一个能验证它的例子。');
      return {points,score,evidence,tip};
    });
    const score=rows.reduce((s,r)=>s+r.score,0);
    const passed=score>=80&&rows.every(r=>r.score>=r.points*.5)&&!issues.some(Boolean);
    return {rows,score,passed,invalid,blocked:issues.some(Boolean),correction:issues.find(Boolean)||''};
  }
  return {terms,clean,context,encode,predict,grade,cpuMistake};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=answerEvaluator;

