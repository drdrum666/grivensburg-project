/* Grivensburg HF45.4.6 · actions are evaluated only from a room snapshot and committed dice. */
(function(host){
"use strict";
const realm={CombatRules:host.CombatRules};
const gladeRules=()=>{
 const R=host.WolfGladeRules;
 if(!R?.Ground||!R.Cover||!R.Glade)throw Error('Не загружены правила «Волчьей поляны». Проверьте wolf-glade-rules.js.');
 return R
};
(function(root){
'use strict';
const TRAP_PRICE=2,AGGRO_RADIUS=2,W=11,H=7,N=W*H,C=root.CombatRules;
const xy=(x,y)=>x+y*W, X=p=>p%W,Y=p=>Math.floor(p/W);
const valid=p=>Number.isInteger(p)&&p>=0&&p<N;
const name=p=>valid(p)?'АБВГДЕЖЗИКЛ'[X(p)]+(Y(p)+1):'—';
const dist=(p,q)=>Math.abs(X(p)-X(q))+Math.abs(Y(p)-Y(q));
const around=p=>[p+1,p-W,p+W,p-1].filter(i=>valid(i)&&dist(i,p)===1);
const dup=o=>JSON.parse(JSON.stringify(o));
const alive=s=>Object.values(s.u).filter(a=>a.hp>0);
// All paths are anchor paths. A large actor is still one target and one ID.
const tiles=(a,p=a.p)=>a.wide&&X(p)<W-1?[p,p+1]:[p];
const at=(s,p)=>alive(s).filter(a=>a.p===p||a.wide&&X(a.p)<W-1&&a.p+1===p);
const floor=(s,p)=>valid(p)&&!s.ob[p]&&(!s.glade||Y(p)<s.rows&&!s.glade.activeBossReserve?.includes(p));
const free=(s,p)=>floor(s,p)&&!at(s,p).length;
const fits=(s,a,p)=>floor(s,p)&&(!a.wide||X(p)<W-1&&floor(s,p+1));
const stand=(s,a,p,except)=>fits(s,a,p)&&tiles(a,p).every(q=>at(s,q).every(b=>b===a||b===except));
const distance=(a,b,p=a.p,q=b.p)=>!a.wide&&!b.wide?dist(p,q):
 Math.abs(Y(p)-Y(q))+Math.max(0,X(p)-X(q)-Number(!!b.wide),X(q)-X(p)-Number(!!a.wide));
const linked=(s,a)=>alive(s).some(b=>b.contact===a.id||a.contact===b.id);
const grade=(p,t)=>dist(p,t);
const options={trap:'Капкан',pass:'Уступи дорогу',spin:'Вихрь',aggro:'Агр',wolf:'Лютоволк',area:'Прицел'};
const role={warrior:'Варрен',priest:'Элира',rogue:'Шейд',archer:'Нэйра',mage:'Лиэль',bard:'Ривен',bandit:'Бандит',chief:'Главарь',bowman:'Стрелок',direwolf:'Лютоволк',wolf:'Волк'};
const base={warrior:43,priest:28,archer:25,rogue:25,bard:22,mage:22,bandit:24,chief:49,bowman:19,direwolf:22,wolf:16};
const cells=Array.from({length:N},(_,n)=>n);
function area(p,r,include=true){return cells.filter(i=>dist(i,p)<=r&&(include||i!==p))}
function affected(s,loc,except){return alive(s).filter(o=>(loc.includes(o.p)||o.wide&&loc.includes(o.p+1))&&o.id!==except)}
function openSide(s,ally,pathY,used){
 if(linked(s,ally)||ally.lock||ally.pinned||ally.pinnedTo||ally.stun||ally.frozen)return -1;
 const p=ally.p;
 const v=[p-W,p+W].find(i=>Y(i)!==pathY&&fits(s,ally,i)&&tiles(ally,i).every(q=>free(s,q)&&!s.traps.includes(q)&&!used.has(q)));
 return v??-1
}
/* A step into a friendly cell is a complete horizontal transit. It cannot
   terminate on a friend. Side niches are reserved until the transit ends. */
function route(s,id,goals,config={}){
 // Во время поиска позиции неизменны. Лютоволк и его жертва могут делить клетку.
 const occupied=new Array(N);
 const a=s.u[id],start=a.p;
 for(const u of alive(s))if(u!==a&&valid(u.p))for(const q of tiles(u))(occupied[q]??=[]).push(u);
 const busy=p=>occupied[p]||a.wide&&occupied[p+1];
 const vacant=p=>fits(s,a,p)&&!busy(p);
 const targets=goals.filter(p=>vacant(p)||p===start||!a.wide&&fits(s,a,p)&&config.trigger?.includes(p));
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
   if(seen.has(offset+to)||!fits(s,a,to))continue;
   let via=[],motion=[];
   if(!config.mist&&busy(to)){
    if(!s.allow||Y(p)!==Y(to))continue;
    const dx=to-p,shifts=new Map(),used=new Set();
    // A horizontal crossing can span several steps of the same wide unit.
    // Book one side niche per ally, with no risk roll during that transit.
    let allowed=true;
    while(Y(p)===Y(to)&&fits(s,a,to)&&busy(to)){
     for(const q of tiles(a,to)){
      const occupants=occupied[q];if(!occupants)continue;
      const friend=occupants[0];
      if(occupants.length!==1||friend.bad!==a.bad){allowed=false;break}
      if(shifts.has(friend.id))continue;
      const side=openSide(s,friend,Y(p),used);if(side<0){allowed=false;break}
      for(const n of tiles(friend,side))used.add(n);
      const yieldStep={id:friend.id,origin:friend.p,side,step:v.path.length+via.length};
      shifts.set(friend.id,yieldStep);motion.push(yieldStep)
     }
     if(!allowed)break;
     via.push(to);to+=dx
    }
    if(!allowed||!vacant(to)||Y(to)!==Y(p)||seen.has(offset+to))continue;
    if(s.glade)for(const shift of motion)shift.until=v.path.length+via.length-1
   }
   open.push({p:to,path:v.path.concat(via,to),yield:v.yield.concat(motion),mask,cost})
  }
 }
 return null
}
function interceptors(s,id,goalId,paid){
 const m=s.u[id];
 if(!m||!m.hp||m.hidden)return [];
 return alive(s).filter(g=>g.bad!==m.bad&&g.id!==goalId&&g.t!=='bowman'&&(!g.used||(g.hidden&&g.t==='rogue'))&&!g.lock&&!g.frozen&&!g.pinned&&(!g.hidden||(g.t==='rogue'&&(!(m.mark>0)||paid?.includes(g.id)))))
}
function intercept(s,plan,id,goalId,paid){
 const events=[];
 if(!plan||plan.path.length<2)return events;
 // На одном шаге реакция из тумана идёт до попытки остановить бегущего.
 const candidates=interceptors(s,id,goalId,paid);
 // The outer loop orders by path distance. For ties keep the full initial
 // initiative order, even when a defender has already acted this round.
 if(candidates.length>1){
  const ids=s.interceptOrder||s.queue?.map(b=>b.id)||[];
  const rank=k=>{const i=ids.indexOf(k);return i<0?Infinity:i};
  candidates.sort((a,b)=>Number(!!b.hidden)-Number(!!a.hidden)||rank(a.id)-rank(b.id)||
    (b.init||0)-(a.init||0)||a.id.localeCompare(b.id))
 }
 for(let step=0;step<plan.path.length-1;step++){
  const yielding=plan.yield.some(a=>step>=a.step&&step<=(a.until??a.step));
  const pt=plan.path[step];
  for(const g of candidates){
   if(yielding&&!g.hidden)continue;
   if(distance(s.u[id],g,pt)!==1||events.some(u=>u.id===g.id))continue;
   const event={id:g.id,step,pt};
   if(g.t==='rogue'&&g.hidden)event.glance=true;
   events.push(event)
  }
 }
 return events
}
root.Arena={tiles,fits,stand,distance,affected,floor,TRAP_PRICE,AGGRO_RADIUS,W,H,N,xy,X,Y,name,dist,valid,cells,around,area,free,linked,at,alive,dup,role,options,route,interceptors,intercept};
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
 map('drains','rats','Старый коллектор','Канализация','Колонна перекрывает выстрел. Скелет и куча помёта мешают пройти.',
 [p('pillar',5,2,1,2),p('heap',3,4,2,2)],[[3,3],[2,1],[0,2],[2,5],[3,6],[0,6]]);
 map('hall','bandits','Зал графа','Усадьба','Прикройте стрелков и следите за открытыми флангами.',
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
const occupied=s=>new Set([...A.alive(s).flatMap(a=>A.tiles(a)),...(s.glade?.activeBossReserve||[])]);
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
 if(!valid(from)||!valid(to)||s.glade&&(Y(from)>=s.rows||Y(to)>=s.rows))return {path:[],blocked:true,block:null,cover:false,penalty:0,low:[]};
 const r=ray(from,to),{path}=r,ob=s.ob,block=stop(ob,r),low=[];
 // Only shield terrain intersected by the open centre-to-centre ray counts.
 // A corner touch isn't a crossing. One piece of cover never stacks with another.
 if(block!==null)return {path,blocked:true,block,cover:false,penalty:0,low};
 let coverCell=null,obstructionCell=null,blocker=null,nearest=Infinity;
 for(const obj of s.props||[]){
  if(!(obj.cover===true||obj.cover==null&&obj.type==='bush'))continue;
  let first=null,last=null;
  for(let i=1;i<path.length-1;i++){
   const p=path[i],dx=X(p)-obj.x,dy=Y(p)-obj.y;
   if(dx<0||dy<0||dx>=(obj.w||1)||dy>=(obj.h||1))continue;
   if(first===null)first=p;
   last=p;low.push(p)
  }
  if(first===null)continue;
  const left=steps(from,first),right=steps(to,last);
  if(obj.type==='chair'){
   if(right===1&&right<nearest){nearest=1;coverCell=last;blocker='chair'}
   continue
  }
  if(right<=2&&right<nearest){nearest=right;coverCell=last;blocker=obj.id||obj.key||obj.type}
  if(left===2&&obstructionCell===null)obstructionCell=first;
 }
 const cover=coverCell!==null,obstruction=obstructionCell!==null;
 return {path,blocked:false,block:null,cover,coverCell,blocker,obstruction,obstructionCell,penalty:cover||obstruction?1:0,low}
}
// Resolve the closest legal ray at the final firing position. Do not use
// perceived cover as a reason to aim through the front half of a target.
function shot(s,p,t,actor=s.u?.[s.hero]){
 const [a,b]=A.tiles(t).sort((x,y)=>A.dist(p,x)-A.dist(p,y));
 const near=line(s,p,a),r=near.blocked&&b!=null?line(s,p,b):near;
 if(actor?.t==='archer'&&actor.canBow||actor?.t==='bowman')return r;
 // Spells, marks, staff and song magic still respect opaque walls.
 return {...r,cover:false,coverCell:null,blocker:null,obstruction:false,obstructionCell:null,penalty:0,low:[]}
}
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
   const anchors=a.wide&&X(shade.p)>0?[shade.p,shade.p-1]:[shade.p];
   if(!A.interceptors(s,id,config.goalId).some(b=>!b.hidden&&anchors.some(q=>A.fits(s,a,q)&&A.distance(a,b,q)===1)&&eligible44(s,a,b,shade.p)))transit.push(shade.p)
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
function guards(s,trail,id,goalId=null,paid){
 const a=s.u[id];
 return A.intercept(s,trail,id,goalId,paid).filter(({id:key,pt})=>eligible44(s,a,s.u[key],pt))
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
  if(A.distance(a,b)===1)continue;
  risk??=new Uint32Array(N);
  if(a.wide||b.wide){
   for(const p of A.cells)if(A.fits(s,a,p)&&A.distance(a,b,p)===1)risk[p]|=bit
  }else for(const p of neighbours[b.p])risk[p]|=bit;
  bit*=2
 }
 return route(s,id,goals,{risk,goalId})
}
function aim(s,id,target,trail){
 return {...trail,guards:guards(s,trail,id),line:shot(s,trail.p,target,s.u[id])}
}
// Смещение является частью конкретного выстрела. Выбирать произвольную
// клетку нельзя. Обычная траектория сначала пробует 1–2 шага вверх или вниз.
function shift(s,id,targetId){
 const a=s.u[id],t=s.u[targetId];
 if(!movable(a)||!t||!t.hp||!shot(s,a.p,t).blocked)return null;
 const start=a.p,busy=occupied(s),f=flat(s,level(s,start));
 const clear=p=>t.wide?!shot(s,p,t).blocked:stop(s.ob,ray(p,t.p))===null;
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
   (a.stun?32:0)|(a.used?64:0)|(a.hidden?128:0)|(a.isRanged?256:0)|(a.guard?512:0)|(a.mark>0?1024:0);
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
g.Sight={opaque,line,shot,shift,route,approachSafe,guards,level,stairs,planStairs,stairOptions};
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
names.royal='Царский подхил';names.staff='Разряд посоха';names.wait='Ожидание';names.potionmp='Зелье маны';names.empower50='Влить 50%';
names.rain='Огненный дождь';
Object.assign(names,{meditate:'Медитация',revive:'Воскрешение',wisdom:'Божья мудрость',
 march:C.SONGS.funeral_march.name,inspiring:C.SONGS.inspiring_riff.name,fortune:'Госпожа Удача',double:'Двойной выстрел'});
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
const bow=a=>a.t==='bowman'||a.t==='archer'&&a.canBow;
const ranged=a=>a.t==='archer'?!!a.canBow:!!a.isRanged||['mage','bard'].includes(a.t);
const team=(s,bad)=>A.alive(s).filter(a=>a.bad===bad);
const boss=a=>['ratKing','chief','direwolf'].includes(a.t);
const same=(s,p,q)=>G.level(s,p)===G.level(s,q);
const sides=(s,p)=>A.around(p).filter(q=>A.Y(q)<(s.rows||7)&&same(s,p,q));
// Anchors whose footprints touch the target by an edge, including above
// or below the right cell. Do not treat the seam inside a boss as a side.
function contactCells(s,a,t){
 if(!a.wide&&!t.wide)return sides(s,t.p);
 const out=new Set();
 for(const q of A.tiles(t))for(const p of sides(s,q)){
  for(const anchor of a.wide?[p,p-1]:[p]){
   if(A.fits(s,a,anchor)&&A.distance(a,t,anchor)===1)out.add(anchor)
  }
 }
 return [...out]
}
function flank(a,t,dir){
 return A.X(t.p)+(dir>0?(t.wide?2:1):-(a.wide?2:1))
}
const ids=arr=>arr.map(t=>t.id);
const blocked=a=>a.frozen||a.stun||a.pinned;
// A successful intercept belongs to the running hero's current action.
// The club costs the next own turn. It does not erase the pending reply.
const clubReply=(s,a)=>s.cfg.club10&&s.reply&&(!a.bad||a.clubStun)&&a.stun&&!a.pinned&&!a.frozen;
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
  if(a.songUntil<s.round){a.song=0;delete a.facts.song}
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
 s.interceptOrder=s.queue.map(b=>b.id);
 refreshSupport46(s)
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
 const letter=p.gender==='female'?'F':'M',n=t==='warrior'&&letter==='M'?1:number(p.portrait,1);
 const variant=t+letter+(letter==='F'&&(['mage','warrior'].includes(t)&&n===2||t==='priest'&&n===4)||letter==='M'&&t==='bard'&&n===2?'2':'1');
 const ordinal=t==='priest'?(letter==='F'?(n===4?4:1):2):t==='mage'&&letter==='M'?3:t==='warrior'&&n===2?2:Number(variant.at(-1));
 return {variant,seatKey:t+'_'+(letter==='F'?'female':'male')+'_drow_base_'+ordinal}
}
function player(id,p,opts){
 const items=getItems(opts), cls=p.cls==='rogue'?'archer':p.cls;
 if(!C.CLASS_TABLE[cls])throw Error('Неизвестный герой '+id);
 const slots={...p.slots}, style=C.archerStyle({cls,slots}), t=style==='rogue'?'rogue':cls;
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
 const facts=select(p,'infectedWound deepWound woundTickReceipt sickness infectionUsedBattle infectionEndReceipt drunk hangoverAfterBattle haulFatigue effects prayer prayers song mercenary companionKey secondWindDay meditateUsedDay reviveUsedDay fortuneUsedDay learnedSongs inspiringSong fortuneCharges race raceBonus gender portrait resourcePools');
 if(facts.effects)facts.effects=values(facts.effects);
 if(!C.infectionActive(facts,world))facts.infectedWound=false;
 if(!C.deepWoundActive(facts,world))facts.deepWound=false;
 const ore=p.resourcePools?.hpBaseMax||(vit.temporaryMaxHP?vit.ordinaryMaxHP:max);
 // Preserve custom simulator health caps. A saved sick hero already has reduced HP.
 const normalHP=number(p.healthyMaxHP??p.normalMaxHP,
  C.sicknessActive(facts,world)?(ore===vit.ordinaryMaxHP?C.vitalsWithPrayer({...p,cls,sickness:false},world,stats.total).ordinaryMaxHP:Math.ceil(ore/.9)):ore);
 const baseMax=C.sicknessMaxHP(normalHP,facts,world);
 const fullMax=baseMax+(vit.temporaryMaxHP||0);
 return {id,t,type:t,cls,bad:false,facingX:1,name:p.name||A.role[t]||id,...identify(t,p),slots,
  init:combat.init,hp:Math.min(fullMax,Math.max(0,number(p.hp,max))),max:fullMax,maxHP:fullMax,mp:Math.max(0,number(p.mp,maxMP)),maxMP,resource,maxResource,level,combat,total,gear,
  hidden:t==='rogue'&&concealed!==false,turn:0,used:false,isRanged:priestRay||style==='bow'||['mage','bard'].includes(t),twoHanded,
  meleeKit:style==='melee'||t==='warrior'||t==='rogue'||t==='priest'&&!priestRay&&!!hand&&/sword|axe|mace|dagger|knife|spear|hammer|club|weapon/.test(mh.equipmentKind||hand),
  canRoyal:has('book_heal'),spareHands:inv.filter(k=>k==='torch'||items[k]?.equipmentKind==='shield'),canBow:style==='bow',canFire:has('scroll_fire'),canRain:has('spell_fire_rain')||has('scroll_fire_rain'),canAggro:has('scroll_aggro'),
  hasShield:/shield/.test(slots.offhand||'')||items[slots.offhand]?.equipmentKind==='shield',
  pots:inv.filter(k=>k==='potion_hp').length,mpPots:inv.filter(k=>k==='potion_mp').length,trapCount:inv.filter(k=>k==='trap').length,
  secondWindDay:p.secondWindDay,ordinaryMaxHP:baseMax,healthyMaxHP:normalHP,
  tempHP:Math.min(number(p.hp),C.resourceView(p,vit).hp.temporary),hasLight,
  ordinaryMaxMP:p.resourcePools?.mpBaseMax??(vit.temporaryMaxMP?vit.ordinaryMaxMP:maxMP),
  tempMP:Math.min(number(p.mp),C.resourceView(p,vit).mp.temporary),hasWisdom:!!C.activePrayer(p,world,'god_wisdom'),
  ...(C.songActive(p,world.round,world.battleNo)?{song:C.songModifier(p,world.round,world.battleNo),songUntil:p.song.until}:{}),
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
  wide:false,facts:select(e,'slots potions maxHP atk human phase ai')};
}
const firstOf=(s,t)=>values(s.u).find(a=>a.t===t&&a.hp>0);
const dire=s=>values(s.u).find(a=>a.t==='direwolf');
// Glade 1.7.1. Only the opener of a new battle asks the generator for a
// layout. Deploy/ready, replay and the second phase consume the saved plan.
function startCells(s,R){
 return {heroes:team(s,false).map(a=>R.fromIndex(a.p,s.rows)),
         enemies:team(s,true).map(a=>R.fromIndex(a.p,s.rows))}
}
function validateDeploy(s){
 if(!s.glade)return {ok:true};
 const R=gladeRules(),v=s.glade,actors=A.alive(s);
 for(const a of actors)if(!A.stand(s,a,a.p))return {ok:false,reason:'Клетка занята или выходит за границы поля'};
 // A continuation has fixed survivors, not a deployment. The placement of
 // their last turn is final, even when several allies have surrounded one.
 if(v.continuation||v.location==='sewer'||v.location==='manor')return {ok:true};
 const opts=R.Glade.options(s.rows,v.layoutSeed),pack=v.phase==='pack';
 const base=R.Ground.validate({...opts,starts:pack?startCells(s,R):null},v.objects);
 if(!base.ok||pack)return base;
 // With the boss already present, test real widths and every live slot.
 // The editor's pack validation alone would treat the boss as a wall.
 const shape=a=>a.wide?[[0,0],[1,0]]:[[0,0]];
 const pos=a=>R.fromIndex(a.p,s.rows);
 for(const a of actors){
  const held=v.objects.flatMap(o=>o.blocked).concat(actors.filter(b=>b!==a).flatMap(b=>A.tiles(b).map(q=>R.fromIndex(q,s.rows))));
  if(!actors.some(t=>a.bad!==t.bad&&R.Ground.melee(s.rows,held,pos(a),pos(t),{footprint:shape(a),targetFootprint:shape(t)}).length))
   return {ok:false,reason:'Расстановка перекрывает все подходы к противникам для '+a.name}
 }
 return {ok:true}
}
// Preferred game slots use the full depth of each board so the initial
// portraits and health bars stay readable. These are not editor actors.
const gladeSeats={
 3:{front:[[3,1],[1,0]],rear:[[1,2],[3,0]],
    pack:[[6,1],[9,0],[9,2]],alpha:[[6,0],[7,2]]},
 5:{front:[[3,1],[2,4],[1,0],[0,3]],rear:[[0,3],[1,0],[2,4],[3,1]],
    pack:[[8,2],[6,0],[9,4],[9,0],[6,4],[10,2]],alpha:[[9,0],[9,4],[10,2],[6,0]]},
 7:{front:[[2,3],[3,0],[3,6],[1,0],[1,6],[0,3],[2,1],[2,5]],
    rear:[[0,3],[1,0],[1,6],[2,3],[3,0],[3,6],[0,0],[0,6]],
    pack:[[8,3],[6,0],[9,6],[9,0],[6,6],[10,3],[7,2],[7,5],[10,1],[8,4],[5,3]],
    alpha:[[9,1],[9,5],[6,0],[6,6],[10,3],[8,3],[8,6]]}
};
function gladeSlots(s,prior,formation){
 const n=s.rows,mid=(n-1)/2,alpha=dire(s),heroes=team(s,false),enemies=team(s,true);
 const rows=Array.from({length:n},(_,y)=>y).sort((a,b)=>Math.abs(a-mid)-Math.abs(b-mid));
 const taken=new Set(s.glade.reserved.slice(0,prior?1:2));
 // Leave the editor's visual clearance at spawn, but only the anchor is occupied.
 if(alpha)alpha.p=s.glade.reserved[0];
 function seat(a,p){
  if(p==null||!A.floor(s,p)||taken.has(p))throw Error('Нет места для '+a.name+' на поляне');
  a.p=p;taken.add(p)
 }
 for(const a of heroes)if(prior?.u[a.id]?.hp>0)seat(a,prior.u[a.id].p);
 // Keep newcomers away from the sprite edge, never displace a survivor there.
 if(prior)taken.add(s.glade.reserved[1]);
 const valid=p=>A.floor(s,p)&&!taken.has(p)&&!s.traps.includes(p);
 // Leave a clear row between groups. This also works for an eight-player
 // single-class party and eleven wolves with ally yielding disabled.
 const preferred=kind=>formation<0?gladeSeats[n][kind].map(([x,y])=>A.xy(x,y)):[];
 const stagger=rows.filter(y=>y%2===formation);
 const spread=(cols,lanes)=>cols.flatMap(x=>lanes.map(y=>A.xy(x,y)));
 for(const a of heroes.filter(a=>a.p==null).sort((a,b)=>Number(b.t==='warrior')-Number(a.t==='warrior'))){
  const columns=a.isRanged?[0,2,1,3]:[3,1,2,0];
  seat(a,preferred(a.isRanged?'rear':'front').concat(spread(columns,stagger),spread(columns,rows)).find(valid))
 }
 const columns=[8,7,9,10,6,5],slots=preferred(alpha?'alpha':'pack').concat(spread(columns,stagger),spread(columns,rows));
 for(const a of enemies)if(a!==alpha)seat(a,slots.find(valid))
}
function gladeLineUp(s,opts){
 const R=gladeRules(),prior=opts.stage&&opts.previous?.glade?opts.previous:null;
 const saved=opts.glade||prior?.glade;
 const rows=s.rows=saved?.rows||g.Fields.rowCount(s.cfg),alpha=dire(s);
 const layoutSeed=String(saved?.layoutSeed??opts.layoutSeed??(s.cfg.seed+'-'+(opts.id||s.number)));
 const params=R.Glade.options(rows,layoutSeed);
 const reserved=params.reserved.map(q=>R.toIndex(q,rows));
 s.glade={version:R.version,location:params.location,battleId:opts.id||'wolf-'+layoutSeed,
   layoutSeed,rows,unitScale:params.unitScale,reserved,...(saved?plain(saved):{}),
   phase:alpha?'alpha':'pack',activeBossReserve:alpha?[]:reserved.slice(0,1),continuation:!!prior};
 const v=s.glade;
 if(saved){
  Object.assign(s,R.terrain(rows,v.objects));
  if(prior)s.traps=arr(prior.traps).filter(p=>A.floor(s,p));
  if(opts.glade&&opts.initial46){
   for(const a of A.alive(s)){
    a.p=opts.initial46[a.id];
    if(!A.valid(a.p))throw Error('Состав отряда изменился во время расстановки')
   }
  }else gladeSlots(s,prior,-1);
  return
 }
 // Validate and commit exactly one shrub plus one obstacle. A failed first
 // draft may be retried here only, never after players have seen a layout.
 let reason='Недоступная расстановка на поляне';
 for(let i=0;i<12;i++){
  s.ob={};for(let p=rows*A.W;p<A.N;p++)s.ob[p]='edge';
  for(const a of A.alive(s))delete a.p;
  gladeSlots(s,null,i<2?-1:(Math.floor(rows/2)+i)%2);
  v.starts=startCells(s,R);v.layoutSeed=i?layoutSeed+'-'+i:layoutSeed;
  const rules={...params,starts:v.starts,seed:v.layoutSeed,keepBossFree:!alpha};
  const empty=R.Ground.validate(rules,[]);
  if(!empty.ok){reason=empty.reason;continue}
  v.objects=R.Ground.generate(rules);
  if(v.objects.length!==2||v.objects.filter(o=>params.catalog[o.key].cover).length!==1)continue;
  Object.assign(s,R.terrain(rows,v.objects));
  const check=validateDeploy(s);
  if(!check.ok){reason=check.reason;continue}
  v.foreground={left:'rimL',right:'rimR'};
  for(const obj of v.objects){
   const edge=params.catalog[obj.key].edge;
   if(edge)v.foreground[edge]=obj.key
  }
  return
 }
 throw Error(reason)
}
// The sewer editor uses the same 11-column projection as the glade. The GM
// rolls the layout once, before the players choose a seat. Never consume the
// combat dice stream, even on retried room transactions.
const sewerLayout=(()=>{
 const obstacleHeight=kind=>kind==='bones'?2:1;
 const over=(p,q)=>q.c===p.c&&q.r>=p.r&&q.r<p.r+obstacleHeight(p.kind);
 function connected(n,items){
  const blocked=new Set();
  for(const o of items)for(let r=o.r;r<o.r+obstacleHeight(o.kind);r++)blocked.add(A.xy(o.c,r));
  const open=n*A.W,seen=new Set([0]);
  for(const p of seen)for(const q of A.around(p))if(q<open&&!blocked.has(q))seen.add(q);
  return seen.size+blocked.size===open
 }
  function randomFor(seed) {
    const text=String(seed);
    let s=2166136261;
    for (let i=0; i<text.length; i++) s=Math.imul(s^text.charCodeAt(i),16777619);
    return () => {
      s=(s+0x6d2b79f5)|0;
      let v=Math.imul(s^(s>>>15),s|1);
      v^=v+Math.imul(v^(v>>>7),v|61);
      return ((v^(v>>>14))>>>0)/4294967296;
    };
  }
function fresh(n,party,random){
 const rand=list=>list[Math.floor(random()*list.length)];
 for(let trial=0;trial<55;trial++){
  const kinds=['dung'];
  if(n>3&&random()<.81)kinds.push('bones');
  if(random()<(n===3?.42:.27)||kinds.length===1&&n>3)kinds.push('pillar');
  let items=[];
  for(const kind of kinds){
   const height=obstacleHeight(kind),choices=[];
   for(let r=0;r+height<=n;r++)for(let c=3;c<=7;c++){
    const p={kind,c,r};
    if(party.some(u=>over(p,u)||u.key==='ratKing'&&Math.abs(c-u.c)<2&&u.r>=r&&u.r<r+height))continue;
    if(items.some(q=>Math.abs(c-q.c)+Math.max(0,q.r-r-height+1,r-q.r-obstacleHeight(q.kind)+1)<2))continue;
    choices.push(p);
   }
   if(choices.length)items.push(rand(choices))
  }
  if(!items.length)continue;
  if(connected(n,items))return items;
 }
 throw Error('Не удалось оставить проход в коллекторе')
}

 return (s,opts)=>{
  const saved=opts.glade,n=s.rows=saved?.rows||g.Fields.rowCount(s.cfg),mid=(n-1)/2;
  const layoutSeed=String(saved?.layoutSeed??opts.layoutSeed??(s.cfg.seed+'-'+(opts.id||s.number)));
  const king=firstOf(s,'ratKing'),actors=A.alive(s);
  const unitScale=gladeRules().Glade.unitScale(n);
  const taken=new Set();
  const seat=(a,p)=>{
   if(!A.valid(p)||p>=n*A.W||taken.has(p))throw Error('Нет свободного места в коллекторе');
   a.p=p;taken.add(p)
  };
  if(saved&&opts.initial46){
   for(const a of actors)seat(a,opts.initial46[a.id])
  }else{
   const lo=n===7?1:0,hi=n===7?5:n-1;
   if(king)seat(king,A.xy(7,mid));
   const place=(group,seats,columns)=>{
    const choices=seats.concat(columns.flatMap(c=>Array.from({length:n},(_,r)=>[c,r]))).map(([c,r])=>A.xy(c,r));
    for(const a of group)seat(a,choices.find(p=>!taken.has(p)))
   };
   place(team(s,false).sort((a,b)=>Number(a.isRanged)-Number(b.isRanged)),[[2,mid],[1,lo],[0,mid],[1,hi],[3,0],[3,n-1],[0,1],[0,n-2]],[2,1,0,3]);
   place(team(s,true).filter(a=>a!==king),[[9,lo],[9,hi],[10,mid],...king?[]:[[8,mid]],[7,0],[7,n-1],[9,mid]],[8,10,9,7,6,5])
  }
  const party=actors.map(a=>({key:a.t,c:A.X(a.p),r:A.Y(a.p)}));
  const items=saved?saved.objects.map(({key:kind,c,r})=>({kind,c,r})):fresh(n,party,randomFor(layoutSeed));
  s.ob={};s.props=[];s.high={};
  for(let p=n*A.W;p<A.N;p++)s.ob[p]='edge';
  const objects=items.map(({kind:key,c,r},i)=>{
   const id='sewer-'+i,h=obstacleHeight(key),blocked=[];
   if(!['dung','pillar','bones'].includes(key)||c<3||c>7||r<0||r+h>n||n===3&&h>1)throw Error('Неверный объект коллектора');
   for(let j=0;j<h;j++){
    const p=A.xy(c,r+j);
    if(taken.has(p)||s.ob[p])throw Error('Поле коллектора изменилось во время расстановки');
    s.ob[p]=key;blocked.push({c,r:r+j})
   }
   s.props.push({id,key,type:key,x:c,y:r,w:1,h,cover:false});
   return {id,key,c,r,blocked}
  });
  s.glade={version:'sewer-5',location:'sewer',battleId:saved?.battleId||opts.id||'sewer-'+layoutSeed,rows:n,layoutSeed,unitScale,
   phase:king?'boss':'pack',objects,activeBossReserve:[],reserved:[],continuation:false}
 }
})();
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
// ManorBattle.roll from the scene. The layout roll is independent of combat rolls.
function placeChair(s,opts){
 const guests=team(s,false),n=s.rows,area=[],reserve=[];
 const taken=new Set(Object.values(s.u).map(o=>o.p));
 for(let col=1;col<=4;col++)for(let y=0;y<n;y++){
  const cell=A.xy(col,y);
  if(taken.has(cell)||!A.floor(s,cell))continue;
  reserve.push(cell);
  if(guests.some(o=>A.X(o.p)===col&&A.Y(o.p)>y&&A.Y(o.p)-y<=(n===7?4:n===5?3:1)))continue;
  const near=guests.slice(0,4).find(o=>o.p===cell-1);
  area.push(cell);
  if(near)for(let i=0;i<(near.t==='archer'&&near.canBow?4:1);i++)area.push(cell)
 }
 const list=area.length?area:reserve;
 const pick=q=>q[Math.floor(opts.chairRoll*q.length)];
 let p=pick(list);
 const pinned=new Set(Object.values(opts.positions||{}));
 if(pinned.has(p)){
  const other=list.filter(q=>!pinned.has(q));
  p=pick(other.length?other:reserve.filter(q=>!pinned.has(q)));
 }
 if(p==null)throw Error('Нет места для кресла');
 s.props.push({type:'chair',key:'chair',id:'chair',x:A.X(p),y:A.Y(p),w:1,h:1,cover:true});
 s.ob[p]='chair';s.cfg.chair=p
}

function manorLayout(s,opts){
 const saved=opts.glade,n=s.rows;
 const layoutSeed=String(saved?.layoutSeed??opts.layoutSeed??s.cfg.seed);
 if(saved){
  const p=saved.chair;
  if(saved.location!=='manor'||saved.rows!==n||!Number.isInteger(p)||!A.floor(s,p)||A.X(p)<1||A.X(p)>4||A.Y(p)>=n)throw Error('Некорректная клетка кресла в зале графа');
  s.props.push({type:'chair',key:'chair',id:'chair',x:A.X(p),y:A.Y(p),w:1,h:1,cover:true});
  s.ob[p]='chair';s.cfg.chair=p
 }else{
  let field=Number(layoutSeed);
  if(!Number.isFinite(field)){
   field=2166136261;
   for(let i=0;i<layoutSeed.length;i++)field=Math.imul(field^layoutSeed.charCodeAt(i),16777619)
  }
  let z=((field^0x4600139a)+0x6D2B79F5)>>>0;
  z=Math.imul(z^(z>>>15),z|1);z^=z+Math.imul(z^(z>>>7),z|61);
  const chairRoll=opts.chairRoll>=0&&opts.chairRoll<1?opts.chairRoll:((z^(z>>>14))>>>0)/4294967296;
  placeChair(s,{...opts,chairRoll})
 }
 const chair=s.cfg.chair,c=A.X(chair),r=A.Y(chair);
 s.glade={version:'manor-3.1',location:'manor',battleId:saved?.battleId||opts.id||'manor-'+layoutSeed,
  rows:n,layoutSeed,chair,unitScale:gladeRules().Glade.unitScale(n),
  phase:team(s,true).some(a=>a.t==='chief')?'boss':'pack',
  objects:[{id:'chair',key:'chair',c,r,blocked:[{c,r}]}],activeBossReserve:[],reserved:[],continuation:false}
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
 const cfg={field,n,d,...(opts.club10?{club10:true}:{}),...(field==='forest'&&opts.classic?{classic:true}:{}),isDark:!!opts.isDark,passives:true,secondWind:opts.secondWind!==false,seed:number(opts.seed,1)>>>0};
 const s={u,cfg,day:opts.day||1,number:opts.number??1,stage:+opts.stage||0,round:Math.max(0,(opts.round||1)-1),count:0,
  title:opts.title||map.name,theme:map.theme,mode:'duel',diceMode:opts.mode==='2d10'?'2d10':'d20',phaseOver:false,
  fatigue:opts.fatigue??(opts.number>=4),allow:opts.allow!==false,seed:cfg.seed,queue:[],traps:[],log:[],extra:true,event:'',revision:0};
 if(field==='forest'&&!opts.legacyLayout&&(!opts.previous||opts.previous.glade))gladeLineUp(s,opts);
 else if(field==='drains'&&!opts.legacyLayout)sewerLayout(s,opts);
 else lineUp(s);
 if(field==='hall'&&!opts.legacyLayout)manorLayout(s,opts);
 const chosen=team(s,false).map(t=>opts.positions?.[t.id]??t.p);
 if(chosen.some(p=>!A.floor(s,p)||!s.glade?.continuation&&A.X(p)>=4)||new Set(chosen).size!==n)throw Error('Недопустимая расстановка отряда');
 team(s,false).forEach((a,i)=>a.p=chosen[i]);
 const deployment=validateDeploy(s);
 if(!deployment.ok)throw Error(deployment.reason);
 s.initial46=Object.fromEntries(A.alive(s).map(o=>[o.id,o.p]));
 if(opts.previous&&opts.stage){
  const prev=opts.previous;
  for(const old of values(prev.u))if(!old.bad&&old.hp===0&&!s.u[old.id]){
   const body=plain(old);body.p=A.valid(old.p)&&A.Y(old.p)<s.rows?old.p:A.xy(0,Math.floor(s.rows/2));
   s.u[old.id]=body
  }
  // Traps are attached to floor cells. Discard only cells outside the new map.
  s.traps=arr(prev.traps).filter(p=>A.valid(p)&&A.Y(p)<s.rows&&!s.ob[p]);
  for(const a of team(s,false)){
   const old=prev.u[a.id];if(!old)continue;
   if(a.t==='rogue'&&old.t==='rogue'){
    a.hidden=old.hidden??a.hidden;
    a.sneakNextHit=!!old.sneakNextHit
   }
   // Continuation consumes one round, not a complete battle reset.
   for(const key of ['hp','mp','tempHP','tempMP','guard','safeUsed','charged','resource','secondWindDay','turn','armor','song','burn','burnDamage','burnSource','stun','frozen','fury','fear','prayerExpired'])if(old[key]!=null)a[key]=old[key];
   for(const key of ['shotCD','markCD','guardCD','sneakCD','hamstringCD','armorUntil','songUntil','furyUntil','fearUntil'])if(old[key]!=null)a[key]=Math.max(0,old[key]-prev.round+s.round);
   // Carry the exact unspent temporary pools. A prayer ending on this
   // transition must remove its cap as well as its remaining grant.
   const shift=s.round-prev.round;
   if(old.hasPrayer||old.hasWisdom){
    const map=C.prayerMap(old.facts),env={round:s.round+1,battleNo:s.number};
    for(const [id,tag] of Object.entries(map)){
     map[id]={...tag,round:tag.round+shift,battleNo:s.number};
     if(!C.activePrayer({prayers:map},env,id))delete map[id]
    }
    delete a.facts.prayer;a.facts.prayers=map;
    if(old.ordinaryMaxHP!=null)a.ordinaryMaxHP=old.ordinaryMaxHP;
    if(old.ordinaryMaxMP!=null)a.ordinaryMaxMP=old.ordinaryMaxMP;
    updatePrayer({...s,round:env.round},a,null)
   }
   const song=old.facts?.song,bg=old.facts?.inspiringSong;
   if(bg?.until!=null)a.facts.inspiringSong={...bg,battleNo:s.number,until:bg.until+shift};
   if(song&&a.songUntil!=null)a.facts.song={...song,battleNo:s.number,until:a.songUntil};
   for(const key of ['fortuneCharges','meditateUsedDay','reviveUsedDay','fortuneUsedDay'])if(old.facts?.[key]!=null)a.facts[key]=plain(old.facts[key]);
   for(const key of ['deepWound','infectedWound','sickness','infectionUsedBattle','infectionEndReceipt'])if(old.facts?.[key]!=null)a.facts[key]=plain(old.facts[key]);
   for(const key of ['deepWound','infectedWound'])if(a.facts[key])a.facts[key].battleNo=s.number;
   if(a.facts.infectionUsedBattle===prev.number)a.facts.infectionUsedBattle=s.number;
   if(old.healthyMaxHP!=null){a.healthyMaxHP=old.healthyMaxHP;a.ordinaryMaxHP=old.ordinaryMaxHP;a.maxHP=a.max=old.maxHP}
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
 for(const a of values(s.u))if(!a.bad){
  a.slots??={};a.facts??={};
  // Older snapshots could mark an unarmed archer as a ranged unit.
  if(a.t==='archer'){
   a.canBow=C.archerStyle({cls:'archer',slots:a.slots})==='bow';
   a.isRanged=a.canBow;a.meleeKit=!a.canBow;a.hidden=false;a.sneakNextHit=false
  }
 }else a.wide=false;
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
   if(a.facts.song)e.song=a.facts.song;
   else if(e.song?.battleNo===s.number)e.song=null;
   if(a.enraged)e.enraged=true;
   if(a.t==='direwolf')e.ballDropped=!!a.ballDropped;
   continue
  }
  const p=players[a.id];if(!p)continue;
  if(a.revived46&&a.hp>0&&p.hp<=0)Object.assign(p,C.resurrectionCleanse());
  p.hp=a.hp;p.mp=a.mp;p.maxHP=a.maxHP;p.healthyMaxHP=a.healthyMaxHP;
  if(a.swappedHand){
   const prev=p.slots?.offhand,now=a.slots.offhand;
   if(prev!==now){
    const inv=values(p.inv),ix=inv.indexOf(now);
    if(ix>=0){if(prev)inv[ix]=prev;else inv.splice(ix,1);p.inv=inv;p.slots={...p.slots,offhand:now}}
   }
  }
  for(const key of ['meditateUsedDay','reviveUsedDay','fortuneUsedDay','inspiringSong','fortuneCharges','song','effects','deepWound','infectedWound','woundTickReceipt','infectionUsedBattle','infectionEndReceipt','sickness']){
   if(a.facts[key]!==undefined)p[key]=a.facts[key];
   else if(['song','inspiringSong'].includes(key)&&p[key]?.battleNo===s.number)p[key]=null;
  }
  if(a.hasPrayer||a.hasWisdom||a.prayerExpired){
   p.prayers={...a.facts.prayers};p.prayer=null;
   // normalizePlayerResources otherwise treats a new shield as ordinary
   // healing *and* a temporary grant whenever the hero starts below max.
   p.resourcePools={...p.resourcePools,version:1,hp:a.tempHP||0,
    hpBaseMax:a.ordinaryMaxHP,hpCap:Math.max(0,a.maxHP-a.ordinaryMaxHP)};
   const mpBase=a.ordinaryMaxMP??a.maxMP;
   Object.assign(p.resourcePools,{mp:a.tempMP||0,mpBaseMax:mpBase,mpCap:Math.max(0,a.maxMP-mpBase)});
   p.maxHP=a.maxHP;p.maxMP=a.maxMP;
  }
  if(a.t==='rogue'){
   p.sneakNextHit=!!a.sneakNextHit;
   if(a.sneakCD)Object.assign(p,{sneakHitBattle:s.number,sneakHitRound:a.sneakCD-5})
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
  const room=s.glade?null:g.Fields.layout(s.cfg);
  const preferred=room&&actor.bad?(actor.isRanged?room.shooters:room.melee):[];
  const columns=actor.bad?[10,9,8,7,6,5]:[0,1,2,3];
  const mid=(s.rows-1)/2;
  const rows=Array.from({length:s.rows},(_,k)=>k).sort((a,b)=>Math.abs(a-mid)-Math.abs(b-mid));
  const p=preferred.concat(columns.flatMap(x=>rows.map(y=>A.xy(x,y)))).find(k=>A.stand(s,actor,k)&&!A.tiles(actor,k).some(p=>s.traps.includes(p)));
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
  if(old.t==='bard'&&JSON.stringify(C.learnedBardSongs(old.facts))!==JSON.stringify(C.learnedBardSongs(p))){
   old.facts.learnedSongs=C.learnedBardSongs(p);changed=true
  }
  // A GM may change intoxication from the dashboard between turns.
  if(C.drunkStep(old.facts)!==C.drunkStep(p)||old.facts.hangoverAfterBattle!=p.hangoverAfterBattle){
   old.facts.drunk=C.drunkStep(p);old.facts.hangoverAfterBattle=p.hangoverAfterBattle??null;changed=true
  }
  const equip=!sameSlots(old.slots,p.slots), inventory=['pots','mpPots','trapCount','canFire','canAggro','canRain','canRoyal'].some(k=>old[k]!==next[k])||JSON.stringify(old.spareHands)!==JSON.stringify(next.spareHands);
  // Refresh the displayed stats without rerolling or reordering the current round.
  if(old.init!==next.init||old.level!==next.level){old.init=next.init;old.level=next.level;changed=true}
  if(s.hero===id&&!s.queue[0]?.bonusAttack){
   if(p.extraActionRound===s.round&&s.extra){s.extra=false;old.extraRound=s.round;changed=true}
   if(p.mainActionRound===s.round&&!s.mainSpent&&!s.reply){s.mainSpent=id;changed=true}
  }
  if(!equip&&!inventory)continue;
  if(equip){
   const wasRogue=old.t==='rogue';
   Object.assign(old,select(next,'t type cls gear combat total facts healthyMaxHP ordinaryMaxHP ordinaryMaxMP tempHP tempMP hasLight baseStats hasPrayer hasWisdom slots name max maxHP maxMP maxResource meleeKit twoHanded hasShield isRanged variant seatKey canBow init'));
   old.hp=Math.min(old.hp,old.maxHP);
   old.mp=Math.min(old.mp,old.maxMP);
   if(old.t!=='rogue'){old.hidden=false;old.sneakNextHit=false}
   else if(!wasRogue)old.hidden=next.hidden;
   if(old.guard&&!old.hasShield){old.guard=0;old.guardCD=s.round+4}
   
  }
  Object.assign(old,select(next,'pots mpPots trapCount canAggro canFire canRain canRoyal spareHands'));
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
   enemies[a.id]={...a.facts,song:null,id:a.id,key:a.key,name:a.name,hp:a.hp,currentHP:a.hp,maxHP:a.max,atk:a.atk,human:a.human,
    role:a.isRanged?'back':'front',isRanged:a.isRanged,aggroTargetId:a.target||'',meleeContactId:a.contact||'',turnNo:a.turn};
   continue
  }
  const {id,cls,level,name,hp,mp,maxHP,maxMP,resource,total,combat,slots}=a,mainStat=C.CLASS_TABLE[cls].main;
  const shield=a.guard?{...C.planShield(s.round,s.number),shieldCharges:a.guard}:{};
  // The HF46 modifier already includes the song once on attack and defense.
  players[id]={...a.facts,...shield,song:null,id,cls,name,hp,mp,maxHP,maxMP,level,mainStat,total,main:total[mainStat],
    stats:{mainStat,total},slots,combat,def:combat.def,resource,power:resource,
    hasShield:a.hasShield,twoHanded:a.twoHanded,isRogue:a.t==='rogue',role:a.hidden?'stealth':a.isRanged?'back':'front'}
 }
 return {players,enemies,round:s.round,battleNo:s.number,queue:s.queue,diceMode:s.diceMode,difficulty:['easy','normal','hard'][s.cfg.d],day:s.day}
}
// A held melee contact or a reply must stay in place. Otherwise the visible
// rogue uses the same rear/flank priority without the hidden transit privilege.
function approachMelee(s,a,t,adj){
 if(adj.includes(a.p))return {p:a.p,path:[a.p],yield:[]};
 const front=adj.find(p=>A.X(p)===flank(a,t,t.facingX||(t.bad?-1:1)));
 // Enemy movement retains the original risk-aware choice of path. Reactions are
 // always derived from the actual chosen path, including its first square.
 const prefer=front!=null&&A.stand(s,a,front)&&G.approachSafe(s,a.id,[front],t.id);
 if(prefer&&!a.bad)return prefer;
 const other=G.approachSafe(s,a.id,adj,t.id);
 if(!prefer)return other;
 const risk=r=>G.guards(s,r,a.id,t.id).filter(g=>!g.glance).length;
 if(!other)return prefer;
 const diff=risk(prefer)-risk(other);
 return diff<0||diff===0&&prefer.path.length<=other.path.length?prefer:other
}
function behind(s,a,t,adj){
 if(adj.includes(a.p))return {p:a.p,path:[a.p],yield:[]};
 const dir=t.facingX||-1;
 const candidates=adj.map(p=>{
   const path=G.route(s,a.id,[p],{mist:a.hidden});
   if(!path)return null;
   const rank=A.X(p)===flank(a,t,-dir)?0:A.Y(p)!==A.Y(t.p)?1:2;
   const danger=a.hidden?0:G.guards(s,path,a.id,t.id).filter(g=>!g.glance).length;
   return {path,rank,danger,p}
 }).filter(Boolean);
 return candidates.sort((a,b)=>a.rank-b.rank||a.danger-b.danger||a.path.path.length-b.path.path.length||a.p-b.p)[0]?.path||null
}
function face(a,b){
 const direction=Math.sign(A.X(b.p)+(b.wide?0.5:0)-A.X(a.p)-(a.wide?0.5:0));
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
// For status badges use the actual lines from live opposing bow users.
function coveredBy(s,id){
 const t=s.u[id];if(!t?.hp||t.hidden||t.pinned)return [];
 return team(s,!t.bad).filter(b=>bow(b)).flatMap(b=>{
  const v=G.shot(s,b.p,t,b);
  return v.cover&&!v.blocked?[{id:b.id,cell:v.coverCell}]:[]
 })
}
function targets(s,a){
 const list=team(s,!a.bad).filter(t=>!t.hidden&&!t.pinned);
 return a.forced?list.filter(t=>t.id===a.target):list
}
function shoutTargets(s,p,goal){
 return team(s,true).filter(b=>!b.enraged&&A.distance({p},b)<=A.AGGRO_RADIUS).sort((a,b)=>A.distance({p},a)-A.distance({p},b)||Number(b.id===goal)-Number(a.id===goal)||a.id.localeCompare(b.id)).slice(0,4)
}
function safeLeap(a){return a.t==='archer'&&a.canBow&&!a.safeUsed}
function retreat(s,a){
 if(a.lock||a.pinned||a.frozen||a.stun)return [];
 const special=safeLeap(a);
 if(!special&&!A.linked(s,a))return [];
 const safe=p=>A.Y(p)<(s.rows||A.H)&&A.stand(s,a,p)&&!A.tiles(a,p).some(q=>s.traps.includes(q))&&same(s,p,a.p)&&!team(s,!a.bad).some(b=>!b.pinned&&A.distance(a,b,p)===1&&same(s,p,b.p)&&!b.hidden);
 if(special){
  // Jump directly over actors or low terrain, never through a solid wall.
  return A.area(a.p,3,false).filter(p=>safe(p)&&!G.line(s,a.p,p).blocked)
    .map(p=>({p,path:[a.p,p],yield:[],leap:true}))
 }
 const backwards=a.p+(a.bad?1:-1);
 const choices=sides(s,a.p).filter(p=>(p===backwards||A.X(p)===A.X(a.p))&&safe(p));
 return choices.map(p=>G.route(s,a.id,[p])).filter(r=>r?.path.length===2)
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
function leapAnchor(s,a,t){
 if(!a.wide)return t.p;
 // Pinning is the only legal overlap. If the victim stands in the last
 // column (or the right cell is obstructed), use the right paw instead.
 return [t.p,t.p-1].find(p=>A.stand(s,a,p,t)&&A.tiles(a,p).includes(t.p))
}
function leapTargets(s,a){
 return targets(s,a).filter(t=>leapAnchor(s,a,t)!=null)
}
// Bag only. Never offer a bottle to AI or list it among class skills.
function drinkOption(s){
 const a=s.u[s.hero];
 const disabled=!a||a.bad||a.hp<=0||s.phaseOver||s.reply||s.queue[0]?.bonusAttack||blocked(a)
  ?'Сейчас нельзя выпить.':C.drunkStep(a.facts)>=C.DRUNK_MAX
  ?'Больше не лезет — вы пьяны на 100%':!s.extra&&s.mainSpent?'Действия на этот ход закончились.':'';
 return {id:'drink',kind:'self',name:'Выпить',targets:['self'],extra:!!s.extra,disabled}
}
function actions(s,skipStairs=false){
 if(s.phaseOver)return [];
 const a=s.u[s.hero],foe=targets(s,a),enemies=ids(foe),list=[];
 function add(id,desc,options={}){
  const {kind='actor',extra=false,targets=kind==='self'?['self']:enemies,name=names[id]}=options;
  const disabled=options.disabled||(s.mainSpent===a.id&&!extra&&id!=='pass'?'Основное действие потрачено':extra&&!s.extra?'Дополнительное действие потрачено':!targets.length?'Нет подходящих целей':'');
  const cooldown46=({double:[C.DOUBLE_SHOT_COOLDOWN,a.shotCD],mark:[C.HUNTER_MARK_COOLDOWN,a.markCD],
   hamstring:[C.HAMSTRING_COOLDOWN,a.hamstringCD],sneak:[C.SNEAK_HIT_COOLDOWN,a.sneakCD],block:[C.SHIELD_COOLDOWN+1,a.guardCD]})[id];
  if(cooldown46){
   const [duration,ready]=cooldown46;
   desc=desc.replace(/Перезарядка 5 раундов\./,'').trimEnd();
   desc+=' Откат · '+duration+' '+(duration===1?'раунд':duration<5?'раунда':'раундов')+(id==='block'?' после снятия стойки.':'.');
   if(id==='block'&&a.guard)desc+=' Осталось зарядов · '+a.guard+'.';
   if(ready>s.round)desc+=' Снова доступно в раунде '+ready+'.';
  }
  if(id==='fortune')desc+=' Нужно хотя бы 1 настроение.';
  if(id==='trap')desc+=' Дополнительное действие. В сумке · '+a.trapCount+'.';
  list.push({id,name,desc,kind,targets,extra,disabled,...(options.trails?{trails:options.trails}:{})})
 }
 const self=(id,desc,options)=>add(id,desc,{kind:'self',...options});
 const pass=desc=>{self('pass',desc);return list};
 if(s.queue[0]?.bonusAttack){
  if(!blocked(a)&&a.canBow)add('attack','Бесплатный обычный выстрел из текущей позиции.',{name:'Дополнительный выстрел'});
  return pass('Отказаться от дополнительного выстрела.')
 }
 if(blocked(a)&&!clubReply(s,a))return pass(a.pinned?'Героя прижал лютоволк.':a.frozen?'Действовать мешает лёд.':(!a.bad||a.clubStun)&&s.cfg.club10?'Оглушение от дубины. Пропуск хода.':'Головокружение.');
 if(s.reply){
  add('attack',s.trapReply?'Без перемещения с места остановки.':'После перехвата можно ударить только того, кто остановил движение.',{name:s.trapReply?'Ударить с места':'Ударить перехватчика',targets:[s.reply]});
  if(a.bad)return list;
  return pass('Не бить перехватчика и закончить ход.')
 }
 if(a.t==='direwolf'&&a.enraged&&(!a.lock||a.pinnedTo)&&(!a.wide||a.pinnedTo||!enemies.length||leapTargets(s,a).length)){
  if(a.pinnedTo||enemies.length)self('jump','Прижимает случайного видимого героя и наносит полный урон.',{name:a.pinnedTo?'Терзание':names.jump});
  else return pass('Видимых героев нет.');
  return list
 }
 const cd=v=>v>s.round?'Ещё '+(v-s.round)+' раунд.':'';
 const mp=n=>a.mp<n?'Нужно '+n+' маны':'';
 const low=a.resource<C.POWER_STRIKE_COST?'Нужно 5 ярости':'';
 if(a.t==='priest'&&a.isRanged)add('staff','Дальний удар настоящим оружием по линии видимости.');
 else if(a.hidden)add('shadow','Туман проходит сквозь бойцов. Повторное попадание по отмеченной цели раскроет Шейда.');
 else add('attack',ranged(a)?'Прямая траектория. За преградой потребуется сменить позицию.':'Подойти на расстояние удара и остаться у цели.',{name:bow(a)?'Выстрел':a.t==='mage'?'Разряд посоха':a.t==='bard'?'Удар по струнам':['wolf','rat','direwolf'].includes(a.t)?'Укус':'Обычная атака'});
 if(a.t==='warrior'){
  add('power','Усиленный удар за 5 ярости.',{disabled:low});
  const near=foe.filter(t=>A.distance(a,t)===1&&same(s,a.p,t.p));
  self('spin','5 ярости. Общий бросок по четырём соседним клеткам. Задевает своих.',{disabled:low||(near.length<2?'Нужно двое врагов вплотную':'')});
  if(a.canAggro)self('aggro','До четырёх врагов в радиусе двух клеток. Только удачный крик стоит 5 ярости.',{disabled:low||(!shoutTargets(s,a.p).length?'Нет целей в радиусе двух клеток':'')});
  if(a.canAggro)add('charge','Рывок до врага и крик. Перехват может сорвать рывок. Затраты только при успехе.',{disabled:low});
  self('block','Четыре заряда обороны. Бонус зависит от щита. Атака прервёт стойку.',{extra:true,disabled:a.guard?'Стойка активна':cd(a.guardCD)})
 }
 if(a.t==='mage'){
  self('meditate','Раз в день восстановить половину максимальной маны.',{disabled:C.whyCantMeditate({...a,meditateUsedDay:a.facts.meditateUsedDay},s)});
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
  const healable=team(s,false),env={battleNo:s.number,day:s.day};
  const needs=t=>t.hp<t.max||C.infectionActive(t.facts,env)||C.deepWoundActive(t.facts,env);
  add('heal','8 маны. При успехе 30% HP и снятие Гнойной и Глубокой ран.',{targets:ids(healable.filter(needs)),disabled:mp(8)});
  if(a.canRoyal)add('royal','12 маны. При успехе 50% HP, снятие Гнойной и Глубокой ран и болезни.',{targets:ids(healable.filter(t=>needs(t)||C.sicknessActive(t.facts,env))),disabled:mp(12)});
  const who={...a.facts,cls:a.cls,power:a.resource},levels=C.reviveLevels(who,s);
  add('revive','Раз в день. Восстановить 25, 50, 75 или 100% HP за столько же Веры.',{
   targets:ids(values(s.u).filter(h=>!h.bad&&h.hp===0&&reviveCell46(s,h)!=null)),disabled:C.whyCantRevive(who,s)});
  list.at(-1).levels=levels;
  for(const [id,key,info] of [['prayer','god_protection','Сила +10%, защита +1. На себя +15% и +2.'],['wisdom','god_wisdom','Интеллект +10%, на себя +15%.']]){
   const active={},available=[];
   for(const h of healable){
    const buff=C.activePrayer(h.facts,{round:s.round,battleNo:s.number},key);
    if(buff)active[h.id]='Уже действует · осталось раундов '+buff.left;
    else available.push(h.id)
   }
   add(id,C.PRAYER_COST+' Веры на '+C.PRAYER_ROUNDS+' раундов. '+info,{targets:available,
    disabled:C.whyCantPray(who,s)||(!available.length?'Эта молитва уже действует на всех живых героев':''),extra:s.extra});
   const prayer=list.at(-1);
   prayer.activeOn=active;
   if(!s.extra)prayer.viaMain=true
  }
 }
 if(a.t==='archer'&&a.canBow){
  add('double','Одна цель — общий бросок. Две цели — отдельные броски. Один расход основного действия.',{disabled:cd(a.shotCD)});
  add('mark','Метка даёт +2 к выстрелам из лука на 3 раунда.',{disabled:cd(a.markCD),extra:true})
 }
 if(a.t==='rogue')self('sneak','Подготовка без расхода действий. Следующий обычный удар не меняет Присутствие. Перезарядка 5 раундов.',{name:'Без палева',disabled:a.sneakNextHit?'Уже подготовлено':cd(a.sneakCD)});
 if(a.t==='rogue')add('hamstring','Скрытный удар. При нанесении урона цель не может перемещаться один ход.',{disabled:!a.hidden?'Нужна невидимость':cd(a.hamstringCD)});
 if(a.t==='rogue'&&!a.bad&&a.hidden&&!a.lock&&a.trapCount>0){
  const cells=A.cells.filter(p=>A.Y(p)<(s.rows||A.H)&&same(s,a.p,p)&&A.free(s,p)&&!s.traps.includes(p));
  add('trap','Поставить скрытый капкан и уйти в тумане на три клетки влево и по возможности на одну вниз.',{kind:'cell',targets:cells,extra:true})
 }
 if(a.t==='bard'){
  const who=bard46(a),world=toWorld(s);
  for(const [id,key,info] of [['song','groovy_riff','Отряду к атаке и защите на два раунда.'],
   ['march','funeral_march','Ослабляет атаку и защиту врагов на два раунда. Звери не понимают насмешек.'],
   ['inspiring','inspiring_riff','Снимает контроль и защищает от новых эффектов контроля.']]){
   const background=id==='inspiring';
   const disabled=!C.knowsBardSong(who,key)?'Сначала изучите песню в магазине':
    background?C.whyCantInspiring(who,world):C.whyCantSing(who,key);
   self(id,(background?C.INSPIRING_COST:C.SONG_COST)+' настроения. '+info,{extra:s.extra,disabled});
   const row=list.at(-1);
   if(!s.extra)row.viaMain=true;
   if(!background&&C.inspiringActive(who,world))row.breakBackground=true
  }
  add('fortune','Раз в день дать союзнику один переброс атаки или лечения.',{targets:ids(team(s,false)),disabled:C.whyCantFortune(who,world)})
 }
 if(a.t==='direwolf'&&!a.howled&&a.turn>=1&&!a.forced)self('howl','Аура страха действует, пока жив и в сознании вожак.');
 if(a.t==='chief'&&s.round>=5&&!a.roared&&!a.forced)self('roar','Усилить разбойников.');
 if(!a.bad&&a.mpPots&&a.mp<a.maxMP)self('potionmp','Восстановить до 10 MP.',{extra:true});
 if(!a.bad&&a.pots&&(a.hp<a.max||C.deepWoundActive(a.facts,{battleNo:s.number})))self('potion','Восстановить до 10 HP и снять Глубокую рану.',{extra:true});
 if(!a.bad&&s.extra&&!a.guard&&a.sneakCD!==s.round+5&&a.waitRound!==s.round&&s.waited46?.[a.id]!==s.round&&s.queue.some((q,i)=>i>0&&!q.bonusAttack))self('wait','Перенести ход в конец очереди один раз за раунд.');
 if(!a.forced){
  if((a.t==='archer'&&a.canBow||a.t==='mage'||a.t==='priest')&&(safeLeap(a)||A.linked(s,a))){
   const trails=retreat(s,a);
   add('retreat',safeLeap(a)?'Прыжок до трёх клеток в любую сторону без перехвата. Один раз за бой.':'На одну клетку назад или в сторону. Возможен перехват.',{name:safeLeap(a)?'Тактический отход':names.retreat,kind:'cell',targets:trails.map(t=>t.p),trails})
  }
 }
 if(!skipStairs&&Object.keys(s.high||{}).length){
  const top=G.level(s,a.p),trails=G.stairOptions(s,a.id,{mist:!!a.hidden});
  if(trails.length)add(top?'descend':'climb','Подход и перепад высоты занимают всё основное действие.',{kind:'cell',targets:trails.map(t=>t.p),trails})
 }
 if(s.mainSpent===a.id)return pass('Завершить ход без дополнительного действия.');
 return pass(a.guard?'Сохранить глухую оборону до следующего хода.':'Завершить ход без атаки.')
}
function buildPlan(s,act,target){
 const a=s.u[s.hero],p=a?.p,view={ok:false,reason:'',blocked:false,from:p,to:p,trail:null,guards:[],shot:null,originShot:null,area:[],victims:[]};
 const fail=msg=>({...view,reason:msg}),ok=()=>({...view,ok:true});
 if(!act||!a||!a.hp)return fail('Действие недоступно');
 if(act.disabled)return fail(act.disabled);
 if(!act.targets.includes(target))return fail(Object.hasOwn(act.activeOn||{},target)?act.activeOn[target]:'Выберите доступную цель');
 const id=act.id,t=s.u[target];
 const travel=(trail,skip=false,except=null)=>{
  view.trail=trail;view.to=trail.p;view.guards=skip?[]:G.guards(s,trail,a.id,except)
 };
 if(act.kind==='cell'){
  if(id==='rain'){
   // Use all occupants, including invisible rogues and both members of a grapple.
   view.area=rainCells(target);
   view.victims=ids(A.affected(s,view.area));
   return ok()
  }
  if(id==='trap'){view.area=[target];view.to=trapReturn(s,a,target);return ok()}
  const path=act.trails.find(r=>r.p===target);if(!path)return fail('Путь закрыт');
  travel(path,a.hidden||id==='retreat'&&safeLeap(a));return ok()
 }
 if(id==='aggro'||id==='charge'){
  if(t){
   if(t.enraged)return fail('Враг в бешенстве');
   if(!same(s,p,t.p))return fail('Сначала смените высоту');
   const path=approachMelee(s,a,t,contactCells(s,a,t));if(!path)return fail('Все подходы закрыты');
   travel(path,false,t.id)
  }
  view.area=A.area(view.to,A.AGGRO_RADIUS).filter(p=>A.Y(p)<(s.rows||7));
  view.victims=ids(shoutTargets(s,view.to,target));return view.victims.length?ok():fail('В радиусе крика никого нет')
 }
 if(id==='spin'){
  view.area=sides(s,p);view.victims=ids(A.affected(s,view.area,a.id).filter(t=>!t.pinned));return ok()
 }
 if(id==='song'||id==='inspiring'||id==='roar'||id==='howl')view.victims=ids(team(s,id==='roar'));
 if(id==='march')view.victims=ids(team(s,true).filter(C.songAffects));
 if(id==='jump')view.victims=a.pinnedTo?[a.pinnedTo]:ids(leapTargets(s,a));
 if(act.kind==='self')return ok();
 view.victims=[t.id];
 if(['prayer','wisdom','revive','fortune','heal','royal'].includes(id))return ok();
 if(id==='mark'){
  view.shot=G.shot(s,p,t,null);
  return view.shot.blocked?fail('Путь преграждён. Цель не видна'):ok()
 }
 if(ranged(a)||id==='staff'){
  view.shot=G.shot(s,p,t);
  if(view.shot.blocked){
   view.blocked=true;view.originShot=view.shot;
   if(a.lock)return fail(a.hamstring?'Подрезано сухожилие. Нельзя перемещаться.':'Капкан удерживает на месте');
   if(s.queue[0]?.bonusAttack)return fail('Путь преграждён. Дополнительный выстрел доступен только с места');
   const alt=G.shift(s,a.id,t.id);
   if(!alt)return fail('Путь преграждён. На этом уровне нет позиции для выстрела');
   travel(alt);view.shot=alt.line;view.reason='Путь преграждён'
  }
  if(id==='double')view.secondTargets=act.targets.filter(k=>k!==target&&!shot46(s,view.to,s.u[k]).blocked);
  return ok()
 }
 if(!same(s,p,t.p))return fail('Разная высота. Нужен подъём или спуск');
 const adj=contactCells(s,a,t);
 let r=null;
 if(a.t==='rogue')r=behind(s,a,t,adj);else r=approachMelee(s,a,t,adj);
 if(!r)return fail('Нет свободного подхода к цели');
 travel(r,a.hidden,t.id);return ok()
}
function plan(s,action,target){return buildPlan(s,action==='drink'?drinkOption(s):actions(s).find(f=>f.id===action),target)}
function clean(s){
 for(const a of Object.values(s.u)){
  if(!a.bad)a.fear=!(a.inspiringUntil>=s.round)&&!!(dire(s)?.hp&&dire(s).howled&&!dire(s).stun);
  const b=s.u[a.contact];
  if(!a.hp||!b?.hp||a.pinned||a.pinnedTo||b.pinned||b.pinnedTo||a.hidden||b.hidden||A.distance(a,b)!==1||!same(s,a.p,b.p))delete a.contact;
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
  if(a.wide){
   // A landing may share a single tile with the victim, never either
   // occupied tile once released. Prefer a neighbouring untrapped base.
   const safe=A.cells.filter(p=>A.stand(s,a,p)&&!A.tiles(a,p).some(q=>s.traps.includes(q)));
   const best=safe.sort((p,q)=>A.distance(a,t,p)-A.distance(a,t,q)||A.dist(a.origin,p)-A.dist(a.origin,q))[0];
   if(best!=null)a.p=best;
   else{
    // Even an encircled victim can be freed without a wrapped/overlapping boss.
    const exit=A.cells.filter(p=>A.free(s,p)&&!s.traps.includes(p)).sort((p,q)=>A.dist(t.p,p)-A.dist(t.p,q))[0];
    if(exit!=null)t.p=exit
   }
   return
  }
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
function changeMP46(a,mp){
 const delta=mp-a.mp,temp=a.tempMP||0,normal=a.mp-temp;
 a.tempMP=delta<0?Math.max(0,temp+delta):temp+Math.max(0,delta-Math.max(0,(a.ordinaryMaxMP??a.maxMP)-normal));
 a.mp=mp
}
// Read each prayer independently. Recomputing one must not refill or remove the other.
function updatePrayer(s,a,grant){
 const env={battleNo:s.number,round:s.round,day:s.day},base=a.baseStats||a.total;
 const who={...a.facts,cls:a.cls,level:a.level};
 const vit=C.vitalsWithPrayer(who,env,base);
 a.total=C.prayerStats(base,who,env);
 a.combat=C.computeCombatValues({cls:a.cls,level:a.level,total:a.total,gear:a.gear,isRogue:a.t==='rogue',dualDaggers:a.t==='rogue',isDark:s.cfg.isDark,hasLight:a.hasLight});
 const pro=C.activePrayer(who,env,'god_protection'),wis=C.activePrayer(who,env,'god_wisdom');
 const hpCap=pro?vit.temporaryMaxHP:0,mpCap=wis?vit.temporaryMaxMP:0;
 const hpNormal=a.hp-(a.tempHP||0),mpNormal=a.mp-(a.tempMP||0);
 a.tempHP=grant==='god_protection'?hpCap:Math.min(hpCap,a.tempHP||0);
 a.tempMP=grant==='god_wisdom'?mpCap:Math.min(mpCap,a.tempMP||0);
 a.ordinaryMaxMP??=a.maxMP;
 a.max=a.maxHP=a.ordinaryMaxHP+hpCap;a.maxMP=a.ordinaryMaxMP+mpCap;
 a.hp=Math.min(a.max,Math.max(0,hpNormal)+a.tempHP);a.mp=Math.min(a.maxMP,Math.max(0,mpNormal)+a.tempMP);
 a.hasPrayer=!!pro;a.hasWisdom=!!wis;a.prayerExpired=!grant;
 a.armor=pro?(pro.self===false?1:2):0;a.armorUntil=pro?pro.round+C.PRAYER_ROUNDS-1:0;
 a.wisdomUntil=wis?wis.round+C.PRAYER_ROUNDS-1:0
}
function expirePrayer(s,a){
 if(!a.hasPrayer&&!a.hasWisdom)return;
 const env={battleNo:s.number,round:s.round},map=C.prayerMap(a.facts);
 if(a.hasPrayer)a.armorUntil=map.god_protection?.round+C.PRAYER_ROUNDS-1||0;
 if(a.hasWisdom)a.wisdomUntil=map.god_wisdom?.round+C.PRAYER_ROUNDS-1||0;
 if((!a.hasPrayer||C.activePrayer(a.facts,env,'god_protection'))&&(!a.hasWisdom||C.activePrayer(a.facts,env,'god_wisdom')))return;
 for(const id of Object.keys(map))if(!C.activePrayer(a.facts,env,id))delete map[id];
 a.facts.prayers=map;delete a.facts.prayer;
 updatePrayer(s,a,null)
}
function shot46(s,p,t){return G.shot?G.shot(s,p,t):G.line(s,p,t.p)}
function reviveCell46(s,hero){
 return A.cells.filter(p=>A.Y(p)<(s.rows||7)&&A.free(s,p)&&!s.traps.includes(p))
  .sort((p,q)=>Number(same(s,hero.p,q))-Number(same(s,hero.p,p))||A.dist(p,hero.p)-A.dist(q,hero.p)||p-q)[0]
}
function bard46(a){
 return {...a.facts,cls:a.cls,hp:a.hp,slots:a.slots,resource:a.resource}
}
function refreshSupport46(s){
 const heroes=team(s,false),env={battleNo:s.number,round:s.round};
 let end=0;
 for(const b of heroes){
  if(b.facts.inspiringSong){
   if(!C.inspiringActive(bard46(b),env))delete b.facts.inspiringSong;
   else end=Math.max(end,b.facts.inspiringSong.until||s.round)
  }
 }
 for(const b of heroes){
  b.fortuneCount=C.fortuneCharges(b.facts,env).length;
  b.inspiringUntil=end;
  b.fear=end<s.round&&!!(dire(s)?.hp&&dire(s).howled&&!dire(s).stun)
 }
}
function swapOffhand(input,id,key,options={}){
 if(!input||input.phaseOver||input.hero!==id||input.reply||input.queue[0]?.bonusAttack)return null;
 const s=hydrate(plain(input)),a=s.u[id],items=getItems(options),it=items[key];
 if(!a||a.bad||a.hp<=0||blocked(a)||a.twoHanded||!it||!C.canEquip(it,a.cls,'offhand'))return null;
 const old=a.slots.offhand,ix=a.spareHands?.indexOf(key)??-1;
 if(ix<0||old===key||!(old==='torch'&&it.equipmentKind==='shield'||items[old]?.equipmentKind==='shield'&&key==='torch'))return null;
 if(s.extra){a.extraRound=s.round;s.extra=false}
 else if(options.useMain===true&&!s.mainSpent)s.mainSpent=id;
 else return null;
 a.spareHands[ix]=old;a.slots.offhand=key;a.swappedHand=true;
 const p={...a.facts,cls:a.cls,level:a.level,hp:a.hp,mp:a.mp,slots:a.slots,maxHP:a.max,maxMP:a.maxMP,healthyMaxHP:a.healthyMaxHP};
 const next=player(id,p,{items,isDark:s.cfg.isDark,day:s.day,round:s.round,number:s.number});
 Object.assign(a,select(next,'gear combat total hasLight baseStats hasShield init'));
 if(a.guard&&!a.hasShield){a.guard=0;a.guardCD=s.round+4}
 s.revision++;s.event=a.name+' · '+items[old].name+' → '+it.name;
 s.log=s.log.concat(s.event).slice(-25);
 return s
}
function adjustHealthLimit(s,p){
 const full=p.healthyMaxHP??p.ordinaryMaxHP;
 p.healthyMaxHP=full;
 p.ordinaryMaxHP=C.sicknessMaxHP(full,p.facts,{day:s.day});
 if(p.hasPrayer||p.hasWisdom)updatePrayer(s,p,null);
 else{p.max=p.maxHP=p.ordinaryMaxHP;p.hp=Math.min(p.hp,p.max)}
}
function resolve(s,act,which,v,roll,options){
 const {id:action}=act,u=s.u,a=u[s.hero],target=u[which],events=[],notes=[];
 const die=()=>roll(a,target,'attack',['march','inspiring'].includes(action)?'song':action);
 const bonus=!!s.queue[0]?.bonusAttack;
 const skippedForClub=s.cfg.club10&&!a.bad&&a.stun&&!s.reply&&!bonus;
 const fx={actor:a.id,action,target:which,trail:v.trail,guards:v.guards,shot:v.shot,blocked:v.blocked,area:v.area,victims:v.victims,events};
 if(bonus)fx.bonusAttack=true;
 const calc=(att,def,kind,type,raw,total,outcome,hit,critThreshold=null,detail=null)=>{
  if(!options.onCalc)return;
  const {parts=[],...extra}=detail?.()||{};
  const effects=(type==='song'?parts:[...parts,{label:'Песня',value:att.song},{label:'Ярость',value:att.fury},
   {label:'Усталость',value:s.fatigue&&!att.bad&&!att.facts?.haulFatigue?-1:0},{label:'Страх',value:-fear(att)}])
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
 const fear=b=>!b.bad&&!(b.inspiringUntil>=s.round)&&dire(s)?.hp&&dire(s).howled&&!dire(s).stun?1:0;
 const modifier=b=>(b.song||0)+(b.fury||0)-(s.fatigue&&!b.bad&&!b.facts?.haulFatigue?1:0)-fear(b);
 const woundEnv={battleNo:s.number,day:s.day};
 const ownTurnId=p=>[s.number,s.stage,s.round,p.id].join('/');
 const trappedLast=()=>{const h=players();return h.length===1&&!!h[0].pinned&&!!dire(s)?.hp&&dire(s).pinnedTo===h[0].id};
 function bossWound(b,c,damage,id){
  if(!s.cfg.passives||!b.bad||c.bad||damage<=0||!c.hp||!['ratKing','direwolf'].includes(b.t))return;
  const skip=s.hero===c.id?ownTurnId(c):'';
  const foe={...b.facts,key:b.t==='ratKing'?'rat_king':'direwolf'};
  const who={...c.facts,cls:c.cls};
  if(b.t==='ratKing'){
   if(c.facts.infectionUsedBattle===s.number||C.sicknessActive(c.facts,woundEnv))return;
   const plan=C.planInfectionHit(who,foe,damage,woundEnv,skip,rng(s),id);
   if(plan){Object.assign(c.facts,plan);event('status',b,c,c.name+' · Гнойная рана на 5 ходов.',{wound:'infectedWound',left:5})}
  }else{
   const plan=C.planDeepWoundHit(who,foe,damage,woundEnv,skip,rng(s));
   if(plan){c.facts.deepWound=plan.deepWound;event('status',b,c,c.name+' · Глубокая рана на 3 хода.',{wound:'deepWound',left:3})}
  }
 }
 function infectionEnd(c,active=c.facts.infectedWound){
  if(!active)return;
  const who={...c.facts,cls:c.cls,infectedWound:active};
  const plan=C.planInfectionEnd(who,woundEnv,rng(s));
  if(!plan)return;
  Object.assign(c.facts,plan.facts,{infectionEndReceipt:{id:plan.id,diseased:plan.diseased}});
  if(plan.diseased)adjustHealthLimit(s,c);
  status(c,c.name+' · '+(plan.diseased?'Болезнь до дня '+c.facts.sickness.untilDay+', максимум '+c.max+' HP.':'Гнойная рана зажила, болезни нет.'),{disease:plan.diseased})
 }
 function finishWounds(){
  if(s.cfg.field==='forest'&&!s.stage&&!dire(s)&&s.won)return;
  for(const c of values(s.u))if(!c.bad){
   infectionEnd(c);c.facts.deepWound=false
  }
 }
 function tickHero(c){
  const id=ownTurnId(c),f=c.facts,active=f.infectedWound;
  const tick=C.planWoundTick({...f,hp:c.hp,maxHP:c.max},woundEnv,id);
  if(!tick)return;
  const loss=c.hp-tick.facts.hp;
  const {hp,...rest}=tick.facts;Object.assign(f,rest,{woundTickReceipt:{id}});
  changeHP(c,hp);
  event('status',c,c,c.name+' · '+[tick.deepTick?'Глубокая рана':'',tick.infectedTick?'Гнойная рана':''].filter(Boolean).join(' и ')+' −'+loss+' HP.',{amount:-loss,woundTick:true});
  if(tick.infectionEnded)infectionEnd(c,active);
  defeat(c,c)
 }
 let spinCritPaid=false;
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
  if(!c.bad&&c.facts.inspiringSong)delete c.facts.inspiringSong;
  if(c.bad&&c.deathRound==null){
   c.deathRound=s.round;
   // Attribute the kill to the damage source, including reactions and ticks.
   // GM adjustments pass the victim as the source and cannot grant faith.
   if(b&&!b.bad&&b.t==='priest'&&b.hp>0){
    const before=b.resource;
    boost(b,10);
    const gain=b.resource-before;
    if(gain>0)event('status',b,b,b.name+' · личное добивание · +'+gain+' Веры ('+b.resource+'/'+b.maxResource+').',{faithKill:c.id,faithGain:gain})
   }
   for(const ally of players())if(ally.t==='bard')boost(ally,C.MOOD_PER_ENEMY_DEATH)
  }
  clean(s)
 }
 function react(b,c,hit,melee,amount){
  if(amount>0){
   if(c.t==='warrior'&&c.hp>0)boost(c,1);
   if(c.t==='bard')boost(c,-Math.abs(C.MOOD_LOST_WHEN_HIT));
   // Damage breaks the bard's dance on enemies, never a hero's club stun.
   if(c.stun&&!c.clubStun&&(c.bad||!s.cfg.club10))c.stun=false;
  }
  if(!hit||!c.hp||!c.bad||c.forced)return;
  if(b===a&&b.sneakNextHit&&(action==='attack'||action==='shadow'))return;
  if(b.hidden){
   if(c.mark){b.hidden=false;resetFocus(c);c.target=b.id;c.contact=b.id;status(b,'Шейд раскрыт.')}
   else{resetFocus(c);c.mark=4;status(c,'Присутствие ×4.')}
   return
  }
  if(c.mark){c.mark--;status(c,'Присутствие · '+c.name+' ×'+c.mark)}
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
  const mark=b.t==='archer'&&b.canBow&&c.hunted?C.HUNTER_MARK_BONUS:0;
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
   ()=>({parts:[...(result.parts||[]),{label:'Вой',value:howl},{label:opts.shot?.cover?'Укрытие':'Помеха',value:-(opts.shot?.penalty||0)},
    {label:'Метка охотника',value:mark},{label:'Атака',value:b.bad?result.roll-attack:0}]}));
  const can=!unopposed&&result.hit&&(!c.bad||c.human)&&!c.pinned&&!c.stun&&C.canDefend(def,world);
  const defender=can?roll(c,b,'defense',type,{attackRoll:raw,attackTotal:result.total??result.roll,crit:result.outcome==='crit',indexInAction:events.length}):null;
  const mod=(c.bad?C.enemyRollModifier(def,world).def:C.defenseModifier(def,world))+modifier(c)+(c.hasPrayer?0:c.armor||0);
  const damage=C.applyPowerStrike(C.exactDamage(result),opts.mult||1);
  const defended=C.resolveDefense({defender:def,world,roll:defender,canDefend:can,damage,defMod:mod,hit:result.hit});
  const hpAfter=Math.max(0,c.hp-defended.damageTaken);
  const h={hpAfter,damage:c.hp-hpAfter,total:result.total??result.roll,hit:result.hit,critical:result.outcome==='crit',
   defRaw:defender,defTotal:can?defender+mod:null,defense:defended.outcome,cover:!!opts.shot?.cover};
  const shield=s.cfg.passives&&c.t==='warrior'&&h.hit&&!c.pinned&&
   C.planImpenetrable(world.players[c.id],{hit:true,eventId,roll:rng(s),damageType:spell?'magic':'physical',defense:{outcome:h.defense,damageTaken:h.damage}});
  if(shield?.applied){h.hpAfter=c.hp;h.damage=0;h.defense='block'}
  const outcomeInfo={attackHP:defended.attackHP,percentTaken:shield?.applied?0:defended.percentTaken,
    rescuedBy:shield?.applied?null:defended.rescuedBy,passiveBlock:!!shield?.applied,hpAfter:h.hpAfter};
  if(!can&&attackCalc)Object.assign(attackCalc,outcomeInfo,{damage:h.damage});
  if(can)calc(c,b,'defense',type,defender,h.defTotal,h.defense,h.damage>0,null,
   ()=>({...outcomeInfo,damage:h.damage,parts:[...(c.bad?[{label:'Защита',value:C.enemyRollModifier(def,world).def}]:C.defenseParts(def,world)),
    {label:'Броня',value:c.hasPrayer?0:c.armor}]}));
  changeHP(c,h.hpAfter);
  if(!unopposed&&c.guard&&h.hit){
   if(c.guard===1)closeGuard(c);
   else c.guard--
  }
  const loss=!h.hit?'мимо':(h.critical?'крит ':'')+(h.damage?'−'+h.damage:'0')+' HP';
  const reason=shield?.applied?'Непробиваемый · полный блок':C.defenseLabel(h.defense,outcomeInfo.rescuedBy);
  const txt=(glance?'Удар из тени · ':unopposed?'Перехват · ':'')+b.name+' → '+c.name+' '+loss+
   (h.hit?' · '+reason:'')+(h.hit&&!h.damage?'. Осталось '+c.hp+' HP.':'.');
  const strikeEvent=event(type,b,c,txt,{...outcomeInfo,p:opts.cell??c.p,amount:-h.damage,roll:raw,total:h.total,hit:h.hit,def:h.defRaw===null?null:defender,defTotal:h.defTotal,defense:h.defense,crit:h.critical,cover:!!h.cover,penalty:opts.shot?.penalty||0});
  if(h.critical&&b.t==='warrior'&&!b.bad&&c.bad&&(type!=='spin'||!spinCritPaid)){
   const before=b.resource;boost(b,1);
   if(type==='spin')spinCritPaid=true;
   strikeEvent.critRage=b.resource-before;
   if(strikeEvent.critRage)event('status',b,b,b.name+' · критический удар, +1 ярости ('+b.resource+'/'+b.maxResource+').',{rageGain:1})
  }
  if(h.critical&&!b.bad&&b.t!=='bard'&&!rainCritPaid){
   for(const ally of players())if(ally.t==='bard')boost(ally,C.MOOD_PER_ALLY_CRIT);
   if(action==='rain')rainCritPaid=true
  }
  if(b.t==='bard')boost(b,-C.MOOD_PER_ATTACK);
  if(shield?.applied)passive(c,c,'impenetrable','полный блок');
  // Apply the same Presence rule as a hidden strike. Glances still do not
  // stop the runner, spend the normal intercept, or roll for a bleeding wound.
  react(b,c,h.hit,close,h.damage);
  if(glance&&attackCalc)attackCalc.presence46=c.mark||0;
  defeat(b,c);bossWound(b,c,h.damage,eventId);
  // Optional first-chapter rules. A legacy record without club10 takes no new RNG draws.
  if(s.cfg.club10&&s.cfg.passives&&b.bad&&b.key==='bandit_leader'&&!c.bad&&h.hit&&c.hp>0&&h.hpAfter>0&&h.damage>0&&
     !['block','parry','dodge'].includes(h.defense)){
   const chance=rng(s);
   if(chance<C.HEAD_STUN_CHANCE){
    const proc=C.planHeadStun({enemy:actor,player:{...def,hp:c.hp,turnNo:c.turn},playerId:c.id,world,eventId,hit:true,
     defense:{outcome:h.defense,damageTaken:h.damage},roll:chance,protectionRoll:rng(s)*100});
    if(proc){
     if(proc.applied){
      c.stun=true;
      if(c.facts.inspiringSong){delete c.facts.inspiringSong;refreshSupport46(s)}
     }
     event('status',b,c,c.name+' · '+proc.reason+'.',{passive:'Удар по голове',headStun:proc.applied})
    }
   }
  }
  if(s.cfg.club10&&s.cfg.passives&&!b.bad&&b.t==='warrior'&&b.slots?.mainhand==='faceted_club'&&
     c.bad&&c.hp>0&&h.hpAfter>0&&h.hit&&!spell&&h.damage>0&&!['block','parry','dodge'].includes(h.defense)){
   // Use the room's seeded RNG once per eligible hit, even on a database retry.
   const receipt=C.weaponStunFacts(actor,{...def,currentHP:c.hp,hp:c.hp},
    {outcome:h.defense,damageTaken:h.damage},false,eventId,c.id,rng(s),{stunChance:C.HEAD_STUN_CHANCE*100});
   if(receipt?.stun){
    c.stun=true;c.clubStun=true;
    if(c.pinnedTo)release(s);
    event('status',b,c,c.name+' · Череполом оглушает на один ход.',{passive:'Череполом',weaponStun:true})
   }
  }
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
  if(!unopposed&&c.hp&&b.hp&&!b.hidden&&close&&!c.pinnedTo&&b.bad!==c.bad&&A.distance(b,c)===1){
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
   const trap=a.bad&&i>0?A.tiles(a).find(p=>s.traps.includes(p)):null;
   if(trap!=null){
    s.traps=s.traps.filter(p=>p!==trap);a.lock=true;
    // Do not end a move on an invisible actor or a temporarily yielding ally.
    cut=i;
    while(cut>0&&!A.stand(s,a,trail.path[cut]))cut--;
    a.p=trail.path[cut];
    event('trap',a,a,a.name+' в капкане. Движение остановлено.',{p:trap,step:i,stopped:true});interrupted=true;
    const reachable=target&&target.hp&&!target.hidden&&!target.pinned&&(ranged(a)?!G.shot(s,a.p,target).blocked:A.distance(a,target)===1&&same(s,a.p,target.p));
    if(reachable&&action==='attack'){fx.trapAttack=true;fx.shot=v.shot=ranged(a)?G.shot(s,a.p,target):null}
    else{
      const other=targets(s,a).find(b=>ranged(a)?!G.shot(s,a.p,b).blocked:A.distance(a,b)===1&&same(s,a.p,b.p));
      if(other&&action==='attack'){fx.reply=other.id;fx.trapReply=true}
    }
    break
   }
   for(const guard of v.guards){
    if(guard.step!==i)continue;
    const g=u[guard.id];
    // A previous shadow hit on this path may have just applied Presence.
    // Check again before recording a reaction or asking for its die.
    if(guard.glance&&a.mark>0&&!options.paidGuards46?.includes(g.id))continue;
    // A shadow strike is free once per passing runner, with no round limit.
    // Unreached defenders keep their reaction and consume no random rolls.
    if(!guard.glance)g.used=true;
    attempted.push(guard);
    notes.push('Перехват · '+g.name+' → '+a.name+' на '+A.name(a.p));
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
  fx.guards=attempted;
  if(interrupted){
   if(!fx.trapAttack)fx.interrupted=true;fx.trail={...trail,path:trail.path.slice(0,cut+1),yield:trail.yield.filter(t=>t.step<cut),p:a.p};
   if(action==='charge')status(a,'Крик сорван. Ярость сохранена.')
  }
  if(cut>0)events.unshift({type:'move',actor:a.id,target:a.id,from:v.from,p:a.p,amount:0,txt:'',trail:fx.trail});
  return !interrupted||fx.trapAttack===true
 }
 function run(){
  if(action==='sneak'){a.sneakNextHit=true;a.sneakCD=s.round+5;status(a,'Без палева · следующий удар подготовлен.');return}
  if(action==='pass'){
   if(s.mainSpent===a.id){event('wait',a,a,a.name+' · ход завершён.');return}
   if(bonus){event('wait',a,a,'Дополнительный выстрел пропущен.');return}
   if(clubReply(s,a)){event('wait',a,a,a.name+' · отказ от ответного удара.');return}
   let reason=a.pinned?'прижат к земле':a.frozen?'заморожен':a.stun?((!a.bad||a.clubStun)&&s.cfg.club10?'оглушение от дубины, ход пропущен':'головокружение'):'пропуск хода';
   if(a.bad&&reason==='пропуск хода'&&choose(s)?.act?.id==='pass'){
    const options=targets(s,a);
    if(!options.length)reason=a.forced?'не видит цель агра':'нет видимых целей';
    else if(!ranged(a)){
     const hasSide=options.some(b=>contactCells(s,a,b).some(p=>p===a.p||A.stand(s,a,p)));
     reason=a.forced?'нет прохода к цели агра':!hasSide?'все места у целей заняты':'проход к цели перекрыт'
    }else reason='нет позиции для выстрела'
   }
   event('wait',a,a,a.name+' · '+reason+'.');a.frozen=false;a.stun=false;delete a.clubStun;return
  }
  if(action==='retreat'&&safeLeap(a))a.safeUsed=true;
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
  if(action==='drink'){
   const it=options.drink,f=a.facts;
   const cleared=C.drinkClearsHangover(f,{battleNo:s.number},it);
   if(cleared)Object.assign(f,C.clearHangover());
   f.drunk=Math.min(C.DRUNK_MAX,C.drunkStep(f)+Math.max(1,number(it.drunkSteps)));
   // Match the peace rules. A drinking bard receives the full amount,
   // otherwise the living bards share the normal ally bonus independently.
   for(const b of players())if(b.t==='bard'&&(a.t!=='bard'||a.id===b.id)){
    const prev=b.resource;
    b.resource=C.moodAfterDrink(prev,b.maxResource,it,b.id===a.id);
    if(b.resource!==prev)status(b,b.name+' · Настроение +'+(b.resource-prev)+' ('+b.resource+'/'+b.maxResource+')')
   }
   status(a,a.name+' · '+it.name+' · Опьянение '+C.drunkPercent(f)+'%'+(cleared?' · Бадун прошёл':''));
   return
  }
  if(action==='potionmp'){a.mpPots--;const n=Math.min(10,a.maxMP-a.mp);changeMP46(a,a.mp+n);status(a,'Зелье · +'+n+' MP.',{mana:n});return}
  if(action==='potion'){
   a.pots--;const amount=Math.min(10,a.max-a.hp);changeHP(a,a.hp+amount);
   if(a.facts.deepWound){a.facts.deepWound=false;status(a,'Глубокая рана снята.')}
   event('heal',a,a,'Зелье · '+a.name+' +'+amount+' HP.',{amount});return
  }
  if(action==='faithMana'){
   const cap=C.faithManaOptions({...a,power:a.resource}).maxMana;
   const n=options.mana??cap;
   if(!Number.isInteger(n)||n<=0||n>cap)throw {invalidRoll:true};
   const cost=C.faithManaCost(n,a.maxMP);
   changeMP46(a,a.mp+n);a.resource-=cost;status(a,'Вера → мана · −'+cost+' веры, +'+n+' MP.',{mana:n});return
  }
  if(action==='heal'||action==='royal'){
   const roll=die(),ok=roll+modifier(a)>=7,royal=action==='royal';
   const spell=royal?{healPct:50,manaCost:12}:C.PRIEST_HEALING_RAY;
   if(ok){
    const f=target.facts,removed=[];
    if(f.infectedWound){removed.push('Гнойная рана');f.infectedWound=false}
    if(f.deepWound){removed.push('Глубокая рана');f.deepWound=false}
    if(royal&&C.sicknessActive(f,woundEnv)){removed.push('Болезнь');f.sickness=false;adjustHealthLimit(s,target)}
    if(removed.length)status(target,target.name+' · снято — '+removed.join(', ')+'.',{cleansed:removed})
   }
   const h=C.planSpellHeal(spell,target,target.max,ok,0);changeHP(target,h.hp);changeMP46(a,a.mp-spell.manaCost);
   calc(a,target,'attack',action,roll,roll+modifier(a),ok?'heal':'miss',ok);
   event('heal',a,target,ok?names[action]+' · '+target.name+' +'+h.amount+' HP.':'Исцеление сорвалось.',{amount:h.amount,roll,hit:ok});return
  }
  if(action==='meditate'){
   const plan=C.planMeditate(a,s),gain=plan.mp-a.mp;
   changeMP46(a,plan.mp);a.facts.meditateUsedDay=plan.meditateUsedDay;
   status(a,'Медитация · +'+gain+' MP.',{mana:gain});return
  }
  if(action==='revive'){
   const cell=reviveCell46(s,target);
   if(cell==null||target.bad||target.hp!==0||!act.levels.includes(options.level))throw {invalidRoll:true};
   Object.assign(target.facts,C.resurrectionCleanse());adjustHealthLimit(s,target);
   for(const flag of ['pinned','burn','burnSource','burnDamage','stun','clubStun','frozen','lock','hamstring','bleed','rivenWound','guard','sneakNextHit','song','songUntil','fear','contact','armor','armorUntil'])delete target[flag];
   updatePrayer(s,target,null);
   const plan=C.planRevive(target,{power:a.resource},s,options.level);
   target.hp=plan.target.hp;target.p=cell;target.used=true;target.revived46=true;
   a.resource=plan.priest.power;a.facts.reviveUsedDay=plan.priest.reviveUsedDay;
   event('heal',a,target,'Воскрешение · '+target.name+' +'+target.hp+' HP, −'+plan.cost+' Веры.',{amount:target.hp,revive:true});return
  }
  if(action==='prayer'||action==='wisdom'){
   const key=action==='prayer'?'god_protection':'god_wisdom',env={battleNo:s.number,round:s.round};
   const plan=C.planPrayer(key,{power:a.resource},env,a===target);
   Object.assign(target.facts,C.planPrayerTarget(plan.prayer,target.facts,env));
   a.resource=plan.power;updatePrayer(s,target,key);
   const benefit=action==='prayer'?' +'+target.armor+' защиты, +'+target.tempHP+' временных HP':' +'+target.tempMP+' временных MP';
   status(target,C.PRAYERS[key].name+' · '+target.name+benefit+' · '+C.PRAYER_ROUNDS+' раундов · −'+C.PRAYER_COST+' Веры ('+a.resource+'/'+a.maxResource+').',{faithCost:C.PRAYER_COST});return
  }
  if(action==='fortune'){
   const id='f46-'+s.number+'-'+s.stage+'-'+s.round+'-'+a.id;
   const plan=C.planFortuneGrant(bard46(a),toWorld(s),target.id,id,{});
   if(!plan)throw {invalidRoll:true};
   a.facts.fortuneUsedDay=plan.fortuneUsedDay;
   target.facts.fortuneCharges={...target.facts.fortuneCharges,[id]:{by:a.id,battleNo:s.number,spent:false}};
   event('song',a,target,'Госпожа Удача · '+target.name+' получает один переброс.');return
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
  if(['song','march','inspiring'].includes(action)){
   const key=({song:'groovy_riff',march:'funeral_march',inspiring:'inspiring_riff'})[action],def=C.SONGS[key];
   const roll=die(),bonus=a.combat.atk||0,total=roll+bonus,threshold=a.combat.critThreshold??19;
   const outcome=C.songOutcome(total,threshold),crit=outcome==='virtuoso';
   // Publish what the reducer actually awarded. The audience never recalculates the song.
   const songResult={name:def.name,grade:C.SONG_LABEL[outcome],effect:'Без эффекта'};
   let hit=false;
   if(action==='inspiring'){
    const world=toWorld(s),id='riff-'+s.number+'-'+s.stage+'-'+s.round+'-'+s.revision;
    const plan=C.planInspiring(bard46(a),world,total,threshold,id,null,act.extra?'extra':'main');
    if(!plan)throw {invalidRoll:true};
    a.resource=plan.facts.resource;
    if(plan.relief)for(const t of players()){
     Object.assign(t.facts,C.shortenHeroControl(t.facts,world,plan.relief));
     t.frozen=false;t.stun=false;
     if(t.hamstring){t.lock=false;t.hamstring=false}
    }
    hit=!!plan.chance;
    a.facts.inspiringSong=hit?{...plan.facts.inspiringSong,controlStamps:C.heroControlStamps(a.facts,world)}:null;
    if(hit){
     songResult.effect='Защита от контроля '+plan.chance+'%';
     songResult.duration=C.INSPIRING_ROUNDS+' раунда';
     songResult.relief='Текущий контроль −'+plan.relief+' ход'+(plan.relief===1?'':'а')
    }
   }else{
    const size=C.songEffectSize(def.atk,outcome,a.combat.critPower);
    const plan=C.planSong(key,s.round,size,s.number);
    a.resource-=C.SONG_COST;a.facts.inspiringSong=null;
    if(plan.facts)for(const id of v.victims){
     const t=u[id];t.song=size;t.songUntil=plan.facts.song.until;t.facts.song=plan.facts.song
    }
    hit=!!size&&!!v.victims.length;
    if(hit){
     songResult.effect=(size>0?'+':'')+size+' к атаке и защите';
     songResult.duration=(action==='march'?'Враги-люди':'Отряд')+' · '+C.SONG_ROUNDS+' раунда'
    }else if(size)songResult.effect='Звери не понимают насмешек'
   }
   songResult.detail=[songResult.effect,songResult.duration,songResult.relief].filter(Boolean).join(' · ');
   calc(a,a,'attack','song',roll,total,crit?'crit':outcome,hit,threshold,()=>({parts:[{label:'Атака',value:bonus}],songResult}));
   event('song',a,a,songResult.grade+' · '+songResult.detail,{song:key,roll,total,crit,hit});return
  }
  if(action==='howl'||action==='roar'){
   if(action==='howl'){a.howled=true;a.ballDropped=true}
   else{a.roared=true;for(const b of team(s,true)){b.fury=C.FURY_BONUS;b.furyUntil=s.round+C.FURY_TURNS-1}}
   event('shout',a,a,action==='howl'?'Вой · −1 к атаке и защите отряда.':'Ярость бандитов · +2 к атаке и защите.');return
  }
  if(action==='rain'){
   const spell=spells.rain,roll=die(),mult=1+.01*(a.charged||0);
   changeMP46(a,a.mp-spell.manaCost);a.charged=0;
   a.resource=C.powerAfterCast(a.resource,spell.manaCost,a.total.int,false);
   // Snapshot every occupied cell before any kill can free a pinned unit.
   // The caster is resolved last so a lethal self-hit cannot cancel the rain.
   const victims=v.victims.map(id=>({unit:u[id],cell:A.tiles(u[id]).find(p=>v.area.includes(p))})).sort((l,r)=>Number(l.unit===a)-Number(r.unit===a));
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
   if(leap){
    const landing=leapAnchor(s,a,t);
    if(landing==null)throw {invalidRoll:true};
    a.origin=a.p;a.pinnedTo=t.id;a.p=landing;t.pinned=true;clean(s)
   }
   const amount=Math.min(t.hp,a.atk);changeHP(t,t.hp-amount);fx.target=t.id;
   event(leap?'jump':'melee',a,t,(leap?'Прыжок':'Терзание')+' → '+t.name+' −'+amount+' HP без защиты.',{from,...(a.wide?{landing:a.p}:{}),amount:-amount,def:null,hit:true});
   defeat(a,t);bossWound(a,t,amount,[s.stage,s.round,s.count,a.id,t.id].join('-'));return
  }
  if(action==='hamstring')a.hamstringCD=s.round+C.HAMSTRING_COOLDOWN;
  const spell=spells[action],shot=v.shot;
  const type=spell?(spell.freezes?'ice':'fire'):bow(a)?'arrow':shot?'magic':'melee';
  let mult=1;
  if(action==='power'){a.resource-=C.POWER_STRIKE_COST;mult=a.twoHanded?C.POWER_TWO_SINGLE:C.POWER_ONE_HAND}
  if(action==='double')a.shotCD=s.round+C.DOUBLE_SHOT_COOLDOWN;
  if(spell){changeMP46(a,a.mp-spell.manaCost);mult+=.01*(a.charged||0);a.charged=0;a.resource=C.powerAfterCast(a.resource,spell.manaCost,a.total.int,spell.cantrip)}
  if(!a.hidden&&!shot&&!target.pinnedTo){a.contact=target.id;target.contact??=a.id}
  if(a.bad){a.target=target.id;a.promise=null}
  const roll=die();
  const hit=damage(a,target,type,{raw:roll,spell:action,mult,shot});
  if(action==='attack'||action==='shadow')a.sneakNextHit=false;
  if(action==='hamstring'&&hit.hit&&hit.damage&&target.hp){
    target.lock=true;target.hamstring=true;status(target,'Подрезано сухожилие · '+target.name+' не может перемещаться один ход.')
  }
  if(action==='double'){
   const second=u[options.secondTarget]||target;
   if(second!==target){fx.secondTarget=second.id;fx.secondShot=v.secondShot}
   if(second.hp)damage(a,second,type,{raw:second===target?roll:undefined,shot:v.secondShot||shot})
  }
  if(a.forced){resetFocus(a);status(a,'Агр снят.')}
 }
 if(action==='gmAdjust46'){
  const {ids,pool,delta,deploy}=options;
  const messages=[];s.adjustments=[];
  for(const id of new Set(ids)){
   const c=u[id];
   if(!c||c.fled)throw Error('Выберите участника боя.');
   if(!c.hp&&pool==='hp'&&delta>0){
    const cell=reviveCell46(s,c);if(cell==null)throw Error('Нет места для возвращения.');
    c.p=cell;c.used=true;delete c.deathRound;
    for(const key of ['pinned','pinnedTo','mark','burn','burnSource','burnDamage','stun','clubStun','frozen','lock','hamstring','bleed','rivenWound','guard','sneakNextHit','song','songUntil','fear','contact','armor','armorUntil'])delete c[key];
    if(!c.bad){c.revived46=true;Object.assign(c.facts,C.resurrectionCleanse());adjustHealthLimit(s,c);updatePrayer(s,c,null)}
   }
   const cap=pool==='hp'?c.maxHP:pool==='mp'?c.maxMP:c.maxResource;
   if(!cap)throw Error('У этого участника нет такого ресурса.');
   const old=c[pool],next=Math.max(0,Math.min(cap,old+delta));
   if(next===old)continue;
   if(pool==='hp'){
    if(!next&&deploy)throw Error('На расстановке нельзя вывести бойца из боя. Сначала начните бой.');
    changeHP(c,next);
    if(next<old&&!deploy)defeat(c,c)
   }else if(pool==='mp')changeMP46(c,next);else c[pool]=next;
   s.adjustments.push({id,pool,before:old,after:c[pool],delta:c[pool]-old});
   messages.push(c.name+' · '+(pool==='hp'?'HP':pool==='mp'?'MP':'ресурс')+' '+old+' → '+c[pool])
  }
  if(!messages.length)return null;
  if(!deploy){
   s.queue=s.queue.filter(q=>u[q.id]?.hp>0);
   if(!u[s.reply]?.hp||!a?.hp){s.reply=null;s.trapReply=false}
   if(!players().length||!team(s,true).length||trappedLast()){
    s.won=!!players().length&&!team(s,true).length;s.phaseOver=true;s.queue=[];s.reply=null;s.trapReply=false;finishWounds()
   }else if(!a?.hp||s.phaseOver){
    s.phaseOver=false;delete s.won;delete s.countsForBalance;
    delete s.mainSpent;
    if(!s.queue.length)newRound(s);
    s.hero=s.queue[0].id;s.extra=!s.queue[0].bonusAttack&&u[s.hero].extraRound!==s.round
   }
  }
  refreshSupport46(s);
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
 // A reaction belongs to the mover's action. Holding the turn never ticks round effects.
 const afterMain=s.mainSpent===a.id;
 const prepare=action==='sneak';
 const hold=!a.bad&&!bonus&&!s.reply&&a.hp>0&&team(s,true).length>0&&(
   prepare||(act.extra&&!afterMain)||(!act.extra&&action!=='pass'&&s.extra&&!afterMain));
 if(act.extra||s.reply){a.extraRound=s.round;s.extra=false}
 if(hold||s.reply){
   if(!prepare&&!act.extra&&!s.reply)s.mainSpent=a.id;
 }
 else if(bonus){
  s.queue.shift();s.extra=false;
  if(a.tactical)a.tactical={...a.tactical,used:true}
 }
 else{
  delete s.mainSpent;a.turn++;s.count++;s.extra=true;
  if(a.mark){a.mark--;status(a,'Присутствие · '+a.name+' ×'+a.mark)}
  if(a.lock){a.lock=false;a.hamstring=false}
  // A caster caught in their own rain receives the new tick next turn.
  if(a.burn&&a.hp&&(!rainIgnitedCaster||priorBurn)){
   const loss=Math.min(a.hp,rainIgnitedCaster?priorBurnDamage:a.burnDamage);changeHP(a,a.hp-loss);
   if(!rainIgnitedCaster)a.burn--;
   event('status',u[a.burnSource]||a,a,'Горение · −'+loss+' HP.',{amount:-loss});
   defeat(u[a.burnSource]||a,a)
  }
  if(!skippedForClub&&s.cfg.passives&&a.t==='archer'&&a.canBow&&a.hp&&team(s,true).length){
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
 if(!hold&&!s.reply&&!s.phaseOver){
  while(players().length&&team(s,true).length){
   if(!s.queue.length){newRound(s)}
   const entry=s.queue[0],b=u[entry.id];
   if(entry.bonusAttack)break;
   if(!b.bad){
    if(!b.facts.deepWound&&!b.facts.infectedWound)break;
    tickHero(b);
    if(b.hp)break;
    s.queue.shift();continue
   }
   if(!b.bleed)break;
   const tick=C.planRivenTick(b,{battleNo:s.number},s.round+'-'+b.id,b.max);
   if(!tick)break;
   Object.assign(b,tick.facts);b.bleed=b.rivenWound?.left||0;
   const loss=Math.min(tick.damage,b.hp);changeHP(b,b.hp-loss);
   if(loss&&!b.clubStun)b.stun=false;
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
   const draw=rng(s),fled=draw<.5,roll=1+Math.floor(draw*100);
   const reason=fallen.t==='direwolf'?'После гибели Лютоволка':'После гибели Царского Пацюка';
   const txt=reason+' · '+b.name+(fled?' испугался и сбежал.':' остался в бою.');
   (fx.morale??=[]).push({id:b.id,name:b.name,leader:fallen.id,round:s.round,roll,threshold:50,fled,txt});
   if(!fled){notes.push(txt);continue}
   b.fled=true;b.hp=0;
   event('flee',b,b,txt,{fled:true});
  }
  s.queue=s.queue.filter(q=>u[q.id].hp);
  if(s.reply&&!u[s.reply]?.hp){s.reply=null;s.trapReply=false}
  clean(s)
 }
 refreshSupport46(s);
 s.rage=firstOf(s,'warrior')?.resource||0;
 const heroes=players().length,enemies=team(s,true).length;
 if(!heroes||!enemies||trappedLast()){
  s.won=heroes>0&&!enemies;s.phaseOver=true;s.countsForBalance=s.won&&heroes*10>=s.cfg.n*3;
  finishWounds();notes.push(s.won?'Победа.':trappedLast()?'Поражение. Лютоволк прижал последнего героя.':'Отряд пал.');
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
 if((blocked(a)&&!clubReply(s,a))||s.mainSpent===a.id)return pick('pass');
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
  let n=A.distance(a,t);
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
  if(find('royal')){
   const injured=friend.find(p=>C.sicknessActive(p.facts,{day:s.day}))||friend.find(p=>p.hp/p.max<=.5);
   if(injured)return pick('royal',injured.id)
  }
  if(find('heal')){
   const infected=friend.find(p=>p.facts.infectedWound);
   if(infected)return pick('heal',infected.id)
   const injured=friend.sort((b,c)=>b.hp/b.max-c.hp/c.max)[0];
   if(injured.hp/injured.max<=.59)return pick('heal',injured.id)
  }
  // A restored blessing can exist without an armor cache. Use the legal
  // targets computed from its saved turn, just like the manual prayer book.
  const prayer=find('prayer');
  if(prayer){
   const target=prayer.targets.find(id=>u[id].t==='warrior')??prayer.targets[0];
   if(target!=null)return pick('prayer',target)
  }
  // The rogue chooses a trap from the bag. Autoplay never spends one.
  if(find('song')&&!a.song)return pick('song');
  if(find('empower')&&a.mp>=5)return pick('empower');
  if(find('mark'))for(const t of foes){const p=pick('mark',t.id);if(p)return p}
  if(find('spin')){
   const p=pick('spin');
   if(p&&!p.v.victims.some(id=>!u[id].bad))return p
  }
  if(find('aggro')&&a.hp*3>a.max*2&&foes.filter(t=>!t.forced&&t.target&&t.target!==a.id&&A.distance(t,a)<=A.AGGRO_RADIUS).length>=2)return pick('aggro');
 }
 let fallback=null;
 const offensive=a.hidden?'shadow':'attack';
 for(const t of foes){
  const staff=a.t==='priest'&&A.distance(a,t)>1;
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
 // A choice made in the HF41 roll window executes the very same HF46
 // extra action. It is replayed from the unchanged snapshot on every die.
 if(options.arcana!=null){
  if(!['spark','ice','fire','rain'].includes(action)||!['empower','empower50'].includes(options.arcana))return null;
  const charged=step(input,options.arcana,'self');
  if(!charged?.s||charged.s.hero!==input.hero||charged.s.extra||!charged.s.u[input.hero]?.charged)return null;
  const result=step(charged.s,action,target,{...options,arcana:null});
  if(result?.fx){
   result.fx.events.unshift(...charged.fx.events);
   result.fx.arcana=options.arcana;
   result.s.revision=(input.revision||0)+1
  }
  return result
 }
 const s=hydrate(plain(input));
 if(action==='drink'&&(!options.drink||options.drink.effect!=='booze'||options.drink.useMain!==!s.extra))return null;
 const act=action==='drink'?drinkOption(s):actions(s,action!=='climb'&&action!=='descend').find(o=>o.id===action);
 const v=buildPlan(s,act,target);
 if(!v.ok||v.blocked&&options.confirmMove!==true)return null;
 // An older save may already have paid for a shadow hit before upgrading.
 if(v.trail&&s.u[s.hero].mark>0&&options.paidGuards46?.length)
  v.guards=G.guards(s,v.trail,s.hero,target,options.paidGuards46);
 if(action==='revive'&&!act.levels.includes(options.level))return null;
 if(action==='double'&&options.secondTarget!=null){
  if(!v.secondTargets.includes(options.secondTarget))return null;
  v.victims.push(options.secondTarget);
  v.secondShot=shot46(s,v.to,s.u[options.secondTarget])
 }
 try{
  const result=resolve(s,act,target,v,tape(s,action,options.rolls||[]),options);
  if(options.fortune?.spent){
   const actor=result.s.u[input.hero],charge=actor.facts.fortuneCharges?.[options.fortune.chargeId];
   if(!charge||charge.spent||charge.battleNo!==s.number)return null;
   charge.spent=true;refreshSupport46(result.s)
  }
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
g.Duel={validateDeploy,swapOffhand,gmAdjust46,boostWolf,begin,actions:read(actions),plan:read(plan),coveredBy:read(coveredBy),step,ai:read(ai),names,sync,hydrate,reconcile,Arena:A,Fields:g.Fields,Sight:G};
})(realm);
host.GBDuel46=realm.Duel;
})(globalThis);
