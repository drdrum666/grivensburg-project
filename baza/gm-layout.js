/* Fixed compositions with an aspect-matched stage. Only the whole stage is zoomed. */
(function(w){
 'use strict';
 const tourSteps = [
  ['dashboard','Дашборд','Здесь ты ведёшь игру. Следи за героями, открывай городские заведения и управляй комнатой.'],
  ['story','История','Выбирай главу и сцену. Когда партия готова идти дальше, покажи игрокам следующий эпизод.'],
  ['client','Клиент','Это лист твоего героя. Отсюда можно сменить снаряжение, применить способность и сделать ход вместе с партией.'],
  ['broadcast','Стример','Посмотри на игру глазами зрителей. В эфире видны сцена, ходы героев и результаты бросков.'],
  ['settings','Настройки','Настраивай тот экран, который сейчас открыт. У дашборда, боя и клиента свои ползунки.'],
  ['reset','Масштаб 1:1','Одно нажатие вернёт исходные размеры выбранного экрана в этой комнате.'],
  ['pc','Обзор ПК','Весь пульт ведущего помещается в один обзор. Правая панель остаётся под рукой.'],
  ['desktop','Режим ПК','Открывает полноразмерный пульт для компьютера. Вернуться к мобильному дашборду можно кнопкой «Телефон» в шапке.']
 ];
 function createGuide(nav){
  const key='gb_gm_nav_tour_v1';
  let remembered='',active=null;
  function read(){try{return localStorage.getItem(key)||remembered;}catch{return remembered;}}
  function remember(value){remembered=value;try{localStorage.setItem(key,value);}catch{}}
  function start(){
   if(active||!document.body.classList.contains('gm-phone'))return;
   const dialog=document.createElement('dialog');
   dialog.id='gm-guide';dialog.setAttribute('aria-labelledby','gm-guide-title');dialog.setAttribute('aria-describedby','gm-guide-description');
   dialog.innerHTML=`<div class="gm-guide-veil" aria-hidden="true"></div><div class="gm-guide-ring" aria-hidden="true"></div>
    <svg class="gm-guide-arrow" aria-hidden="true"><defs><marker id="gm-guide-tip" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M1 1 L9 5 L1 9" fill="none" stroke="currentColor" stroke-linejoin="round"/></marker></defs><path class="gm-guide-curve" marker-end="url(#gm-guide-tip)"/></svg>
    <section class="gm-guide-note"><div aria-live="polite" aria-atomic="true"><small class="gm-guide-progress"></small><h2 id="gm-guide-title"></h2><p id="gm-guide-description"></p></div>
    <footer><button type="button" data-guide-next>Дальше</button><button type="button" data-guide-skip>Пропустить</button></footer></section>`;
   const note=dialog.querySelector('section'),next=dialog.querySelector('[data-guide-next]'),arrow=dialog.querySelector('.gm-guide-curve');
   const previousFocus=document.activeElement;
   let step=0,frame=0,target;
   function place(){
    frame=0;
    const b=target.getBoundingClientRect(),w=dialog.clientWidth,h=dialog.clientHeight;
    const pad=Math.min(18,w*.035),gap=Math.min(116,Math.max(25,w*.078));
    const cardWidth=Math.max(1,Math.min(428,b.left-gap-pad));
    note.style.width=cardWidth+'px';
    const left=Math.max(pad,b.left-gap-cardWidth),center=b.top+b.height/2;
    const top=Math.max(pad,Math.min(h-note.offsetHeight-pad,center-note.offsetHeight*.5));
    note.style.left=left+'px';note.style.top=top+'px';
    for(const [key,value] of Object.entries({left:b.left,top:b.top,right:b.right,bottom:b.bottom})){
     dialog.style.setProperty('--guide-'+key,value+'px');
    }
    const x=left+cardWidth+3,y=top+note.offsetHeight*.5,end=b.left-6,dx=end-x;
    arrow.setAttribute('d',`M ${x} ${y} C ${x+dx*.42} ${y-22}, ${end-dx*.32} ${center-14}, ${end} ${center}`);
   }
   function schedule(){if(!frame)frame=requestAnimationFrame(place);}
   function render(){
    const [action,title,description]=tourSteps[step];
    target=nav.querySelector('[data-nav="'+action+'"]');
    target.scrollIntoView({block:'nearest',inline:'nearest'});
    dialog.querySelector('.gm-guide-progress').textContent='Пульт ведущего · '+(step+1)+' из '+tourSteps.length;
    dialog.querySelector('h2').textContent=title;
    dialog.querySelector('p').textContent=description;
    next.textContent=step===tourSteps.length-1?'Завершить':'Дальше';
    place();
    if(step&&!w.matchMedia('(prefers-reduced-motion: reduce)').matches)note.animate([{opacity:.72},{opacity:1}],{duration:150});
   }
   function finish(){
    if(!active)return;
    active=null;remember('done');cancelAnimationFrame(frame);
    w.removeEventListener('resize',schedule);w.visualViewport?.removeEventListener('resize',schedule);
    w.visualViewport?.removeEventListener('scroll',schedule);nav.removeEventListener('scroll',schedule);observer.disconnect();
    dialog.close();dialog.remove();
    const focus=previousFocus?.getClientRects().length&&previousFocus!==document.body?previousFocus:nav.querySelector('[data-nav="dashboard"]');
    focus.focus({preventScroll:true});
   }
   function advance(){if(step+1===tourSteps.length)finish();else{step++;render();}}
   dialog.addEventListener('click',e=>{e.stopPropagation();if(e.target.closest('[data-guide-skip]'))finish();else advance();});
   dialog.addEventListener('cancel',e=>{e.preventDefault();finish();});
   dialog.addEventListener('keydown',e=>{if(e.key==='ArrowRight'){e.preventDefault();if(!e.repeat)advance();}});
   document.body.append(dialog);active=dialog;dialog.showModal();render();next.focus({preventScroll:true});
   const observer=new ResizeObserver(schedule);observer.observe(nav);
   w.addEventListener('resize',schedule);w.visualViewport?.addEventListener('resize',schedule);
   w.visualViewport?.addEventListener('scroll',schedule);nav.addEventListener('scroll',schedule,{passive:true});
  }
  return {arm(room){if(room&&read()!=='done')remember('room:'+room);},
   startIfPending(room){if(room&&read()==='room:'+room)start();},start};
 }
 function create(){
  const root=document.createElement('div');root.id='gm-screen';
  const canvas=document.createElement('div');canvas.id='gm-canvas';
  for(const selector of ['.main-header','.battle-hud-container','.content-wrapper'])canvas.append(document.querySelector(selector));
  root.append(canvas);
  // Move each surface once, before any embedded application is loaded. Resizing never reparents an iframe.
  for(const el of [...document.body.children])if(!['SCRIPT','STYLE','LINK'].includes(el.tagName)&&el.id!=='login-screen'&&!(el.classList.contains('modal-overlay')&&el.id!=='streamerModal')&&!el.classList.contains('gb-personal-panel')&&!el.classList.contains('gm-viewer-panel'))root.append(el);
  document.body.append(root);
  const nav=document.createElement('nav');nav.id='gm-mobile-nav';nav.setAttribute('aria-label','Экраны ведущего');
  nav.innerHTML=`<strong>ГРИВЕНСБУРГ</strong>
   <button data-nav="dashboard" data-mode="dashboard" onclick="setGmView('dashboard')">Дашборд</button>
   <button data-nav="story" data-mode="story" onclick="setGmView('story')">История</button>
   <button data-nav="battle" data-mode="battle" onclick="setGmView('battle')">Бой</button>
   <button data-nav="client" data-mode="client" onclick="openGmClient()">Клиент</button>
   <button data-nav="broadcast" data-mode="broadcast" onclick="setGmView('broadcast')">Стример</button>
   <span class="gm-nav-space"></span>
   <button data-nav="menu" onclick="openGmTools()">☰ Меню</button>
   <button data-nav="settings" onclick="openGmViewSettings()">Настройки</button>
   <button data-nav="reset" onclick="gmResetZoom()" title="Вернуть исходные размеры этого экрана">Масштаб 1:1</button>
   <button data-nav="pc" data-mode="pc" onclick="setGmView('pc')">Обзор ПК</button>
   <button data-nav="desktop" onclick="setGmDevice('pc')">Режим ПК</button>`;
  root.append(nav);
  const hint=document.createElement('div');hint.id='gm-rotate-hint';hint.textContent='Поверните телефон горизонтально';document.body.append(hint);
  const safe=document.createElement('div');safe.style.cssText='position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';document.body.append(safe);
  let device='pc',view='pc',zoom=1,panX=0,panY=0,fit=1,sw=0,sh=0,stageW=1280,stageH=720,left=0,top=0,gesture=null,suppressUntil=0;
  const pointers=new Map();
  let scaleKey='',scales={};
  function savedScales(){try{return JSON.parse(localStorage.getItem(scaleKey)||localStorage.getItem('gb_gm_ui_scales_v1')||'{}')||{};}catch{return scales;}}
  const scaleFor=mode=>Math.max(75,Math.min(125,Number(scales[mode])||100));
  const uiScale=()=>scaleFor(view);
  function setUiScale(value,mode=view){
   scales={...savedScales(),[mode]:Math.max(75,Math.min(125,Number(value)||100))};
   if(scaleKey)try{localStorage.setItem(scaleKey,JSON.stringify(scales));}catch{}
   if(mode===view)resize();
  }
  function clampPan(){const extraW=Math.max(0,stageW*fit*zoom*(view==='pc'?uiScale()/100:1)-sw),extraH=Math.max(0,stageH*fit*zoom*(view==='pc'?uiScale()/100:1)-sh);panX=Math.max(-extraW/2,Math.min(extraW/2,panX));panY=Math.max(-extraH/2,Math.min(extraH/2,panY));}
  function resize(){
   const vv=w.visualViewport,c=getComputedStyle(safe);left=parseFloat(c.paddingLeft)||0;top=parseFloat(c.paddingTop)||0;
   sw=Math.max(1,(vv?vv.width*vv.scale:innerWidth)-left-(parseFloat(c.paddingRight)||0));sh=Math.max(1,(vv?vv.height*vv.scale:innerHeight)-top-(parseFloat(c.paddingBottom)||0));
   const unit=view==='pc'?1:uiScale()/100;stageW=Math.max(1280/unit,(720/unit)*sw/sh);stageH=stageW*sh/sw;
   const contentW=stageW-96,pcFit=Math.min(contentW/1920,stageH/1080);
   const vars={'--gm-stage-width':stageW+'px','--gm-stage-height':stageH+'px','--gm-content-width':contentW+'px','--gm-content-vw':contentW/100+'px',
    '--gm-dashboard-height':(stageH-192)+'px','--gm-dashboard-vh':(stageH-192)/100+'px',
    '--gm-pc-width':contentW/pcFit+'px','--gm-pc-height':stageH/pcFit+'px','--gm-pc-scale':pcFit,
    '--gm-pc-vw':contentW/pcFit/100+'px','--gm-pc-vh':stageH/pcFit/100+'px'};
   for(const[k,v]of Object.entries(vars))root.style.setProperty(k,v);
   document.documentElement.style.setProperty('--gm-vw',device==='phone'?stageW/100+'px':'1vw');
   document.documentElement.style.setProperty('--gm-vh',device==='phone'?stageH/100+'px':'1vh');
   if(device==='phone'){
    fit=Math.min(sw/stageW,sh/stageH);document.body.style.setProperty('--gm-nav-pixels',(96*fit)+'px');clampPan();
    const drawZoom=zoom*(view==='pc'?uiScale()/100:1);
    root.style.transform=`translate(${left+(sw-stageW*fit*drawZoom)/2+panX}px,${top+(sh-stageH*fit*drawZoom)/2+panY}px) scale(${fit*drawZoom})`;
   }else root.style.transform='';
   hint.hidden=device!=='phone'||sw>=sh||document.body.classList.contains('gm-client-open');
  }
  function reset(){zoom=1;panX=panY=0;gesture=null;pointers.clear();resize();}
  function markView(selected){nav.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('on',b.dataset.mode===selected);b.setAttribute('aria-pressed',b.dataset.mode===selected);});}
  function setView(next){view=next;root.dataset.view=next;document.body.dataset.gmView=next;markView(next);reset();}
  function setDevice(next){device=next==='phone'?'phone':'pc';document.body.classList.toggle('gm-phone',device==='phone');document.body.classList.toggle('gm-desktop',device==='pc');document.querySelectorAll('[data-device]').forEach(b=>{b.classList.toggle('on',b.dataset.device===device);b.setAttribute('aria-pressed',b.dataset.device===device)});setView(device==='phone'?'dashboard':'pc');}
  function point(e){return{x:e.clientX-left,y:e.clientY-top};}
  function pair(){const [a,b]=[...pointers.values()];return{d:Math.hypot(b.x-a.x,b.y-a.y),x:(a.x+b.x)/2,y:(a.y+b.y)/2};}
  function scrollTarget(el){
   for(let n=el;n&&n!==root;n=n.parentElement){const c=getComputedStyle(n),x=/auto|scroll/.test(c.overflowX)&&n.scrollWidth>n.clientWidth+2,y=/auto|scroll/.test(c.overflowY)&&n.scrollHeight>n.clientHeight+2;if(x||y)return{el:n,x,y,left:n.scrollLeft,top:n.scrollTop};}
   return null;
  }
  root.addEventListener('pointerdown',e=>{
   if(device!=='phone'||view!=='pc'||e.target.closest('input,select,textarea,button,.modal-overlay,[data-no-pan]'))return;
   pointers.set(e.pointerId,point(e));
   if(pointers.size===2){const p=pair();gesture={...p,zoom,panX,panY};suppressUntil=Date.now()+600;e.preventDefault();}
   else if(pointers.size===1){gesture={single:true,...point(e),panX,panY,moved:false,scroll:scrollTarget(e.target)};}
  });
  root.addEventListener('pointermove',e=>{
   if(!pointers.has(e.pointerId)||!gesture)return;
   pointers.set(e.pointerId,point(e));
   if(pointers.size>=2&&!gesture.single){
    const p=pair();zoom=Math.max(1,Math.min(4,gesture.zoom*p.d/Math.max(1,gesture.d)));
    const ratio=zoom/gesture.zoom;
    panX=(gesture.panX-(gesture.x-sw/2))*ratio+(p.x-sw/2);panY=(gesture.panY-(gesture.y-sh/2))*ratio+(p.y-sh/2);
    suppressUntil=Date.now()+600;resize();e.preventDefault();
   }else if(gesture.single){
    const dx=e.clientX-left-gesture.x,dy=e.clientY-top-gesture.y,sc=gesture.scroll;
    if(gesture.moved||Math.hypot(dx,dy)>7){
     if(sc&&((sc.y&&Math.abs(dy)>=Math.abs(dx))||(sc.x&&Math.abs(dx)>Math.abs(dy)))){sc.el.scrollTop=sc.top-dy/(fit*zoom);sc.el.scrollLeft=sc.left-dx/(fit*zoom);gesture.moved=true;}
     else if(zoom*(view==='pc'?uiScale()/100:1)>1){gesture.moved=true;panX=gesture.panX+dx;panY=gesture.panY+dy;resize();}
     if(gesture.moved){suppressUntil=Date.now()+600;e.preventDefault();}
    }
   }
  });
  function end(e){pointers.delete(e.pointerId);if(gesture&&!gesture.single)suppressUntil=Date.now()+600;gesture=null;}
  w.addEventListener('pointerup',end);w.addEventListener('pointercancel',end);
  root.addEventListener('click',e=>{if(Date.now()<suppressUntil){e.preventDefault();e.stopImmediatePropagation();}},true);
  root.addEventListener('wheel',e=>{if(device==='phone'&&view==='pc'&&(e.ctrlKey||e.metaKey)){e.preventDefault();zoom=Math.max(1,Math.min(4,zoom*Math.exp(-e.deltaY*.006)));resize();}},{passive:false});
  w.addEventListener('resize',resize);w.visualViewport?.addEventListener('resize',resize);w.visualViewport?.addEventListener('scroll',resize);
  function enterRoom(room){scaleKey='gb_gm_ui_scales_v2_'+room;scales=savedScales();setDevice('phone');}
  setDevice('phone');
  return{root,canvas,enterRoom,setDevice,setView,markView,reset,resize,setUiScale,scaleFor,guide:createGuide(nav),
   get device(){return device},get view(){return view},get uiScale(){return uiScale()}};
 }
 w.GrivensburgGmLayout={create};
})(window);
