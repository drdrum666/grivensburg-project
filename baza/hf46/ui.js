(function(g){
'use strict';
const B=g.GB46Core,D=g.GBDuel46,A=D.Arena,T=g.GB46Map;
const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const heroFace=a=>'assets/animations/combat/shared/portraits/face_'+encodeURIComponent(a.variant||a.t)+'.webp';
const name=a=>escape(a?.name||'Участник');
const face=a=>'<img alt="" class="avatar" src="'+heroFace(a)+'">';
const btn=(key,text,cls='',disable=false)=>'<button type="button" data-k="'+escape(key)+'" class="'+cls+'" '+(disable?'disabled':'')+'>'+text+'</button>';
const resource=a=>({warrior:'Ярость',mage:'Аркана',bard:'Настроение',priest:'Вера'})[a.t];
const identity=a=>'<div class="identity">'+face(a)+'<div><h2>'+name(a)+'</h2><small>'+a.hp+' / '+a.max+' HP'+(a.tempHP?' · +'+a.tempHP+' врем.':'')+(a.maxMP?'　'+a.mp+' MP':'')+(a.maxResource&&resource(a)?'　'+resource(a)+' '+(a.resource||0)+'/'+a.maxResource:'')+(a.hidden?'　В тени':'')+'</small></div></div>';
// A single view of the confirmed HF46 state for the sheet, map and Action.
// The last *round* is inclusive. Charges, stacks and turn counters are already
// remaining amounts. In particular, song is a signed modifier, not a timer.
function effectsFor(a,s){
 if(!a?.hp||!s)return [];
 const out=[],round=Number(s.round)||1,C=g.CombatRules;
 const left=end=>Number.isFinite(end)?Math.max(0,end-round+1):0;
 const forms={round:['раунд','раунда','раундов'],turn:['ход','хода','ходов'],charge:['заряд','заряда','зарядов'],stack:['метка','метки','меток']};
 const signed=n=>n>0?'+'+n:String(n).replace('-','−');
 function give(id,name,bad,desc,count=0,unit='turn'){
  const n=Math.max(0,Math.trunc(Number(count)||0));
  const form=n%100>=11&&n%100<=14?2:n%10===1?0:n%10>=2&&n%10<=4?1:2;
  const duration=n?' · '+n+' '+forms[unit][form]:'';
  out.push({id,name,counter:n,tip:name+': '+desc+duration,kind:bad?'debuff':'buff'})
 }
 const f=a.facts||{};
 // Mirror the melee contacts used by defenseModifier. Targeting alone is not contact.
 if(!a.bad&&C?.isSurrounded){
  const contacts=Object.values(s.u||{}).filter(e=>e.bad&&e.contact===a.id);
  if(contacts.length>=C.SURROUND_CAP&&C.isSurrounded(a.id,contacts.map(e=>({
    currentHP:e.hp,hp:e.hp,meleeContactId:e.contact,isRanged:e.isRanged
  })))){
   const muted=a.inspiringUntil>=round;
   give('surrounded','Окружение',true,muted?'Штраф к защите подавлен песней «Бодрящий фон»':signed(C.SURROUND_DEF)+' к защите, пока в ближнем бою '+C.SURROUND_CAP+' противника');
   if(muted)out[out.length-1].suppressed=true
  }
 }
 if(f.infectedWound?.left)give('infected_wound','Гнойная рана',true,'Риск болезни. Помогут Исцеляющий луч или Царский подхил',f.infectedWound.left);
 if(f.deepWound?.left)give('deep_wound','Глубокая рана',true,'Кровотечение. Лечится зельем здоровья или исцелением',f.deepWound.left);
 if(C?.sicknessActive(f,{day:s.day}))give('sickness','Болезнь',true,'Снижен максимум здоровья. Помогут храм или Царский подхил');
 const covers=D.coveredBy(s,a.id);
 if(covers.length){
  const chair=covers.some(v=>s.ob[v.cell]==='chair');
  give('cover',chair?'За креслом':'Укрытие',false,chair?'−1 к атаке стрелка, если стрела летит через кресло':'−1 к физическому выстрелу по вам через укрытие')
 }
 if(a.used)give('intercepted','Перехват',false,'Попытка перехвата уже использована до конца раунда',1,'round');
 if(a.lock)give(a.hamstring?'hamstring':'trap',a.hamstring?'Подрезать сухожилие':'Капкан',true,'Нельзя перемещаться. Можно атаковать доступную цель',1);
 if(a.king||a.royal)give('king','Власть короля',false,'+1 к броску атаки, пока жив король');
 if(a.hunted&&left(a.markUntil))give('hunterMark','Метка охотника',true,'+'+(C?.HUNTER_MARK_BONUS??2)+' к броску атаки лучника по цели',left(a.markUntil),'round');
 if(a.frozen)give('frostbite','Приморозка',true,'Пропускает свой следующий ход',1);
 if(a.burn)give('burn','Горение',true,(a.burnDamage?'−'+a.burnDamage+' HP':'Урон')+' в конце своего хода',a.burn);
 if(a.guard)give('shield','Глухая оборона',false,'Защита усилена. Попадание расходует заряд, атака воина снимает стойку',a.guard,'charge');
 if(a.stun&&(!a.bad||a.clubStun)&&s.cfg?.club10)give('stun','Оглушение',true,'Пропуск следующего хода. Нельзя бросать защиту. Урон не снимает оглушение.',1);else if(a.stun)give('disorientation','Дезориентация',true,'Пропускает свой следующий ход. Урон снимает эффект',1);
 if(a.mark)give('presence','Присутствие',true,'Скрытый разбойник не перехватывает эту цель. Повторное попадание из тени раскрывает его. В конце хода цели и при попадании союзника снимается одна метка.',a.mark,'stack');
 if(a.hidden)give('stealth','Скрытность',false,'Враг не может выбрать героя целью. Разбойник перехватывает только врагов без Присутствия. Попадание накладывает Присутствие.');
 if(a.forced)give('taunt','Агр',true,'Цель вынуждена атаковать провокатора до первой атаки по нему');
 if(a.pinned)give('wolf_grip','Захват',true,'Лютоволк прижал героя. Нанесите урон вожаку, чтобы освободить героя');
 if(a.bleed)give('riven_wound_bleed','Рваная рана',true,'В начале своего хода теряет 3% максимального здоровья',a.bleed);
 if(a.song&&left(a.songUntil))give('song',a.song<0?'Колкая подъёбочка':'Качевый риф',a.song<0,signed(a.song)+' к атаке и защите',left(a.songUntil),'round');
 const prayer=(key,until)=>left(until??((a.facts?.prayers?.[key]??(a.facts?.prayer?.id===key?a.facts.prayer:null))?.round+(C?.PRAYER_ROUNDS??5)-1));
 if(a.armor||a.hasPrayer){
  const n=prayer('god_protection',a.armorUntil);
  if(n)give('god_protection','Божья защита',false,(a.armor?'+'+a.armor+' к защите':'Усиление защиты')+' и временное здоровье. Осталось '+(a.tempHP||0)+' временных HP',n,'round')
 }
 if(a.hasWisdom){
  const n=prayer('god_wisdom',a.wisdomUntil);
  if(n)give('god_wisdom','Божья мудрость',false,'Повышает интеллект и даёт временную ману. Осталось '+(a.tempMP||0)+' временных MP',n,'round')
 }
 if(left(a.inspiringUntil))give('inspiring_riff','Бодрящий фон',false,'Защищает от контроля и подавляет страх от воя',left(a.inspiringUntil),'round');
 if(a.fortuneCount)give('fortune','Госпожа Удача',false,'Даёт переброс атаки или лечения',a.fortuneCount,'charge');
 if(a.fury&&left(a.furyUntil))give('fury','Ярость бандитов',false,signed(a.fury)+' к атаке и защите',left(a.furyUntil),'round');
 if(!a.bad&&a.fear&&!(a.inspiringUntil>=round))give('fear','Вой',true,'−1 к атаке и защите, пока вожак жив и в сознании');
 return out
}
// Streamer-only. Timed from the return to playable input, never from the roll.
function createTurnReminder46(root,wrap){
 const doc=root.ownerDocument,panel=root.getElementById('audience')||wrap;
 const box=doc.createElement('div'),text=doc.createElement('span'),style=doc.createElement('style');
 box.id='turnReminder46';box.hidden=true;
 box.setAttribute('role','status');box.setAttribute('aria-atomic','true');box.append(text);
 style.textContent=`
 #turnReminder46{
   --unit:min(1vw,1.7777778dvh);position:absolute;left:50%;transform:translateX(-50%);
   top:calc(50% - 16.54 * var(--unit));width:calc(96 * var(--unit));z-index:5;
   pointer-events:none;user-select:none;text-align:center;white-space:nowrap;
   font:700 calc(3.06 * var(--unit)) / 1.18 GBEndTurnBook,GBBook,Georgia,serif;
   text-shadow:none;animation:turnGold46 2s ease-in-out infinite both
 }
 #turnReminder46 span{display:inline-block;max-width:100%;padding:.08em .1em .13em;color:#ffda67;
   filter:drop-shadow(0 .043em .012em #4b2005) drop-shadow(0 .048em .065em #100a05) drop-shadow(0 0 .15em #ffa31766)}
 @supports ((background-clip:text) or (-webkit-background-clip:text)){
   #turnReminder46 span{background-image:linear-gradient(180deg,#fff9ca 14%,#fff0a3 35%,#ffda6f 49%,#ffbc3d 69%,#ffe590 83%);
     -webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-stroke:.014em #ffd56a44}
 }
 @keyframes turnGold46{0%,86%,100%{opacity:0}17%,65%{opacity:1}}
 @media(max-width:720px){#turnReminder46{font-size:calc(4.55 * var(--unit))}}
 #turnReminder46 span{font-size:min(1em,calc(var(--unit) * var(--fit,4.55)))}
 #wrap[data-mode=tactics] #turnReminder46{top:6%}
 #aresult:not([hidden])~#turnReminder46,#arCard:not([hidden])~#turnReminder46{display:none}
 @media(prefers-reduced-motion:reduce){#turnReminder46{animation:none}}
 @media(forced-colors:active){#turnReminder46 span{color:CanvasText;filter:none;background:none}}`;
 panel.append(style,box);
 let key='',timer,label='',book=false;
 function reveal(){
  // The scene already brought this font in its common atlas. No request.
  const src=g.GB46Offline?.src_inner429_4;
  if(!book&&g.FontFace&&doc.fonts&&src?.startsWith('data:font/woff;base64,')){
   book=true;
   try{doc.fonts.add(new g.FontFace('GBEndTurnBook','url("'+src+'")',{weight:'700'}))}catch{}
  }
  text.style.setProperty('--fit',String(118/Array.from(label).length));
  text.textContent=label;box.hidden=false;
 }
 return (t,s)=>{
  const hero=s?.hero,a=s?.u?.[hero],head=s?.queue?.[0];
  const idle=t?.phase==='play'&&!t.awaitStart&&!t.need&&!t.pending&&!s?.phaseOver&&!s?.reply&&
    a?.hp>0&&!a.bad&&head?.id===hero&&!head.bonusAttack&&s.mainSpent===hero&&
    !Object.values(t.autoIds||{}).includes(hero);
  // Preview, camera, equipment and GM edits can all refresh the same turn.
  const next=idle?JSON.stringify([t.id,t.scene,t.no,s.round,s.count,hero,a.turn]):'';
  const line=idle?(a.name||'Игрок')+', закончите ход!':'';
  if(next===key){
   if(label!==line){label=line;if(!box.hidden)reveal()}
   return
  }
  clearTimeout(timer);key=next;label=line;box.hidden=true;text.textContent='';
  if(idle)timer=setTimeout(()=>{if(key===next)reveal()},7000)
 }
}

// Mobile deployment is only a camera over the existing 1600 × 900 board.
// Pointer coordinates are resolved by GB46Map.pick on the same transformed canvas.
function createDeployCamera46(root,canvas,chooseCell,onLayout){
 const field=canvas.parentElement,page=root.getElementById('page');
 const media=matchMedia('(orientation:portrait) and (max-width:850px)');
 const reduced=matchMedia('(prefers-reduced-motion:reduce)');
 const make=(parent,id,html)=>{
  const el=document.createElement('div');el.id=id;el.innerHTML=html;parent.append(el);return el
 };
 const glyph=paths=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths+'"/></svg>';
 const button=(id,label,icon)=>'<button type="button" id="'+id+'" title="'+label+'" aria-label="'+label+'">'+glyph(icon)+'</button>';
 const bar=make(field,'dTools','<div>'+button('dLess','Отдалить','M4 12h16')+button('dMore','Приблизить','M4 12h16M12 4v16')+button('dFit','Всё поле','M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5 M8 9h8v6H8z')+'</div><button type="button" id="dGo"></button>');
 const nav=make(page,'dNav','<div id="dMap" tabindex="0" role="slider" aria-label="Обзор поля" aria-valuemin="0" aria-valuemax="100"><div id="dSmall"><div id="dDots"></div><span id="dWindow"></span></div></div><div id="dTip">'+glyph('M11 4H2l3-3M2 4l3 3m5 8V7a2 2 0 0 1 4 0v5c.5-2.5 4-2.5 4 0 1.2-1.8 4-1 4 2v2l-3 7H9l-5-7c-1.1-2 1-4 3-2l3 3')+'<span id="dHint"></span></div>');
 const el=id=>root.getElementById(id),map=el('dMap'),win=el('dWindow'),go=el('dGo'),dots=el('dDots');
 const clamp=(v,a,b)=>Math.max(a,Math.min(v,b)),pts=new Map();
 let key='',W=0,H=0,base,lo,hi,cam={x:0,y:0,z:1},motion=0,origin,pinch,drag,mini=null,rightSide,level,ready=false;
 const control=()=>!!key;
 function updateHint(){
  const other=cam.x>Math.max(2,(1600*cam.z-W)*.36)||cam.z<base*.75||cam.z>base*1.05;
  if(other!==rightSide){
   rightSide=other;
   go.innerHTML=other?glyph('M21 12H3m7-7-7 7 7 7')+'К отряду':'К врагам'+glyph('M3 12h18m-7-7 7 7-7 7');
   el('dTip').classList.toggle('reverse',other)
  }
  const label=cam.z<=lo+.001?'Коснитесь мини-карты для приближения':cam.z>base*1.05?'Двигайте поле одним пальцем':other?'Смахните вправо к отряду':ready?'Позиция подтверждена':'Смахните влево, чтобы увидеть врагов';
  if(el('dHint').textContent!==label)el('dHint').textContent=label;
  el('dLess').disabled=cam.z<=lo+.0001;el('dMore').disabled=cam.z>=hi-.0001
 }
 function limit(x,y,z){
  z=clamp(z,lo,hi);
  const bottom=900*z-H;
  return {x:clamp(x,0,Math.max(0,1600*z-W)),y:bottom<0?bottom/2:clamp(y,Math.min(bottom,Math.max(0,level.yy[0]*z-H*.5)),bottom),z}
 }
 function render(x,y,z){
  if(!key)return;
  cam=limit(x,y,z);
  canvas.style.transform='translate3d('+(-cam.x)+'px,'+(-cam.y)+'px,0) scale('+cam.z+')';
  const frac=(v,b)=>clamp((v/cam.z-b[0])/(b.at(-1)-b[0]),0,1);
  const a=frac(cam.x,level.xx),b=frac(cam.x+W,level.xx),c=frac(cam.y,level.yy),d=frac(cam.y+H,level.yy);
  win.style.cssText='left:'+100*a+'%;width:'+100*(b-a)+'%;top:'+100*c+'%;height:'+100*(d-c)+'%';
  map.setAttribute('aria-valuenow',Math.round(100*cam.x/Math.max(1,1600*cam.z-W)));
  updateHint()
 }
 function stop(){cancelAnimationFrame(motion);motion=0}
 function move(x,y,z,ms=290){
  if(!key)return;
  stop();const aim=limit(x,y,z),from=cam,at=performance.now();
  if(!ms||reduced.matches)return render(aim.x,aim.y,aim.z);
  function frame(n){
   const t=clamp((n-at)/ms,0,1),k=1-(1-t)**3;
   render(from.x+(aim.x-from.x)*k,from.y+(aim.y-from.y)*k,from.z+(aim.z-from.z)*k);
   motion=t<1?requestAnimationFrame(frame):0
  }
  motion=requestAnimationFrame(frame)
 }
 function home(ms){move(0,900*base-H,base,ms)}
 function right(ms){
  const z=Math.min(base,W/Math.max(750,1600-level.xx[enemyStart]+16));
  move(1600*z-W,900*z-H,z,ms)
 }
 let enemyStart=6;
 function zoom(f,p){
  const z=clamp(cam.z*f,lo,hi),k=z/cam.z;
  if(z<=lo+.0001)return move(0,0,lo,180);
  const v=p||{x:W/2,y:clamp(630*cam.z-cam.y,H*.45,H*.77)};
  move((v.x+cam.x)*k-v.x,(v.y+cam.y)*k-v.y,z,p?0:175)
 }
 function clearGesture(){pts.clear();mini=null;field.classList.remove('is-dragging')}
 function resize(){
  if(!key)return;
  const w=field.clientWidth,h=field.clientHeight;
  if(!w||!h||W===w&&H===h)return;
  const other=rightSide&&cam.z>lo+.002&&cam.z<base*1.05;
  W=w;H=h;lo=Math.min(W/1600,H/900);
  base=Math.max(lo,Math.min(W/(level.xx[4]+24),(H-58)/(900-level.yy[0]+45)));
  hi=base*2.35;clearGesture();if(other)right(0);else home(0)
 }
 function close(){
  if(!key)return;key='';stop();clearGesture();W=H=0;rightSide=undefined;
  canvas.style.removeProperty('transform');dots.replaceChildren()
 }
 function sync(id,s,seat,isReady){
  const p=g.WolfGladeView?.projection(s);
  if(!media.matches||!p){close();return false}
  const next=JSON.stringify([id,s.rows,seat]);
  if(key!==next){close();key=next}
  level=p;ready=isReady;
  const living=A.alive(s);
  enemyStart=Math.min(6,...living.filter(u=>u.bad).map(u=>A.X(u.p)));
  el('dSmall').style.setProperty('--rows',s.rows);
  dots.replaceChildren(...living.map(u=>{
   const i=document.createElement('i');
   i.className=u.id===seat?'mine':u.bad?'enemy':'ally';
   i.style.left=(A.X(u.p)+.5)*100/A.W+'%';i.style.top=(A.Y(u.p)+.5)*100/s.rows+'%';return i
  }));
  resize();if(W)updateHint();return true
 }
 const local=e=>{const r=field.getBoundingClientRect();return {x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height}};
 function pair(){
  const [p,q]=pts.values();return {cx:(p.x+q.x)/2,cy:(p.y+q.y)/2,d:Math.max(1,Math.hypot(p.x-q.x,p.y-q.y))}
 }
 function resetTouch(){
  if(pts.size>1){drag=true;pinch={...pair(),...cam}}
  else if(pts.size)origin={p:[...pts.values()][0],view:cam,time:performance.now()};
  else field.classList.remove('is-dragging')
 }
 field.addEventListener('pointerdown',e=>{
  if(!key||!W||e.button!==0||bar.contains(e.target)||mini!==null)return;
  const moving=!!motion;stop();
  field.setPointerCapture(e.pointerId);pts.set(e.pointerId,local(e));
  if(pts.size===1){drag=moving;pinch=null}
  resetTouch()
 });
 field.addEventListener('pointermove',e=>{
  if(!pts.has(e.pointerId))return;
  const p=local(e);pts.set(e.pointerId,p);
  if(pts.size>=2){
   const t=pair(),z=clamp(pinch.z*t.d/pinch.d,lo,hi);
   render((pinch.cx+pinch.x)*z/pinch.z-t.cx,(pinch.cy+pinch.y)*z/pinch.z-t.cy,z);return
  }
  const dx=p.x-origin.p.x,dy=p.y-origin.p.y;
  if(!drag&&Math.hypot(dx,dy)<7)return;
  drag=true;field.classList.add('is-dragging');
  render(origin.view.x-dx,origin.view.y-dy,origin.view.z)
 });
 function release(e){
  if(!pts.has(e.pointerId))return;
  const p=local(e),dx=p.x-origin.p.x,dy=p.y-origin.p.y;
  pts.delete(e.pointerId);
  if(pts.size){drag=true;resetTouch();return}
  resetTouch();
  if(e.type!=='pointerup')return;
  if(!drag&&Math.hypot(dx,dy)<7)return chooseCell(e);
  const dt=performance.now()-origin.time;
  if(!pinch&&Math.abs(dx)>Math.max(40,W*.16)&&Math.abs(dx)>1.4*Math.abs(dy)&&dt<480&&Math.abs(dx)/dt>.32&&cam.z<=base*1.08&&cam.z>lo+.01){
   if(dx<0)right(275);else home(275)
  }
 }
 for(const kind of ['pointerup','pointercancel','lostpointercapture'])field.addEventListener(kind,release);
 // Avoid Chromium treating the next button tap as a stop-fling gesture.
 field.addEventListener('touchmove',e=>{if(key&&pts.size&&e.cancelable)e.preventDefault()},{passive:false});
 field.addEventListener('contextmenu',e=>{if(key)e.preventDefault()});
 field.addEventListener('wheel',e=>{
  if(!key||e.ctrlKey||bar.contains(e.target))return;
  e.preventDefault();if(Math.abs(e.deltaX)>Math.abs(e.deltaY)){stop();render(cam.x+e.deltaX,cam.y,cam.z)}else zoom(Math.exp(clamp(-e.deltaY*.002,-.4,.4)),local(e))
 },{passive:false});
 function miniNav(e){
  const r=el('dSmall').getBoundingClientRect(),u=clamp((e.clientX-r.left)/r.width,0,1);
  const z=cam.z<base*.75?base:cam.z;
  render((level.xx[0]+(level.xx.at(-1)-level.xx[0])*u)*z-W/2,z!==cam.z?900*z-H:cam.y,z)
 }
 map.addEventListener('pointerdown',e=>{
  if(!key||e.button!==0||mini!==null||pts.size)return;
  stop();mini=e.pointerId;map.setPointerCapture(mini);miniNav(e)
 });
 map.addEventListener('pointermove',e=>{if(mini===e.pointerId)miniNav(e)});
 map.addEventListener('lostpointercapture',e=>{if(e.pointerId===mini)mini=null});
 map.addEventListener('keydown',e=>{
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();move(cam.x+(e.key==='ArrowLeft'?-1:1)*136*cam.z,cam.y,cam.z,140)}
  if(e.key==='Home'){e.preventDefault();home()}if(e.key==='End'){e.preventDefault();right()}
 });
 go.onclick=()=>rightSide?home():right();
 el('dLess').onclick=()=>zoom(1/1.28);el('dMore').onclick=()=>zoom(1.28);
 el('dFit').onclick=()=>Math.abs(cam.z-lo)<.002?home():move(0,0,lo);
 media.addEventListener('change',onLayout);
 new ResizeObserver(resize).observe(field);
 return {home,sync,close,control,portrait:()=>media.matches}
}

function create(api){
 const role=api.role,gm=role==='server'||role==='test',test=role==='test',stream=role==='streamer';
 const host=document.createElement('div');host.id='gb46-shell';host.translate=false;
 host.style.cssText='position:fixed;inset:0;z-index:'+(stream?'6200':'2147483300')+';pointer-events:none;isolation:isolate';
 document.body.append(host);
 const root=host.attachShadow({mode:'open'}),el=id=>root.getElementById(id);
 // A three-page local package may not have the portraits next to the HTML.
 root.addEventListener('error',event=>{
  const image=event.target;
  if(!g.GITHUB_URL||!image.matches?.('img.avatar')||image.dataset.retried)return;
  const path=image.getAttribute('src')||'';
  if(!path.startsWith('assets/animations/combat/shared/portraits/'))return;
  const remote=new URL(path,g.GITHUB_URL).href;
  if(image.src!==remote){image.dataset.retried='1';image.src=remote}
 },true);
 root.innerHTML=(g.GB46Skin?'<style></style>':'<link rel="stylesheet" href="baza/hf46/skin.css">')+'<button id="mini" hidden>Поле боя</button><div id="wrap" hidden><section id="page"><header></header><div id="map"><canvas width="1600" height="900" aria-label="Выбор позиции и цели"></canvas><div id="stage" hidden></div></div><div id="foot"></div><div id="side"></div></section><div id="strip" hidden></div></div><div role="status" id="msg" hidden></div>';
 if(g.GB46Skin){const skin=document.createElement('style');skin.textContent=g.GB46Skin;root.querySelector('style').replaceWith(skin)}
 const wrap=el('wrap'),mini=el('mini'),canvas=root.querySelector('canvas'),side=el('side'),foot=el('foot'),stage=el('stage'),strip=el('strip'),header=root.querySelector('header');
 wrap.style.pointerEvents=stream?'none':'auto';mini.style.pointerEvents='auto';
 let mapOpen=false;
 let t,s,seat,pick,target,confirm=false,view,screen,shown='',token='',collapsed=false,lastSeen='',notifyTimer,locked=false,autoDef=false,stageFailed=false;
 const portraits=new Map(),loading=new Map(),pendingSeats=new Map();
 const camera=stream||test?null:createDeployCamera46(root,canvas,selectPoint,()=>{if(t?.phase==='deploy')paint()});
 function loadFaces(heroes){
  for(const h of heroes){
   if(!h.variant||portraits.has(h.variant)||loading.has(h.variant))continue;
   const img=new Image(),src=heroFace(h);
   loading.set(h.variant,img);
   img.onload=()=>{
    loading.delete(h.variant);portraits.set(h.variant,img);
    if(t?.phase==='deploy')board()
   };
   img.onerror=()=>{
    if(g.GITHUB_URL&&!img.dataset.retried){
     img.dataset.retried='1';
     const url=new URL(src,g.GITHUB_URL).href;
     if(img.src!==url){img.src=url;return}
    }
    loading.delete(h.variant)
   };
   img.src=src
  }
 }
 const isMobile=()=>!!camera?.portrait()&&!!s&&!!g.WolfGladeView?.projection(s);
 function reflectPending(){
  if(t?.phase!=='deploy')return;
  const button=side.querySelector('[data-k=ready]');if(!button)return;
  const busy=pendingSeats.has(seat);
  button.disabled=busy;button.setAttribute('aria-busy',String(busy));
  button.textContent=busy?'Сохраняем…':t.ready?.[seat]?'Изменить позицию':'✓ Готово'
 }
 // A late completion from a different seat or fight cannot unlock a newer command.
 async function sendSeat(msg){
  const a=s?.u[seat];
  if(!a||a.bad||a.hp<=0||stream||!gm&&api.pid()!==a.id)return;
  if(pendingSeats.has(a.id))return notice('Дождитесь подтверждения позиции.');
  const job={bid:t.id,ready:msg.kind==='ready'&&msg.on,rev:t.seatRev?.[a.id]||0};
  pendingSeats.set(a.id,job);reflectPending();
  try{await api.send({...msg,actor:a.id})}
  catch(e){if(t?.id===job.bid&&t.phase==='deploy')notice(e.message)}
  finally{
   if(pendingSeats.get(a.id)===job){pendingSeats.delete(a.id);reflectPending()}
  }
 }
 const can=()=>!!s&&t?.phase==='play'&&(gm||api.pid()===s.hero);
 const actor=()=>s.u[t.phase==='deploy'?seat:t.need?.actor||s.hero];
 const actions=()=>can()?D.actions(s):[];
 const canTrap=()=>actions().some(a=>a.id==='trap'&&!a.disabled);
 function notice(txt){el('msg').textContent=txt;el('msg').hidden=false;clearTimeout(notifyTimer);notifyTimer=setTimeout(()=>el('msg').hidden=true,3900)}
 function expand(){collapsed=false;if(t)paint()}
 function send(msg){
   if(t?.phase==='deploy'&&(msg.kind==='place'||msg.kind==='ready'))return sendSeat(msg);
   if(locked||!t)return;
   const a=actor();locked=true;
   Promise.resolve(api.send({...msg,actor:a?.id})).catch(e=>notice(e.message)).finally(()=>{locked=false})
 }
 const tacticPins=[];
 let clearTip=()=>{};
 if(stream){
  const tip=document.createElement('div');
  tip.id='mapEffectTip';tip.role='tooltip';tip.hidden=true;el('map').append(tip);
  clearTip=()=>{tip.hidden=true;canvas.style.cursor=''};
  function inspect(e){
   if(wrap.dataset.mode!=='tactics'||!tacticPins.length)return clearTip();
   const rect=canvas.getBoundingClientRect(),box=el('map').getBoundingClientRect();
   const scale=Math.min(rect.width/canvas.width,rect.height/canvas.height);
   if(!scale)return clearTip();
   const x0=rect.x+(rect.width-canvas.width*scale)/2,y0=rect.y+(rect.height-canvas.height*scale)/2;
   const x=(e.clientX-x0)/scale,y=(e.clientY-y0)/scale;
   let hit=null,d=Infinity;
   for(const pin of tacticPins){
    const dx=Math.abs(pin.x-x),dy=Math.abs(pin.y-y),range=dx*dx+dy*dy;
    if(dx<=Math.max(pin.w+2,10/scale)&&dy<=Math.max(pin.h+2,10/scale)&&range<d){hit=pin;d=range}
   }
   if(!hit)return clearTip();
   canvas.style.cursor='help';
   tip.textContent=hit.who+' · '+hit.e.tip;tip.hidden=false;
   const center=x0+hit.x*scale-box.x,top=y0+(hit.y-hit.h)*scale-box.y;
   tip.style.left=Math.max(4,Math.min(box.width-tip.offsetWidth-6,center-tip.offsetWidth/2))+'px';
   tip.style.top=(top>tip.offsetHeight+12?top-tip.offsetHeight-9:top+2*hit.h*scale+9)+'px'
  }
  canvas.addEventListener('pointermove',e=>{if(e.pointerType!=='touch')inspect(e)});
  canvas.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch')clearTip()});
  canvas.addEventListener('click',inspect);
  root.addEventListener('pointerdown',e=>{if(e.target!==canvas)clearTip()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')clearTip()});
  window.addEventListener('resize',clearTip)
 }
 function board(){
  if(!s||!view||wrap.hidden||wrap.classList.contains('command'))return;
  const c=canvas.getContext('2d');
  const deployment=t.phase==='deploy'&&s.glade?{seat,ready:t.ready,portraits,mobile:isMobile()}:null;
  clearTip();
  T.draw(c,{...view,deployment,effectPins:stream&&t.phase!=='deploy'?tacticPins:null,time:performance.now()/1000});
  if(t.phase==='deploy'&&!deployment){
    const w=138,h=840/s.rows,pt=a=>[41+w*A.X(a.p),34+h*A.Y(a.p)];
    for(const a of B.living(s)){
     let [x,y]=pt(a);c.save();c.strokeStyle=a.id===seat?'#ffdc8d':t.ready?.[a.id]?'#65e6aa':'#80604a';c.lineWidth=a.id===seat?5:2;
     c.strokeRect(x+3,y+3,w-6,h-6);c.restore()
    }
  }
 }
 const audience=stream?g.GB46Audience.create(api,{root,wrap,stage,strip,notice}):null;
 const syncReminder=stream?createTurnReminder46(root,wrap):null;
 async function stageUpdate(){
  if(stream)return;
  if(!s||t.phase==='deploy'||stageFailed||!stream&&!test||test&&t.phase!=='anim')return;
  const live=t,nowPlaying=t.phase==='anim'&&t.event?.id;
  const key=t.id+'-'+(nowPlaying||t.event?.id||'start');
  if(shown===key)return;
  shown=key;
  try{
   screen??=g.GB46Screen.mount(stage,{baseURL:'.',offline:true,volume:api.volume?.()??.65,audio:true,queue:true,hud:true});
   if(nowPlaying&&B.now()-t.event.at<15000){
    api.seenEvent?.(nowPlaying,'watching');
    const ok=await screen.play({before:JSON.parse(live.event.before),after:s,fx:JSON.parse(live.event.fx)});
    if(ok!==false&&shown===key)api.seenEvent?.(nowPlaying,'ack')
   }else await screen.show(s)
  }catch(e){console.error('HF46 сцена',e);stageFailed=true;stage.hidden=true;notice('Киносцена недоступна. Включена тактическая карта.');board()}
 }
 function paint(){
  if(!t||!s){camera?.close();wrap.hidden=mini.hidden=true;return}
  if(t.phase!=='deploy'||collapsed||!isMobile())camera?.close();
  const deploy=t.phase==='deploy',a=actor(),heroes=B.living(s),ready=heroes.filter(x=>t.ready?.[x.id]).length;
  const owner=gm||a?.id===api.pid(),controls=can(),need=t.phase==='dice',moving=t.phase==='anim';
  const opts=actions();
  const act=opts.find(x=>x.id===pick&&!x.disabled);
  if(act?.kind==='self')target='self';
  const v=act&&target!=null?D.plan(s,act.id,target):null;
  const end=t.phase==='ended',cinema=stream&&!deploy;
  // Only placement and skills aimed at a tile need a map on player surfaces.
  if(!stream&&!test&&!deploy&&act?.kind!=='cell'){
   wrap.hidden=mini.hidden=true;view=null;side.replaceChildren();return
  }
  wrap.hidden=collapsed;mini.hidden=!collapsed;
  if(collapsed){mini.textContent=deploy?'Расстановка · '+ready+' / '+heroes.length:need&&owner?'Бросить кубики':'⚔ Действия';return}
  const dock=!stream&&!test&&!deploy&&!mapOpen&&act?.kind!=='cell';
  wrap.className=(dock?'command ':'')+(deploy?'deploy ':'')+(stream?'stream ':'')+(cinema?'cinematic':'');
  const phone=deploy&&isMobile();
  if(phone)wrap.classList.add('touchDeploy',gm?'manage':'personal');
  const phaseTitle=deploy?'Расстановка отряда':end?(s.won?'Победа':'Бой окончен'):need?(t.need.fortune?'Госпожа Удача':t.need.kind==='defense'?'Бросок защиты'+(s.glade&&t.need.cover?' · укрытие +1':''):['heal','royal'].includes(t.need.type)?D.names[t.need.type]:['song','march','inspiring'].includes(t.need.type)?'Бросок песни':'Бросок атаки'):s.title;
  header.innerHTML='<div class="heading"><span class="tag">'+(deploy?escape(s.title):'Раунд '+s.round+'　 /　'+escape(t.mode))+'</span><h1>'+escape(phaseTitle)+'</h1></div><div class="meter">'+(deploy?'Готовы '+ready+' из '+heroes.length:!end?name(a):'')+'</div>'+(stream?'':test?btn('reset','Новый бой','small'):btn('hide',gm?'Пульт':'К герою','quiet'));
  if(!stream&&!deploy&&!test)header.querySelector('[data-k=hide]').textContent='Отмена';
  stage.hidden=deploy||stageFailed||!stream&&!test||test&&!moving;
  if(stream||test)stageUpdate();
  strip.hidden=!(cinema&&(need||t.phase==='cast'));
  if(!strip.hidden)strip.innerHTML=need?name(a)+'　·　'+escape(phaseTitle)+'　·　'+t.mode:escape(t.last?.who)+'　·　'+escape(Object.values(t.last?.faces||{}).join(' + '))+'　=　'+t.last?.total;
  view={s:deploy?{...s,hero:seat}:s,action:act?.id,target,plan:v?.ok?v:null,grid:true,cell:deploy||act?.kind==='cell',valid:deploy&&seat&&!t.ready?.[seat]?B.positions(s,seat):act?act.kind==='cell'?act.targets:act.targets.map(k=>s.u[k]?.p??a.p):[]};
  if(stream&&!deploy){
   view.target=t.preview?.target??t.pending?.target??t.need?.target??null;
   if(t.phase==='play'||t.phase==='dice'){
    const k=t.preview?.action||t.pending?.action;
    if(k&&view.target!=null){view.action=k;const v=D.plan(s,k,k==='spin'?'self':view.target);if(v?.ok)view.plan=v}
   }
  }
  board();
  audience?.update(t,s);
  if(deploy){
   loadFaces(heroes);
   foot.innerHTML='<div class="roster" style="--num:'+heroes.length+'">'+heroes.map((q,i)=>btn('hero:'+i,face(q)+'<span class="seal '+(t.ready?.[q.id]?'ok">✓':'bad">×')+'</span><strong>'+name(q)+'</strong>','portrait '+(seat===q.id?'on':''),!gm||stream)).join('')+'</div>';
   const cards=foot.querySelectorAll('button.portrait');
   if(heroes.length>6)foot.querySelector('.roster').classList.add('group');
   cards.forEach((card,i)=>{
    const q=heroes[i];
    card.dataset.actor=q.id;
    card.setAttribute('aria-pressed',String(q.id===seat));
    card.title=q.name+' · '+A.name(q.p)+(t.ready?.[q.id]?' · Готово':'');
    card.setAttribute('aria-label',card.title);
    if(phone&&!gm&&q.id===seat)card.disabled=false
   });
   if(phone){
    if(!gm)foot.insertAdjacentHTML('afterbegin','<div class="readyCount">Готовы <strong>'+ready+' из '+heroes.length+'</strong></div>');
    const mine=owner&&a&&a.hp>0&&!a.bad,cl=mine?({warrior:'Воин',mage:'Маг',priest:'Жрец',rogue:'Разбойник',archer:'Лучник',bard:'Бард'})[a.t]:'';
    const bar=mine?'<span class="life">♥</span> '+a.hp+'/'+a.max+(a.maxMP?'　<span class="magic">♦</span> '+a.mp+'/'+a.maxMP:''):'';
    side.innerHTML=mine?'<button type="button" data-k="home" id="dSelf" aria-label="Показать героя на поле">'+face(a)+'<span class="dInfo"><strong>'+name(a)+'</strong><small>'+escape(cl)+'</small><span class="dStats">'+bar+'</span></span><span class="dPos"><span class="tag">Клетка</span><b>'+A.name(a.p)+'</b></span></button>'+btn('ready',t.ready?.[seat]?'Изменить позицию':'✓ Готово',t.ready?.[seat]?'quiet':'main'):'<div id="dSelf">Ожидаем расстановку отряда</div>';
    if(gm&&seat){
     const row=foot.querySelector('.roster'),card=foot.querySelector('.on');
     if(card)row.scrollLeft=Math.max(0,card.offsetLeft+card.offsetWidth/2-row.clientWidth/2)
    }
    camera.sync(t.id,s,seat,!!t.ready?.[seat]);
    reflectPending();return
   }
   side.innerHTML=owner&&a?identity(a)+'<div class="line between"><div><span class="tag">Клетка</span><h2 class="gold">'+A.name(a.p)+'</h2></div><strong class="'+(t.ready?.[seat]?'ok':'muted')+'">'+(t.ready?.[seat]?'✓ Готово':'Выбор позиции')+'</strong></div><p class="hint">'+(t.ready?.[seat]?'Позиция подтверждена. Ждём остальных игроков.':'Нажмите на свободную клетку в первых четырёх столбцах. Можно оставить предложенную позицию.')+'</p>'+btn('ready',t.ready?.[seat]?'Изменить позицию':'✓  Готово',t.ready?.[seat]?'quiet':'main')+(gm?'<small>Выберите героя на поле или нажмите на его портрет.</small>':''):'<h2>Отряд занимает позиции</h2><p class="muted">Ожидаем подтверждения всех игроков.</p>';
   reflectPending();return
  }
  if(stream)return;
  if(!test&&act?.kind==='cell'){
   const trap=act.id==='trap',spot=target==null?'':A.name(target);
   foot.innerHTML='<div class="line">'+escape(act.name)+' · '+(spot||'Выберите свободную клетку')+'</div>';
   side.innerHTML=identity(a)+'<p class="hint">'+escape(act.desc||act.name)+'</p>'+
     (spot&&trap&&v?.ok?'<p>После установки · '+A.name(v.to)+'</p>':'')+
     (spot&&!v?.ok?'<small class="bad">'+escape(v?.reason||'Недоступная клетка')+'</small>':'')+
     btn('go',spot?(trap?'Поставить капкан':escape(act.name))+' · '+spot:'Выберите клетку','main',!v?.ok)+btn('hide','Отмена','quiet');
   return
  }
  const order=(s.queue||[]).slice(0,12);
  foot.innerHTML='<div class="line">'+order.map((q,i)=>'<small class="'+(i?'':'gold')+'">'+(i?' · ':'▶ ')+name(s.u[q.id])+'</small>').join('')+'</div>'+(s.log?.length?'<div class="history">'+escape((s.log.at(-1)?.txt||s.log.at(-1)?.text||s.log.at(-1)).toString().slice(-210))+'</div>':'');
  if(end){side.innerHTML='<h2>'+escape(phaseTitle)+'</h2>'+btn(test?'reset':'hide',test?'Ещё бой':'К пульту','main');return}
  let html=identity(a);
  if(need){
   html+='<div class="hint">'+(t.need.kind==='defense'?'Защита от удара':['heal','royal'].includes(t.need.type)?'Лечение':'Атака')+' · '+name(s.u[t.need.target])+'</div>';
   if(owner){
    html+='<label for="roll">Грани '+escape(t.mode)+'</label><input type="text" id="roll" autocomplete="off" placeholder="'+(t.mode==='d20'?'1–20':'Две грани, например 8 9')+'" maxlength="6">'+btn('input','Принять бросок','quiet')+btn('roll','Бросить '+t.mode,'main')
   }else html+='<p>Ждём бросок игрока.</p>';
  }else if(t.phase==='cast'){
   const faces=Object.values(t.last.faces);
   html+='<div class="solo"><span class="tag">'+escape(t.last.who)+' · '+(t.last.kind==='defense'?'защита':['heal','royal'].includes(t.last.type)?'лечение':'атака')+'</span><strong class="rollface">'+(faces.length>1?faces.join(' + ')+' = ':'')+t.last.total+'</strong></div>'
  }else if(moving){html+='<div class="hint">Действие выполняется</div>'}
  else if(controls){
   html+='<div class="line between"><small>'+(s.reply?'Ответ перехватчику':s.queue[0]?.bonusAttack?'Бонусный выстрел':s.extra?'Основное + дополнительное':'Основное действие')+'</small>'+(a.bad?btn('ai','Ход врага','small'):'')+'</div>';
   const bagItems=opts.filter(o=>['potion','potionmp','trap'].includes(o.id));
   const techniques=opts.filter(o=>!bagItems.includes(o)&&!['retreat','climb','descend'].includes(o.id));
   html+='<div class="actions">'+techniques.map(o=>btn('act:'+o.id,escape(o.name)+(o.extra?' ✧':''),o.id===pick?'on':'',!!o.disabled)).join('')+'</div>';
   if(bagItems.length)html+='<details'+(bagItems.includes(act)?' open':'')+'><summary style="padding:10px;cursor:pointer">Сумка</summary>'+bagItems.map(o=>btn('act:'+o.id,escape(o.name)+' · Использовать','quiet',!!o.disabled)).join('')+'</details>';
   if(act){
    let targetName=act.kind==='self'?'':act.kind==='actor'?name(s.u[target]):target!=null?A.name(target):'';
    html+='<div class="hint">'+escape(act.desc||act.name)+'</div>';
    if(act.kind==='actor')html+='<div class="line">'+act.targets.map((id,i)=>btn('at:'+i,name(s.u[id])+' · '+s.u[id]?.hp,'target '+(target===id?'on':''))).join('')+'</div>';
    if(act.id==='faithMana'){
      const cap=g.CombatRules.faithManaOptions({...a,power:a.resource}).maxMana;
      html+='<label>Получить маны <input id="mana" type="number" required min="1" max="'+cap+'" step="1" value="'+cap+'"></label><small id="cost">Потратить веры · '+g.CombatRules.faithManaCost(cap,a.maxMP)+'</small>';
    }
    if(!v?.ok&&target!=null)html+='<small class="bad">'+escape(v?.reason||'Недоступная цель')+'</small>';
    if(v?.guards?.length)html+='<small class="bad">Возможен перехват · '+v.guards.map(o=>name(s.u[o.id])).join(', ')+'</small>';
    if(v?.blocked)html+='<strong class="bad">Путь преграждён. Для выстрела нужно сместиться.</strong>';
    const label=act.id==='trap'?'Поставить капкан':escape(act.name);
    html+=btn('go',target==null?(act.kind==='cell'?'Выберите клетку на поле':'Выберите цель'):label+(targetName?' · '+targetName:''),'main',!v?.ok)
   }else html+='<p class="muted">Выберите действие. Знаком ✧ отмечены дополнительные действия.</p>'
  }else html+='<p class="hint">Сейчас ходит '+name(a)+'.</p>';
  if(!gm&&s.u[api.pid()]&&!s.u[api.pid()].bad)html+='<label><input type="checkbox" id="autodef" '+(t.autoDef?.[api.pid()]?'checked':'')+'>Автозащита моего героя</label>';
  if(gm&&!test)html+='<div class="line">'+btn('log','Экспорт боя','small quiet')+btn('hide','Вернуться к пульту','small quiet')+'</div>';
  side.innerHTML=html;
 }
 function choose(key){if(target!=null&&target!=='self')api.preview?.(null);pick=key;target=null;confirm=false;paint()}
 function update(data){
  let old=t;t=data;s=t?B.state(t):null;
  syncReminder?.(t,s);
  if(!t||t.phase!=='deploy'||old?.id!==t.id||old?.phase!=='deploy'){
   camera?.close();pendingSeats.clear();
   if(old?.phase==='deploy'||old?.id!==t?.id){clearTimeout(notifyTimer);el('msg').hidden=true}
  }
  if(!t||t.phase==='ended'&&!test&&!(gm&&!s.won)){
   audience?.close();host.hidden=true;wrap.hidden=mini.hidden=true;screen?.destroy();screen=null;shown='';token='';return
  }
  host.hidden=false;
  if(!old||old.id!==t.id){
   mapOpen=false;collapsed=false;seat=gm?B.living(s).find(a=>!t.ready?.[a.id])?.id||B.living(s)[0]?.id:api.pid();
   shown='';stageFailed=false;T.prepare(s).then(board);
  }else if(!gm&&!stream)seat=api.pid();
  if(t.phase==='deploy'){
   const team=B.living(s);
   // Keep a deliberately selected ready hero when somebody else moves.
   if(gm&&(!team.some(a=>a.id===seat)||pendingSeats.get(seat)?.ready&&t.ready?.[seat]&&!old?.ready?.[seat]))
    seat=team.find(a=>!t.ready?.[a.id])?.id||team.find(a=>a.id===seat)?.id||team[0]?.id;
   if(!gm&&!stream&&!team.some(a=>a.id===seat))seat=undefined;
   for(const [pid,job] of pendingSeats)if((t.seatRev?.[pid]||0)>job.rev)pendingSeats.delete(pid)
  }
  const next=[t.id,t.phase,s.hero,s.count,t.serial,t.need?.id].join('/');
  if(token!==next){
   token=next;pick=null;target=null;confirm=false;side.scrollTop=0;
   if(test&&t.phase==='play')pick=actions().find(x=>!x.disabled&&x.id!=='trap'&&x.kind!=='cell')?.id;
   if(!stream&&(t.phase==='dice'&&(gm||api.pid()===t.need.actor)||t.phase==='play'&&(gm||s.hero===api.pid())&&old?.phase!=='play'))collapsed=false;
  }
  paint()
 }
 function cell(key){
  if(!actions().some(a=>a.id===key&&a.kind==='cell'&&!a.disabled&&['rain','trap','retreat'].includes(key)))return false;
  collapsed=false;choose(key);return true
 }
 function trap(){return cell('trap')}
 function selectHero(id){
  if(stream||t?.phase!=='deploy'||!id||!B.living(s).some(h=>h.id===id))return;
  if(gm){seat=id;paint()}
  if(id===seat)camera?.home(0)
 }
 function selectPoint(e){
  if(!s||!view||stream||!t||collapsed||wrap.hidden)return;
  let r=canvas.getBoundingClientRect(),q=T.pick((e.clientX-r.x)/r.width*1600,(e.clientY-r.y)/r.height*900,view);
  if(!q)return;
  if(t.phase==='deploy'){
   if(q.id){
    const hit=s.u[q.id];
    if(gm&&!hit.bad)return selectHero(hit.id);
    return notice((hit.id===seat?'Ваш герой · ':'')+hit.name+' · '+A.name(q.p)+' · '+hit.hp+' HP')
   }
   if(!seat)return;
   if(t.ready?.[seat])return notice('Сначала нажмите «Изменить позицию»');
   if(!seat||!B.positions(s,seat).includes(q.p))return notice('Выберите свободную клетку в первых четырёх столбцах');
   send({kind:'place',cell:q.p});return
  }
  let o=actions().find(a=>a.id===pick);if(!o)return;
  const dest=o.kind==='cell'?q.p:q.id;
  if(!o.targets.includes(dest))return notice(o.kind==='cell'?'Выберите отмеченную клетку':'Выберите доступную цель');
  target=dest;if(o.kind==='actor')api.preview?.(dest);confirm=false;paint()
 }
 canvas.addEventListener('click',e=>{if(!camera?.control())selectPoint(e)});
 root.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  e.stopPropagation();if(b===mini)return expand();
  const [k,i]=(b.dataset.k||'').split(':');
  if(k==='toggle'){mapOpen=!wrap.classList.contains('command')?false:true;if(!mapOpen&&actions().find(o=>o.id===pick)?.kind==='cell')pick=null;paint();return}
  if(k==='hide'){if(!test&&t.phase!=='deploy'){pick=null;target=null}collapsed=true;paint();return}
  if(k==='reset')return api.reset?.();
  if(k==='log')return g.GB46Room.exportLog();
  if(k==='hero')return selectHero(b.dataset.actor);
  if(k==='home')return camera?.home();
  if(k==='ready'){
   if(t?.phase==='deploy'&&seat&&s.u[seat])send({kind:'ready',on:!t.ready?.[seat],cell:s.u[seat].p});
   return
  }
  if(k==='act')choose(i);
  if(k==='at'){target=actions().find(x=>x.id===pick).targets[+i];api.preview?.(target);confirm=false;paint()}
  if(k==='go'){
   if(view.plan?.ok)confirm=true;
   if(pick==='faithMana'&&!el('mana')?.reportValidity())return;
   send({kind:'act',action:pick,target,confirmMove:confirm,...(pick==='faithMana'?{mana:el('mana').valueAsNumber}:{})})
  }
  if(k==='ai'){const ai=D.ai(s);if(ai)send({kind:'act',...ai,confirmMove:true})}
  if(k==='roll'||k==='input'){
   const input=k==='input'?el('roll').value:api.rolled(t.mode);
   if(!g.CombatRules.parseRollInput(input,t.mode==='d20'?'d20':'d10'))return notice(t.mode==='d20'?'Нужно число от 1 до 20':'Введите две грани от 1 до 10 через пробел');
   send({kind:'roll',input,needId:t.need.id})
  }
 });
 root.addEventListener('input',e=>{if(e.target.id==='mana')el('cost').textContent=e.target.validity.valid?'Потратить веры · '+g.CombatRules.faithManaCost(e.target.valueAsNumber,actor().maxMP):'Проверьте количество маны'});
 root.addEventListener('keydown',e=>{if(e.target.id==='roll'&&e.key==='Enter'){e.preventDefault();root.querySelector('[data-k=input]')?.click()}});
 root.addEventListener('change',e=>{if(e.target.id==='autodef')api.autoDef?.(e.target.checked)});
 root.addEventListener('input',e=>{if(e.target.id==='mana')el('cost').textContent=e.target.validity.valid?'Потратить веры · '+g.CombatRules.faithManaCost(e.target.valueAsNumber,actor().maxMP):'Проверьте количество маны'});
 root.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter'&&e.target.id==='roll')root.querySelector('[data-k=input]')?.click()});
 host.hidden=true;
 return {canTrap,trap,cell,expand,update,notice,root,volume:v=>{audience?.volume(v);if(screen&&Number.isFinite(v))screen.configure({audio:v>0,volume:v})}}
}
g.GB46UI={create,effectsFor};
})(window);
