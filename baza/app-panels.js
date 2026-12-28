/* Persistent embedded applications with an ordinary Back/Close lifecycle. */
(function(w){
 'use strict';
 const panels=new Map(),visits=new Map();let active=[];
 const marker='gbPanels',session='panel_'+Math.random().toString(36).slice(2);
 function historyState(ids){return{...(history.state||{}),[marker]:{session,ids,visits:Object.fromEntries(ids.map(id=>[id,visits.get(id)]))}}}
 function notifyPanel(p,opened){
  for(const frame of p.el.querySelectorAll('iframe[src]')){
   if(!frame.src)continue;
   const url=new URL(frame.src);
   if((fromArchive&&url.protocol==='file:')||url.origin===appOrigin)frame.contentWindow?.postMessage({type:'gb-panel-visibility',room:url.searchParams.get('room'),visible:opened},appTargetOrigin);
  }
 }
 function apply(ids){
  const previous=active;active=ids.filter(id=>panels.has(id));
  for(const[id,p]of panels){const opened=active.includes(id);p.el.hidden=!opened;if(opened)p.el.style.zIndex=String(8500+active.indexOf(id)*10);p.el.classList.toggle('open',opened);if(previous.includes(id)!==opened)notifyPanel(p,opened);if(previous.includes(id)&&!opened)p.onClose?.();}
 }
 function open(id){if(!panels.has(id)||active.includes(id))return;visits.set(id,Math.random().toString(36).slice(2));const next=[...active,id];try{history.pushState(historyState(next),'')}catch{}apply(next)}
 function close(id){if(!active.includes(id))return;
  visits.delete(id);const next=active.filter(x=>x!==id);
  // Close immediately even when the last joint-history entry belongs to a child iframe.
  try{history.replaceState(historyState(next),'')}catch{}apply(next);
 }
 w.addEventListener('message',e=>{if(e.origin!==appOrigin||e.data?.type!=='gb-panel-visibility-request')return;for(const[id,p]of panels)if([...p.el.querySelectorAll('iframe')].some(f=>f.contentWindow===e.source))notifyPanel(p,active.includes(id));});
 w.addEventListener('popstate',e=>{const s=e.state?.[marker];apply(s?.session===session?s.ids.filter(id=>visits.has(id)&&s.visits?.[id]===visits.get(id)):[])});
 w.addEventListener('keydown',e=>{if(e.key==='Escape'&&active.length&&!document.querySelector('.modal.open')){close(active.at(-1));e.preventDefault()}});
 function register(id,el,onClose){panels.set(id,{el,onClose});el.hidden=true;return{id,el,open:()=>open(id),close:()=>close(id)}}
 // Attachments (including Android content: URLs) have no sibling HTML pages.
 // Local app loading is only for an explicitly requested loopback test server.
 const project='https://drdrum666.github.io/grivensburg-project/';
 const query=new URLSearchParams(location.search);
 const fromArchive=location.protocol==='file:';
 const dev=/^https?:$/.test(location.protocol);
 const appBase=(dev||fromArchive)?location.href:project,appOrigin=fromArchive?'null':new URL(appBase).origin;
 const appTargetOrigin=fromArchive?'*':appOrigin;
 function appUrl(file,params={}){
  if(!['streamer.html','client.html'].includes(file))throw Error('Unknown game panel');
  const u=new URL(file,appBase);
  if(file==='streamer.html')u.searchParams.set('roost','4');
  if(file==='streamer.html')u.searchParams.set('story','45');
  u.searchParams.set('build',document.querySelector('meta[name=grivensburg-build]')?.content||'current');
  for(const[k,v]of Object.entries(params))if(v!=null)u.searchParams.set(k,String(v));
  if(w.GBLocale)u.searchParams.set('lang',w.GBLocale.language);
  if(dev||fromArchive)u.searchParams.set('apps','local');if(!dev)u.searchParams.set('assets','online');
  return u.href;
 }
 // Chrome exposes the actual embedding origin. A file or Android attachment
 // may have an opaque origin, so only that parent window receives '*' replies.
 function embeddingOrigin(){
  const actual=location.ancestorOrigins?.[0];
  if(actual)return /^(?:file|content):/.test(actual)?'null':actual;
  try{return new URL(document.referrer).origin;}catch{return 'null';}
 }
 const origin=embeddingOrigin();
 const parentOrigin=/^https?:/.test(origin)?origin:'*';
 function fromParent(e){
  return w.parent!==w&&e.source===w.parent&&(e.origin===origin||
   (origin==='null'&&(e.origin===appOrigin||/^(?:file|content):/.test(e.origin))));
 }
 if(w.parent!==w&&query.get('embedded')){
  const signal=()=>w.parent.postMessage({type:'gb-wake-input',room:query.get('room')},parentOrigin);
  for(const name of ['pointerdown','keydown','wheel'])w.addEventListener(name,signal,{capture:true,passive:true});
 }
 function create(id,title,onClose){
  const el=document.createElement('section');el.className='gb-app-panel';el.setAttribute('aria-label',title);
  const bar=document.createElement('header'),name=document.createElement('strong'),button=document.createElement('button');name.textContent=title;button.type='button';button.textContent='✕ Назад';
  let frame=document.createElement('iframe');frame.title=title;frame.allow='autoplay; fullscreen';
  bar.append(name,button);el.append(bar,frame);document.body.append(el);const p=register(id,el,onClose);button.onclick=p.close;
  // A loaded HTML error page also fires load. Only a message from the current
  // frame can acknowledge the application. Never time-limit character creation.
  let url='',attempt=0,phase='empty',loaded=false,deadline=0;
  const issue=document.createElement('div'),explain=document.createElement('p');
  const retry=document.createElement('button'),back=document.createElement('button');
  issue.className='gb-panel-issue';issue.hidden=true;issue.setAttribute('role','alert');
  retry.type=back.type='button';issue.append(explain,retry,back);el.append(issue);
  const text=(ru,en)=>w.GBLocale?.language==='en'?en:ru;
  function fail(reason=''){
   if(!url)return;
   clearTimeout(deadline);phase='error';issue.hidden=false;
   explain.textContent=reason||text('Экран не отвечает. Проверьте подключение и повторите загрузку.','This screen did not respond. Check the connection and try again.');
   retry.textContent=text('Повторить','Retry');back.textContent=text('Назад','Back');
   panel.onError?.();
  }
  function accept(){
   if(!url)return;
   clearTimeout(deadline);phase='ready';issue.hidden=true;
  }
  function navigate(next){
   clearTimeout(deadline);issue.hidden=true;
   const current=++attempt;
   // New browsing context invalidates late messages from an old attempt.
   if(url){
    const fresh=frame.cloneNode(false);fresh.removeAttribute('src');
    const onLoad=frame.onload;
    frame.replaceWith(fresh);frame=fresh;frame.onload=onLoad;
   }
   loaded=false;url=next;phase=url?'pending':'empty';panel.onAttempt?.();
   if(!url)return;
   const src=new URL(url);
   if(current>1)src.searchParams.set('panelAttempt',String(current));
   frame.addEventListener('load',()=>{if(current===attempt)loaded=true;},{once:true});
   deadline=setTimeout(()=>{if(current===attempt&&phase==='pending')fail();},18000);
   frame.src=src.href;
  }
  const panel={...p,get frame(){return frame;},get phase(){return phase;},get attempt(){return attempt;},
   accept,fail,reset(){navigate('');},load(next){if(next!==url)navigate(next);},
   open(){
    if(el.hidden&&(phase==='error'||(phase==='pending'&&loaded)))navigate(url);
    p.open();
   }};
  retry.onclick=()=>navigate(url);back.onclick=p.close;
  return panel;
 }
 const style=document.createElement('style');style.textContent='.gb-app-panel{position:fixed;inset:0;z-index:8500;display:flex;flex-direction:column;background:#111;color:#ead3a3}.gb-app-panel[hidden],#stream-view[hidden],#streamerModal[hidden]{display:none!important}.gb-app-panel>header{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px max(8px,env(safe-area-inset-right)) 6px max(8px,env(safe-area-inset-left));background:#18130e;border-bottom:1px solid #896c37;flex:none}.gb-app-panel>header button{min-height:40px;padding:7px 12px;border:1px solid #9d7e43;border-radius:5px;background:#272018;color:#eedab6;font:inherit}.gb-app-panel>iframe{width:100%;border:0;min-height:0;flex:1;background:transparent}.gb-panel-issue:not([hidden]){position:absolute;inset:0;z-index:100;background:#151008d9;backdrop-filter:blur(8px);text-align:center;display:flex;flex-wrap:wrap;align-content:center;justify-content:center;gap:12px;overflow:auto;padding:10px}.gb-panel-issue p{width:100%;font:18px Georgia,serif;line-height:1.35;color:#ffeac0;margin:0}.gb-panel-issue button{border-radius:8px;min-height:44px;border:1px solid #ab8c55;color:#f4dbac;background:#30261c;padding:8px 14px;font:bold 16px Georgia,serif}.gb-panel-issue button:active{transform:translateY(1px);background:#4a3928}';document.head.append(style);
 async function orientation(kind){try{if(document.fullscreenElement&&screen.orientation?.lock)await screen.orientation.lock(kind)}catch{/* Browser may require a physical rotation. */}}
 async function fullscreen(kind='landscape'){
  try{
   if(document.fullscreenElement){await document.exitFullscreen();return true;}
   if(!document.documentElement.requestFullscreen)return false;
   await document.documentElement.requestFullscreen({navigationUI:'hide'});if(kind)await orientation(kind);return true;
  }catch{return false;}
 }
 // Only an acquired, live sentinel means "on". The requested state can
 // survive page suspension. Dim locally only while the system holds the lock.
 function screenAwake({enabled,initial=false,shade,paint,save=()=>{}}){
  let wanted=initial,held=null,pending=false,inPage=true,epoch=0,failure='',dimTimer=0,retry=0;
  const active=()=>wanted&&inPage&&enabled()&&document.visibilityState==='visible';
  const state=()=>({wanted,held:!!held&&!held.released,pending,failure});
  const update=()=>{
   const s=state();paint(s);
   if(!s.pending)recordStatus('wake',s.failure||(s.held?'held':s.wanted?'paused':'off'));
  };
  function brighten(){clearTimeout(dimTimer);shade.classList.remove('on');shade.hidden=true;}
  function activity(e){
   if(!held||!active()||e?.target===shade)return;
   brighten();dimTimer=setTimeout(()=>{if(held&&active()){shade.hidden=false;shade.classList.add('on')}},10000);
  }
  for(const type of ['pointerdown','pointerup','touchstart','touchend','click']){
   shade.addEventListener(type,e=>{
    e.stopImmediatePropagation();
    if(type==='click'){e.preventDefault();activity();}
   });
  }
  w.addEventListener('keydown',e=>{if(!shade.hidden){e.preventDefault();e.stopImmediatePropagation();activity();}},true);
  for(const name of ['pointerdown','pointerup','keydown','input','scroll','wheel'])w.addEventListener(name,activity,{capture:true,passive:true});
  function drop(){
   ++epoch;pending=false;clearTimeout(retry);brighten();
   const old=held;held=null;if(old)old.release().catch(()=>{});
   update();
  }
  async function acquire(again=false){
   if(!active()||held||pending)return;
   clearTimeout(retry);failure='';
   if(!navigator.wakeLock?.request){failure='missing';wanted=false;save(false);update();return;}
   const id=++epoch;pending=true;update();
   try{
    const next=await navigator.wakeLock.request('screen');
    if(id!==epoch||!active()){await next.release();return;}
    if(next.released)throw Error('released');
    held=next;
    const since=performance.now();
    next.addEventListener('release',()=>{
     if(next!==held)return;
     held=null;brighten();
     if(active()){
      // Do not loop while Android is refusing wake locks to conserve battery.
      if(again&&performance.now()-since<3000)failure='denied';
      else retry=setTimeout(()=>acquire(true),650);
     }
     update();
    },{once:true});
    activity();
   }catch{if(id===epoch&&active())failure='denied';}
   finally{if(id===epoch){pending=false;update();}}
  }
  function sync(){if(active()){if(!held)acquire();else activity();}else drop();}
  function toggle(){wanted=!wanted;failure='';save(wanted);sync();}
  document.addEventListener('visibilitychange',sync);
  w.addEventListener('focus',sync);
  w.addEventListener('pagehide',()=>{inPage=false;drop()});
  w.addEventListener('pageshow',()=>{inPage=true;sync()});
  return {state,activity,sync,toggle};
 }
 // Small diagnostic snapshots for the GM's battle export. No heartbeat or game commands.
 let reportWriter=null, reportTimer=0;
 const reportData={get build(){return w.document.querySelector('meta[name=grivensburg-build]')?.content||'?';}};
 function recordStatus(key,value){
  if(key==='build'||!/^[a-z0-9_-]{1,40}$/i.test(key)||reportData[key]===value)return;
  reportData[key]=String(value).slice(0,120);
  if(reportWriter&&!reportTimer)reportTimer=setTimeout(()=>{
   reportTimer=0;
   try{Promise.resolve(reportWriter({...reportData,at:Date.now()})).catch(()=>{});}catch{}
  },800);
 }
 function reportTo(write,screen){
  reportWriter=write;
  recordStatus('screen',screen);
 }
 // A blocked storage API must not pull the user straight back into the old room.
 function leaveRoom(key){
  try{localStorage.removeItem(key);}catch{try{localStorage.setItem(key,'');}catch{}}
  try{if(localStorage.getItem(key))location.hash='gb-change-room';}catch{location.hash='gb-change-room';}
  location.reload();
 }
 function cachedRoom(key){
  if(location.hash==='#gb-change-room')return '';
  try{return localStorage.getItem(key)||'';}catch{return '';}
 }
 function rememberRoom(){
  if(location.hash==='#gb-change-room')try{history.replaceState(history.state,'',location.href.split('#')[0]);}catch{}
 }
 function controls(host,next){
  if(typeof next==='string'){
   if(host._gbControls===next)return;
   host._gbControls=next;
   const tpl=document.createElement('template');tpl.innerHTML=next;next=tpl.content;
  }
  function key(n){
   const d=n.dataset;
   if(!d)return '';
   const field=d.act?'act':d.source?'source':d.command?'command':d.streamLayer?'streamLayer':'';
   return field?JSON.stringify([n.nodeName,field,d[field],d.slot,d.mode,d.ttype,d.tid]):'';
  }
  function update(old,fresh){
   const keyed=new Map();
   for(const n of old.children){const k=key(n);if(k)keyed.set(k,n);}
   let at=old.firstChild;
   for(const n of Array.from(fresh.childNodes)){
    const k=key(n);
    const cur=k?keyed.get(k):at&&!key(at)&&at.nodeName===n.nodeName?at:null;
    if(!cur){old.insertBefore(n,at);continue;}
    if(cur!==at)old.insertBefore(cur,at);
    if(n.nodeType===1){
     for(const a of Array.from(cur.attributes))if(!n.hasAttribute(a.name))cur.removeAttribute(a.name);
     for(const a of n.attributes)if(cur.getAttribute(a.name)!==a.value)cur.setAttribute(a.name,a.value);
     if(cur.onclick||n.onclick)cur.onclick=n.onclick;
     update(cur,n);
    }else if(cur.nodeValue!==n.nodeValue)cur.nodeValue=n.nodeValue;
    at=cur.nextSibling;
   }
   while(at){const next=at.nextSibling;at.remove();at=next;}
  }
  update(host,next);
 }
 w.GrivensburgPanels={controls,leaveRoom,cachedRoom,rememberRoom,localReport:()=>({...reportData}),recordStatus,reportTo,screenAwake,register,create,open,close,appUrl,appOrigin,appTargetOrigin,parentOrigin,fromParent,orientation,fullscreen,active:()=>[...active]};
})(window);

/* A host and each player read their own lessons once per new game. */
window.GrivensburgGuide = function (groups, onDisable) {
 'use strict';
 let key='', state={}, active=null;
 const memory=new Map();
 let allKey='gb-guide-opt-out';let globalOff=false;
 function optedOut(){try{return globalOff||localStorage.getItem(allKey)==='1';}catch{return globalOff;}}
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
 function read(){
  if(!key)return {};
  try{return JSON.parse(localStorage.getItem(key))||memory.get(key)||{};}catch{return memory.get(key)||{};}
 }
 function save(){memory.set(key,state);try{localStorage.setItem(key,JSON.stringify(state));}catch{}}
 function bind(room,game,role){
  const next='gb-guide-v2/'+[room,game||'legacy',role].map(encodeURIComponent).join('/');
  if(next===key)return;
  active?.close();
  const scope=game?'gb-guide-opt-out-v2/'+[room,game].map(encodeURIComponent).join('/'):'gb-guide-opt-out';
  if(scope!==allKey){globalOff=false;allKey=scope;}
  key=next;state=read();
 }
 function disable(all=false){if(all){globalOff=true;try{localStorage.setItem(allKey,'1');}catch{}}if(!key)return;active?.close();state={...read(),disabled:true};save();}
 function completed46(screen,stored){
  const pair=({pc:'dashboard',dashboard:'pc',battle:'combat43',combat43:'battle'})[screen];
  return !!stored.disabled||stored[screen]==='done'||(!!pair&&stored[pair]==='done');
 }
 function show(screen,after,hooks={}){
  if(window.GB46Room?.active()||!key||active||optedOut()||!groups[screen])return false;
  state=read();if(completed46(screen,state))return false;
  const [caption,...steps]=groups[screen];
  let index=Number(state[screen])||0, frame=0,target=null;
  const dialog=document.createElement('dialog');dialog.id='gm-guide';dialog.dataset.lesson=screen;
  dialog.setAttribute('aria-labelledby','gm-guide-title');dialog.setAttribute('aria-describedby','gm-guide-description');
  dialog.innerHTML='<div class="gm-guide-veil" aria-hidden="true"></div><div class="gm-guide-ring" aria-hidden="true"></div>'+
   '<svg class="gm-guide-arrow" aria-hidden="true"><defs><marker id="gm-guide-tip" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M1 1 L9 5 L1 9" fill="none" stroke="currentColor" stroke-linejoin="round"/></marker></defs><path class="gm-guide-curve" marker-end="url(#gm-guide-tip)"/></svg>'+
   '<section class="gm-guide-note"><div aria-live="polite" aria-atomic="true"><small class="gm-guide-progress"></small><h2 id="gm-guide-title"></h2><p id="gm-guide-description"></p></div><footer><button type="button" data-guide-next>Дальше</button><button type="button" data-guide-skip>Пропустить раздел</button></footer></section>'+
   '<button type="button" data-guide-disable title="Пропустить всё обучение на этом устройстве" aria-label="Пропустить всё обучение"><span aria-hidden="true">×</span> Пропустить всё обучение</button>';
  const note=dialog.querySelector('section'),next=dialog.querySelector('[data-guide-next]'),curve=dialog.querySelector('.gm-guide-curve');
  const observer=new ResizeObserver(schedule), scrolls=new Map(), previousFocus=document.activeElement;
  let openedTray=null;
  const visible=el=>el&&el.getClientRects().length&&el.offsetWidth&&el.offsetHeight&&getComputedStyle(el).visibility!=='hidden';
  function resolve(i){
   for(const selector of steps[i]?.[0].split('|')||[]){
    const el=Array.from(document.querySelectorAll(selector)).find(visible);
    if(el)return el;
   }
   return null;
  }
  function rememberScroll(el){
   for(let n=el;n;n=n.parentElement){
    if(!scrolls.has(n)&&(n.scrollHeight>n.clientHeight||n.scrollWidth>n.clientWidth))scrolls.set(n,[n.scrollLeft,n.scrollTop]);
   }
  }
  function place(){
   frame=0;if(!dialog.open)return;
   if(!visible(target)){render();return;}
   let rect=target.getBoundingClientRect();
   const w=dialog.clientWidth,h=dialog.clientHeight,pad=Math.min(14,w*.035),gap=26;
   let l=clamp(rect.left,1,w-2),r=clamp(rect.right,l+1,w-1),t=clamp(rect.top,1,h-2),b=clamp(rect.bottom,t+1,h-1);
   for(let n=target.parentElement;n&&n!==document.body;n=n.parentElement){
    const c=getComputedStyle(n),nr=n.getBoundingClientRect();
    if(/auto|scroll|hidden|clip/.test(c.overflowX)){l=Math.max(l,nr.left);r=Math.min(r,nr.right);}
    if(/auto|scroll|hidden|clip/.test(c.overflowY)){t=Math.max(t,nr.top);b=Math.min(b,nr.bottom);}
   }
   r=Math.max(l+1,r);b=Math.max(t+1,b);
   for(const [k,v] of Object.entries({left:l,right:r,top:t,bottom:b}))dialog.style.setProperty('--guide-'+k,v+'px');
   const safeTop=dialog.querySelector('[data-guide-disable]').getBoundingClientRect().bottom+6;
   note.style.width=Math.min(400,w-2*pad)+'px';note.style.maxHeight=Math.max(40,h-safeTop-pad)+'px';
   let nw=note.offsetWidth,nh=note.offsetHeight;
   const options=[
    {room:l-pad-gap,need:nw,side:'left'}, {room:w-r-pad-gap,need:nw,side:'right'},
    {room:h-b-pad-gap,need:nh,side:'below'},{room:t-safeTop-gap,need:nh,side:'above'}];
   const best=options.sort((a,b)=>Math.min(1.5,b.room/b.need)-Math.min(1.5,a.room/a.need))[0];
   const horizontal=best.side==='left'||best.side==='right';
   if(horizontal&&best.room<nw){note.style.width=clamp(best.room,Math.min(w-2*pad,218),nw)+'px';nw=note.offsetWidth;nh=note.offsetHeight;}
   const cx=(l+r)/2,cy=(t+b)/2;
   const x=clamp(horizontal?(best.side==='left'?l-gap-nw:r+gap):cx-nw/2,pad,w-pad-nw);
   const y=clamp(horizontal?cy-nh/2:(best.side==='above'?t-gap-nh:b+gap),safeTop,h-pad-nh);
   note.style.left=x+'px';note.style.top=y+'px';
   let sx,sy,ex,ey;
   if(horizontal){const left=best.side==='left';sx=x+(left?nw:0);sy=clamp(cy,y+14,y+nh-14);ex=left?l:r;ey=clamp(sy,t+1,b-1);}
   else{const up=best.side==='above';sx=clamp(cx,x+20,x+nw-20);sy=y+(up?nh:0);ex=clamp(sx,l+1,r-1);ey=up?t:b;}
   const dx=ex-sx,dy=ey-sy,bend=horizontal?Math.min(24,Math.abs(dx)*.32):Math.min(24,Math.abs(dy)*.32);
   curve.setAttribute('d','M '+sx+' '+sy+' Q '+((sx+ex)/2+(horizontal?0:bend))+' '+((sy+ey)/2-(horizontal?bend:0))+' '+ex+' '+ey);
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(place);}
  function close(){
   if(!active)return;
   active=null;cancelAnimationFrame(frame);observer.disconnect();
   window.removeEventListener('resize',schedule);document.removeEventListener('scroll',schedule,true);
   window.visualViewport?.removeEventListener('resize',schedule);dialog.close();dialog.remove();
   if(openedTray?.getAttribute('aria-expanded')==='true')openedTray.click();
   hooks.onClose?.();
   for(const [el,[x,y]] of scrolls)if(el.isConnected){el.scrollLeft=x;el.scrollTop=y;}
   if(previousFocus?.isConnected)previousFocus.focus?.({preventScroll:true});
  }
  function progress(value){
   const latest=read();
   if(value!=='done'&&completed46(screen,latest))return;
   state={...latest,[screen]:value};save();
  }
  function finish(nextSection=true){progress('done');close();if(nextSection)after?.();}
  function render(){
   if(screen==='story'&&index>=2&&!openedTray){
    const tray=document.querySelector('#storyLayout.compact-desk [data-a="desk-tray"]');
    if(visible(tray)&&tray.getAttribute('aria-expanded')==='false'){openedTray=tray;tray.click();}
   }
   let el;
   do{hooks.beforeStep?.(index);el=resolve(index);}while(!el&&++index<steps.length);
   if(!el){finish();return;}
   if(target!==el){
    observer.disconnect();target=el;observer.observe(target);observer.observe(note);
    rememberScroll(el);el.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
   }
   const [,title,description]=steps[index];
   const lessonText=v=>typeof v==='function'?v(el):v;
   dialog.querySelector('.gm-guide-progress').textContent=lessonText(caption)+' · '+(index+1)+(window.GBLocale?.language==='en'?' of ':' из ')+steps.length;
   dialog.querySelector('h2').textContent=lessonText(title);dialog.querySelector('p').textContent=lessonText(description);
   next.textContent=index+1===steps.length?'Завершить':'Дальше';place();
  }
  function advance(){if(index+1>=steps.length){finish();return;}progress(++index);render();}
  dialog.addEventListener('click',e=>{
   e.stopPropagation();
   if(e.target.closest('[data-guide-disable]')){disable(true);onDisable?.();}
   else if(e.target.closest('[data-guide-skip]'))finish(false);else advance();
  });
  dialog.addEventListener('keydown',e=>{
   if(e.key==='ArrowRight'||e.key==='Escape'){e.preventDefault();e.stopPropagation();if(!e.repeat){if(e.key==='Escape')finish(false);else advance();}}
  });
  dialog.addEventListener('cancel',e=>{e.preventDefault();finish(false);});
  if(!steps.some((_,i)=>resolve(i)))return false;
  document.addEventListener('gb46:deploy',close,{once:true});
  dialog.addEventListener('close',()=>document.removeEventListener('gb46:deploy',close),{once:true});
  document.body.append(dialog);active={screen,close};dialog.showModal();next.focus({preventScroll:true});
  window.addEventListener('resize',schedule);document.addEventListener('scroll',schedule,true);
  window.visualViewport?.addEventListener('resize',schedule);render();return true;
 }
 return {bind,show,disable,suspend(){active?.close();},reset(){globalOff=false;try{localStorage.removeItem(allKey);}catch{}if(!key)return;active?.close();state={};save();},
  done(screen){return !key||optedOut()||completed46(screen,read());},get screen(){return active?.screen;},get disabled(){return optedOut()||!!read().disabled;}};
};
