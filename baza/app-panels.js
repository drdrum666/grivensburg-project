/* Persistent embedded applications with an ordinary Back/Close lifecycle. */
(function(w){
 'use strict';
 const panels=new Map(),visits=new Map();let active=[];
 const marker='gbPanels',session='panel_'+Math.random().toString(36).slice(2);
 function historyState(ids){return{...(history.state||{}),[marker]:{session,ids,visits:Object.fromEntries(ids.map(id=>[id,visits.get(id)]))}}}
 function notifyPanel(p,opened){for(const frame of p.el.querySelectorAll('iframe'))frame.contentWindow?.postMessage({type:'gb-panel-visibility',visible:opened},'*');}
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
 w.addEventListener('message',e=>{if(e.data?.type!=='gb-panel-visibility-request')return;for(const[id,p]of panels)if([...p.el.querySelectorAll('iframe')].some(f=>f.contentWindow===e.source))notifyPanel(p,active.includes(id));});
 w.addEventListener('popstate',e=>{const s=e.state?.[marker];apply(s?.session===session?s.ids.filter(id=>visits.has(id)&&s.visits?.[id]===visits.get(id)):[])});
 w.addEventListener('keydown',e=>{if(e.key==='Escape'&&active.length&&!document.querySelector('.modal.open')){close(active.at(-1));e.preventDefault()}});
 function register(id,el,onClose){panels.set(id,{el,onClose});el.hidden=true;return{id,el,open:()=>open(id),close:()=>close(id)}}
 function appUrl(file,params={}){
  const host=location.hostname.toLowerCase();
  const local=new URLSearchParams(location.search).get('apps')==='local'||location.protocol==='file:'||['localhost','127.0.0.1','[::1]'].includes(host)||host.endsWith('.localhost');
  const base=location.href;
  const u=new URL(file,base);u.searchParams.set('build','20261211-fix33-1r16-4-a1-hf38-1');for(const[k,v]of Object.entries(params))if(v!=null)u.searchParams.set(k,String(v));
  if(w.GBLocale)u.searchParams.set('lang',w.GBLocale.language);if(local)u.searchParams.set('apps','local');else u.searchParams.set('assets','online');return u.href;
 }
 function create(id,title,onClose){
  const el=document.createElement('section');el.className='gb-app-panel';el.setAttribute('aria-label',title);
  const bar=document.createElement('header'),name=document.createElement('strong'),button=document.createElement('button');name.textContent=title;button.type='button';button.textContent='✕ Назад';
  const frame=document.createElement('iframe');frame.title=title;frame.allow='autoplay; fullscreen';
  bar.append(name,button);el.append(bar,frame);document.body.append(el);const p=register(id,el,onClose);button.onclick=p.close;
  return{...p,frame,load(url){if(frame.getAttribute('src')!==url)frame.src=url}};
 }
 const style=document.createElement('style');style.textContent='.gb-app-panel{position:fixed;inset:0;z-index:8500;display:flex;flex-direction:column;background:#111;color:#ead3a3}.gb-app-panel[hidden],#stream-view[hidden],#streamerModal[hidden]{display:none!important}.gb-app-panel>header{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px max(8px,env(safe-area-inset-right)) 6px max(8px,env(safe-area-inset-left));background:#18130e;border-bottom:1px solid #896c37;flex:none}.gb-app-panel>header button{min-height:40px;padding:7px 12px;border:1px solid #9d7e43;border-radius:5px;background:#272018;color:#eedab6;font:inherit}.gb-app-panel>iframe{width:100%;border:0;min-height:0;flex:1;background:transparent}';document.head.append(style);
 async function orientation(kind){try{if(document.fullscreenElement&&screen.orientation?.lock)await screen.orientation.lock(kind)}catch{/* Browser may require a physical rotation. */}}
 async function fullscreen(kind='landscape'){
  try{
   if(document.fullscreenElement){await document.exitFullscreen();return true;}
   if(!document.documentElement.requestFullscreen)return false;
   await document.documentElement.requestFullscreen({navigationUI:'hide'});await orientation(kind);return true;
  }catch{return false;}
 }
 w.GrivensburgPanels={register,create,open,close,appUrl,orientation,fullscreen,active:()=>[...active]};
})(window);

/* A host and each player read their own lessons once per new game. */
window.GrivensburgGuide = function (groups, onDisable) {
 'use strict';
 let key='', state={}, active=null;
 const memory=new Map();
 const allKey='gb-guide-opt-out';let globalOff=false;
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
  active?.close();key=next;state=read();
 }
 function disable(all=false){if(all){globalOff=true;try{localStorage.setItem(allKey,'1');}catch{}}if(!key)return;active?.close();state={...read(),disabled:true};save();}
 function show(screen,after,hooks={}){
  if(!key||active||optedOut()||!groups[screen])return false;
  state=read();if(state.disabled||state[screen]==='done')return false;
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
  function progress(value){state={...read(),[screen]:value};save();}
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
   dialog.querySelector('.gm-guide-progress').textContent=caption+' · '+(index+1)+' из '+steps.length;
   dialog.querySelector('h2').textContent=title;dialog.querySelector('p').textContent=description;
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
  document.body.append(dialog);active={screen,close};dialog.showModal();next.focus({preventScroll:true});
  window.addEventListener('resize',schedule);document.addEventListener('scroll',schedule,true);
  window.visualViewport?.addEventListener('resize',schedule);render();return true;
 }
 return {bind,show,disable,suspend(){active?.close();},reset(){globalOff=false;try{localStorage.removeItem(allKey);}catch{}if(!key)return;active?.close();state={};save();},
  get screen(){return active?.screen;},get disabled(){return optedOut()||!!read().disabled;}};
};
