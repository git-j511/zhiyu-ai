'use strict';

const interviewVoice=(()=>{
  const glyphs={
    mic:'<rect x="8" y="2" width="8" height="13" rx="4"/><path d="M4.5 10.5a7.5 7.5 0 0 0 15 0M12 18v4m-4 0h8"/>',
    speaker:'<path d="M3 9h4l5-4v14l-5-4H3ZM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14"/>',
    stop:'<rect x="5" y="5" width="14" height="14" rx="3" fill="currentColor" stroke="none"/>',
    close:'<path d="m6 6 12 12M6 18 18 6"/>',
    wave:'<path d="M2 10v4m4-8v12m4-15v18m4-13v8m4-11v14m4-9v4"/>'
  };
  function symbol(name,size=18){
    return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${glyphs[name]}</svg>`;
  }
  const canRead=()=>!!(window.speechSynthesis&&window.SpeechSynthesisUtterance);
  let active=null,pending=null,rate=1,releaseTimer;
  let preference='local';
  // A bookmarked or refreshed question stays quiet. Only an explicit voice
  // interview link, speaker control, or answer button activates the reader.
  function enter(id){
    pending={id,time:Date.now()};
    if(canRead())speechSynthesis.getVoices();
  }
  document.addEventListener('click',e=>{
    const a=e.target.closest('a[data-voice-start]');
    if(a&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey&&!e.defaultPrevented)enter(a.dataset.voiceStart);
  });
  function newRoom(id){
    const automatic=pending?.id===id&&Date.now()-pending.time<3000;
    pending=null;
    return {automatic,chosen:false};
  }
  function leave(){
    if(!active)return;
    active.detach();active=null;
    // Let adjacent rounds and questions reuse the model. Release WASM memory
    // when the learner moves on to the Python or SQL workspaces.
    clearTimeout(releaseTimer);
    releaseTimer=setTimeout(()=>{if(!active)interviewAudio.release()},90000);
  }
  function interrupt(){
    active?.interrupt();
  }
  window.addEventListener('pagehide',()=>{interrupt();clearTimeout(releaseTimer);interviewAudio.release()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)interrupt()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')interrupt()});
  document.addEventListener('click',e=>{if(e.target.closest('[data-action="search"],[data-action="about"],[data-action="menu"]'))interrupt()},true);

  function player(){
    return `<div class="vc-playbar">
      <button class="vc-play" type="button" data-vc-play>${symbol('speaker')}朗读问题</button>
      <div class="vc-wave" aria-hidden="true">${'243657965358765346876452'.split('').map((h,i)=>`<i style="--h:${h};--t:${-i*.08}s"></i>`).join('')}</div>
      <div class="vc-prefs">
        <label class="vc-auto"><input type="checkbox" data-vc-auto>自动读题</label>
        <label class="vc-select vc-speed"><select aria-label="提问语速" data-vc-rate>
          ${[.8,1,1.2,1.5].map(v=>`<option value="${v}" ${rate===v?'selected':''}>${v}×</option>`).join('')}
        </select></label>
      </div>
    </div><p class="vc-readnote" role="status"></p>`;
  }
  function controls(){
    return `<div class="vc-capture" data-phase="idle">
      <div class="vc-line">
        <button type="button" class="vc-record" data-vc-mic aria-describedby="vc-policy">${symbol('mic',19)}语音作答</button>
        <div class="vc-live"><div class="vc-meter" aria-hidden="true">${'123456789'.split('').map(()=>'<i></i>').join('')}</div><time data-vc-elapsed hidden>00:00</time><span data-vc-state role="status"></span></div>
        <label class="vc-select vc-engine"><select aria-label="转写方式" data-vc-engine>
          <option value="local">本机识别</option>${window.zhiyuBundledModel?'':'<option value="native">浏览器识别（可能联网）</option>'}
        </select></label>
      </div>
      <div class="vc-load" hidden><progress aria-label="载入普通话识别模型" max="8" value="0"></progress></div>
      <div class="vc-foot"><p id="vc-policy"></p><button type="button" hidden data-vc-revert>撤销转写</button></div>
      <p role="alert" class="vc-warning"></p><div class="vc-check"></div>
    </div>`;
  }

  // Spell out operators that some Chinese system voices pronounce as silence.
  function speakable(text){
    return text.replace(/>>>/g,' Python 交互提示符 ')
      .replace(/==/g,' 双等号 ').replace(/!=/g,' 不等于 ').replace(/>=/g,' 大于等于 ').replace(/<=/g,' 小于等于 ')
      .replace(/√/g,'根号 ').replace(/\b(CPU|SQL|GIL|API|TCP|IP|HTTPS?|URL|JSON|HTML|CSS|ORM|MVC|REST|CSV|FTP|GPU|SSD|TTL|IDE|CSRF|XSS)\b/g,s=>s.split('').join(' '))
      .replace(/\bI\/O\b/g,'I O').replace(/\.py\b/g,' 点 P Y').replace(/\s+/g,' ').trim();
  }
  function phrases(text){
    const parts=speakable(text).match(/[^。！？；]+[。！？；]?/g)||[text];
    const chunks=[];
    for(let p of parts){
      while(p.length>66){
        const split=Math.max(p.lastIndexOf('，',65),p.lastIndexOf('、',65),p.lastIndexOf(' ',65));
        const n=split>26?split+1:60;
        chunks.push(p.slice(0,n));p=p.slice(n);
      }
      if(p.trim())chunks.push(p);
    }
    return chunks;
  }
  function reader(root,room){
    const play=$('[data-vc-play]',root),auto=$('[data-vc-auto]',root),speed=$('[data-vc-rate]',root);
    const note=$('.vc-readnote',root),bar=$('.vc-playbar',root);
    const available=canRead();
    let utterance=null,clock=0,run=0,heard=false;
    const label=()=>{
      play.innerHTML=utterance?symbol('stop')+'停止朗读':symbol('speaker')+(heard?'重听问题':'朗读问题');
      bar.classList.toggle('vc-speaking',!!utterance);
    };
    function stop(){
      ++run;clearTimeout(clock);
      if(utterance){
        utterance.onend=utterance.onerror=utterance.onstart=null;
        utterance=null;speechSynthesis.cancel();
      }
      label();
    }
    function read(){
      if(!available||play.disabled||document.hidden)return;
      stop();
      const question=$('.iv-current',root).textContent;
      const scene=$('.iv-dialog .lr-case',root)?.textContent;
      const token=run,queue=phrases(scene?scene+'。'+question:question);
      let voice=null,attempts=0;
      note.textContent='';
      function failed(){
        if(run!==token)return;
        stop();
        note.textContent='暂时无法朗读。请检查设备的中文语音包，或直接阅读题目。';
      }
      function next(){
        if(run!==token||!root.isConnected)return;
        clearTimeout(clock);
        if(!queue.length){utterance=null;label();return}
        try{
          // The list can be empty during cold start. Never let the browser pick a remote voice.
          if(!voice)voice=speechSynthesis.getVoices().find(v=>v.localService&&/^(zh([-_]CN|[-_]Hans|$)|cmn)/i.test(v.lang));
          if(!voice){
            if(++attempts<14){clock=setTimeout(next,180);return}
            stop();note.textContent='此设备没有可用的本地普通话声音。安装系统中文语音包后可离线朗读，也可以直接看题。';return;
          }
          const u=new SpeechSynthesisUtterance(queue.shift());


          u.voice=voice;
          u.lang='zh-CN';u.rate=rate;
          u.onstart=()=>{
            if(run!==token||utterance!==u)return;
            heard=true;clearTimeout(clock);clock=setTimeout(failed,Math.max(18000,u.text.length*800/rate));
          };
          u.onend=()=>{if(utterance===u&&run===token)next()};
          u.onerror=()=>{if(utterance===u)failed()};
          utterance=u;label();clock=setTimeout(failed,9500);
          speechSynthesis.speak(u);
        }catch{failed()}
      }
      next();
    }
    auto.checked=available&&room.automatic;
    if(!available)note.textContent='当前环境没有朗读服务，仍可阅读题目和输入回答。';
    function lock(yes){play.disabled=auto.disabled=speed.disabled=!available||yes}
    lock(false);
    play.onclick=()=>{
      if(utterance){stop();return}
      if(!room.chosen){auto.checked=room.automatic=true}
      read();
    };
    speed.onchange=()=>{rate=Number(speed.value);if(utterance)read()};
    auto.onchange=()=>{
      room.chosen=true;room.automatic=auto.checked;
      if(auto.checked&&!utterance)read();
      if(!auto.checked)stop();
    };
    if(auto.checked)read();
    return {lock,stop,enable(){if(!room.chosen&&available)auto.checked=room.automatic=true}};
  }

  // Offer context-specific corrections for easily confused sounds. Never
  // change a learner's meaning or submit a suggested term without their click.
  function proofread(root,spoken,replace){
    const target=$('.vc-check',root);
    target.replaceChildren();
    const context=$('.iv-title h1')?.textContent+' '+$('.iv-current',root).textContent+' '+spoken;
    const pairs=[
      [/并发|进程|线程|锁|共享|同步/,['县城','现成','线城'],'线程'],
      [/并发|进程|线程|地址空间/,['进城','进成'],'进程'],
      [/异步|协程|调度/,['携程','协成'],'协程'],
      [/函数|变量|对象|代码/,['函授'],'函数'],
      [/数据库|外键|订单表/,['外件','外建'],'外键'],
      [/数据库|主键|外键/,['主建'],'主键'],
      [/数据库|索引|查询/,['所引'],'索引'],
      [/缓存|数据库|请求|接口/,['缓冲存储器','环存'],'缓存'],
      [/Python|解释器|脚本|安装|生成器|迭代器/i,['派森','拍森','派神'],'Python'],
      [/数据分析|pandas|数据框|表格|清洗/i,['潘达斯','胖达斯'],'pandas'],
      [/网页|网络|端口|浏览器/,['短口'],'端口']
    ];
    for(const [topic,alternatives,term] of pairs){
      if(!topic.test(context))continue;
      const word=alternatives.find(a=>spoken.includes(a));
      if(!word)continue;
      const b=document.createElement('button');b.type='button';
      b.textContent='把「'+word+'」改为「'+term+'」';
      b.onclick=()=>replace(word,term);
      target.append(b);
    }
    if(target.childElementCount)target.prepend('术语校对');
  }
  function mount(root,room,area){
    leave();
    clearTimeout(releaseTimer);
    const speak=reader(root,room);
    const box=$('.vc-capture',root),mic=$('[data-vc-mic]',box),mode=$('[data-vc-engine]',box);
    const state=$('[data-vc-state]',box),policy=$('#vc-policy',box),warning=$('.vc-warning',box);
    const elapsed=$('[data-vc-elapsed]',box),progress=$('progress',box),undo=$('[data-vc-revert]',box);
    const bars=$$('.vc-meter i',box);
    const controls=$$('.iv-form .iv-actions button',root);
    const local=interviewAudio.canLocal(),native=!window.zhiyuBundledModel&&interviewAudio.canNative();
    let job=null,generation=0,phase='idle',before='',prefix='',snapshot='',stoppedNote='',timer,waitTimer,startTime,lastText,said='';
    mode.options[0].disabled=!local;
    if(mode.options[1])mode.options[1].disabled=!native;
    mode.value=preference==='native'&&native?'native':'local';
    const browser=()=>mode.value==='native';
    const canRecord=()=>browser()?native:local;
    function info(){
      if(!canRecord()){
        state.textContent='可键盘输入';
        policy.textContent=window.isSecureContext?'当前环境不支持语音输入，可使用系统听写键或直接打字。':'麦克风需要安全连接，请通过 HTTPS 打开网站。';
        return;
      }
      if(phase==='idle')state.textContent='普通话 · 实时转写';
      policy.textContent=browser()?'浏览器可能将音频发送至其语音服务。按下作答键即使用此方式。':
      interviewAudio.ready()?'本机处理，不保存录音。停止后可以校对或继续说。':'本机转写需先按 README 安装普通话语音包。也可直接输入文字。';
    }
    function showPhase(next,count=0){
      phase=box.dataset.phase=next;
      const running=next!=='idle';
      elapsed.hidden=next!=='listening'&&next!=='stopping';
      progress.parentElement.hidden=next!=='loading';
      progress.value=count;
      mic.disabled=!canRecord()||next==='stopping';
      mode.disabled=running||!(local||native)||mode.options.length===1;
      area.readOnly=running;
      area.setAttribute('aria-busy',String(running));
      speak.lock(running);
      for(const b of controls)b.disabled=running;
      if(next==='idle'){
        mic.innerHTML=symbol('mic',19)+(area.value.trim()?'继续说':'语音作答');info();
      }else if(next==='listening'){
        mic.innerHTML=symbol('stop',19)+'结束收音';
        state.textContent='正在听';
        policy.textContent='说话时文字会出现在下方。结束收音后可修改并提交。';
      }else if(next==='stopping'){
        mic.innerHTML=symbol('wave',18)+'转写中';
        state.textContent='正在确认最后一句';
      }else{
        mic.innerHTML=symbol('close',17)+'取消';
        state.textContent=next==='waiting'?'等待麦克风权限':count===8?'正在启动本机模型':'载入普通话模型 '+count+' / 8';
      }
    }
    function update(t){
      area.value=t;
      area.dispatchEvent(new Event('input',{bubbles:true}));
      area.scrollTop=area.scrollHeight;
    }
    function end(note=''){
      ++generation;
      clearInterval(timer);clearTimeout(waitTimer);
      job=null;
      const recorded=!!said&&area.value!==before;
      snapshot=recorded?area.value:'';
      undo.hidden=!recorded;
      const listening=phase==='listening'||phase==='stopping';
      showPhase('idle');
      if(recorded){
        said=snapshot.slice(prefix.length);
        state.textContent='已转写，可修改';
        function suggest(){
          proofread(root,said,(word,term)=>{
            if(!snapshot||snapshot!==area.value||phase!=='idle')return;
            const text=said.replaceAll(word,term);
            if(prefix.length+text.length>area.maxLength)return;
            snapshot=prefix+text;said=text;
            update(snapshot);suggest();
          });
        }
        suggest();
      }
      if(note||stoppedNote)warning.textContent=note||stoppedNote;
      else if(listening&&!recorded)warning.textContent='没有听清，请靠近麦克风再试一次，或用键盘输入。';
    }
    function abort(note){
      if(phase==='idle')return;
      job?.abort();
      end(note);
    }
    function stop(note=''){
      if(phase!=='listening')return;
      stoppedNote=note;
      clearInterval(timer);showPhase('stopping');
      job?.stop();
    }
    function begin(){
      if(phase!=='idle'||!canRecord())return;
      before=area.value;
      prefix=before&&!/[\n\s]$/.test(before)?before+'\n':before;
      if(prefix.length>=area.maxLength){warning.textContent='已达到字数上限，删减后可继续说。';return}
      speak.stop();speak.enable();
      const token=++generation;
      $('.vc-check',box).replaceChildren();
      said=snapshot=stoppedNote='';undo.hidden=true;warning.textContent='';
      elapsed.textContent='00:00';
      bars.forEach(el=>el.classList.remove('vc-on'));
      const current=()=>token===generation&&box.isConnected;
      showPhase(browser()||interviewAudio.ready()?'waiting':'loading');
      const events={
        state(value,n){
          if(!current())return;
          showPhase(value,n);
          if(value==='waiting')waitTimer=setTimeout(()=>abort('没有获得麦克风权限。请允许访问后再试。'),45000);
          if(value!=='listening')return;
          clearTimeout(waitTimer);
          startTime=lastText=Date.now();
          timer=setInterval(()=>{
            if(!current())return;
            const seconds=Math.floor((Date.now()-startTime)/1000);
            elapsed.textContent=[Math.floor(seconds/60),seconds%60].map(x=>String(x).padStart(2,'0')).join(':');
            if(seconds>=180)stop('本段已达 3 分钟。核对文字后可继续说。');
            else if(Date.now()-lastText>30000)stop('30 秒未识别到新内容，已停止收音。');
          },500);
        },
        volume(v){
          if(!current())return;
          bars.forEach((el,i)=>el.classList.toggle('vc-on',i<Math.round(v*bars.length)));
        },
        text(t){
          if(!current()||said===t)return;
          said=t;lastText=Date.now();
          const all=t?prefix+t:before;
          update(all.slice(0,area.maxLength));
          if(all.length>=area.maxLength)stop('已达到 4800 字上限，请核对文字后提交。');
        },
        done(note){if(current())end(note)}
      };
      try{job=browser()?interviewAudio.native(events):interviewAudio.local(events)}
      catch{end('声音服务未能启动。请重试或使用文字作答。')}
    }
    mic.onclick=()=>{
      if(phase==='idle')begin();
      else if(phase==='listening')stop();
      else if(phase!=='stopping')abort('已取消，不再收音。');
    };
    undo.onclick=()=>{
      if(phase!=='idle'||!snapshot||area.value!==snapshot)return;
      snapshot='';undo.hidden=true;update(before);showPhase('idle');
      state.textContent='已恢复原稿';warning.textContent='';
    };
    area.addEventListener('input',()=>{
      if(phase!=='idle')return;
      if(snapshot!==area.value||!snapshot){snapshot='';undo.hidden=true;$('.vc-check',box).replaceChildren()}
      warning.textContent='';showPhase('idle');
    });
    mode.onchange=()=>{preference=mode.value;warning.textContent='';showPhase('idle')};
    showPhase('idle');
    active={
      interrupt(){speak.stop();abort('已停止收音。请核对当前文字后继续。')},
      detach(){speak.stop();clearInterval(timer);clearTimeout(waitTimer);++generation;job?.abort();job=null}
    };
  }
  return {enter,newRoom,player,controls,mount,leave,interrupt,symbol};
})();

