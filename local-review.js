'use strict';

// Share one in-memory Qwen session with the tutor. A review never downloads a model.
const localReview=(()=>{
  const engine=localTutor.engine,state=engine.view,pref='zhiyu.local-review.v1';
  const available=()=>engine.available()||state.phase==='ready';
  let enabled=true,job=null,scanned=state.bundled;
  try{enabled=localStorage.getItem(pref)!=='quick'}catch{}
  function panel(){
    return '<div class="lr-panel"></div>';
  }
  function refresh(){
    const root=document.querySelector('.lr-panel');
    if(!root||job)return;
    if(!scanned){
      scanned=true;
      engine.scan().then(refresh);
    }
    const ready=available(),on=enabled&&ready;
    root.innerHTML=`<div class="lr-mode">
      <div class="lr-name">${icon('spark',17)}<b>${on?'千问精评':'快速评分'}</b>
      <span>${on?'Qwen3 0.6B · 本机推理':'本机评分要点'}</span></div>
      ${ready?`<button type="button" data-lr="toggle" title="切换本题和后续练习的评分方式">${on?'切换到快速评分':'启用千问精评'}</button>`:
      '<button type="button" data-tutor-open data-review-setup>配置千问模型</button>'}
    </div>`;
  }
  function paint(){
    if(!job||!job.node.isConnected)return;
    const node=job.node;
    const t=Math.floor((Date.now()-job.time)/1000);
    const step=state.phase==='preparing'?state.note:state.phase==='loading'?'启动本机千问模型':
      job.step||'正在核对作答与评分要点';
    const note=node.querySelector('.lr-work');
    if(note)note.textContent=step+' · '+t+' 秒';
  }
  function cancel(quick=false){
    if(!job)return;
    job.intent=quick?'quick':'cancel';
    if(job.owns)engine.stop();
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-lr]');
    if(!b)return;
    if(b.dataset.lr==='toggle'&&!job){
      enabled=!enabled;
      try{localStorage.setItem(pref,enabled?'qwen':'quick')}catch{}
      refresh();
    }else if(b.dataset.lr==='quick')cancel(true);
    else if(b.dataset.lr==='cancel')cancel();
  });
  document.addEventListener('tutorstate',()=>job?paint():refresh());
  window.addEventListener('pagehide',()=>cancel());

  function quick(reason=''){
    return {source:'quick',reason};
  }
  function fallback(label){
    return quick(label+'，本次采用快速评分。');
  }
  async function evaluate(root,data){
    if(job)return null;
    if(data.invalid)return quick('本轮缺少有效作答，按评分规则处理。');
    if(!reviewModel.eligible(data.answer))return quick('检测到修改评分要求的文字，已使用本机评分规则。');
    if(!enabled)return quick();
    await engine.scan();
    if(!root.isConnected||job)return null;
    if(!available())return quick();
    if(!['idle','ready','error'].includes(state.phase))return fallback('模型正在处理其他任务');
    const node=root.querySelector('.lr-panel');
    if(!node)return quick();
    const current=job={node,owns:false,intent:'',step:'',time:Date.now()};
    const cancelled=()=>current.intent||!node.isConnected;
    const stopResult=()=>current.intent==='quick'?quick('已切换为本轮快速评分。'):null;
    const timer=setInterval(paint,1000);
    node.innerHTML=`<div class="lr-wait" role="status"><i></i><b>千问精评</b><span class="lr-work"></span></div>
      <div class="lr-wait-actions"><span>仅在本机运行，可能需要几分钟。</span>
        <button type="button" data-lr="quick">本次快速评分</button><button type="button" data-lr="cancel">取消</button></div>`;
    paint();
    try{
      current.owns=true;
      if(state.phase!=='ready'){
        const ok=await engine.load(state.bundled?'bundle':'cache');
        if(cancelled())return stopResult();
        if(!ok)return fallback(state.note||'模型未能启动');
      }
      let truncated=false;
      const result=await engine.generate(step=>{
        const packet=reviewModel.build(data,step);
        truncated=packet.truncated;
        return packet.prompt;
      },text=>{
        current.step=text.includes('追问')?'正在设计下一轮追问':text.length>6?'正在整理改进建议':'正在评估回答';
        paint();
      },{limit:data.follow?127:97,sampling:{temp:.22,top_k:16,top_p:.86,penalty_repeat:1.09},
        complete:text=>reviewModel.complete(text,!!data.follow)});
      if(cancelled()||result.stopped)return stopResult();
      const model=reviewModel.parse(result.text,data);
      if(!model)return fallback('千问未返回可核验的评分');
      return {...model,truncated};
    }catch(e){
      return cancelled()?stopResult():fallback(e.message||'模型推理中断');
    }finally{
      clearInterval(timer);
      job=null;
      refresh();
    }
  }

  function report(r,base,project=false){
    const m=reviewModel.restore(r);
    if(!m||m.source!=='qwen')return `<p class="lr-fast">${esc(m?.reason||'快速评分 · 按本机评分要点评估')}</p>`;
    return `<div class="lr-report">
      <div class="lr-name">${icon('spark',17)}<b>千问点评</b><span>Qwen3 · 本机</span></div>
      <p>${esc(m.advice)}</p>
      <details><summary>${project?'代码质量':'评分构成'} · 要点 ${Number(base)} 分 · 千问 ${Number(m.score)} 分</summary>
        <p>要点占 75%，千问占 25%，合并后四舍五入。${project?'折算为 20 分，另 80 分来自实际测试。':'没有有效作答时得 0 分。关键内容有误时会限制得分。'}${m.truncated?'内容较长，模型读取了节选。':''}请结合要点核实模型建议。</p></details>
    </div>`;
  }
  return {evaluate,panel,refresh,busy:()=>!!job,cancel,report};
})();
