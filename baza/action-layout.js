/* The formations below are visual only. The master is the sole owner of threat,
   contact, formation, initiative and health, including while a clip is running. */
(function (w) {
'use strict';
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const typed=(side,id)=>id==null||id===''?null:side+':'+id;
function data(env){
 const state=env.state(), rules=w.CombatRules, d=env.data(), units=new Map(), order=[];
 const extra=new Map([...d.players.map(v=>['player:'+v.id,v]), ...d.enemies.map(v=>['enemy:'+v.id,v])]);
 for(const card of env.cards()){
  const enemy=card.type==='enemy', a=enemy?w.GBEnemyActors:w.GBActionsActors;
  if((enemy?state.layers?.combat:state.layers?.party)===false)continue;
  const rec=card.record;
  const record=enemy?rec:{...rec,slots:rules?.legalHeroSlots&&state.items?rules.legalHeroSlots(rec,state.items):rec.slots};
  const spook=!enemy&&w.GBSpook45?.is(record),model=spook?'':a?.model(record)||'', detail=extra.get(card.id)||{};
  const role=card.role||'front',hp=Number(card.hp)||0;
  const phase=enemy&&record.wolfHunt?.phase, held=phase==='pinned'||(phase==='leap'&&record.wolfHunt.revealed)?record.wolfHunt.targetId:record.meleeContactId;
  const contact=enemy&&(!rules?.isMeleeEnemy||rules.isMeleeEnemy(record))&&hp>0?
   typed('player',held===undefined&&record.hasEngagedTarget===true?record.aggroTargetId:held):null;
  const name=record.name||card.name||card.id.split(':')[1];
  const effects=detail.effects||{};
  const icon45=x=>{
   const path=String(x.icon||rules?.EFFECT_ICONS?.[x.id]||'');
   return !path.includes('..')&&/^assets\/(?:gear|icons|heroes)\/[\w. /-]+\.(?:png|webp|jpe?g)$/i.test(path)?env.asset(path):'';
  };
  let art=spook?w.GBSpook45.src(record):card.el?.querySelector('.enemy-bg-img,.base-character')?.getAttribute('src')||card.art;
  if(art&&!/^(?:https?:|data:|blob:|file:)/.test(art))art=env.asset(art);
  units.set(card.id,{
   id:card.id,record,model,role,enemy,stats:detail.stats?.total,attack:enemy?rules?.enemyAttackPower?.(record,state.battleNo):null,name:String(name),art,cls:detail.isRogue?'rogue':card.cls,dir:enemy?-1:1,
   scale:model?a.scale(model)||1:1,contact,phase,nextTo:null,target:enemy?typed('player',phase==='pinned'||phase==='leap'&&record.wolfHunt?.revealed?record.wolfHunt.targetId:
    record.retargetIntent?.targetId||(rules?.wolfEnraged?.(record,state.battleNo)?null:record.aggroTargetId)):typed('enemy',record.targetId),
   hp, maxHP:Math.max(1,Number(card.maxHP)||hp),mp:Number(record.mp)||0,maxMP:Number(card.maxMP)||0,
   init:Number(enemy?record.init:card.init)||0,resource:card.resourceKind,resourceMax:card.maxResource,
   effects:['buff','debuff'].flatMap(kind=>(effects[kind+'s']||[]).filter(Boolean).map(x=>({...x,kind,icon45:icon45(x),counter:w.EffectUI?.remaining?.(x,state.round)??x.counter,tip:w.EffectUI?.text?.(x,state.round)||x.tooltip||x.name||''}))).filter(x=>x&&!x.passive&&!x.hidden&&!x.suppressed&&!(x.id==='burn'&&card.burnPending)&&!(x.id==='frostbite'&&card.frostPending)),number:enemy?record.number:null,
   action:'idle',progress:0,alpha:1
  });
 }
 if(state.layers?.combat!==false)for(const q of Object.values(state.queue||{})){
  const id=typed(q.type,q.id);
  if(units.has(id))order.push(id);
 }
 for(const u of units.values()) {
  if(u.contact&&!((units.get(u.contact)?.hp||0)>0))u.contact=null;
  if(u.hp<=0){u.action=u.enemy?'down':'floor';u.alpha=.54;u.progress=1}
  if(u.phase==='pinned'&&u.contact){
   u.action='pin';const victim=units.get(u.contact);victim.action='floor';victim.pinned=true;victim.progress=1;
  }
  if(!u.enemy&&u.effects.some(v=>v.id==='stealth'))u.alpha=.68;
 }
 const list=[...units.values()];
 const bg=list.some(u=>u.model==='rat'||u.model==='ratKing')?'sewer':
  list.some(u=>u.model==='wolf'||u.model==='direwolf')?'forest':'hall';
 return {units,order,bg,round:state.round||1,battleNo:state.battleNo};
}
function place(u,x,y,size,dir){
 u.h=Math.round(size*u.scale);u.x=Math.round(clamp(x,56,1544));
 u.y=Math.round(clamp(y,170+u.h,865));if(dir)u.dir=dir;
}
function field(snapshot){
 const all=[...snapshot.units.values()];
 const party=all.filter(u=>!u.enemy),foes=all.filter(u=>u.enemy);
 const byRole=(a,b)=>(a.role==='front'?0:1)-(b.role==='front'?0:1);
 // The source order of positions is stable, even when the initiative list is resorted.
 party.sort((a,b)=>byRole(a,b)||(a.cls==='priest'?-1:a.cls==='rogue'?1:0)-(b.cls==='priest'?-1:b.cls==='rogue'?1:0));
 const bosses=new Set(['ratKing','direwolf','chief']);
 foes.sort((a,b)=>byRole(a,b)||Number(bosses.has(b.model))-Number(bosses.has(a.model)));
 const groups=party.map(p=>[p,foes.filter(e=>e.contact===p.id)]).filter(([,e])=>e.length);
 const engaged=new Set(groups.flatMap(([p,e])=>[p,...e]));
 const freeLeft=party.filter(u=>!engaged.has(u)),freeRight=foes.filter(u=>!engaged.has(u));
 function col(list,min,max,dir,spacing=0){
  const n=list.length;if(!n)return;
  const size=Math.min(n<2?331:n===2?279:n===3?218:590/n,(max-min)*1.27);
  list.forEach((u,i)=>{
   const y=n===1?655:n===2?[437,819][i]:n===3?[393,625,854][i]:(175+(i+1)*674/n);
   const h=Math.min((y-174)/u.scale,size*(n===1?1:1+i*.055));
   const curve=n===1?0:(i%2===1?1:-.34)*spacing;
   place(u,(min+max)/2+dir*curve,y,h,dir)
  })
 }
 function ranks(list,min,max,dir){
  if(!list.length)return;
  let lanes=Math.max(1,Math.ceil(list.length/3));
  const split=list.findIndex(u=>u.role==='back');
  if(split>0&&max-min>390)lanes=Math.max(lanes,2);
  const laneWidth=(max-min)/lanes;
  const parts=[];
  if(lanes===2&&split>0&&Math.max(split,list.length-split)<=4)parts.push(list.slice(0,split),list.slice(split));
  else for(let i=0;i<lanes;i++)parts.push(list.slice(Math.round(i*list.length/lanes),Math.round((i+1)*list.length/lanes)));
  parts.forEach((chunk,i)=>{
   const x=min+(dir===1?lanes-i-1:i)*laneWidth;
   col(chunk,x,x+laneWidth,dir,Math.min(60,laneWidth*.18));
  })
 }
 if(!groups.length){
  const lw=freeLeft.length>3?640:565;
  const rw=freeRight.length>7?795:freeRight.length>3?700:550;
  ranks(freeLeft,freeLeft.length===1?245:26,freeLeft.length===1?630:lw,1);
  ranks(freeRight,1600-rw,freeRight.length===1?1355:1575,-1);
  if(foes.length===7&&foes[0]?.model==='chief'&&foes.filter(v=>v.role==='back').length===3){
   const pos=[[938,536,263],[1153,371,197],[1202,641,209],[986,853,245]];
   foes.slice(0,4).forEach((u,i)=>place(u,...pos[i],-1));
   col(foes.slice(4),1295,1560,-1,38);
  }
  return snapshot;
 }
 // Dedicated contact blocks. Engagement is taken exclusively from real pairs,
 // never guessed from an enemy's intended target or an initiative index.
 const left=freeLeft.length?clamp(115+freeLeft.length*62,232,485):36;
 const right=freeRight.length?clamp(140+freeRight.length*60,258,555):36;
 ranks(freeLeft,12,left,1);ranks(freeRight,1600-right,1588,-1);
 const width=1600-left-right,n=groups.length,cols=Math.max(1,Math.min(n,n===3&&width>=1100?3:Math.round(Math.sqrt(n*width/670)))),rows=Math.ceil(n/cols);
 const height=680/rows;
 groups.forEach(([p,enemies],i)=>{
  const r=Math.floor(i/cols),num=Math.min(cols,n-r*cols),cw=width/num,xx=left+cw*(i%cols+.5),yy=184+(r+.5)*height;
  const count=enemies.length;
  const base=Math.min(304,cw/(count>2?2.56:1.81),height/(count>2?2.96:1.78));
  const shift=count>2?0:-base*.43,x=xx+shift,y=yy+base*.55;
  place(p,x,y,base,1);
  const dist=base*.79;
  enemies.forEach((e,j)=>{
   const [dx,dy]=count===1?[.9,0]:count===2?[.96,j===0?-.6:.57]:
    [[1,0],[0,-1.32],[-1,0],[0,1.33]][j]||[1.24,j%2?-.97:.95];
   const pin=e.phase==='pinned';
   place(e,x+(pin?.16:dx)*dist,y+(pin?.02:dy)*dist,base*(count===1?1:.90),dx<-.1?1:-1);
   if(pin)e.z=p.y+1;
  });
 });
 return snapshot;
}
w.GBFieldLayout={snapshot:env=>field(data(env)),field};
})(window);
