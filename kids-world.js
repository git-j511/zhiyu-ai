'use strict';
// Game modules register a level list and mount a single stage. A route change
// aborts that stage, including all pending feedback and narration.
const KidIsland = (() => {
  const key='zhiyu.island.v1';
  const games=[
    {id:'route',name:'小屿寻星记',about:'排好方向，带小屿摘星',skill:'编程思维',badge:'领航员',words:'寻路迷宫机器人方向编程顺序指令算法'},
    {id:'monster',name:'怪兽训练营',about:'找出特点，教 AI 分一分',skill:'AI 分类',badge:'训练师',words:'智能分类学习特征训练怪物找家'},
    {id:'pixel',name:'像素魔法屋',about:'补齐图案，学画像素画',skill:'图形创造',badge:'像素画家',words:'绘画画画艺术图案涂色自由画板对称'},
    {id:'memory',name:'海底翻翻乐',about:'翻开贝壳，找相同伙伴',skill:'观察记忆',badge:'海洋侦探',words:'翻牌配对记忆观察力找相同卡片影子'}
  ];
  const count=6, total=games.length*count;
  const url=(g,i)=>'#games/'+g.id+'/'+(i+1);
  const model=g=>window.ZhiyuGames?.[g.id];
  const range=n=>Array.from({length:n},(_,i)=>i);
  const tags=new Set(games.flatMap(g=>range(count).map(i=>url(g,i))));
  const get=(q,r=document)=>r.querySelector(q);
  let scope,scene,dlg,active,voice,voiceTimeout,audio,narrate=false,ephemeral=false;
  let progress={stars:[],last:'',sound:true};
  function read(){
    try {
      const data=JSON.parse(localStorage.getItem(key)||'{}');
      progress.stars=[...new Set([...(Array.isArray(data?.stars)?data.stars:[]).filter(t=>tags.has(t)),...progress.stars])];
      progress.last=tags.has(data?.last)?data.last:progress.last;
      progress.sound=typeof data?.sound==='boolean'?data.sound:progress.sound;
    }catch{ephemeral=true}
  }
  function save(){
    try{localStorage.setItem(key,JSON.stringify(progress))}
    catch{
      if(!ephemeral)tell('浏览器没能保存进度，关掉页面后星星可能消失。');
      ephemeral=true;
    }
  }
  read();
  const done=(g,i)=>progress.stars.includes(url(g,i));
  const earned=g=>range(count).filter(i=>done(g,i)).length;
  const suggested=g=>{
    const last=range(count).find(i=>progress.last===url(g,i)&&!done(g,i));
    return last??range(count).find(i=>!done(g,i))??0;
  };
  const nextPlay=()=>tags.has(progress.last)&&!progress.stars.includes(progress.last)?progress.last:
    [...tags].find(x=>!progress.stars.includes(x))||'#games';
  const graphics={
    pad:'<path d="M7.3 5.6h9.4c2.1 0 3.35 1.55 4.05 4.53l1.17 5.65c.72 3.62-2.37 5.16-4.5 2.74L15.2 16H8.8l-2.23 2.52c-2.12 2.42-5.21.88-4.48-2.74l1.16-5.65c.7-2.98 1.96-4.53 4.05-4.53Z"/><path d="M6 10.8h4M8 8.8v4m7.2-1.1h.1m2.4-2h.1"/>',
    right:'<path d="m9 5 7 7-7 7"/>',
    next:'<path d="M4 12h15m-7-7 7 7-7 7"/>',
    back:'<path d="m15 5-7 7 7 7"/>',
    volume:'<path d="m5.6 16 5.7 4.1V3.9L5.6 8H2v8zM15.6 8.4a5 5 0 0 1 0 7.2M18 5.4a8.8 8.8 0 0 1 0 13.2"/>',
    muted:'<path d="m5.6 16 5.7 4.1V3.9L5.6 8H2v8zM16 9l6 6m0-6-6 6"/>',
    talk:'<path d="M5 18H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-8l-5 3v-3H5ZM7 10v2m3-4v6m4-7v8m3-5v2"/>',
    medal:'<path d="m7.4 11-4-8H9l3 6 3-6h5.6l-4 8"/><circle cx="12" cy="15" r="6.6"/><path d="m12 12 1 2 2 .3-1.5 1.4.25 2-1.75-.88-1.75.88.25-2L9 14.3l2-.3z" fill="currentColor" stroke-width=".65"/>',
    shuffle:'<path d="M3 6h2c6.5 0 7.5 12 14 12h2m-3-3 3 3-3 3m0-18 3 3-3 3m3-3h-2c-2 0-3.5 1.4-5 3.5M3 18h2c2 0 3.5-1.4 5-3.5"/>'
  };
  const sym=(k,n=20)=>graphics[k]?`<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" aria-hidden="true" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${graphics[k]}</svg>`:icon(k,n);
  const star=(n=22,on=true)=>`<svg class="kg-star" aria-hidden="true" width="${n}" height="${n}" viewBox="0 0 40 40"><path d="M16.6 5.15q3.4-6.3 6.8 0l4 7.86 8.15 1.3q6 1.2 1.2 6.1l-5.9 5.92 1.3 8.48q.7 5.36-4.32 2.84L20 33.81l-7.83 3.84q-5.02 2.52-4.32-2.84l1.3-8.48-5.9-5.92Q-1.56 15.5 4.46 14.3l8.15-1.3z" fill="${on?'#ffac16':'#dce5f1'}"/><path d="m20 4.3 5.36 10.34 11.3 1.72-8.23 8.04 1.94 11.25L20 30.33l-10.37 5.32 1.94-11.25-8.23-8.04 11.3-1.72Z" fill="${on?'#ffda37':'#e9eff8'}" stroke="${on?'#ffda37':'#e9eff8'}" stroke-width="2.2" stroke-linejoin="round"/><path d="m17 13 2-4m-9.5 9.3 5.5-.96" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".85"/></svg>`;
  function controller(){
    return `<svg width="43" height="39" viewBox="0 0 48 42" aria-hidden="true"><g transform="rotate(-11 24 21)"><path fill="none" stroke="#1b57cb" stroke-width="3.2" stroke-linecap="round" d="M24 12V7.8q0-4.4 6-4.4"/><path fill="#1449bc" d="M13 10h22q7 0 8.7 9l2.45 13.1q.8 7.8-5.7 7.1-2.8-.4-7.6-7.5H15q-5 7.4-7.8 7.5-6.4.44-5.1-7.5L4.6 18q1.5-8 8.4-8"/><path fill="#3787ff" d="M13 8h22q6.8 0 8.3 8.5l2.57 13.6q.76 6.47-4.5 6.17-2.4-.4-8-8H14.7Q9 36 6.8 36.16q-5.5.31-4.45-6.5l2.5-13.2Q6.2 8 13 8"/><path d="M10 12.8q1-1.7 3.8-1.7h12" stroke="#8cceff" stroke-width="2.1" stroke-linecap="round" fill="none"/><path stroke="white" stroke-width="3.65" stroke-linecap="round" d="M10.2 20h9.6M15 15.2v9.6"/><circle cx="30" cy="22" r="3.1" fill="#ffdc44"/><circle cx="36" cy="16.5" r="3.1" fill="#ff7d83"/></g></svg>`;
  }
  const art=g=>`<span class="kg-cover kg-cover-${g.id}" aria-hidden="true"></span>`;
  const medalBtn=()=>`<button type="button" data-kg="medals" class="kg-loot" title="我的勋章和星星卡" aria-label="我的勋章，已收集 ${progress.stars.length} 颗星星">${star(23)}<b data-kg-total>${progress.stars.length}</b><span>/ ${total}</span><i></i>我的勋章${sym('right',15)}</button>`;
  function playButton(){
    read();
    const last=nextPlay();
    return `<a class="btn primary kg-start" href="${last}">${sym('pad',25)}${last==='#games'?'再玩一局':progress.last||progress.stars.length?'继续闯关':'开始闯关'}</a>`;
  }
  function greeting(){
    return `<button type="button" class="kg-hello" data-kg="hello" aria-label="和小屿打个招呼"><span role="status" hidden></span></button>`;
  }
  function coverCard(g){
    const n=earned(g);
    return `<a class="kg-card kg-${g.id}" href="${url(g,suggested(g))}">
      <div class="kg-window">${art(g)}<span class="kg-card-score">${star(17)}${n}<small>/ ${count}</small></span></div>
      <div class="kg-caption"><div><h3>${g.name}</h3><p>${g.about}</p></div><span class="kg-jump">${sym('play',18)}</span></div>
    </a>`;
  }
  function shelf(){
    return `<section class="kg-shelf" aria-label="游戏乐园"><div class="kg-shelf-head">
      <h2><a href="#games">${controller()}游戏乐园</a></h2>
      <div class="kg-shelf-links">${medalBtn()}<a href="#games" class="kg-level-link">全部关卡${sym('right',17)}</a></div></div>
      <div class="kg-row">${games.map(coverCard).join('')}</div>
    </section>`;
  }
  function shortcut(){
    read();
    return `<a class="kg-shortcut" href="#games">${controller()}<b>游戏乐园</b><small>4 款游戏 · 24 个关卡</small><span>${star()}${progress.stars.length} / ${total} ${sym('right',17)}</span></a>`;
  }
  function search(t){
    if(!t)return '';
    const all=/^(游戏乐园|玩游戏|小游戏|游戏|乐园|闯关|儿童|小学生|小朋友|小屿|勋章|星星|game|games|益智游戏)$/.test(t);
    const list=games.filter(g=>all||[g.name,g.skill,g.words].some(s=>s.toLowerCase().includes(t)));
    if(!list.length)return '';
    const more=`<a href="#games" class="result">${sym('pad')}全部关卡<small>已获得 ${progress.stars.length} 颗星星</small></a>`;
    const hits=list.map(g=>`<a href="${url(g,suggested(g))}" class="result">${art(g)}${g.name}<small>${g.skill}</small></a>`).join('');
    return '<h3>游戏乐园</h3>'+(all?more+hits:hits+more);
  }
  const selectGame=id=>games.find(g=>g.id===id);
  function pick(id,number){
    const g=selectGame(id),i=Number(number)-1;
    return g&&Number.isInteger(i)&&i>=0&&i<count&&model(g)?.levels[i]?{g,i}:null;
  }
  function title(id,n){
    const info=pick(id,n);
    return info?info.g.name+' · 第 '+(info.i+1)+' 关':'游戏乐园';
  }
  function levelChoices(g,current=-1,full=false){
    return `<div class="kg-choices${full?' kg-full':''}">${range(count).map(i=>{
      const label=model(g)?.levels[i]?.title||'',on=done(g,i);
      return `<a href="${url(g,i)}" aria-label="${g.name} 第 ${i+1} 关 ${esc(label)}${on?' 已获得星星':''}" class="kg-choice${on?' kg-won':''}" ${i===current?'aria-current="step"':''}>
        ${full?`<b>${i+1}</b><span>${esc(label)}</span>${star(24,on)}`:`<b>${i+1}</b>${on?star(16):''}`}</a>`
    }).join('')}</div>`;
  }
  function hall(){
    return `<section class="kg-hall wrap">
      <div class="kg-hall-head"><div><div class="kg-hall-title">${controller()}<h1>游戏乐园</h1></div>
        <p>任选一关，集齐一款游戏的 6 颗星星就能赢勋章！</p></div>
        <div class="kg-hall-links">${medalBtn()}<button type="button" class="kg-blue" data-kg="random">${sym('shuffle',18)}随机挑战</button></div>
      </div>
      <div class="kg-hall-cards">${games.map(g=>`<section class="kg-list kg-${g.id}">
        <a class="kg-list-link" href="${url(g,suggested(g))}"><div class="kg-window">${art(g)}</div>
        <div class="kg-list-desc"><div class="kg-list-meta">${g.skill}<span>${star(18)}${earned(g)}/6</span></div><h2>${g.name}</h2>
        <p>${g.about}</p><span class="kg-begin">${earned(g)===count?'再玩一次':earned(g)||progress.last.startsWith('#games/'+g.id+'/')?'继续玩':'开始玩'} ${sym('next',18)}</span></div></a>
        ${levelChoices(g)}
      </section>`).join('')}</div>
      <p class="kg-local">${ephemeral?'星星暂时存在这个页面里，刷新后可能消失。':'星星自动保存在这个浏览器里。'}</p>
    </section>`;
  }
  function view(id,n){
    read();
    const choice=pick(id,n);
    if(!choice)return hall();
    const {g,i}=choice;
    return `<section class="kg-room kg-${g.id}" data-game="${g.id}" data-level="${i+1}">
      <div class="kg-toolbar">
        <a href="#games" class="kg-back">${sym('back',19)}游戏乐园</a>
        <span class="kg-division"></span><b>${g.name}</b>
        <button class="kg-sound" type="button" data-kg="sound" aria-pressed="${progress.sound}" aria-label="游戏音效">${sym(progress.sound?'volume':'muted',21)}</button>
        <button type="button" class="kg-select" data-kg="levels">${sym('grid',17)}选关<span>${i+1} / 6</span></button>
      </div>
      <div class="kg-intro">
        <div class="kg-brief"><h1><span>第 ${i+1} 关</span><b></b></h1><p></p></div>
        <div class="kg-help"><button class="kg-listen" type="button" data-kg="talk" aria-label="朗读玩法" title="朗读玩法">${sym('talk')}<span>听一听</span></button><button class="kg-tip" type="button" data-kg="tip">${sym('bulb')}提示</button></div>
      </div>
      <div class="kg-stage"></div>
      <div class="kg-after" hidden><button class="kg-blue" type="button" data-kg="reward">查看通关奖励 ${sym('next',17)}</button></div>
    </section>`;
  }

  // Short, non-tonal button, water and paper effects only. No media downloads.
  function unlock(){
    if(!progress.sound)return;
    try{
      if(!audio){
        const Context=window.AudioContext||window.webkitAudioContext;
        if(!Context)return;
        audio=new Context();
      }
      if(audio.state==='suspended')audio.resume().catch(()=>{});
    }catch{}
  }
  function sound(name){
    if(!progress.sound||!audio||audio.state!=='running')return;
    try{
      const [len,band,gain]=({tap:[.044,1350,.13],move:[.073,850,.14],pop:[.068,2450,.09],good:[.19,3500,.075],oops:[.135,470,.15]})[name]||[.045,1300,.11];
      const noise=audio.createBuffer(1,Math.ceil(audio.sampleRate*len),audio.sampleRate),samples=noise.getChannelData(0);
      for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
      const src=audio.createBufferSource(),filter=audio.createBiquadFilter(),amp=audio.createGain(),t=audio.currentTime;
      src.buffer=noise;filter.type='lowpass';filter.frequency.setValueAtTime(band,t);
      filter.frequency.exponentialRampToValueAtTime(band*.32,t+len);
      amp.gain.setValueAtTime(.0001,t);amp.gain.linearRampToValueAtTime(gain,t+.005);
      amp.gain.exponentialRampToValueAtTime(.0001,t+len);
      src.connect(filter);filter.connect(amp);amp.connect(audio.destination);src.start();
    }catch{}
  }
  function stopTalking(){
    clearTimeout(voiceTimeout);
    if(voice){
      voice.onerror=voice.onend=null;
      try{speechSynthesis.cancel()}catch{}
      voice=null;
    }
    get('.kg-listen')?.classList.remove('kg-speaking');
  }
  function say(text,manual=false){
    if(!manual&&!narrate)return;
    stopTalking();
    let synthesis,speaker;
    try{
      synthesis=window.speechSynthesis;
      speaker=synthesis?.getVoices?.().find(v=>v.localService&&/^(zh[-_](CN|Hans)|cmn|zh$)/i.test(v.lang));
    }catch{}
    if(!speaker){
      if(manual)tell('没有找到本机普通话语音，可以看文字和图片来玩。');
      return;
    }
    try{
      const line=new SpeechSynthesisUtterance(text);
      line.lang=speaker.lang;line.voice=speaker;line.rate=.92;
      const control=get('.kg-listen');
      voice=line;
      line.onend=()=>{if(line===voice){voice=null;control?.classList.remove('kg-speaking')}};
      line.onerror=()=>{line.onend?.();if(manual)tell('本机暂时无法朗读，可以看文字来玩。')};
      control?.classList.add('kg-speaking');
      synthesis.speak(line);
      voiceTimeout=setTimeout(()=>{if(voice===line)stopTalking()},30000);
    }catch{stopTalking();if(manual)tell('暂时无法朗读，可以看文字来玩。')}
  }
  const emblem=(g,ready=true)=>`<span class="kg-emblem kg-${g.id} ${ready?'':'kg-locked'}"><span class="kg-ribbons"></span><span class="kg-ring">${art(g)}</span>${star(27,ready)}</span>`;
  function openCard(content,skin=''){
    if(!dlg)return;
    if(dlg.open)dlg.close();
    dlg.className='kg-modal '+skin;
    dlg.innerHTML=`<div class="kg-pop"><button aria-label="关闭" type="button" class="kg-x" data-kg="close">${sym('close')}</button>${content}</div>`;
    dlg.showModal();
    (get('[autofocus]',dlg)||get('button',dlg))?.focus({preventScroll:true});
  }
  function showMedals(){
    read();
    const badges=games.filter(g=>earned(g)===count).length;
    openCard(`<h2>我的勋章</h2><p>已收集 ${progress.stars.length} 颗星星 · 获得 ${badges} 枚勋章</p>
      <div class="kg-badges">${games.map(g=>`<a href="${url(g,suggested(g))}" class="kg-${g.id}">${emblem(g,earned(g)===count)}
        <b>${g.badge}</b><span>${g.name}</span>
        <span class="kg-six">${range(count).map(i=>star(17,done(g,i))).join('')}</span><small>${earned(g)===count?'已获得':'还差 '+(count-earned(g))+' 颗星'}</small></a>`).join('')}</div>
        <div class="kg-controls">
          ${progress.stars.length?'<button class="kg-white" type="button" data-kg="postcard">我的星星卡</button>':''}
          <a class="kg-blue" href="${nextPlay()}" autofocus>${badges===4?'回到乐园':'去收集星星'} ${sym('next',17)}</a>
        </div>`,'kg-book');
  }
  // The star card is rendered entirely in memory. Only finished levels
  // influence the picture. It contains neither profile data nor a user ID.
  function starCard(){
    const canvas=document.createElement('canvas');
    canvas.width=1080;canvas.height=1380;
    const c=canvas.getContext('2d'),n=progress.stars.length;
    const palette=['#1863db','#078263','#d13f6f','#6954d9'];
    const soft=['#e7f2ff','#e0f9ef','#ffedf2','#efeaff'];
    const box=(x,y,w,h,r,color)=>{
      c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
    };
    const dot=(x,y,r,color)=>{
      c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
    };
    const print=(label,x,y,size,color,weight=750,align='left')=>{
      c.font=`${weight} ${size}px "Microsoft YaHei","PingFang SC",system-ui,sans-serif`;
      c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;c.fillText(label,x,y);
    };
    const spark=(x,y,r,lit=true,angle=0)=>{
      c.save();c.translate(x,y);c.rotate(angle);
      c.fillStyle=lit?'#ffdb39':'#e5ebf5';c.strokeStyle=lit?'#f9a914':'#d6dfec';
      c.lineWidth=Math.max(3,r*.095);c.lineJoin='round';c.beginPath();
      for(let k=0;k<10;k++){
        const a=k*Math.PI/5,d=k%2?r*.55:r;
        c.lineTo(Math.sin(a)*d,-Math.cos(a)*d);
      }
      c.closePath();c.fill();c.stroke();
      if(lit)dot(-.24*r,-.21*r,.095*r,'#fff8cf');
      c.restore();
    };
    const sky=c.createLinearGradient(0,0,750,1410);
    sky.addColorStop(0,'#1670f9');sky.addColorStop(.54,'#36b8fc');sky.addColorStop(1,'#7561ef');
    box(0,0,1080,1380,0,sky);
    for(let k=0;k<70;k++)dot((89*k+73)%1070,(k*k*23+10)%1373,3+k%5,'#ffffff44');
    spark(875,173,115,true,.2);spark(996,68,26,true,-.24);spark(746,87,27,true,-.12);
    dot(843,164,10,'#362e66');dot(907,175,10,'#362e66');
    c.lineWidth=8;c.lineCap='round';c.strokeStyle='#362e66';c.beginPath();
    c.moveTo(858,192);c.quadraticCurveTo(868,210,885,196);c.stroke();
    print('知屿 AI   /   游戏乐园',74,81,35,'#eaf9ff');
    print(n===total?'星星大满贯！':'我的星星卡',69,186,85,'#fff',850);
    print('收集了 '+n+' 颗星星，获得了 '+games.filter(g=>earned(g)===count).length+' 枚勋章',75,292,38,'#fff');
    games.forEach((g,k)=>{
      const y=370+219*k,m=earned(g);
      box(56,y+7,968,198,38,'#133a8b47');
      box(56,y,968,198,38,'#fff');
      box(86,y+27,160,144,28,soft[k]);
      print(g.skill.slice(0,2),166,y+72,37,palette[k],850,'center');
      print(g.skill.slice(2).trim(),166,y+118,32,palette[k],800,'center');
      print(g.name,289,y+64,43,'#152f55',850);
      range(count).forEach(i=>spark(316+65*i,y+135,25,done(g,i)));
      box(740,y+53,247,92,46,m===count?'#fff1b7':soft[k]);
      print(m===count?g.badge:m+' / 6  颗星',862,y+100,34,m===count?'#935310':palette[k],800,'center');
    });
    print(n===total?'会编程，会分类，还会用像素画画！':'每一颗星星，都藏着一次新发现。',540,1309,37,'#fff',700,'center');
    return canvas.toDataURL('image/png');
  }
  function previewCard(){
    try{
      const src=starCard();
      openCard(`<h2>我的星星卡</h2><img class="kg-print" alt="共 ${progress.stars.length} 颗星星，四款游戏的闯关记录" src="${src}">
        <div class="kg-controls"><button class="kg-white" type="button" data-kg="medals">我的勋章</button>
        <a class="kg-blue" href="${src}" download="知屿AI-星星卡.png" autofocus>保存图片</a></div>
        <p class="kg-local">也可以长按图片保存到手机。</p>`,'kg-postcard');
    }catch{
      const b=get('[data-kg="postcard"]',dlg);
      if(b)b.textContent='请截屏保存勋章';
    }
  }
  function celebrate(s){
    if(!s.win)return;
    const {g,i}=s,{message,fresh,badge,keep}=s.win;
    const title=badge?'获得「'+g.badge+'」勋章！':fresh?'收获一颗星星！':'又闯过一关！';
    const next=[...range(count).slice(i+1),...range(i)].find(n=>!done(g,n));
    const target=next===undefined?'#games':url(g,next);
    const label=next===undefined?'回游戏乐园':next===i+1?'下一关':'挑战第 '+(next+1)+' 关';
    const confetti=range(20).map(k=>`<i style="--i:${k};--c:${['#46beff','#ff837f','#ffcf29','#57dd9b','#a78bff'][k%5]}"></i>`).join('');
    openCard(`<div class="kg-sparkles" aria-hidden="true">${confetti}</div>
      <div class="kg-prize">${badge?emblem(g):star(93)}</div>
      <h2>${title}</h2>
      <p>${esc(message)}</p>
      <div class="kg-rating" aria-label="本游戏收集 ${earned(g)} 颗星">${range(count).map(n=>star(27,done(g,n))).join('')}</div>
      <div class="kg-controls">
        <button type="button" class="kg-white" data-kg="again">${sym('refresh',17)}再玩一次</button>
        <a href="${target}" class="kg-blue" autofocus>${label} ${sym('next',16)}</a>
      </div>
      ${keep?`<button class="kg-text" type="button" data-kg="close">${esc(keep)}</button>`:''}
      ${ephemeral?'<p class="kg-local">星星暂存在本页，关掉页面后可能消失。</p>':''}`,'kg-reward');
    dlg.dataset.reward='1';
    s.notified=true;
  }
  function win(s,message,opts={}){
    if(s!==active||s.win||scene.signal.aborted)return;
    read();
    const {g,i}=s, fresh=!done(g,i);
    if(fresh)progress.stars.push(url(g,i));
    progress.last=url(g,i);save();
    s.win={message:message||'再试试新的关卡吧！',fresh,badge:fresh&&earned(g)===count,keep:opts.keep};
    get('.kg-after').hidden=false;
    if(!document.querySelector('dialog[open]'))celebrate(s);
    sound('good');
  }
  function loadStage(room){
    const {g,i}=pick(room.dataset.game,room.dataset.level);
    scene?.abort();stopTalking();
    scene=new AbortController();
    const s=active={g,i,info:model(g).levels[i],win:null,notified:false};
    const root=get('.kg-stage',room);
    const setIntro=info=>{
      if(active!==s)return;
      s.info=info||model(g).levels[i];
      get('.kg-brief b',room).textContent=s.info.title;
      get('.kg-brief h1 span',room).hidden=!!info;
      get('.kg-brief p',room).textContent=s.info.goal;
    };
    get('.kg-after',room).hidden=true;
    root.replaceChildren();setIntro(null);progress.last=url(g,i);save();
    const signal=scene.signal;
    model(g).mount({root,level:i,signal,setIntro,sound:name=>{if(!signal.aborted)sound(name)},
      say:t=>{if(!signal.aborted)say(t)},win:(msg,opts)=>win(s,msg,opts)});
  }
  function mount(page){
    const room=get('.kg-room');
    document.body.classList.toggle('kg-playing',!!room);
    if(!['games','home','practice','mine'].includes(page))return;
    scope=new AbortController();
    const {signal}=scope;
    const root=get('#content');
    dlg=document.createElement('dialog');
    dlg.className='kg-modal';dlg.setAttribute('aria-label','游戏乐园');root.append(dlg);
    const pop=dlg;
    const pendingPrize=()=>{
      if(active?.win&&!active.notified&&!document.querySelector('dialog[open]'))celebrate(active);
    };
    document.addEventListener('close',pendingPrize,{signal,capture:true});
    let time,spoken=0;
    signal.addEventListener('abort',()=>clearTimeout(time),{once:true});
    if(room){
      try{window.speechSynthesis?.getVoices()}catch{}
      room.addEventListener('pointerdown',unlock,{capture:true,signal});
      room.addEventListener('keydown',unlock,{capture:true,signal});
      loadStage(room);
    }
    root.addEventListener('click',e=>{
      const link=e.target.closest('a');
      if(link?.hasAttribute('download'))return;
      if(link&&pop.contains(link)&&link.hash===location.hash){e.preventDefault();pop.close();return}
      const btn=e.target.closest('[data-kg]');
      if(!btn)return;
      switch(btn.dataset.kg){
        case 'hello':{
          const text=get('span',btn),tips=['你好呀，我是小屿！','点方向箭头，带我去摘星星吧！','去怪兽训练营，教 AI 找规律！','像素魔法屋里还有自由画板哦！','记住贝壳下面藏着谁了吗？'];
          text.textContent=tips[spoken++%tips.length];text.hidden=false;
          clearTimeout(time);time=setTimeout(()=>text.hidden=true,3500);
          break;
        }
        case 'close':stopTalking();pop.close();break;
        case 'medals':showMedals();break;
        case 'postcard':previewCard();break;
        case 'random':{
          const pool=[...tags].filter(t=>!progress.stars.includes(t)),choices=pool.length?pool:[...tags];
          location.hash=choices[Math.floor(Math.random()*choices.length)];break;
        }
        case 'again':pop.close();loadStage(room);window.scrollTo(0,0);root.focus({preventScroll:true});break;
        case 'reward':celebrate(active);break;
        case 'sound':{
          progress.sound=!progress.sound;save();
          btn.setAttribute('aria-pressed',String(progress.sound));
          btn.innerHTML=sym(progress.sound?'volume':'muted',21);
          if(!progress.sound){narrate=false;stopTalking()}
          else{unlock();sound('pop')}
          tell(progress.sound?'游戏音效已打开':'游戏音效已关闭');
          break;
        }
        case 'talk':
          if(voice){stopTalking();narrate=false;break}
          narrate=true;
          say(active.info.title+'。'+active.info.goal,true);
          break;
        case 'tip':{
          const tip=active.info.tip;
          openCard(`<div class="kg-lamp">${sym('bulb',36)}</div><h2>小屿的提示</h2>
            <p>${esc(tip)}</p><button type="button" class="kg-blue" autofocus data-kg="close">我来试试</button>`,'kg-hint');
          say(tip);break;
        }
        case 'levels':
          openCard(`<h2>${active.g.name}</h2><p>选一关，开始挑战</p>${levelChoices(active.g,active.i,true)}
          <button type="button" class="kg-white" data-kg="again">${sym('refresh',18)}重玩本关</button>`,'kg-chooser kg-'+active.g.id);break;
      }
    },{signal});
  }
  function leave(){
    scope?.abort();scene?.abort();stopTalking();narrate=false;
    if(dlg?.open)dlg.close();
    scene=scope=active=dlg=null;
  }
  return {leave,mount,title,view,playButton,shelf,shortcut,search,greeting};
})();
