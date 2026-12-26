/* Grivensburg HF45.4.6 · actions are evaluated only from a room snapshot and committed dice. */
(function(host){
"use strict";
const realm={CombatRules:host.CombatRules};
(function(root){
'use strict';
const TRAP_PRICE=2,AGGRO_RADIUS=2,W=11,H=7,N=W*H,C=root.CombatRules;
const xy=(x,y)=>x+y*W, X=p=>p%W,Y=p=>Math.floor(p/W);
const valid=p=>Number.isInteger(p)&&p>=0&&p<N;
const name=p=>valid(p)?'АБВГДЕЖЗИКЛ'[X(p)]+(Y(p)+1):'—';
const dist=(p,q)=>Math.abs(X(p)-X(q))+Math.abs(Y(p)-Y(q));
const around=p=>[p+1,p-W,p+W,p-1].filter(i=>valid(i)&&dist(i,p)===1);
const dup=o=>JSON.parse(JSON.stringify(o));
const alive=s=>Object.values(s.u).filter(a=>a.hp>0),at=(s,p)=>alive(s).filter(a=>a.p===p);
const free=(s,p)=>valid(p)&&!s.ob[p]&&!at(s,p).length;
const linked=(s,a)=>alive(s).some(b=>b.contact===a.id||a.contact===b.id);
const grade=(p,t)=>dist(p,t);
const options={trap:'Капкан',pass:'Уступи дорогу',spin:'Вихрь',aggro:'Агр',wolf:'Лютоволк',area:'Прицел'};
const role={warrior:'Варрен',priest:'Элира',rogue:'Шейд',archer:'Нэйра',mage:'Лиэль',bard:'Ривен',bandit:'Бандит',chief:'Главарь',bowman:'Стрелок',direwolf:'Лютоволк',wolf:'Волк'};
const base={warrior:43,priest:28,archer:25,rogue:25,bard:22,mage:22,bandit:24,chief:49,bowman:19,direwolf:22,wolf:16};
const cells=Array.from({length:N},(_,n)=>n);
function area(p,r,include=true){return cells.filter(i=>dist(i,p)<=r&&(include||i!==p))}
function affected(s,loc,except){return alive(s).filter(o=>loc.includes(o.p)&&o.id!==except)}
function openSide(s,ally,pathY){
 if(linked(s,ally)||ally.lock||ally.pinned||ally.stun||ally.frozen)return -1;
 const p=ally.p;
 const v=[p-W,p+W].find(i=>free(s,i)&&!s.traps.includes(i)&&Y(i)!==pathY);
 return v??-1
}
/* A step into a friendly cell is a complete horizontal transit. It cannot
   terminate on a friend. Side niches are reserved until the transit ends. */
function route(s,id,goals,config={}){
 // Во время поиска позиции неизменны. Лютоволк и его жертва могут делить клетку.
 const occupied=new Array(N);
 for(const u of alive(s))if(valid(u.p))(occupied[u.p]??=[]).push(u);
 const vacant=p=>valid(p)&&!s.ob[p]&&!occupied[p];
 const a=s.u[id],start=a.p,targets=goals.filter(p=>vacant(p)||p===start||config.trigger?.includes(p));
 if(!targets.length)return null;
 // Keep the real occupancy when choosing destinations. Only passing through
 // a concealed opponent is possible, never ending the move on that opponent.
 for(const p of config.mistTransit||[])occupied[p]=null;
 // Поиск для ИИ ведёт маску разных перехватчиков. Повторное пересечение
 // одной зоны не добавляет риска. При равенстве выбираем короткий путь.
 const risk=config.risk,open=[{p:start,path:[start],yield:[],mask:0,cost:0}],seen=new Set();
 const order=(a,b)=>a.cost-b.cost||a.path.length-b.path.length||a.yield.length-b.yield.length;
 while(open.length){
  open.sort(order);
  const v=open.shift(),p=v.p,key=p+v.mask*N;
  if(seen.has(key))continue;seen.add(key);
  if(targets.includes(p))return {p,path:v.path,yield:v.yield};
  // Риск засчитывается при выходе из клетки, включая стартовую. На последней
  // клетке и в клетках временно уступивших союзников проверок нет.
  const mask=v.mask|(risk?risk[p]:0),offset=mask*N;
  let cost=v.cost;
  for(let added=mask^v.mask;added;added&=added-1)cost++;
  for(let to of around(p)){
   if(seen.has(offset+to)||s.ob[to])continue;
   let via=[],motion=[];
   if(!config.mist&&occupied[to]){
    if(!s.allow||Y(p)!==Y(to))continue;
    const dx=to-p;
    while(valid(to)&&Y(p)===Y(to)&&!s.ob[to]&&occupied[to]){
     const occupants=occupied[to],friend=occupants[0];
     if(occupants.length!==1||friend.id===id||friend.bad!==a.bad)break;
     const side=openSide(s,friend,Y(p));if(side<0)break;
     via.push(to);motion.push({id:friend.id,origin:to,side,step:v.path.length+via.length-1});to+=dx
    }
    if(!vacant(to)||Y(to)!==Y(p)||seen.has(offset+to))continue
   }
   open.push({p:to,path:v.path.concat(via,to),yield:v.yield.concat(motion),mask,cost})
  }
 }
 return null
}
function interceptors(s,id,goalId){
 const m=s.u[id];
 if(!m||!m.hp||m.hidden)return [];
 return alive(s).filter(g=>g.bad!==m.bad&&g.id!==goalId&&g.t!=='bowman'&&(!g.used||(g.hidden&&g.t==='rogue'))&&!g.lock&&!g.frozen&&!g.pinned&&(!g.hidden||g.t==='rogue'))
}
function intercept(s,plan,id,goalId){
 const events=[];
 if(!plan||plan.path.length<2)return events;
 // На одном шаге реакция из тумана идёт до попытки остановить бегущего.
 const candidates=interceptors(s,id,goalId);
 // The outer loop orders by path distance. For ties keep the full initial
 // initiative order, even when a defender has already acted this round.
 if(candidates.length>1){
  const ids=s.interceptOrder||s.queue?.map(b=>b.id)||[];
  const rank=k=>{const i=ids.indexOf(k);return i<0?Infinity:i};
  candidates.sort((a,b)=>Number(!!b.hidden)-Number(!!a.hidden)||rank(a.id)-rank(b.id)||
    (b.init||0)-(a.init||0)||a.id.localeCompare(b.id))
 }
 for(let step=0;step<plan.path.length-1;step++){
  const yielding=plan.yield.some(a=>a.step===step);
  const pt=plan.path[step];
  for(const g of candidates){
   if(yielding&&!g.hidden)continue;
   if(dist(pt,g.p)!==1||events.some(u=>u.id===g.id))continue;
   const event={id:g.id,step,pt};
   if(g.t==='rogue'&&g.hidden)event.glance=true;
   events.push(event)
  }
 }
 return events
}
root.Arena={TRAP_PRICE,AGGRO_RADIUS,W,H,N,xy,X,Y,name,dist,valid,cells,around,area,free,linked,at,alive,dup,role,options,route,interceptors,intercept};
})(realm);
(function(g){
 const A=g.Arena,all={},p=(type,x,y,w=1,h=1)=>({type,x,y,w,h});
 const props={tree:'Старый дуб',pillar:'Каменная колонна',table:'Дубовый стол',bush:'Лесной куст',heap:'Завал',stage:'Помост',wall:'Стена'};
 const roster=[[8,2],[8,5],[7,3],[10,4],[9,0],[9,6],[10,2],[7,0],[6,6],[9,3]];
 function map(id,theme,name,place,note,items,friends,front=roster,shooters=[]){
  let ob={},high={},used=new Set();
  for(let item of items)for(let dx=0;dx<item.w;dx++)for(let dy=0;dy<item.h;dy++){
   const k=A.xy(item.x+dx,item.y+dy);
   if(ob[k]||high[k]||!A.valid(k))throw Error('Пересечение объектов');
   if(item.type==='stage')high[k]=1;else ob[k]=item.type
  }
  const slots=list=>list.map(([x,y])=>{const k=A.xy(x,y);if(used.has(k)||ob[k]||!A.valid(k))throw Error('Место занято '+id+' '+k);used.add(k);return k});
  all[id]={id,theme,name,place,note,props:items,ob,high,friends:slots(friends),melee:slots(front),shooters:slots(shooters)}
 }
 map('forest','wolves','Волчья поляна','Лес','Дуб закрывает выстрел. У куста можно укрыться. За стаей ждёт лютоволк.',
 [p('tree',5,1,2,2),p('bush',1,4,2,2)],[[3,3],[2,0],[0,2],[0,5],[3,6],[1,6]],[[8,2],[8,5],[6,4],[9,0],[1,3],[10,4],[9,6],[10,2],[7,0],[6,6]]);
 map('drains','rats','Старый коллектор','Канализация','Колонна закрывает обзор. За завалом можно спрятаться от выстрела.',
 [p('pillar',5,2,1,2),p('heap',3,4,2,2)],[[3,3],[2,1],[0,2],[2,5],[3,6],[0,6]]);
 map('hall','bandits','Зал графа','Усадьба','Зал пуст. Прикройте стрелков и следите за открытыми флангами.',
 [],[[3,3],[2,0],[0,2],[1,5],[3,6],[0,6]],
 [[7,3],[7,5],[6,0],[9,6],[9,4],[6,2]],[[9,1],[10,3],[10,5],[8,0],[8,4],[10,0],[8,2],[7,6]]);

 // Masks share the eleven-column cell numbering with the full arena.
 // The rows behind a compact battlefield are sealed, never extra terrain.
 const plans44=new Map();
 const rowCount=cfg=>cfg.classic?7:cfg.n===2?3:cfg.n<=4?5:7;
 function layout(cfg){
  const base=all[cfg.field],rows=rowCount(cfg);
  if(cfg.classic)return {...base,rows};
  const tag=cfg.field+':'+rows;
  if(plans44.has(tag))return plans44.get(tag);
  const hall=cfg.field==='hall',forest=cfg.field==='forest';
  let items,melee,shooters=[];
  if(rows===3){
   items=hall?base.props:[p(forest?'bush':'heap',5,1,2,1)];
   melee=hall?[[7,1],[8,0],[8,2]]:[[7,1],[8,0],[8,2],[10,1]];
   if(hall)shooters=[[10,1]]
  }else if(rows===5){
   if(hall){
    items=base.props;
    melee=[[7,2],[7,0],[7,4],[9,3],[6,1],[6,3]];
    shooters=[[9,0],[10,4],[10,2]]
   }else{
    items=forest?[p('tree',5,1,2,2),p('bush',5,4,2,1)]:
                  [p('pillar',5,0,1,2),p('heap',5,3,2,1)];
    melee=[[7,2],[8,forest?1:0],[8,4],[10,1],[10,3],forest?[7,0]:[6,0]]
   }
  }else{
   // Keep all four sides of the front rank open, including the bottom file.
   items=hall?base.props:
     forest?[p('tree',5,1,2,2),p('bush',5,5,2,2)]:
            [p('pillar',5,2,1,2),p('heap',5,4,2,2)];
   melee=hall?[[7,3],[7,5],[6,0],[9,6],[9,4],[6,2]]:
              [[7,3],[8,1],[8,5],[10,3],[10,0],[10,6],[forest?7:6,0],[forest?7:6,6],[9,2],[9,4]];
   if(hall)shooters=[[9,1],[10,3],[10,5],[8,0],[8,4],[10,0],[8,2],[7,6]]
  }
  const ob={},high={},reserved=new Set();
  for(let cell=A.W*rows;cell<A.N;cell++)ob[cell]='edge';
  for(const b of items)for(let y=b.y;y<b.y+b.h;y++)for(let x=b.x;x<b.x+b.w;x++){
   const cell=A.xy(x,y);
   if(x<0||x>=A.W||y<0||y>=rows||ob[cell]||high[cell])throw Error('Пересечение объектов '+tag);
   if(b.type==='stage')high[cell]=1;else ob[cell]=b.type
  }
  const slots=list=>list.map(([x,y])=>{
   const cell=A.xy(x,y);
   if(x<0||x>=A.W||y<0||y>=rows||reserved.has(cell)||ob[cell])throw Error('Недоступная позиция '+tag+' '+A.name(cell));
   reserved.add(cell);return cell
  });
  const room={id:base.id,theme:base.theme,name:base.name,place:base.place,rows,props:items,ob,high,melee:slots(melee),shooters:slots(shooters)};
  plans44.set(tag,room);return room
 }
 g.Fields={all,props,rowCount,layout};
})(realm);

/* Геометрия боевого поля. Никаких случайных чисел и обращений к DOM.
   Попадание, предпросмотр и автоматический ход используют один и тот же луч. */
(function(g){
'use strict';
const A=g.Arena,{X,Y,valid,W,N,around}=A;
const opaque=t=>t==='tree'||t==='pillar'||t==='wall';
const level=(s,p)=>s.high?.[p]?1:0;
const neighbours=A.cells.map(around);
const rays=new Array(N*N);
const steps=(p,q)=>Math.max(Math.abs(X(p)-X(q)),Math.abs(Y(p)-Y(q)));
const occupied=s=>new Set(A.alive(s).map(a=>a.p));
const movable=a=>a&&a.hp>0&&!a.frozen&&!a.lock&&!a.stun&&!a.pinned&&!a.pinnedTo;
/* Проход через центры клеток. Время пересечения вертикальной и горизонтальной
   границы сравнивается целыми числами, поэтому луч симметричен при смене сторон.
   Одного касания угла мало. Сомкнутые углы двух глухих преград не пропускают. */
function ray(p,q){
 const key=p*N+q;
 if(rays[key])return rays[key];
 const dx=X(q)-X(p),dy=Y(q)-Y(p),hx=Math.sign(dx),hy=W*Math.sign(dy);
 const nx=Math.abs(dx),ny=Math.abs(dy),path=[p],corners=[];
 let ix=0,iy=0;
 while(ix<nx||iy<ny){
  const cmp=(2*ix+1)*ny-(2*iy+1)*nx;
  if(cmp===0)corners.push([path.length,p+hx,p+hy]);
  if(cmp<=0){p+=hx;ix++}
  if(cmp>=0){p+=hy;iy++}
  path.push(p)
 }
 return rays[key]={path:Object.freeze(path),corners}
}
function stop(ob,r){
 const {path,corners}=r;
 let c=0;
 for(let i=1;i<path.length;i++){
  if(c<corners.length&&corners[c][0]===i){
   const [,u,v]=corners[c++];
   if(opaque(ob[u])&&opaque(ob[v]))return Math.min(u,v)
  }
  if(opaque(ob[path[i]]))return path[i]
 }
 return null
}
function line(s,from,to){
 if(!valid(from)||!valid(to))return {path:[],blocked:true,block:null,cover:false,penalty:0,low:[]};
 const r=ray(from,to),{path}=r,ob=s.ob,block=stop(ob,r),low=[];
 let penalty=0,cover=false;
 // Один куст 2×2 считается один раз от ближайшего края. Вплотную к цели
 // даёт +1 защиты. Одна свободная клетка с любой стороны мешает обоим.
 if(block===null){
  for(let i=1;i<path.length-1;i++){
   const first=path[i],t=ob[first];if(!t)continue;
   low.push(first);
   while(i+1<path.length-1&&ob[path[i+1]]===t)low.push(path[++i]);
   const left=steps(from,first),right=steps(to,path[i]);
   if(right===1)cover=true;
   if(left===2||right===2)penalty=1
  }
 }
 return {path,blocked:block!==null,block,cover,penalty,low}
}
// Перепад высоты непроходим для обычного хода, тумана и уступающего союзника.
// Временная маска не меняет исходное поле.
function flat(s,h){
 if(!s.high||!Object.keys(s.high).length)return s;
 const ob={...s.ob};
 for(let p=0;p<N;p++)if(level(s,p)!==h)ob[p]='wall';
 return {...s,ob}
}
function route(s,id,goals,config={}){
 const a=s.u[id];if(!a||!a.hp||!goals.length)return null;
 if(!movable(a))return goals.includes(a.p)?{p:a.p,path:[a.p],yield:[]}:null;
 const transit=[],trigger=[];
 if(a.bad){
  for(const shade of A.alive(s)){
   if(shade.t!=='rogue'||!shade.hidden||shade.bad||shade.pinned||level(s,shade.p)!==level(s,a.p))continue;
   // Hitting a hidden occupied trap stops the runner at its near edge. It
   // cannot finish on the rogue or push the concealed unit out of the cell.
   if(s.traps.includes(shade.p)){transit.push(shade.p);trigger.push(shade.p);continue}
   if(!A.interceptors(s,id,config.goalId).some(b=>!b.hidden&&A.dist(b.p,shade.p)===1&&eligible44(s,a,b,shade.p)))transit.push(shade.p)
  }
  config={...config,mistTransit:transit,trigger};
 }
 return A.route(flat(s,level(s,a.p)),id,goals,config)
}
function eligible44(s,a,b,pt){
 if(!movable(b)||b.guard||b.isRanged||level(s,pt)!==level(s,b.p))return false;
 if(!b.bad&&!b.meleeKit)return false;
 return b.contact===a.id||a.contact===b.id||!A.linked(s,b)
}
function guards(s,trail,id,goalId=null){
 const a=s.u[id];
 return A.intercept(s,trail,id,goalId).filter(({id:key,pt})=>eligible44(s,a,s.u[key],pt))
}
// На одной высоте все пути используют одни и те же проверки готовности.
// Скрытый разбойник сохраняет удар, но враг не знает о нём при выборе пути.
function approachSafe(s,id,goals,goalId=null){
 const a=s.u[id];
 if(!a?.bad||!movable(a)||a.hidden||!goals.length||goals.includes(a.p))return route(s,id,goals);
 let risk=null,bit=1;
 for(const b of A.interceptors(s,id,goalId)){
  if(b.hidden||!eligible44(s,a,b,a.p))continue;
  // Если перехват уже на старте, его нельзя избежать ни на одном пути.
  // Сама попытка всё равно рассчитывается в guards().
  if(A.dist(a.p,b.p)===1)continue;
  risk??=new Uint32Array(N);
  for(const p of neighbours[b.p])risk[p]|=bit;
  bit*=2
 }
 return route(s,id,goals,{risk,goalId})
}
function aim(s,id,target,trail){
 return {...trail,guards:guards(s,trail,id),line:line(s,trail.p,target.p)}
}
// Смещение является частью конкретного выстрела. Выбирать произвольную
// клетку нельзя. Обычная траектория сначала пробует 1–2 шага вверх или вниз.
function shift(s,id,targetId){
 const a=s.u[id],t=s.u[targetId];
 if(!movable(a)||!t||!t.hp||stop(s.ob,ray(a.p,t.p))===null)return null;
 const start=a.p,busy=occupied(s),f=flat(s,level(s,start));
 const clear=p=>stop(s.ob,ray(p,t.p))===null;
 let dirs=[-W,W];
 for(let n=1;n<=2;n++){
  dirs=dirs.filter(d=>valid(start+n*d)&&!busy.has(start+n*d)&&!f.ob[start+n*d]);
  for(const d of dirs){
   const p=start+n*d;
   if(clear(p))return aim(s,id,t,{p,path:n===1?[start,p]:[start,start+d,p],yield:[]})
  }
 }
 const goals=[];
 let lower=Infinity;
 for(let p=0;p<N;p++)if(!busy.has(p)&&!f.ob[p]&&clear(p)){
  goals.push(p);lower=Math.min(lower,A.dist(start,p))
 }
 if(!goals.length)return null;
 // При равной длине сохраняем вертикальный подход к диагонали, затем шаг
 // к противнику. Если прямой проход свободен и совпадает с нижней границей
 // длины, перебирать пути в массовом прогоне уже не нужно.
 const forward=Math.sign(X(t.p)-X(start))||(a.bad?-1:1);
 function straight(len){
  for(let side=0;side<=len;side++){
   for(const sign of side?[forward,-forward]:[1]){
    const x=X(start)+sign*side;if(x<0||x>=W)continue;
    for(const dir of [-W,W]){
     const vertical=len-side,p=start+dir*vertical+side*sign;
     if(!valid(p)||busy.has(p)||f.ob[p]||!clear(p))continue;
     const path=[start];
     for(let j=1;j<=vertical;j++)path.push(start+j*dir);
     for(let j=1;j<=side;j++)path.push(start+vertical*dir+j*sign);
     if(!path.some((k,j)=>j&&(busy.has(k)||f.ob[k])))return aim(s,id,t,{p,path,yield:[]})
    }
   }
  }
 }
 const direct=straight(lower);
 if(direct)return direct;
 const trail=route(s,id,goals);
 if(!trail)return null;
 const len=trail.path.length-1;
 return (len!==lower&&straight(len))||aim(s,id,t,trail)
}
function stairs(s,id){
 const a=s.u[id];if(!movable(a)||!s.high)return [];
 return neighbours[a.p].filter(p=>level(s,p)!==level(s,a.p)&&A.free(s,p))
}
// Простой путь до края площадки. При преграде, обходе или проходе через
// союзника решение отдаётся полному поиску. Безопасность не влияет на длину.
function approach(f,start,near,busy,mist){
 let min=Infinity;
 for(const q of near)min=Math.min(min,A.dist(start,q));
 for(const q of near){
  if(A.dist(start,q)!==min)continue;
  const dx=Math.sign(X(q)-X(start)),dy=Math.sign(Y(q)-Y(start))*W;
  for(const first of [dx>0?dx:dy,dx>0?dy:dx]){
   let p=start;
   const path=[start];
   while(p!==q){
    p+=X(p)===X(q)?dy:Y(p)===Y(q)?dx:first;
    if(f.ob[p]||(!mist&&busy.has(p)))break;
    path.push(p)
   }
   if(path.at(-1)===q)return {path,p:q,yield:[]}
  }
 }
 return null
}
// Подсветка целей многократно запрашивает один и тот же маршрут. Кэш
// привязан к снимку боя и проверяет мутации, влияющие на путь и перехваты.
const cached=new WeakMap();
function signature(s,id,config){
 let key=id+'|'+Number(!!config.mist)+'|'+Number(!!s.allow)+'|'+s.traps.join(',')+'|';
 for(const p in s.high)if(s.high[p])key+='h'+p;
 for(const p in s.ob)if(s.ob[p])key+='x'+p;
 for(const k in s.u){
  const a=s.u[k];
  if(a.hp<=0)continue;
  const flags=(a.bad?1:0)|(a.lock?2:0)|(a.frozen?4:0)|(a.pinned?8:0)|(a.pinnedTo?16:0)|
   (a.stun?32:0)|(a.used?64:0)|(a.hidden?128:0)|(a.isRanged?256:0)|(a.guard?512:0);
  key+='|'+a.id+','+a.t+','+a.p+','+flags+','+(a.contact||'')
 }
 return key
}
// Ровно один перепад за основное действие. Дойти до края можно с другого
// конца площадки, а за верхней/нижней ступенью герой остаётся до нового хода.
function stairOptions(s,id,config={}){
 const a=s.u[id];if(!movable(a)||!s.high||!Object.keys(s.high).length)return [];
 const key=signature(s,id,config)+'|'+(s.interceptOrder||[]).join(','),old=cached.get(s);
 if(old?.key===key)return old.trails;
 const h=level(s,a.p),f=flat(s,h),busy=occupied(s),trails=[];
 for(let p=0;p<N;p++){
  if(level(s,p)===h||s.ob[p]||busy.has(p))continue;
  const near=neighbours[p].filter(k=>!f.ob[k]&&(!busy.has(k)||k===a.p));
  if(!near.length)continue;
  const way=approach(f,a.p,near,busy,config.mist)||route(s,id,near,config);if(!way)continue;
  const trail={p,path:[...way.path,p],yield:way.yield,climb:h?-1:1};
  trail.guards=config.mist?[]:guards(s,trail,id);trails.push(trail)
 }
 trails.sort((a,b)=>a.path.length-b.path.length||a.guards.length-b.guards.length||a.p-b.p);
 cached.set(s,{key,trails});return trails
}
function planStairs(s,id,goals,config={}){
 const a=s.u[id];if(!movable(a)||!s.high)return null;
 const targets=goals.filter(p=>valid(p)&&!s.ob[p]&&level(s,p)!==level(s,a.p));
 if(!targets.length)return null;
 const trails=stairOptions(s,id,config);
 const direct=trails.find(v=>targets.includes(v.p));if(direct)return direct;
 // Если цель не на краю площадки, проверяем вторую часть пути на её
 // уровне. До следующего хода эту часть пути не выполняем.
 let best=null,cost=Infinity;
 const dst=flat(s,1-level(s,a.p));
 for(const t of trails){
  if(t.path.length>=cost)break;
  const next=route({...dst,u:{...s.u,[id]:{...a,p:t.p}}},id,targets,config);
  if(next&&next.path.length+t.path.length<cost){best=t;cost=next.path.length+t.path.length}
 }
 return best
}
g.Sight={opaque,line,shift,route,approachSafe,guards,level,stairs,planStairs,stairOptions};
})(realm);


(function(g){
'use strict';
const {Arena:A,CombatRules:C,Sight:G}=g;
const roster=['warrior','priest','archer','mage','rogue','bard'];
const spells={
 rain:{key:'spell_fire_rain',subtype:'attack',manaCost:12,spellIntPercent:-25,damageType:'fire',burns:true,burnTurns:1},
 fire:{key:'scroll_fire',subtype:'attack',manaCost:17,spellIntPercent:50,damageType:'fire',burns:true,burnTurns:2},
 spark:{key:'trick_spark',subtype:'attack',manaCost:5,spellIntPercent:15,damageType:'fire',burns:true,burnTurns:1,cantrip:true},
 ice:{key:'trick_icebolt',subtype:'attack',manaCost:5,spellIntPercent:10,freezes:true,cantrip:true}
};
const names={attack:'Атака',fire:'Огненный шар',spark:'Огненная стрела',ice:'Ледяная стрела',heal:'Исцеляющий луч',spin:'Вихрь',power:'Усиленный удар',aggro:'Агр на месте',charge:'Рывок и агр',block:'Глухая оборона',trap:'Капкан',shadow:'Удар из тени',song:'Качевый риф',retreat:'Отступить',climb:'Подняться',descend:'Спуститься',pass:'Пропустить ход',double:'Две стрелы в цель',mark:'Метка охотника',potion:'Зелье здоровья',howl:'Устрашающий вой',jump:'Прыжок',roar:'Ярость бандитов',prayer:'Божья защита',empower:'Влить аркану'};
names.staff='Разряд посоха';names.wait='Ожидание';names.potionmp='Зелье маны';names.empower50='Влить 50%';
names.rain='Огненный дождь';
names.faithMana='Вера → мана';names.hamstring='Подрезать сухожилие';
const rainCenters43=new Map();
function rainCenters(s){
 const rows=s.rows||7;
 if(!rainCenters43.has(rows))rainCenters43.set(rows,Object.freeze(A.cells.filter(
  p=>A.X(p)>0&&A.X(p)<A.W-1&&A.Y(p)>0&&A.Y(p)<rows-1
 )));
 return rainCenters43.get(rows)
}
function rainCells(p){
 const area=[];
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)area.push(p+dy*A.W+dx);
 return area
}
const bow=t=>t==='archer'||t==='bowman';
const ranged=a=>!!a.isRanged||['mage','bard','archer'].includes(a.t);
const team=(s,bad)=>A.alive(s).filter(a=>a.bad===bad);
const boss=a=>['ratKing','chief','direwolf'].includes(a.t);
const same=(s,p,q)=>G.level(s,p)===G.level(s,q);
const sides=(s,p)=>A.around(p).filter(q=>A.Y(q)<(s.rows||7)&&same(s,p,q));
const ids=arr=>arr.map(t=>t.id);
const blocked=a=>a.frozen||a.stun||a.pinned;
function rng(s){
 // Разные начальные значения дают несвязанные броски первого бойца.
 let z=s.seed=(s.seed+0x6D2B79F5)>>>0;
 z=Math.imul(z^(z>>>15),z|1);
 z^=z+Math.imul(z^(z>>>7),z|61);
 return ((z^(z>>>14))>>>0)/4294967296
}
function newRound(s){
 s.round++;
 for(const a of A.alive(s)){
  a.used=false;
  if(!a.bad)expirePrayer(s,a);
  if(a.songUntil<s.round)a.song=0;
  if(a.markUntil<s.round)a.hunted=false;
  if(a.armorUntil<s.round)a.armor=0;
  if(a.furyUntil<s.round)a.fury=0;
  if(a.fearUntil<s.round)a.fear=0
 }
 s.queue=C.buildQueue(A.alive(s).map(a=>({id:a.id,init:a.init,type:a.bad?'enemy':'player',name:a.name})),()=>rng(s));
 if(s.cfg.first&&s.round===1&&!s.stage){
  const i=s.queue.findIndex(q=>q.id===s.cfg.first);
  if(i>0)s.queue.unshift(s.queue.splice(i,1)[0])
 }
 s.interceptOrder=s.queue.map(b=>b.id)
}
// The short hall has a sealed back edge. Logical movement, aim, pathfinding,
// lane highlights and both cameras share the same active row count.
// The room owns the actors. Only combat data is copied, never account identifiers,
// purchase logs, narration, dice history, portraits or the item database.
const values=x=>Object.values(x||{}), arr=x=>Array.isArray(x)?x:values(x);
const number=(v,d=0)=>Number.isFinite(Number(v))?Number(v):d;
const plain=x=>JSON.parse(JSON.stringify(x));
const select=(x,keys)=>Object.fromEntries(keys.split(' ').filter(k=>x[k]!=null).map(k=>[k,x[k]]));
const enemyNames={fat_rat:'rat',rat_king:'ratKing',wild_wolf:'wolf',direwolf:'direwolf',alfa_wolf:'direwolf',bandit_leader:'chief',bandit_boss:'chief',bandit:'bandit',bandit_archer:'bowman'};
const getItems=opts=>opts.items||globalThis.masterItemsDB||globalThis.itemsDB||{};
function identify(t,p){
 const letter=p.gender==='female'?'F':'M',n=number(p.portrait,1);
 const variant=t+letter+(letter==='F'&&(['mage','warrior'].includes(t)&&n===2||t==='priest'&&n===4)||letter==='M'&&t==='bard'&&n===2?'2':'1');
 const ordinal=t==='priest'?(letter==='F'?(n===4?4:1):2):t==='mage'&&letter==='M'?3:t==='warrior'&&n===2?2:Number(variant.at(-1));
 return {variant,seatKey:t+'_'+(letter==='F'?'female':'male')+'_drow_base_'+ordinal}
}
function player(id,p,opts){
 const items=getItems(opts), cls=p.cls==='rogue'?'archer':p.cls;
 if(!C.CLASS_TABLE[cls])throw Error('Неизвестный герой '+id);
 const slots={...p.slots}, t=C.isRogue({cls,slots})?'rogue':cls;
 const level=C.heroLevel(p),gear={atk:0,def:0,init:0,luck:0,critChance:0,critPower:0};
 let hasLight=false;
 for(const [slot,key] of Object.entries(slots)){
  if(/^magic/.test(slot))continue;
  const it=items[key]||{};
  hasLight ||= !!it.isLight;
  for(const k of Object.keys(gear)){
   if(k==='init'){if(C.canEquip(it,cls,slot))gear.init+=number(it.stats?.init)}
   else gear[k]+=number(it.stats?.[k])+number(it[k])
  }
 }
 const world={day:opts.day||1,battleNo:opts.number??1,round:opts.round||1};
 const stats=C.heroStats({...p,cls,slots},items);
 const vit=C.vitalsWithPrayer({...p,cls},world,stats.total);
 const total=C.prayerStats(stats.total,p,world);
 const combat=C.computeCombatValues({cls,level,total,gear,isRogue:t==='rogue',dualDaggers:t==='rogue',isDark:!!opts.isDark,hasLight});
 const inv=values(p.inv),hand=slots.mainhand||'', mh=items[hand]||{};
 const keys=Object.entries(slots).filter(([k])=>k.startsWith('magic')).map(([,v])=>v);
 const known=[...keys,...values(p.knownSpells),...values(p.learnedSpells)];
 const has=(key)=>known.includes(key)||inv.includes(key);
 const powers=t==='mage'||t==='priest',maxResource=cls==='archer'?0:powers?100:vit.maxResource;
 const max=number(p.maxHP,vit.maxHP), maxMP=number(p.maxMP,vit.maxMP);
 const priestRay=t==='priest'&&/wand|staff/.test(mh.equipmentKind||hand);
 const twoHanded=!!mh.isTwoHanded||/two_hand|twohand|double_axe/.test(hand);
 // HF45 stores faith/arcana in power and rage/mood in resource.
 const resource=cls==='archer'?0:number(powers?p.power:p.resource,t==='warrior'?C.rageOnBattleStart(0,0,world.day,maxResource):0);
 const concealed=p.hidden46?.battleNo===world.battleNo?p.hidden46.hidden:p.hidden;
 const facts=select(p,'drunk hangoverAfterBattle effects prayer prayers song mercenary companionKey secondWindDay meditateUsedDay inspiringSong fortuneCharges race raceBonus gender portrait resourcePools');
 if(facts.effects)facts.effects=values(facts.effects);
 return {id,t,type:t,cls,bad:false,facingX:1,name:p.name||A.role[t]||id,...identify(t,p),slots,
  init:combat.init,hp:Math.max(0,number(p.hp,max)),max,maxHP:max,mp:Math.max(0,number(p.mp,maxMP)),maxMP,resource,maxResource,level,combat,total,gear,
  hidden:t==='rogue'&&concealed!==false,turn:0,used:false,isRanged:priestRay||['archer','mage','bard'].includes(t),twoHanded,
  meleeKit:t==='warrior'||t==='rogue'||t==='priest'&&!priestRay&&!!hand&&/sword|axe|mace|dagger|knife|spear|hammer|club|weapon/.test(mh.equipmentKind||hand),
  canBow:/bow/.test(hand),canFire:has('scroll_fire'),canRain:has('spell_fire_rain')||has('scroll_fire_rain'),canAggro:has('scroll_aggro'),
  hasShield:/shield/.test(slots.offhand||'')||items[slots.offhand]?.equipmentKind==='shield',
  pots:inv.filter(k=>k==='potion_hp').length,mpPots:inv.filter(k=>k==='potion_mp').length,trapCount:inv.filter(k=>k==='trap').length,
  secondWindDay:p.secondWindDay,ordinaryMaxHP:p.resourcePools?.hpBaseMax||(vit.temporaryMaxHP?vit.ordinaryMaxHP:max),
  tempHP:Math.min(number(p.hp),C.resourceView(p,vit).hp.temporary),hasLight,
  baseStats:stats.total,hasPrayer:!!C.activePrayer(p,world,'god_protection'),
  mercenary:!!p.mercenary,facts}
}
// Compute the cap just once, even across ready, reload and phase-change transactions.
function boostWolf(e){
 if(!['direwolf','alfa_wolf'].includes(e.key||e.enemyKey||e.type)||e.hp46Boost)return e;
 const cap=number(e.maxHP,e.hp||e.currentHP),raised=Math.ceil(cap*11/10);
 if(!cap)return e;
 const current=number(e.currentHP,number(e.hp,cap));
 return {...e,hp:raised,maxHP:raised,currentHP:current===cap?raised:current,hp46Boost:true}
}
function numbered(s){
 const labels=new Map();
 for(const a of values(s.u).filter(o=>o.bad)){
  const name=a.name.trim();if(!labels.has(name))labels.set(name,[]);
  labels.get(name).push(a)
 }
 const used=new Set([...labels.keys()]);
 for(const [base,group] of labels)if(group.length>1){
   let n=1;
   for(const member of group){
    while(used.has(base+' '+n))n++;
    member.name=base+' '+n++;used.add(member.name)
   }
 }
 for(const row of arr(s.queue))if(s.u[row.id]?.bad)row.name=s.u[row.id].name;
}
function enemy(id,e){
 e=boostWolf(e);
 const key=e.key||e.enemyKey||e.type||'bandit', t=enemyNames[key]||(['rat','ratKing','wolf','direwolf','chief','bowman'].includes(key)?key:(e.isRanged?'bowman':'bandit'));
 const max=number(e.maxHP,e.hp||e.currentHP), hp=number(e.currentHP,number(e.hp,max));
 return {id,t,key,type:t,name:e.name||A.role[t]||id,bad:true,facingX:-1,hp,max,maxHP:max,mp:0,maxMP:0,turn:0,used:false,human:e.human??['chief','bandit','bowman'].includes(t),
  isBoss:boss({t}),atk:number(e.atk,1),init:number(e.init),isRanged:t==='bowman'||!!e.isRanged,slots:e.slots,hidden:false,
  ...(t==='direwolf'?{ballDropped:!!(e.ballDropped||e.enraged),enraged:!!e.enraged}:{}),
  facts:select(e,'slots potions maxHP atk human phase')};
}
const firstOf=(s,t)=>values(s.u).find(a=>a.t===t&&a.hp>0);
const dire=s=>values(s.u).find(a=>a.t==='direwolf');
function lineUp(s){
 const layout=g.Fields.layout(s.cfg), mid=(layout.rows-1)/2;
 Object.assign(s,plain({rows:layout.rows,props:layout.props,ob:layout.ob,high:layout.high}));
 const taken=new Set(),all=A.cells.filter(p=>A.Y(p)<layout.rows&&!s.ob[p]);
 function seat(a,preferred,hero){
  const cells=all.filter(p=>hero?A.X(p)<4:A.X(p)>=5);
  const slot=preferred.concat(cells).find(p=>A.valid(p)&&!taken.has(p)&&!s.ob[p]&&A.Y(p)<layout.rows);
  if(slot==null)throw Error('Нет места для '+a.name);
  a.p=slot;taken.add(slot)
 }
 for(const a of team(s,true))seat(a,a.t==='bowman'?layout.shooters:layout.melee,false);
 const party=team(s,false),front=party.filter(a=>!a.isRanged).sort((a,b)=>Number(b.t==='warrior')-Number(a.t==='warrior'));
 const back=party.filter(a=>a.isRanged);
 const screen=front.length===1?[mid]:front.length===2?(layout.rows===3?[1]:layout.rows===5?[3,1]:[4,1]):[mid,...Array.from({length:mid},(_,i)=>2*i+1).filter(k=>k!==mid)];
 const reserve=[A.xy(1,mid),A.xy(1,0),A.xy(1,layout.rows-1)];
 for(const a of front)seat(a,screen.slice(0,mid).map(y=>A.xy(3,y)).concat(reserve),true);
 const rear=back.length===1?[[0,mid]]:back.length===2?[[0,layout.rows===3?0:1],[0,layout.rows===3?2:layout.rows-2]]:[[0,0],[1,mid],[0,layout.rows-1]];
 for(const a of back)seat(a,rear.map(([x,y])=>A.xy(x,y)),true)
}
function begin(opts={}){
 const field=({sewer:'drains',rats:'drains',wolves:'forest',bandits:'hall'})[opts.field]||opts.field||'forest';
 const map=g.Fields.all[field];if(!map)throw Error('Неизвестное поле');
 const u=Object.create(null);
 for(const [id,p] of Object.entries(opts.players||{}))if(p&&p.hp!==0)u[id]=player(id,p,opts);
 const n=Object.keys(u).length;
 for(const [id,e] of Object.entries(opts.enemies||{}))if(e&&number(e.currentHP,e.hp)>0){
  if(u[id])throw Error('Одинаковые ID врага и игрока');u[id]=enemy(id,e)
 }
 if(!n||n===Object.keys(u).length)throw Error('Для боя нужны обе стороны');
 numbered({u});
 const d=[0,1,2].includes(+opts.d)?+opts.d:1;
 const cfg={field,n,d,isDark:!!opts.isDark,passives:true,secondWind:opts.secondWind!==false,seed:number(opts.seed,1)>>>0};
 const s={u,cfg,day:opts.day||1,number:opts.number??1,stage:+opts.stage||0,round:Math.max(0,(opts.round||1)-1),count:0,
  title:opts.title||map.name,theme:map.theme,mode:'duel',diceMode:opts.mode==='2d10'?'2d10':'d20',phaseOver:false,
  fatigue:opts.fatigue??(opts.number>=4),allow:opts.allow!==false,seed:cfg.seed,queue:[],traps:[],log:[],extra:true,event:'',revision:0};
 lineUp(s);
 const chosen=team(s,false).map(t=>opts.positions?.[t.id]??t.p);
 if(chosen.some(p=>!A.valid(p)||A.X(p)>=4||s.ob[p])||new Set(chosen).size!==n)throw Error('Недопустимая расстановка отряда');
 team(s,false).forEach((a,i)=>a.p=chosen[i]);
 s.initial46=Object.fromEntries(A.alive(s).map(o=>[o.id,o.p]));
 if(opts.previous&&opts.stage){
  const prev=opts.previous;
  // Traps are attached to floor cells. Discard only cells outside the new map.
  s.traps=arr(prev.traps).filter(p=>A.valid(p)&&A.Y(p)<s.rows&&!s.ob[p]);
  for(const a of team(s,false)){
   const old=prev.u[a.id];if(!old)continue;
   // Continuation consumes one round, not a complete battle reset.
   for(const key of ['hp','mp','tempHP','guard','safeUsed','charged','hidden','resource','secondWindDay','turn','armor','song','burn','burnDamage','burnSource','stun','frozen','fury','fear','prayerExpired'])if(old[key]!=null)a[key]=old[key];
   for(const key of ['shotCD','markCD','guardCD','hamstringCD','armorUntil','songUntil','furyUntil','fearUntil'])if(old[key]!=null)a[key]=Math.max(0,old[key]-prev.round+s.round);
   if(old.hasPrayer&&!a.hasPrayer){a.hp=Math.max(1,a.hp-(old.tempHP||0));a.tempHP=0}
   a.hp=Math.min(a.hp,a.maxHP);a.mp=Math.min(a.mp,a.maxMP);
  }
 }
 newRound(s);
 if(opts.queue){
  const order=arr(opts.queue).map(q=>typeof q==='string'?{id:q}:q).filter(q=>s.u[q.id]?.hp>0);
  const seen=new Set();
  s.queue=order.concat(s.queue).filter(q=>!seen.has(q.id)&&seen.add(q.id)).map(q=>({id:q.id,init:q.init??u[q.id].init,roll:q.roll||0,total:q.total||0,name:u[q.id].name,type:u[q.id].bad?'enemy':'player'}));
  s.interceptOrder=s.queue.map(q=>q.id)
 }
 s.hero=s.queue[0].id;s.rage=firstOf(s,'warrior')?.resource||0;
 return plain(s)
}
// JSON transports may omit empty maps and arrays. Rehydrate locally before any plan.
function hydrate(s){
 if(!s)return s;
 for(const k of ['queue','traps','log','props','interceptOrder'])s[k]=arr(s[k]);
 s.high??={};s.ob??={};
 for(const a of values(s.u))if(!a.bad){a.slots??={};a.facts??={}}
 return s
}
function sync(s,players,enemies){
 for(const a of values(s.u)){
  if(a.bad){
   const e=enemies[a.id];if(!e)continue;
   Object.assign(e,boostWolf(e));e.name=a.name;
   // A runaway belongs to replay history only. It is not a dead animal
   // and must never be offered for trophy harvesting by the GM.
   if(a.fled){delete enemies[a.id];continue}
   Object.assign(e,{currentHP:a.hp,turnNo:a.turn,aggroTargetId:a.target||null,meleeContactId:a.contact||null});
   if(a.enraged)e.enraged=true;
   if(a.t==='direwolf')e.ballDropped=!!a.ballDropped;
   continue
  }
  const p=players[a.id];if(!p)continue;
  p.hp=a.hp;p.mp=a.mp;
  if(a.hasPrayer||a.prayerExpired){
   p.prayers={...a.facts.prayers};p.prayer=null;
   // normalizePlayerResources otherwise treats a new shield as ordinary
   // healing *and* a temporary grant whenever the hero starts below max.
   p.resourcePools={...p.resourcePools,version:1,hp:a.tempHP||0,
    hpBaseMax:a.ordinaryMaxHP,hpCap:Math.max(0,a.maxHP-a.ordinaryMaxHP)};
   p.maxHP=a.maxHP;
  }
  if(a.hamstringCD)Object.assign(p,{hamstringBattle:s.number,hamstringRound:a.hamstringCD-C.HAMSTRING_COOLDOWN});
  
  if(a.t==='priest'||a.t==='mage')p.power=a.resource;
  else if(a.t==='warrior'||a.t==='bard')p.resource=a.resource;
  if(a.secondWindDay!=null)p.secondWindDay=a.secondWindDay;
  if(a.t==='warrior')Object.assign(p,{shieldCharges:a.guard||0,shieldBattleNo:s.number,shieldRound:a.guard?s.round:0,shieldUsedRound:a.guard?0:Math.max(0,(a.guardCD||0)-4)});
  if(a.t==='archer'){
   if(a.shotCD)Object.assign(p,{doubleShotBattle:s.number,doubleShotRound:a.shotCD-C.DOUBLE_SHOT_COOLDOWN});
   if(a.markCD)Object.assign(p,{hunterMarkBattle:s.number,hunterMarkRound:a.markCD-C.HUNTER_MARK_COOLDOWN})
  }
  if(a.t==='rogue')p.hidden46={battleNo:s.number,hidden:a.hidden};
  let inv=values(p.inv);
  for(const [item,left] of [['trap',a.trapCount],['potion_hp',a.pots],['potion_mp',a.mpPots]]){
   let excess=inv.filter(v=>v===item).length-left;
   if(excess>0){inv=inv.filter(v=>v!==item||excess--<=0);p.inv=inv}
  }
 }
 return {players,enemies}
}
// Re-read loadouts only between commands. The original reference means there
// was no change and the caller does not need a new room revision.
function reconcile(input,players,enemies,items){
 if(!input||input.phaseOver)return input;
 const s=hydrate(plain(input));
 const data={items,isDark:s.cfg.isDark,day:s.day,round:s.round,number:s.number};
 const sameSlots=(lhs={},rhs={})=>[...new Set([...Object.keys(lhs),...Object.keys(rhs)])].every(k=>(lhs[k]||'')===(rhs[k]||''));
 let changed=false;
 const join=actor=>{
  const room=g.Fields.layout(s.cfg);
  const preferred=actor.bad?(actor.isRanged?room.shooters:room.melee):[];
  const columns=actor.bad?[10,9,8,7,6,5]:[0,1,2,3];
  const mid=(s.rows-1)/2;
  const rows=Array.from({length:s.rows},(_,k)=>k).sort((a,b)=>Math.abs(a-mid)-Math.abs(b-mid));
  const p=preferred.concat(columns.flatMap(x=>rows.map(y=>A.xy(x,y)))).find(k=>A.free(s,k)&&!s.traps.includes(k));
  if(!A.valid(p))throw Error('Нет безопасной клетки для подкрепления');
  actor.p=p;actor.used=true;
  s.u[actor.id]=actor;s.initial46[actor.id]=p;
  const bonus=s.queue.findIndex(q=>q.bonusAttack);
  s.queue.splice(bonus>0?bonus:s.queue.length,0,{id:actor.id,type:actor.bad?'enemy':'player',name:actor.name,init:actor.init,roll:0,total:0});
  s.interceptOrder.push(actor.id);changed=true;
 };
 for(const [id,p] of Object.entries(players||{})){
  if(!p||!(p.hp>0))continue;
  const old=s.u[id];
  if(!old){if(p.mercenary||p.companionKey==='spook')join(player(id,p,data));continue}
  if(old.bad||old.hp<=0)continue;
  const next=player(id,p,data);
  const equip=!sameSlots(old.slots,p.slots), inventory=['pots','mpPots','trapCount','canFire','canAggro','canRain'].some(k=>old[k]!==next[k]);
  // Refresh the displayed stats without rerolling or reordering the current round.
  if(old.init!==next.init||old.level!==next.level){old.init=next.init;old.level=next.level;changed=true}
  if(!equip&&!inventory)continue;
  if(equip){
   Object.assign(old,select(next,'t type cls gear combat total facts ordinaryMaxHP tempHP hasLight baseStats hasPrayer slots name max maxHP maxMP maxResource meleeKit twoHanded hasShield isRanged variant seatKey canBow init'));
   old.hp=Math.min(old.hp,old.maxHP);
   old.mp=Math.min(old.mp,old.maxMP);
   if(old.t!=='rogue')old.hidden=false;
   if(old.guard&&!old.hasShield){old.guard=0;old.guardCD=s.round+4}
   if(s.hero===id&&p.extraActionRound===s.round){s.extra=false;old.extraRound=s.round}
  }
  Object.assign(old,select(next,'pots mpPots trapCount canAggro canFire canRain'));
  changed=true;
 }
 for(const [id,e] of Object.entries(enemies||{}))if(e&&number(e.currentHP,e.hp)>0&&!Object.hasOwn(s.u,id))join(enemy(id,e));
 if(!changed)return input;
 numbered(s);
 s.revision=(s.revision||0)+1;
 return plain(s)
}
// Build an isolated view of the room for the shared, pure P2 damage rules.
function toWorld(s){
 const players={},enemies={};
 for(const a of values(s.u)){
  if(a.bad){
   enemies[a.id]={...a.facts,id:a.id,key:a.key,name:a.name,hp:a.hp,currentHP:a.hp,maxHP:a.max,atk:a.atk,human:a.human,
    role:a.isRanged?'back':'front',isRanged:a.isRanged,aggroTargetId:a.target||'',meleeContactId:a.contact||'',turnNo:a.turn};
   continue
  }
  const {id,cls,level,name,hp,mp,maxHP,maxMP,resource,total,combat,slots}=a,mainStat=C.CLASS_TABLE[cls].main;
  const shield=a.guard?{...C.planShield(s.round,s.number),shieldCharges:a.guard}:{};
  players[id]={...a.facts,...shield,id,cls,name,hp,mp,maxHP,maxMP,level,mainStat,total,main:total[mainStat],
    stats:{mainStat,total},slots,combat,def:combat.def,resource,power:resource,
    hasShield:a.hasShield,twoHanded:a.twoHanded,isRogue:a.t==='rogue',role:a.hidden?'stealth':a.isRanged?'back':'front'}
 }
 return {players,enemies,round:s.round,battleNo:s.number,queue:s.queue,diceMode:s.diceMode,difficulty:['easy','normal','hard'][s.cfg.d],day:s.day}
}
// A held melee contact or a reply must stay in place. Otherwise the visible
// rogue uses the same rear/flank priority without the hidden transit privilege.
function approachMelee(s,a,t,adj){
 if(adj.includes(a.p))return {p:a.p,path:[a.p],yield:[]};
 const front=adj.find(p=>A.X(p)===A.X(t.p)+(t.facingX||(t.bad?-1:1)));
 // Enemy movement retains the original risk-aware choice of path. Reactions are
 // always derived from the actual chosen path, including its first square.
 const prefer=front!=null&&A.free(s,front)&&G.approachSafe(s,a.id,[front],t.id);
 if(prefer&&!a.bad)return prefer;
 const other=G.approachSafe(s,a.id,adj,t.id);
 if(!prefer)return other;
 const risk=r=>G.guards(s,r,a.id,t.id).filter(g=>!g.glance).length;
 return !other||risk(prefer)<=risk(other)?prefer:other
}
function behind(s,a,t,adj){
 const prior=a.contact===t.id||t.contact===a.id||s.reply;
 if(prior&&adj.includes(a.p))return {p:a.p,path:[a.p],yield:[]};
 const dir=t.facingX||-1;
 const candidates=adj.map(p=>{
   const path=G.route(s,a.id,[p],{mist:a.hidden});
   if(!path)return null;
   const rank=A.X(p)===A.X(t.p)-dir?0:A.X(p)===A.X(t.p)?1:2;
   const danger=a.hidden?0:G.guards(s,path,a.id,t.id).filter(g=>!g.glance).length;
   return {path,rank,danger,p}
 }).filter(Boolean);
 return candidates.sort((a,b)=>a.rank-b.rank||a.danger-b.danger||a.path.path.length-b.path.path.length||a.p-b.p)[0]?.path||null
}
function face(a,b){
 const direction=Math.sign(A.X(b.p)-A.X(a.p));
 if(direction)a.facingX=direction
}
// Pending rolls are replayed from the same room revision and seed. No partial
// state ever escapes. Each guard and each defense gets a distinct tape index.
function tape(s,action,rolls){
 let index=0;
 return (b,c,kind,type,info={})=>{
  const at=index++,raw=rolls[at],value=Number(raw?.rawTotal??raw?.roll??raw);
  if(raw==null)throw {need:{index:at,kind,actor:b.id,target:c?.id??b.id,type,action,...info}};
  if(!Number.isInteger(value)||value<(s.diceMode==='2d10'?2:1)||value>20)throw {invalidRoll:true};
  return value
 }
}
function targets(s,a){
 const list=team(s,!a.bad).filter(t=>!t.hidden&&!t.pinned);
 return a.forced?list.filter(t=>t.id===a.target):list
}
function shoutTargets(s,p,goal){
 return team(s,true).filter(b=>!b.enraged&&A.dist(p,b.p)<=A.AGGRO_RADIUS).sort((a,b)=>A.dist(p,a.p)-A.dist(p,b.p)||Number(b.id===goal)-Number(a.id===goal)||a.id.localeCompare(b.id)).slice(0,4)
}
function retreat(s,a){
 if(!A.linked(s,a))return [];
 const special=a.t==='archer'&&!a.safeUsed;
 const safe=p=>A.free(s,p)&&!s.traps.includes(p)&&same(s,p,a.p)&&!team(s,!a.bad).some(b=>A.dist(p,b.p)===1&&same(s,p,b.p)&&!b.hidden);
 if(special)return A.area(a.p,3,false).filter(safe).map(p=>G.route(s,a.id,[p])).filter(r=>r&&r.path.length<=4);
 const backwards=a.p+(a.bad?1:-1);
 const choices=sides(s,a.p).filter(p=>(p===backwards||A.X(p)===A.X(a.p))&&safe(p));
 return (choices.includes(backwards)?[backwards]:choices).map(p=>G.route(s,a.id,[p])).filter(Boolean)
}
// Mist jumps ignore the path but not landing restrictions. Prefer a full
// three-column jump to moving down a row. Never wrap over the left border.
function trapReturn(s,a,cell){
 const x=A.X(cell),y=A.Y(cell);
 for(let dx=Math.min(3,x);dx>0;dx--){
  for(const row of [y+1,y]){
   if(row>=(s.rows||A.H))continue;
   const dst=A.xy(x-dx,row);
   if(same(s,a.p,dst)&&!s.traps.includes(dst)&&(dst===a.p||A.free(s,dst)))return dst
  }
 }
 return a.p
}
function actions(s,skipStairs=false){
 if(s.phaseOver)return [];
 const a=s.u[s.hero],foe=targets(s,a),enemies=ids(foe),list=[];
 function add(id,desc,options={}){
  const {kind='actor',extra=false,targets=kind==='self'?['self']:enemies,name=names[id]}=options;
  const disabled=options.disabled||(extra&&!s.extra?'Дополнительное действие потрачено':!targets.length?'Нет подходящих целей':'');
  list.push({id,name,desc,kind,targets,extra,disabled,...(options.trails?{trails:options.trails}:{})})
 }
 const self=(id,desc,options)=>add(id,desc,{kind:'self',...options});
 const pass=desc=>{self('pass',desc);return list};
 if(s.queue[0]?.bonusAttack){
  if(!blocked(a))add('attack','Бесплатный обычный выстрел из текущей позиции.',{name:'Дополнительный выстрел'});
  return pass('Отказаться от дополнительного выстрела.')
 }
 if(blocked(a))return pass(a.pinned?'Героя прижал лютоволк.':a.frozen?'Действовать мешает лёд.':'Головокружение.');
 if(s.reply){
  add('attack',s.trapReply?'Без перемещения с места остановки.':'После перехвата можно ударить только того, кто остановил движение.',{name:s.trapReply?'Ударить с места':'Ударить перехватчика',targets:[s.reply]});
  if(a.bad)return list;
  return pass('Не бить перехватчика и закончить ход.')
 }
 if(a.t==='direwolf'&&a.enraged&&(!a.lock||a.pinnedTo)){
  if(a.pinnedTo||enemies.length)self('jump','Прижимает случайного видимого героя и наносит полный урон.',{name:a.pinnedTo?'Терзание':names.jump});
  else return pass('Видимых героев нет.');
  return list
 }
 const cd=v=>v>s.round?'Ещё '+(v-s.round)+' раунд.':'';
 const mp=n=>a.mp<n?'Нужно '+n+' маны':'';
 const low=a.resource<C.POWER_STRIKE_COST?'Нужно 5 ярости':'';
 if(a.t==='priest'&&a.isRanged)add('staff','Дальний удар настоящим оружием по линии видимости.');
 else if(a.hidden)add('shadow','Туман проходит сквозь бойцов. Повторное попадание по отмеченной цели раскроет Шейда.');
 else add('attack',ranged(a)?'Прямая траектория. За преградой потребуется сменить позицию.':'Подойти на расстояние удара и остаться у цели.',{name:bow(a.t)?'Выстрел':a.t==='mage'?'Разряд посоха':a.t==='bard'?'Удар по струнам':['wolf','rat','direwolf'].includes(a.t)?'Укус':'Обычная атака'});
 if(a.t==='warrior'){
  add('power','Усиленный удар за 5 ярости.',{disabled:low});
  const near=foe.filter(t=>A.dist(a.p,t.p)===1&&same(s,a.p,t.p));
  self('spin','5 ярости. Общий бросок по четырём соседним клеткам. Задевает своих.',{disabled:low||(near.length<2?'Нужно двое врагов вплотную':'')});
  if(a.canAggro)self('aggro','До четырёх врагов в радиусе двух клеток. Только удачный крик стоит 5 ярости.',{disabled:low||(!shoutTargets(s,a.p).length?'Нет целей в радиусе двух клеток':'')});
  if(a.canAggro)add('charge','Рывок до врага и крик. Перехват может сорвать рывок. Затраты только при успехе.',{disabled:low});
  self('block','Четыре заряда обороны. Бонус зависит от щита. Атака прервёт стойку.',{extra:true,disabled:a.guard?'Стойка активна':cd(a.guardCD)})
 }
 if(a.t==='mage'){
  if(a.canFire)add('fire','17 маны. Урон 150% интеллекта и горение на 2 хода.',{disabled:mp(17)});
  if(a.canRain)add('rain','12 маны · 3×3 · 75% ИНТ. Огонь сверху задевает всех, в том числе своих. Горение на 1 ход.',{kind:'cell',targets:rainCenters(s),disabled:mp(spells.rain.manaCost)});
  add('ice','5 маны. Урон 110% интеллекта. Снимает захват и замораживает на ход.',{disabled:mp(5)});
  add('spark','5 маны. Урон 115% интеллекта и горение на 1 ход.',{disabled:mp(5)});
  if(!a.charged&&a.resource>50)self('empower50','Потратить 50 арканы на усиление заклинания.',{extra:true});
  self('empower','Вся аркана увеличит урон следующего заклинания на столько же процентов.',{extra:true,disabled:a.charged?'Усиление готово':!a.resource?'Нет арканы':''})
 }
 if(a.t==='priest'){
  const exch=C.faithManaOptions({...a,power:a.resource});
  self('faithMana','Обменять до '+exch.maxMana+' маны за '+C.faithManaCost(exch.maxMana,a.maxMP)+' веры.',{extra:s.extra,disabled:!exch.missing?'Мана уже полная':!exch.maxMana?'Недостаточно веры':''});
  add('heal','8 маны. Исцеление на 30% от полного здоровья.',{targets:ids(team(s,false).filter(t=>t.hp<t.max)),disabled:mp(8)});
  add('prayer','25 веры. +1 к защите на 5 раундов, на себя +2.',{targets:ids(team(s,false).filter(h=>!h.hasPrayer)),disabled:a.resource<C.PRAYER_COST?'Нужно 25 веры':'',extra:true})
 }
 if(a.t==='archer'&&a.canBow){
  add('double','Один бросок атаки и два отдельных броска защиты.',{disabled:cd(a.shotCD)});
  add('mark','Метка даёт +2 к выстрелам из лука на 3 раунда.',{disabled:cd(a.markCD),extra:true})
 }
 if(a.t==='rogue')add('hamstring','Скрытный удар. При нанесении урона цель не может перемещаться один ход.',{disabled:!a.hidden?'Нужна невидимость':cd(a.hamstringCD)});
 if(a.t==='rogue'&&!a.bad&&a.hidden&&!a.lock&&a.trapCount>0){
  const cells=A.cells.filter(p=>A.Y(p)<(s.rows||A.H)&&same(s,a.p,p)&&A.free(s,p)&&!s.traps.includes(p));
  add('trap','Поставить скрытый капкан и уйти в тумане на три клетки влево и по возможности на одну вниз.',{kind:'cell',targets:cells,extra:true})
 }
 if(a.t==='bard')self('song','5 настроения. Бонус отряду к атаке и защите на два раунда.',{extra:true,disabled:a.resource<C.SONG_COST?'Нужно 5 настроения':''});
 if(a.t==='direwolf'&&!a.howled&&a.turn>=1&&!a.forced)self('howl','Аура страха действует, пока жив и в сознании вожак.');
 if(a.t==='chief'&&s.round>=5&&!a.roared&&!a.forced)self('roar','Усилить разбойников.');
 if(!a.bad&&a.mpPots&&a.mp<a.maxMP)self('potionmp','Восстановить до 10 MP.',{extra:true});
 if(!a.bad&&a.pots&&a.hp<a.max)self('potion','Восстановить до 10 HP. Один флакон на героя.',{extra:true});
 if(!a.bad&&s.extra&&!a.guard&&a.waitRound!==s.round&&s.waited46?.[a.id]!==s.round&&s.queue.some((q,i)=>i>0&&!q.bonusAttack))self('wait','Перенести ход в конец очереди один раз за раунд.');
 if(!a.forced){
  if(A.linked(s,a)){
   const trails=retreat(s,a);
   add('retreat',a.t==='archer'&&!a.safeUsed?'До трёх клеток без перехватов один раз за бой.':'На одну клетку назад или в сторону. Возможен перехват.',{kind:'cell',targets:trails.map(t=>t.p),trails})
  }
 }
 if(!skipStairs&&Object.keys(s.high||{}).length){
  const top=G.level(s,a.p),trails=G.stairOptions(s,a.id,{mist:!!a.hidden});
  if(trails.length)add(top?'descend':'climb','Подход и перепад высоты занимают всё основное действие.',{kind:'cell',targets:trails.map(t=>t.p),trails})
 }
 return pass(a.guard?'Сохранить глухую оборону до следующего хода.':'Завершить ход без атаки.')
}
function buildPlan(s,act,target){
 const a=s.u[s.hero],p=a?.p,view={ok:false,reason:'',blocked:false,from:p,to:p,trail:null,guards:[],shot:null,originShot:null,area:[],victims:[]};
 const fail=msg=>({...view,reason:msg}),ok=()=>({...view,ok:true});
 if(!act||!a||!a.hp)return fail('Действие недоступно');
 if(act.disabled)return fail(act.disabled);
 if(!act.targets.includes(target))return fail('Выберите доступную цель');
 const id=act.id,t=s.u[target];
 const travel=(trail,skip=false,except=null)=>{
  view.trail=trail;view.to=trail.p;view.guards=skip?[]:G.guards(s,trail,a.id,except)
 };
 if(act.kind==='cell'){
  if(id==='rain'){
   // Use all occupants, including invisible rogues and both members of a grapple.
   view.area=rainCells(target);
   view.victims=ids(A.alive(s).filter(t=>view.area.includes(t.p)));
   return ok()
  }
  if(id==='trap'){view.area=[target];view.to=trapReturn(s,a,target);return ok()}
  const path=act.trails.find(r=>r.p===target);if(!path)return fail('Путь закрыт');
  travel(path,a.hidden||id==='retreat'&&a.t==='archer'&&!a.safeUsed);return ok()
 }
 if(id==='aggro'||id==='charge'){
  if(t){
   if(t.enraged)return fail('Враг в бешенстве');
   if(!same(s,p,t.p))return fail('Сначала смените высоту');
   const path=approachMelee(s,a,t,sides(s,t.p));if(!path)return fail('Все подходы закрыты');
   travel(path,false,t.id)
  }
  view.area=A.area(view.to,A.AGGRO_RADIUS).filter(p=>A.Y(p)<(s.rows||7));
  view.victims=ids(shoutTargets(s,view.to,target));return view.victims.length?ok():fail('В радиусе крика никого нет')
 }
 if(id==='spin'){
  view.area=sides(s,p);view.victims=ids(A.alive(s).filter(o=>view.area.includes(o.p)&&o.id!==a.id));return ok()
 }
 if(id==='song'||id==='roar'||id==='howl')view.victims=ids(team(s,id==='roar'));
 if(id==='jump')view.victims=a.pinnedTo?[a.pinnedTo]:ids(targets(s,a));
 if(act.kind==='self')return ok();
 view.victims=[t.id];
 if(id==='prayer'||id==='heal')return ok();
 if(id==='mark'){
  view.shot=G.line(s,p,t.p);
  return view.shot.blocked?fail('Путь преграждён. Цель не видна'):ok()
 }
 if(ranged(a)||id==='staff'){
  view.shot=G.line(s,p,t.p);
  if(view.shot.blocked){
   view.blocked=true;view.originShot=view.shot;
   if(a.lock)return fail('Капкан удерживает на месте');
   if(s.queue[0]?.bonusAttack)return fail('Путь преграждён. Дополнительный выстрел доступен только с места');
   const alt=G.shift(s,a.id,t.id);
   if(!alt)return fail('Путь преграждён. На этом уровне нет позиции для выстрела');
   travel(alt);view.shot=alt.line;view.reason='Путь преграждён'
  }
  return ok()
 }
 if(!same(s,p,t.p))return fail('Разная высота. Нужен подъём или спуск');
 const adj=sides(s,t.p);
 let r=null;
 if(a.t==='rogue')r=behind(s,a,t,adj);else r=approachMelee(s,a,t,adj);
 if(!r)return fail('Нет свободного подхода к цели');
 travel(r,a.hidden,t.id);return ok()
}
function plan(s,action,target){return buildPlan(s,actions(s).find(f=>f.id===action),target)}
function clean(s){
 for(const a of Object.values(s.u)){
  if(!a.bad)a.fear=!!(dire(s)?.hp&&dire(s).howled&&!dire(s).stun);
  const b=s.u[a.contact];
  if(!a.hp||!b?.hp||a.pinned||a.pinnedTo||b.pinned||b.pinnedTo||a.hidden||b.hidden||A.dist(a.p,b.p)!==1||!same(s,a.p,b.p))delete a.contact;
  if(a.forced&&(!s.u[a.target]?.hp||a.enraged))resetFocus(a)
 }
}
function resetFocus(a){
 a.mark=0;a.target=null;a.forced=false;a.revenge=0;a.promise=null;a.revengeCounts=null;
}
function release(s){
 const a=dire(s),t=s.u[a?.pinnedTo];if(!a||!t)return;
 t.pinned=false;a.pinnedTo=null;
 if(a.hp&&t.hp){
  const free=A.cells.filter(p=>A.free(s,p)&&!s.traps.includes(p));
  a.p=free.sort((p,q)=>A.dist(t.p,p)-A.dist(t.p,q)||A.dist(a.origin,p)-A.dist(a.origin,q))[0]??a.origin
 }
}
function changeHP(a,hp){
 const amount=hp-a.hp;
 if(!a.bad){
  const temp=a.tempHP||0,normal=a.hp-temp;
  a.tempHP=amount<0?Math.max(0,temp+amount):temp+Math.max(0,amount-Math.max(0,(a.ordinaryMaxHP??a.max)-normal))
 }
 a.hp=hp;
}
function updatePrayer(s,a,grant){
 const env={battleNo:s.number,round:s.round,day:s.day};
 const base=a.baseStats||a.total;
 const who={...a.facts,cls:a.cls,level:a.level};
 const vit=C.vitalsWithPrayer(who,env,base);
 a.total=C.prayerStats(base,who,env);
 a.combat=C.computeCombatValues({cls:a.cls,level:a.level,total:a.total,gear:a.gear,isRogue:a.t==='rogue',dualDaggers:a.t==='rogue',isDark:s.cfg.isDark,hasLight:a.hasLight});
 const temp=grant?vit.temporaryMaxHP:0;
 a.hp=Math.max(0,a.hp-(a.tempHP||0)+temp);
 a.tempHP=temp;a.max=a.maxHP=a.ordinaryMaxHP+temp;
 a.hasPrayer=grant;a.prayerExpired=!grant
}
function expirePrayer(s,a){
 if(!a.hasPrayer||C.activePrayer(a.facts,{battleNo:s.number,round:s.round},'god_protection'))return;
 const map=C.prayerMap(a.facts);delete map.god_protection;
 a.facts.prayers=map;delete a.facts.prayer;
 updatePrayer(s,a,false)
}
function resolve(s,act,which,v,roll,options){
 const {id:action}=act,u=s.u,a=u[s.hero],target=u[which],events=[],notes=[];
 const die=()=>roll(a,target,'attack',action);
 const bonus=!!s.queue[0]?.bonusAttack;
 const fx={actor:a.id,action,target:which,trail:v.trail,guards:v.guards,shot:v.shot,blocked:v.blocked,area:v.area,victims:v.victims,events};
 if(bonus)fx.bonusAttack=true;
 const calc=(att,def,kind,type,raw,total,outcome,hit,critThreshold=null,detail=null)=>{
  if(!options.onCalc)return;
  const {parts=[],...extra}=detail?.()||{};
  const effects=[...parts,{label:'Песня',value:att.song},{label:'Ярость',value:att.fury},
   {label:'Усталость',value:s.fatigue&&!att.bad?-1:0},{label:'Страх',value:-fear(att)}]
   .filter(p=>p.value&&p.label!=='Бросок').map(p=>({label:p.label,value:p.value}));
  const calculation={actor:att.id,target:def.id,kind,type,raw,total,bonus:total-raw,critThreshold,crit:outcome==='crit',hit,outcome,parts:effects,...extra};
  options.onCalc(calculation);
  return calculation
 };
 const event=(type,b,c,txt,opt={})=>{
  if(opt.amount<0){txt+=' Осталось '+c.hp+' HP.';opt.hpAfter=c.hp}
  const e={type,actor:b.id,target:c?.id||b.id,from:b.p,p:c?.p??b.p,amount:0,txt,...opt};
  events.push(e);if(txt)notes.push(txt);return e
 };
 const status=(c,txt,opt)=>event('status',a,c,txt,opt);
 function passive(b,c,key,detail,opt={}){
  const name=C.CLASS_PASSIVES[key]?.name||key;
  event('status',b,c,name+' · '+detail+'.',{passive:name,...opt})
 }
 const players=()=>team(s,false);
 const boost=(b,n)=>{if(b.maxResource)b.resource=Math.min(b.maxResource,Math.max(0,b.resource+n))};
 const fear=b=>!b.bad&&dire(s)?.hp&&dire(s).howled&&!dire(s).stun?1:0;
 const modifier=b=>(b.song||0)+(b.fury||0)-(s.fatigue&&!b.bad?1:0)-fear(b);
 function defeat(b,c){
  if(c.hp>0){
   if(c.t==='direwolf'&&!c.enraged&&c.hp*2<=c.max){c.enraged=true;c.ballDropped=true;resetFocus(c);status(c,'Лютоволк в бешенстве.')}
   return
  }
  if(c.t==='warrior'&&s.cfg.secondWind){
   const warrior={...c,cls:'warrior'};
   if(C.canSecondWind(warrior,s)){
    Object.assign(c,C.planSecondWind(warrior,s));
    passive(c,c,'Второе дыхание','+'+c.hp+' HP, −5 ярости',{amount:c.hp});
    if(c.pinned)release(s);
    clean(s);return
   }
  }
  if(c.pinnedTo||c.pinned)release(s);
  if(c.bad)c.deathRound=s.round;
  if(c.bad)for(const ally of players()){if(ally.t==='priest')boost(ally,10);if(ally.t==='bard')boost(ally,C.MOOD_PER_ENEMY_DEATH)}
  clean(s)
 }
 function react(b,c,hit,melee,amount){
  if(amount>0){
   if(c.t==='warrior'&&c.hp>0)boost(c,1);
   if(c.t==='bard')boost(c,-Math.abs(C.MOOD_LOST_WHEN_HIT));
   if(c.stun)c.stun=false;
  }
  if(!hit||!c.hp||!c.bad||c.forced)return;
  if(b.hidden){
   if(c.mark){b.hidden=false;resetFocus(c);c.target=b.id;c.contact=b.id;status(b,'Шейд раскрыт.')}
   else{resetFocus(c);c.mark=4;status(c,'Присутствие ×4.')}
   return
  }
  if(c.mark)c.mark--;
  if(c.enraged)return;
  const revenge=C.resolveRevenge({
    attackerId:b.id,hit:true,enemy:{...c,aggroTargetId:c.target},battleNo:s.number,round:s.round,isBoss:c.isBoss,
    melee,attackerHpPercent:b.hp*100/b.max,currentTargetShielded:!!u[c.target]?.guard,rng:()=>rng(s)
  });
  if(revenge.instant){
   c.target=b.id;c.promise=null;c.revengeCounts=null;c.revenge=0;
  }else if(revenge.facts?.animalLastRangedHit)c.promise=b.id;
  else if(revenge.check){
   c.revengeCounts=revenge.facts.revengeCounts;c.revenge=revenge.check.chance;
   if(revenge.intent)c.promise=b.id
  }
 }
 function closeGuard(b){
  if(b.guard){b.guard=0;b.guardCD=s.round+4}
 }
 let rainCritPaid=false,rainIgnitedCaster=false;
 const priorBurn=action==='rain'?(a.burn||0):0;
 const priorBurnDamage=a.burnDamage;
 function damage(b,c,type,opts={}){
  const spell=spells[opts.spell];
  const staff=b.t==='priest'&&b.isRanged,close=!ranged(b);
  if(b.t==='warrior')closeGuard(b);
  face(b,c);if(!b.hidden)face(c,b);
  const unopposed=type==='intercept',glance=unopposed&&b.t==='rogue'&&!!b.hidden;
  const raw=opts.raw??roll(b,c,'attack',type,{step:opts.step??null});
  if(b.t==='direwolf')b.ballDropped=true;
  if(c.t==='direwolf')c.ballDropped=true;
  const howl=b.t==='wolf'&&dire(s)?.hp&&dire(s).howled&&!dire(s).stun?1:0;
  const mark=b.t==='archer'&&c.hunted?C.HUNTER_MARK_BONUS:0;
  const attack=raw+modifier(b)+howl-(opts.shot?.penalty||0)+mark;
  const world=toWorld(s);
  const eventId=[s.stage,s.round,s.count,events.length,b.id,c.id].join('-');
  const actor=world.players[b.id]||world.enemies[b.id],def=world.players[c.id]||world.enemies[c.id];
  let result;
  if(!b.bad){
   const effects=C.derivePlayerEffects(actor,world);
   const attacker={...actor,...actor.slots,effects:effects.buffs.concat(effects.debuffs)};
   result=C.resolveRoll({roll:attack,mode:s.diceMode,action:spell?'spell':'phys',spell:spell||{},attacker,
    target:{kind:c.bad?'enemy':'player',id:c.id,role:def.role,human:def.human!==false},world});
  }else result=C.resolveEnemyAttack({roll:attack+C.enemyRollModifier(actor,world).atk,enemy:actor,battleNo:s.number});
  // Losing the next action to frost does not suppress a legal defense roll.
  const attackCalc=calc(b,c,'attack',type,raw,result.total??result.roll,result.outcome,result.hit,result.flags?.includes('no_crit')?null:result.critThreshold??19,
   ()=>({parts:[...(result.parts||[]),{label:'Вой',value:howl},{label:'Помеха',value:-(opts.shot?.penalty||0)},
    {label:'Метка охотника',value:mark},{label:'Атака',value:b.bad?result.roll-attack:0}]}));
  const can=!unopposed&&result.hit&&(!c.bad||c.human)&&!c.pinned&&!c.stun&&C.canDefend(def,world);
  const defender=can?roll(c,b,'defense',type,{attackRoll:raw,attackTotal:result.total??result.roll,crit:result.outcome==='crit',indexInAction:events.length}):null;
  const mod=(opts.shot?.cover?1:0)+(c.bad?C.enemyRollModifier(def,world).def:C.defenseModifier(def,world))+modifier(c)+(c.hasPrayer?0:c.armor||0);
  const damage=C.applyPowerStrike(C.exactDamage(result),opts.mult||1);
  const defended=C.resolveDefense({defender:def,world,roll:defender,canDefend:can,damage,defMod:mod});
  const hpAfter=Math.max(0,c.hp-defended.damageTaken);
  const h={hpAfter,damage:c.hp-hpAfter,total:result.total??result.roll,hit:result.hit,critical:result.outcome==='crit',
   defRaw:defender,defTotal:can?defender+mod:null,defense:defended.outcome,cover:!!opts.shot?.cover&&can};
  const shield=s.cfg.passives&&c.t==='warrior'&&h.hit&&!c.pinned&&
   C.planImpenetrable(world.players[c.id],{hit:true,eventId,roll:rng(s),damageType:spell?'magic':'physical',defense:{outcome:h.defense,damageTaken:h.damage}});
  if(shield?.applied){h.hpAfter=c.hp;h.damage=0;h.defense='block'}
  if(!can&&attackCalc)attackCalc.damage=h.damage;
  if(can)calc(c,b,'defense',type,defender,h.defTotal,h.defense,h.damage>0,null,
   ()=>({damage:h.damage,parts:[...(c.bad?[{label:'Защита',value:C.enemyRollModifier(def,world).def}]:C.defenseParts(def,world)),
    {label:'Укрытие',value:opts.shot?.cover?1:0},{label:'Броня',value:c.hasPrayer?0:c.armor}]}));
  changeHP(c,h.hpAfter);
  if(!unopposed&&c.guard&&h.hit){
   if(c.guard===1)closeGuard(c);
   else c.guard--
  }
  const txt=(glance?'Удар из тени · ':unopposed?'Перехват · ':'')+b.name+' → '+c.name+' '+(h.damage?(h.critical?'крит ':'')+'−'+h.damage+' HP':h.hit?'блок':'мимо')+(unopposed&&h.hit?', без броска защиты.':'.');
  const strikeEvent=event(type,b,c,txt,{p:opts.cell??c.p,amount:-h.damage,roll:raw,total:h.total,hit:h.hit,def:h.defRaw===null?null:defender,defTotal:h.defTotal,defense:h.defense,crit:h.critical,cover:!!h.cover,penalty:opts.shot?.penalty||0});
  if(h.critical&&!b.bad&&b.t!=='bard'&&!rainCritPaid){
   for(const ally of players())if(ally.t==='bard')boost(ally,C.MOOD_PER_ALLY_CRIT);
   if(action==='rain')rainCritPaid=true
  }
  if(b.t==='bard')boost(b,-C.MOOD_PER_ATTACK);
  if(shield?.applied)passive(c,c,'impenetrable','полный блок');
  // A concealed opportunistic cut has no presence, aggro, bleed or target change.
  if(!glance)react(b,c,h.hit,close,h.damage);
  defeat(b,c);
  if(c.hp&&h.hit&&spell?.burns&&h.damage>0){
   if(action==='rain'&&b===c)rainIgnitedCaster=true;
   c.burnSource=b.id;c.burn=spell.burnTurns;c.burnDamage=Math.ceil(world.players[b.id].total.int*C.BURN_RATE);
  }
  if(c.hp&&h.hit&&spell?.freezes){
   c.frozen=true;
   if(c.pinnedTo){release(s);status(c,'Лёд снимает захват.')}
   else status(c,'Приморозка.')
  }
  if(!glance&&s.cfg.passives&&h.hit&&!spell&&!b.bad&&c.bad&&['rogue','mage','priest','bard'].includes(b.t)&&
     !(b.t==='priest'&&!staff)&&!(b.t==='rogue'&&c.bleed)){
   const proc=C.planAttackPassives({...world.players[b.id],power:b.resource},
     {...world.enemies[c.id],turnNo:c.turn,rivenWound:c.rivenWound},{
      world,eventId,actorId:b.id,hit:true,roll:rng(s),defense:{outcome:h.defense,damageTaken:h.damage}
     });
   if(proc?.applied){
    if(proc.key==='hell_flex'){
     c.stun=true;if(c.pinnedTo)release(s);
     passive(b,c,proc.key,c.human?'танец на один ход':'головокружение')
    }else if(proc.key==='riven_wound'){
     c.rivenWound=proc.targetFacts.rivenWound;c.bleed=c.rivenWound.left;
     passive(b,c,proc.key,'кровотечение на три хода')
    }else{
     b.resource=proc.actorFacts.power;
     passive(b,b,proc.key,'+'+proc.gain+(b.t==='mage'?' арканы':' веры'))
    }
   }
  }
  if(unopposed){
   Object.assign(strikeEvent,{glance,step:opts.step,unopposed:true,def:null,defTotal:null,stopped:!c.hp||(!glance&&h.hit)});
   h.stopped=strikeEvent.stopped
  }
  // Establish a contact for an actual stop in move(). A missed reaction cannot pin the runner.
  if(!unopposed&&c.hp&&b.hp&&!b.hidden&&close&&!c.pinnedTo&&b.bad!==c.bad&&A.dist(b.p,c.p)===1){
   b.contact=c.id;c.contact??=b.id
  }
  return h
 }
 function move(){
  const trail=v.trail;
  if(!trail||trail.path.length<2)return true;
  if(a.hidden&&(action==='shadow'||action==='hamstring')){
   a.p=trail.p;fx.blink=true;fx.trail={p:a.p,path:[v.from,a.p],yield:[],blink:true};
   event('move',a,a,'',{from:v.from,blink:true,trail:fx.trail});clean(s);return true;
  }
  const attempted=[];
  let cut=trail.path.length-1,interrupted=false;
  for(let i=0;i<trail.path.length;i++){
   a.p=trail.path[i];
   if(a.bad&&i>0&&s.traps.includes(a.p)){
    const trap=a.p;
    s.traps=s.traps.filter(p=>p!==trap);a.lock=true;
    // Do not end a move on an invisible actor or a temporarily yielding ally.
    cut=i;
    while(cut>0&&A.at(s,trail.path[cut]).some(t=>t.id!==a.id))cut--;
    a.p=trail.path[cut];
    event('trap',a,a,a.name+' в капкане. Движение остановлено.',{p:trap,step:i,stopped:true});interrupted=true;
    const reachable=target&&target.hp&&!target.hidden&&!target.pinned&&(ranged(a)?!G.line(s,a.p,target.p).blocked:A.dist(a.p,target.p)===1&&same(s,a.p,target.p));
    if(reachable&&action==='attack'){fx.trapAttack=true;fx.shot=v.shot=ranged(a)?G.line(s,a.p,target.p):null}
    else{
      const other=targets(s,a).find(b=>ranged(a)?!G.line(s,a.p,b.p).blocked:A.dist(a.p,b.p)===1&&same(s,a.p,b.p));
      if(other&&action==='attack'){fx.reply=other.id;fx.trapReply=true}
    }
    break
   }
   for(const guard of v.guards){
    if(guard.step!==i)continue;
    const g=u[guard.id];
    // A shadow strike is free once per passing runner, with no round limit.
    // Unreached defenders keep their reaction and consume no random rolls.
    if(!guard.glance)g.used=true;
    attempted.push(guard);
    const h=damage(g,a,'intercept',{step:i});
    if(!h.stopped)continue;
    if(a.hp){
     a.contact=g.id;g.contact??=a.id;
     if(!a.forced)a.target=g.id;
     // The original melee action is still pending, at normal strength against the blocker.
     if((action==='attack'||action==='power')&&!a.forced&&!ranged(a)){
      fx.reply=g.id;
      status(a,a.bad?'Следующий удар по перехватчику · '+g.name+'.':'Остался обычный удар по перехватчику.')
     }
    }
    cut=i;interrupted=true;break
   }
   if(interrupted)break
  }
  clean(s);
  if(interrupted){
   if(!fx.trapAttack)fx.interrupted=true;fx.trail={...trail,path:trail.path.slice(0,cut+1),yield:trail.yield.filter(t=>t.step<cut),p:a.p};
   fx.guards=attempted;
   if(action==='charge')status(a,'Крик сорван. Ярость сохранена.')
  }
  if(cut>0)events.unshift({type:'move',actor:a.id,target:a.id,from:v.from,p:a.p,amount:0,txt:'',trail:fx.trail});
  return !interrupted||fx.trapAttack===true
 }
 function run(){
  if(action==='pass'){
   if(bonus){event('wait',a,a,'Дополнительный выстрел пропущен.');return}
   let reason=a.pinned?'прижат к земле':a.frozen?'заморожен':a.stun?'головокружение':'пропуск хода';
   if(a.bad&&reason==='пропуск хода'&&choose(s)?.act?.id==='pass'){
    const options=targets(s,a);
    if(!options.length)reason=a.forced?'не видит цель агра':'нет видимых целей';
    else if(!ranged(a)){
     const hasSide=options.some(b=>sides(s,b.p).some(p=>p===a.p||A.free(s,p)));
     reason=a.forced?'нет прохода к цели агра':!hasSide?'все места у целей заняты':'проход к цели перекрыт'
    }else reason='нет позиции для выстрела'
   }
   event('wait',a,a,a.name+' · '+reason+'.');a.frozen=false;a.stun=false;return
  }
  if(action==='retreat'&&a.t==='archer'&&!a.safeUsed)a.safeUsed=true;
  if(!move())return;
  if(['climb','descend','retreat'].includes(action)){
   status(a,a.name+' · '+act.name+' · '+A.name(a.p)+'.');return
  }
  if(action==='block'){
   a.guard=C.SHIELD_CHARGES;status(a,'Глухая оборона · 4 заряда.');return
  }
  if(action==='trap'){
   a.trapCount--;a.p=v.to;s.traps.push(which);clean(s);
   fx.retreat=a.p;
   event('trap',a,a,'Капкан установлен.',{from:v.from,p:which,retreat:a.p,consumed:'trap'});return
  }
  if(action==='potionmp'){a.mpPots--;const n=Math.min(10,a.maxMP-a.mp);a.mp+=n;status(a,'Зелье · +'+n+' MP.',{mana:n});return}
  if(action==='potion'){
   a.pots--;const amount=Math.min(10,a.max-a.hp);changeHP(a,a.hp+amount);
   event('heal',a,a,'Зелье · '+a.name+' +'+amount+' HP.',{amount});return
  }
  if(action==='faithMana'){
   const cap=C.faithManaOptions({...a,power:a.resource}).maxMana;
   const n=options.mana??cap;
   if(!Number.isInteger(n)||n<=0||n>cap)throw {invalidRoll:true};
   const cost=C.faithManaCost(n,a.maxMP);
   a.mp+=n;a.resource-=cost;status(a,'Вера → мана · −'+cost+' веры, +'+n+' MP.',{mana:n});return
  }
  if(action==='heal'){
   const roll=die(),ok=roll+modifier(a)>=7;
   const h=C.planSpellHeal(C.PRIEST_HEALING_RAY,target,target.max,ok,0);changeHP(target,h.hp);a.mp-=8;
   calc(a,target,'attack',action,roll,roll+modifier(a),ok?'heal':'miss',ok);
   event('heal',a,target,ok?'Исцеление · '+target.name+' +'+h.amount+' HP.':'Исцеление сорвалось.',{amount:h.amount,roll,hit:ok});return
  }
  if(action==='prayer'){
   const plan=C.planPrayer('god_protection',{power:a.resource},{battleNo:s.number,round:s.round},a===target);
   target.facts.prayers={...C.prayerMap(target.facts),god_protection:plan.prayer};delete target.facts.prayer;
   a.resource=plan.power;updatePrayer(s,target,true);target.armor=a===target?2:1;target.armorUntil=s.round+C.PRAYER_ROUNDS-1;
   status(target,'Божья защита · '+target.name+' +'+target.armor+' защиты, +'+target.tempHP+' временных HP.');return
  }
  if(action==='mark'){
   for(const t of team(s,true))t.hunted=false;
   a.markCD=s.round+C.HUNTER_MARK_COOLDOWN;target.hunted=true;target.markUntil=s.round+C.HUNTER_MARK_ROUNDS-1;
   status(target,'Метка охотника · '+target.name+'.');return
  }
  if(action==='empower'||action==='empower50'){a.charged=action==='empower50'?50:a.resource;a.resource-=a.charged;status(a,'Аркана +'+a.charged+'%.');return}
  if(action==='aggro'||action==='charge'){
   const roll=die(),hit=roll+modifier(a)>=7;
   calc(a,a,'attack',action,roll,roll+modifier(a),hit?'hit':'miss',hit);
   if(hit){
    a.resource-=5;
    for(const id of v.victims){const t=u[id];resetFocus(t);t.forced=true;t.target=a.id}
   }
   event('shout',a,a,hit?'Агр · целей '+v.victims.length+'.':'Крик сорвался. Ярость сохранена.',{roll,hit});return
  }
  if(action==='song'){
   const roll=die(),outcome=C.songOutcome(roll+modifier(a),19),size=C.songEffectSize(C.SONGS.groovy_riff.atk,outcome);
   calc(a,a,'attack',action,roll,roll+modifier(a),outcome==='virtuoso'?'crit':outcome,!!size,19);
   a.resource-=C.SONG_COST;
   if(size)for(const t of players()){t.song=size;t.songUntil=s.round+C.SONG_ROUNDS-1}
   event('song',a,a,'Качевый риф · '+(size?'+'+size+' к атаке и защите.':'мимо нот.'),{roll,crit:outcome==='virtuoso',hit:!!size});return
  }
  if(action==='howl'||action==='roar'){
   if(action==='howl'){a.howled=true;a.ballDropped=true}
   else{a.roared=true;for(const b of team(s,true)){b.fury=C.FURY_BONUS;b.furyUntil=s.round+C.FURY_TURNS-1}}
   event('shout',a,a,action==='howl'?'Вой · −1 к атаке и защите отряда.':'Ярость бандитов · +2 к атаке и защите.');return
  }
  if(action==='rain'){
   const spell=spells.rain,roll=die(),mult=1+.01*(a.charged||0);
   a.mp-=spell.manaCost;a.charged=0;
   a.resource=C.powerAfterCast(a.resource,spell.manaCost,a.total.int,false);
   // Snapshot every occupied cell before any kill can free a pinned unit.
   // The caster is resolved last so a lethal self-hit cannot cancel the rain.
   const victims=v.victims.map(id=>({unit:u[id],cell:u[id].p})).sort((l,r)=>Number(l.unit===a)-Number(r.unit===a));
   if(!victims.length)calc(a,a,'attack',action,roll,roll+modifier(a),'empty',false);
   if(!victims.length)status(a,'Огненный дождь · '+A.name(which)+'. В области никого.',{p:which,roll});
   for(const {unit,cell} of victims)damage(a,unit,'fire',{raw:roll,spell:action,mult,cell});
   return
  }
  if(action==='spin'){
   const roll=die();a.resource-=C.POWER_STRIKE_COST;
   for(const id of v.victims)if(u[id].hp)damage(a,u[id],'spin',{raw:roll,mult:a.twoHanded?C.POWER_TWO_SWEEP:C.POWER_ONE_SWEEP});
   return
  }
  if(action==='jump'){
   const t=u[a.pinnedTo]||u[v.victims[Math.floor(rng(s)*v.victims.length)]];
   const leap=!a.pinnedTo,from=a.p;
   if(leap){a.origin=a.p;a.pinnedTo=t.id;a.p=t.p;t.pinned=true;clean(s)}
   const amount=Math.min(t.hp,a.atk);changeHP(t,t.hp-amount);fx.target=t.id;
   event(leap?'jump':'melee',a,t,(leap?'Прыжок':'Терзание')+' → '+t.name+' −'+amount+' HP без защиты.',{from,amount:-amount,def:null,hit:true});
   defeat(a,t);return
  }
  if(action==='hamstring')a.hamstringCD=s.round+C.HAMSTRING_COOLDOWN;
  const spell=spells[action],shot=v.shot;
  const type=spell?(spell.freezes?'ice':'fire'):bow(a.t)?'arrow':shot?'magic':'melee';
  let mult=1;
  if(action==='power'){a.resource-=C.POWER_STRIKE_COST;mult=a.twoHanded?C.POWER_TWO_SINGLE:C.POWER_ONE_HAND}
  if(action==='double')a.shotCD=s.round+C.DOUBLE_SHOT_COOLDOWN;
  if(spell){a.mp-=spell.manaCost;mult+=.01*(a.charged||0);a.charged=0;a.resource=C.powerAfterCast(a.resource,spell.manaCost,a.total.int,spell.cantrip)}
  if(!a.hidden&&!shot&&!target.pinnedTo){a.contact=target.id;target.contact??=a.id}
  if(a.bad){a.target=target.id;a.promise=null}
  const roll=die();
  const hit=damage(a,target,type,{raw:roll,spell:action,mult,shot});
  if(action==='hamstring'&&hit.hit&&hit.damage&&target.hp){
    target.lock=true;target.hamstring=true;status(target,'Подрезано сухожилие · '+target.name+' не может перемещаться один ход.')
  }
  if(action==='double'&&target.hp)damage(a,target,type,{raw:roll,shot});
  if(a.forced){resetFocus(a);status(a,'Агр снят.')}
 }
 if(action==='gmAdjust46'){
  const {ids,pool,delta,deploy}=options;
  const messages=[];
  for(const id of ids){
   const c=u[id];
   if(!c?.hp||c.fled)throw Error('Выберите живого участника боя.');
   const cap=pool==='hp'?c.maxHP:pool==='mp'?c.maxMP:c.maxResource;
   if(!cap)throw Error('У этого участника нет такого ресурса.');
   const old=c[pool],next=Math.max(0,Math.min(cap,old+delta));
   if(next===old)continue;
   if(pool==='hp'){
    if(!next&&deploy)throw Error('На расстановке нельзя вывести бойца из боя. Сначала начните бой.');
    changeHP(c,next);
    if(next<old&&!deploy)defeat(c,c)
   }else c[pool]=next;
   messages.push(c.name+' · '+(pool==='hp'?'HP':pool==='mp'?'MP':'ресурс')+' '+old+' → '+c[pool])
  }
  if(!messages.length)return null;
  if(!deploy){
   s.queue=s.queue.filter(q=>u[q.id]?.hp>0);
   if(!u[s.reply]?.hp||!a.hp){s.reply=null;s.trapReply=false}
   if(!players().length||!team(s,true).length){
    s.won=!!players().length;s.phaseOver=true;s.queue=[];s.reply=null;s.trapReply=false
   }else if(!a.hp){
    if(!s.queue.length)newRound(s);
    s.hero=s.queue[0].id;s.extra=!s.queue[0].bonusAttack&&u[s.hero].extraRound!==s.round
   }
  }
  s.rage=firstOf(s,'warrior')?.resource||0;
  s.revision=(s.revision||0)+1;
  s.event='Ведущий · '+messages.concat(notes).join(' · ');
  s.log=s.log.concat(s.event).slice(-25);
  return s
 }
 if(action==='wait'){
  a.waitRound=s.round;s.waited46={...s.waited46,[a.id]:s.round};
  const head=s.queue.shift(),beforeBonus=s.queue.findIndex(q=>q.bonusAttack);
  s.queue.splice(beforeBonus<0?s.queue.length:beforeBonus,0,head);
  event('wait',a,a,a.name+' ждёт.');s.hero=s.queue[0].id;s.extra=u[s.hero].extraRound!==s.round;
  s.event=notes.join(' ');s.log.push(s.event);return {s,fx}
 }
 run();
 s.reply=fx.reply||null;s.trapReply=!!fx.trapReply;
 if(act.extra||s.reply){a.extraRound=s.round;s.extra=false;}
 else if(bonus){
  s.queue.shift();s.extra=false;
  if(a.tactical)a.tactical={...a.tactical,used:true}
 }
 else{
  a.turn++;s.count++;s.extra=true;
  if(a.mark)a.mark--;
  if(a.lock){a.lock=false;a.hamstring=false}
  // A caster caught in their own rain receives the new tick next turn.
  if(a.burn&&a.hp&&(!rainIgnitedCaster||priorBurn)){
   const loss=Math.min(a.hp,rainIgnitedCaster?priorBurnDamage:a.burnDamage);changeHP(a,a.hp-loss);
   if(!rainIgnitedCaster)a.burn--;
   event('status',u[a.burnSource]||a,a,'Горение · −'+loss+' HP.',{amount:-loss});
   defeat(u[a.burnSource]||a,a)
  }
  if(s.cfg.passives&&a.t==='archer'&&a.hp&&team(s,true).length){
   const q=C.planTacticalEnd({...a,cls:'archer',slots:a.slots},{battleNo:s.number,round:s.round,queue:s.queue},a.id,s.count,rng(s));
   if(q){
    a.tactical=q.facts.tactical;
    if(q.entry){
     s.queue.push({...q.entry,roll:0,total:0});
     passive(a,a,'tactical_superiority','дополнительный выстрел в конце раунда')
    }
   }
  }
  s.queue.shift()
 }
 clean(s);
 s.queue=s.queue.filter(q=>u[q.id].hp);
 // Начало следующего собственного хода. Кровотечение не тикает за
 // дополнительную команду, подтверждение перехвата или бесплатный выстрел.
 if(!act.extra&&!s.reply&&!s.phaseOver){
  while(players().length&&team(s,true).length){
   if(!s.queue.length){newRound(s)}
   const entry=s.queue[0],b=u[entry.id];
   if(!b.bleed||entry.bonusAttack)break;
   const tick=C.planRivenTick(b,{battleNo:s.number},s.round+'-'+b.id,b.max);
   if(!tick)break;
   Object.assign(b,tick.facts);b.bleed=b.rivenWound?.left||0;
   const loss=Math.min(tick.damage,b.hp);changeHP(b,b.hp-loss);
   if(loss)b.stun=false;
   event('status',u[tick.sourceId]||b,b,'Кровотечение · '+b.name+' −'+loss+' HP.',{amount:-loss,bleed:true});
   defeat(u[tick.sourceId]||b,b);
   if(b.hp)break;
   s.queue.shift()
  }
 }
 // Test morale only in a boss encounter. Each companion gets one roll
 // per round after its actual leader has fallen, never in the ordinary packs.
 const fallen=values(s.u).find(b=>b.bad&&b.hp===0&&(b.t==='direwolf'||b.t==='ratKing'));
 if(fallen&&players().length){
  for(const b of team(s,true)){
   if(b.t!==(fallen.t==='direwolf'?'wolf':'rat')||b.lock||blocked(b)||b.moraleRound===s.round)continue;
   b.moraleRound=s.round;
   if(rng(s)>=.5)continue;
   b.fled=true;b.hp=0;
   event('flee',b,b,b.name+' сбежал после гибели вожака.',{fled:true});
  }
  s.queue=s.queue.filter(q=>u[q.id].hp);
  if(s.reply&&!u[s.reply]?.hp){s.reply=null;s.trapReply=false}
  clean(s)
 }
 s.rage=firstOf(s,'warrior')?.resource||0;
 const heroes=players().length,enemies=team(s,true).length;
 if(!heroes||!enemies){
  s.won=heroes>0&&!enemies;s.phaseOver=true;s.countsForBalance=s.won&&heroes*10>=s.cfg.n*3;
  notes.push(s.won?'Победа.':'Отряд пал.');
  s.reply=null;s.trapReply=false;s.queue=[]
 }else{
  if(!s.queue.length)newRound(s);
  s.hero=s.queue[0].id;
  if(s.queue[0].bonusAttack)s.extra=false;
  else{
   if(bonus)s.extra=true;
   if(u[s.hero].extraRound===s.round)s.extra=false
  }
 }
 s.event=notes.join(' ');s.log.push(s.event);if(s.log.length>8)s.log.shift();
 return {s,fx}
}
// Никаких бросков в оценке хода. Предпросмотр, повтор и серия используют один выбор.
function choose(s){
 if(s.phaseOver)return null;
 const a=s.u[s.hero],u=s.u;
 const options=actions(s,true),find=id=>options.find(act=>act.id===id&&!act.disabled);
 const pick=(id,target='self')=>{
  const act=find(id);if(!act)return null;
  const v=buildPlan(s,act,target);
  return v.ok?{act,target,v}:null
 };
 if(blocked(a))return pick('pass');
 if(s.reply)return pick('attack',s.reply)||pick('pass');
 if(s.queue[0]?.bonusAttack){
  for(const t of targets(s,a).sort((b,c)=>b.hp-c.hp)){
   const p=pick('attack',t.id);if(p)return p
  }
  return pick('pass')
 }
 for(const id of ['jump','howl','roar'])if(find(id))return pick(id);
 const foes=targets(s,a),friend=team(s,a.bad),side=G.level(s,a.p);
 const skill=!a.bad&&s.cfg.d>0;
 const score=t=>{
  let n=A.dist(a.p,t.p);
  if(a.bad){
   if(a.promise===t.id)n-=300;else if(a.target===t.id)n-=150;
   if(t.id===a.contact)n-=5;
  }else{
   if(t.pinnedTo)n-=500;
   if(a.hidden&&t.isRanged)n-=40;
   if(a.hidden&&t.mark)n+=30;
   if(ranged(a))n=t.pinnedTo?-500:t.hp*.24+n*.22+(t.isBoss?-1.5:0)
  }
  return n
 };
 foes.sort((a,b)=>score(a)-score(b));
 if(skill){
  if(find('potion')&&a.hp*10<=a.max*4)return pick('potion');
  if(find('heal')){
   const injured=friend.sort((b,c)=>b.hp/b.max-c.hp/c.max)[0];
   if(injured.hp/injured.max<=.59)return pick('heal',injured.id)
  }
  if(find('prayer')){
   const t=friend.find(t=>t.t==='warrior'&&!t.armor)||friend.find(t=>!t.armor);
   if(t)return pick('prayer',t.id)
  }
  // The rogue chooses a trap from the bag. Autoplay never spends one.
  if(find('song')&&!a.song)return pick('song');
  if(find('empower')&&a.mp>=5)return pick('empower');
  if(find('mark'))for(const t of foes){const p=pick('mark',t.id);if(p)return p}
  if(find('spin')){
   const p=pick('spin');
   if(p&&!p.v.victims.some(id=>!u[id].bad))return p
  }
  if(find('aggro')&&a.hp*3>a.max*2&&foes.filter(t=>!t.forced&&t.target&&t.target!==a.id&&A.dist(t.p,a.p)<=A.AGGRO_RADIUS).length>=2)return pick('aggro');
 }
 let fallback=null;
 const offensive=a.hidden?'shadow':'attack';
 for(const t of foes){
  const staff=a.t==='priest'&&A.dist(a.p,t.p)>1;
  const point=staff?pick('staff',t.id)||pick(offensive,t.id):pick(offensive,t.id)||pick('staff',t.id);
  if(!point)continue;
  if(point.v.blocked&&!t.pinnedTo&&!a.forced&&a.promise!==t.id){
   if(!fallback||point.v.guards.length<fallback.v.guards.length)fallback=point;
   continue
  }
  fallback=point;break
 }
 if(fallback){
  const t=u[fallback.target];
  if(skill){
   let use;
   if(a.t==='mage'){
    if(find('ice')&&t.pinnedTo)use='ice';
    else if(find('fire')&&t.hp>=20)use='fire';
    else if(find('spark'))use='spark'
   }else if(find('double')&&t.hp>=8)use='double';
   else if(find('power')&&t.hp>=10)use='power';
   if(use)fallback.act=find(use)
  }
  return fallback
 }
 if(Object.keys(s.high||{}).length&&foes.length){
  // Уровень меняется только при наличии цели на другом ярусе либо позиции для стрельбы.
  const id=side?'descend':'climb';
  const act=actions(s).find(k=>k.id===id&&!k.disabled);
  if(act){
   options.push(act);
   for(const t of foes){
    if(!ranged(a)&&same(s,a.p,t.p))continue;
    const goals=ranged(a)?act.targets.filter(p=>!G.line(s,p,t.p).blocked):sides(s,t.p);
    if(!goals.length)continue;
    const path=G.planStairs(s,a.id,goals,{mist:!!a.hidden});
    if(path&&act.targets.includes(path.p))return pick(id,path.p)
   }
  }
 }
 return pick('pass')
}
function step(input,action,target,options={}){
 if(!input||input.phaseOver)return null;
 const s=hydrate(plain(input));
 const act=actions(s,action!=='climb'&&action!=='descend').find(o=>o.id===action);
 const v=buildPlan(s,act,target);
 if(!v.ok||v.blocked&&options.confirmMove!==true)return null;
 try{
  const result=resolve(s,act,target,v,tape(s,action,options.rolls||[]),options);
  result.s.revision=(input.revision||0)+1;
  return plain(result)
 }catch(e){if(e.need)return {need:e.need};if(e.invalidRoll)return null;throw e}
}
function ai(s){
 const c=choose(s);return c?{action:c.act.id,target:c.target}:null
}
const read=fn=>(s,...args)=>fn(hydrate(plain(s)),...args);
function gmAdjust46(input,options){
 const s=hydrate(plain(input));
 return resolve(s,{id:'gmAdjust46'},null,{},null,options)
}
g.Duel={gmAdjust46,boostWolf,begin,actions:read(actions),plan:read(plan),step,ai:read(ai),names,sync,hydrate,reconcile,Arena:A,Fields:g.Fields,Sight:G};
})(realm);
host.GBDuel46=realm.Duel;
})(globalThis);
