/* Presentation receipts only. Authoritative HP is committed immediately by the game. */
(function(g){'use strict';
 function mark(record,facts,id){
  const field=Object.hasOwn(facts,'currentHP')?'currentHP':'hp';
  if(!Object.hasOwn(facts,field)||!Number.isFinite(Number(facts[field]))||Number(facts[field])===Number(record[field]))return facts;
  return {...facts,...(facts.burn && !(g.CombatRules?.burnLeft(record)>0)?{burnVisualId:String(id)}:{}),...(facts.frostbite?{frostVisualId:String(id)}:{}),...(facts.cardFracture?{cardFracture:{...facts.cardFracture,vitalsId:String(id)}}:{}),hpVisual:{id:String(id),before:Number(record[field])||0,after:Number(facts[field])}};
 }
 function create({changed=()=>{},direct=()=>{},timeout=20000,resource='hp'}={}){
  const mana=resource==='mp', visual=mana?'mpVisual':'hpVisual';
  const token=mana?'manaId':'vitalsId', start=mana?'mpBefore':'hpBefore', end=mana?'mpAfter':'hpAfter';
  const pending=new Map(),known=new Set(),painted=new Map();
  const key=(type,id)=>(type==='enemy'?'enemy:':'player:')+id;
  function remember(id){known.add(id);if(known.size>1024)known.delete(known.values().next().value)}
  function add(target,receipt,claimed=false){
   if(!receipt?.id||known.has(target+'|'+receipt.id)||!Number.isFinite(receipt.before)||!Number.isFinite(receipt.after))return;
   const list=pending.get(target)||[];let row=list.find(x=>x.id===receipt.id);
   if(!row){row={...receipt,claimed:false};list.push(row);pending.set(target,list);
    row.timer=setTimeout(()=>{if(!row.claimed){release(target,row.id);direct(target,row.after-row.before)}},timeout);}
   if(claimed){row.claimed=true;clearTimeout(row.timer)}
  }
  function release(target,id){const list=pending.get(target)||[],index=list.findIndex(x=>x.id===id);if(index<0)return false;const row=list[index];clearTimeout(row.timer);remember(target+'|'+row.id);painted.set(target,{id:row.id,after:row.after});list.splice(index,1);if(!list.length)pending.delete(target);changed();return true}
  function observe(type,id,before,after){
   if(!before)return;const field=mana?'mp':type==='enemy'?'currentHP':'hp',diff=Number(after[field])-Number(before[field]);if(!diff)return;
   const target=key(type,id),receipt=after[visual];
   if(receipt?.id!==before[visual]?.id&&Number(receipt?.after)===Number(after[field])){add(target,receipt);return}
   // Direct GM/periodic changes remain visible, including during a queued animation.
   // A periodic loss is based on authoritative HP after previous healing.
   // Never subtract it from an older, still displayed pre-heal value: that
   // fabricates a death (1 -> heal to 6 -> tick to 5 used to display 0).
   for(const row of pending.get(target)||[]){clearTimeout(row.timer);remember(target+'|'+row.id)}
   pending.delete(target);
   painted.set(target,{after:Number(after[field])});direct(target,diff);
  }
  function stage(ev){
   if(ev.restored)return;
   const targets=ev.presentation?.targets||[];
   for(const t of targets)if(t[token])add(t.id,{id:t[token],before:t[start],after:t[end]},true);
   // Firebase can deliver the second HP receipt before the combined result.
   if(!mana && ev.presentation?.fx==='double' && targets.length===2 && targets[0].id===targets[1].id){
    const list=pending.get(targets[0].id)||[],first=list.findIndex(r=>r.id===targets[0].vitalsId),second=list.findIndex(r=>r.id===targets[1].vitalsId);
    if(second>=0 && first>second)list.splice(second,0,list.splice(first,1)[0]);
   }
  }
  function impact(ev,t){if(t[token])release(t.id,t[token])}
  function finish(ev){for(const t of ev.presentation?.targets||[])if(t[token]&&release(t.id,t[token]))direct(t.id,(t[end]||0)-(t[start]||0))}
  function clear(){for(const list of pending.values())for(const row of list)clearTimeout(row.timer);pending.clear();known.clear();painted.clear()}
  return {observe,stage,impact,finish,clear,isPending:(target,id)=>(pending.get(target)||[]).some(r=>r.id===id),value:(type,id,actual)=>pending.get(key(type,id))?.[0]?.before??painted.get(key(type,id))?.after??actual,snapshot:()=>[...pending].map(([target,list])=>({target,rows:list.map(({timer,...r})=>r)}))};
 }
 g.GrivensburgVitals={mark,create};
})(window);
