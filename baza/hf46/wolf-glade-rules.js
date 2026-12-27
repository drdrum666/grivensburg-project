(function(){
'use strict';
const SpriteSizes={"assets/bush2Canopy.webp":[413,353],"assets/bush2Cover.webp":[480,483],"assets/bush2Cover_3r.webp":[430,652],"assets/bush3Canopy.webp":[403,351],"assets/bush3Cover.webp":[480,488],"assets/bush3Cover_3r.webp":[430,642],"assets/bushCanopy.webp":[401,354],"assets/bushCover.webp":[480,486],"assets/bushCover_3r.webp":[430,658],"assets/column.webp":[419,578],"assets/pit.webp":[614,247],"assets/rock.webp":[467,327],"assets/rock_3r.webp":[460,481],"assets/rock_7r.webp":[380,179],"assets/stump.webp":[508,350],"assets/stump2.webp":[502,325],"assets/stump2_3r.webp":[460,480],"assets/stump2_7r.webp":[380,216],"assets/stump_3r.webp":[460,486],"assets/stump_7r.webp":[380,212]};
// Shared 16:9 board geometry for the renderer, layout tools and battle clients.
// The old, deliberately uneven row spacing is normalized before projection.
const Glade = (() => {
 const metrics=SpriteSizes;
 const original = {3:[504,656,817], 5:[459,548,642,741,846], 7:[446,507,572,639,710,784,861]};
 const projection={feetInset:.30,fadeAfter:.5,topAlpha:.22,ground:.4,top:.4375,bottom:.9625,left:.0325,right:.9675,step:.085,source:original,sourceTop:416,sourceBottom:900};
 const project=(rows,w=1600,h=900)=>{
   const Y=original[rows];
   if(!Y||w<=0||h<=0)throw Error('Размер поля не поддерживается');
   const move=y=>h*(projection.top+.525*((y-416)/484));
   const xx=Array.from({length:12},(_,i)=>w*(.0325+i*.085));
   const yy=[416,...Y.slice(1).map((n,i)=>(n+Y[i])/2),900].map(move);
   const xs=xx.slice(1).map((x,i)=>w*(.0325+.085*(i+.5))),ys=Y.map(move);
   const cell=(x,y)=>{
    if(x<xx[0]||x>=xx[11]||y<yy[0]||y>=yy[rows])return null;
    return {c:xx.findIndex(v=>v>x)-1,r:yy.findIndex(v=>v>y)-1}
   };
   const feetY=ys.map((_,i)=>yy[i+1]-(yy[i+1]-yy[i])*projection.feetInset);
   return {xx,yy,xs,ys,feetY,cell,feetPosition:(c,r)=>({x:xs[c],y:feetY[r]}),position:(c,r)=>({x:xs[c],y:ys[r]})}
 };
 const catalog={};
 const catalogFor=location=>Object.fromEntries(Object.entries(catalog).filter(([,item])=>item.locations.includes(location)));
 const scaleByRows=Object.freeze({3:1.15,5:1.05,7:1});
 const unitScale=rows=>{
   if(![3,5,7].includes(rows))throw new RangeError('Требуется 3, 5 или 7 рядов');
   return scaleByRows[rows]
 };
 const enemyScale=unitScale,heroScale=unitScale;
 const ALL=[3,5,7],ROOMY=[5,7],SMALL=[3];
 const single=[[0,0]],wide=[[0,0],[1,0]],square=[...wide,[0,1],[1,1]];
 const dimensions=fp=>[1+Math.max(...fp.map(v=>v[0])),1+Math.max(...fp.map(v=>v[1]))];
 function asset(key,name,type,variant,weight,rows=ALL,footprint=single,role='obstacle',extra={}){
  const [width,depth]=dimensions(footprint),cover=role==='cover';
  catalog[key]={key,name,type,variant,file:'assets/'+key+'.webp',locations:['wolf-glade'],rows,anchor:[.5,1],scale:1,
    role,cover,fit:'cellBounds',size:[136*width,70*depth],footprint,weight,frontInset:.15,overhang:cover?1:0,...extra};
 }
 for(const [i,key] of ['bush','bush2','bush3'].entries()){
  const name=['Куст','Ягодник','Терновник'][i];
  asset(key+'Cover',name,'bush',i+7,[2.2,1.8,1.65][i],ALL,single,'cover',{
   byRows:{3:'assets/'+key+'Cover_3r.webp',7:'assets/'+key+'Canopy.webp'},
   scaleByRows:{3:.85}
  });
 }
 asset('rock','Валун','rock',1,1.7);
 asset('stump','Пень','stump',1,1.8);
 asset('stump2','Сломанный пень','stump',2,1.55);
 asset('pit','Провал','pit',1,.64,ROOMY,wide,'double',{locations:['wolf-glade','ruins']});
 asset('column','Колонна','column',1,0,ROOMY,single,'cover',{locations:['ruins']});
 asset('oak','Дуб','oak',1,4.6,ROOMY,square,'tree',{size:[300,655],fadeTop:true,fade:{crown:.075,solid:.693}});
 for(const side of ['left','right'])for(const compact of [false,true]){
  const k=side==='left'?'L':'R',base='root'+k,key=base+(compact?'3':''),rows=compact?SMALL:ROOMY;
  asset(key,side==='left'?'Левый корень':'Правый корень','root',k==='L'?1:2,1,rows,compact?single:wide,'edge',
    {edge:side,fit:'foreground',file:'assets/'+base+'.webp',size:[560,280],anchor:[k==='L'?0:1,1],frontInset:0,
     byRows:Object.fromEntries(rows.map(n=>[n,'assets/edge'+k+n+'.webp']))});
 }
 for(const key of ['stump','stump2','rock'])catalog[key].byRows={3:'assets/'+key+'_3r.webp'};
 for(const key of ['stump','stump2','rock'])catalog[key].byRows[7]='assets/'+key+'_7r.webp';
 for(const d of Object.values(catalog))if(metrics[d.file]){
  d.fit='natural';
  if(d.role==='obstacle')d.overhang=.20;
  d.fadeAfter=projection.fadeAfter;
  d.intrinsic=Object.fromEntries(d.rows.map(n=>[n,metrics[d.byRows?.[n]??d.file]]))
 }
 // The footprint and the vertical overhang are independent. A hero can walk
 // into the tile behind the foliage. Only footprint cells block paths.
 function objectRect(rows,key,c,r,w=1600,h=900,board=project(rows,w,h)){
  const d=catalog[key],{xx,yy}=board;
  if(d.edge){
   const x=d.edge==='left'?0:w*.65;
   return {l:x,top:h*620/900,r:x+w*.35,b:h,w:w*.35,h:h*280/900}
  }
  const [cols,depth]=dimensions(d.footprint),front=r+depth;
  const dh=yy[front]-yy[front-1],backH=r>0?yy[r]-yy[r-1]:yy[1]-yy[0];
  const b=yy[front]-d.frontInset*dh;
  if(d.fit==='natural'){
    // Match the intended height until the width would stop representing
    // the footprint. Beyond that point, keep the artwork's native aspect.
    const [sw,sh]=d.intrinsic[rows],ratio=sh/sw;
    const span=xx[c+cols]-xx[c],mid=(xx[c]+xx[c+cols])/2;
    const height=b-yy[r]+d.overhang*backH;
    let lo=.90,hi=1.34;
    if(rows===3&&d.type==='bush'){lo=1;hi=1.51}
    else if(rows===3){lo=1;hi=1.39}
    else if(rows===7&&d.type==='stump'){lo=.845}
    else if(d.type==='column'){lo=.55;hi=.98}
    else if(d.cover){lo=.90;hi=1.40}
    else if(cols===2){lo=hi=.952}
    // Apply this factor only once and scale both axes about the existing root.
    const width=Math.min(span*hi,Math.max(span*lo,height/ratio))*(d.scaleByRows?.[rows]??1);
    const spriteHeight=width*ratio,top=b-spriteHeight;
    const boundary=yy[r]-d.fadeAfter*backH;
    const fade=top<boundary?{start:boundary,tipAlpha:projection.topAlpha}:null;
    return {l:mid-width/2,top,r:mid+width/2,b,w:width,h:spriteHeight,overhang:(yy[r]-top)/backH,fade}
  }
  const margin=.009*(xx[c+cols]-xx[c]);
  let l=xx[c]+margin,right=xx[c+cols]-margin,top=yy[r]-d.overhang*backH;
  if(d.fadeTop){
   const unit=h/900,kh=1+.00055*(b/unit-670);
   const span=(xx[c+cols]-xx[c])*d.size[0]/272;
   const mid=(xx[c]+xx[c+cols])/2;
   top=b-d.size[1]*kh*unit;l=mid-span/2;right=mid+span/2
  }
  return {l,top,r:right,b,w:right-l,h:b-top}
 }
 function options(rows,seed,classic=false){
  const small=rows===3&&!classic;
  const last=rows-1, mid=last/2,largeStart={c:small?9:rows===3?5:6,r:mid};
  return {location:'wolf-glade',rows,seed,catalog,unitScale:unitScale(rows),heroScale:unitScale(rows),enemyScale:unitScale(rows),keepBossFree:true,limit:rows===5?5:rows-1,edgeBudget:rows===3?1:2,largeStart,
    reserved:[largeStart,{c:largeStart.c+1,r:mid},{c:small?8:10,r:mid}],
    starts:{heroes:[{c:rows===3?4:3,r:mid},small?{c:1,r:1}:{c:2,r:0},{c:0,r:0},{c:2,r:last}],
      enemies:[{c:7,r:0},{c:8,r:last},{c:10,r:0}]}}
 }
 return {original,projection,project,options,catalog,catalogFor,scaleByRows,unitScale,heroScale,enemyScale,dimensions,objectRect,plantRect:objectRect}
})();


// Battle Ground 1.7.1 · Pure grid rules. All coordinates are zero-based cells.
// No renderer, browser state or wall clock is involved in generating a layout.
const Ground = (() => {
  'use strict';
  const COLS = 11, LIMITS = {3:2, 5:5, 7:6};
  const ONE = [[0,0]], BIG = [[0,0],[1,0]], DIR = [[-1,0],[1,0],[0,-1],[0,1]];
  const own = (obj, k) => Object.prototype.hasOwnProperty.call(obj, k);
  const inside = (rows, p) => !!p && Number.isInteger(p.c) && Number.isInteger(p.r)
    && p.c >= 0 && p.c < COLS && p.r >= 0 && p.r < rows;
  const index = p => p.r * COLS + p.c;
  const cell = i => ({c:i % COLS, r:Math.floor(i / COLS)});
  const mask = (rows, blocked) => {
    const taken = new Uint8Array(rows * COLS);
    for (const p of blocked) if (inside(rows,p)) taken[index(p)] = 1;
    return taken;
  };
  function footprintOK(s) {
    return Array.isArray(s) && s.length > 0 && s.length <= 77 &&
      s.every(a => Array.isArray(a) && a.length === 2 && a.every(Number.isInteger)) &&
      s.some(([x,y]) => x === 0 && y === 0) &&
      new Set(s.map(p => p.join(','))).size === s.length;
  }
  function fits(rows, taken, c, r, shape) {
    for (const [dx,dy] of shape) {
      const x = c+dx, y = r+dy;
      if (x < 0 || x >= COLS || y < 0 || y >= rows || taken[y*COLS+x]) return false;
    }
    return true;
  }
  function place(catalog, key, c, r, id) {
    if (!own(catalog,key)) throw new RangeError('Неизвестный вид препятствия');
    const blocked = catalog[key].footprint.map(([dx,dy]) => ({c:c+dx, r:r+dy}));
    return {id,key,c,r,blocked};
  }

  // The same flood fill is used to check connectivity and to find combat paths.
  // One vertex represents a legal placement of the WHOLE actor footprint.
  function flood(rows, taken, from, shape) {
    const parent = new Int16Array(rows * COLS).fill(-1), order = [];
    if (inside(rows, from) && fits(rows,taken,from.c,from.r,shape)) {
      const start = index(from);
      parent[start] = start;
      order.push(start);
    }
    for (let head=0; head<order.length; head++) {
      const i=order[head], {c,r}=cell(i);
      for (const [dc,dr] of DIR) {
        const x=c+dc, y=r+dr, j=y*COLS+x;
        if (parent[j] === -1 && fits(rows,taken,x,y,shape)) {
          parent[j]=i;
          order.push(j);
        }
      }
    }
    return {parent,order};
  }
  function trace(parent, i) {
    if (i == null || parent[i] == null || parent[i] < 0) return [];
    const out=[];
    for (;;) {
      out.push(cell(i));
      if (parent[i]===i) return out.reverse();
      i=parent[i];
    }
  }
  function path(rows, blocked, from, to, footprint=ONE) {
    if (!inside(rows,to) || !footprintOK(footprint)) return [];
    return trace(flood(rows,mask(rows,blocked),from,footprint).parent,index(to));
  }
  function canTrap(rows, blocked, p) {
    return inside(rows,p) && !blocked.some(b => b.c===p.c && b.r===p.r);
  }
  function melee(rows, blocked, from, target, options={}) {
    const {rogue=false, footprint=ONE, targetFootprint=ONE, facing=-1}=options;
    if (!inside(rows,target) || !footprintOK(footprint) || !footprintOK(targetFootprint)) return [];
    const taken=mask(rows,blocked);
    for (const [dx,dy] of targetFootprint) {
      const p={c:target.c+dx,r:target.r+dy};
      if (!inside(rows,p)) return [];
      taken[index(p)]=1;
    }
    const {parent,order}=flood(rows,taken,from,footprint);
    const preferred=(facing===1 ? 1 : -1)*(rogue ? -1 : 1);
    let nearest;
    for (const i of order) {
      const {c,r}=cell(i);
      for (const [ax,ay] of footprint) for (const [tx,ty] of targetFootprint) {
        const dx=c+ax-target.c-tx, dy=r+ay-target.r-ty;
        if (Math.abs(dx)+Math.abs(dy)!==1) continue;
        // Preserve existing contact. Otherwise prefer the appropriate side
        // only if it is reachable without walking through the target.
        if (i===order[0] || dx===preferred) return trace(parent,i);
        if (nearest==null) nearest=i;
      }
    }
    return trace(parent,nearest);
  }

  const fail = reason => ({ok:false, reason});
  // These limits also apply to custom catalogs and imported layouts. They
  // govern scenery only. A two-tile combatant still needs a two-tile route.
  function eligible(entry, location, rows) {
    if (!entry || (entry.locations && !entry.locations.includes(location)) ||
        (entry.rows && !entry.rows.includes(rows)) || !footprintOK(entry.footprint)) return false;
    const {type,footprint,cover}=entry;
    const single=footprint.length===1;
    if ((rows===3 || cover) && !single) return false;
    if (type==='bush') return cover===true;
    if (type==='stump' || type==='rock') return single && !cover;
    if (type==='oak') return !cover && footprint.length===4 &&
      footprint.every(([c,r])=>c>=0 && c<=1 && r>=0 && r<=1);
    if (rows===3 && (type==='column' || type==='pit' || cover)) return false;
    return true;
  }
  const largeCells = p => p ? BIG.map(([x,y])=>({c:p.c+x,r:p.r+y})) : [];
  // A raised corner has its own budget and is locked to the front edge.
  // The low ornamental strip outside the grid never appears in objects.
  function corner(d,rows) {
    if (d.edge!=='left' && d.edge!=='right') return null;
    const w=1+Math.max(...d.footprint.map(p=>p[0]));
    return {c:d.edge==='left'?0:COLS-w,r:rows-1};
  }
  function validate(options, objects) {
    const {rows, catalog, starts, largeStart, reserved=[], location='wolf-glade',
      limit=LIMITS[rows], edgeBudget=0} = options;
    if (![3,5,7].includes(rows) || ![limit,edgeBudget].every(n=>Number.isInteger(n)&&n>=0&&n<=rows*COLS))
      return fail('Проверьте размер поля и лимит препятствий');
    if (!Array.isArray(objects) || !Array.isArray(reserved) || !catalog)
      return fail('Не удалось прочитать схему поля');
    const heroes=starts?.heroes||[], enemies=starts?.enemies||[];
    if (starts && (!Array.isArray(heroes) || !Array.isArray(enemies) || !heroes.length || !enemies.length))
      return fail('Нужны стартовые места для обеих сторон');
    const units=[...heroes,...enemies], fixed=[...units,...reserved,...largeCells(largeStart)];
    if (!fixed.every(p=>inside(rows,p))) return fail('Точка появления за границей поля');
    if (new Set(units.map(index)).size!==units.length) return fail('Стартовые места совпадают');
    const forbidden=mask(rows,fixed), ids=new Set(), blocked=[], taken=mask(rows,[]);
    let edgeCells=0, hasOak=false;
    for (const obj of objects) {
      if (!obj || !own(catalog,obj.key) || !eligible(catalog[obj.key],location,rows))
        return fail('Этот объект недоступен на выбранном поле');
      if (!['string','number'].includes(typeof obj.id) || !String(obj.id).length || ids.has(String(obj.id)))
        return fail('У каждого препятствия должен быть свой номер');
      ids.add(String(obj.id));
      if (!inside(rows,obj)) return fail('Основание за границей поля');
      const expected=place(catalog,obj.key,obj.c,obj.r,obj.id).blocked;
      const d=catalog[obj.key];
      if (d.type==='oak') {
        if (hasOak) return fail('На поле уже стоит дуб');
        hasOak=true;
      }
      if (d.edge) {
        const p=corner(d,rows);
        if (!p || p.c!==obj.c || p.r!==obj.r) return fail('Корень должен оставаться в своём нижнем углу');
        if (edgeCells) return fail('На поле может быть только один выступающий корень');
        if (expected.length>edgeBudget) return fail('В этой локации нет места для выступающего корня');
        edgeCells=expected.length;
      } else if (blocked.length-edgeCells+expected.length>limit)
        return fail('Лимит клеток под препятствия — '+limit);
      if (!expected.every(p=>inside(rows,p))) return fail('Препятствие выходит за границу поля');
      if (!Array.isArray(obj.blocked) || obj.blocked.length!==expected.length ||
          !expected.every(p=>obj.blocked.some(b=>b && b.c===p.c && b.r===p.r)))
        return fail('Занятые клетки не совпадают с основанием объекта');
      for (const p of expected) {
        const i=index(p);
        if (forbidden[i]) return fail('Клетка зарезервирована для появления бойца');
        if (taken[i]) return fail('Здесь уже стоит препятствие');
        taken[i]=1;
        blocked.push(p);
      }
    }
    // One connected component guarantees a melee approach from every free
    // start to every other: the preceding step on a path to the target.
    const first=taken.indexOf(0);
    if (first<0 || flood(rows,taken,cell(first),ONE).order.length!==taken.length-blocked.length)
      return fail('Препятствие отрезает часть поля');
    if (largeStart) {
      if (options.keepBossFree) {
        // The pack cannot enter either future boss cell. Check this phase
        // separately, before the boss becomes a mobile two-cell combatant.
        const obstacles=blocked.concat(largeCells(largeStart));
        const packMask=mask(rows,obstacles), start=packMask.indexOf(0);
        if (start<0 || flood(rows,packMask,cell(start),ONE).order.length!==packMask.length-obstacles.length)
          return fail('Резерв для Лютоволка отрезает часть поля');
        // The other fighters are temporarily fixed at their initial cells.
        // Each fighter needs access to at least one enemy, not every enemy.
        for (const from of units) {
          const held=obstacles.concat(units.filter(p=>p!==from));
          const targets=heroes.includes(from) ? enemies : heroes;
          if (!targets.some(target=>melee(rows,held,from,target).length))
            return fail('На старте стаи боец не сможет подойти ни к одному противнику');
        }
      }
      const {parent}=flood(rows,taken,largeStart,BIG);
      for (let i=0; i<taken.length; i++) {
        const p=cell(i);
        if (parent[i]===-1 && fits(rows,taken,p.c,p.r,BIG))
          return fail('Для крупного врага остаётся изолированный участок');
      }
      for (const p of heroes) {
        if (!melee(rows,blocked,largeStart,p,{footprint:BIG}).length ||
            !melee(rows,blocked,p,largeStart,{targetFootprint:BIG}).length)
          return fail('Лютоволк и герой не смогут сблизиться');
      }
    }
    return {ok:true,reason:''};
  }

  // Hash the seed as text so a JSON number and its text input replay equally.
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
  // The clearing has two roles, independent of the manual editor's cell
  // budget. An oak or a protruding root takes the usual obstacle's place.
  function gladePair(options, groups, edges, random, fixed) {
    const {catalog,rows,limit=LIMITS[rows]}=options;
    const shuffled=list=>{
      const copy=list.slice();
      for(let i=copy.length-1;i>0;i--){
        const j=Math.floor(random()*(i+1));
        [copy[i],copy[j]]=[copy[j],copy[i]];
      }
      return copy;
    };
    // Pick the artwork before trying positions. Rejected placements must
    // not make a large oak or a corner root less likely than a small stone.
    function choices(types,id) {
      const variants=groups.filter(g=>types.includes(catalog[g.key].type));
      if(!variants.length)return [];
      let roll=random()*variants.reduce((sum,g)=>sum+g.weight,0);
      const chosen=variants.find(g=>(roll-=g.weight)<0)||variants.at(-1);
      return shuffled(chosen.cells).map(p=>place(catalog,chosen.key,p.c,p.r,id));
    }
    const roll=random(), shrubs=choices(['bush'],'p1'), small=choices(['rock','stump'],'p2');
    const roots=shuffled(edges.filter(o=>catalog[o.key].type==='root'));
    const trees=rows>3?choices(['oak'],'p2'):[];
    const priority=roll<.12?[roots,small,trees]:roll<.19?[trees,small,roots]:[small,roots,trees];
    // Prefer a clear canopy and at least one free column or two free rows
    // between the two silhouettes. Never relax collision or path checks.
    const clear=shrubs.filter(s=>s.r>0 && !fixed[index(s)-COLS]);
    for(const spacious of [true,false]){
      for(const group of priority)for(const o of group){
        if(!catalog[o.key].edge && o.blocked.length+1>limit)continue;
        const tree=catalog[o.key].type==='oak';
        for(const s of spacious?clear:shrubs){
          if(o.blocked.some(p=>spacious ?
            Math.abs(p.c-s.c)<2 && (tree||Math.abs(p.r-s.r)<3) : index(p)===index(s)))continue;
          const pair=[o,s];
          if(validate(options,pair).ok)return pair;
        }
      }
    }
    // A custom formation may leave only one legal anchor, or none.
    for(const o of [...shrubs,...priority.flat()])if(validate(options,[o]).ok)return [o];
    return [];
  }
  function generate(options) {
    const {rows, seed, catalog, starts, reserved=[], largeStart,
      limit=LIMITS[rows], edgeBudget=0, location='wolf-glade'}=options;
    const fallback=validate(options,[]);
    if (!fallback.ok) throw new RangeError(fallback.reason);
    const random=randomFor(seed);
    const fixed=[...(starts?.heroes||[]),...(starts?.enemies||[]),...reserved,...largeCells(largeStart)];
    const freeMask=mask(rows,fixed);
    const groups=[], edges=[], candidates=new Map();
    const keys=Object.keys(catalog).sort().filter(key=>{
      const d=catalog[key], w=d?.weight??1;
      return eligible(d,location,rows) && Number.isFinite(w) && w>0;
    });
    const glade=location==='wolf-glade';
    const useCorner=glade||random()<.62, side=glade?0:random(), treeRoll=glade?0:random();
    if (edgeBudget && useCorner) {
      for (const key of keys) {
        const d=catalog[key];
        if (!d.edge || d.footprint.length>edgeBudget) continue;
        const p=corner(d,rows);
        if (!p || !fits(rows,freeMask,p.c,p.r,d.footprint)) continue;
        const edge=place(catalog,key,p.c,p.r,'edge');
        if (glade || validate(options,[edge]).ok) edges.push(edge);
      }
    }
    const border=!glade&&edges.length?[edges[Math.floor(side*edges.length)]]:[];
    for (const edge of border) for (const p of edge.blocked) freeMask[index(p)]=1;
    for (const key of keys) {
      const d=catalog[key];
      if (d.edge || d.footprint.length>limit) continue;
      const shape=d.footprint, signature=JSON.stringify(shape);
      if (!candidates.has(signature)) {
        const cells=[];
        for (let r=0;r<rows;r++) for (let c=0;c<COLS;c++) {
          if (!fits(rows,freeMask,c,r,shape)) continue;
          cells.push({c,r});
        }
        candidates.set(signature,cells);
      }
      const cells=candidates.get(signature);
      if (cells.length) groups.push({key,weight:d.weight??1,cells,shape});
    }
    if (glade) return gladePair(options,groups,edges,random,freeMask);
    if (!groups.length) return border;
    // Decide on a major tree before drawing the smaller items. Otherwise,
    // single-cell props would almost always exhaust its four-cell budget.
    const tree=groups.find(g=>catalog[g.key].type==='oak');
    const wantTree=tree && (treeRoll<(rows===7?.23:.15) || groups.length===1);
    const min=Math.max(Math.ceil(limit/2),Math.min(...groups.map(g=>g.shape.length)));
    const density=wantTree?limit:min+Math.floor(random()*(limit-min+1));
    for (let target=density; target>0; target--) {
      for (let attempt=0; attempt<50; attempt++) {
        const taken=freeMask.slice(), objects=border.slice(), used=new Set();
        let remaining=target;
        while (remaining>0) {
          const choices=[], hasTree=tree && used.has(tree.key);
          const firstTree=wantTree && target>=tree.shape.length && !used.size && attempt<25;
          let total=0;
          for (const g of groups) {
            if (g.shape.length>remaining) continue;
            if (firstTree ? g!==tree : catalog[g.key].type==='oak') continue;
            const cells=g.cells.filter(p=>fits(rows,taken,p.c,p.r,g.shape));
            if (!cells.length) continue;
            // One-cell pieces predominate. A large tree already consumes four
            // tiles, so favor small companion pieces, especially high cover.
            const weight=g.shape.length===2 ? (hasTree ? .32 : .64)
              : (hasTree && catalog[g.key].cover ? 1.65 : 1);
            total+=g.weight*(used.has(g.key) ? .18 : 1)*weight;
            choices.push({key:g.key,cells,threshold:total});
          }
          if (!choices.length) break;
          const pick=random()*total;
          const g=choices.find(ch=>pick<ch.threshold)||choices[choices.length-1];
          const {c,r}=g.cells[Math.floor(random()*g.cells.length)];
          const obj=place(catalog,g.key,c,r,'p'+(objects.length-border.length+1));
          objects.push(obj);
          used.add(g.key);
          for (const p of obj.blocked) taken[index(p)]=1;
          remaining-=obj.blocked.length;
        }
        if (!remaining && validate(options,objects).ok) return objects;
      }
    }
    return border; // Already checked together with all starts, or the free field.
  }
  // Randomize chooses between complete, replayable layouts. Changing a sprite
  // on the same footprint does not count as moving an obstacle. No snapshots
  // hold onto the renderer, selected objects, or mutable drag coordinates.
  function shuffle(options, previous=[], recent=[], currentSeed='') {
    const {catalog,rows,location='wolf-glade'}=options;
    function snapshot(objects) {
      const cells=[];
      let edge='';
      for (const o of objects) {
        if (catalog[o.key].edge) edge=o.key;
        if (!catalog[o.key].edge||location==='wolf-glade')for (const p of o.blocked) cells.push(index(p));
      }
      cells.sort((a,b)=>a-b);
      return {rows,edge,cells,signature:cells.join(',')};
    }
    const prior=snapshot(previous);
    const history=[prior,...recent.filter(s=>s.rows===rows).slice(0,2)];
    const retry=randomFor(options.seed+'|'+currentSeed);
    let seed=String(options.seed), best, cost=Infinity;
    for (let i=0;i<16;i++) {
      if (i || seed===String(currentSeed)) seed=String(100000+Math.floor(retry()*900000));
      if (seed===String(currentSeed)) seed=String(seed==='999999' ? 100000 : Number(seed)+1);
      const objects=generate({...options,seed}), next=snapshot(objects);
      const overlap=next.cells.filter(c=>prior.cells.includes(c)).length;
      // Priority order: move the obstacles, avoid recently seen layouts, vary
      // the foreground. If space is constrained, keep the best legal result.
      const penalty=(next.signature===prior.signature ? 1000 : 0) + overlap*10
        + (history.some(s=>s.signature===next.signature) ? 2 : 0)
        + (location!=='wolf-glade' && next.edge===prior.edge ? 1 : 0);
      if (penalty<cost) {
        best={seed,objects,recent:history};
        cost=penalty;
      }
      if (!cost || !objects.length) break;
    }
    return best;
  }
  return Object.freeze({version:'1.7.1',generate,shuffle,validate,place,path,melee,canTrap});
})();


// Soft cover for ranged attacks in logical grid coordinates.
const Cover = (() => {
  'use strict';
  const valid = p => Number.isInteger(p?.c) && Number.isInteger(p?.r);
  const same = (a,b) => a.c === b.c && a.r === b.r;
  const percent = (n, fallback) => Number.isFinite(n) ? Math.min(100, Math.max(0,n)) : fallback;

  // Intersect the segment from target to attacker with the open cell.
  // The smallest entry parameter selects the cover nearest the target.
  function entry(to, from, cell) {
    let near = 0, far = 1;
    for (const axis of ['c','r']) {
      const d = from[axis] - to[axis], offset = cell[axis] - to[axis];
      if (d === 0) {
        if (offset !== 0) return Infinity;
        continue;
      }
      const lo = (offset - .5)/d, hi = (offset + .5)/d;
      near = Math.max(near, Math.min(lo,hi));
      far = Math.min(far, Math.max(lo,hi));
      if (near >= far) return Infinity; // A corner touch has zero length.
    }
    return near;
  }

  function check(catalog, objects, from, to, base = 75, penalty = 15) {
    base = percent(base,75);
    const result = {covered:false, chance:base, base, blocker:null, cell:null};
    if (!valid(from) || !valid(to) || same(from,to)) return result;
    let closest = Infinity;
    for (const obj of objects || []) {
      if (catalog?.[obj?.key]?.cover !== true) continue;
      for (const p of obj.blocked || []) {
        if (!valid(p) || same(p,from)) continue;
        if (Math.max(Math.abs(p.c-to.c),Math.abs(p.r-to.r)) !== 1) continue;
        const t = entry(to,from,p);
        if (t >= closest) continue;
        closest = t;
        result.blocker = obj;
        result.cell = {c:p.c,r:p.r};
      }
    }
    result.covered = result.blocker !== null;
    if (result.covered) result.chance = Math.max(0, base - percent(penalty,15));
    return result;
  }
  // A shield on a unit reports the directions actually protected by the
  // same ray test as the shot tool. Never grant protection on all sides.
  function directions(catalog,objects,target,sources){
    const list=[];
    for(const from of sources){
      const result=check(catalog,objects,from,target);
      if(!result.covered)continue;
      const {blocker,cell,base,chance}=result;
      list.push({from:{c:from.c,r:from.r},cell:{...cell},key:blocker.key,base,chance})
    }
    return list
  }
  return Object.freeze({check,directions});
})();


// HF46 reserves an 11 × 7 board. Smaller layouts use its first 3 or 5 rows.
function makeWolfGladeRules(Glade,Ground,Cover){
 const width=11, catalog=Glade.catalogFor('wolf-glade');
 function fromIndex(p,rows){
  Glade.unitScale(rows);
  if(!Number.isInteger(p)||p<0||p>=width*rows)throw new RangeError('Индекс вне поля');
  return {c:p%width,r:Math.floor(p/width)};
 }
 function toIndex(cell,rows){
  Glade.unitScale(rows);
  const {c,r}=cell||{};
  if(!Number.isInteger(c)||!Number.isInteger(r)||c<0||c>=width||r<0||r>=rows)
   throw new RangeError('Клетка вне поля');
  return c+r*width;
 }
 function tiles(p,rows,wide=false){
  const {c,r}=fromIndex(p,rows);
  return wide?[p,toIndex({c:c+1,r},rows)]:[p];
 }
 // Convert a generated layout, keeping the variant key for the glade renderer.
 // Spawn slots and combat resolution remain the responsibility of the host.
 function terrain(rows,objects){
  Glade.unitScale(rows);
  const ob={},props=[];
  for(let p=width*rows;p<width*7;p++)ob[p]='edge';
  for(const obj of objects){
   const {id,key,c:x,r:y,blocked}=obj,d=catalog[key];
   if(!d?.rows?.includes(rows))throw new RangeError('Недоступный объект '+key);
   toIndex(obj,rows);
   const [w,h]=Glade.dimensions(d.footprint),type=d.type==='oak'?'tree':d.type;
   const expected=Ground.place(catalog,key,x,y,id).blocked;
   if(!Array.isArray(blocked)||blocked.length!==expected.length||
      !expected.every(a=>blocked.some(b=>a.c===b?.c&&a.r===b.r)))
    throw new Error('Неверные клетки объекта '+key);
   for(const cell of expected){
    const p=toIndex(cell,rows);
    if(ob[p])throw new Error('Пересечение объектов');
    ob[p]=type;
   }
   props.push({id,key,type,x,y,w,h,cover:d.cover});
  }
  return {ob,props,high:{}};
 }
 return Object.freeze({version:Ground.version,Glade,Ground,Cover,fromIndex,toIndex,tiles,terrain});
}

const api=makeWolfGladeRules(Glade,Ground,Cover);
if(typeof module==='object' && module.exports)module.exports=api;
else globalThis.WolfGladeRules=api;
})();
