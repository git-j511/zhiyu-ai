'use strict';
/* Quiet, untimed matching. All art lives inside the page, including the
   silhouettes in the last three levels. Card backs don't announce answers. */
(() => {
  const levels=[
    {title:'贝壳里的朋友',pairs:2,cols:2,goal:'点开两张牌，找出 2 对一样的海洋伙伴。',tip:'先点左上角，再点右上角。两张不一样也没关系，记住它们住在哪儿。',idea:'把位置和图案连起来记。比如，左上角住着一只海星。'},
    {title:'珊瑚礁聚会',pairs:3,cols:3,goal:'找到 3 对一样的伙伴。试试一排一排地找！',tip:'点「看一眼」翻开所有贝壳。给每一排编个小故事，记好了再合上。',idea:'一排一排地看，把大任务拆成几个小任务，更容易记。'},
    {title:'海底捉迷藏',pairs:6,cols:4,goal:'这里藏着 6 对伙伴。找到一样的两只，让它们团聚吧！',tip:'先记住最有特点的一只，比如有两只大钳子的螃蟹。找到一对，再记下一对。',idea:'翻到新伙伴时，先想想在哪里见过它。这就像从记忆里查找线索。'},
    {title:'谁的影子',pairs:3,cols:3,shadow:true,goal:'给 3 只海洋伙伴找到影子。注意看它们的形状！',tip:'影子没有颜色，看看外面一圈。海星有五个角，章鱼下方有一排小脚。',idea:'颜色藏起来了，轮廓也能告诉我们它是谁。形状是一条好线索。'},
    {title:'深海小侦探',pairs:4,cols:4,shadow:true,goal:'把每只小动物和它的影子配在一起，找齐 4 对。',tip:'找一找钳子、尾巴和小脚。这些很特别的地方，变成影子也能看见。',idea:'一个特点不够时，可以再找一个。比方说，先看尾巴，再找鱼鳍。'},
    {title:'海洋大团圆',pairs:6,cols:4,shadow:true,goal:'6 只动物的影子混在一起了。让每个伙伴找回自己的影子吧！',tip:'先找外形最特别的海星和螃蟹，再找其他伙伴。还没记住，就点「看一眼」。',idea:'你把形状和位置两条线索合在了一起。教 AI 认图时，也能用到不止一种特征。'}
  ];
  const helpers=[
    ['海星','#ffdf58','#ff8636'],['小章鱼','#d5a5ff','#8152de'],
    ['小丑鱼','#ffb13a','#ff6926'],['小海龟','#93ef86','#18ae86'],
    ['螃蟹','#ff927a','#ed4258'],['小鲸鱼','#76dffa','#2985ea']
  ];
  function face(x,y,scale=1){
    return `<g transform="translate(${x} ${y}) scale(${scale})">
    <g fill="#15284f"><ellipse cx="-12.8" rx="3.3" ry="4.75"/><ellipse cx="12.8" rx="3.3" ry="4.75"/></g>
    <g fill="white"><circle cx="-13.5" cy="-1.75" r="1.42"/><circle cx="12.1" cy="-1.75" r="1.42"/></g>
    <g fill="#ff7684" opacity=".83"><ellipse cx="-18" cy="5" rx="4.1" ry="2.3"/><ellipse cx="18" cy="5" rx="4.1" ry="2.3"/></g>
    <path d="M-4 4Q0 10 4 4" stroke="#27385a" stroke-width="2.5" fill="none" stroke-linecap="round"/></g>`;
  }
  function art(){
    const pictures=[
      `<path d="M43 13q7-16 14 0l9 20 21 2q16 2 4 14L74 64l4 21q2 16-12 8L50 82 31 93q-13 6-10-9l5-21L9 48Q-2 37 13 35l22-2Z" fill="url(#kf-g0)" stroke="#f38036" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M44 25l4-9M18 41l13-2" stroke="#fff6ab" stroke-width="4" stroke-linecap="round"/>
      <g fill="#fff8bc"><circle cx="76" cy="45" r="3"/><circle cx="66" cy="76" r="3.1"/><circle cx="32" cy="76" r="3.1"/><circle cx="51" cy="30" r="2.8"/></g>${face(50,52,.91)}`,
      `<path d="M18 52C10 28 25 8 49 8s41 19 34 46c-3 11 9 9 11 16 3 10-8 14-17 9 0 11-16 15-22 3-3 11-18 13-22 1-15 10-23-2-17-10C5 78 1 64 11 61q10-2 7-9Z" fill="url(#kf-g1)" stroke="#7448c8" stroke-width="2.6"/>
      <path d="M27 33Q31 21 45 18" stroke="#f6deff" stroke-width="5" stroke-linecap="round" fill="none"/>
      <g fill="#e5bafe"><circle cx="67" cy="24" r="4"/><circle cx="74" cy="33" r="2.5"/></g>
      <path d="M18 62q-3 9-9 7m22-1q-3 12-9 13m24-10q-1 10-4 12m22-15q0 5 4 10m11-15q3 6 7 7" fill="none" stroke="#d79af7" stroke-width="4" stroke-linecap="round"/>${face(50,46,1.23)}`,
      `<path d="M38 35Q42 6 62 17q8 5 1 17M43 66q12 24 20 14l-1-13M69 48Q102 14 93 43q-3 9-1 14 9 30-22-1Z" fill="#fc8825" stroke="#d75821" stroke-width="2.5"/>
      <path d="M7 55Q9 30 34 26 65 20 80 50 69 77 37 76 8 74 7 55" fill="url(#kf-g2)" stroke="#d75821" stroke-width="2.6"/>
      <path d="M37 27Q48 50 38 75l12-1q10-24 1-46ZM61 32q6 18 0 37l10-8q3-8 1-18Z" fill="white"/>
      <path d="M49 52q17-8 11 4-7 10-14 1Z" fill="#ff993c" stroke="#e56125" stroke-width="2.2"/>
      <path d="M15 43q6-9 15-10" stroke="#ffe18a" stroke-width="4" stroke-linecap="round" fill="none"/>${face(26,52,.7)}`,
      `<path d="M34 39C22 10-5 26 13 45l13 9q-23 15-12 25t23-5L50 92l12-18q16 16 25 6t-13-25q32-21 16-29T67 40" fill="#53daaa" stroke="#159d87" stroke-width="2.5"/>
      <ellipse cx="50" cy="59" rx="30" ry="31" fill="#248f65" stroke="#11755f" stroke-width="2.4"/>
      <ellipse cx="50" cy="60" rx="26" ry="27" fill="#9de261"/>
      <path d="m49 48 15 10-6 16H41l-6-16Zm-24 7 7 4 6 16-5 4q-10-8-8-24Zm51 0-8 4-7 16 5 4q12-9 10-24ZM38 83l4-6h16l4 6q-10 6-24 0Z" fill="#2eb579"/>
      <ellipse cx="50" cy="31" rx="22" ry="23" fill="url(#kf-g3)" stroke="#169b77" stroke-width="2.6"/>
      <path d="M37 22q3-7 11-7" fill="none" stroke="#d2ffaf" stroke-width="4" stroke-linecap="round"/>${face(50,31,.78)}`,
      `<path d="M30 60 19 45m62 0L70 60M22 63Q9 62 8 72m17-2Q12 74 15 84m19-6q-9 5-6 12M78 63q13-1 14 9m-17-2q13 4 10 14M66 78q9 5 6 12" fill="none" stroke="#e84b46" stroke-width="6" stroke-linecap="round"/>
      <path d="M30 37Q26 6 17 29L9 18Q-5 48 16 50 28 51 30 37Zm40 0Q74 6 83 29l8-11q14 30-7 32-12 1-14-13Z" fill="url(#kf-g4)" stroke="#db4347" stroke-width="2.3" stroke-linejoin="round"/>
      <path d="M35 44V33m30 11V33" stroke="#e94644" stroke-width="7"/>
      <ellipse cx="50" cy="60" rx="31" ry="23" fill="url(#kf-g4)" stroke="#df4148" stroke-width="2.8"/>
      <g fill="white" stroke="#e94848" stroke-width="3"><circle cx="35" cy="32" r="9.5"/><circle cx="65" cy="32" r="9.5"/></g>
      <g fill="#162e4f"><circle cx="36" cy="32" r="4.7"/><circle cx="64" cy="32" r="4.7"/></g>
      <path d="M43 57q7 11 14 0" stroke="#782a49" stroke-width="3" stroke-linecap="round" fill="none"/>
      <g fill="#ffb797"><ellipse cx="31" cy="55" rx="5" ry="3"/><ellipse cx="69" cy="55" rx="5" ry="3"/></g>`,
      `<path d="M39 34Q35 15 22 20m18 11q0-19 12-22" stroke="#43bbf4" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M8 59C8 22 52 20 65 44q9 14 16 3-17-16-7-17 8-1 12 6 7-9 11-5 3 6-7 17-4 41-52 37Q8 84 8 59Z" fill="url(#kf-g5)" stroke="#2678cf" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M14 70q32 13 63-3-33 33-63 3Z" fill="#e1faff"/>
      <path d="M19 47q5-10 17-11" stroke="#abf4ff" stroke-width="4" stroke-linecap="round" fill="none"/>
      <path d="M55 65q18-8 11 4-8 12-16 1" fill="#3c98ea" stroke="#2778c7" stroke-width="2.1"/>${face(33,56,.84)}`
    ];
    return `<svg width="0" height="0" class="kf-sprites" aria-hidden="true"><defs>
    ${pictures.map((body,i)=>`<linearGradient id="kf-g${i}" x2="0" y2="1"><stop stop-color="${helpers[i][1]}"/><stop offset="1" stop-color="${helpers[i][2]}"/></linearGradient><g id="kf-animal${i}">${body}</g>`).join('')}
    </defs></svg>`;
  }
  // Underwater scene
  const shell=`<svg viewBox="0 0 100 100" aria-hidden="true">
    <path d="M38 85Q22 89 29 77L9 54Q-1 39 10 34q-1-14 13-15 7-12 19-8 8-6 17 0 13-4 19 8 13 0 13 15 11 6 1 20L72 77q7 12-10 8l-12-3Z" fill="#1667d4" transform="translate(0 5)"/>
    <path d="M37 85Q22 89 29 77L9 54Q-1 39 10 34q-1-14 13-15 7-12 19-8 8-6 17 0 13-4 19 8 13 0 13 15 11 6 1 20L72 77q7 12-10 8l-12-3Z" fill="#82f8ff" stroke="#c4ffff" stroke-width="3" stroke-linejoin="round"/>
    <path d="M13 37q11 7 23 28L15 44Zm13-14q8 5 16 41Zm16-9q9 6 6 49Zm17 0q-8 8-6 49Zm17 9q-9 5-18 41Zm11 14Q76 44 64 65l21-21Z" fill="#2db9ff"/>
    <path d="M34 77q16-9 32 0" stroke="#f8feff" stroke-width="3" stroke-linecap="round" fill="none"/>
    <circle cx="50" cy="66" r="12" fill="#40a9ed"/><circle cx="50" cy="64" r="10" fill="#f7fff7"/><circle cx="47" cy="60" r="4" fill="white"/>
  </svg>`;
  const reef=`<svg viewBox="0 0 232 212" aria-hidden="true">
    <path d="M0 210V32Q51 66 53 149Q57 68 100 63 62 91 75 181q56-98 106-67-75 15-61 96Z" fill="#176fbd"/>
    <path d="M0 61q44 47 22 113Q86 87 59 8q49 29 1 135 74-53 59-99 38 18-7 90l-37 67H0Z" fill="#16cbbc" opacity=".94"/>
    <path d="M0 191q29-38 92-20 42-17 83 24l46 17H0Z" fill="#4e8ada"/>
    <path d="M118 187q2-35-16-57-8-9 0-26m12 50q21-12 14-23m-8 32q34 1 29-24m-36 28q-28 0-30-26" stroke="#fe9686" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <path d="M0 164q28-16 58 9t62 12q49-8 71 21l42 6H0Z" fill="#175ab5"/>
    <path d="M29 169q-2-75 40-75-18 21-27 81 31-60 51-40-31 20-35 62H14Q24 142 0 127q26-9 29 42Z" fill="#30e3cb"/>
    <path d="M0 184Q32 166 65 194q34-24 56 18H0Z" fill="#2963bc"/>
  </svg>`;
  const previewIcon=`<svg viewBox="0 0 24 24" aria-hidden="true" width="21" height="21" stroke-width="2" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="M2 12Q12-4 22 12 12 28 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>`;
  const animal=id=>`<svg aria-hidden="true" viewBox="0 0 100 100"><use href="#kf-animal${id}"/></svg>`;
  function pack(level){
    const ids=[[0,1],[0,2,3],[0,1,2,3,4,5],[0,1,2],[1,2,3,4],[0,1,2,3,4,5]][level];
    const cards=ids.flatMap(id=>[{id,shadow:false},{id,shadow:!!levels[level].shadow}]);
    for(let i=cards.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [cards[i],cards[j]]=[cards[j],cards[i]];
    }
    return cards;
  }
  // Interaction
  function mount({root,level,signal,win,sound,say}){
    const info=levels[level],cards=pack(level),{cols,pairs,shadow}=info;
    const tags=cards.map(c=>helpers[c.id][0]+(c.shadow?'的影子':''));
    const bubbles=Array.from({length:16},(_,i)=>`<i style="--x:${(i*31)%94+2}%;--y:${(i*17+7)%85}%;--d:${(i*7)%22+6}px;--t:${((i*71)%50)/10}s"></i>`).join('');
    root.innerHTML=`<section class="kf-sea" aria-label="海底翻牌" data-cols="${cols}" data-rows="${cards.length/cols}" style="--cols:${cols}">
      ${art()}
      <div class="kf-waves" aria-hidden="true"></div><div class="kf-bubbles" aria-hidden="true">${bubbles}</div>
      <span class="kf-reef">${reef}</span><span class="kf-reef kf-right">${reef}</span>
      <div class="kf-tools">
        <div class="kf-progress">${animal(0)}<span>已配对</span><b>0 / ${pairs}</b></div>
        <p class="kf-guide" role="status" aria-live="polite"></p>
        <button class="kf-look" type="button" aria-pressed="false">${previewIcon}<b>看一眼</b></button>
      </div>
      <div class="kf-grid" role="group" aria-label="${cards.length/cols} 行 ${cols} 列贝壳，点两张牌来配对">
       ${cards.map((c,i)=>`<button class="kf-card" type="button" data-index="${i}" aria-label="第 ${i+1} 张，未翻开">
        <span class="kf-inner" aria-hidden="true"><span class="kf-back">${shell}</span>
        <span class="kf-face${c.shadow?' kf-shadow':''}">${animal(c.id)}</span></span>
        <span class="kf-tick" aria-hidden="true"><svg viewBox="0 0 24 24" width="100%" height="100%"><path d="m5 12 5 5 9-10" fill="none" stroke="white" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
       </button>`).join('')}
      </div>
    </section>`;
    const grid=root.querySelector('.kf-grid'),buttons=[...grid.children];
    const guide=root.querySelector('.kf-guide'),look=root.querySelector('.kf-look');
    const good=new Set();
    let first=-1,busy=false,peek=false,timer;
    const message=(s,speak=false)=>{guide.textContent=s;if(speak)say(s)};
    const later=(ms,cb)=>{timer=setTimeout(()=>{if(!signal.aborted)cb()},ms)};
    signal.addEventListener('abort',()=>clearTimeout(timer),{once:true});
    const question=shadow?'谁和影子是一对？':'猜猜贝壳下面藏着谁？';
    const prompt=()=>message(first===-1?question:shadow?'哪一张和它的形状一样？':'再翻一张，找找它的伙伴。');
    function show(i,open){
      const b=buttons[i],won=good.has(i);
      b.classList.toggle('kf-open',open);b.classList.toggle('kf-match',won);
      b.setAttribute('aria-label',`第 ${i+1} 张，${open?tags[i]:'未翻开'}${won?'，已配对':''}`);
      b.setAttribute('aria-disabled',String(won||peek));
    }
    function toggle(){
      if(busy||good.size===cards.length)return;
      peek=!peek;
      look.setAttribute('aria-pressed',String(peek));
      look.querySelector('b').textContent=peek?'看好了':'看一眼';
      buttons.forEach((b,i)=>show(i,peek||first===i||good.has(i)));
      if(peek)message('记住位置，点「看好了」再配对。',true);
      else prompt();
      sound('move');
    }
    function flip(i){
      if(peek){message('点「看好了」合上牌，就能开始配对啦。');return}
      if(busy||good.has(i)||first===i)return;
      show(i,true);
      if(first===-1){sound('pop');first=i;prompt();return}
      const j=first;
      first=-1;
      if(cards[j].id===cards[i].id){
        sound('good');good.add(j);good.add(i);
        show(i,true);show(j,true);
        root.querySelector('.kf-progress b').textContent=good.size/2+' / '+pairs;
        if(good.size===cards.length){
          busy=true;look.disabled=true;message('全都找到了，海洋伙伴团聚啦！',true);
          later(880,()=>win(info.idea));
        }else message(helpers[cards[i].id][0]+'配对成功！再找一对吧。',true);
      }else{
        busy=true;look.disabled=true;
        [i,j].forEach(p=>buttons[p].classList.add('kf-try'));
        sound('oops');message(shadow?'形状有点不同，记住它们的位置。':'记住这两个位置，再试试吧。',true);
        later(1120,()=>{
          [i,j].forEach(p=>{buttons[p].classList.remove('kf-try');show(p,false)});
          busy=false;look.disabled=false;prompt();
        });
      }
    }
    look.addEventListener('click',toggle,{signal});
    grid.addEventListener('click',e=>{
      const b=e.target.closest('.kf-card');
      if(b)flip(+b.dataset.index);
    },{signal});
    grid.addEventListener('keydown',e=>{
      const i=buttons.indexOf(e.target);
      if(i===-1)return;
      const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-cols,ArrowDown:cols}[e.key];
      if(!delta||e.altKey||e.ctrlKey||e.metaKey)return;
      e.preventDefault();
      const j=i+delta;
      if(j>=0&&j<buttons.length&&(Math.abs(delta)>1||Math.floor(i/cols)===Math.floor(j/cols)))buttons[j].focus();
    },{signal});
    prompt();
  }
  (window.ZhiyuGames ||= {}).memory={levels,mount};
})();
