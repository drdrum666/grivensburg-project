/* HF46. The GM runs the reducer over a single room transaction. Snapshot JSON
   preserves nulls and empty arrays on Realtime Database round trips. */
(function(g){
'use strict';
const D=g.GBDuel46,C=g.CombatRules,A=D.Arena||g.Arena;
const clone=x=>JSON.parse(JSON.stringify(x)),values=x=>Object.values(x||{}),j=JSON.stringify;
const scenarios={sc1_rats:'drains',sc2_king:'drains',sc3_wolves:'forest',sc4_alpha:'forest',sc5_bandits:'hall'};
const now=()=>C.songNow?.()||Date.now();
const state=t=>JSON.parse(t.snap);
// Only the moving enemy can take these early hits. Store its original values
// once, so transaction retries and each successive roll replay the same tape.
// The room and the visible snapshot always have identical current HP.
function replayState46(t){
 const s=state(t),orig=t.pending?.beforeGuard46;
 if(orig){
  const u=s.u[orig.id];u.hp=orig.hp;
  if(orig.mark==null)delete u.mark;else u.mark=orig.mark;
 }
 return s
}
function publishGuard46(room,t,s,calc){
 const p=t.pending,u=s.u[p.actor],enemy=room.enemies?.[p.actor];
 if(!enemy||!u?.bad||calc.target!==u.id||!(calc.damage>0)||!Number.isFinite(calc.hpAfter))return;
 p.beforeGuard46??={id:u.id,hp:u.hp,shown:{},...(u.mark!=null?{mark:u.mark}:{})};
 p.beforeGuard46.shown[calc.actor]=true;
 const shown=state(t);
 shown.u[u.id].hp=enemy.currentHP=calc.hpAfter;
 if(calc.presence46!=null)shown.u[u.id].mark=calc.presence46;
 t.snap=j(shown)
}
const living=s=>values(s.u).filter(a=>a.hp>0&&!a.bad);
function describeRoll46(calc,verbose){
 const {raw,total,parts}=calc;
 const info=verbose?g.CombatPresentation?.rollInfo45?.(parts,raw,total):null;
 if(info)return [info.text,...info.more.map(x=>x.text)].join(' · ');
 return raw+(total==null||total===raw?'':' → '+total);
}
function impactLog46(rows,math,verbose){
 // Only use committed events. No die is rolled and no damage is recalculated for the log.
 const pending=math.slice();
 return rows.map(x=>{
   let txt=x.txt||x.text||x.message||x.detail||'';
   const values=[];
   function append(kind,actor,target,raw,total){
     if(raw==null)return;
     const i=pending.findIndex(q=>q.kind===kind&&q.actor===actor&&q.target===target&&q.raw===raw);
     const actual=i<0?{raw,total}:pending.splice(i,1)[0];
     const kindName=kind==='defense'?'защита ':x.type==='heal'?'лечение ':x.type==='song'?'песня ':'атака ';
     values.push(kindName+describeRoll46(actual,verbose))
   }
   append('attack',x.actor,x.target,x.roll,x.total);
   append('defense',x.target,x.actor,x.def,x.defTotal);
   if(verbose&&x.hit&&x.attackHP!=null)values.push('до защиты '+x.attackHP+' HP');
   if(verbose&&x.hpAfter!=null&&(x.amount<0||x.hit&&x.attackHP!=null)){
     txt=txt.replace(/ Осталось [\d.]+ HP\.$/,'');
     values.push('HP '+(x.hpAfter-x.amount)+' → '+x.hpAfter)
   }
   return [txt,...values].filter(Boolean).join(' · ')
 }).filter(Boolean).join(' · ')
}
function note(room,id,text,at,gmText){
 const b=room.battle;b.actionLog??={};b.actionLog['-hf46-'+id]={text,type:'info',timestamp:at,...(gmText&&text!==gmText?{gmText}:{})}
}
function cfg(room,opts){
 const b=room.battle,w=room.world,field=scenarios[b.scenarioId];
 const ids=opts.ids||Object.keys(room.players||{});
 const players=Object.fromEntries(ids.filter(k=>room.players?.[k]?.hp>0).map(k=>[k,room.players[k]]));
 return {field,players,club10:true,id:opts.id,layoutSeed:opts.layoutSeed,classic:opts.classic??room.settings?.classic===true,enemies:room.enemies,items:opts.items||room.config?.items,seed:opts.seed,
   title:opts.title,d:({easy:0,normal:1,hard:2})[b.difficulty]??1,mode:room.settings?.diceMode==='d10'?'2d10':'d20',
   isDark:!!b.isDark,allow:room.settings?.allow!==false,number:w.battleNo??0,day:w.day||1,round:b.round||1,stage:b.scenarioId==='sc4_alpha'?1:0,previous:opts.previous}
}
function open(room,opts){
 const b=room.battle,w=room.world;
 if(!w?.battleOpen||!scenarios[b?.scenarioId])return;
 if(opts.openingId&&w.battleRecovery?.active?.id!==opts.openingId)return;
 if(b.hf46?.id===opts.id)return room;
 const pause=w.battleRecovery?.wolfPause;
 if(b.scenarioId==='sc4_alpha'&&b.wolfContinuation){
   if(!pause||pause.abandoned||pause.id!==b.wolfContinuation||pause.number!==(w.battleNo??0)||
      pause.id!==w.battleRecovery.active?.fromWolves||w.storyChapter?.wolfLink!==pause.id||
      w.storyChapter.node!==24)return;
   opts={...opts,previous:JSON.parse(pause.snap)};
 }
 for(const [id,e] of Object.entries(room.enemies||{}))if(e&&Number(e.currentHP??e.hp)>0)room.enemies[id]=D.boostWolf(e);
 const spec=cfg(room,opts),s=D.begin(spec);
 for(const h of values(s.u))if(h.bad)room.enemies[h.id].name=h.name;
 const autoIds=opts.autoIds||[];
 const t={id:opts.id,rev:1,no:w.battleNo||0,seed:spec.seed,phase:'deploy',scene:b.scenarioId,mode:spec.mode,
  previous:opts.previous?j(opts.previous):null,ready:{},autoIds,seatRev:{},snap:j(s),created:opts.at,serial:0};
 for(const a of living(s))if(autoIds.includes(a.id))t.ready[a.id]=true;
 b.queue=null;b.queueScope=null;b.hf46=t;b.diceRoll=null;b.awaitingRoll=null;
 const active=w.battleRecovery?.active;
 if(active){active.setup=null;active.unitsReady=null}
 if(pause && b.wolfContinuation===pause.id){
    if(pause.autoDef)t.autoDef=pause.autoDef;
    w.battleRecovery.wolfPause=null;b.wolfContinuation=null;w.storyChapter.wolfLink=null;
    note(room,'wave-'+opts.id,'Вожак вступает в бой. Раунд '+s.round+'. Отряд продолжает без отдыха.',opts.at);
 }
 if(!s.glade?.continuation)note(room,opts.id,'Расстановка отряда · выберите позиции и подтвердите готовность',opts.at);
 if(s.glade?.continuation||living(s).every(a=>t.ready[a.id]))start(room,t,s,opts.at,opts,opts);
 return room
}
function queue(room,s,t,stamp){
 const b=room.battle; b.round=s.round;
 b.queue=s.phaseOver||!s.queue.length?null:s.queue.map((row,i)=>{
  const a=s.u[row.id];
  return {...row,name:a.name,init:a.init??0,...(a.bad?{}:{level:a.level}),type:a.bad?'enemy':'player',hf46:true,...(i?{}:{turnId:stamp,ownTurnId:stamp,turnRound:s.round,turnBattleNo:t.no})}
 });
 b.queueScope={battleNo:t.no,restoreId:room.world?.restoreId||''};
}
function emptyCells11(s,id){
 return A.cells.filter(p=>A.X(p)<4&&A.Y(p)<(s.rows||7)&&A.floor(s,p)&&!A.at(s,p).some(a=>a.id!==id))
}
// A free tile may seal the last path around a tree. Use the same test for highlighting
// and submitting. Do not mutate the displayed snapshot or draw another layout.
function positions(s,id){
 const cells=emptyCells11(s,id),v=s.glade,actor=s.u[id];
 if(!actor||!v||v.continuation||v.location==='sewer'||v.location==='manor')return cells;
 return cells.filter(p=>D.validateDeploy({...s,u:{...s.u,[id]:{...actor,p}}}).ok)
}
function require46(cond,msg){if(!cond)throw new Error(msg)}

function start(room,t,s,at,cmd,ctx){
 const ids=living(s).map(a=>a.id);
 const validation=D.validateDeploy(s);
 require46(validation.ok,validation.reason);
 const next=D.begin({...cfg(room,{id:t.id,items:ctx.items,ids,seed:t.seed,classic:s.cfg.classic,previous:t.previous?JSON.parse(t.previous):null}),
  club10:!!s.cfg.club10,glade:s.glade,legacyLayout:!s.glade,initial46:s.initial46,positions:Object.fromEntries(ids.map(k=>[k,s.u[k].p]))});
 require46(ids.every(k=>next.u[k]?.hp>0),'Состав отряда изменился');
 if(t.previous)D.sync(next,room.players,room.enemies);
 t.phase='ready';t.awaitStart=true;t.snap=j(next);t.start=t.snap;t.previous=null;t.ready=null;t.due=at+500;
 queue(room,next,t,cmd.id);
 note(room,cmd.id,'Отряд готов · '+next.queue.map(q=>next.u[q.id].name).join(' → '),at);
}
function stageDice(room,t,s,need,at){
 const a=s.u[need.actor],def=need.kind==='defense',id=t.id+'-'+t.pending.id+'-'+need.index;
 require46(a,'Нет участника для броска');
 const canCancel=!def&&!need.fortune&&!a.bad&&!s.reply&&!s.queue[0]?.bonusAttack&&need.actor===s.hero&&t.pending.actor===s.hero&&need.type!=='intercept'&&!need.index&&!values(t.pending.rolls).length;
 t.need={...need,id,canCancel};t.phase='dice';t.due=at+480;
 const pair=t.mode==='2d10';
 room.battle.diceRoll={rollId:id,actionId:t.id+'-'+t.serial,phase:'rolling',source:a.bad?'gm':'client',kind:def?'DEF':'ATK',who:a.name,role:a.bad?'gm':'player',playerId:a.id,die:t.mode,count:pair?2:1,startedAt:at,updatedAt:at};
}
function action(room,t,s,cmd,at,drink){
 const a=cmd.action,target=cmd.target;
 const v=D.plan(s,a,target);
 require46(v?.ok,v?.reason||'Действие недоступно');
 require46(!v.blocked||cmd.confirmMove===true,'Подтвердите смещение');
 if(a==='trap'){
   require46(s.u[s.hero]?.t==='rogue'&&s.u[s.hero].hidden&&s.extra,'Капкан ставится только из невидимости');
   require46(values(room.players?.[s.hero]?.inv).includes('trap'),'Капканов нет')
 }
 if(a==='faithMana'&&cmd.mana!=null){
  const caster=s.u[s.hero],max=C.faithManaOptions({...caster,power:caster.resource}).maxMana;
  require46(Number.isInteger(cmd.mana)&&cmd.mana>0&&cmd.mana<=max,'Неверное количество маны');
 }
 if(a==='double'&&cmd.secondTarget!=null)require46(v.secondTargets?.includes(cmd.secondTarget),'Вторая цель недоступна из позиции выстрела');
 if(a==='revive')require46(D.actions(s).find(x=>x.id==='revive')?.levels.includes(cmd.level)&&room.players?.[target]?.hp===0,'Проверьте цель, Веру и уровень воскрешения');
 t.last=null;t.announcement=null;t.preview=null;t.serial++;t.pending={...(drink?{drink}:{}),...(a==='revive'?{level:cmd.level}:{}),...(a==='double'&&cmd.secondTarget!=null?{secondTarget:cmd.secondTarget}:{}),...(a==='faithMana'&&cmd.mana!=null?{mana:cmd.mana}:{}),action:a,target,confirmMove:!!cmd.confirmMove,actor:s.hero,rolls:[],id:cmd.id};
 return resume(room,t,s,at);
}
// Only the host's accepted attack dice count as receipts, never a client command.
const paidGuards46=p=>values(p.dice).filter(d=>d.kind==='attack'&&d.actor!==p.actor).map(d=>d.actor);
function obsoleteShadow46(t){
 const n=t.phase==='announce'?t.announcement:t.phase==='dice'?t.need:null;
 if(n?.type!=='intercept'||!t.pending||n.target!==t.pending.actor)return false;
 const u=state(t).u,g=u[n.actor];
 return !!(g?.hidden&&g.t==='rogue'&&u[n.target]?.mark>0)
}
function resume(room,t,s,at){
 const p=t.pending,rolls=values(p.rolls);
 const math=[];
 const r=D.step(clone(s),p.action,p.target,{onCalc:q=>math.push(q),rolls,paidGuards46:paidGuards46(p),drink:p.drink,arcana:p.arcana,mana:p.mana,level:p.level,secondTarget:p.secondTarget,fortune:p.fortune,confirmMove:p.confirmMove===true});
 require46(r,'Расчёт действия устарел');
 if(r.need){require46(r.need.index===rolls.length,'Порядок бросков нарушен');if(r.need.kind==='attack'){
   t.phase='announce';t.announcement={...r.need,at};t.due=at+(r.need.type==='intercept'?2700:2000);t.need=null;
   room.battle.diceRoll=null;
   if(!s.u[r.need.actor]?.bad&&r.need.type!=='intercept')stageDice(room,t,s,r.need,at);
  }else {
   t.announcement=null;
   stageDice(room,t,s,r.need,at)
  }
  return}
 const next=r.s,fx=r.fx,actor=room.players?.[p.actor];
 if(p.action==='trap'){
  const after=next.u[p.actor];
  require46(actor&&values(actor.inv).includes('trap')&&after.hidden&&after.p===fx.retreat&&
   after.p!==p.target&&next.traps.includes(p.target)&&after.trapCount===s.u[p.actor].trapCount-1&&
   (s.mainSpent===p.actor ? !next.mainSpent&&after.extraRound===s.round : !next.extra&&next.hero===p.actor),'Клетка для капкана недоступна')
 }
 const changed={};
 if(p.action==='drink'){
   const inv=values(actor?.inv),ix=inv.indexOf(p.drink.key),facts=next.u[p.actor].facts;
   require46(ix>=0,'Напиток больше недоступен.');
   inv.splice(ix,1);actor.inv=inv;actor.drunk=facts.drunk;actor.hangoverAfterBattle=facts.hangoverAfterBattle??null;
   changed[p.actor]=true
 }
 for(const h of values(next.u).filter(x=>!x.bad)){
   const player=room.players?.[h.id],before=s.u[h.id];
   require46(player,'Участник покинул комнату');
   for(const [k,key] of [['trapCount','trap'],['pots','potion_hp'],['mpPots','potion_mp']]){
    const paid=(before[k]||0)-(h[k]||0),count=values(player.inv).filter(x=>x===key).length;
    require46(count>=paid,'Изменился запас предметов');h[k]=count-paid;
    if(paid>0)changed[h.id]=true
   }
 }
 D.sync(next,room.players,room.enemies);
 if(actor&&!s.queue[0]?.bonusAttack){
   if(next.mainSpent===p.actor||!next.reply&&p.action!=='wait'&&p.action!=='sneak'&&next.u[p.actor]?.turn>s.u[p.actor]?.turn)actor.mainActionRound=s.round;
   if(next.u[p.actor]?.extraRound===s.round)actor.extraActionRound=s.round
 }
 for(const id of Object.keys(changed)){const a=room.players[id];a.itemRevision=p.id;a.battleVitalsId=p.id}
 const rows=values(fx.events),name=s.u[p.actor]?.name||'',dst=typeof p.target==='string'&&s.u[p.target]?.name;
 const label=p.action==='drink'?'Выпить':D.actions(s).find(q=>q.id===p.action)?.name||p.action;
 const title=(rows.some(x=>x.type==='intercept')||fx.guards?.length?'Перехват · ':'')+name+' · '+label+(dst?' → '+dst:'');
 const impacts=fx.morale?rows.filter(e=>e.type!=='flee'):rows;
 const line=verbose=>[title,impactLog46(impacts,math,verbose)].filter(Boolean).join(' · ');
 const steps=fx.trail?.path||[],route=steps.length>1?' · '+(fx.blink?'Скачок ':'Маршрут ')+steps.map(k=>D.Arena.name(k)).join(' → '):'';
 const guards=values(fx.guards).map(x=>(s.u[x.id]?.name||'')+' · '+(x.glance?'удар из тени':'выход из контакта')+' '+(steps[x.step]!=null?D.Arena.name(steps[x.step]):'')).join(', ');
 note(room,p.id,line(false),at,line(true)+route+(guards?' · '+guards:''));
 for(const [idx,c] of (fx.morale||[]).entries()){
   const gm='Раунд '+c.round+' · проверка побега · '+c.roll+'/100 (1–'+c.threshold+' — побег) · '+c.txt;
   note(room,p.id+'-morale-'+idx,c.txt,at+1,gm)
 }
 for(const [idx,e] of rows.entries())if(e.type==='status'&&e.txt&&!e.faithKill&&!e.faithCost)note(room,p.id+'-eff'+idx,e.txt,at);

 next.log=values(next.log).slice(-25);
 t.history??={};t.history['a'+t.serial]=j({diceMode:s.diceMode,before:s.revision,hero:s.hero,action:p.action,target:p.target,...(p.drink?{drink:p.drink}:{}),...(p.arcana?{arcana:p.arcana}:{}),...(p.mana!=null?{mana:p.mana}:{}),
   ...(p.level!=null?{level:p.level}:{}),...(p.secondTarget!=null?{secondTarget:p.secondTarget}:{}),
   ...(p.fortune?{fortune:p.fortune}:{}),...(p.kept?{kept:p.kept}:{}),confirmMove:p.confirmMove,rolls,dice:values(p.dice),fx,stamp:at,
   ...(t.corrected?{resumeFrom:s}:{})});
 t.corrected=null;
 // Earlier damage is already reflected in event.before and a held attack pose.
 if(p.beforeGuard46)for(const e of rows)if(e.type==='intercept'&&e.target===p.actor&&p.beforeGuard46.shown[e.actor])e.shownHP46=true;
 t.announcement=null;t.preview=null;t.windup=null;t.event={id:p.id,before:t.snap,fx:j(fx),math:j(math),dice:j(values(p.dice)),at};t.snap=j(next);t.phase='anim';t.pending=null;t.need=null;t.ack=null;
 const escape11=fx.morale?.some(c=>c.fled);
 t.due=at+(escape11?10100:p.action==='pass'?1650:p.action==='trap'?2700:6600);t.min=at+(escape11?3550:900);t.watch=at+23000;t.watching=null;
 queue(room,next,t,p.id)
}
function reconcile(room,ctx){
 const t=room?.battle?.hf46;
 if(!t || !['deploy','play'].includes(t.phase)||!room.world?.battleOpen||room.battle.scenarioId!==t.scene)return;
 const old=state(t),next=D.reconcile(old,room.players,room.enemies,ctx.items);
 const autos=ctx.autoIds||[];
 const changed=j(values(t.autoIds))!==j(autos);
 if(old===next&&!changed)return;
 t.autoIds=autos;
 if(t.phase==='deploy'){
   t.ready??={};for(const id of autos)if(next.u[id])t.ready[id]=true;
 }else {
   queue(room,next,t,room.battle.queue?.[0]?.turnId||ctx.id);
   if(old!==next)t.corrected=true
 }
 if(t.phase==='deploy'&&living(next).length&&living(next).every(a=>t.ready[a.id]))start(room,t,next,ctx.at,{id:ctx.id},ctx);
 else t.snap=j(next);
 t.rev++;t.updated=ctx.at;
 return room
}
// Placement is scoped to this deployment. Other players' moves never
// invalidate the selected seat. Recheck occupancy on every transaction retry.
function moveSeat(t,s,cmd,who){
  const a=s.u[who];
  require46(a&&!a.bad&&a.hp>0,'Выберите своего героя');
  t.seatRev??={};t.ready??={};
  if(cmd.kind==='place'){
    require46(emptyCells11(s,who).includes(cmd.cell),'Клетка занята');
    a.p=cmd.cell;
    const validation=D.validateDeploy(s);
    require46(validation.ok,validation.reason);
    t.ready[who]=false;t.snap=j(s)
  }else if(cmd.kind==='ready'){
    require46(cmd.cell===a.p,'Сначала выберите клетку');
    t.ready[who]=cmd.on===true;
  }else throw Error('Расстановка ещё не закончена');
  t.seatRev[who]=(t.seatRev[who]||0)+1;

}
function place(t,cmd,ctx){
 require46(t&&t.id===cmd.bid&&t.phase==='deploy','Расстановка уже изменилась');
 require46(ctx.gm||cmd.actor===ctx.pid,'Выберите своего героя');
 require46(cmd.seatRev===(t.seatRev?.[cmd.actor]||0),'Позиция уже изменилась. Проверьте клетку.');
 const s=state(t);
 moveSeat(t,s,cmd,cmd.actor);
 // A delayed request left by an earlier build must not block this turn.
 if(t.inbox?.[cmd.actor])delete t.inbox[cmd.actor];
 t.rev++;t.updated=ctx.at;
 return t
}
function finishSeats(room,expected,ctx){
 const t=room?.battle?.hf46;
 if(!room?.world?.battleOpen||t?.id!==expected||t.phase!=='deploy'||t.no!==(room.world.battleNo||0)||t.scene!==room.battle.scenarioId)return;
 const s=state(t),party=living(s);
 if(!party.length||!party.every(a=>t.ready?.[a.id]))return;
 start(room,t,s,ctx.at,{id:ctx.id},ctx);
 t.rev++;t.updated=ctx.at;
 return room
}
function apply(room,cmd,ctx={}){
 const t=room?.battle?.hf46,at=ctx.at||now(),who=cmd.actor;
 require46(t&&t.id===cmd.bid&&room.world?.battleOpen&&t.no===(room.world.battleNo||0)&&t.scene===room.battle.scenarioId,'Бой изменился');
 require46(typeof cmd.id==='string'&&/^[A-Za-z0-9_-]{3,115}$/.test(cmd.id),'Неверный номер команды');
 const s=replayState46(t),a=Object.hasOwn(s.u,who)?s.u[who]:null;
 require46(ctx.gm||a&&!a.bad&&who===ctx.pid&&room.players?.[who],'Чужой герой');
 if(cmd.kind==='preference'&&!ctx.gm){
  t.autoDef??={};t.autoDef[who]=cmd.on===true;return room
 }
 require46(cmd.rev===t.rev||t.phase==='deploy'&&cmd.seatRev===(t.seatRev?.[who]||0),'Экран изменился. Повторите выбор.');
 if(obsoleteShadow46(t)&&(ctx.gm&&cmd.kind==='tick'||cmd.kind==='roll'&&t.need?.actor===who&&t.need.id===cmd.needId)){
  // Drop an unanswered HF46.21 prompt without spending a die.
  t.need=null;t.announcement=null;room.battle.diceRoll=null;resume(room,t,s,at)
 }else if(t.phase==='ready'){
  require46(ctx.gm&&cmd.kind==='launch','Дождитесь команды ведущего');
  t.phase='play';t.awaitStart=null;t.launched=at;t.due=at+2100;t.camera={uid:cmd.id,mode:'action'};
  note(room,cmd.id,'В бой!',at)
 }else if(t.phase==='announce'&&cmd.kind==='tick'){
  require46(ctx.gm&&at>=t.due,'Объявление атаки');
  stageDice(room,t,s,t.announcement,at);t.announcement=null
 }else if(t.phase==='deploy'){
  moveSeat(t,s,cmd,who);
  if(living(s).every(h=>t.ready[h.id]))start(room,t,s,at,cmd,ctx);
 }else if(cmd.kind==='tick'){
  require46(ctx.gm,'Ожидание ведущего');
  if(t.phase==='anim'&&at>=t.min&&(at>=(t.watching===t.event.id?t.watch:t.due)||t.ack===t.event.id)){
   t.phase=s.phaseOver?'ended':'play';t.due=at+(s.u[s.hero]?.bad&&t.last?.kind==='defense'?3000:380);t.ack=null;
   if(s.phaseOver){
     t.pending=null;t.need=null;t.watching=null;
     room.battle.queue=null;room.battle.awaitingRoll=null;
     room.battle.diceRoll=null;
   }
  }else if(t.phase==='cast'&&at>=t.due)resume(room,t,s,at);
  else throw Error('Идёт показ результата')
 }else if(t.phase==='dice'&&['cancelAim','cancelRoll'].includes(cmd.kind)){
  require46(t.need?.canCancel&&!t.need.fixed&&cmd.needId===t.need.id&&who===t.need.actor&&who===s.hero&&t.pending.actor===who&&!values(t.pending.rolls).length&&!t.need.fortune&&!a.bad,'Этот бросок уже начат.');
  t.phase='play';t.need=null;t.announcement=null;t.preview=null;t.pending=null;t.last=null;t.due=at+450;
  room.battle.diceRoll=null;room.battle.awaitingRoll=null;
 }else if(t.phase==='dice'){
  require46(cmd.kind==='roll'&&cmd.needId===t.need.id&&t.need.actor===who,'Бросок уже принят или принадлежит другому участнику');
  if(t.need.fixed)require46(!cmd.keep&&cmd.input===t.need.fixed.value&&(cmd.boost||'')===t.need.fixed.choice,'Подтвердите уже выпавший бросок');
  const prior=t.need.fortune===true,keep=prior&&cmd.keep===true;
  const roll=keep?{faces:values(t.need.firstFaces),rawTotal:t.need.first}:C.parseRollInput(cmd.input,t.mode==='d20'?'d20':'d10');
  require46(roll,t.mode==='d20'?'Введите число 1–20':'Введите обе грани от 1 до 10 через пробел');
  const b=room.battle;
  require46(b.diceRoll?.rollId===t.need.id,'Устаревший запрос броска');
  if(cmd.boost!=null){
   const p=t.pending;
   require46(!prior&&p?.actor===who&&who===s.hero&&!a.bad&&!s.reply&&!s.queue[0]?.bonusAttack&&
    t.need.kind==='attack'&&t.need.type!=='intercept'&&t.need.index===0&&!values(p.rolls).length,'Усиление недоступно для этого броска');
   if(a.t==='warrior'&&p.action==='attack'&&['power','spin'].includes(cmd.boost)){
    const id=cmd.boost,tar=id==='spin'?'self':p.target;
    const plan=D.plan(s,id,tar);
    require46(plan.ok&&(id!=='spin'||plan.victims.includes(p.target)),plan.reason||'Цель вне радиуса Вихря');
    const ask=D.step(s,id,tar,{confirmMove:p.confirmMove})?.need;
    require46(ask&&ask.actor===who&&ask.index===0&&ask.kind==='attack'&&ask.type===id,'Нельзя менять порядок перехватов');
    p.action=id;p.target=tar;t.need={...t.need,...ask}
   }else{
    require46(a.t==='mage'&&['fire','spark','ice','rain'].includes(p.action)&&['50','100','current'].includes(cmd.boost),'Недоступное усиление');
    const cost=cmd.boost==='current'?a.resource:Number(cmd.boost);
    const move=cost===a.resource?'empower':cost===50&&a.resource>50?'empower50':'';
    require46(cost>0&&cost<=a.resource&&D.actions(s).some(o=>o.id===move&&!o.disabled),'Недостаточно Арканы или дополнительное действие уже потрачено');
    p.arcana=move
   }
  }
  // A fortune choice has a separate id and revision. No partial roll reaches the
  // damage tape, and retries can never spend two charges for the same attack.
  const p=t.pending,world={battleNo:s.number},eligible=!a.bad&&who===s.hero&&!s.reply&&!s.queue[0]?.bonusAttack&&
   t.need.kind==='attack'&&t.need.type!=='intercept'&&!p.fortune?.spent&&
   ['attack','staff','shadow','hamstring','power','spin','double','fire','rain','ice','spark','heal','royal'].includes(p.action);
  const choice=eligible?C.startFortuneChoice(a.facts,world,prior?t.need.first:roll.rawTotal,true):null;
  if(!prior&&choice&&!values(t.autoIds).includes(who)){
   const id=t.need.id+'-fortune';
   t.need={...t.need,fixed:null,canCancel:false,fortune:true,id,first:roll.rawTotal,firstFaces:roll.faces};
   b.diceRoll={...b.diceRoll,rollId:id,updatedAt:at};
   t.rev++;t.updated=at;
   return room
  }
  if(prior){
   require46(choice,'Переброс уже использован');
   const accepted=C.acceptFortune(a.facts,world,keep?choice:C.rerollFortune(choice,roll.rawTotal),false,p.action==='double');
   const spent=accepted.fortuneCharges[choice.chargeId].spent===true;
   if(spent)p.fortune={...accepted.choice,spent,index:t.need.index,firstFaces:t.need.firstFaces};
   else p.kept={...p.kept,['i'+t.need.index]:t.need.first};
   note(room,cmd.id+'-fortune','Госпожа Удача · '+a.name+' · '+(keep?'оставлено '+t.need.first:'переброс '+t.need.first+' → '+roll.rawTotal),at)
  }
  b.diceRoll={...b.diceRoll,...roll,phase:'resolved',updatedAt:at};
  t.pending.rolls=values(t.pending.rolls);t.pending.rolls.push(roll.rawTotal);
  t.pending.dice=values(t.pending.dice);t.pending.dice.push({actor:who,kind:t.need.kind,faces:roll.faces,total:roll.rawTotal});
  // Replay the immutable tape to the next unsupplied die. This is a read-only
  // preview of exactly the same arithmetic resume() will eventually commit.
  const calculations=[];
  const previewResult=D.step(s,t.pending.action,t.pending.target,{rolls:t.pending.rolls,paidGuards46:paidGuards46(t.pending),arcana:t.pending.arcana,secondTarget:t.pending.secondTarget,fortune:t.pending.fortune,confirmMove:t.pending.confirmMove,
    onCalc:r=>{
      // Replaying the tape also emits earlier intercepts and defenses.
      if(r.actor!==who||r.kind!==t.need.kind||r.raw!==roll.rawTotal)return;
      if(t.need.target!=null&&t.need.target!==who&&r.target!==t.need.target)return;
      calculations.push(r)
    }});
  const calc=t.need.kind==='defense'?calculations.at(-1):calculations[0];
  t.last={at,type:t.need.type,target:t.need.target,who:a.name,actor:who,kind:t.need.kind,faces:roll.faces,total:roll.rawTotal,id:t.need.id,...(calc?{calc}:{})};
  const whoRoll=(t.need.type==='intercept'?'Перехват · ':'')+a.name+' · '+(t.need.kind==='defense'?'защита':['heal','royal'].includes(t.need.type)?'лечение':['song','march','inspiring'].includes(t.need.type)?'песня':'атака')+' · ';
  const faces=roll.faces.length>1?roll.faces.join(' + ')+' = ':'';
  const cut46=t.need.type==='intercept'&&a.t==='rogue'&&!a.bad&&calc?.type==='intercept'&&calc.damage>0;
  const impact46=cut46?' · '+s.u[calc.target].name+' · осталось '+calc.hpAfter+' HP':'';
  const rollLine=whoRoll+faces+roll.rawTotal+impact46;
  note(room,cmd.id,rollLine,at,calc?whoRoll+faces+describeRoll46(calc,true)+impact46:rollLine);
  if(cut46&&previewResult?.need)publishGuard46(room,t,s,calc);
  if(t.need.kind!=="defense")t.windup=null;
  if(a.bad&&previewResult?.need?.kind==='defense'&&t.need.kind==='attack'&&t.pending.actor===a.id&&t.pending.target===previewResult.need.actor&&t.need.type!=='intercept'&&['attack','shoot','bite','power'].includes(t.pending.action)){
    const path=D.plan(s,t.pending.action,t.pending.target)?.trail?.path||[];
    t.windup={actor:a.id,target:t.pending.target,key:previewResult.need.crit?'boost':'bite',at,id:t.pending.id,steps:path.length};
  }
  t.announcement=null;t.phase='cast';t.due=at+(t.need.kind==='defense'?220:t.windup?1480+Math.min(1900,165*t.windup.steps):900);t.need=null;
  // On a killing or stopping cut there is no outstanding die. Commit the
  // entire action now, including death, victory, and the one final receipt.
  if(cut46&&previewResult?.s)resume(room,t,s,at)
 }else{
  require46(t.phase==='play'&&who===s.hero&&a?.hp>0,'Сейчас другой ход');
  {
   if(cmd.kind==='swapOffhand'){
    const player=room.players?.[who];
    require46(player&&!a.bad&&player.slots?.offhand===a.slots?.offhand&&values(player.inv).includes(cmd.key),'Проверьте снаряжение и сумку.');
    const next=D.swapOffhand(s,who,cmd.key,{items:ctx.items,useMain:cmd.useMain===true});
    require46(next,'Нужен ваш ход и свободное действие для смены предмета.');
    D.sync(next,room.players,room.enemies);
    require46(player.slots.offhand===cmd.key,'Предмет недоступен.');
    player.itemRevision=cmd.id;player.battleVitalsId=cmd.id;
    if(s.extra)player.extraActionRound=s.round;else player.mainActionRound=s.round;
    t.snap=j(next);t.corrected=true;t.preview=null;t.due=at+400;t.rev++;t.updated=at;
    queue(room,next,t,room.battle.queue?.[0]?.turnId||cmd.id);
    note(room,cmd.id,next.event,at);return room
   }
   require46(cmd.kind==='act','Неизвестная команда');
   if(cmd.action==='drink'){
    const player=room.players?.[who],key=cmd.key,it=typeof key==='string'&&ctx.items?.[key];
    require46(!a.bad&&player?.hp>0&&cmd.target==='self'&&it?.type==='consumable'&&it.effect==='booze'&&values(player.inv).includes(key),'Напиток больше недоступен.');
    require46(C.drunkStep(player)<C.DRUNK_MAX,'Больше не лезет — вы пьяны на 100%');
    require46(C.drunkStep(player)===C.drunkStep(a.facts)&&player.hangoverAfterBattle==a.facts.hangoverAfterBattle,'Состояние героя изменилось. Повторите выбор.');
    require46(cmd.useMain===!s.extra,'Подтвердите расход основного действия.');
    // Rebuild the payload from the host catalogue and the current turn only.
    action(room,t,s,cmd,at,{key,effect:it.effect,name:it.name,mood:it.mood||0,drunkSteps:it.drunkSteps||1,useMain:!s.extra})
   }else{
    const opt=D.actions(s).find(o=>o.id===cmd.action);
    require46(opt&&!opt.disabled&&(opt.kind==='self'?cmd.target==='self':opt.targets.includes(cmd.target)),opt?.disabled||'Цель недоступна');
    action(room,t,s,cmd,at)
   }
  }
 }
 t.rev++;t.updated=at;
 return room
}
function record(t){
 return {build:'HF46.21 TEST',rules:'4.6',battle:t.id,scenario:t.scene,mode:t.mode,
   initial:JSON.parse(t.start||t.snap),actions:Object.entries(t.history||{}).sort((a,b)=>+a[0].slice(1)-b[0].slice(1)).map(([,row])=>JSON.parse(row)),
   pending:t.pending||null,result:state(t)}
}
// GM-only Dashboard transaction. Never added to apply() or the Client inbox.
function gmAdjust46(room,edit){
 const b=room?.battle,t=b?.hf46;
 require46(t&&room.world?.battleOpen&&t.id===edit.bid&&t.no===(room.world.battleNo||0)&&t.scene===b.scenarioId,'Бой изменился.');
 require46(['deploy','play'].includes(t.phase)&&!t.pending,'Дождитесь окончания действия.');
 require46(['hp','mp','resource'].includes(edit.pool)&&Number.isFinite(edit.delta),'Неверная поправка');
 const old=state(t),deploy=t.phase==='deploy',ids=edit.actor?[edit.actor]:living(old).map(a=>a.id);
 const next=D.gmAdjust46(old,{...edit,ids,deploy});
 if(!next)return;
 const previous=t.previous?JSON.parse(t.previous):null;
 for(const a of values(next.u)){
  const was=old.u[a.id];
  if(a.bad){
   const e=room.enemies?.[a.id];if(!e)continue;
   if(a.hp!==was.hp)e.currentHP=a.hp;
   if(a.enraged&&!was.enraged){e.enraged=true;e.ballDropped=true}
   continue
  }
  const p=room.players?.[a.id];
  require46(p,'Состав отряда изменился.');
  for(const key of ['hp','mp','resource','secondWindDay','tempHP','tempMP']){
   if(a[key]===was[key])continue;
   if(previous?.u?.[a.id])previous.u[a.id][key]=a[key];
   if(key==='tempMP'){
    if(a.hasWisdom||p.resourcePools?.version===1)p.resourcePools={...p.resourcePools,version:1,mp:a.tempMP||0}
   }else if(key==='tempHP'){
    if(a.hasPrayer||p.resourcePools?.version===1)p.resourcePools={...p.resourcePools,version:1,hp:a.tempHP||0}
   }else p[key==='resource'&&['priest','mage'].includes(a.t)?'power':key]=a[key];
   p.battleVitalsId=edit.id
  }
 }
 if(next.adjustments?.length)t.adjustment={id:edit.id,at:edit.at,rows:next.adjustments};
 for(const row of next.adjustments||[]){
  const u=next.u[row.id],player=room.players?.[row.id];
  if(!player||u.bad||row.pool!=='hp'||row.before!==0||row.after<=0)continue;
  Object.assign(player,C.resurrectionCleanse(),{maxHP:u.max,healthyMaxHP:u.healthyMaxHP||u.max,battleVitalsId:edit.id});
 }
 if(previous)t.previous=j(previous);
 if(!deploy){
  queue(room,next,t,old.hero===next.hero&&b.queue?.[0]?.turnId||edit.id);
  t.corrected=true;
  if(next.phaseOver){
   t.phase='ended';b.diceRoll=null;b.awaitingRoll=null;t.need=null;t.watching=null;t.ack=null
  }
 }
 t.snap=j(next);t.preview=null;t.rev++;t.updated=edit.at;
 note(room,edit.id,next.event,edit.at);
 return room
}
// HF46: play the two short bard cues only after the GM has accepted the roll.
// The long background belongs to the existing GM music overlay, not this queue.
function onBardRoll(screen,play){
 const key='gb46:bard:'+screen;
 let seen=new Set();
 try{seen=new Set(JSON.parse(g.sessionStorage.getItem(key)||'[]'))}catch{}
 return ()=>{
  const t=g.GB46Room?.current,last=t?.last;
  if(last?.type!=='song'||!last.id||seen.has(last.id)||Math.abs(now()-last.at)>6000)return;
  const cast=t.phase==='cast',event=cast?t.pending:t.phase==='anim'?t.event:null;
  if(!event?.id||last.id!==t.id+'-'+event.id+'-0')return;
  // A slow receiver may see the animation before it sees the cast.
  const fx=cast?event:JSON.parse(event.fx);
  const spell=fx.action==='song'?'groovy_riff':fx.action==='march'?'funeral_march':'';
  if(!spell||fx.actor!==last.actor)return;
  const a=state(t).u[last.actor];
  if(a?.t!=='bard'||a.bad||!g.resolveSpellSound)return;
  seen.add(last.id);
  if(seen.size>12)seen.delete(seen.values().next().value);
  try{g.sessionStorage.setItem(key,JSON.stringify([...seen]))}catch{}
  const pick=(parseInt(event.id.slice(-6),36)||0)/36**6;
  const cue=g.resolveSpellSound(spell,a.facts?.race,a.facts?.gender,()=>pick);
  if(cue)play(last.actor,spell,cue)
 }
}
g.GB46Core={obsoleteShadow46,place,finishSeats,onBardRoll,gmAdjust46,open,apply,reconcile,positions,scenarios,living,state,now,record};
})(window);
