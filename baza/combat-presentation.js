/* Typed, final combat result. Names are captions, never participant identifiers. */
(function(g){'use strict';
const key=(type,id)=>(type==='enemy'?'enemy:':'player:')+id;
const effects={royal_heal:'royalHeal',heal:'heal',revive:'revive',resurrection:'revive',fireball:'fireball',fire_arrow:'fire',ice_arrow:'ice',lightning:'lightning',mass_aggro:'cry'};
const animalKinds={fat_rat:'rat',rat_king:'rat_king',wild_wolf:'wolf',direwolf:'dire_wolf'};
function animalKind(record={}){
 const art=String(record.img||'').split(/[?#]/)[0].split('/').pop().replace(/\.(png|webp)$/i,'');
 return animalKinds[record.key]||animalKinds[art]||({wolf:'wolf',alfa_wolf:'dire_wolf'})[art]||null;
}
const offensive=new Set(['strike','sweep','claw','arrow','double','bolt','pbolt','bard','shadow','fireball','fire','ice','lightning']);
// Read the resolved pair, including its last contact on a killing blow.
// Aggro is merely intent; only explicit contact (or a migrated old contact) counts.
function pairInContact(enemy,heroId){
 if(!enemy||!heroId)return false;
 return enemy.meleeContactId===heroId || enemy.meleeContactId===undefined &&
  enemy.hasEngagedTarget===true && !enemy.isRanged && enemy.role!=='back' && enemy.aggroTargetId===heroId;
}
function actorHidden(record,id,world={}){
 const rules=g.CombatRules;
 if(!record||!id||!rules?.isRogue({...record,...record.slots}))return false;
 const held=Object.values(world.enemies||{}).some(e=>Number(e?.currentHP)>0&&pairInContact(e,id));
 return !held&&rules.derivePlayerEffects({...record,id,isRogue:true},world).buffs.some(b=>b.id==='stealth');
}
function describe(p,world={},items={}){
 if(!p.actorId)return null;
 const actorType=p.actorType||'player',record=(actorType==='enemy'?world.enemies:world.players)?.[p.actorId];if(!record)return null;
 const actor=key(actorType,p.actorId),who={...record,...(record.slots||{}),cls:record.cls||p.artCls||(record.isRanged?'archer':'warrior'),type:actorType},weapon=g.EquipmentGeometry?.resolve(who,'mainhand',false,items);
 const role=actorType==='player'?(g.CombatRules?.getRole?.({...who,...who.slots,id:p.actorId},world)||who.role||'back'):(who.role||(who.isRanged?'back':'front'));
 const outcome=p.visualOutcome||p.artOutcome||(p.isCrit?'crit':p.kind==='ability'||p.fx?'hit':p.damage>0?'hit':'miss');
 const spell=p.spell||items[p.spellKey];
 let fx=p.fx||effects[p.effectId]||(spell?.freezes?'ice':spell?.burns&&!spell?.cantrip?'fireball':spell?.damageType==='fire'?'fire':spell?.subtype==='heal'?(spell.effectId==='royal_heal'?'royalHeal':'heal'):spell?.subtype==='revive'?'revive':null);
 if(!fx){
  if(actorType==='enemy' && (record.human===false||record.type==='beast'||record.category==='beast'||/rat|wolf|bear|boar|spider/.test(record.key||record.img||'')))fx='claw';
  else if(actorType==='player'&&g.CombatRules?.isRogue?.(who))fx='shadow';
  else if(who.cls==='priest'&&['staff','wand'].includes(weapon?.kind))fx='pbolt';
  else fx=({bow:'arrow',staff:'bolt',wand:'bolt',instrument:'bard',dagger:'shadow'})[weapon?.kind]||'strike';
 }
 const targetType=p.targetType||'enemy',healing=['heal','royalHeal','revive','potion','mana','manaCloud','howlHeal','prayerStrength','prayerWisdom'].includes(fx);
 const inputs=p.rows||[{id:p.targetId,damage:p.damage,value:p.value,outcome}];
 const targets=inputs.filter(t=>t.id).map(t=>{
  const type=t.type||targetType,r=(type==='enemy'?world.enemies:world.players)?.[t.id]||{},hp=Number(t.hpAfter??t.left??p.hpAfter??(type==='enemy'?r.currentHP:r.hp));
  const contact=actorType==='enemy'&&type==='player'?pairInContact(record,t.id):actorType==='player'&&type==='enemy'?pairInContact(r,p.actorId):false;
  // A resolved melee weapon action has already passed approach/intercept checks.
  const meleeAction=actorType==='player'&&type==='enemy'&&['strike','sweep','shadow'].includes(fx)&&
   (fx==='sweep'||g.CombatRules.isMeleeAttack(who,spell));
  return {id:key(type,t.id),outcome:t.outcome||outcome,damage:Number(t.damage)||0,value:Number(t.value??p.value??t.damage)||0,
   melee:['strike','sweep','shadow','claw'].includes(fx)&&!healing&&(contact||meleeAction),
   ...(r.hpVisual&&Number(r.hpVisual.after)===hp&&((offensive.has(fx)&&Number(t.damage??p.damage)>0)||(['heal','royalHeal','revive','potion','howlHeal','death'].includes(fx)&&Number(t.value??p.value??t.damage??p.damage)>0))?{vitalsId:r.hpVisual.id,hpBefore:Number(r.hpVisual.before)}:{}),
   ...(t.manaId && Number.isFinite(t.mpBefore)&&Number.isFinite(t.mpAfter)?{manaId:t.manaId,mpBefore:t.mpBefore,mpAfter:t.mpAfter}:{}),
   ...(t.vitalsId && Number.isFinite(t.hpBefore)?{vitalsId:t.vitalsId,hpBefore:t.hpBefore}:{}),
   ...(Number.isFinite(hp)?{hpAfter:hp,killed:hp<=0&&!healing&&(Number(t.damage??p.damage)||0)>0}:{}),maxHP:Number(r.maxHP)||0,...(r.cardFracture?{fracture:r.cardFracture,fractureNew:fx==='strike'&&!healing&&(t.outcome||outcome)==='crit'&&Number(t.damage??p.damage)>0&&r.cardFracture.vitalsId===r.hpVisual?.id&&Number(r.cardFracture.hpAfter)===hp}: {})};
 });
 if(!targets.length)return null;
 return {version:2,actor,actorType,fx,outcome,critical:!!p.isCrit||outcome==='crit',damage:Number(p.damage)||0,healing,targets,
  ...(actorType==='enemy'&&fx==='claw'&&animalKind(record)?{animalKind:animalKind(record)}:{}),
  actorHidden:actorType==='player'&&offensive.has(fx)&&!healing&&(typeof p.actorHidden==='boolean'?p.actorHidden:actorHidden(record,p.actorId,world)),
  melee:targets.some(t=>t.melee),
  actorRecord:Object.fromEntries(['cls','type','key','img','isRanged','gender','race','portrait','drunk','slots','mainhand','offhand']
    .filter(field=>who[field]!=null).map(field=>[field,who[field]])),actorRole:role||'back'};
}
// The confirmed defense result is shared by all three views. The shield engraving
// reflects the outcome, never the victim's class or the attacker's equipment.
const defenseMarks={
 miss:['#b8dcf8','Враг промахнулся','Enemy missed',
  '<path d="M17 44c3-14 17-26 33-26M23 71c5 7 15 11 24 11m30-41c3 13-4 30-16 36"/><path stroke-width="6" d="M13 66 85 25m-15-2 16 1-8 14M15 54l-2 12 12 3"/><path d="m41 31 5-2m14 33 7-5"/>'],
 block:['#9ee5bd','Удар заблокирован','Attack blocked',
  '<path d="M50 11 81 24v19Q81 71 50 89 19 71 19 43V24Z" fill="currentColor" fill-opacity=".18"/><path d="m50 20 23 10v13q0 22-23 36-23-14-23-36V30Z"/><path d="m34 47 11 11 21-21" stroke-width="6"/>'],
 partial:['#f8cd80','Урон','Damage',
  '<path d="M50 11 81 24v19Q81 71 50 89 19 71 19 43V24Z"/><path d="M50 19 26 29V43Q26 65 50 80Z" fill="currentColor" opacity=".72"/><path d="M60 38v18m-6-6 6 6 7-6"/>'],
 full:['#ff9976','Полный урон','Full damage',
  '<path d="m39 14-21 10v19q0 25 27 42L32 57l14-7-11-15 11-5Zm17 72q26-17 26-43V24L58 14l7 21-13 6 13 15-15 7Z" fill="currentColor" fill-opacity=".17"/><path d="m10 8 14 8M7 32l-4-2M77 14l9-7m4 18 6-3"/>']
};
function defenseMark(code,en=false){
 const kind=code==='miss'?'miss':code==='block'?'block':
  ['weak','half','parry','dodge'].includes(code)?'partial':['fumble','fail','none'].includes(code)?'full':null;
 if(!kind)return null;
 const [color,ru,english,etch]=defenseMarks[kind];
 const svg='<svg aria-hidden="true" viewBox="0 0 112 112" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" style="display:block;color:'+color+';width:100%;height:auto;filter:drop-shadow(0 2px 2px #0007)">'+
   '<circle cx="56" cy="56" r="50" fill="#120d0b" fill-opacity=".5" stroke-width="1.1" opacity=".75"/><circle cx="56" cy="56" r="46" stroke-dasharray="1 5" opacity=".4"/>'+
   '<path d="M56 1l5 5-5 5-5-5zM56 101l5 5-5 5-5-5zM1 56l5-5 5 5-5 5zM101 56l5-5 5 5-5 5z" fill="currentColor"/>'+
   '<g transform="translate(16 16) scale(.8)" stroke-width="3.4">'+etch+'</g></svg>';
 const title=code==='weak'?(en?'Weak defense':'Слабая защита'):code==='fumble'?(en?'Defense fumble':'Провал защиты'):en?english:ru;
 return {kind,color,title,svg};
}
// HF45. Presentation only. Use the committed roll and the labels of its actual modifiers.
function rollInfo45(parts,raw,total){
 const val=x=>Number.isFinite(+x)?+x:0;
 const tags=[],more=[];let sum=0;
 for(const p of Object.values(parts||{})){
   let label=String(p?.label||'').trim(),v=val(p?.value);
   if(!label||!v||label==='Бросок')continue;
   if(/^(Урон |Сила заклинания|Собственный урон Спука)/i.test(label)||p.source==='arcana'||/\(урон\)$/.test(label)){
    if(p.source==='arcana'||/\(урон\)$/.test(label))more.push({text:(p.source==='arcana'?'Аркана · урон':label)+' '+(v>0?'+':'')+v,kind:v>0?'good':'bad'});
    continue
   }
   if(label==='Шанс крита'||/\(крит\)$/.test(label)){
    more.push({text:'Порог крита '+(v>0?'+':'')+v,kind:v<0?'good':'bad'});continue
   }
   label=label.split(/:| · /)[0].trim()||'Эффект';
   sum+=v;
   tags.push({text:label+' '+(v>0?'+':'')+v,kind:v>0?'good':'bad',value:v});
 }
 const rest=val(total)-val(raw)-sum;
 if(rest)tags.push({text:'Другие эффекты '+(rest>0?'+':'')+rest,kind:rest>0?'good':'bad',value:rest});
 const delta=val(total)-val(raw),math=val(raw)+(delta?' '+(delta>0?'+':'−')+' '+Math.abs(delta)+' = '+val(total):'');
 const labels=tags.map(t=>t.text).join(' · ');
 return {tags,more,text:math+(labels?' ('+labels+')':'')};
}
function defLine45(ev){
 if(ev?.defRoll==null)return '';
 const mod=Number(ev.defMod)||0;
 return 'Защита врага '+Number(ev.defRoll)+(mod?' '+(mod>0?'+':'−')+' '+Math.abs(mod)+' = '+Number(ev.defTotal):'')
   +(ev.defSources?.length?' · '+ev.defSources.map(t=>t.text).join(' · '):'');
}


g.CombatPresentation={rollInfo45,defLine45,describe,key,pairInContact,animalKind,actorHidden,defenseMark};
})(window);
