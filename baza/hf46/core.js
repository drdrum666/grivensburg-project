/* HF46. The GM runs the reducer over a single room transaction. Snapshot JSON
   preserves nulls and empty arrays on Realtime Database round trips. */
(function(g){
'use strict';
const D=g.GBDuel46,C=g.CombatRules,A=D.Arena||g.Arena;
const clone=x=>JSON.parse(JSON.stringify(x)),values=x=>Object.values(x||{}),j=JSON.stringify;
const scenarios={sc1_rats:'drains',sc2_king:'drains',sc3_wolves:'forest',sc4_alpha:'forest',sc5_bandits:'hall'};
const now=()=>C.songNow?.()||Date.now();
const state=t=>JSON.parse(t.snap);
const living=s=>values(s.u).filter(a=>a.hp>0&&!a.bad);
function note(room,id,text,at){
 const b=room.battle;b.actionLog??={};b.actionLog['-hf46-'+id]={text,type:'info',timestamp:at}
}
function cfg(room,opts){
 const b=room.battle,w=room.world,field=scenarios[b.scenarioId];
 const ids=opts.ids||Object.keys(room.players||{});
 const players=Object.fromEntries(ids.filter(k=>room.players?.[k]?.hp>0).map(k=>[k,room.players[k]]));
 return {field,players,enemies:room.enemies,items:opts.items||room.config?.items,seed:opts.seed,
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
 note(room,opts.id,'Расстановка отряда · выберите позиции и подтвердите готовность',opts.at);
 if(living(s).every(a=>t.ready[a.id]))start(room,t,s,opts.at,opts,opts);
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
function positions(s,id){
 return A.cells.filter(p=>A.X(p)<4&&A.Y(p)<(s.rows||7)&&!s.ob[p]&&!values(s.u).some(a=>a.hp>0&&a.id!==id&&a.p===p))
}
function require46(cond,msg){if(!cond)throw new Error(msg)}

function start(room,t,s,at,cmd,ctx){
 const ids=living(s).map(a=>a.id);
 const next=D.begin({...cfg(room,{items:ctx.items,ids,seed:t.seed,previous:t.previous?JSON.parse(t.previous):null}),positions:Object.fromEntries(ids.map(k=>[k,s.u[k].p]))});
 require46(ids.every(k=>next.u[k]?.hp>0),'Состав отряда изменился');
 t.phase='play';t.snap=j(next);t.start=t.snap;t.previous=null;t.ready=null;t.due=at+500;
 queue(room,next,t,cmd.id);
 note(room,cmd.id,'Бой начался · '+next.queue.map(q=>next.u[q.id].name).join(' → '),at);
}
function stageDice(room,t,s,need,at){
 const a=s.u[need.actor],def=need.kind==='defense',id=t.id+'-'+t.serial+'-'+need.index;
 require46(a,'Нет участника для броска');
 t.need={...need,id};t.phase='dice';t.due=at+480;
 const pair=t.mode==='2d10';
 room.battle.diceRoll={rollId:id,actionId:t.id+'-'+t.serial,phase:'rolling',source:a.bad?'gm':'client',kind:def?'DEF':'ATK',who:a.name,role:a.bad?'gm':'player',playerId:a.id,die:t.mode,count:pair?2:1,startedAt:at,updatedAt:at};
}
function action(room,t,s,cmd,at){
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
 t.serial++;t.pending={...(a==='faithMana'&&cmd.mana!=null?{mana:cmd.mana}:{}),action:a,target,confirmMove:!!cmd.confirmMove,actor:s.hero,rolls:[],id:cmd.id};
 return resume(room,t,s,at);
}
function resume(room,t,s,at){
 const p=t.pending,rolls=values(p.rolls);
 const r=D.step(clone(s),p.action,p.target,{rolls,mana:p.mana,confirmMove:p.confirmMove===true});
 require46(r,'Расчёт действия устарел');
 if(r.need){require46(r.need.index===rolls.length,'Порядок бросков нарушен');stageDice(room,t,s,r.need,at);return}
 const next=r.s,fx=r.fx,actor=room.players?.[p.actor];
 if(p.action==='trap'){
  const after=next.u[p.actor];
  require46(actor&&values(actor.inv).includes('trap')&&after.hidden&&after.p===fx.retreat&&
   after.p!==p.target&&next.traps.includes(p.target)&&after.trapCount===s.u[p.actor].trapCount-1&&
   !next.extra&&next.hero===p.actor,'Клетка для капкана недоступна')
 }
 const changed={};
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
 for(const id of Object.keys(changed)){const a=room.players[id];a.itemRevision=p.id;a.battleVitalsId=p.id}
 const rows=values(fx.events),name=s.u[p.actor]?.name||'',dst=typeof p.target==='string'&&s.u[p.target]?.name;
 const msg=rows.map(x=>x.txt||x.text||x.message||x.detail).filter(x=>typeof x==='string').join(' · ');
 const label=D.actions(s).find(q=>q.id===p.action)?.name||p.action;
 note(room,p.id,name+' · '+label+(dst?' → '+dst:'')+(msg?' · '+msg.slice(0,650):''),at);
 next.log=values(next.log).slice(-25);
 t.history??={};t.history['a'+t.serial]=j({diceMode:s.diceMode,before:s.revision,hero:s.hero,action:p.action,target:p.target,...(p.mana!=null?{mana:p.mana}:{}),confirmMove:p.confirmMove,rolls,dice:values(p.dice),fx,stamp:at,
   ...(t.corrected?{resumeFrom:s}:{})});
 t.corrected=null;
 t.event={id:p.id,before:t.snap,fx:j(fx),at};t.snap=j(next);t.phase='anim';t.pending=null;t.need=null;t.ack=null;
 t.due=at+(p.action==='pass'?1650:p.action==='trap'?2700:6600);t.min=at+900;t.watch=at+23000;t.watching=null;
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
function apply(room,cmd,ctx={}){
 const t=room?.battle?.hf46,at=ctx.at||now(),who=cmd.actor;
 require46(t&&t.id===cmd.bid&&room.world?.battleOpen&&t.no===(room.world.battleNo||0)&&t.scene===room.battle.scenarioId,'Бой изменился');
 require46(typeof cmd.id==='string'&&/^[A-Za-z0-9_-]{3,115}$/.test(cmd.id),'Неверный номер команды');
 const s=state(t),a=Object.hasOwn(s.u,who)?s.u[who]:null;
 require46(ctx.gm||a&&!a.bad&&who===ctx.pid&&room.players?.[who],'Чужой герой');
 if(cmd.kind==='preference'&&!ctx.gm){
  t.autoDef??={};t.autoDef[who]=cmd.on===true;return room
 }
 require46(cmd.rev===t.rev||t.phase==='deploy'&&cmd.seatRev===(t.seatRev?.[who]||0),'Экран изменился. Повторите выбор.');
 if(t.phase==='deploy'){
  require46(a&&!a.bad&&a.hp>0,'Выберите своего героя');
  t.seatRev??={};t.ready??={};
  if(cmd.kind==='place'){
    require46(positions(s,who).includes(cmd.cell),'Клетка занята');
    a.p=cmd.cell;t.ready[who]=false;t.snap=j(s)
  }else if(cmd.kind==='ready'){
    require46(cmd.cell===a.p,'Сначала выберите клетку');
    t.ready[who]=cmd.on===true;
  }else throw Error('Расстановка ещё не закончена');
  t.seatRev[who]=(t.seatRev[who]||0)+1;
  if(living(s).every(h=>t.ready[h.id]))start(room,t,s,at,cmd,ctx);
 }else if(cmd.kind==='tick'){
  require46(ctx.gm,'Ожидание ведущего');
  if(t.phase==='anim'&&at>=t.min&&(at>=(t.watching===t.event.id?t.watch:t.due)||t.ack===t.event.id)){
   t.phase=s.phaseOver?'ended':'play';t.due=at+380;t.ack=null;
   if(s.phaseOver){
     t.pending=null;t.need=null;t.watching=null;
     room.battle.queue=null;room.battle.awaitingRoll=null;
     room.battle.diceRoll=null;
   }
  }else if(t.phase==='cast'&&at>=t.due)resume(room,t,s,at);
  else throw Error('Идёт показ результата')
 }else if(t.phase==='dice'){
  require46(cmd.kind==='roll'&&cmd.needId===t.need.id&&t.need.actor===who,'Бросок уже принят или принадлежит другому участнику');
  const roll=C.parseRollInput(cmd.input,t.mode==='d20'?'d20':'d10');
  require46(roll,t.mode==='d20'?'Введите число 1–20':'Введите обе грани от 1 до 10 через пробел');
  const b=room.battle;
  require46(b.diceRoll?.rollId===t.need.id,'Устаревший запрос броска');
  b.diceRoll={...b.diceRoll,...roll,phase:'resolved',updatedAt:at};
  t.pending.rolls=values(t.pending.rolls);t.pending.rolls.push(roll.rawTotal);
  t.pending.dice=values(t.pending.dice);t.pending.dice.push({actor:who,kind:t.need.kind,faces:roll.faces,total:roll.rawTotal});
  // Replay the immutable tape to the next unsupplied die. This is a read-only
  // preview of exactly the same arithmetic resume() will eventually commit.
  const calculations=[];
  D.step(s,t.pending.action,t.pending.target,{rolls:t.pending.rolls,confirmMove:t.pending.confirmMove,
    onCalc:r=>{
      // Replaying the tape also emits earlier intercepts and defenses.
      if(r.actor!==who||r.kind!==t.need.kind||r.raw!==roll.rawTotal)return;
      if(t.need.target!=null&&t.need.target!==who&&r.target!==t.need.target)return;
      calculations.push(r)
    }});
  const calc=t.need.kind==='defense'?calculations.at(-1):calculations[0];
  t.last={who:a.name,actor:who,kind:t.need.kind,faces:roll.faces,total:roll.rawTotal,id:t.need.id,...(calc?{calc}:{})};
  note(room,cmd.id,a.name+' · '+(t.need.kind==='defense'?'защита':'атака')+' · '+roll.faces.join(' + ')+(roll.faces.length>1?' = '+roll.rawTotal:''),at);
  t.phase='cast';t.due=at+(['card','combo'].includes(t.rollFormat)?3000:1750);t.need=null
 }else{
  require46(t.phase==='play'&&who===s.hero&&a?.hp>0,'Сейчас другой ход');
  {
   require46(cmd.kind==='act','Неизвестная команда');
   const opt=D.actions(s).find(o=>o.id===cmd.action);
   require46(opt&&!opt.disabled&&(opt.kind==='self'?cmd.target==='self':opt.targets.includes(cmd.target)),opt?.disabled||'Цель недоступна');
   action(room,t,s,cmd,at)
  }
 }
 t.rev++;t.updated=at;
 return room
}
function record(t){
 return {build:'HF46.3 TEST',rules:'4.6',battle:t.id,scenario:t.scene,mode:t.mode,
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
  for(const key of ['hp','mp','resource','secondWindDay','tempHP']){
   if(a[key]===was[key])continue;
   if(previous?.u?.[a.id])previous.u[a.id][key]=a[key];
   if(key==='tempHP'){
    if(a.hasPrayer||p.resourcePools?.version===1)p.resourcePools={...p.resourcePools,version:1,hp:a.tempHP||0}
   }else p[key==='resource'&&['priest','mage'].includes(a.t)?'power':key]=a[key];
   p.battleVitalsId=edit.id
  }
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
g.GB46Core={gmAdjust46,open,apply,reconcile,positions,scenarios,living,state,now,record};
})(window);
