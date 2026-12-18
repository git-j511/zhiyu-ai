'use strict';

// Model bytes only. Prompts never enter the cache or the downloader.
function createTutorRuntime(changed){
  const meta=window.zhiyuModel, bundled=!!window.zhiyuBundledModel;
  const total=meta.parts.length, version=meta.sha, dbName='zhiyu.weights.v1';
  const saved=new Set();
  const abortErr=()=>new DOMException('操作已取消','AbortError');
  const check=signal=>{if(signal.aborted)throw abortErr()};
  const fail=hint=>Object.assign(new Error(hint),{hint});
  let db=null,net=null,controller=null,kill=null,scanning=null;
  const view={phase:'idle',note:'',verified:0,total,pct:0,bundled,cacheOK:true,stored:0};
  function signalChange(phase,note='',pct=0){
    Object.assign(view,{phase,note,pct,stored:saved.size});changed();
  }
  const key=i=>version+'-'+String(i).padStart(3,'0');
  const bytes=i=>Math.min(meta.chunk,meta.size-i*meta.chunk);
  const capable=()=>typeof WebAssembly==='object'&&typeof Worker==='function'&&!!window.crypto?.subtle;
  function transaction(mode,work){
    return new Promise((yes,no)=>{
      const t=db.transaction('parts',mode);
      const req=work(t.objectStore('parts'));
      t.oncomplete=()=>yes(req?.result);
      t.onabort=()=>no(t.error||Error('IndexedDB aborted'));
      t.onerror=()=>no(t.error||Error('IndexedDB error'));
    });
  }
  function scan(){
    if(scanning)return scanning;
    if(bundled)return Promise.resolve();
    scanning=(async()=>{
      try{
        db=await new Promise((yes,no)=>{
          const req=indexedDB.open(dbName,1);
          req.onupgradeneeded=()=>req.result.createObjectStore('parts');
          req.onsuccess=()=>yes(req.result);
          req.onerror=()=>no(req.error);
          req.onblocked=()=>no(Error('blocked'));
        });
        db.onversionchange=()=>db.close();
        const keys=new Set(await transaction('readonly',s=>s.getAllKeys()));
        for(let i=0;i<total;i++)if(keys.has(key(i)))saved.add(i);
      }catch{view.cacheOK=false}
      view.stored=saved.size;changed();
    })();
    return scanning;
  }
  function script(src,signal,isData=false){
    return new Promise((yes,no)=>{
      const el=document.createElement('script');
      let data=null;
      const cancel=()=>finish(abortErr());
      const failed=()=>finish(fail(isData?'未读到模型分块。请完整解压离线包后再打开 index.html。':'未能读取本机推理组件，请检查站点文件或重新打开页面。'));
      function finish(err){
        clearTimeout(timer);signal.removeEventListener('abort',cancel);
        el.onload=el.onerror=null;el.onShard=()=>{};el.remove();
        err?no(err):yes(data);data=null;
      }
      const timer=setTimeout(failed,60000);
      if(signal.aborted)return cancel();
      signal.addEventListener('abort',cancel,{once:true});
      if(isData)el.onShard=part=>{
        if(signal.aborted)return;
        if(Uint8Array.fromBase64)data=Uint8Array.fromBase64(part);
        else{
          const raw=atob(part);data=new Uint8Array(raw.length);
          for(let x=0;x<raw.length;x++)data[x]=raw.charCodeAt(x);
        }
      };
      el.async=true;el.onload=()=>isData&&!data?failed():finish();
      el.onerror=failed;el.src=src;document.head.append(el);
    });
  }
  async function valid(i,buf){
    if(!buf||buf.byteLength!==bytes(i))return false;
    const digest=await crypto.subtle.digest('SHA-256',buf);
    return Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')===meta.parts[i];
  }
  async function write(i,blob){
    if(!db||!view.cacheOK)return;
    try{await transaction('readwrite',s=>s.put(blob,key(i)));saved.add(i)}
    catch{view.cacheOK=false}
  }
  async function read(i,signal){
    if(!saved.has(i))return null;
    let item;
    try{item=await transaction('readonly',s=>s.get(key(i)))}catch{view.cacheOK=false}
    check(signal);
    if(item instanceof Blob&&await valid(i,await item.arrayBuffer()))return item;
    saved.delete(i);
    if(view.cacheOK)await transaction('readwrite',s=>s.delete(key(i))).catch(()=>{view.cacheOK=false});
    return null;
  }
  async function pull(start,signal,put){
    // A resumed request may return the complete file. Respect Content-Range,
    // then verify each fixed-size part before persisting it.
    const at=start*meta.chunk;
    const response=await fetch(meta.url,{signal,credentials:'omit',referrerPolicy:'no-referrer',
      headers:at?{Range:'bytes='+at+'-'}:{}});
    if(!response.ok||!response.body)throw fail('模型下载未完成。请稍后续传，或选择本地 GGUF 文件。');
    let i=response.status===206?start:0;
    const reader=response.body.getReader();
    let part=new Uint8Array(bytes(i)),n=0;
    try{
      while(i<total){
        check(signal);
        const {value,done}=await reader.read();
        if(done)break;
        let p=0;
        while(p<value.length&&i<total){
          const count=Math.min(value.length-p,part.length-n);
          part.set(value.subarray(p,p+count),n);n+=count;p+=count;
          if(n===part.length){
            if(i>=start)await put(i,part,true);
            i++;n=0;
            if(i<total)part=new Uint8Array(bytes(i));
          }
        }
      }
      if(i<total)throw fail('下载中断。已校验的分块可以继续使用，请重试或导入本地文件。');
    }finally{reader.cancel().catch(()=>{})}
  }

  async function weights(kind,file,signal){
    const parts=[];
    if(kind==='import'&&file?.size!==meta.size)throw fail('请选择官方文件 '+meta.file+'（639,446,688 字节）。不支持其他量化版本。');
    function report(i,action){
      view.verified=i;signalChange('preparing',action+' · '+i+' / '+total,Math.floor(100*i/total));
    }
    async function put(i,buf,save){
      check(signal);
      if(!await valid(i,buf))throw fail('模型第 '+(i+1)+' 块校验失败，已阻止载入。请更换文件或重试。');
      check(signal);
      const blob=new Blob([buf]);parts[i]=blob;
      if(save)await write(i,blob);
      report(i+1,kind==='download'?'下载并校验':kind==='import'?'导入并校验':'校验内置模型');
    }
    for(let i=0;i<total;i++){
      check(signal);
      if(kind==='bundle'){
        await put(i,await script('vendor/tutor/weights/'+i+'.js',signal,true),false);
      }else if(kind==='import'){
        await put(i,await file.slice(i*meta.chunk,i*meta.chunk+bytes(i)).arrayBuffer(),true);
      }else{
        const cached=await read(i,signal);
        if(cached){parts[i]=cached;report(i+1,'校验本机缓存');continue}
        if(kind!=='download')throw fail('本机缺少完整的模型，请继续下载或导入模型文件。');
        report(i,'下载并校验');
        await pull(i,signal,put);
        break;
      }
    }
    check(signal);
    const model=new Blob(parts);parts.length=0;
    if(model.size!==meta.size)throw fail('本地模型不完整，无法启动。');
    return model;
  }

  function terminate(){
    const current=net;net=null;
    if(current?.proxy?.worker)current.proxy.worker.terminate();
    else if(current)current.exit().catch(()=>{});
  }
  function stop(){
    if(controller){
      controller.abort();
      if(kill)kill();
    }
  }
  function unload(){
    if(controller)return;
    terminate();signalChange('idle','已释放推理内存。');
  }
  async function erase(){
    if(controller||!db||bundled)return;
    terminate();
    try{await transaction('readwrite',s=>s.clear());saved.clear();view.cacheOK=true;signalChange('idle','已移除本机模型缓存。')}
    catch{signalChange('error','缓存未能清除，请在浏览器的网站设置中管理存储空间。')}
  }
  function guard(work,signal,ms){
    return new Promise((resolve,reject)=>{
      let timer,finished=false;
      function finish(v,e){
        if(finished)return;
        finished=true;clearTimeout(timer);kill=null;
        e?reject(e):resolve(v);
      }
      timer=setTimeout(()=>finish(null,fail('推理超时。请关闭占用内存的页面，缩短问题后重试。')),ms);
      kill=()=>finish(null,abortErr());
      work.then(v=>finish(v),e=>finish(null,e));
      if(signal.aborted)kill();
    });
  }
  async function load(kind,file){
    if(controller)return false;
    if(net)return true;
    const {signal}=controller=new AbortController();
    try{
      signalChange('preparing','正在打开本机模型');
      await scan();check(signal);
      if(!capable())throw fail('需要支持 WebAssembly 和安全存储的浏览器，请用新版 Edge 或 Chrome 打开。');
      if(!window.ZhiyuRuntime)await script('vendor/tutor/runtime.js?v=12',signal);
      const gguf=await weights(kind,file,signal);
      check(signal);signalChange('loading','正在启动千问，分配本机内存',100);
      const {Wllama,wasm}=window.ZhiyuRuntime;
      const logger={debug(){},log(){},warn(){},error(){}};
      net=new Wllama({'single-thread/wllama.wasm':wasm},{logger,suppressNativeLog:true});
      await guard(net.loadModel([gguf],{n_ctx:2048,n_batch:128,n_threads:1,seed:36}),signal,95000);
      check(signal);
      signalChange('ready',!bundled&&!view.cacheOK?'本次可用，存储空间不足或受限，下次需重新导入。':'');
      return true;
    }catch(e){
      terminate();
      const hint=view.phase==='loading'?'本机模型启动失败。请释放约 1.5 GB 可用内存，使用新版桌面浏览器重试。':'无法取得模型。请重试，或在离线包里直接打开 index.html。';
      signalChange(signal.aborted?'idle':'error',signal.aborted?'已取消载入。':e.hint||hint);
      return false;
    }finally{controller=null}
  }
  async function generate(buildPrompt,onText,options={}){
    const limit=options.limit||384;
    if(!net||controller)throw Error('本机模型尚未就绪。');
    const {signal}=controller=new AbortController();
    let count=0,last='',aborted=false;
    try{
      signalChange('generating','正在阅读问题');
      const work=async()=>{
        let prompt=await buildPrompt();
        let n=(await net.tokenize(prompt,true)).length;
        for(let step=1;n>1590&&step<=3;step++){
          check(signal);
          prompt=await buildPrompt(step);
          n=(await net.tokenize(prompt,true)).length;
        }
        if(n>1590)throw fail('问题过长。请分段提问，或只附上相关代码。');
        check(signal);
        const response=await net.createCompletion(prompt,{
          nPredict:limit,useCache:true,abortSignal:signal,
          sampling:{temp:.38,top_k:20,top_p:.88,penalty_repeat:1.08,penalty_last_n:64,...options.sampling},
          onNewToken:(token,part,text,opt)=>{
            if(signal.aborted){opt.abortSignal();return}
            if(!count++)signalChange('generating','正在生成回答');
            last=text.replace(/\uFFFD+$/g,'');
            if(count>60&&/(.{10,90}?)\1{3,}$/su.test(last.slice(-500))){
              aborted=true;opt.abortSignal();
            }
            onText(last);
            if(options.complete?.(last))opt.abortSignal();
          }
        });
        return response;
      };
      const text=await guard(work(),signal,300000);
      if(!text.trim())throw fail('模型没有返回内容，请换一种问法。');
      signalChange('ready');
      return {text,limited:count>=limit||aborted};
    }catch(e){
      if(signal.aborted||!e.hint||e.hint.includes('超时'))terminate();
      signalChange(net?'ready':'idle');
      if(signal.aborted)return {text:last,stopped:true};
      throw Error(e.hint||'本机推理中断。请检查可用内存或缩短问题后重试。');
    }finally{controller=null}
  }
  return {view,scan,load,generate,stop,unload,erase,available:()=>bundled||saved.size===total};
}

