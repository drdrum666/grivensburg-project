/* Fixed compositions with an aspect-matched stage. Only the whole stage is zoomed. */
(function(w){
 'use strict';
 function createGuide(){
  const rail=(key,title,text)=>['#gm-mobile-nav [data-nav="'+key+'"]',title,text];
  const heroes=['#playersList|.top-zone','Карточки героев','Здесь видна вся партия. Нажми на портрет, чтобы изменить здоровье, ману, золото или классовый ресурс героя.'];
  const enemies=['#enemiesList|#battleZone','Карточки врагов','Следи за целью, эффектами и здоровьем каждого врага. Кнопки под карточкой меняют его HP.'];
  const L=(ru,en)=>()=>window.GBLocale?.language==='en'?en:ru;
  const ctl=key=>'#gm-battle-dock [data-source="'+key+'"]|#'+key;
  const panel=sel=>'#gm-battle-dock '+sel+'|#gm-pc-personal '+sel;
  const cmd=key=>panel('[data-command="'+key+'"]');
  const auto=(id,ru,en,ruHint,enHint)=>[ctl(id),el=>{
    const on=el.getAttribute('aria-pressed')==='true';
    return L(ru+' · '+(on?'ВКЛ':'ВЫКЛ'),en+' · '+(on?'ON':'OFF'))();
   },el=>{
    if(id==='autoInterceptBtnBattle'&&el.disabled)return L('В «Тактике» и «Экшне» перехват показывается автоматически. Ручной режим доступен только в классическом бою.','Tactics and Action show interceptions automatically. Manual control is available in Classic combat.')();
    return L(ruHint,enHint)();
   }];
  const area='#gm-battle-dock section:last-child|#autoAtkToggle|.battle-hud-container';
  const queue=['#queueList|#battleZone',L('Очередь хода','Turn order'),L('Сначала проверьте, кто должен бросить кубик или закрыть итог. Если ход завис, нажмите на портрет бойца в очереди. Он исчезнет из очереди и пропустит этот ход.','First check who needs to roll or close a result. If a turn gets stuck, tap the combatant’s portrait in the queue to remove it and skip that turn.')];
  const stats44=['#playersList .gm-personal-card .db-stats-container|#playersList .db-stats-container|#playersList',L('Боевые характеристики','Combat stats'),
   L('Базовый урон обычного удара с оружием равен главной характеристике героя. У воина это сила, у лучника и разбойника — ловкость, у мага и жреца — интеллект, у барда — харизма. Атака даёт бонус к броску на попадание.',
     'Base damage for a normal armed attack equals the hero’s main stat. Warriors use Strength, archers and rogues use Agility, mages and priests use Intelligence, and bards use Charisma. Attack adds to the hit roll.')];
  const battle=[area,L('Управление боем','Battle controls'),L('Здесь вы управляете врагами, инициативой и раундами. При первом бое покажем кнопки и авторежимы.','Manage enemies, initiative and rounds here. The first battle introduces actions and automatic modes.')];
  const personal=[panel('.gm-personal-actions'),L('Твой герой','Your hero'),L('Здесь вы управляете своим героем.','Control your own hero here.')];
  const combat43=[L('Первый бой','First battle'),
    [area,L('Автоматизация','Automatic modes'),L('В новой комнате все четыре режима выключены. В «Тактике» автоматизирован показ перехвата. В «Экшне» включаются все четыре режима.','All four modes start off in a new room. Tactics handles interception notices automatically. Action turns on all four modes.')],
    auto('autoAtkToggle','Автоатака','Auto-attack','Враги атакуют в свой ход сами. Вручную нажимайте «Атака врага».','Enemies attack on their own turns. In manual mode press Enemy attack.'),
    auto('autoDefToggle','Автозащита','Auto-defense','Игра бросает защиту за врага. Вручную нажимайте «Защита врага».','The game rolls enemy defense. In manual mode press Enemy defense.'),
    auto('autoShowBtnBattle','Автопоказ','Auto-show','Итоги бросков закрываются сами. Вручную нажимайте «Закрыть итог». Это не пропускает ход.','Roll results clear automatically. In manual mode press Close result. This does not skip a turn.'),
    auto('autoInterceptBtnBattle','Автоперехват','Auto-intercept','В классическом бою объявление о перехвате закрывается само. Вручную нажимайте «Закрыть итог». За героя бросает игрок.','In Classic combat the interception notice closes automatically. Otherwise press Close result. Players roll for their heroes.'),
    [area,L('Как запустить бой','Starting combat'),L('ВКЛЮЧИТЕ ВСЕ ЧЕТЫРЕ РЕЖИМА или выберите «Экшн». Если первым ходит враг, он нападёт сам. За своих героев бросают игроки.','TURN ON ALL FOUR MODES or choose Action. An enemy at the front of the queue will attack immediately. Players still roll for their heroes.')],
    queue,
    [cmd('attack'),L('Атака','Attack'),L('В свой ход нажмите «Удар». Сначала выберите цель, затем сделайте бросок.','On your turn press Attack. Choose a target and then roll.')],
    ['#enemiesList|#battleZone',L('Выбор цели','Select a target'),L('В окне атаки найдите врага по имени и номеру. Если враг перехватил героя, обычным ударом можно бить только его.','Match the enemy’s name and number in the attack window. After an interception, a normal attack can only target the interceptor.')],
    [cmd('magic')+'|'+cmd('relic'),L('Магия и реликвии','Magic and relics'),L('Здесь появляются надетые заклинания и реликвии. Нажмите на значок, чтобы их использовать.','Equipped spells and relics appear here. Tap an icon to use it.')],
    [panel('.gm-skill-actions:has(button)'),L('Способности','Abilities'),L('Здесь находятся приёмы вашего класса. Проверьте затраты и время перезарядки перед применением.','Check your class abilities, costs and cooldowns here.')],
    [panel('.gb43-main'),L('Основное действие','Main action'),L('Зелёная лампочка означает, что у героя осталось основное действие, например удар. После траты она гаснет.','Green means you have a main action left, such as an attack. It goes dark once used.')],
    [panel('.gb43-extra'),L('Дополнительное действие','Extra action'),L('Оранжевая лампочка гаснет, когда вы расходуете дополнительное действие, например на зелье или смену оружия.','Orange means you have an extra action left. Drinking a potion or changing weapons spends it.')],
    [cmd('end-turn'),L('Закончить ход','End turn'),L('Передайте ход следующему бойцу. Оставшиеся действия в этом ходу пропадут.','Pass to the next combatant. Unused actions on this turn are lost.')],
    [cmd('wait-turn'),L('Подождать','Wait'),L('Перенесите свой ход в конец очереди один раз за раунд. При «Глухой обороне» ждать нельзя.','Move your turn to the end of the queue once per round. You cannot wait in Full Defense.')]
  ];
  const equip43=[L('После лавки','After shopping'),
    ['#gm-mobile-nav [data-nav="client"]|button[onclick="openGmClient()"]',L('Снаряжение','Equipment'),L('Откройте «Клиент» и наденьте купленные вещи. Остальным игрокам напомните сделать то же самое.','Open Client and equip the gear you bought. Remind the other players to do the same.')]];
  const groups={combat43,equip43,
   nav:['Пульт ведущего',
    rail('dashboard','Дашборд','Здесь начинается партия. На дашборде собраны герои, городские заведения и управление комнатой.'),
    rail('story','История','Открой эту вкладку, чтобы вести главу. Ты выбираешь путь партии и показываешь сцены игрокам.'),
    rail('battle','Бой','Здесь собраны противники, очередь ходов и пульт боя.'),
    rail('client','Клиент','Это лист твоего героя. Здесь меняют снаряжение и используют способности.'),
    rail('broadcast','Стример','Посмотри, какую сцену, бросок или результат боя сейчас видят зрители.'),
    rail('menu','Меню','Всё, что может пригодиться для проведения партии, и всё, что ещё ждёт своей полки 🙂'),
    rail('settings','Настройки','Здесь настраивается открытый экран. Для дашборда, боя и клиента доступны разные параметры.'),
    rail('reset','Масштаб 1:1','Верни исходные размеры элементов текущего экрана для этой комнаты.'),
    rail('pc','Обзор ПК','Открой весь настольный пульт. Правая панель остаётся под рукой.'),
    rail('desktop','Режим ПК','Переключись на полноразмерный пульт ведущего. Кнопка «Телефон» в шапке вернёт мобильный вид.')],
   dashboard:['Дашборд',heroes,stats44,
    ['.top-zone .zone-header-row','Управление партией','Меняй игровой день, здоровье и золото сразу у всей группы.'],
    ['#gm-dashboard-dock section:first-child','Город и отдых','Отсюда открываются магазин, таверна, церковь и банк. Здесь же можно устроить привал.'],
    ['#gm-dashboard-dock section:last-child','Комната','Открой своего героя, настройки экрана, дайсы или музыкальный плеер.']],
   battle:['Бой',battle,heroes,enemies,personal],
   story:['История',
    ['#streamChapterList|#storyLayout [data-a=desk-nav]','Выбор сцены','Выбери эпизод для предпросмотра. Кнопка «Вести партию отсюда» перенесёт в него всю группу.'],
    ['#streamSceneText|#startPanel','Чтение главы','Здесь появляются текст, реплика ведущего и варианты выбора. Стрелки листают слайды, кнопка озвучки управляет записью.'],
    ['#gb-r16-story-layers|#deskControls [data-a=desk-tray]','Управление эфиром','Внизу можно показать или скрыть игроков, врагов и журнал. На узком экране эти кнопки открываются через «Пульт».'],
    ['#deskControls .mplayer|#deskControls [data-a=desk-tray]','Музыка','Здесь меняют трек и громкость фоновой музыки. Голосом рассказчика управляет кнопка «Озвучка» у текста.']],
   broadcast:['Стример',
    ['.gb-app-panel[aria-label^="Стример"] iframe','Экран зрителей','Здесь ты видишь трансляцию своей комнаты. В эфир попадают открытая сцена, игровые карточки и результаты.'],
    ['#gm-mobile-nav [data-nav=settings]|.gb-app-panel[aria-label^="Стример"] header','Управление показом','Вернись к пульту, чтобы изменить вид трансляции или переключить сцену.']],
   pc:['Обзор ПК',battle,heroes,stats44,enemies,personal]
  };
  return GrivensburgGuide(groups);
 }
 function create(){
  const root=document.createElement('div');root.id='gm-screen';
  const canvas=document.createElement('div');canvas.id='gm-canvas';
  for(const selector of ['.main-header','.battle-hud-container','.content-wrapper'])canvas.append(document.querySelector(selector));
  root.append(canvas);
  // Move each surface once, before any embedded application is loaded. Resizing never reparents an iframe.
  for(const el of [...document.body.children])if(!['SCRIPT','STYLE','LINK'].includes(el.tagName)&&el.id!=='login-screen'&&!el.hasAttribute('data-viewport-panel')&&!(el.classList.contains('modal-overlay')&&el.id!=='streamerModal')&&!el.classList.contains('gb-personal-panel')&&!el.classList.contains('gm-viewer-panel'))root.append(el);
  document.body.append(root);
  const nav=document.createElement('nav');nav.id='gm-mobile-nav';nav.setAttribute('aria-label','Экраны ведущего');
  nav.innerHTML=`<strong>ГРИВЕНСБУРГ</strong>
   <button data-nav="dashboard" data-mode="dashboard" onclick="setGmView('dashboard')">Дашборд</button>
   <button data-nav="story" data-mode="story" onclick="setGmView('story')">История</button>
   <button data-nav="battle" data-mode="battle" onclick="setGmView('battle')">Бой</button>
   <button data-nav="client" data-mode="client" onclick="openGmClient()">Клиент</button>
   <button data-nav="broadcast" data-mode="broadcast" onclick="setGmView('broadcast')">Стример</button>
   <span class="gm-nav-space"></span>
   <button data-nav="menu" onclick="openGmTools()">☰ Меню</button>
   <button data-nav="settings" onclick="openGmViewSettings()">Настройки</button>
   <button data-nav="reset" onclick="gmResetZoom()" title="Вернуть исходные размеры этого экрана">Масштаб 1:1</button>
   <button data-nav="pc" data-mode="pc" onclick="setGmView('pc')">Обзор ПК</button>
   <button data-nav="desktop" onclick="setGmDevice('pc')">Режим ПК</button>`;
  root.append(nav);
  const hint=document.createElement('div');hint.id='gm-rotate-hint';hint.textContent='Поверните телефон горизонтально';document.body.append(hint);
  const safe=document.createElement('div');safe.style.cssText='position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';document.body.append(safe);
  let device='pc',view='pc',zoom=1,panX=0,panY=0,fit=1,sw=0,sh=0,stageW=1280,stageH=720,left=0,top=0,gesture=null,suppressUntil=0;
  const pointers=new Map();
  let scaleKey='',scales={};
  function savedScales(){try{return JSON.parse(localStorage.getItem(scaleKey)||localStorage.getItem('gb_gm_ui_scales_v1')||'{}')||{};}catch{return scales;}}
  const scaleFor=mode=>Math.max(75,Math.min(125,Number(scales[mode])||100));
  const uiScale=()=>scaleFor(view);
  function setUiScale(value,mode=view){
   scales={...savedScales(),[mode]:Math.max(75,Math.min(125,Number(value)||100))};
   if(scaleKey)try{localStorage.setItem(scaleKey,JSON.stringify(scales));}catch{}
   if(mode===view)resize();
  }
  function clampPan(){const extraW=Math.max(0,stageW*fit*zoom*(view==='pc'?uiScale()/100:1)-sw),extraH=Math.max(0,stageH*fit*zoom*(view==='pc'?uiScale()/100:1)-sh);panX=Math.max(-extraW/2,Math.min(extraW/2,panX));panY=Math.max(-extraH/2,Math.min(extraH/2,panY));}
  function resize(){
   const vv=w.visualViewport,c=getComputedStyle(safe);left=parseFloat(c.paddingLeft)||0;top=parseFloat(c.paddingTop)||0;
   sw=Math.max(1,(vv?vv.width*vv.scale:innerWidth)-left-(parseFloat(c.paddingRight)||0));sh=Math.max(1,(vv?vv.height*vv.scale:innerHeight)-top-(parseFloat(c.paddingBottom)||0));
   const unit=view==='pc'?1:uiScale()/100;stageW=Math.max(1280/unit,(720/unit)*sw/sh);stageH=stageW*sh/sw;
   const contentW=stageW-96,pcFit=Math.min(contentW/1920,stageH/1080);
   const vars={'--gm-stage-width':stageW+'px','--gm-stage-height':stageH+'px','--gm-content-width':contentW+'px','--gm-content-vw':contentW/100+'px',
    '--gm-dashboard-height':(stageH-192)+'px','--gm-dashboard-vh':(stageH-192)/100+'px',
    '--gm-pc-width':contentW/pcFit+'px','--gm-pc-height':stageH/pcFit+'px','--gm-pc-scale':pcFit,
    '--gm-pc-vw':contentW/pcFit/100+'px','--gm-pc-vh':stageH/pcFit/100+'px'};
   for(const[k,v]of Object.entries(vars))root.style.setProperty(k,v);
   document.documentElement.style.setProperty('--gm-vw',device==='phone'?stageW/100+'px':'1vw');
   document.documentElement.style.setProperty('--gm-vh',device==='phone'?stageH/100+'px':'1vh');
   if(device==='phone'){
    fit=Math.min(sw/stageW,sh/stageH);
    const nativeStory=sw<=980 && view==='story';
    root.toggleAttribute('data-native-story',nativeStory);
    if(nativeStory){
     const ratio=fit/unit;
     root.style.setProperty('--story-native-width',contentW*ratio+'px');
     root.style.setProperty('--story-native-height',stageH*ratio+'px');
     root.style.setProperty('--story-native-scale',String(1/ratio));
    }
    document.body.style.setProperty('--gm-nav-pixels',(96*fit)+'px');clampPan();
    const drawZoom=zoom*(view==='pc'?uiScale()/100:1);
    root.style.transform=`translate(${left+(sw-stageW*fit*drawZoom)/2+panX}px,${top+(sh-stageH*fit*drawZoom)/2+panY}px) scale(${fit*drawZoom})`;
   }else root.style.transform='';
   hint.hidden=device!=='phone'||sw>=sh||document.body.classList.contains('gm-client-open');
  }
  function reset(){zoom=1;panX=panY=0;gesture=null;pointers.clear();resize();}
  function markView(selected){nav.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('on',b.dataset.mode===selected);b.setAttribute('aria-pressed',b.dataset.mode===selected);});}
  function setView(next){view=next;root.dataset.view=next;document.body.dataset.gmView=next;markView(next);reset();}
  function setDevice(next){device=next==='phone'?'phone':'pc';document.body.classList.toggle('gm-phone',device==='phone');document.body.classList.toggle('gm-desktop',device==='pc');document.querySelectorAll('[data-device]').forEach(b=>{b.classList.toggle('on',b.dataset.device===device);b.setAttribute('aria-pressed',b.dataset.device===device)});setView(device==='phone'?'dashboard':'pc');}
  function point(e){return{x:e.clientX-left,y:e.clientY-top};}
  function pair(){const [a,b]=[...pointers.values()];return{d:Math.hypot(b.x-a.x,b.y-a.y),x:(a.x+b.x)/2,y:(a.y+b.y)/2};}
  function scrollTarget(el){
   for(let n=el;n&&n!==root;n=n.parentElement){const c=getComputedStyle(n),x=/auto|scroll/.test(c.overflowX)&&n.scrollWidth>n.clientWidth+2,y=/auto|scroll/.test(c.overflowY)&&n.scrollHeight>n.clientHeight+2;if(x||y)return{el:n,x,y,left:n.scrollLeft,top:n.scrollTop};}
   return null;
  }
  root.addEventListener('pointerdown',e=>{
   if(device!=='phone'||view!=='pc'||e.target.closest('input,select,textarea,button,.modal-overlay,[data-no-pan]'))return;
   pointers.set(e.pointerId,point(e));
   if(pointers.size===2){const p=pair();gesture={...p,zoom,panX,panY};suppressUntil=Date.now()+600;e.preventDefault();}
   else if(pointers.size===1){gesture={single:true,...point(e),panX,panY,moved:false,scroll:scrollTarget(e.target)};}
  });
  root.addEventListener('pointermove',e=>{
   if(!pointers.has(e.pointerId)||!gesture)return;
   pointers.set(e.pointerId,point(e));
   if(pointers.size>=2&&!gesture.single){
    const p=pair();zoom=Math.max(1,Math.min(4,gesture.zoom*p.d/Math.max(1,gesture.d)));
    const ratio=zoom/gesture.zoom;
    panX=(gesture.panX-(gesture.x-sw/2))*ratio+(p.x-sw/2);panY=(gesture.panY-(gesture.y-sh/2))*ratio+(p.y-sh/2);
    suppressUntil=Date.now()+600;resize();e.preventDefault();
   }else if(gesture.single){
    const dx=e.clientX-left-gesture.x,dy=e.clientY-top-gesture.y,sc=gesture.scroll;
    if(gesture.moved||Math.hypot(dx,dy)>7){
     if(sc&&((sc.y&&Math.abs(dy)>=Math.abs(dx))||(sc.x&&Math.abs(dx)>Math.abs(dy)))){sc.el.scrollTop=sc.top-dy/(fit*zoom);sc.el.scrollLeft=sc.left-dx/(fit*zoom);gesture.moved=true;}
     else if(zoom*(view==='pc'?uiScale()/100:1)>1){gesture.moved=true;panX=gesture.panX+dx;panY=gesture.panY+dy;resize();}
     if(gesture.moved){suppressUntil=Date.now()+600;e.preventDefault();}
    }
   }
  });
  function end(e){pointers.delete(e.pointerId);if(gesture&&!gesture.single)suppressUntil=Date.now()+600;gesture=null;}
  w.addEventListener('pointerup',end);w.addEventListener('pointercancel',end);
  root.addEventListener('click',e=>{if(Date.now()<suppressUntil){e.preventDefault();e.stopImmediatePropagation();}},true);
  root.addEventListener('wheel',e=>{if(device==='phone'&&view==='pc'&&(e.ctrlKey||e.metaKey)){e.preventDefault();zoom=Math.max(1,Math.min(4,zoom*Math.exp(-e.deltaY*.006)));resize();}},{passive:false});
  w.addEventListener('resize',resize);w.visualViewport?.addEventListener('resize',resize);w.visualViewport?.addEventListener('scroll',resize);
  function enterRoom(room){scaleKey='gb_gm_ui_scales_v2_'+room;scales=savedScales();setDevice('phone');}
  setDevice('phone');
  return{root,canvas,enterRoom,setDevice,setView,markView,reset,resize,setUiScale,scaleFor,guide:createGuide(),
   get device(){return device},get view(){return view},get uiScale(){return uiScale()}};
 }
 w.GrivensburgGmLayout={create};
})(window);
