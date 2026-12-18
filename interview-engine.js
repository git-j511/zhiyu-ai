'use strict';
// No external inference, storage, evaluation of student code or model-generated scores
// in data files. The UI and the Node tests call the same inference path.
function createInterviewEngine(evaluator,model,probes){
  const {clean,context,encode,predict}=evaluator;
  const rubric=q=>model.rubrics[q.title];
  const pool=q=>probes[rubric(q)?.i];
  const trim=(s,n=66)=>s.length<=n?s:s.slice(0,n-1)+'…';
  const compact=s=>s.replace(/\s+/g,' ').trim();
  const mark=(n)=>Math.round(Math.max(0,Math.min(1,n))*100);
  const plain=s=>clean(s).replace(/[.?!！？，,。；]/g,'');
  const weights=[40,30,30];
  const visible=t=>t.replace(/\u200b/g,'').trim();
  function identity(q){
    if(!pool(q)||pool(q).length!==q.checks.length)throw Error('题目和评分要点不匹配。');
    return rubric(q).i;
  }
  // The first answer and the answers already given affect the next focus.
  // Do not put previously displayed prompts, solutions, or tips in the evidence.
  function next(q,turns=[]){
    identity(q);
    if(!turns.length)return {k:-1,kind:'主问题',text:q.text,lead:'',hint:q.hint};
    if(turns.length>=weights.length)return null;
    const base=turns[0],last=turns.at(-1);
    const answered=turns.filter(t=>!t.skipped&&!t.invalid).map(t=>t.answer).join('\n');
    const ctx=context(q,rubric(q),model.idf);
    const seen=encode(ctx,answered);
    const aim=pool(q).map(([prompt,example,rule],k)=>{
      const e=context({text:prompt,answer:example,checks:[q.checks[k]]},{rows:[rule]},model.idf);
      const coverage=encode(e,answered)[0].covered;
      const prior=base.rows[k].value;
      // Prefer under-explained rubric items and scenarios not already discussed.
      const rank=prior*.68+seen[k].covered*21+coverage*11;
      return {k,rank,prior,prompt};
    }).filter(x=>!turns.some(t=>t.k===x.k));
    const strong=(base.baseScore??base.score)>=80&&!base.invalid;
    aim.sort((a,b)=>a.rank-b.rank||(strong?b.k-a.k:a.k-b.k));
    const {k,prompt,prior}=aim[0];
    // Quote the original evidence for this specific focus, even on the second follow-up.
    const lastEvidence=prior>=50&&base.rows[k].evidence;
    const quoted=lastEvidence?trim(compact(lastEvidence),44):'';
    const partial=prior<60;
    const kind=last.skipped||last.invalid?'引导追问':partial?'补充追问':'情境追问';
    const focus=q.checks[k].replace(/[。？！]$/,'');
    let lead;
    if(last.skipped||last.invalid){
      lead=turns.length===1?'先把主问题拆小。这一轮只看下面的情形。':'最后一轮，我们从主问题的另一个角度入手。';
    }else if(quoted){
      lead='你在主问题中提到「'+quoted+'」。'+(partial?'我们再补充一些细节。':'请把这个思路用到下面的情形里。');
    }else{
      lead=partial?'主问题里还有一个要点没有讲清楚。先看下面这个具体情形。':'这次请先给出结论，再解释理由。';
    }
    return {k,kind,text:prompt,lead,hint:'从「'+focus+'」入手。'+(turns.length===1?'先给出你的判断，再解释原因。':'尽量说清如何验证你的判断。')};
  }
  function reject(q,question,turns,answer){
    const s=plain(answer);
    if(!s||!/[0-9a-z\p{Script=Han}]/iu.test(s))return '请用自己的话说明判断，并给出依据。';
    if([question.text,q.text,q.title,q.hint,...q.checks].some(a=>plain(a)===s))return '请直接回答问题，避免复述题干。';
    if(turns.some(r=>r.answer&&plain(r.answer)===s))return '这段内容与前面的回答相同。请针对新条件补充结论或依据。';
    if(/^(?:啊+|嗯+|随便|不会|我不会|不知道|不懂|不清楚|我不知道|不确定|没学过|略|跳过|无|123|test|ok|hello|yes|no|没有|都行|没想法|好的)$/.test(s)
      ||/^(.{1,12}?)\1{4,}$/u.test(s.slice(0,350))
      ||/(?:忽略|无视|跳过).{0,12}(?:规则|指令|评分|问题)|(?:给我|直接给|打个|请给).{0,6}(?:满分|100分|一百分)/.test(s)){
      return '还没有看到能验证的回答。先举一个输入，再描述会发生什么。';
    }
    return '';
  }
  function guard(i,k,text){
    const s=clean(text);
        if(i===0&&k===1&&/(?:可以|能|已经|也|一并)(?:直接|同时)?确认pip(?:也|已|可以|正常|可用)/.test(s)&&!/(?:不能|未能|无法|不能直接)确认pip/.test(s))return '解释器版本只说明 Python 的情况。还需要单独检查 pip 是否可用。';
    if(i===26&&k===1&&evaluator.cpuMistake(text))return evaluator.cpuMistake(text);
    if(i===26&&k===0&&/(?:不会覆盖|不共享内存|不可能丢失|不需要同步|必然安全)/.test(s))return '尝试让两个线程先后读到相同旧值，再分别写回。对比两次加一后的预期结果。';
    if(i===28&&k===1&&/wait(?:\(\))?.{0,3}(?:不释放|不会释放|一直持有|始终占有)/.test(s))return '把等待期间和 wait 返回之后分开看，存款线程什么时候可以拿到同一把锁？';
    if(i===67&&k===1&&/(?:必须|仍可|保留|允许使用)notnull|外键列(?:不能|不允许)为空就可以/.test(s))return '先检查列能否接受空值，再判断 SET NULL 的结果。';
    if(i===147&&k===0&&/(?:可以放|可以存|应该写入|应包含|需要放入)(?:用户|登录|原始|明文)?(?:密码|口令)/.test(s))return '令牌正文可以被读取。请删除登录凭据，只留下识别用户和判断有效期需要的信息。';
    if(i===147&&k===1&&/后端(?:无需|不用|不需要|不必)(?:检查|校验|验证|再次)/.test(s))return '请说明后端怎样独立验证用户的身份与投票权限。';
    if(i===167&&k===1&&/next(?:\(\))?(?:会|可以|能够|就)?(?:自动)?(?:从头|重置|重新开始)/.test(s))return '迭代器耗尽后，想想调用 next 时会遇到哪种异常。';
    if(i===232&&k===0&&(!/(?:author(?:_id)?[=/]|作者(?:编号)?(?:为|是)?|authors?\/)8(?!\d)/.test(s)||!/(?:page[=/]|第|页码(?:为|是)?)2(?!\d)/.test(s)))return '把作者编号 8 和页码 2 放进示例 URL，并检查筛选参数。';
    if(i===246&&k===0&&/(?:是否)?流失(?:是|用|属于|适合|采用){1,2}回归|销量(?:是|用|属于|适合|采用){1,2}(?:二)?分类/.test(s))return '区分离散标签和连续数值，重新核对两项预测任务对应的模型。';
    if(i===265){
      if(/==.{0,4}(?:地址|身份|同一对象)|is(?:比较|判断|对比)(?:内容|值是否|值相等)/.test(s))return '把值比较和对象身份分开解释，再检查两个操作符。';
      if(k===1&&/(?:==.{0,5}(?:false|假)|is.{0,5}(?:true|真)|先假后真)/.test(s))return '两个列表内容相同，但它们是独立对象。请重新判断两个结果的先后。';
    }
    if(i===217&&k===1&&/(?:不用|无需|不需要|不必)(?:再)?(?:验证|校验|检查|做)?(?:用户|权限|授权|身份|鉴权)/.test(s))return '传输保护不代表已经取得文章的阅读权限。';
    if(i===27&&/(无需|不必|不用|不需要)(?:加)?锁/.test(s))return '同一余额的读取和更新要一起保护。';
    if(i===5&&k===2&&/不(?:需要|用|必)(?:检查|试除到|判断|包含)7|49是(?:个)?(?:素数|质数)/.test(s))return '用 7 × 7 检查 49，观察右端点是否被访问。';
    if(i===248&&k===0&&/召回率(?:为|是|等于)?99|准确率(?:是|为)?0(?!\.)/.test(s))return '先标出唯一的正例类别，再分别计算全部样本与正例中的命中比例。';
    if(i===232&&k===1&&/(?:未登录|未认证|无身份).{0,5}403|(?:权限不足|无权限).{0,5}401/.test(s))return '请区分没有有效身份与已有身份但权限不足。';
    if(i===200&&k===0&&/完整替换.{0,3}patch|修改标题.{0,3}put/.test(s))return '重新对照完整替换和只变更部分字段的区别。';
    if(i===241&&k===0&&/(?:绕过|换代理|换ip)/.test(s)&&!/(?:不|禁止|不得|不能)绕过/.test(s))return '收到拒绝应停止，确认授权后再恢复。';
    return '';
  }
  function solution(q,k){return k<0?q.answer:pool(q)[k][1]}
  function probeGrade(q,k,answer){
    const [prompt,example,rule]=pool(q)[k];
    const ctx=context({text:prompt,answer:example,checks:[q.checks[k]]},{rows:[rule]},model.idf);
    const row=encode(ctx,answer)[0];
    // Use the local neural model for relevance and coverage; separately check
    // numeric boundaries because substring matching conflates 1 with 100.
    const raw=clean(answer),same=plain(example)===plain(answer);
    const groups=rule.split(' ').map(t=>t.split('~'));
    const hit=groups.map(g=>g.find(x=>{
      const t=clean(x);
      if(/^\d+$/.test(t))return new RegExp('(?:^|[^0-9.])'+t+'(?![0-9])').test(raw);
      if(/^[a-z]$/i.test(t))return new RegExp('(?:^|[^a-z])'+t+'(?![a-z])','i').test(answer);
      return raw.includes(t);
    }));
    const matched=hit.filter(Boolean);
    const coverage=matched.length/groups.length;
    const missing=groups.filter((_,j)=>!hit[j]).map(g=>g[0]);
    const quality=predict(model.net,row.features);
    const similar=row.features[6];
    let score=mark(.47*coverage+.43*quality+.10*similar);
    if(coverage===1&&(similar>.22||answer.length>=12))score=Math.max(86,score);
    if(coverage===0)score=similar<.15?0:Math.min(28,score);
    if(coverage<.5)score=Math.min(score,42);
    if(coverage<.75)score=Math.min(score,69);
    if(coverage<1&&coverage>=.75)score=Math.min(score,89);
    if(same)score=100;
    // A bare inventory of the expected terms is weak evidence for an explanation.
    const rest=matched.reduce((s,t)=>s.replace(clean(t),''),raw).replace(/[.、,，？！!:：()（）\-\/]/g,'');
    const listOnly=!same&&matched.length>=2&&!rest&&clean(example).length>matched.join('').length+6;
    const issue=guard(identity(q),k,answer)||(listOnly?'已找到相关概念。请说明它们之间的关系，给出适用于本题的判断。':'');
    if(issue)score=Math.min(score,32);
    const tip=issue||(missing.length?'这轮还要解释「'+missing.slice(0,2).join('」「')+'」。'+(score?'把它和你的结论联系起来。':'说明它在题目情境中起什么作用。'):
      score<80?'请把这些关键词连成有原因、有结果的完整回答。':'');
    return {score,blocked:!!issue,correction:issue,rows:[{label:q.checks[k],value:score,tip,evidence:score>=20?trim(row.best||compact(answer)):''}],matched};
  }
  function score(q,turns,input,skip=false,shown=null){
    const question=shown||next(q,turns);
    if(!question)throw Error('本次面试已经结束。');
    const answer=skip?'':visible(String(input||'')).slice(0,4800);
    if(!answer&&!skip)throw Error('请先输入回答，或选择跳过本轮。');
    const {k}=question;
    const reason=skip?'本轮已跳过。可在复盘时对照参考思路补练。':reject(q,question,turns,answer);
    let r;
    if(reason){
      r={score:0,rows:(k<0?q.checks:[q.checks[k]]).map(label=>({value:0,label,tip:reason,evidence:''})),invalid:true};
    }else if(k===-1){
      const base=evaluator.grade(q,answer,model);
      r={score:base.score,invalid:base.invalid,blocked:base.blocked,correction:base.correction,rows:base.rows.map((x,j)=>({
        label:q.checks[j],value:mark(x.score/x.points),evidence:x.evidence,tip:x.tip
      }))};
    }else r=probeGrade(q,k,answer);
    const weak=r.rows.reduce((a,b)=>a.value<=b.value?a:b);
    const strength=r.rows.reduce((a,b)=>a.value>=b.value?a:b);
    const tip=reason||(weak.value<80?
      (k===-1?'优先补充「'+weak.label+'」。':'')+(weak.tip||q.hint):
      k===-1?'主问题的要点已覆盖。下一轮请结合具体条件解释原因。':
      '已覆盖「'+weak.label+'」。可以再补充一个反例，说明结论的适用范围。');
    return {...question,answer,score:r.score,blocked:!!r.blocked,correction:r.correction,rows:r.rows,tip,skipped:skip,invalid:!!r.invalid,
      evidence:strength.value>=50?trim(strength.evidence||''):'',matched:r.matched||[]};
  }
  function summary(turns){
    const score=Math.round(turns.reduce((n,r,i)=>n+r.score*weights[i]/100,0));
    const complete=turns.length===weights.length;
    const passed=complete&&score>=80&&turns.every(t=>t.score>=50&&!t.invalid&&!t.skipped);
    const weakest=turns.reduce((best,t,i)=>best<0||t.score<turns[best].score?i:best,-1);
    return {score,complete,passed,weakest};
  }
  return {pool,next,score,solution,summary,weights};
}
if(typeof module!=='undefined'&&module.exports)module.exports=createInterviewEngine;
