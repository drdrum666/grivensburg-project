/* Presentation receipts never change combat facts. A vanished viewer cannot stop a room. */
(function(w){
 'use strict';
 const LEASE=20000,MAX_WAIT=15000;let offset=0;
 const serverNow=()=>Date.now()+offset;
 function connectClock({db,ref,onValue}){return onValue(ref(db,'.info/serverTimeOffset'),snap=>{offset=Number(snap.val())||0;});}
 function live(v,now){return v?.visible===true && now-Number(v.at)<LEASE;}
 function needsReceipt(event){return ['result','sweep','vfx','enemy_skill','reinforcement'].includes(event?.type);}
 function createGate(viewerState,event,now=serverNow()){
  if(!needsReceipt(event))return null;
  // Prefer the oldest visible standalone display. Embedded previews only take over when needed.
  const screens=Object.entries(viewerState||{}).filter(([,v])=>live(v,now));
  if(!screens.length)return null;
  screens.sort(([,a],[,b])=>Number(!!b.standalone)-Number(!!a.standalone)
    || Number(a.since??a.at)-Number(b.since??b.at));
  return {at:now,primary:screens[0][0],viewers:Object.fromEntries(screens.map(([id])=>[id,true]))};
 }
 function append(stream,id,event,now=serverNow()){
  const sync=stream.presentationSync||{},gates={...sync.gates};
  for(const[k,g]of Object.entries(gates))if(now-Number(g.at)>MAX_WAIT)delete gates[k];
  if(!gates[id]){const gate=createGate(sync.viewers,event,now);if(gate)gates[id]=gate;}
  const viewers=Object.fromEntries(Object.entries(sync.viewers||{}).filter(([,v])=>now-Number(v.at)<60000));
  return {...stream,presentationSync:{...sync,viewers,gates}};
 }
 function blocked(sync,now=serverNow(),epoch){
  return Object.values(sync?.gates||{}).some(g=>{
   const age=now-Number(g.at);
   if(epoch!==undefined && !sameEpoch(g,epoch) || !(age<MAX_WAIT))return false;
   const ids=Object.keys(g.viewers||{}),main=sync.viewers?.[g.primary];
   if(g.primary && g.done?.[g.primary])return false;
   // A missing heartbeat or a hidden primary allows a visible backup to acknowledge.
   if(g.primary && live(main,now) && now-Number(main.at)<8000)return true;
   return !ids.some(id=>g.done?.[id]) && ids.some(id=>live(sync.viewers?.[id],now));
  });
 }
 function viewer({db,ref,update,runTransaction,room,visible,onError=()=>{}}){
  const id='v_'+Math.random().toString(36).slice(2)+Date.now().toString(36);let timer=null,connectedRoom='';
  function write(path,value){return update(ref(db,path),value).catch(onError);}
  let since=null;
  function pulse(){const r=room();if(!r)return;const on=visible(),at=serverNow();
   if(r!==connectedRoom||!on)since=null;
   connectedRoom=r;if(on)since??=at;
   return write('rooms/'+r+'/stream/presentationSync/viewers/'+id,{visible:on,at,since,standalone:w.parent===w});
  }
  function start(){if(timer)return;void pulse();timer=setInterval(()=>{if(visible())void pulse();},5000);}
  function done(eventId){if(!eventId||!connectedRoom)return;return runTransaction(ref(db,'rooms/'+connectedRoom+'/stream/presentationSync/gates/'+eventId),g=>g==null?null:g.viewers?.[id]&&!g.done?.[id]?{...g,done:{...g.done,[id]:true}}:undefined,{applyLocally:false}).catch(onError);}
  function stop(){clearInterval(timer);timer=null;if(connectedRoom)void write('rooms/'+connectedRoom+'/stream/presentationSync/viewers/'+id,{visible:false,at:serverNow()});}
  return {start,pulse,done,stop,id};
 }

 function sameEpoch(value,epoch){return value?.streamEpoch==null || value.streamEpoch===(epoch || '');}
 function publicationId(epoch,id){
  // All epoch producers use RTDB-safe opaque IDs. Escape a literal period in
  // imported values too. Keep the logical suffix (e.g. "-volley") intact.
  return encodeURIComponent(epoch || 'legacy').replace(/\./g,'%2E')+'~'+id;
 }
 // Projection state is monotonic. A delayed producer may finish just after a GM has
 // closed a card. All readers give the committed close priority over its projection.
 function visibleCards(cards){
  if(!cards?.pending)return cards || {};
  const stale=Object.keys(cards.pending).filter(id=>cards.closed?.[id] || !sameEpoch(cards.pending[id].event,cards.epoch));
  if(!stale.length)return cards;
  const pending={...cards.pending};for(const id of stale)delete pending[id];
  return {...cards,pending};
 }
 function eventPatch(event,gate,summary){
  const id=event.eventId,patch={['events/'+id]:event};
  if(event.type==='result'||event.type==='sweep'){
   const card={id,at:event.timestamp,event};
   if(summary)card.summary=summary(event);
   patch['resultCards/pending/'+id]=card;
  }
  if(gate){
   // A recovering sender must never replace a viewer's existing done marker.
   patch['presentationSync/gates/'+id+'/at']=gate.at;
   patch['presentationSync/gates/'+id+'/viewers']=gate.viewers;
   if(gate.primary)patch['presentationSync/gates/'+id+'/primary']=gate.primary;
   patch['presentationSync/gates/'+id+'/streamEpoch']=event.streamEpoch;
  }
  return patch;
 }
 async function publishEvent(io,event,keyed){
  const sourceId=event.eventId, epoch=io.epoch || '', id=keyed?publicationId(epoch,sourceId):sourceId;
  event={...event,eventId:id,streamEpoch:epoch,...(id!==sourceId?{sourceEventId:sourceId}:{})};
  if(!keyed){
   const gate=needsReceipt(event)?createGate(await io.viewers(),event):null;
   if(io.current())await io.write(eventPatch(event,gate,io.summary));
   return;
  }
  // The checkpoint is specific to this event. After publication only a boolean
  // remains until the battle reset. An interrupted reservation can be resumed.
  const path='publications/'+id;
  const delivered=async()=>Boolean(await io.delivered(id) || (id!==sourceId && await io.delivered(sourceId)));
  if(await delivered() || !io.current())return;
  if(!needsReceipt(event)){
   // Notifications without a card or barrier need only the one immutable child.
   await io.tx('events/'+id,old=>old==null && io.current()?event:undefined);
   return;
  }
  if(event.interceptNotice){
   const stamp=await io.tx('lastInterceptAt',last=>io.current()?Math.max(event.timestamp,(Number(last)||0)+1):undefined);
   if(!stamp.committed || !io.current())return;
   event={...event,timestamp:stamp.snapshot.val()};
  }
  const gate=createGate(await io.viewers(),event);
  const proposal={event,...(gate?{gate}:{})};
  if(!io.current())return;
  const claim=await io.tx(path,old=>old==null && io.current()?proposal:undefined);
  const record=claim.snapshot.val();
  if(!record?.event || !io.current())return;
  // In a concurrent retry the other tab may already have delivered the event.
  // Recovery uses the original roll, timestamp and audience in either tab.
  if(await delivered())return;
  if(!io.current())return;
  const patch=eventPatch(record.event,record.gate,io.summary);
  patch[path]=true;
  await io.write(patch);
  // If the winning publication was closed during a replay, drop its obsolete
  // pending row. The closed marker also hides it throughout the race.
  if(patch['resultCards/pending/'+id] && io.current() && await io.closed(id) && io.current()){
   await io.write({['resultCards/pending/'+id]:null});
  }
 }
 function interceptText(ev){
    const enemy=(ev.enemyName||'Враг')+(Number(ev.enemyNumber)>0?' №'+ev.enemyNumber:'');
    const goal=ev.targetName||'герой';
    const guards=Object.values(ev.interceptorNames||{}).filter(Boolean);
    const guard=ev.interceptorName||ev.byName||guards[0]||'Герой';
    const strikes=Object.values(ev.strikes||{}).filter(Boolean);
    const shadow=strikes.filter(x=>x.hit&&x.passesThrough).at(-1);
    if(ev.wolfOutcome)return ev.wolfOutcome;
    if(ev.stage==='revenge')return enemy+' идёт мстить. Цель — '+goal+'.';
    if(ev.stage==='start'||ev.stage==='attempt'){
        const names=ev.stage==='start'&&guards.length?guards.join(', '):guard;
        const approach=ev.revenge?enemy+' идёт мстить. Цель — '+goal:enemy+' идёт в атаку на героя '+goal;
        return approach+'. На перехват '+(ev.stage==='start'&&guards.length>1?'выходят ':'выходит ')+names+'.';
    }
    if(ev.stage==='miss')return guard+' промахнулся при перехвате врага «'+enemy+'»'+(ev.raw!=null?' (бросок '+ev.raw+')':'')+'. Цель атаки — '+goal+'.';
    if(ev.slain)return guard+' сразил врага «'+enemy+'» на перехвате. Атака на героя '+goal+' сорвана.';
    if(ev.stopped)return guard+' перехватил врага «'+enemy+'» на пути к герою '+goal+' и принял атаку на себя.';
    if(shadow)return shadow.name+' нанёс удар исподтишка. '+enemy+' продолжает атаку на героя '+goal+'.';
    return enemy+' прошёл через перехват и атакует героя '+goal+'.';
 }
 w.GrivensburgPresentationSync={interceptText,publishEvent,visibleCards,sameEpoch,publicationId,append,blocked,viewer,connectClock,needsReceipt,createGate,LEASE,MAX_WAIT};
})(window);
