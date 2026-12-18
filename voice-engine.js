'use strict';

// Voice input is optional. Only the local path loads our worker and Mandarin data.
// The device microphone is never opened by a route change or by the reader.
const interviewAudio=(()=>{
  const AudioCtx=()=>window.AudioContext||window.webkitAudioContext;
  const Recognition=()=>window.SpeechRecognition||window.webkitSpeechRecognition;
  const canLocal=()=>!!(window.isSecureContext&&window.WebAssembly&&window.Worker&&AudioCtx()&&navigator.mediaDevices?.getUserMedia);
  const canNative=()=>!!(window.isSecureContext&&Recognition());
  const failure={
    NotAllowedError:'麦克风权限未开启。请在浏览器的站点设置里允许麦克风，再重试。',
    SecurityError:'此页面无法访问麦克风。请在独立浏览器窗口打开网站。',
    NotFoundError:'没有找到麦克风。请连接输入设备再重试。',
    NotReadableError:'麦克风无法启动。请检查输入设备或关闭正在占用它的应用。',
    AbortError:'语音输入已中断，已保留转写内容。',
    'no-speech':'没有听清声音。请靠近麦克风后再说一次。',
    'language-not-supported':'浏览器没有可用的普通话识别服务。请切换到本机识别。',
    network:'浏览器语音服务连接失败。可以改用本机识别或键盘输入。',
    'service-not-allowed':'当前浏览器不允许使用语音服务。可以改用本机识别。'
  };
  failure['not-allowed']=failure.NotAllowedError;
  failure['audio-capture']=failure.NotReadableError;
  const message=e=>failure[e?.name]||failure[e?.error]||e?.friendly||'语音识别暂不可用。请重试或直接输入文字。';
  const problem=friendly=>Object.assign(new Error(friendly),{friendly});
  const join=(a,b)=>!a?b:!b?a:a+(/[。？！.?!，、：；\n]$/.test(a)?'':'，')+b;
  const words=s=>String(s||'').replace(/([\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/gu,'$1').trim();
  let loaded=null;

  function script(file,signal,part=false){
    return new Promise((resolve,reject)=>{
      const el=document.createElement('script');
      let value=null;
      const cancel=()=>finish(problem('已取消加载。'));
    const fail=()=>finish(problem('缺少本机语音资源。请按 README 运行 python scripts/setup-voice.py 后重新打开页面，或改用文字作答。'));
      const timeout=setTimeout(fail,75000);
      function finish(err){
        clearTimeout(timeout);signal.removeEventListener('abort',cancel);
        el.onload=el.onerror=null;el.voicePart=()=>{};el.remove();
        err?reject(err):resolve(value);
        value=null;
      }
      if(signal.aborted)return cancel();
      signal.addEventListener('abort',cancel,{once:true});
      if(part)el.voicePart=str=>{
        if(signal.aborted)return;
        if(Uint8Array.fromBase64)value=Uint8Array.fromBase64(str);
        else{
          const raw=atob(str);value=new Uint8Array(raw.length);
          for(let i=0;i<raw.length;i++)value[i]=raw.charCodeAt(i);
        }
      };
      el.onload=()=>part&&!value?fail():finish();
      el.onerror=fail;
      el.src='vendor/voice/'+file+'?v=11';
      document.head.appendChild(el);
    });
  }
  function release(){
    if(loaded){loaded.worker.terminate();loaded=null}
  }
  async function getModel(signal,progress){
    if(loaded?.ready)return loaded;
    progress(0);
    const parts=new Array(8);
    let count=0,next=0;
    async function loadParts(){
      while(next<8&&!signal.aborted){
        const k=next++;
        parts[k]=await script('cn-'+k+'.js',signal,true);
        progress(++count);
      }
    }
    await Promise.all([window.Vosk?null:script('vosk.js',signal),loadParts(),loadParts()]);
    signal.throwIfAborted();
    const data=new Blob(parts,{type:'application/gzip'});
    parts.fill(null);
    // Pass the Blob by structured clone so file: workers need no fetch or URL access.
    let model;
    try{
      model=new window.Vosk.Model(data,-2);
      await new Promise((resolve,reject)=>{
        const fault=()=>complete(problem('本机模型未能启动。请释放一些内存，或换用浏览器识别。'));
        const timeout=setTimeout(fault,60000);
        function complete(error){
          clearTimeout(timeout);
          signal.removeEventListener('abort',fault);
          model.worker.removeEventListener('error',fault);
          model.removeEventListener('load',onLoad);
          model.removeEventListener('error',fault);
          error?reject(error):resolve();
        }
        function onLoad(e){e.detail?.result?complete():fault()}
        signal.addEventListener('abort',fault,{once:true});
        model.worker.addEventListener('error',fault);
        model.addEventListener('error',fault);
        model.addEventListener('load',onLoad);
      });
      signal.throwIfAborted();
      loaded=model;
      return loaded;
    }catch(err){model?.worker.terminate();throw err}
  }

  // Collect mono samples outside the main thread. Never route the mic to the speakers.
  const processorCode=`class InterviewInput extends AudioWorkletProcessor{
    constructor(){
      super();this.n=0;this.audio=new Float32Array(2048);this.ended=false;
      this.port.onmessage=()=>{this.ended=true;this.send();this.port.postMessage(null)};
    }
    send(){
      if(!this.n)return;
      const batch=this.audio.slice(0,this.n);
      this.port.postMessage(batch,[batch.buffer]);this.n=0;
    }
    process(inputs){
      const mono=inputs[0]?.[0];
      if(!this.ended&&mono)for(let i=0;i<mono.length;i++){
        this.audio[this.n++]=mono[i];if(this.n===this.audio.length)this.send();
      }
      return !this.ended;
    }
  }
  registerProcessor("interview-input",InterviewInput)`;

  async function microphoneNode(ctx,onSamples,onDrained){
    if(ctx.audioWorklet&&window.AudioWorkletNode){
      const url=URL.createObjectURL(new Blob([processorCode],{type:'application/javascript'}));
      try{
        await ctx.audioWorklet.addModule(url);
        const node=new AudioWorkletNode(ctx,'interview-input',{channelCount:1,outputChannelCount:[1]});
        node.port.onmessage=e=>e.data===null?onDrained():onSamples(e.data);
        return node;
      }catch(error){if(!ctx.createScriptProcessor)throw error}
      finally{URL.revokeObjectURL(url)}
    }
    const fallback=ctx.createScriptProcessor(2048,1,1);
    fallback.onaudioprocess=e=>{
      e.outputBuffer.getChannelData(0).fill(0);
      onSamples(e.inputBuffer.getChannelData(0));
    };
    return fallback;
  }
  function local(events){
    const controller=new AbortController(),{signal}=controller;
    let ctx,stream,node,source,recognizer,model;
    let final='',partial='',closing=false,drained=false,flushTimer,drainTimer;
    const report=()=>events.text(join(final,partial));
    function closeInput(){
      for(const track of stream?.getTracks()||[]){track.onended=null;track.stop()}
      stream=null;
      source?.disconnect();source=null;
    }
    function dropAudio(){
      closeInput();
      if(node?.port){node.port.onmessage=null;node.port.close()}
      else if(node)node.onaudioprocess=null;
      node?.disconnect();node=null;
      if(ctx&&ctx.state!=='closed')ctx.close().catch(()=>{});
      ctx=null;
    }
    function abort(){
      if(signal.aborted)return;
      controller.abort();clearTimeout(flushTimer);clearTimeout(drainTimer);
      dropAudio();
      if(model){
        model.worker.removeEventListener('error',onFault);
        model.removeEventListener('error',onFault);
      }
      recognizer?.remove();recognizer=null;
    }
    function finish(error){
      if(signal.aborted)return;
      abort();events.done(error||'');
    }
    function onFault(){
      finish('本机转写中断，请检查已识别的内容后重试。');
      release();
    }
    function samples(data){
      if(signal.aborted||drained||!recognizer)return;
      let sum=0;
      for(const x of data)sum+=x*x;
      events.volume(Math.min(1,Math.sqrt(sum/data.length)*8));
      try{recognizer.acceptWaveformFloat(data,ctx.sampleRate)}catch{onFault()}
    }
    function drain(){
      if(signal.aborted||drained)return;
      drained=true;clearTimeout(drainTimer);dropAudio();
      // Keep the explicit flush in the same queue as the last frame.
      // A normal result can still be in flight before the final flush reply.
      try{recognizer.retrieveFinalResult()}catch{onFault();return}
      flushTimer=setTimeout(()=>finish('转写收尾超时，请核对最后一句。'),6000);
    }
    function stop(){
      if(signal.aborted||closing)return;
      closing=true;
      if(!recognizer){finish();return}
      closeInput();
      if(node?.port){
        drainTimer=setTimeout(drain,350);
        node.port.postMessage('flush');
      }else drain();
    }
    async function start(){
      const Ctx=AudioCtx();
      try{ctx=new Ctx({sampleRate:16000})}catch{ctx=new Ctx()}
      const ready=ctx.resume().catch(()=>{});
      model=await getModel(signal,n=>events.state('loading',n));
      if(signal.aborted)return;
      model.worker.addEventListener('error',onFault);
      model.addEventListener('error',onFault);
      events.state('waiting');
      const media=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
      if(signal.aborted){media.getTracks().forEach(t=>t.stop());return}
      stream=media;
      for(const t of stream.getAudioTracks())t.onended=()=>finish('麦克风已断开，请核对转写内容。');
      await Promise.race([ready,new Promise(resolve=>setTimeout(resolve,1400))]);
      if(signal.aborted)return;
      if(ctx.state!=='running')throw problem('当前页面未能启动音频。请回到本页，再次点按语音作答。');
      const input=await microphoneNode(ctx,samples,drain);
      if(signal.aborted){input.disconnect();input.port?.close();return}
      node=input;
      recognizer=new model.KaldiRecognizer(ctx.sampleRate);
      recognizer.on('error',onFault);
      recognizer.on('partialresult',msg=>{
        if(signal.aborted)return;
        const v=words(msg.result.partial);
        if(v!==partial){partial=v;report()}
      });
      recognizer.on('result',msg=>{
        if(signal.aborted)return;
        const segment=words(msg.result.text);
        final=join(final,segment||(msg.flush?partial:''));
        partial='';report();
        if(msg.flush)finish();
      });
      source=ctx.createMediaStreamSource(stream);
      source.connect(node);node.connect(ctx.destination);
      events.state('listening');
    }
    start().catch(e=>finish(message(e)));
    return {stop,abort};
  }

  // Optional browser service. Never start it as an automatic retry for local mode.
  function native(events){
    const Engine=Recognition(),rec=new Engine();
    let ended=false,closing=false,timer;
    rec.lang='zh-CN';rec.continuous=true;rec.interimResults=true;
    rec.maxAlternatives=1;
    function finish(note='',silent=false){
      if(ended)return;
      ended=true;clearTimeout(timer);
      rec.onstart=rec.onresult=rec.onerror=rec.onend=null;
      try{rec.abort()}catch{}
      if(!silent)events.done(note);
    }
    rec.onstart=()=>{if(!ended&&!closing)events.state('listening')};
    rec.onresult=e=>{
      if(ended)return;
      // Each event is a complete snapshot. Replace interim hypotheses, never append them.
      const segments=[];
      for(let i=0;i<e.results.length;i++){
        const part=String(e.results[i][0]?.transcript||'').trim();
        if(part)segments.push(part);
      }
      events.text(segments.join(' ').replace(/([\u3400-\u9fff]) (?=[\u3400-\u9fff])/gu,'$1'));
    };
    rec.onerror=e=>finish(e.error==='aborted'&&closing?'':message(e));
    rec.onend=()=>finish();
    events.state('waiting');
    try{rec.start()}catch(err){queueMicrotask(()=>finish(message(err)))}
    return {
      stop(){
        if(closing||ended)return;
        closing=true;
        timer=setTimeout(()=>finish('已保留当前转写，请核对最后一句。'),4000);
        try{rec.stop()}catch{finish()}
      },
      abort(){finish('',true)}
    };
  }
  return {canLocal,canNative,local,native,release,ready:()=>!!loaded?.ready};
})();

