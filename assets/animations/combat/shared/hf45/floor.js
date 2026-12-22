// Convert an already settled HF45 action to a spectator receipt for the original
// HF44 player. No dice, AI, damage or tactical position changes belong here.
function buildEvent(part,getBoard,snap,camera,id){
 const {before,after,fx}=part,k=fx.action,src=before.u[fx.actor],actor=getBoard(fx.actor);
 if(!actor||!src||fx.interrupted||['stride','retreat','climb','descend','trap','pass'].includes(k))return null;
 const guard=k==='intercept',leap=k==='jump'&&fx.events.some(e=>e.type==='jump');
 const strike=({archer:'arrow',bowman:'arrow',mage:'bolt',bard:'bard',rogue:'shadow',direwolf:'claw',wolf:'claw',rat:'claw',ratKing:'claw'})[src.t]||'strike';
 const effect=({
   attack:strike,staff:'pbolt',intercept:src.t==='rogue'?'shadow':src.bad?strike:'strike',
   jump:leap?'wolfLeap':'wolfMaul',roar:'shout',howl:'howl',
   shadow:'shadow',block:'guard',charge:'cry',aggro:'cry',power:'strike',spin:'sweep',
   ice:'ice',spark:'fire',fire:'fireball',empower:'manaCloud',prayer:'prayerStrength',
   heal:'heal',potion:'potion',double:'double',mark:'mark',song:'bardRiff'
 })[k];
 if(!effect)return null;
 const ability=({power:'power_strike',mark:'hunter_mark',prayer:'god_strength',charge:'mass_aggro',
   aggro:'mass_aggro',intercept:'intercept',ice:'ice_arrow',spark:'fire_arrow'})[k]||'attack';
 const items=fx.events.filter(e=>e.actor===fx.actor&&
   (e.type==='status'?['prayer','mark','block','empower'].includes(k)&&!e.passive&&e.amount===0:
    !['wait','move','trap'].includes(e.type)));
 if(!items.length)return null;
 // HF44 keys the camera and first impact off the first enemy. Keep the other
 // targets, including a friendly casualty of the same spin, in the shot.
 if(k==='spin'){
   const lead=items.findIndex(e=>before.u[e.target]?.bad);
   if(lead>0)items.unshift(items.splice(lead,1)[0])
 }
 const proc=fx.events.find(e=>e.passive),passive=({
   'Адский флекс':'hell_flex','Признак мастерства':'mastery_sign','Непробиваемый':'impenetrable',
   'Тактическое превосходство':'tactical_superiority','Рваная рана':'riven_wound',
   'Истинная вера':'true_faith','Второе дыхание':'second'
 })[proc?.passive]||false;
 const healing=k==='heal'||k==='potion',prev=new Map(),targets=[],rows=[];
 for(const e of items){
   const v=getBoard(e.target),u=before.u[e.target];if(!v||!u)return null;
   const hpBefore=prev.get(e.target)??u.hp,change=e.amount||0;
   let hpAfter=Math.max(0,hpBefore+change);
   if(!hpAfter&&passive==='second'&&proc.target===e.target)hpAfter=after.u[e.target].hp;
   prev.set(e.target,hpAfter);
   const outcome=e.hit===false?'miss':e.defense==='block'?'block':['dodge','parry','half'].includes(e.defense)?'partial':'hit';
   const label=({miss:'Промах',block:'Блок',partial:'Урон снижен'})[outcome]||(healing?'Исцеление':e.crit?'Крит':change<0?'Попадание':'Успех');
   targets.push({id:v.gbID,outcome,damage:Math.max(0,-change),value:Math.max(0,change),hpBefore,hpAfter,critical:!!e.crit});
   rows.push({raw:e.roll,total:e.total??e.roll,label,outcome,critical:!!e.crit})
 }
 const first=items[0],same=first.target===fx.actor,crit=items.some(e=>e.crit);
 const count=k==='spin'?'Целей ×'+targets.length:['charge','aggro'].includes(k)?'Целей ×'+(fx.victims?.length||0):'';
 const verdict=k==='spin'?'Вихрь':guard&&first.hit?(first.glance?'Удар из тумана':'Перехват'):k==='double'&&targets.length>1?
   'Попаданий '+targets.filter(t=>t.damage>0).length+' / '+targets.length:rows[0].label;
 return {
   movementId:id,ability,placed44:{lanes:true,guard,camera:camera&&!first.glance,glance:!!first.glance},gbPinned:k==='jump'&&!!after.u[fx.actor]?.pinnedTo,
   raw:first.roll,total:first.total??first.roll,who:src.name,targetName:count||(same?'':before.u[first.target].name),verdict,rows,proc:passive,
   empowered:k==='fire'?src.charged||0:0,
   presentation:{actor:actor.gbID,actorHidden:!!src.hidden,fx:effect,critical:crit,healing,targets}
 }
}

// HF45 rules own every coordinate and outcome. This frame contains the original HF44
// V17 canvas, effects, focus/return lens, cels, equipment and animated queue.
window.floor44=(()=>{
 let state=null,epoch=0,model=null,snapshot,bridge=null,walk=null,tempo=1,visualTime=0,serial44=0,err=null;
 const cam=()=>({x:65,y:94,z:.919});
 const idFor=u=>(u.bad?'enemy:':'player:')+u.id;
 const local=id=>state?.u[id]&&gbSlots.get(idFor(state.u[id]));
 const find=id=>board[local(id)];
 const source=k=>board[k]?.gbID?.split(':').slice(1).join(':');
 function makeSnap(st){
  const units={};
  for(const a of Object.values(st.u)){
   let k=idFor(a),t=a.t,fear=Object.values(st.u).some(o=>o.howled&&o.hp>0),slots=({warrior:{mainhand:'rusty_sword',offhand:'wooden_shield'},priest:{mainhand:'staff'},mage:{mainhand:'staff'},archer:{mainhand:'short_bow'},rogue:{mainhand:'hunting_knife',offhand:'hunting_knife'}})[t]||{};
   const effects=[];
   function give(key,value,tip,bad=true){if(value)effects.push({id:key,counter:typeof value==='number'?value:0,tip,name:tip,kind:bad?'debuff':'buff'})}
   give('hunterMark',a.hunted,'Метка охотника');give('frostbite',a.frozen,'Приморозка');give('burn',a.burn,'Горение');give('shield',a.guard,'Глухая оборона',false);
   give('disorientation',a.stun,'Адский флекс');give('presence',a.mark,'Присутствие');give('stealth',a.hidden,'Скрытность',false);
   give('taunt',a.forced,'Агр');give('wolf_grip',a.pinned,'Захват');give('riven_wound_bleed',a.bleed,'Рваная рана');
   give('song',a.song,'Качевый риф',false);give('god_protection',a.armor,'Божья защита',false);
   give('fury',a.fury,'Ярость',false);give('fear',!a.bad&&fear,'Вой');
   units[k]={id:k,cls:t,model:a.bad?t:gbDefaultHero[t],enemy:a.bad,record:{slots,resource:a.resource||0,power:a.resource||0,enraged:a.enraged,defending:a.guard},
    name:a.name,role:a.isRanged||t==='bowman'?'back':'front',hp:a.hp,maxHP:a.max,mp:a.mp,maxMP:a.maxMP,init:a.init,resourceMax:a.maxResource,attack:a.atk,
    phase:a.pinnedTo?'pinned':undefined,contact:a.pinnedTo?idFor(st.u[a.pinnedTo]):undefined,number:a.bad&&!a.isBoss?Number(a.name.match(/\d+$/)?.[0]):undefined,effects};
  }
  return {units,fieldKey:'battle-'+epoch,battleNo:epoch,open:false,round:st.round,deferContacts:true,
   queue:st.queue.map(e=>({...e,id:idFor(st.u[e.id]),turnId:st.round+'-'+e.id+'-'+Number(!!e.bonusAttack)}))};
 }
 // The drawn feet, including the lower fighter's lateral offset, are the
 // anchors for attacks. When exactly aligned, use opposite profiles in depth.
 function face42(a,b){
  if(!a||!b||a===b)return;
  const dx=b.x-a.x,dy=b.y-a.y;
  if(Math.abs(dx)>(state?.cfg?.encircle&&Math.abs(dy)>30?21:.25))a.dir=Math.sign(dx);
  else if(Math.abs(dy)>.25)a.dir=-Math.sign(dy)
 }
 function park(st){
  state=st;snapshot=makeSnap(st);gbSync(snapshot);
  for(const u of Object.values(st.u)){
   const a=find(u.id),p=bridge.pos(st,u.p,u),base=u.bad?u.t+'_idle':heroes[a.id];
   const h=bridge.scale(st,u.p,u)*(HEIGHT[base]||110)/110;
   Object.assign(a,p,{h,link:'',target:'',nextTo:'',attempt:!!u.used,gbTargetName:'',gbIntent:false,guard:u.guard||0,smoke:!!u.hidden,main:u.resource||0,mainCap:u.maxResource||0});
   if(!u.bad)a.power=u.resource||0;
   if(u.t==='warrior')a.rage=u.resource||0;
   if(u.t==='direwolf')a.hunt=!!u.enraged;
   if(u.burn)a.burnKind='whole';
   if(a.dead&&a.remains)Object.assign(a.remains,p);
   if(!a.dead)delete a.remains;
   a.gbEffects=a.gbEffects.filter(e=>e.id!=='stealth');
   formation[a.id]=[a.x,a.y,h]
  }
  for(const u of Object.values(st.u)){
   const a=find(u.id),b=find(u.contact);
   if(u.pinnedTo&&find(u.pinnedTo)){
    const v=find(u.pinnedTo);a.pin=v.id;a.link=v.id;v.pinnedBy=a.id;v.link=a.id;v.status.grip=1;
    a.x=v.x+(v.x>1280?-1:1)*v.h*.21;a.y=v.y;a.dir=v.x>1280?1:-1;
   }else if(b&&!b.dead&&!a.dead&&!u.pinned){a.link=b.id;b.link||=a.id;face42(a,b)}
  }
  // Some intercepts create a one-sided contact. A contact takes precedence
  // over a passive incoming link. Stealth itself never creates a visible link.
  for(const u of Object.values(st.u)){
   if(!u.hp||u.pinned||u.pinnedTo)continue;
   const a=find(u.id);
   if(!u.contact&&a.link&&!u.hidden)face42(a,board[a.link]);
   if(u.t==='rogue'&&u.hidden){
    const near=v=>v?.bad&&v.hp>0&&Math.abs(u.p%11-v.p%11)+Math.abs(Math.floor(u.p/11)-Math.floor(v.p/11))===1;
    const last=st.u[source(a.lastShadow)];
    const victim=near(last)?last:Object.values(st.u).find(v=>v.mark&&near(v));
    if(victim)face42(a,find(victim.id))
   }
  }
  selected=chosen=hover='';dirty=true
 }
 const settings=()=>({volume:.68,muted:!model?.sound,tv:false});
 const pause=ms=>new Promise(r=>setTimeout(r,ms));
 async function reset(st,support){
  err=null;let ticket=++epoch;bridge=support;state=st;model=null;walk=null;gbCancel(true);gbAdaptive=false;gbSlowFrames=0;dtCarry=0;
  snapshot=makeSnap(st);GBViewer.sync(snapshot,settings());
  for(let n=0;!GBViewer.ready&&n<1250;n++){if(ticket!==epoch)return;if(err)throw Error(err);await pause(16)}
  if(ticket!==epoch)return;if(!GBViewer.ready)throw Error('Поле не загрузилось');
  const keys=['gaze','warDuck',...bridge.tracks(st)];
  if(st.u.mage)for(let i=1;i<=4;i++)keys.push(heroes.mage+'_'+i);
  
  
  await Promise.all(keys.filter(k=>media45['b_'+k]).map(k=>{pinned.add(k);return fetchArt(k)}));
  if(ticket===epoch){park(st);tick(performance.now())}
 }
 function runningUnit(o,a){
   const f=walk.dist/188,t=f%1;
   o.lift=7*Math.sin(t*PI)**2;
   let key=a.type==='warrior'?warriorCell(a,t<.22?'blade01':t<.52?'blade02':t<.8?'blade03':'blade02'):a.bad?enemyPose(a,a.type==='chief'?'run':'run'+(1+Math.floor(f*4)%4)):idle(a);
   if(art[key])o.key=key;
   if(beastType(a.type)){gallop(o,a,t,198);if(!art[o.key])o.key=idle(a)}
   else if(!a.bad&&a.type!=='warrior')o.lean=o.dir*(.09+.035*Math.sin(t*2*PI));
   o.box=coords(o);if(casterGear[o.id])gearBeat(o,null,0);return o
 }
 function travel(q){
  const a=find(q.fx.actor),b=bridge.walk(q);
  if(!a||!b)return;
  // Floor perspective changes X even on a purely vertical step. Use the
  // actual segment of the route instead of the previous frame's pixel delta.
  const path=q.fx.trail.path,last=path.length-1;
  const t=q.t,phase=.51*t+.49*t*t*(3-2*t);
  const j=Math.min(last-1,Math.floor(phase*last)),goal=find(q.goal);
  const dx=path[j+1]%11-path[j]%11;
  if(b.shadow){
   // Turn at the hidden midpoint, before the silhouette reappears.
   if(t>=.49&&goal&&goal.bad!==a.bad){
    const who=q.after.u[q.fx.actor],p=bridge.pos(q.after,who.p,who);
    const end={x:p.x,y:p.y,dir:a.dir};face42(end,goal);a.dir=end.dir
   }
  }else if(dx)a.dir=Math.sign(dx);
  a.x=b.x;a.y=b.y;walk={id:a.id,dist:b.dist,shadow:b.shadow,t:q.t,x:b.x,y:b.y};
  const r=q.before.u.rogue;
  if(a.bad&&r?.hidden&&path.includes(r.p)){
   const fog=find(r.id);
   if(fog){
    const dist=Math.hypot((b.x-fog.x)/140,(b.y-fog.y)/80);
    walk.shadeId=fog.id;walk.fade=.03+.57*clamp((dist-.05)/.83)
   }
  }
  for(const [id,p] of b.others){const u=find(id);if(u){u.x=p.x;u.y=p.y}}
  dirty=true
 }
 function align(part,m){
  model=m;walk=null;settledRoll=null;scene=null;finished=false;park(part.before);
  const a=find(part.fx.actor),b=find(part.fx.target);
  if(a&&b&&a!==b&&!part.fx.interrupted){
   face42(a,b);
   // Keep the defender looking at their own opponent on a hidden strike.
   if(a.bad!==b.bad&&!part.before.u[part.fx.actor].hidden&&!b.pin&&!b.pinnedBy)face42(b,a)
  }
  if(part.fx.action==='stride')travel(part);
  config(m)
 }
 let peek42;
 function config(m){
  model=m;peek42=null;
  if(m&&state&&!m.cell&&!m.anim&&m.hover!=null){
   const pick=Object.values(state.u).find(v=>v.p===m.hover&&v.hp>0&&!v.pinnedTo);
   if(pick)peek42=find(pick.id)
  }
  if(!m)return;
  tempo=m.rate;visibleHud=m.hud;
  const L=m.lens;Object.assign(lens,{in:100*L.inn,out:100*L.out,width:100*L.zoom,shake:100*L.shake});
  if(mute===m.sound)gbSound(settings());
 }
 function run(part,m,notify){
  align(part,m);
  if(part.fx.action==='rain'){
   const a=find(part.fx.actor),center=bridge.pos(part.before,part.fx.target);
   if(a)face42(a,center);
   for(const id of part.fx.victims){
    const u=part.after.u[id];
    if(!u.bad&&!u.hp){const k=floorKey(local(u.id));if(media45['b_'+k]){pinned.add(k);fetchArt(k).catch(console.error)}}
   }
   return null
  }
  const id='move-'+epoch+'-'+(++serial44);
  const event=buildEvent(part,find,snapshot,m.camera,id);
  if(!event)return null;
  const k=part.fx.actor,b=part.fx.target,a=find(k),v=find(b);
  if(part.fx.action==='intercept'&&v&&m.eyes&&!part.fx.events[0]?.glance){
    let dest=find(part.goal)?.gbID||'';
    GBViewer.eyes({stage:'attempt',movementId:id,playerMove:a.bad,interceptorId:a.gbID,enemyId:v.gbID,runnerId:v.gbID,guardId:a.gbID,targetId:dest},snapshot)
  }
  if(event.gbPinned)snapshot.units[event.presentation.actor].phase='pinned';
  return GBViewer.play(event,snapshot,notify)
 }
 let dtCarry=0;
 function step(m,delta,redraw){
  if(!gbBound||!bridge)return;
  const p=m.anim;config(m);
  if(!p&&state!==m.s){walk=null;scene=null;park(m.s)}
  if(!p&&walk){walk=null;park(m.s)}
  if(p?.fx.action==='stride')travel(p);
  const now=performance.now();
  if(redraw||p&&!p.native)dirty=true;
  if(gbEyesShot||gbExtras.length)dirty=true;
  rate=tempo;
  visualTime+=delta*rate;
  if(!delta){stamp=now;dtCarry=0;if(playing||m.paused)return}
  if(playing){dtCarry+=delta;stamp=now-dtCarry}else dtCarry=0;
  tick(now);if(stamp===now||!playing)dtCarry=0
 }
 function under(S,units){
  if(!model||gbEyesShot)return;
  for(const o of bridge.props(state))if(o.b.type==='stage')rock(o);
 }
 function shot42(frame){
  const a=model?.anim;
  if(!a||!a.native||!state||!a.after||!a.before||a.fx.action==='jump')return;
  const fade=model.paused?1:clamp(1-frame.focus*3);
  if(fade<=.01)return;
  // A combatant occupies the arrival tile during the entire strike.
  const s=a.fx.action==='intercept'||a.fx.events.some(e=>e.amount<0&&!a.after.u[e.target]?.hp)&&!a.impact?a.before:a.after;
  return {s,target:a.fx.target,actor:a.fx.actor,fade}
 }
 function rims(S,units,frame){
  if(!model||gbEyesShot)return;
  if(S){
   const h=shot42(frame);if(h)bridge.footprints(c,h);
   }else {
   bridge.floor(c,model,units,local);
   if(model.anim?.fx.action==='rain'){
    const caster=units[local(model.anim.fx.actor)];
    if(caster?.box)caster.rainTip=gearTip(caster);
    bridge.rainFX43(c,model,units,local,false)
   }
  }
 }
 function mistCut44(S,units,cam,f){
  const e=model?.anim?.fx?.events?.[0];
  if(!e?.glance||!S?.input?.placed44?.glance)return;
  const dt=f-S.cast-S.hit;if(dt< -5||dt>10)return;
  const source=units[S.i],victim=units[S.j];if(!source||!victim)return;
  const x0=source.x+source.dir*20,y0=source.y-source.h*.44;
  const x1=victim.x+(e.hit?0:source.dir*victim.h*.32),y1=victim.y-victim.h*.58;
  const len=Math.hypot(x1-x0,y1-y0);if(len<1)return;
  const span=clamp((dt+5)/5),head=Math.pow(span,.7)*(len+36);
  const tail=clamp(dt/10)*(len+36),length=head-tail;
  if(length<2)return;
  c.save();c.translate(cam.x,cam.y);c.scale(cam.z,cam.z);c.translate(x0,y0);c.rotate(Math.atan2(y1-y0,x1-x0));
  c.globalAlpha=clamp((dt+5)/2)*clamp((10-dt)/8)*(e.hit?.94:.5);
  const bend=source.dir*(len*.22+12);
  c.globalCompositeOperation='lighter';
  c.shadowColor='#824eda';c.shadowBlur=12;
  const paint=c.createLinearGradient(tail,0,head,0);
  paint.addColorStop(0,'#5622a100');paint.addColorStop(.53,'#9d60ea88');paint.addColorStop(.9,'#e4d0ff');paint.addColorStop(1,'#fff9ff');
  c.fillStyle=paint;c.beginPath();c.moveTo(tail,0);
  c.quadraticCurveTo(tail+length*.6,bend*length/len,head,0);
  c.quadraticCurveTo(tail+length*.63,(bend-17*source.dir)*length/len,tail,0);
  c.fill();c.restore()
 }
 function overlay(S,units,frame,f){
  if(!model||gbEyesShot)return;
  if(S&&model.anim?.fx.action==='intercept')mistCut44(S,units,frame,f);
  if(S){
   const h=shot42(frame);
   if(h){
    c.save();c.translate(frame.x,frame.y);c.scale(frame.z,frame.z);
    c.globalAlpha=h.fade;bridge.joints(c,h);c.restore()
   }
   return
  }
  c.save();c.translate(frame.x,frame.y);c.scale(frame.z,frame.z);
  if(!model.anim)bridge.top(c,model,units,local);
  else if(!model.anim.native)bridge.extra(c,model,units,local);
  c.restore()
 }
 function layer(order,S){
  if(!bridge||!state)return order;
  const props=bridge.props(state).filter(o=>gbEyesShot||o.b.type!=='stage');
  let out=order.concat(props).sort((a,b)=>a.y-b.y);
  if(!S&&peek42)out.sort((a,b)=>(a.id===peek42.id?1:0)-(b.id===peek42.id?1:0));
  if(S?.shadow)out.sort((a,b)=>(a.id===S.i?1:0)-(b.id===S.i?1:0));
  if(!S&&walk)out.sort((a,b)=>(a.id===walk.id?1:0)-(b.id===walk.id?1:0));
  return out
 }
 function rock(o){bridge.rock(c,state,o,playing,walk)}
 function pick(x,y,m){
  for(const b of queueBoxes)if(x>=b.x&&x<b.x+b.w&&y>b.y&&y<b.y+b.h&&visibleHud&&!m.cell){
   let id=source(b.id);if(state.u[id])return {id,p:state.u[id].p}
  }
  return bridge.pickAt((x-cam().x)/cam().z,(y-cam().y)/cam().z,m,clickable.map(b=>({...b,id:source(b.id)})),cam())
 }
 function inFront42(k){
  if(!peek42||peek42.id===k||!board[k]||board[k].dead)return false;
  const a=board[k],dy=a.y-peek42.y;
  return dy>=0&&dy<a.h*1.07&&Math.abs(peek42.x-a.x)<a.h*(a.type==='chief'?.74:.56)
 }
 function alpha(k,S){
  if(!S&&walk&&walk.shadeId===k)return walk.fade;
  if(!S&&walk)return walk.id===k?walk.shadow?1-.91*range(walk.t,0,.27,.74,1):1:.60;
  if(!S&&inFront42(k))return .22;
  if(!S&&model?.action==='rain'&&!model.anim&&model.plan?.area?.length&&!model.plan.area.includes(state.u[source(k)]?.p))return .48;
  return 1
 }
 function rainPose(o,a){
  const part=model?.anim;
  if(part?.fx.action!=='rain')return false;
  const t=part.t,id=source(o.id);
  if(id===part.fx.actor){
   // Four original fireball cels. Hold the raised staff until the tracer leaves.
   const phase=t<.023?0:t<.108?1:t<.38?2:t<.53?3:t<.79?4:0;
   const k=phase?heroes[o.id]+'_'+phase:idle(a);
   if(art[k]&&sk[k])o.key=k;
   o.box=coords(o);gearBeat(o,null,0);return true
  }
  const e=part.fx.events.find(e=>e.type==='fire'&&e.target===id&&e.amount<0);
  if(!e)return false;
  const impact=part.fx.area.indexOf(e.p);
  const dt=t-([.503,.552,.482,.603,.65,.57,.528,.587,.624][impact]??.6);
  if(dt<0||dt>.21)return false;
  const shock=Math.sin(Math.PI*Math.sqrt(dt/.21));
  o.lean=-o.dir*shock*(e.crit?.15:.072);o.lift=3*shock;
  o.box=coords(o);if(casterGear[o.id])gearBeat(o,null,0);return true
 }
 return {rainPose,get crowded(){return !!state?.cfg?.encircle},cam,reset,run,step,pick,under,rims,layer,rock,overlay,runningUnit,alpha,config,setAudio(active,ctx){const before=mute;gbSound({...settings(),muted:!active});if(!active)return;if(ctx)audioctx=ctx;enableSound();if(before&&playing&&scene)prepareSound(scene)},
  get walker(){return walk?.id},get speed(){return tempo},get camera(){return model?.camera!==false},get time(){return visualTime},get activeKeys(){return state?bridge.tracks(state):[]},
  hud:k=>walk&&k!==walk.id?.6:inFront42(k)?.26:model?.action==='rain'&&!model.anim&&model.plan?.area?.length&&!model.plan.area.includes(state.u[source(k)]?.p)?.45:1,get info(){return {id:scene?.id,t:frame,hit:scene?.hit,total:scene?.total,cast:scene?.cast,busy,playing,err}},
  abort(){epoch++;gbCancel(true);walk=null;state=null;model=null},
  get canvas(){return stage},get list(){return $('fieldLine')},set fault(x){err=x}}
})();

window.assembled=gbBoot().then(()=>{
 GBViewer.warriorFrame=window.GBActionsActors?.warriorFrame;
 GBViewer.onError(e=>{floor44.fault=e;console.error(e)});
 return floor44
});
