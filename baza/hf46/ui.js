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
 const can=()=>!!s&&t?.phase==='play'&&(gm||api.pid()===s.hero);
 const actor=()=>s.u[t.phase==='deploy'?seat:t.need?.actor||s.hero];
 const actions=()=>can()?D.actions(s):[];
 const canTrap=()=>actions().some(a=>a.id==='trap'&&!a.disabled);
 function notice(txt){el('msg').textContent=txt;el('msg').hidden=false;clearTimeout(notifyTimer);notifyTimer=setTimeout(()=>el('msg').hidden=true,3900)}
 function expand(){collapsed=false;if(t)paint()}
 function send(msg){
   if(locked||!t)return;
   const a=actor();locked=true;
   Promise.resolve(api.send({...msg,actor:a?.id})).catch(e=>notice(e.message)).finally(()=>{locked=false})
 }
 function board(){
  if(!s||!view||wrap.hidden||wrap.classList.contains('command'))return;
  const c=canvas.getContext('2d');
  T.draw(c,{...view,time:performance.now()/1000});
  if(t.phase==='deploy'){
    const w=138,h=840/s.rows,pt=a=>[41+w*A.X(a.p),34+h*A.Y(a.p)];
    for(const a of B.living(s)){
     let [x,y]=pt(a);c.save();c.strokeStyle=a.id===seat?'#ffdc8d':t.ready?.[a.id]?'#65e6aa':'#80604a';c.lineWidth=a.id===seat?5:2;
     c.strokeRect(x+3,y+3,w-6,h-6);c.restore()
    }
  }
 }
 const audience=stream?g.GB46Audience.create(api,{root,wrap,stage,strip,notice}):null;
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
  if(!t||!s){wrap.hidden=mini.hidden=true;return}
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
  const phaseTitle=deploy?'Расстановка отряда':end?(s.won?'Победа':'Бой окончен'):need?(t.need.kind==='defense'?'Бросок защиты':'Бросок атаки'):s.title;
  header.innerHTML='<div class="heading"><span class="tag">'+(deploy?escape(s.title):'Раунд '+s.round+'　 /　'+escape(t.mode))+'</span><h1>'+escape(phaseTitle)+'</h1></div><div class="meter">'+(deploy?'Готовы '+ready+' из '+heroes.length:!end?name(a):'')+'</div>'+(stream?'':test?btn('reset','Новый бой','small'):btn('hide',gm?'Пульт':'К герою','quiet'));
  if(!stream&&!deploy&&!test)header.querySelector('[data-k=hide]').textContent='Отмена';
  stage.hidden=deploy||stageFailed||!stream&&!test||test&&!moving;
  if(stream||test)stageUpdate();
  strip.hidden=!(cinema&&(need||t.phase==='cast'));
  if(!strip.hidden)strip.innerHTML=need?name(a)+'　·　'+escape(phaseTitle)+'　·　'+t.mode:escape(t.last?.who)+'　·　'+escape(Object.values(t.last?.faces||{}).join(' + '))+'　=　'+t.last?.total;
  view={s:deploy?{...s,hero:seat}:s,action:act?.id,target,plan:v?.ok?v:null,grid:true,cell:deploy||act?.kind==='cell',valid:deploy&&seat&&!t.ready?.[seat]?B.positions(s,seat):act?act.kind==='cell'?act.targets:act.targets.map(k=>s.u[k]?.p??a.p):[]};
  if(stream&&!deploy)view.target=t.pending?.target??t.preview?.target??t.need?.target??null;
  board();
  audience?.update(t,s);
  if(deploy){
   foot.innerHTML='<div class="roster" style="--num:'+heroes.length+'">'+heroes.map((q,i)=>btn('hero:'+i,face(q)+'<span class="seal '+(t.ready?.[q.id]?'ok">✓':'bad">×')+'</span><strong>'+name(q)+'</strong>','portrait '+(seat===q.id?'on':''),!gm||stream)).join('')+'</div>';
   side.innerHTML=owner&&a?identity(a)+'<div class="line between"><div><span class="tag">Клетка</span><h2 class="gold">'+A.name(a.p)+'</h2></div><strong class="'+(t.ready?.[seat]?'ok':'muted')+'">'+(t.ready?.[seat]?'✓ Готово':'Выбор позиции')+'</strong></div><p class="hint">'+(t.ready?.[seat]?'Позиция подтверждена. Ждём остальных игроков.':'Нажмите на свободную клетку в первых четырёх столбцах. Можно оставить предложенную позицию.')+'</p>'+btn('ready',t.ready?.[seat]?'Изменить позицию':'✓  Готово',t.ready?.[seat]?'quiet':'main')+(gm?'<small>Выберите портрет, чтобы управлять героем с пульта.</small>':''):'<h2>Отряд занимает позиции</h2><p class="muted">Ожидаем подтверждения всех игроков.</p>';
   return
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
   html+='<div class="hint">'+(t.need.kind==='defense'?'Защита от удара':'Атака')+' · '+name(s.u[t.need.target])+'</div>';
   if(owner){
    html+='<label for="roll">Грани '+escape(t.mode)+'</label><input type="text" id="roll" autocomplete="off" placeholder="'+(t.mode==='d20'?'1–20':'Две грани, например 8 9')+'" maxlength="6">'+btn('input','Принять бросок','quiet')+btn('roll','Бросить '+t.mode,'main')
   }else html+='<p>Ждём бросок игрока.</p>';
  }else if(t.phase==='cast'){
   const faces=Object.values(t.last.faces);
   html+='<div class="solo"><span class="tag">'+escape(t.last.who)+' · '+(t.last.kind==='defense'?'защита':'атака')+'</span><strong class="rollface">'+(faces.length>1?faces.join(' + ')+' = ':'')+t.last.total+'</strong></div>'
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
  if(!t||t.phase==='ended'&&!test&&!(gm&&!s.won)){
   audience?.close();host.hidden=true;wrap.hidden=mini.hidden=true;screen?.destroy();screen=null;shown='';token='';return
  }
  host.hidden=false;
  if(!old||old.id!==t.id){
   mapOpen=false;collapsed=false;seat=gm?B.living(s).find(a=>!t.ready?.[a.id])?.id||B.living(s)[0]?.id:api.pid();
   shown='';stageFailed=false;T.prepare().then(board);
  }else if(!gm&&!stream)seat=api.pid();
  if(t.phase==='deploy'&&gm&&t.ready?.[seat])seat=B.living(s).find(a=>!t.ready?.[a.id])?.id||seat;
  const next=[t.id,t.phase,s.hero,s.count,t.serial,t.need?.id].join('/');
  if(token!==next){
   token=next;pick=null;target=null;confirm=false;side.scrollTop=0;
   if(test&&t.phase==='play')pick=actions().find(x=>!x.disabled&&x.id!=='trap'&&x.kind!=='cell')?.id;
   if(!stream&&(t.phase==='dice'&&(gm||api.pid()===t.need.actor)||t.phase==='play'&&(gm||s.hero===api.pid())&&old?.phase!=='play'))collapsed=false;
  }
  paint()
 }
 function cell(key){
  if(!actions().some(a=>a.id===key&&a.kind==='cell'&&!a.disabled&&['rain','trap'].includes(key)))return false;
  collapsed=false;choose(key);return true
 }
 function trap(){return cell('trap')}
 canvas.addEventListener('click',e=>{
  if(!s||!view||stream)return;
  let r=canvas.getBoundingClientRect(),q=T.pick((e.clientX-r.x)/r.width*1600,(e.clientY-r.y)/r.height*900,view);
  if(!q)return;
  if(t.phase==='deploy'){
   if(t.ready?.[seat])return notice('Сначала измените готовность');
   if(!seat||!B.positions(s,seat).includes(q.p))return notice('Выберите свободную клетку в первых четырёх столбцах');
   send({kind:'place',cell:q.p});return
  }
  let o=actions().find(a=>a.id===pick);if(!o)return;
  const dest=o.kind==='cell'?q.p:q.id;
  if(!o.targets.includes(dest))return notice(o.kind==='cell'?'Выберите отмеченную клетку':'Выберите доступную цель');
  target=dest;if(o.kind==='actor')api.preview?.(dest);confirm=false;paint()
 });
 root.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  e.stopPropagation();if(b===mini)return expand();
  const [k,i]=(b.dataset.k||'').split(':');
  if(k==='toggle'){mapOpen=!wrap.classList.contains('command')?false:true;if(!mapOpen&&actions().find(o=>o.id===pick)?.kind==='cell')pick=null;paint();return}
  if(k==='hide'){if(!test&&t.phase!=='deploy'){pick=null;target=null}collapsed=true;paint();return}
  if(k==='reset')return api.reset?.();
  if(k==='log')return g.GB46Room.exportLog();
  if(k==='hero'){seat=B.living(s)[+i].id;paint()}
  if(k==='ready')send({kind:'ready',on:!t.ready?.[seat],cell:s.u[seat].p});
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
g.GB46UI={create};
})(window);
