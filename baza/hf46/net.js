(function(g){
'use strict';
const B=g.GB46Core,D=g.GBDuel46,C=g.CombatRules;
function uid(){return 'c'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,10)}
function rolled(mode){
 const r=C.rollDice(mode==='d20'?'d20':'d10');
 return r.dice?r.dice.join(' '):String(r.total)
}
function install(api){
 const {role,ref,db,onValue,set}=api,gm=role==='server',stream=role==='streamer';
 let roomId='',stop=null,live=null,seen='',busy=false,since=0,prevActor='',holdUntil=0,failed='',lastKey='';
 const formats=['card','line','combo'];
 let preferred='line';
 try{const v=localStorage.getItem('gb46:gmRollFormat');if(formats.includes(v))preferred=v}catch{}
 function syncFormat(){
   if(!gm)return;
   const current=active()&&live.rollFormat||preferred;
   for(const b of document.querySelectorAll('[data-roll-format]'))b.setAttribute('aria-pressed',String(b.dataset.rollFormat===current))
 }
 async function rollFormat(mode){
   if(!gm||!formats.includes(mode))return;
   const at=roomId,id=live?.id;
   if(active()){
    try{
     const stamp=uid();
     const applied=await api.tx(ref(db,path(at)),v=>v?.id===id?{...v,rollFormat:mode,rollFormatUid:stamp}:undefined,{applyLocally:false});
     if(!applied.committed||at!==roomId)return
    }catch(e){error(e);return}
   }
   preferred=mode;try{localStorage.setItem('gb46:gmRollFormat',mode)}catch{}
   syncFormat()
 }
 const path=id=>'rooms/'+id+'/battle/hf46';
 const getPid=()=>api.pid?.()||'';
 const view=GB46UI.create({role,pid:getPid,send,preview,rolled,autoDef:on=>send({kind:"preference",on}),auto:api.auto,close:api.close,volume:api.volume,seenEvent});
 const active=()=>!!live&&live.phase!=='ended';
 const error=e=>{console.error('HF46',e);view.notice(String(e.message||e).slice(0,170))};
 async function seenEvent(id,field){
  if(!stream||!roomId||live?.event?.id!==id||live.phase!=='anim'||document.hidden)return;
  const at=roomId;
  try{await api.tx(ref(db,path(at)),t=>t?.phase==='anim'&&t.event?.id===id&&t[field]!==id?{...t,[field]:id}:undefined,{applyLocally:false})}catch(e){console.warn('HF46 playback receipt',e)}
 }
 let recentBattle=null;
 function refresh(t){
  if(gm&&t?.id&&recentBattle?.battle!==t.id)recentBattle=null;
  if(gm&&t?.phase==='ended'&&!recentBattle)recentBattle=B.record(t);
  if(t?.preview&&t.preview.rev!==t.rev)t={...t,preview:null};
  const before=live;live=t;
  if(t?.id!==before?.id){since=0;holdUntil=0;failed='';seen=''}if(t&&before?.id!==t.id&&active())document.dispatchEvent(new Event('gb46:deploy'));
  document.documentElement.classList.toggle('hf46-on',active());
  const key=[t?.id,t?.rev,t?.updated,t?.phase,getPid(),stream?t?.preview?.target:'',t?.mode,t?.camera?.uid,t?.rollFormatUid,t?.autoDef?.[getPid()]].join('|');
  if(lastKey!==key){
   lastKey=key;
   view.update(t);
   syncFormat();
   document.dispatchEvent(new Event('gb46:refresh'));
   if(gm&&t?.phase==='ended'&&before?.phase!=='ended')setTimeout(()=>api.victory?.(),120)
  }
  if(t&&(before?.id!==t.id||before?.camera?.uid!==t.camera?.uid||before?.phase!==t.phase&&t.phase==='ended')){
   if(stream&&t.camera?.mode)view.root.querySelector('[data-mode="'+(t.camera.mode==='tactics'?'tactics':'action')+'"]')?.click();
   if(gm)api.onMode?.()
  }
  const r=t?.responses?.[getPid()];
  if(r?.id&&r.id!==seen){seen=r.id;if(r.error)view.notice(r.error)}
  if(gm)queueMicrotask(()=>pump().catch(error))
 }
 async function commit(input,pid){
  const at=B.now(),rid=roomId;let reason='',undo=null;
  const res=await api.roomTx(room=>{
   const t=room?.battle?.hf46;
   if(!t||t.id!==input.bid||rid!==roomId||pid&&t.inbox?.[pid]?.id!==input.id)return;
   let out;undo=null;
   try{out=B.apply(structuredClone(room),input,{at,gm:!pid,pid,items:api.items()});reason=''}
   catch(e){reason=e.message||'Операция отменена';if(!pid)return;out=room}
   if(input.kind==='act'&&!reason&&api.undo){
    const {players,enemies,battle}=room;
    undo=structuredClone({players,enemies,battle,actionId:input.id})
   }
   if(pid){
    const next=out.battle.hf46;delete next.inbox[pid];next.responses??={};
    next.responses[pid]={id:input.id,error:reason,at};
   }
   return out;
  },rid);
  if(res.committed&&undo&&rid===roomId)api.undo(undo,'Ход · '+(undo.players?.[input.actor]?.name||undo.enemies?.[input.actor]?.name||'участник'));
  if(!res.committed&&!pid)throw new Error(reason||'Ход уже изменился');
  return res.committed;
 }
 async function preview(target){
  const t=live,rid=roomId;
  if(!t||!rid||stream||t.phase!=='play')return;
  const s=B.state(t),actor=s.hero;
  if(!gm&&actor!==getPid()||target!=null&&!s.u[target])return;
  try{await api.tx(ref(db,path(rid)),v=>{
   if(v?.id!==t.id||v.rev!==t.rev||v.phase!=='play')return;
   return {...v,preview:target==null?null:{actor,target,rev:t.rev}}
  },{applyLocally:false})}catch(e){console.warn('HF46 preview',e)}
 }
 // Never queue a seat selection behind a full-room write. This operation
 // cannot start a turn, award XP, change a character or roll a die.
 async function selectSeat(cmd,rid,pid){
  const target=ref(db,path(rid));
  for(let retry=0;retry<5;retry++){
   if(rid!==roomId||live?.id!==cmd.bid||live.phase!=='deploy')return;
   try{
    let why='';
    const res=await api.tx(target,v=>{
     if(roomId!==rid||!v||v.id!==cmd.bid||v.phase!=='deploy')return;
     try{why='';return B.place(structuredClone(v),cmd,{gm,pid,at:B.now()})}
     catch(e){why=e.message;return}
    },{applyLocally:false});
    if(!res.committed&&rid===roomId&&live?.phase==='deploy'&&live.id===cmd.bid)
     view.notice(why||'Расстановка обновилась. Выберите свободную клетку.');
    return
   }catch(e){
    if(retry===4||!/set|maxretry|override|conflict/i.test(e?.message||e?.code))throw e;
    await new Promise(r=>setTimeout(r,70*(retry+1)))
   }
  }
 }
 async function send(msg){
  const t=live,rid=roomId,pid=getPid();
  if(!t||!rid||stream)return;
  let actor=gm?msg.actor:pid;
  const cmd={...msg,actor,bid:t.id,rev:t.rev,seatRev:t.seatRev?.[actor]||0,id:uid()};
  if(t.phase==='deploy'&&(cmd.kind==='place'||cmd.kind==='ready')){
   if(!actor)return;
   try{await selectSeat(cmd,rid,pid)}catch(e){error(e)}
   return
  }
  if(gm){if(busy){view.notice('Команда уже выполняется. Дождитесь подтверждения.');return}busy=true;try{await commit(cmd,null)}catch(e){error(e)}finally{busy=false}return}
  if(!pid)return;
  try{
   const result=await api.tx(ref(db,path(rid)),v=>{
    if(v?.id!==cmd.bid||v.inbox?.[pid]||(v.phase!=='deploy'&&v.rev!==cmd.rev))return;
    return {...v,inbox:{...v.inbox,[pid]:cmd}};
   },{applyLocally:false});
   if(!result.committed)view.notice('Проверьте текущее действие. Предыдущая команда ещё обрабатывается.')
  }catch(e){error(e)}
 }
 async function pump(){
  if(!gm||!live||busy||!roomId||holdUntil>Date.now())return;
  const t=live,at=B.now(),item=Object.entries(t.inbox||{}).find(([,c])=>c?.id);
  let cmd=null,who=null;
  if(t.phase==='deploy'){
   const party=B.living(B.state(t));
   if(party.length&&party.every(a=>t.ready?.[a.id])){
    busy=true;
    try{
     const ctx={at,id:uid(),items:api.items()};
     await api.roomTx(room=>B.finishSeats(room,t.id,ctx),roomId);
     failed=''
    }catch(e){
     holdUntil=Date.now()+750;
     if(failed!==e.message){failed=e.message;error(e)}
    }finally{busy=false}
    return
   }
  }
  if(!item&&api.roster&&['deploy','play'].includes(t.phase)&&at>=since){
   since=at+750;
   const fo=api.roster(),autoIds=api.autos();
   const s=B.state(t);
   if(fo.players&&fo.enemies&&(JSON.stringify(Object.values(t.autoIds||{}))!==JSON.stringify(autoIds)||
       D.reconcile(s,fo.players,fo.enemies,api.items())!==s)){
    busy=true;
    try{const result=await api.roomTx(room=>room?.battle?.hf46?.id===t.id?B.reconcile(room,{id:uid(),items:api.items(),autoIds,at}):undefined,roomId);
        if(result.committed)return}
    finally{busy=false}
   }
  }
  if(item){
   who=item[0];cmd=item[1];
   if(cmd.bid!==t.id){
    busy=true;
    try{
     await api.tx(ref(db,path(roomId)),v=>{
      if(v?.id!==t.id||v.inbox?.[who]?.id!==cmd.id)return;
      const inbox={...v.inbox};delete inbox[who];return {...v,inbox}
     },{applyLocally:false});
    }catch(e){
     if(!/maxretry|override|conflict/i.test(e?.message||e?.code))throw e;
     // A competing write won. The next pump checks the new snapshot.
    }finally{busy=false}
    return
   }
  }
  else if(!active())return;
  else if(t.phase==='anim'){
   if(at<t.min||(at<(t.watching===t.event?.id?t.watch:t.due)&&t.ack!==t.event?.id))return;
   cmd={kind:'tick'};
  }else if(at>=(t.due||0)){
   if(t.phase==='cast'||t.phase==='announce')cmd={kind:'tick'};
   else if(t.phase==='play'||t.phase==='dice'){
    const s=B.state(t),a=s.u[t.need?.actor||s.hero];
    const automatic=Object.values(t.autoIds||{}).includes(a?.id);
    const auto=t.camera?.mode==='tactics'?(api.auto?.()||{}):{attack:true,defense:true,intercept:true};
    if(t.phase==='play'&&(automatic||a?.bad&&auto.attack)){
     const action=D.ai(s);
     if(action)cmd={kind:'act',actor:a.id,...action,confirmMove:true}
    }else if(t.phase==='dice'&&(automatic||a?.bad&&(t.need.kind==='defense'?auto.defense:t.need.type==='intercept'?auto.intercept:auto.attack)||!a?.bad&&t.need.kind==='defense'&&t.autoDef?.[a?.id])){
     cmd={kind:'roll',actor:a.id,input:rolled(t.mode),needId:t.need.id}
    }
   }
  }
  if(!cmd)return;
  if(!item)cmd={...cmd,bid:t.id,rev:t.rev,id:uid()};
  busy=true;
  try{await commit(cmd,who);failed=''}
  catch(e){holdUntil=Date.now()+1200;if(failed!==e.message){failed=e.message;error(e)}}
  finally{busy=false}
 }
 function bind(){
  const id=api.room()||'';
  if(roomId!==id){
   stop?.();stop=null;recentBattle=null;roomId=id;seen='';refresh(null);
   if(id)stop=onValue(ref(db,path(id)),snap=>{if(id===roomId)refresh(snap.val())},error)
  }else if(getPid()!==prevActor){prevActor=getPid();refresh(live)}
  if(stream)view.volume?.(api.volume?.());if(gm)pump().catch(error);
 }
 async function open(openingId,previous=null){
  bind();
  const rid=roomId,seed=(Math.random()*4294967295)>>>0;
  const opts={id:uid(),openingId,seed,at:B.now(),autoIds:api.autos(),items:api.items(),previous};
  const tx=await api.roomTx(room=>{
    if(!room||rid!==roomId)return;
    const out=B.open(room,opts);
    if(out?.battle?.hf46)out.battle.hf46.rollFormat=preferred;
    return out
  },rid);
  if(!tx.committed)throw Error('Состав боя изменился. Проверьте подключение ведущего.');
  refresh(tx.snapshot.val().battle.hf46)
 }
 function exportLog(){
  if(!live)return;
  const t=live,record=B.record(t);
  const link=document.createElement('a');link.download='Grivensburg_Battle_'+t.id+'.json';link.href=URL.createObjectURL(new Blob([JSON.stringify(record,null,2)],{type:'application/json'}));link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000)
 }
 // Commands from the desktop controls use the very same actor and pending roll as the panel.
 function control(kind){
  if(!gm||!active())return;
  const s=B.state(live),a=s.u[live.need?.actor||s.hero];
  if(!a?.bad)return view.notice('Сейчас ход героя');
  if(live.phase==='play'&&kind==='attack'){
   const ai=D.ai(s);
   if(ai)return send({kind:'act',actor:a.id,...ai,confirmMove:true})
  }
  if(live.phase==='dice'&&live.need.kind===kind)return send({kind:'roll',actor:a.id,needId:live.need.id,input:rolled(live.mode)});
  if(live.phase==='dice')view.notice(live.need.kind==='defense'?'Нажмите «Защита врага»':'Нажмите «Атака врага»');
  else if(live.phase==='play')view.notice('Нажмите «Атака врага»')
 }
 async function camera(mode){
  if(!gm||!active()||!['action','tactics'].includes(mode))return;
  const id=live.id,at=roomId,stamp=uid();
  try{await api.tx(ref(db,path(at)),v=>v?.id===id&&v.phase!=='ended'?{...v,camera:{uid:stamp,mode}}:undefined,{applyLocally:false})}catch(e){error(e)}
 }
 async function diceMode(mode){
  if(!gm||!active()||!['d20','d10'].includes(mode))return;
  const id=live.id,at=roomId;
  const tx=await api.roomTx(room=>{
   const t=room?.battle?.hf46;
   if(t?.id!==id||at!==roomId||!['play','deploy'].includes(t.phase))return;
   t.mode=mode==='d10'?'2d10':'d20';(room.settings??={}).diceMode=mode;
   const s=B.state(t);s.diceMode=t.mode;t.snap=JSON.stringify(s);
   return room;
  },at);
  if(!tx.committed)view.notice('Дождитесь завершения текущего действия.')
 }
 g.GB46Room={active,send,preview,rolled,rollFormat,syncFormat,control,camera,diceMode,open,refresh,view,exportLog,lastRecord:()=>recentBattle,get current(){return live},show:()=>view.expand()};
 if(!stream){g.GB46CanTrap=()=>view.canTrap();g.GB46UseTrap=()=>view.trap()}
 syncFormat();bind();setInterval(bind,gm?220:500);
}
g.GB46Net={install,rolled};
})(window)
