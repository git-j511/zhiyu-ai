'use strict';
const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => [...root.querySelectorAll(s)];
const esc = value => String(value).replace(/[&<>"']/g, ch => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
})[ch]);
const glyphs = {
  database:'<ellipse cx="12" cy="5" rx="8.5" ry="3.2"/><path d="M3.5 5v14c0 4.2 17 4.2 17 0V5M3.5 12c0 4.2 17 4.2 17 0"/>',
  search: '<circle cx="10.8" cy="10.8" r="7.6"/><path d="m16.4 16.4 4.6 4.6"/>',
  play: '<path d="M6 4.7Q6 2.8 7.8 3.8l12 7.2q1.65 1 0 2l-12 7.2Q6 21.2 6 19.3z" fill="currentColor" stroke-width="1.2"/>',
  map: '<path d="m2.5 5 6-2.4 7 2.4 6-2.4v16.2l-6 2.6-7-2.6-6 2.6zM8.5 2.8v16m7-13.6v16"/>',
  clock: '<circle cx="12" cy="12" r="9.3"/><path d="M12 6.5v5.7l3.6 2"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.7"/><rect x="14" y="3" width="7" height="7" rx="1.7"/><rect x="3" y="14" width="7" height="7" rx="1.7"/><rect x="14" y="14" width="7" height="7" rx="1.7"/>',
  refresh: '<path d="M20.5 10A8.5 8.5 0 0 0 6 6L3.5 9M3.5 4v5h5m-5 5A8.5 8.5 0 0 0 18 18l2.5-3m0 5v-5h-5"/>',
  book: '<path d="M12 5.5Q8.4 3.3 2 4.3v15q6.3-1.2 10 1 3.7-2.2 10-1v-15Q15.6 3.3 12 5.5zm0 0v14.8"/>',
  mark: '<path d="M5.4 4.7A2.2 2.2 0 0 1 7.6 2.5h8.8a2.2 2.2 0 0 1 2.2 2.2v16.6L12 17l-6.6 4.3z"/>',
  check: '<path d="m4.5 12 4.8 5L20 6.8" stroke-width="2.5"/>',
  menu: '<path d="M3 5h18M3 12h18M3 19h18"/>',
  close: '<path d="M5.5 5.5l13 13m0-13-13 13"/>',
  copy: '<rect width="12.5" height="13" rx="2.5" x="8.5" y="8.5"/><path d="M15 5V4a1.5 1.5 0 0 0-1.5-1.5H5A2.5 2.5 0 0 0 2.5 5v8.5A1.5 1.5 0 0 0 4 15h1"/>',
  bulb: '<path d="M8.6 16.8c0-3-3.9-3.3-3.9-8a7.3 7.3 0 1 1 14.6 0c0 4.6-3.9 5-3.9 8zm.5 3h5.8M11 22h2M12 16v-5l-2-2m2 2 2-2"/>',
  pencil: '<path d="m15.5 4.5 4 4M4 16 17 3a2 2 0 0 1 2.8 0L21 4.2A2 2 0 0 1 21 7L8 20l-5 1z"/>',
  spark: '<path d="M10 4c1.3 6.9 2.9 8 9 9-6 1-7.7 2.2-9 9-1.1-6.5-3.3-8-9-9 5.9-1 7.9-2.3 9-9Zm9-3v6m-3-3h6"/>',
  layers:'<path d="m12 2 10 5-10 5L2 7zm-10 10 10 5 10-5M2 17l10 5 10-5"/>',
  quiz:'<path d="M8 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-3"/><rect x="8" y="2" width="8" height="5" rx="2"/><path d="m8 14 2.5 2.5L16 11"/>',
  flag: '<path d="M5 21V4c5-5 9 5 15 0v10c-6 5-10-5-15 0"/>'
};
function icon(name, size=20) {
  return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+glyphs[name]+'</svg>';
}
$$('[data-icon]').forEach(e => e.outerHTML = icon(e.dataset.icon));
const main = $('#content');
function menu(show) {
  $('#mobile-nav').hidden=!show;
  const b=$('.menu-toggle');
  b.setAttribute('aria-expanded',String(show));
  b.setAttribute('aria-label',show?'收起导航':'展开导航');
  b.innerHTML=icon(show?'close':'menu');
}
let flashTimer;
function tell(text) {
  const toast=$('#toast');
  toast.textContent=text;
  toast.classList.add('visible');
  clearTimeout(flashTimer);
  flashTimer=setTimeout(()=>toast.classList.remove('visible'),2100);
}
function islandHome(label,href){
  return `<section class="hero kg-hero"><div class="wrap hero-inside">
    <div class="hero-copy">
      <h1>和小屿一起学 <span>AI<svg class="sun-lines" aria-hidden="true" viewBox="0 0 57 55" fill="none"><path d="M8 24 13 4M23 32 43 13M31 46l21-3" stroke="currentColor" stroke-width="7" stroke-linecap="round"/></svg><svg class="swoosh" aria-hidden="true" viewBox="0 0 146 21" preserveAspectRatio="none"><path d="M2 14Q61-1 125 5q12 1 17 5c4 2 3 6-1 6Q78 8 6 20q-9 1-4-6Z" fill="#ffbf24"/></svg></span></h1>
      <p>带机器人摘星星，教小怪兽找家。<span>边玩边学编程！</span></p>
      <div class="actions">
        ${KidIsland.playButton()}
        <a class="btn secondary" id="start" href="${href}">${icon('book',21)}${label}</a>
      </div>
    </div>${KidIsland.greeting()}</div>
  </section>
  <div class="wrap home-content">
    ${KidIsland.shelf()}
  `;
}

// A direct game link should never have to fetch all the exercise data.
// The study scripts remain ordered, including for pages opened from disk.
const SiteShell=(()=>{
  const styles=$('#study-styles');
  const files=$('#study-scripts')?.content;
  const scripts=files?$$('script[src]',files):[];
  // Single-file builds concatenate all scripts, so the normal app takes over.
  if(!scripts.length)return {adopt:()=>false};
  let pending,failed=false,wantsSearch=false,shown;
  const scope=new AbortController(),{signal}=scope;
  const gameRoute=()=>/^#games(?:\/|$)/.test(location.hash);
  const first=()=>!location.hash||location.hash==='#home';
  const status=()=>failed?
    '<div class="kg-wait"><b>学习内容加载中断了。</b><button type="button" data-launch="reload">重新加载</button><a href="#games">先玩游戏</a></div>':
    '<div class="kg-wait" role="status"><span></span>正在打开学习区… <a href="#games">先玩游戏</a></div>';
  function load(file,css=false){
    return new Promise((ok,fail)=>{
      const element=document.createElement(css?'link':'script');
      element.onload=ok;
      element.onerror=()=>fail(new Error('Cannot load '+file));
      if(css){
        element.rel='stylesheet';element.href=file;
        styles.before(element);
      }else{
        element.async=false;element.src=file;
        document.head.append(element);
      }
    });
  }
  function study(){
    if(pending)return pending;
    const css=$$('link',styles.content).map(tag=>load(tag.getAttribute('href'),true));
    const js=scripts.map(s=>s.getAttribute('src')),last=js.pop();
    pending=Promise.all([...css,...js.map(s=>load(s))])
      .then(()=>load(last))
      .catch(()=>{
        failed=true;
        if(!gameRoute())$('.kg-wait')?.replaceWith(makeStatus());
        else if(wantsSearch)tell('搜索暂时没加载好。可以继续玩游戏，或刷新重试。');
      });
    return pending;
  }
  function makeStatus(){
    const t=document.createElement('template');
    t.innerHTML=status();
    return t.content;
  }
  function show(scroll=true){
    KidIsland.leave();
    menu(false);
    $$('dialog[open]').forEach(d=>d.close());
    const [route,a,b]=location.hash.slice(1).split('/');
    const section=route||'home';
    $$('header a:not(.brand)').forEach(el=>{
      if(el.hash==='#'+section)el.setAttribute('aria-current','page');
      else el.removeAttribute('aria-current');
    });
    shown=location.hash;
    if(gameRoute()){
      document.title=KidIsland.title(a,b)+' · 知屿 AI';
      main.innerHTML=KidIsland.view(a,b);
      KidIsland.mount('games');
    }else{
      if(first()){
        document.title='和小屿一起学 AI · 知屿 AI';
        main.innerHTML=islandHome('开始学习','#courses')+status()+'</div>';
        KidIsland.mount('home');
      }else{
        document.body.classList.remove('kg-playing');
        main.innerHTML=status();
      }
      study();
    }
    if(scroll){window.scrollTo(0,0);main.focus({preventScroll:true})}
  }
  function openSearch(){
    menu(false);
    if(failed){tell('搜索内容未加载好，请刷新重试。');return}
    wantsSearch=true;
    tell('正在打开搜索…');
    study();
  }
  function adopt(){
    scope.abort();
    const keep=shown===location.hash;
    const homeReady=keep&&first()&&$('.kg-hero')&&$('.kg-wait');
    if(homeReady){
      const template=document.createElement('template');
      template.innerHTML=home();
      const start=$('#start',template.content);
      $('#start').href=start.getAttribute('href');
      $('#start').innerHTML=start.innerHTML;
      $('.kg-wait').replaceWith(...$$('.home-content > :not(.kg-shelf)',template.content));
    }
    if(wantsSearch)queueMicrotask(()=>{$('#toast').classList.remove('visible');search()});
    return homeReady||keep&&gameRoute()&&!!$('.kg-room,.kg-hall');
  }
  document.addEventListener('click',e=>{
    const link=e.target.closest('a[href]');
    const btn=e.target.closest('[data-action]');
    if(!e.target.closest('.header'))menu(false);
    if(link?.hasAttribute('download'))return;
    if(link){
      if(link.classList.contains('skip')){e.preventDefault();main.focus();return}
      link.closest('dialog')?.close();menu(false);
      if(link.hash===location.hash){e.preventDefault();window.scrollTo(0,0)}
      return;
    }
    if(e.target.tagName==='DIALOG'){
      const r=e.target.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close();
    }
    if(e.target.closest('[data-launch="reload"]'))location.reload();
    if(!btn)return;
    switch(btn.dataset.action){
      case 'menu':menu($('#mobile-nav').hidden);break;
      case 'search':openSearch();break;
      case 'about':$('#about').showModal();break;
      case 'close':btn.closest('dialog')?.close();break;
    }
  },{signal});
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'){menu(false);wantsSearch=false}
    if($('dialog[open]')||e.target.matches('input,textarea,[contenteditable]'))return;
    if(e.key==='/'||((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k')){
      e.preventDefault();openSearch();
    }
  },{signal});
  window.addEventListener('hashchange',()=>{wantsSearch=false;show()},{signal});
  show(false);
  return {adopt};
})();
