/* HF42. One stage per viewer. This renderer owns no game or network state.
   Playback is bounded and the original viewer still completes every receipt. */
(function(w){
'use strict';
const UI=w.GBActionUI,layout=w.GBFieldLayout,clock=()=>performance.now();
const limit=(v,a,b)=>Math.min(b,Math.max(a,v)),paintUnit=u=>u.enemy?w.GBEnemyActors:w.GBActionsActors;
const slow=new URLSearchParams(location.search).has('tv')||matchMedia('(pointer:coarse)').matches||navigator.deviceMemory<=2;
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
const images=new Map(),sounds=new Set(),bubbles=[],faults=new Set();
let env,base,stage,canvas,ctx,active=false,started=false,snapshot=null,current=null,
    raf=0,lastPaint=0,queuedSpecial=null,previous=null,changedAt=0,recalc=true;
function warn(k,err){if(!faults.has(k)){faults.add(k);console.warn('[GB Action] '+k,err?.message||err||'')}}
function allowed(){return active&&!document.hidden&&env.visible()}
function init(opts){env=opts;stage=document.getElementById('action-field');canvas=stage.querySelector('canvas')}
function kick(){
 if(allowed()&&!raf)raf=requestAnimationFrame(frame)
}
function artwork(k){
 if(!k||typeof k!=='string')return null;
 const internal=/^(?:face_|status_|sewer$|hall$|forest$)/.test(k);
 const url=internal?base+'ui/'+k+'.webp':/^(?:https?:|blob:|file:|data:)/.test(k)?k:env.asset(k);
 const entry=images.get(url);
 if(entry&&(!entry.failed||clock()-entry.failed<30000))return entry.ready?entry.pic:null;
 const pic=new Image(),rec={pic};
 images.set(url,rec);pic.decoding='async';
 pic.onload=()=>{rec.ready=pic.naturalWidth>0;kick()};
 pic.onerror=()=>{rec.failed=clock();kick()};
 pic.src=url;
 if(images.size>130)images.delete(images.keys().next().value);
 return null
}
function start(){
 if(started)return;
 ctx=canvas.getContext('2d');if(!ctx||!w.GBActionsActors||!w.GBEnemyActors||!w.GBActionDirector)throw Error('Action module unavailable');
 base=env.asset('assets/action/v11/');
 w.GBActionsActors.init(base,kick);w.GBEnemyActors.init(base,kick);w.GBActionDirector.init(base);
 if(document.fonts&&w.FontFace)for(const name of ['Book','Text']){
  const font=new FontFace('GB'+name,'url("'+base+'ui/'+name+'.woff")');
  font.load().then(f=>{document.fonts.add(f);kick()}).catch(()=>{});
 }
 new ResizeObserver(()=>{recalc=true;kick()}).observe(stage);
 started=true
}
function stopSounds(){for(const a of sounds){a.pause();a.removeAttribute('src')}sounds.clear()}
function sound(job,path,level=1,index=''){
 if(!path||env.muted()||!allowed()||job!==current||job.sounds.has(path+'|'+index))return;
 job.sounds.add(path+'|'+index);
 if(sounds.size>11)return;
 const audio=new Audio(base+path);sounds.add(audio);
 const done=()=>sounds.delete(audio);
 audio.volume=limit(Number(env.volume())*level||0,0,1);
 audio.onended=audio.onerror=done;audio.play().catch(done)
}
function set(on){
 if(on===active)return;
 if(on)start();
 active=!!on;stage.hidden=!on;
 stage.parentNode.classList.toggle('gb-action-active',active);
 document.body.classList.toggle('gb-battle-action',active);
 if(!active){
  cancel();previous=snapshot=null;canvas.width=1;canvas.height=1;
  return
 }
 recalc=true;draw()
}
function clone(map){return new Map(Array.from(map,([k,u])=>[k,{...u}]))}
function prepare(u,action){
 if(!u?.model)return Promise.resolve(false);
 try{return Promise.resolve(paintUnit(u).prepare(u,action)).catch(err=>{warn('pose '+u.model,err);return false})}
 catch(err){warn('prepare '+u.model,err);return Promise.resolve(false)}
}
function draw(){
 if(!allowed())return;
 const next=layout.snapshot(env);
 const size=limit(Number(env.settings?.()?.fighterSize)||100,60,130)*.01;
 for(const u of next.units.values())u.h*=Math.min(size,(u.y-150)/u.h);
 if(env.muted()&&sounds.size)stopSounds();
 if(snapshot&&snapshot.battleNo!==next.battleNo){cancel();snapshot=null}
 let moved=false;
 for(const u of next.units.values()){
  const p=snapshot?.units.get(u.id);
  if(p&&(p.x!==u.x||p.y!==u.y))moved=true;
  prepare(u,u.action);
 }
 if(moved&&!current&&snapshot){previous=clone(snapshot.units);changedAt=clock()}
 snapshot=next;artwork(next.bg);kick()
}
function direct(id,value,kind='hp',crit=false){
 if(!allowed()||!value||(!Number.isFinite(value)&&typeof value!=='string'))return;
 if(bubbles.length>=40)bubbles.shift();
 bubbles.push({id,value,kind,crit,start:clock()});kick()
}
function deliver(job,t){
 const pres=job.ev.presentation;
 if(!pres||job.special)return;
 for(const item of job.hits){
  if(item.sent||item.at>t)continue;
  item.sent=true;
  const target=pres.targets[item.index], id=target.id;
  const unit=job.units.get(id);
  const from=Number(target.hpBefore??unit?.hp),mp=Number(target.mpBefore??unit?.mp);
  job.impact(pres,target);
  if(!unit)continue;
  const hp=Number(target.hpAfter),mana=Number(target.mpAfter);
  if(Number.isFinite(hp))unit.hp=hp;
  if(Number.isFinite(mana)){unit.mp=mana;if(target.manaId&&Number.isFinite(mp))direct(id,mana-mp,'mana')}
  const restored=pres.healing||['heal','royalHeal','revive','potion','howlHeal'].includes(pres.fx);
  const n=Number.isFinite(from)&&Number.isFinite(hp)?hp-from:0;
  let value=target.vitalsId||Number.isFinite(target.hpBefore)?n:target.damage>0?-target.damage:restored&&n>0?n:0;
  // Two projectiles against one target release both receipts, with one sum at impact.
  if(pres.fx==='double'&&pres.targets.length===2&&pres.targets[0].id===pres.targets[1].id){
   job.doubleDelta=(job.doubleDelta||0)+value;
   if(job.hits.some(x=>!x.sent))continue;
   value=job.doubleDelta;
  }
  const outcome=pres.targets.length===1&&job.ev.guardOutcome==='block'?'block':target.outcome;
  if(!value&&['miss','block'].includes(outcome)){
   const en=w.GBLocale?.language==='en';
   value=outcome==='miss'?(en?'Miss':'Промах'):(en?'Block':'Блок')
  }
  if(target.vitalsId||!['death','manaCloud'].includes(pres.fx))direct(id,value,'hp',pres.critical||target.outcome==='crit')
 }
}
function finish(job,ok,release=true){
 if(!job||job.done)return;
 job.done=true;clearTimeout(job.alarm);clearTimeout(job.loadTimer);
 if(release&&ok)try{deliver(job,1)}catch(err){warn('release',err)}
 if(current===job)current=null;
 job.resolve(ok);previous=null;
 if(!allowed())return;
 if(queuedSpecial&&!current){
  const pending=queuedSpecial;queuedSpecial=null;
  if(clock()-pending.time<540)queueMicrotask(()=>special(pending.ev))
 }
 queueMicrotask(()=>{if(allowed())try{draw()}catch(err){fail(err)}})
}
function cancel(){
 queuedSpecial=null;
 finish(current,true,false);stopSounds();bubbles.length=0;previous=null;
 if(raf){cancelAnimationFrame(raf);raf=0}
}
function fail(err){
 warn('renderer',err);const job=current;
 if(job)finish(job,job.hits.some(h=>h.sent));
 set(false);env.fallback()
}
function run(ev,onImpact,isSpecial=false){
 if(!allowed()||!snapshot)return Promise.resolve(false);
 if(current){
  if(isSpecial&&!current.special){queuedSpecial={ev,time:clock()};return Promise.resolve(true)}
  finish(current,true)
 }
 const units=clone(snapshot.units);
 // Preserve the pre-contact positions if a network update arrived just ahead of a hit.
 if(previous&&clock()-changedAt<700)for(const [id,u] of units){
  const old=previous.get(id);if(old)Object.assign(u,{x:old.x,y:old.y,h:old.h,dir:old.dir})
 }
 if(!isSpecial&&ev.presentation.targets.length&&ev.presentation.targets.every(t=>!units.has(t.id))){
  for(const target of ev.presentation.targets)onImpact(ev.presentation,target);
  return Promise.resolve(true)
 }
 const plan=w.GBActionDirector.plan(ev,units);
 if(!plan){
  if(!isSpecial&&(!units.has(ev.presentation.actor)||ev.presentation.targets.every(t=>!units.has(t.id)))){
   for(const target of ev.presentation.targets)onImpact(ev.presentation,target);
   return Promise.resolve(true)
  }
  return Promise.resolve(false)
 }
 const duration=limit(Number(ev.durationMs||plan.duration)||1300,100,3900);
 const marks=plan.impacts||[];
 const hits=(isSpecial?[]:ev.presentation.targets).map((target,i)=>{
  const m=marks.find(v=>v.index===i)||marks.find(v=>v.id===target.id);
  return {index:i,at:limit(Number(m?.at??.55)||0,0,1),sent:false}
 }).sort((a,b)=>a.at-b.at);
 return new Promise(resolve=>{
  const start=clock(), job=current={ev,impact:onImpact,units,special:isSpecial,plan,hits,sounds:new Set(),duration,resolve,done:false};
  job.alarm=setTimeout(()=>finish(job,true),duration+1700);
  const needed=Object.entries(plan.actions||{}).flatMap(([id,names])=>[].concat(names).map(a=>prepare(units.get(id),a)));
  const begin=()=>{
   if(job.done||job.t0!=null)return;
   job.t0=isSpecial&&ev.durationMs?start-(ev.elapsedMs||0):clock();
   clearTimeout(job.loadTimer);kick()
  };
  job.loadTimer=setTimeout(begin,isSpecial?100:660);
  Promise.allSettled([...needed,plan.ready]).then(begin);
  kick()
 })
}
function play(ev,impact){
 if(!ev?.presentation||!Array.isArray(ev.presentation.targets))return Promise.resolve(false);
 if(!allowed())return Promise.resolve(false);
 draw();
 return run(ev,impact)
}
function special(ev){
 if(!allowed()||ev.restored||!ev.stage)return;
 if(ev.type!=='wolf'&&!['start','attempt','miss','finish','revenge'].includes(ev.stage))return;
 try{run(ev,()=>{},true).catch(err=>warn('preview',err))}
 catch(err){warn('preview',err)}
}
function resize(){
 const box=stage.getBoundingClientRect();
 if(!box.width||!box.height)return false;
 const cap=slow?960:1920;
 const k=Math.min(cap/Math.max(box.width,box.height),devicePixelRatio||1);
 canvas.width=Math.max(1,Math.round(box.width*k));canvas.height=Math.max(1,Math.round(box.height*k));
 recalc=false;return true
}
function portraitInfo(c,units,width,height){
 // Keep the whole 16:9 fight visible in a vertical phone. Use the extra space
 // for names and vitals instead of stretching the sprites or cutting off targets.
 const rows=[...units.values()],n=Math.max(1,...[true,false].map(e=>rows.filter(u=>u.enemy===e).length));
 const y=(height-900)*.41+964,step=Math.min(108,(height-y-40)/n);
 if(step<28)return;
 for(let side of [false,true]){
  const x=side?1172:422;
  for(const [i,a] of rows.filter(u=>u.enemy===side).entries()){
   const top=y+step*i;
   c.fillStyle='#160f0ad9';c.fillRect(x-337,top,674,step-5);
   const font=Math.min(47,step*.6);
   UI.text(c,UI.compact(a),x-110,top+step*.47,font,side?'#ffac97':'#f9dfb2',418,2);
   UI.text(c,a.hp+'/'+a.maxHP,x+216,top+step*.47,font,'#b9e4af',192,2);
   c.fillStyle=side?'#e06e4a':'#50b88b';c.fillRect(x-337,top+step-10,674*limit(a.hp/a.maxHP,0,1),4)
  }
 }
}
function paint(now){
 if(recalc&&!resize()||!snapshot)return;
 const c=ctx,job=current?.t0!=null?current:null;
 const t=job?limit((now-job.t0)/job.duration,0,1):0;
 const drawn=clone(job?.units||snapshot.units),time=now/1000;
 if(!job&&previous){
  const f=limit((now-changedAt)/310,0,1),k=reduced.matches?1:f*f*(3-2*f);
  if(k===1)previous=null;
  else for(const [id,u] of drawn){
   const old=previous.get(id);if(old)for(const dim of ['x','y','h'])u[dim]=old[dim]*(1-k)+u[dim]*k
  }
 }
 const width=canvas.width,height=canvas.height,scale=Math.min(width/1600,height/900);
 const W=width/scale,H=height/scale,L=(W-1600)/2,Y=(H-900)/2;
 c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,width,height);
 c.scale(scale,scale);
 if(H>1250||W>2150){
  c.fillStyle='#120d09dd';c.fillRect(0,0,W,H);
  const img=artwork(snapshot.bg);if(img){c.globalAlpha=.25;const r=Math.max(W/1600,H/900);c.drawImage(img,(W-1600*r)/2,(H-900*r)/2,1600*r,900*r);c.globalAlpha=1}
 }
 const vertical=H>1250;
 if(vertical){
  portraitInfo(c,drawn,W,H);
  const currentUnit=snapshot.units.get(snapshot.order[0]);
  const en=w.GBLocale?.language==='en';
  const top=(H-900)*.41;
  if(top>415){
   UI.text(c,(en?'ROUND ':'РАУНД ')+snapshot.round,800,top*.43,48,'#ebbf7a',1050);
   if(currentUnit)UI.text(c,(en?'Turn · ':'Ходит · ')+UI.compact(currentUnit),800,top*.43+90,74,'#fff2d5',1270)
  }
 }
 c.translate(L,vertical?(H-900)*.41:Y);
 c.save();
 const playSound=job?(...args)=>sound(job,...args):()=>{};
 try{
  // Give XI control over the view transform, while keeping the same field
  // underneath effects. The background follows the camera on a separate layer.
  c.save();
  if(vertical){c.beginPath();c.rect(0,0,1600,900);c.clip()}
  if(job?.plan.camera){
   const cam=job.plan.camera(t);
   c.translate(cam.x,cam.y);c.scale(cam.z,cam.z)
  }
  UI.backdrop(c,snapshot,artwork,vertical?null:{L,Y});
  c.restore();
  if(vertical){c.beginPath();c.rect(0,0,1600,900);c.clip()}
  if(job){
   job.plan.draw(c,t,drawn,null,'before',playSound);
   deliver(job,t);
   for(const [id,u] of drawn){
    const v=job.units.get(id);u.hp=v.hp;u.mp=v.mp
   }
  }
  const order=[...drawn.values()].sort((a,b)=>(a.z??a.y+(a.lift||0))-(b.z??b.y+(b.lift||0)));
  for(const u of order)UI.shadow(c,u,snapshot.order[0]===u.id,time);
  for(const u of order){
   c.save();
   try{
    c.globalAlpha*=limit(u.alpha??1,0,1);
    if(!u.model||!paintUnit(u).draw(c,u,u.action,u.progress,time))UI.token(c,u,artwork)
   }finally{c.restore()}
  }
  const occupied=[];
  if(!job||t<.08||t>.90){
   if(job)c.globalAlpha=limit(t<.08?1-t/.08:(t-.90)/.10,0,1);
   const tagScale=Math.min(order.length>14?1.17:order.length>8?1.3:1.56,Math.max(1,.77/scale));
   for(const u of order)UI.tag(c,u,artwork,tagScale,occupied);
   c.globalAlpha=1;
  }
  if(job)job.plan.draw(c,t,drawn,null,'after',playSound);
  UI.results(c,bubbles,now,drawn)
 }finally{c.restore()}
 while(bubbles.length&&now-bubbles[0].start>1300)bubbles.shift();
 UI.queue(c,snapshot,time,artwork,!!job,H>1250);
 if(!vertical){UI.text(c,(w.GBLocale?.language==='en'?'Round ':'Раунд ')+snapshot.round,800,878,21,'#f5e2be',180,4)}
 if(!drawn.size){
  const en=w.GBLocale?.language==='en';UI.text(c,en?'Waiting for combat':'Ожидание боя',800,466,42,'#ffe0a6',680);
 }
 if(job&&t>=1)finish(job,true)
}
function frame(now){
 raf=0;
 if(!allowed()){cancel();return}
 const fps=current?(slow||reduced.matches?30:60):previous||bubbles.length?30:slow?15:24;
 if(now-lastPaint>1000/fps-.7){
  lastPaint=now;
  try{paint(now)}catch(err){fail(err);return}
 }
 if(current||snapshot?.units.size)kick()
}
document.addEventListener('visibilitychange',()=>{if(active){if(document.hidden)cancel();else draw()}});
w.GBActionField={init,set,draw,cancel,play,special,direct,get active(){return active}};
})(window);

;// HF43 · V17. The new renderer never gets a database handle. Keep the HF42
// renderer for unrepresented moves and for devices unable to boot V17.
(function(w){
'use strict';
const legacy=w.GBActionField,src='baza/action-v17.js?v=d485c8d7d49b';
let env,stage,active=false,frame,viewer=null,loading=null,source='',rev=0,current=null,lastKey='',lastSnap=null,firstPaint=0,queued=null;
let broken=false,legacyBusy=false,defer=0,pendingSpecial=null;
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const settings=()=>({muted:env.muted(),volume:env.volume(),tv:new URLSearchParams(location.search).has('tv')||matchMedia('(pointer:coarse)').matches});
function options(){
 const game=env.state(),s=w.GBFieldLayout.snapshot(env);
 s.queue=Object.values(game.queue||[]);s.fieldKey=game.room+'/'+game.battleNo;
 s.size=Number(env.settings?.().fighterSize)||100;
 s.lang=w.GBLocale?.language||'ru';
 s.open=game.battleOpen!==false;
 for(const u of s.units.values()){
  if(!u.enemy||u.record?.key!=='direwolf')continue;
  const h=u.record.wolfHunt;
  u.wolfRage45=w.CombatRules?.wolfEnraged?.(u.record,s.battleNo);
  if(!h||h.phase!=='pinned')continue;
  const p=s.units.get('player:'+h.targetId);
  // Some older saves only have the enemy side. A stale/mismatched receipt must never pin somebody else.
  const receipt=p?.record?.wolfGrip;
  const valid=!receipt||!w.CombatRules?.wolfHolding||w.CombatRules.wolfHolding(p.record,game);
  u.wolfHeld45=!!(valid&&p?.hp>0&&u.hp>0&&s.open&&
    (!receipt||String(receipt.enemyId)===u.id.slice(6))&&
    (h.battleNo==null||Number(h.battleNo)===Number(s.battleNo)));
 }
 for(const u of s.units.values())if(!u.enemy)u.mp=env.playersMp?.('player',u.id.slice(7),u.mp)??u.mp;
 return s
}
function setStage(on){
 stage.hidden=!on;
 stage.parentNode.classList.toggle('gb-action-active',on);
 document.body.classList.toggle('gb-battle-action',on)
}
function useLegacy(){
 if(!active)return;
 if(!legacy.active)legacy.set(true);
 if(frame)frame.style.visibility='hidden';stage.dataset.version='42';
 setStage(true);legacy.draw()
}
function ready(){
 if(!viewer||!viewer.ready||!active||broken||legacyBusy)return;
 if(legacy.active){legacy.set(false);setStage(true)}
 frame.style.visibility='visible';
 stage.dataset.version='17';stage.removeAttribute('data-hint');
}
function fail(error){
 if(broken)return;broken=true;
 console.warn('Экшн · резерв HF42',error);
 viewer?.stop();viewer=null;frame?.remove();frame=null;
 stage.dataset.version='42';
 stage.dataset.hint='V17 недоступен · резервный показ HF42';
 if(active)try{useLegacy()}catch(_){env.fallback()}
}
function loadFile(url){
 return new Promise((resolve,reject)=>{
  const tag=document.createElement('script');
  tag.charset='utf-8';tag.async=true;tag.src=url;
  let done=false;const finish=ok=>{
   if(done)return;done=true;clearTimeout(timer);tag.remove();
   ok?resolve():reject(Error('Не загружено поле V17'))
  };
  const timer=setTimeout(()=>finish(false),45000);
  tag.onload=()=>finish(!!source);tag.onerror=()=>finish(false);
  document.head.append(tag)
 })
}
w.GrivensburgV17Source=(version,html)=>{if(version==='d485c8d7d49b')source=html};
async function boot(){
 if(!source){
  try{if(!['http:','https:','file:'].includes(location.protocol))throw Error('external viewer');await loadFile(new URL(src,location.href).href)}
  catch(e){
   if(w.ASSET_MODE==='offline'||location.hostname==='drdrum666.github.io')throw e;
   await loadFile('https://drdrum666.github.io/grivensburg-project/'+src)
  }
 }
 if(!active||broken)return;
 const f=frame=document.createElement('iframe');
 f.tabIndex=0;f.title='Экшн · эффекты боя';
 f.style.cssText='border:0;display:block;position:absolute;inset:0;width:100%;height:100%;pointer-events:auto;visibility:hidden;background:#100e13';
 f.allow='autoplay';f.srcdoc=source;stage.append(f);
 const until=performance.now()+40000;
 while(f===frame&&performance.now()<until&&!f.contentWindow?.GBViewer)await delay(35);
 if(f!==frame)return;
 if(!f.contentWindow?.GBViewer)throw Error('Поле V17 не готово');
 viewer=f.contentWindow.GBViewer;viewer.spookArt=w.GBSpook45;
 viewer.warriorFrame=w.GBActionsActors?.warriorFrame;
 viewer.onError(reason=>setTimeout(()=>{if(frame===f)fail(reason)},0));
 if(!active)return;
 lastKey='';draw()
}
function launch(){
 if(loading||viewer||broken)return;
 loading=boot().catch(fail).finally(()=>{loading=null})
}
function cancel(){
 rev++;clearTimeout(defer);clearTimeout(firstPaint);pendingSpecial=null;queued=null;
 current=null;legacyBusy=false;lastKey='';lastSnap=null;
 viewer?.flush(true);legacy.cancel();
}
function set(on){
 if(active===!!on)return;
 active=!!on;
 if(!active){
  cancel();viewer?.stop();legacy.set(false);setStage(false);
  stage.removeAttribute('data-version');stage.removeAttribute('data-hint');return
 }
 setStage(true);
 if(!viewer&&!broken){
  stage.dataset.hint='Экшн · загрузка V17…';
  // While the separate V17 bundle is in flight, the room is still playable.
  defer=setTimeout(()=>{if(active&&(!viewer||!viewer.ready))useLegacy()},900);
  launch()
 }
 draw()
}
function reveal(){
 if(!active||!viewer||broken)return;
 if(!viewer.ready){firstPaint=setTimeout(reveal,48);return}
 ready();
 if(pendingSpecial){const item=pendingSpecial;pendingSpecial=null;if(performance.now()-item.at<1800)special(item.ev)}
}
function draw(){
 if(!active||!env.visible())return;
 if(broken){useLegacy();return}
 if(legacy.active)legacy.draw();
 if(!viewer)return;
 const snap=options();
 // State can reach the viewer just before a resolution. Hold the original
 // location briefly when a new contact appears, then apply a non-animated
 // contact even if this was an administrative edit, not an attack.
 if(lastSnap&&lastSnap.fieldKey===snap.fieldKey&&!current&&
   [...snap.units].some(([id,u])=>u.contact&&lastSnap.units.get(id)?.contact!==u.contact)){
    const pending=snap.fieldKey;
    snap.deferContacts=true;
    setTimeout(()=>{if(active&&lastSnap?.fieldKey===pending&&snap===lastSnap&&!current&&!viewer?.active){lastKey='';draw()}},950)
 }
 const key=JSON.stringify([snap.fieldKey,snap.round,snap.open,snap.lang,snap.size,snap.queue,[...snap.units.values()].map(u=>[u.id,u.name,u.model,u.hp,u.mp,u.maxHP,u.maxMP,u.role,u.contact,u.target,u.init,u.attack,u.effects,u.phase,u.wolfRage45,u.wolfHeld45,u.record.slots,u.record.wolfHunt,u.record.resourcePools,u.record.resource,u.record.power,u.resourceMax,u.record.rage,u.record.faith,u.record.mood,u.record.arcana,u.record.statuses,u.record.drunk,u.stats])]);
 if(key===lastKey){viewer.sound(settings());return}
 if(lastSnap&&lastSnap.fieldKey!==snap.fieldKey)cancel();
 lastSnap=snap;lastKey=key;
 viewer.sync(snap,settings());clearTimeout(firstPaint);reveal()
}
async function waitReady(r,max){
 const until=performance.now()+max;
 while(active&&rev===r&&!broken&&performance.now()<until&&(!viewer?.ready||viewer?.active))await delay(22);
 return active&&rev===r&&viewer?.ready&&!viewer.active
}
async function play(ev,impact){
 if(!active||!env.visible())return false;
 const r=rev;
 draw();
 const p=ev.presentation,targets=p?.targets||[],sent=new Set();
 const apply=index=>{
  if(rev!==r||!targets[index]||sent.has(index))return;
  sent.add(index);impact(p,targets[index]);
 };
 try{
  if(await waitReady(r,viewer?4500:2600)){
   const ticket=current={};
   ready();
   const ok=await viewer.play(ev,lastSnap,apply);
   if(current===ticket)current=null;
   if(rev!==r)return true;
   if(ok||sent.size){targets.forEach((_,i)=>apply(i));return true}
  }
  if(!active||rev!==r)return true;
  if(!env.visible())return false;
  // Only moves that the film has no pose for use the previous shot.
  legacyBusy=true;useLegacy();
  return await legacy.play(ev,impact)
 }finally{
  if(r===rev){
   legacyBusy=false;current=null;lastKey='';
   if(active)draw()
  }
 }
}
function special(ev){
 if(!active||!env.visible()||ev.restored||!ev.stage)return;
 draw();
 if(!viewer?.ready){if(broken)return legacy.special(ev);pendingSpecial={ev,at:performance.now()};return}
 if(ev.stage==='attempt')viewer.eyes(ev,lastSnap);
 if(ev.type==='wolf'&&ev.stage==='leap'||ev.stage==='miss'&&!ev.playerMove){
  const r=rev;waitReady(r,1200).then(async ok=>{
   if(ok)await viewer.play(ev,lastSnap,()=>{});
   if(active&&r===rev){lastKey='';draw()}
  }).catch(e=>console.warn('V17 · перехват',e))
 }
}
w.GBActionField={
 init(opts){env=opts;stage=document.getElementById('action-field');legacy.init(opts)},
 set,draw,cancel,special,play,
 suspend(){cancel();viewer?.stop()},
 direct(...args){if(viewer?.ready&&!legacyBusy)viewer.extra(...args);else if(legacy.active)legacy.direct(...args)},
 get active(){return active},
 get version(){return stage?.dataset.version||''}
};
document.addEventListener('visibilitychange',()=>{if(!active)return;if(document.hidden){cancel();viewer?.stop()}else draw()});
})(window)
