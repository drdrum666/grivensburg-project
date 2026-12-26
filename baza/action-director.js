/* Гривенсбург · Экшн. Режиссура одного подтверждённого события.
   Отрисовка не меняет запись участника, очередь, здоровье или исход атаки.
   Кадры XI заданы на шкале 24 к/с. Замедления уже входят в kit/motions.json. */
(function (g) {
'use strict';
let base = '', c, low = false, cloud, prayer;
const PI = Math.PI;
const art = Object.create(null), preload = new Map();
const list = (value, words) => words.split(' ').includes(value);
const emberCloud = (...args) => (cloud ||= prepareCloud())(...args);
const isPotion = id => id === 'potionhp' || id === 'potionmp';
const isBeast = u => list(u?.model, 'wolf direwolf rat ratKing');
const role = u => u?.model?.replace(/[FM]\d+$/, '') || u?.record?.cls || '';
const isWarrior = u => role(u) === 'warrior';
const isBolt = id => list(id, 'spark light lightcrit faith bolt boltcrit prieststaff priestcrit magwand magwandcrit');
const isPrayer = id => list(id, 'heal royal armor wisdom mana revive meditate');
const hotBall = id => list(id, 'fireball firecrit arcana');
const isFire = id => list(id, 'fireball firecrit arcana firebolt icebolt embers');
const isBow = id => list(id,'arrow bullseye split double shoot bonus');
const isVoice = id => list(id,'howl shout aggro');
const isMusic = id => list(id,'song chord dance riff taunt anthem fortune');
const behind = id => list(id,'shadow shadowcrit hamstring riven');
const slash = id => behind(id) || list(id,'normal crit power intercept stun exposed punch');
const badge = {
  spin:'card_spin', double:'card_double', split:'card_double', chord:'card_chord',
  hamstring:'card_hamstring', riven:'card_riven', mark:'card_mark', revive:'card_revive',
  guard:'guard_drow', intercept:'gaze', approach:'gaze'
};
const accessory = {potionhp:'potion_hp',potionmp:'potion_mp',firebolt:'fire_arrow',icebolt:'ice_arrow'};
const title = {spin:'Вихрь',aggro:'Агр',split:'Двойной выстрел',double:'Двойной выстрел',chord:'Аккорд',shadowcrit:'Удар из тени',firecrit:'Огненный шар',spark:'Молния'};
const showTitle = id => !!badge[id] || list(id, 'power aggro bonus second stun silence dance riff taunt anthem fortune fireball firecrit arcana firebolt icebolt armor wisdom heal royal meditate howl leap maul shout spark retreat');
function init(url) {
  if (base === url) return;
  base = url;
  preload.clear();
  for (const key of Object.keys(art)) delete art[key];
}
function image(key) {
  if (!key || !base || typeof Image === 'undefined') return;
  if (!preload.has(key)) {
    const path = base, im = new Image();
    preload.set(key,new Promise(done => {
      im.onload = () => { if (base === path && im.naturalWidth) art[key] = im; done() };
      im.onerror = () => { if (base === path) preload.delete(key); done() };
      im.src = path + 'effects/' + key + '.webp';
    }));
  }
  return preload.get(key);
}

// Длина, контакты, выпуск снаряда и подпись из комплекта поз XI.
const motions={
  normal: [78, [40], null, "Обычная атака"],
  power: [93, [47], null, "Усиленный удар"],
  intercept: [94, [44], null, "Перехват"],
  aggro: [83, [28], null, "Агр"],
  crit: [91, [45], null, "Критический удар"],
  spin: [112, [53, 57, 62, 67], null, "С размаха"],
  guard: [42, [25], null, "Глухая оборона"],
  second: [116, [44, 72], null, "Второе дыхание"],
  passive: [71, [36], null, "Непробиваемый"],
  stun: [92, [49], null, "Череполом"],
  enemy: [71, [36], null, "Удар врага"],
  hard: [79, [44], null, "Тяжёлый удар"],
  miss: [71, [36], null, "Уклонение"],
  partial: [71, [36], null, "Частичный блок"],
  potionhp: [75, [32], 18, "Зелье здоровья"],
  potionmp: [75, [32], 18, "Зелье маны"],
  shadow: [78, [43], null, "Удар из тени"],
  shadowcrit: [81, [46], null, "Удар из тени · крит"],
  exposed: [70, [35], null, "Открытый удар"],
  silence: [52, [20], null, "Без палева"],
  hamstring: [74, [41], null, "Подрезать сухожилие"],
  riven: [77, [36], null, "Рваная рана"],
  arrow: [67, [36], null, "Выстрел"],
  bullseye: [88, [55], null, "Критический выстрел"],
  mark: [66, [37], null, "Метка охотника"],
  double: [81, [33, 51], null, "Две стрелы в цель"],
  split: [81, [33, 51], null, "Две цели"],
  retreat: [55, [21], null, "Отойти без штрафа"],
  bonus: [78, [47], null, "Тактическое превосходство"],
  fireball: [102, [58], 39, "Огненный шар"],
  firecrit: [114, [66], 47, "Критический шар"],
  firebolt: [71, [35], 23, "Огненная стрела"],
  icebolt: [79, [35], 25, "Ледяная стрела"],
  arcana: [107, [62], 43, "Усиление Арканой"],
  embers: [60, [16], 0, "Горение"],
  meditate: [86, [43], 0, "Медитация"],
  spark: [71, [35], 23, "Искра · архив"],
  bolt: [71, [35], 23, "Заряд посоха"],
  boltcrit: [81, [45], 33, "Крит посохом"],
  magwand: [71, [35], 23, "Выстрел палочкой"],
  magwandcrit: [81, [45], 33, "Крит палочкой"],
  light: [76, [44], null, "Свет палочки"],
  lightcrit: [97, [50], null, "Крит светом"],
  heal: [102, [60], null, "Исцеляющий луч"],
  royal: [105, [58], null, "Царский подхил"],
  armor: [105, [63], null, "Божья защита"],
  wisdom: [105, [63], null, "Божья мудрость"],
  mana: [89, [51], null, "Вера в ману"],
  revive: [113, [63], null, "Воскрешение"],
  faith: [85, [45, 57], null, "Истинная вера"],
  prieststaff: [76, [44], null, "Свет посоха"],
  priestcrit: [97, [50], null, "Крит посохом"],
  song: [68, [33], null, "Музыкальная атака"],
  chord: [108, [73], null, "Критический аккорд"],
  dance: [110, [35], null, "Адский флекс"],
  riff: [118, [49, 64, 81], null, "Качевый риф"],
  taunt: [95, [53], null, "Колкая подъёбочка"],
  anthem: [111, [50, 66, 81], null, "Бодрящий фон"],
  fortune: [92, [54], null, "Госпожа Удача"],
  howl: [66, [26], null, "Вой"],
  leap: [94, [64], null, "Прыжок"],
  maul: [58, [28], null, "Терзание"],
  punch: [57, [30], null, "Удар"],
  shoot: [55, [32], null, "Выстрел"],
  brace: [32, [14], null, "Оборона"],
  shout: [63, [24], null, "Боевой крик"],
  death: [40, [8], null, ""],
  approach: [34, [17], null, "Перехват"],
  response: [33, [3], null, ""],
};

// Рисование из Тактики XI. Все функции получают время сцены от стримера.

const lerp=(a,b,t)=>a+(b-a)*t, clamp=(t,lo=0,hi=1)=>Math.min(hi,Math.max(lo,t)), ease=t=>t*t*(3-2*t),sat=(t,a,b)=>ease(clamp((t-a)/(b-a))), out=t=>1-(1-t)**3;
const rand=i=>{const n=Math.sin(i*741.13+61.3)*13753.1;return n-Math.floor(n)};
const make=(w,h)=>{const a=document.createElement('canvas');a.width=w;a.height=h;return a};
function path(points,col){c.beginPath();c.moveTo(...points[0]);for(let i=1;i<points.length;i++)c.lineTo(...points[i]);c.closePath();c.fillStyle=col;c.fill()}
function dab(x,y,w,h,color,angle=0){
 c.save();c.translate(x,y);c.rotate(angle);c.scale(w,h);
 let f=c.createRadialGradient(0,0,0,0,0,1);
 f.addColorStop(0,color);f.addColorStop(1,'#13080000');c.fillStyle=f;c.fillRect(-1,-1,2,2);c.restore()
}
function ray(x,y,a,l,w,col,tail=.22){
 let u=Math.cos(a),v=Math.sin(a);
 path([[x+u*l,y+v*l],[x+v*w,y-u*w],[x-u*l*tail,y-v*l*tail],[x-v*w*.68,y+u*w*.68]],col)
}
function gleam(x,y,level,size=1,tilt=.04){
 c.save();c.translate(x,y);c.scale(size,size);c.rotate(tilt);
 c.globalCompositeOperation='lighter';c.globalAlpha=level;
 dab(0,0,178,30,'#ee7513ab');dab(0,0,31,22,'#fff3aaf2');
 ray(0,0,0,153,2.8,'#fff1ab',1.05);ray(0,0,1.82,26,2.5,'#ffde8f',1.4);c.restore()
}

function dust(x,y,n,dir=1,k=1){
 if(n<0||n>18)return;
 c.save();c.translate(x,y);c.scale(dir*k,k);
 for(let j=0;j<52;j++){
  const t=clamp((n+rand(j+12)*2)/(6+10*rand(j+9)));
  if(t===1)continue;
  const u=rand(j+42),sx=rand(j+21),px=120*(rand(j+98)-.6)+out(t)*(-83-sx*342),py=-u*(90+352*sx)*t+188*t*t;
  c.globalAlpha=clamp((1-t)**1.4);
  if(j%3===0){
   c.globalCompositeOperation='screen';dab(px,py*.39,70+116*t,30+75*t,'#ffbb6433',-.12);
  }
  c.globalCompositeOperation='source-over';
  ray(px,py,6*u+2*t,2+8*sx,1+3*sx,j%4?'#f4c276':'#351d17',.5)
 }
 c.restore()
}
function sparks(x,y,n,dir=.36,scale=1,count=51){
 if(n<0||n>21)return;
 c.save();c.translate(x,y);c.scale(scale,scale);
 for(let i=0;i<count;i++){
  const s=i*197,t=clamp((n+rand(s+8)*1.4)/(5+11*rand(92+s)));
  if(t===1)continue;
  const a=dir+(rand(s+88)-.5)*(i%4?1.63:4.9)+(i%2?PI:0);
  const v=43+rand(s+32)**.7*366,p=out(t)*v;
  const u=p*Math.cos(a),w=p*Math.sin(a)+t*t*174;
  const theta=Math.atan2((1-t)**2*v*Math.sin(a)*3+t*348,(1-t)**2*v*Math.cos(a)*3);
  c.globalAlpha=clamp(1-t**1.3);c.globalCompositeOperation='lighter';
  ray(u,w,theta,(1-t)**3*(10+rand(s+412)*46)+1.5,(.7+rand(s+712)*2.1)*(1-.6*t),i%4?'#ff991f':'#fff3a2',.3);
  if(i%2===0)dab(u,w,27*(1-t)+5,9*(1-t)+3,'#ff680937',theta)
 }
 c.restore()
}

const range=(n,a,b,d,e)=>sat(n,a,b)-sat(n,d,e);

function ellipse(x,y,a,b,color,line=2){
 c.beginPath();c.ellipse(x,y,a,b,0,0,PI*2);c.strokeStyle=color;c.lineWidth=line;c.stroke()
}

function aura(x,y,r,hue,t){
 c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.68+.14*Math.cos(t*.11);
 dab(x,y,r,r*1.4,hue+'ab');
 for(let j=0;j<13;j++){
 let v=(rand(j+1)+t*.019)%1,u=x+r*.67*Math.cos(j*11+t*.027);
 ray(u,y+r*(.77-v*1.8),-1.464,3+5*rand(j+91),1.7,hue,.25)
 }
 c.restore()
}
function smoke(x,y,s,t,weight=.85){
 if(weight<=0)return;
 c.save();c.globalAlpha=weight;
 for(let i=0;i<(low?8:15);i++){
  const r=rand(i+132),q=(r+t*.021+22)%1,g=1-Math.abs(2*q-1);
  const u=x+Math.sin(i*4.2+t*.11)*s*(.14+.32*q),v=y-s*(.1+q*.76);
  c.globalAlpha=clamp(g*weight);
  dab(u,v,s*(.31+r*.13),s*.31,i%3===0?'#ae82ccc4':'#271835ed');
 }
 c.restore()
}
function arrow(x,y,angle,size=1,trail=false){
 c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size);
 if(trail){c.globalCompositeOperation='lighter';ray(-24,0,PI,237,4,'#fbd48992',.04);ray(-4,0,PI,175,1.6,'#fff1ba',.1)}
 c.fillStyle='#451e0c';c.fillRect(-141,-3,129,6);c.fillStyle='#f5c683';c.fillRect(-141,-2,128,2);
 path([[-144,-8],[-123,-6],[-113,0],[-123,6],[-144,8],[-136,0]],'#b4512f');
 path([[0,0],[-22,-6],[-18,0],[-22,6]],'#f4e4bc');c.restore()
}

function vortex(a,t,z,front){
 if(z<=.006)return;
 c.save();c.translate(a.x,a.y-a.h*.48);c.rotate(-.05);c.scale(a.h/315,a.h/315);c.globalAlpha=z;
 for(let i=0;i<(low?7:14);i++){
  let s=rand(i+2),radius=278+Math.cos(i*8)*47,base=t*.37+6.28*s;
  c.beginPath();let on=false;
  for(let j=0;j<=42;j++){
    let a=base-j*.054,v=Math.sin(a);
    if((v>=0)!==front){on=false;continue}
    const x=radius*Math.cos(a),y=v*radius*.284+(s-.49)*117+(i?7:12)*Math.cos(a*3);
    if(on)c.lineTo(x,y);else c.moveTo(x,y);on=true
  }
  c.strokeStyle=i<2?'#ffe39a':i%2?'#f97a32bd':'#fff0ceca';c.lineWidth=i===0?10:i===1?4.4:.84+rand(i+17)*3;c.stroke()
 }
 c.restore()
}

function meleeTrail(S,a,o,r,d,x,y){
 const h=o.h,heavy=r.crit||r.two||r.power;
 if(d< -3.6||d>10)return;
 if(S.bladeFinish&&o.id===S.finisher)return;
 const p=range(d,-3.6,.3,2,heavy?10:7),u=clamp((d+3.6)/7),tail=heavy?.93:.71;
 const arc=r.spin?.02:r.dagger?.1:r.axe?.18:.28;
 const twist=r.spin?0:r.dagger?-.05:r.angle+(u-.58)*.72;
 const w=(heavy?.037:.02)*(r.dual?.78:r.dagger?.56:1);
 c.save();c.translate(x,y);c.scale(r.dir*h,h);c.rotate(twist);c.globalAlpha=p;
 c.globalCompositeOperation='lighter';
 const colors=r.crit?['#ff482667','#fa672dc0','#ffe1ad','#fff8ee']:r.dagger?['#642ef240','#ad6bd988','#d8baff','#f8eeff']:['#527d993c','#7fbef989','#e7f1ff','#ffffff'];
 for(let [j,m] of [2.9,1.25,.46,.138].entries()){
  c.beginPath();c.moveTo(-tail,-arc);
  c.quadraticCurveTo(-tail*.145,arc*.68-w*m,tail*.56,arc*.15);
  c.quadraticCurveTo(-tail*.145,arc*.68+w*m,-tail,-arc);
  c.fillStyle=colors[j];c.fill()
 }
 c.restore()
}

function oldThinFlame(x,y,size,t,opacity=1,seed=0){
 c.save();c.translate(x,y);c.globalAlpha*=opacity;
 const lean=Math.sin(t*8+seed)*size*.28,high=size*(1.5+.28*Math.sin(t*13+seed));
 let gr=c.createLinearGradient(0,0,lean,-high);
 gr.addColorStop(0,'#fff1a2');gr.addColorStop(.2,'#ffbf3b');gr.addColorStop(.65,'#f9550a');gr.addColorStop(1,'#b4190000');
 c.fillStyle=gr;c.beginPath();c.moveTo(-size*.21,0);
 c.bezierCurveTo(-size*.58,-high*.5,lean+size*.5,-high*.58,lean,-high);
 c.bezierCurveTo(lean+size*.9,-high*.3,size*.5,-high*.2,size*.2,0);c.closePath();c.fill();
 c.fillStyle='#fff2a0';c.beginPath();c.moveTo(-size*.08,0);c.quadraticCurveTo(-size*.12,-high*.27,lean*.4,-high*.46);
 c.quadraticCurveTo(size*.24,-high*.2,size*.12,0);c.fill();c.restore()
}
// Procedural flame: swept streamers, broken circulating filaments and a breathing core.
// No particle history, so selecting a frame and replaying it produces identical results.
function flameSphere(x,y,r,t,angle=0,flying=true,energy=1){
 if(r<.2)return;
 const cs=Math.cos,sn=Math.sin,tau=PI*2;
 c.save();c.translate(x,y);c.rotate(angle);c.scale(r,r);
 c.globalCompositeOperation='lighter';dab(-.23,0,3.6,2.55,'#ff4f008b');dab(0,0,1.64,1.65,'#ff6305c0');
 c.globalCompositeOperation='source-over';
 if(flying){
  c.save(); c.globalAlpha*=.51;for(let i=0;i<(low?12:20);i++){
   const a=rand(i+39),u=(rand(i+148)+t*.058)%1,sign=i%2?1:-1,y=sign*(a*.82+.07),h=y*(.84+u*.43);
   const w=sn(u*PI)*(.042+rand(21+i)*.287),len=-(1.55+2.9*u+1.18*rand(541+i))*energy;
   const rise=.37*sn(4*i+t*.33),curl=.21*sn(6*i+.49*t),tip=h+rise+curl;
   const g=c.createLinearGradient(len,tip,-.15,0);g.addColorStop(0,i%4?'#f9380400':'#fa802c43');
   g.addColorStop(.37,a>.57?'#f33204b8':'#ff7609d9');g.addColorStop(.74,i%4?'#ff9921':'#e13201');g.addColorStop(1,'#fff091');
   c.fillStyle=g;c.beginPath();c.moveTo(.4,y*.79);
   c.bezierCurveTo(-.97,y-w,len*.53,h+rise-w,len*.83,tip-.23*sign);
   c.quadraticCurveTo(len*.78,tip+.03*sign,len,tip);
   c.bezierCurveTo(len*.48,h+rise+1.3*w,-.66,y+w,.4,.74*y);c.fill()
  }
  c.restore();for(let i=0;i<(low?17:44);i++){
   const u=(t*.061+rand(i+87))%1,q=rand(i+68)*2-1,b=1-u;
   const X=-u*(5.3+rand(i+616)*2)*energy,Y=q*(.7+u*1.52)+.08*sn(t*.47+i);
   ray(X,Y,.074*sn(i),.05+.36*b,.012+.028*b,i%3?'#ff6b11dd':'#ffe59b')
  }
 }
 // Volumetric shading in discrete bands. A dark orange rim separates the light from the ground.
 const g=c.createRadialGradient(-.28,.25,.018,0,0,1.09);
 for(let [f,col] of [[0,'#ffffee'],[.25,'#fff6ab'],[.54,'#ffad18'],[.73,'#ff6008'],[.94,'#e52f00'],[1,'#fa460092']])g.addColorStop(f,col);
 c.save();c.globalAlpha*=.57;c.fillStyle=g;c.beginPath();
 for(let i=0;i<=62;i++){
  const z=tau*i/62,b=1+.067*sn(5*z+t*.41)+.046*sn(9*z-t*.34)+.028*cs(19*z+t*.61);
  c.lineTo(b*cs(z),b*sn(z))
 }c.closePath();c.fill();
 // Turning concentric flames with broad shoulders and tapering hooks.
 for(let j=0;j<(low?14:25);j++){
   const u=(t*.025+rand(j+2))%1,a=t*(.101+.032*rand(88+j))+j*2.4+1.22*u;
   const out=j%4===0,rad=out?.79+.34*u:.164+.68*u;
   const w=(.061+.18*rand(453+j))*sn(PI*u)+.019,curl=out?.55:.20;
   c.save();c.rotate(a);c.scale(rad,rad);
   c.fillStyle=out?j%3?'#ff7010':'#d72900':j%5===2?'#ff6801':j%2?'#fff2a0':'#ffcd31';
   c.beginPath();c.moveTo(1-w,-.09);
   c.bezierCurveTo(1.2+w,.57,.62,1.07,.34-curl,1.02);
   c.quadraticCurveTo(.28,1.11,.65,1.05+curl*.42);
   c.bezierCurveTo(.29,1.1,-.23,1.17,-.55,.82);
   c.bezierCurveTo(.32,1.05,.95-2*w,.38,1-w,-.09);c.fill();c.restore()
 }
 c.globalCompositeOperation='lighter';
 c.restore();emberCloud(t,flying,energy);c.globalCompositeOperation="lighter";dab(0,.09,.90,.78,"#ffb9227a");dab(-.05,.06,.46,.44,"#ffcd547e");
 for(let i=0;i<13;i++){
  const a=2.4*i+.077*t,r=1.02+((rand(456+i)+t*.032)%1)*.53;
  ray(cs(a)*r,sn(a)*r,a+1.87,.04+.084*rand(i+60),.018,i%3?'#ff8135bf':'#ffeb93')
 }
 c.restore()
}

function pyroAction(S,units,t,behind=false){
 const a=units[S.i],b=units[S.j],id=S.id,d=t-S.hit,p=t-S.meta.release;
 const ice=id==='icebolt',big=hotBall(id),tick=id==='embers',miss=S.outcome==='miss',blocked=S.outcome==='block',heavy=S.crit||S.lethal;
 const scale=a.h/270,flyOut=big&&((S.lethal&&S.crit)||miss);
 if(behind&&(!flyOut||d<0||d>17))return;
 let [cx,cy]=b.box.chest;

 if(!tick){
  const {start:[ox,oy],end:[ex,ey],arc}=S.flight;
  const dx=ex-ox,dy=ey-oy,span=S.hit-S.meta.release,dist=Math.hypot(dx,dy);
  const rad=a.h*(heavy?.222:.171)*(id==='arcana'?1.15:1);
  if(p<0&&!behind){
   const u=sat(t,1,S.meta.release-2);
   const one=gearHand(a,true),two=gearTip(a);
   const [x,y]=two;
   if(id==='arcana')for(let v of [one,gearHand(a,false)])aura(...v,a.h*.22,'#448bff',t);
   if(u>.012){
    c.save();c.globalCompositeOperation='lighter';dab(x,y,80*u*scale,90*u*scale,ice?'#75e7ff':'#fa6307');c.restore();
    if(big){
     let r=rad*(.12+.69*u)*(1+.054*Math.cos(t*.64));flameSphere(x,y,r,t,0,false);
     for(let i=0;i<4;i++){let theta=t*.13+i*PI*.5;oldThinFlame(x+Math.cos(theta)*1.25*r,y+Math.sin(theta)*1.19*r,r*.42,t/24,.78,i)}
    }else gleam(x,y,u,.4,-.2)
   }
  }else if((p>=0&&d<0&&!behind)||behind){
   let q=p/span,u=big?d>0?1+(d/span)*1.64:.3*q+.7*q*q:q;
   const x=ox+dx*u,y=oy+dy*u-arc*Math.sin(PI*u),ang=Math.atan2(dy-arc*PI*Math.cos(u*PI),dx);
   // Let the drawn arrow and flame trail emerge from the caster's focus.
   // Otherwise a full-length tail flashes behind the hand on release.
   const traveled=Math.hypot(x-ox,y-oy);
   if(big){
    c.save();if(d>=0)c.globalAlpha=1-sat(d,5,16);
    const r=rad*(.86+.14*clamp(u))*(1-.53*sat(d,0,16));
    const tail=Math.min(1,.59+dist/2200,.36+traveled/(5.6*r));
    flameSphere(x,y,r,t,ang,traveled>r*.44,tail);
    c.globalCompositeOperation='lighter';dab(x,y,2.52*r,1.99*r,'#ff661841');
    c.restore()
   }else{
    let im=art[ice?'ice_arrow':'fire_arrow'],len=Math.min(traveled,(ice?1.05:.9)*a.h*(heavy?.96:.79));
    if(!im){
      c.save();c.globalCompositeOperation='lighter';dab(x,y,31,31,ice?'#aaffff':'#ffba42');
      ray(x,y,ang+PI,len,5,ice?'#88ccff':'#ff8815');ray(x,y,ang+PI,len*.8,2,'#fff8dd');c.restore();return
    }
    let h=im.height*len/im.width;
    c.save();c.translate(x,y);c.rotate(ang);
    c.globalCompositeOperation='lighter';
    dab(-len*.51,0,len*.88,len*.27,ice?'#59b8ff83':'#ff620c89');
    for(let j=0;j<(low?11:30);j++){
     const v=rand(j*12+531),rx=-Math.min(len*1.45,traveled)*(.32+v*.68),ry=(rand(j+161)-.5)*len*.35;
     ray(rx,ry,PI+.22*Math.cos(j+t*.27),2+12*rand(87+j),.9+rand(j+831)*1.7,ice?'#a5e3ff':'#ff8013')
    }
    c.globalCompositeOperation='source-over';c.rotate(-(ice?168.3:166.7)*PI/180);
    c.drawImage(im,-len*(ice?.024:.023),-h*(ice?.729:.741),len,h);c.restore()
   }
   if(!behind&&p<4){
     c.save();c.globalAlpha=1-sat(p,0,4);c.globalCompositeOperation='lighter';
     const r=scale*(big?31:22);dab(ox,oy,r,r,ice?'#a5e3ff':'#ffd28d');
     dab(ox,oy,r*.42,r*.42,'#fff8d8');c.restore()
   }
  }
 }
 if(behind||d<0)return;

 if(miss||blocked)return;
 elementalBurst(cx,cy,d,b.h*(tick?.27:heavy?.65:.46),ice,heavy)
}
function elementalBurst(x,y,d,r,ice,heavy){
 if(d<0||d>26)return;
 const q=sat(d,0,17),u=clamp(d/25);
 c.save();c.translate(x,y);c.globalCompositeOperation='lighter';c.globalAlpha=1-sat(d,1,12);
 dab(0,0,r*1.27,r*1.2,ice?'#7bd6ff':'#ff6212');
 c.lineWidth=(heavy?7:4)*(1-q)+.08;c.strokeStyle=ice?'#aae8ff':'#ffe08f';
 c.beginPath();c.arc(0,0,r*(.2+q*.65),0,2*PI);c.stroke();
 for(let i=0;i<(low?8:16);i++){
  const a=rand(i+57)*2*PI;
  ray(0,0,a,r*(.23+.83*rand(i+439))*(.58+.83*q),6.9-6*q,ice?'#c2eeff':'#ffc358',.13)
 }
 c.globalAlpha=1-sat(d,4,25);
 for(let i=0;i<(low?20:heavy?61:40);i++){
  const a=rand(i+6)*PI*2,vel=rand(i+103)*1.05+.35;
  const span=r*vel*(.15+out(u)*.83),xx=Math.cos(a)*span,yy=Math.sin(a)*span+r*(1.22*u*u-u*.98);
  if(i%6===1)dab(xx,yy,11,9,ice?'#a9ddff82':'#ff641db3');
  ray(xx,yy,a+d*.04,2+rand(i+31)*(ice?13:7),ice?3.2:1.6,i%3?'#ffeac7':ice?'#74c8ff':'#ff6f0c',ice?.7:.16)
 }
 c.restore()
}

function prepareCloud(){
 let field;
 const v=new Float32Array(65536);
 for(let i=0;i<v.length;i++)v[i]=rand(i*91+71);
 function noise(x,y){
  const i=Math.floor(x),j=Math.floor(y),u=ease(x-i),w=ease(y-j),iy=(j&255)*256,iy1=((j+1)&255)*256,ix=i&255,ix1=(i+1)&255;
  return lerp(lerp(v[iy+ix],v[iy+ix1],u),lerp(v[iy1+ix],v[iy1+ix1],u),w)
 }
 const ramp=[[70,10,14,0],[143,22,11,45],[191,25,4,176],[244,45,6,255],[255,102,11,255],[255,161,17,255],[255,209,65,255],[255,244,139,255],[255,252,210,255],[255,255,243,255]];
 const palette=new Uint8ClampedArray(256*4);
 for(let i=0;i<256;i++){
  let u=i*8.999/255,j=Math.floor(u);
  for(let k=0;k<4;k++)palette[i*4+k]=lerp(ramp[j][k],ramp[j+1][k],u-j)
 }
 return function(t,fly,energy){
  let width=low?140:236,height=low?76:126;
  if(!field||field.width!==width){
   field=make(width,height);field.g=field.getContext('2d');field.buf=field.g.createImageData(width,height)
  }
  const data=field.buf.data,stretch=fly?4.75*energy:1.68,sz=stretch+1.65;
  let index=0;
  const s=Math.sin(t*.118),co=Math.cos(t*.118);
  for(let j=0;j<height;j++)for(let i=0;i<width;i++,index+=4){
   const x=i*sz/width-stretch,y=(j/height-.5)*3.45,dist=Math.sqrt(x*x+y*y);
   if((!fly||x>0)&&dist>1.49){data[index+3]=0;continue}
   const power=fly?clamp((-x+.08)*1.07):0;
   const px=lerp(x*co-y*s,x*.64+t*.24,power),py=lerp(y*co+x*s,y*1.75,power);
   let a=noise(4+px*2.03+t*.054,67+py*2.13);
   const f=px*1.89+(a-.5)*.85+t*.045,g=py*2.02+(a-.5)*.9;
   const b=noise(f*2.58,g*2.58+t*.097);
   const m=noise(f*5.61+b,g*5.61-t*.041);
   let h=(a-.5)*.56+(b-.5)*.36+(m-.5)*.18;
   let flow=(1-.83*dist)+h*.87;
   if(fly&&x<0){
    let dx=-x/stretch;
    let tail=.64*(1-dx)-Math.abs(y+.185*Math.sin(x*2.14+t*.17)*dx)*.54+h*.86;
    flow=Math.max(flow,tail-.06*dx);
    flow*=clamp((1-dx)*6.4)
   }
   let color=((clamp(flow)*255)|0)*4;
   data[index]=palette[color];data[index+1]=palette[color+1];data[index+2]=palette[color+2];data[index+3]=palette[color+3]
  }
  field.g.putImageData(field.buf,0,0);c.drawImage(field,-stretch,-1.725,sz,3.45)
 }
}

function stockPotion(o,m,frame){
 const S={effect:m==='potionmp'?'mp':'hp',neckX:0,neckY:0,numbers:false},IM={[S.effect]:art[m==='potionmp'?'potion_mp':'potion_hp']};
 if(!IM[S.effect])return;
 const TAU=PI*2,card={x:0,y:0,w:0,h:0},ctx=c,rgba=(s,a)=>'rgba('+s+','+clamp(a)+')';
 const ease=x=>sat(x,0,1),out=x=>1-(1-clamp(x))**3;
 const dot=(x,y,r,col)=>{c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()};
 const star=(x,y,r,color,a)=>{c.save();c.globalAlpha=a;ray(x,y,0,r*2,.9,color,1);ray(x,y,PI*.5,r*2,.9,color,1);c.restore()};
 const glow=(x,y,r,col,a,w=1,h=1)=>dab(x,y,r*w,r*h,rgba(col,a));
function potionEffect(t){const mana=S.effect==='mp',col=mana?'48,177,255':'240,45,90',bright=mana?'#c9f9ff':'#ffdae7';const nx=card.x+card.w*S.neckX,ny=card.y+card.h*S.neckY;
const intro=out(t/.38),tilt=ease((t-.38)/.42),fade=1-ease((t-2.20)/.65),ang=tilt*2.02;
const bx=nx-38,by=ny-123+(1-intro)*-19,h=152*.70,w=h*IM[S.effect].width/IM[S.effect].height,scale=.8+.2*intro;
const mouthLocal={x:0,y:-h*.273};const mx=bx-Math.sin(ang)*mouthLocal.y*scale,my=by+Math.cos(ang)*mouthLocal.y*scale;
const flow=clamp((t-.72)/.18)*(1-ease((t-1.98)/.20));
if(t>.74&&t<2.85){const arrival=clamp((t-.74)/.31);const ex=lerp(mx,nx,arrival),ey=lerp(my,ny,arrival);ctx.save();ctx.lineCap='round';const gradient=ctx.createLinearGradient(mx,my,nx,ny+4);gradient.addColorStop(0,rgba(col,.92*flow));gradient.addColorStop(.6,rgba(col,.78*flow));gradient.addColorStop(.87,rgba(col,.18*flow));gradient.addColorStop(1,rgba(col,0));ctx.strokeStyle=gradient;ctx.lineWidth=7.6;ctx.shadowColor=rgba(col,.5);ctx.shadowBlur=9;ctx.beginPath();ctx.moveTo(mx,my);ctx.bezierCurveTo(mx+6,my+26,ex-11,ey-32,ex,ey);ctx.stroke();ctx.shadowBlur=0;ctx.lineWidth=1.9;const gg=ctx.createLinearGradient(mx,my,nx,ny);gg.addColorStop(0,rgba(mana?'220,255,255':'255,205,219',flow*.95));gg.addColorStop(.75,rgba(mana?'160,237,255':'255,158,193',flow*.4));gg.addColorStop(1,'#fff0');ctx.strokeStyle=gg;ctx.stroke();ctx.restore()}
for(let i=0;i<64;i++){const born=.73+i*.023,age=t-born,dur=.32+rand(i+53)*.09;if(age<0||age>dur||born>2.18)continue;const p=age/dur,x=lerp(mx,nx,p)+(Math.sin(p*8+i)*2+rand(i)*4-2)*p,y=lerp(my,ny,p*p*.6+p*.4);const a=Math.pow(1-p,1.0)*.95;dot(x,y,(2+rand(i+1)*2.2)*(1-p*.5),rgba(col,a));if(i%4===0)star(x+3,y-1,2.5,bright,a)}
const vapour=clamp((t-1.02)/.22)*(1-ease((t-2.42)/.66));if(vapour>0){ctx.save();ctx.globalCompositeOperation='screen';glow(nx,ny+3,52,col,.25*vapour,1,.48);for(let i=0;i<28;i++){const birth=1.00+i*.047,age=t-birth,dur=.65+rand(i+99)*.25;if(age<0||age>dur)continue;const p=age/dur,side=rand(i+402)*2-1,x=nx+side*38*Math.sin(p*Math.PI*.6),y=ny+5-p*(7+rand(i+220)*11)+Math.sin(i)*3;const a=Math.sin(Math.PI*p)*.19;glow(x,y,9+15*p,col,a,1.6,.55);if(i%3===0)star(x,y,1.8+rand(i)*2,bright,Math.sin(Math.PI*p)*.8)}ctx.restore()}
if(t<3&&intro>0){ctx.save();ctx.translate(bx,by);ctx.rotate(ang);ctx.scale(scale,scale);ctx.globalAlpha=intro*fade;ctx.shadowColor=rgba(col,.35);ctx.shadowBlur=14;const im=IM[S.effect];if(t<.35)ctx.drawImage(im,-w/2,-h/2,w,h);else{const cut=.222,sy=im.height*cut;ctx.drawImage(im,0,sy,im.width,im.height-sy,-w/2,-h/2+h*cut,w,h*(1-cut));ctx.shadowBlur=0;ctx.fillStyle=mana?'#143846':'#452331';ctx.beginPath();ctx.ellipse(0,-h*.274,w*.17,h*.011,0,0,TAU);ctx.fill();ctx.strokeStyle='#b6e8f8';ctx.lineWidth=1;ctx.stroke()}ctx.restore();
if(t>.35&&t<.88){const p=clamp((t-.35)/.53);ctx.save();ctx.translate(bx-14-p*46,by-53*.70-p*44);ctx.rotate(-p*2);ctx.globalAlpha=1-p;ctx.drawImage(im,im.width*.345,im.height*.087,im.width*.31,im.height*.156,-w*.155,-h*.078,w*.31,h*.156);ctx.restore()}
if(t>2.18)for(let i=0;i<15;i++){const p=clamp((t-2.18-rand(i)*.16)/.72);if(p<=0||p>=1)continue;glow(bx+(rand(i+432)-.5)*70+p*17,by+(rand(i+72)-.5)*65-p*22,9+p*14,col,Math.sin(p*Math.PI)*.1)}}
}
 c.save();c.translate(o.box.eye[0]+o.dir*.06*o.h,o.box.eye[1]+.063*o.h);c.scale(-o.dir*o.h/495,o.h/495);
 potionEffect(frame/24);c.restore()
}

function archiveBolt(S,units,t){
 if(S.id!=='spark'||t<0)return;
 const a=units[S.i],b=units[S.j],age=t-S.meta.release,d=t-S.hit,crit=S.crit;
 const miss=S.outcome==='miss',block=S.outcome==='block',partial=S.outcome==='partial';
 const k=a.h/280,force=k*(crit?1.33:1),frame=Math.floor(t*.87);
 const p=gearTip(a);
 if(age< -13||d>16)return;
 c.save();c.globalCompositeOperation='lighter';c.lineCap='round';c.lineJoin='round';
 function corona(x,y,amp){
  c.save();c.globalAlpha*=amp;
  dab(x,y,26*force,26*force,'#fff096');dab(x,y,9*force,9*force,'#ffffff');
  c.strokeStyle='rgba(255,245,190,.9)';c.lineWidth=1.4*force;
  for(let i=0;i<3;i++){
   const seed=frame*100+16*i,angle=rand(seed)*2*PI;
   c.beginPath();c.moveTo(x,y);let px=x,py=y;
   for(let j=0;j<4;j++){
    const n=seed+1+j*3,inc=angle+(rand(n)-.5)*1.6;
    px+=Math.cos(inc)*(5+6*rand(n+1))*force;py+=Math.sin(inc)*(5+6*rand(n+2))*force;c.lineTo(px,py)
   }
   c.stroke()
  }
  c.restore()
 }
 if(age<=5)corona(...p,range(age,-13,-1,.1,5));
 if(age>=0){
  const [sx,sy]=S.start;
  const [gx,gy]=S.end;
  const delta=S.hit-S.meta.release,u=age/delta,dx=gx-sx-(block||partial?Math.sign(gx-sx)*b.h*.16:0),dy=gy-sy-(miss?.43*b.h:0);
  const point=z=>[sx+dx*z,sy+dy*z-20*k*Math.sin(PI*z)];
  const end=miss?1.21:1;
  if(u<=end)corona(...point(u),1);
  for(let j=0;j<(low?26:42);j++){
   const z=j/(low?26:42)*end,life=(u-z)*delta/6;if(life<0||life>=1)continue;
   const [x,y]=point(z),r=(5+4*rand(j))*force;
   c.globalAlpha=(1-life)*.89;dab(x,y,r,r,'#ffe68c');
   if(rand(j+41)<.7){
    const ax=(rand(j+88)-.5)*80*k,ay=(rand(j+127)-.5)*80*k;
    ray(x+ax*life,y+ay*life,Math.atan2(ay,ax),6*force,1,'#fffac8')
   }
  }
  if(u>=end){
   const [x,y]=point(end),sec=(u-end)*delta/24;
   c.globalAlpha=1-clamp(sec/.22);dab(x,y,46*force,46*force,'#fff0c8');
   for(let j=0;j<26;j++){
    const progress=sec/(.25+.25*rand(20+j));if(progress>=1)continue;
    const angle=rand(j+200)*PI*2,speed=(.3+.7*rand(j+301))*380*force;
    const vx=speed*Math.cos(angle),vy=speed*Math.sin(angle),drag=(1-Math.exp(-2*sec))*.5;
    c.globalAlpha=1-progress;ray(x+vx*drag,y+vy*drag+350*sec*sec,Math.atan2(vy+700*sec,vx),12*force*(1-progress),(.9+rand(j+83))*force,'#fff5aa',.64)
   }
   if(!block&&!miss&&sec<.5){
    c.globalAlpha=1-sat(sec,.34,.5);
    c.strokeStyle='rgba(255,250,200,.9)';c.lineWidth=1.3*force;
    for(let i=0;i<2;i++){
     const n=frame*31+12*i;
     let px=b.x+(rand(n)-.5)*b.h*.32,py=b.y-b.h*(.17+.69*rand(n+1));
     c.beginPath();c.moveTo(px,py);
     for(let j=0;j<5;j++){
      px+=(rand(n+2+j*2)-.5)*28*force;py+=(rand(n+3+j*2)-.5)*28*force;c.lineTo(px,py)
     }
     c.stroke()
    }
   }
  }
 }
 c.restore()
}

function preparePrayer(){
let ctx, DPR=1;
const state={spell:'beam',target:'target',t:0},rects={};
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),mix=(a,b,p)=>a+(b-a)*p;
const smooth=v=>{v=clamp(v);return v*v*(3-2*v);},TAU=Math.PI*2;
const rnd=n=>{const k=Math.sin(n*127.1+311.7)*43758.5453123;return k-Math.floor(k);};
const rgba=(c,a=1)=>`rgba(${c[0]},${c[1]},${c[2]},${clamp(a)})`;
const glows=new Map();
const SPELLS={beam:{charge:1,travel:.28,hold:.75,fade:.32,total:4.4,heal:18,color:[127,245,137]},
 royal:{charge:2,travel:.38,hold:1,fade:.5,total:5.8,heal:45,color:[255,222,141]},
 revive:{charge:3,travel:.42,hold:1.6,fade:.45,total:6.3,heal:50,color:[255,231,167]}};
function glow(c){const key=c.join(',');if(glows.has(key))return glows.get(key);
 const im=document.createElement('canvas');im.width=im.height=128;const x=im.getContext('2d'),g=x.createRadialGradient(64,64,0,64,64,64);
 g.addColorStop(0,rgba(c,.94));g.addColorStop(.19,rgba(c,.66));g.addColorStop(.5,rgba(c,.19));g.addColorStop(1,rgba(c,0));
 x.fillStyle=g;x.fillRect(0,0,128,128);glows.set(key,im);return im;}
function halo(x,y,r,c,alpha=1){if(r<=0||alpha<=0)return;ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=clamp(alpha);ctx.drawImage(glow(c),x-r,y-r,r*2,r*2);ctx.restore();}
function line(points,color,width,alpha=1){if(!points.length||width<=0||alpha<=0)return;ctx.save();ctx.globalAlpha=clamp(alpha);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();ctx.restore();}
function star(x,y,r,alpha=1){ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=clamp(alpha);ctx.fillStyle='#fff8d4';ctx.beginPath();ctx.moveTo(x,y-r);ctx.quadraticCurveTo(x+r*.13,y-r*.13,x+r*.58,y);ctx.quadraticCurveTo(x+r*.13,y+r*.13,x,y+r);ctx.quadraticCurveTo(x-r*.13,y+r*.13,x-r*.58,y);ctx.quadraticCurveTo(x-r*.13,y-r*.13,x,y-r);ctx.fill();ctx.restore();}
function leaf(x,y,size,angle,alpha=1){ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.globalAlpha=clamp(alpha);ctx.fillStyle='#a2ec71';ctx.strokeStyle='#e4ffba';ctx.lineWidth=Math.max(.5,size*.1);ctx.beginPath();ctx.moveTo(-size,0);ctx.quadraticCurveTo(-size*.15,-size*.9,size,0);ctx.quadraticCurveTo(-size*.15,size*.62,-size,0);ctx.fill();ctx.beginPath();ctx.moveTo(-size*.6,0);ctx.lineTo(size*.75,0);ctx.stroke();ctx.restore();}
 const beamLayer=document.createElement('canvas'),beamCtx=beamLayer.getContext('2d');
 const ribbonLayer=document.createElement('canvas'),ribbonCtx=ribbonLayer.getContext('2d');
function timings(){const s=SPELLS[state.spell],release=s.charge,arrival=release+s.travel,land=arrival+(state.spell==='revive'?.2:0);return{release,arrival,land,end:arrival+s.hold+s.fade,total:s.total};}
function charge(p){const s=SPELLS[state.spell],time=state.t;if(time<0||time>s.charge+.25)return;const progress=clamp(time/s.charge),fade=1-smooth((time-s.charge)/.25),w=rects.priest.w,royal=state.spell==='royal',r=w*(royal?.035+.105*progress:.024+.05*progress),pulse=1+.065*Math.sin(time*9);
 halo(p.tip.x,p.tip.y,r*3.2,[255,214,123],fade*(.22+.33*progress));halo(p.tip.x,p.tip.y,r*pulse,s.color,fade);halo(p.tip.x,p.tip.y,r*.39,[255,255,231],fade*progress);
 ctx.save();ctx.globalCompositeOperation='lighter';
 for(let j=0;j<(royal?3:2);j++){const pts=[];for(let i=0;i<=58;i++){const a=i/58*TAU,rad=r*(1.1+j*.28),spin=time*(j%2?-.8:1.1);pts.push({x:p.tip.x+Math.cos(a+spin)*rad,y:p.tip.y+Math.sin(a+spin)*rad*.48+Math.cos(a)*rad*.18});}
  line(pts,j%2?'#fff8d0':'#ffd177',Math.max(.6,w*.006),fade*(.25+.5*progress));}
 for(let i=0;i<(royal?18:10);i++){const u=(time*(royal?.8:1.2)+rnd(i+4))%1,a=rnd(i+72)*TAU+time*.6,rr=w*(.32*(1-u)+.022),x=p.tip.x+Math.cos(a)*rr,y=p.tip.y+Math.sin(a)*rr*.77;
  halo(x,y,w*.016,[255,227,163],Math.sin(u*Math.PI)*fade*.65*progress);}
 ctx.restore();
 if(!royal)for(let i=0;i<3;i++){const a=time*1.9+i*TAU/3;leaf(p.tip.x+Math.cos(a)*r*1.65,p.tip.y+Math.sin(a)*r*.7,w*.017,a,fade*progress*.75);}
}
function ring(x,y,r,age,life,color,width,ellipse=1){if(age<0||age>life)return;const p=clamp(age/life);ctx.save();ctx.globalCompositeOperation='lighter';ctx.strokeStyle=rgba(color,(1-p)*.8);ctx.lineWidth=width*(1-p*.6);ctx.beginPath();ctx.ellipse(x,y,r*(.2+.8*p),r*(.2+.8*p)*ellipse,0,0,TAU);ctx.stroke();ctx.restore();}
function healingArrival(){const tm=timings(),age=state.t-tm.arrival;if(age<0||age>2.5)return;const royal=state.spell==='royal',r=rects[state.target],s=SPELLS[state.spell],fade=smooth(age/.12)*(1-smooth((age-1.05)/1.3));
 halo(r.cx,r.y+r.h*.48,r.w*(royal?.85:.58),s.color,fade*(royal?.42:.25));

 // A soft vertical wash replaces the rectangular surface of a card.
 ctx.save();ctx.translate(r.cx,r.y+r.h*.66);ctx.scale(.7,1.24);
 halo(0,0,r.w*.69,s.color,fade*(royal?.37:.28));ctx.restore();
 ring(r.cx,r.y+r.h*.5,r.w*.57,age,.85,s.color,royal?3:2);if(royal)ring(r.cx,r.y+r.h*.85,r.w*.67,age-.18,1.05,[255,241,192],2,.25);
 for(let i=0;i<(royal?25:13);i++){const delay=rnd(i+190)*.6,a=age-delay,life=1.2+rnd(i+26)*.7;if(a<0||a>life)continue;const u=a/life,x=r.x+r.w*(.1+.8*rnd(i+910))+Math.sin(u*4+i)*r.w*.04,y=r.y+r.h*(.87-u*.65),alpha=Math.sin(u*Math.PI)*.8;
  if(!royal&&i%2===0)leaf(x,y,r.w*(.017+.006*rnd(i)),i+u*1.6,alpha);else{halo(x,y,r.w*(royal?.025:.018),s.color,alpha*.65);if(royal&&i%3===0)star(x,y,r.w*.022,alpha);}}
 // Число лечения выводит production impact: только фактически восстановленное HP.
}

 function softRibbon(points,width,alpha=1){
  if(alpha<=0||points.length<2)return;
  // Blur only the ribbon's padded bounds. Filtering each stroke on the whole
  // scene makes the resurrection palms prohibitively expensive in software
  // Canvas (including some embedded/mobile browsers). Keep the same three
  // strokes, colours, alpha and blur radii; composite their small raster once.
  const pad=Math.ceil(width*4+2),x=Math.floor(Math.min(...points.map(p=>p.x))-pad),y=Math.floor(Math.min(...points.map(p=>p.y))-pad);
  const w=Math.ceil(Math.max(...points.map(p=>p.x))+pad-x),h=Math.ceil(Math.max(...points.map(p=>p.y))+pad-y);
  const pw=Math.max(1,Math.ceil(w*DPR)),ph=Math.max(1,Math.ceil(h*DPR));
  if(ribbonLayer.width<pw)ribbonLayer.width=2**Math.ceil(Math.log2(pw));
  if(ribbonLayer.height<ph)ribbonLayer.height=2**Math.ceil(Math.log2(ph));
  const b=ribbonCtx;b.setTransform(1,0,0,1,0,0);b.clearRect(0,0,ribbonLayer.width,ribbonLayer.height);
  b.setTransform(DPR,0,0,DPR,-x*DPR,-y*DPR);b.globalCompositeOperation='lighter';b.lineCap='round';b.lineJoin='round';
  for(const [blur,color,stroke,opacity]of [[Math.max(.6,width*.52),'#eeb954',width*2.1,.24],[Math.max(.45,width*.21),'#ffe6a8',width,.53],[Math.max(.35,width*.12),'#fff8d8',width*.48,.48]]){
   if(!low)b.filter='blur('+(blur*DPR)+'px)';b.strokeStyle=color;b.lineWidth=stroke;b.globalAlpha=opacity*(low?.75:1);b.beginPath();
   points.forEach((p,i)=>i?b.lineTo(p.x,p.y):b.moveTo(p.x,p.y));b.stroke();
  }
  b.filter='none';b.globalAlpha=1;
  ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=clamp(alpha);ctx.drawImage(ribbonLayer,0,0,pw,ph,x,y,w,h);ctx.restore();
 }
 function receivingMist(head,angle,age,alpha,royal,w){
  if(alpha<=0||age<0)return;const spread=smooth(age/.22),c=royal?[255,224,160]:[160,241,149];
  for(let i=0;i<(low?10:19);i++){
   const u=(age*(.43+.12*rnd(i+1))+rnd(i+46))%1,side=i%2?1:-1;
   const outward=w*(.025+u*.23)*spread,across=side*w*(.025+u*.31)*spread*(.5+.5*rnd(i+8));
   const x=head.x+Math.cos(angle)*outward-Math.sin(angle)*across;
   const y=head.y+Math.sin(angle)*outward+Math.cos(angle)*across-w*u*.07;
   const r=w*(.045+u*.07)*(royal?1.15:.9),a=alpha*Math.sin(u*Math.PI)*.14;
   ctx.save();ctx.translate(x,y);ctx.rotate(angle+side*.65);ctx.scale(1.5,.72);
   halo(0,0,r,c,a);halo(-r*.27,0,r*.7,[255,231,169],a*.5);ctx.restore();
  }
 }
 function drawBeam(p){
  const s=SPELLS[state.spell],tm=timings(),age=state.t-tm.release;if(age<0||state.t>tm.end)return;
  const royal=state.spell==='royal',end=aim(),dx=end.x-p.tip.x,dy=end.y-p.tip.y,len=Math.hypot(dx,dy),angle=Math.atan2(dy,dx),front=clamp(age/s.travel);
  const fade=1-smooth((state.t-(tm.arrival+s.hold))/s.fade),w=rects.priest.w,bw=w*(royal?.09:.033),extent=len*smooth(front),pad=w*.32;
  if(extent<.01)return;
  const fw=Math.ceil((len+pad*2)*DPR),fh=Math.ceil(w*.85*DPR);
  if(beamLayer.width<fw)beamLayer.width=Math.ceil(fw/128)*128;if(beamLayer.height<fh)beamLayer.height=Math.ceil(fh/64)*64;
  const b=beamCtx;b.setTransform(DPR,0,0,DPR,0,0);b.clearRect(0,0,fw/DPR,fh/DPR);b.translate(pad,fh/DPR/2);b.globalCompositeOperation='lighter';
  function ribbon(width,c,alpha){const g=b.createLinearGradient(0,-width/2,0,width/2);g.addColorStop(0,rgba(c,0));g.addColorStop(.35,rgba(c,.42*alpha));g.addColorStop(.5,rgba(c,alpha));g.addColorStop(.65,rgba(c,.42*alpha));g.addColorStop(1,rgba(c,0));b.fillStyle=g;b.fillRect(0,-width/2,extent,width);}
  ribbon(bw*(royal?5:8),royal?[255,218,132]:[85,248,143],royal?.23:.25);ribbon(bw*2.6,s.color,.6);ribbon(bw,royal?[255,249,211]:[14,220,99],.98);ribbon(bw*(royal?.22:.13),royal?[255,255,236]:[194,255,184],royal?.92:.6);
  // Continue into a widening, faint fan before applying the spatial fade.
  const softLength=Math.min(extent*.7,w*.34),softStart=extent-softLength;
  b.lineCap='round';b.lineWidth=w*(royal?.009:.0055);
  for(let j=0;j<4;j++){
   b.strokeStyle=j%2?'#fff4c6':royal?'#f5d47b':'#8bff93';b.globalAlpha=j<2?.6:.2;b.beginPath();
   for(let k=0;k<=64;k++){const u=k/64,x=extent*u,fan=smooth((x-softStart)/Math.max(1,softLength)),a=x/Math.max(w,1)*TAU*1.7-state.t*4+j*Math.PI;
    const y=Math.sin(a)*bw*(royal?.8:1.65)*(1+fan*2)+(j-1.5)*w*.1*fan;
    k?b.lineTo(x,y):b.moveTo(x,y);
   }b.stroke();
  }
  b.globalAlpha=1;b.globalCompositeOperation='destination-in';
  const mask=b.createLinearGradient(0,0,extent,0);mask.addColorStop(0,'white');mask.addColorStop(clamp(softStart/extent,.01,.96),'white');mask.addColorStop(1,'transparent');b.fillStyle=mask;b.fillRect(-pad,-fh/DPR/2,fw/DPR,fh/DPR);
  ctx.save();ctx.translate(p.tip.x,p.tip.y);ctx.rotate(angle);ctx.globalAlpha=fade;ctx.globalCompositeOperation=royal?'lighter':'source-over';ctx.drawImage(beamLayer,0,0,fw,fh,-pad,-fh/DPR/2,fw/DPR,fh/DPR);ctx.restore();
  const head={x:p.tip.x+dx*smooth(front),y:p.tip.y+dy*smooth(front)};
  receivingMist(head,angle,age,fade,royal,w);
  halo(p.tip.x,p.tip.y,bw*(royal?2.8:4),[255,239,181],fade*.42);
  for(let i=0;i<(royal?13:7);i++){const u=(age*(royal?.72:.92)+rnd(i+811))%1;if(u>front)continue;const a=u*TAU*1.3-state.t*2+i,off=Math.sin(a)*w*(royal?.085:.045),x=p.tip.x+dx*u-Math.sin(angle)*off,y=p.tip.y+dy*u+Math.cos(angle)*off;
   const al=fade*Math.sin(u*Math.PI)*(1-smooth((u-.7)/.3));
   if(royal)star(x,y,w*(.009+.009*rnd(i+33)),al*.85);else leaf(x,y,w*(.014+.004*rnd(i+25)),angle+a*.3,al);
  }
 }
 function palmEnergy(center,index){
  const time=state.t,w=rects.priest.w,p=smooth(time/3),fade=smooth(time/.35)*(1-smooth((time-3.12)/.7));
  if(fade<=0)return;
  const radius=w*(.066+.061*p),spin=time*1.75*(index?1:-1),width=w*(.022+.015*p);
  halo(center.x,center.y,radius*2.5,[255,217,137],fade*.2);halo(center.x,center.y,radius*.87,[255,243,199],fade*.3*p);
  for(let j=0;j<2;j++){
   const pts=[];for(let k=0;k<=68;k++){const u=k/68,a=u*TAU*1.42+spin+j*Math.PI,rr=radius*(.42+.58*u);
    pts.push({x:center.x+Math.cos(a)*rr,y:center.y+Math.sin(a)*rr*.65-(u-.5)*radius*.4});}
   softRibbon(pts,width*(j?.9:1.2),fade*(.21+.115*p));
  }
  for(let i=0;i<(low?7:12);i++){const u=(time*.24+rnd(i+index*16))%1,a=spin+i*.93,rr=radius*(.72+u*.42);
   const x=center.x+Math.cos(a)*rr,y=center.y+Math.sin(a)*rr*.62;
   ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.scale(1.65,.8);halo(0,0,width*1.5,[255,229,164],fade*Math.sin(u*Math.PI)*.2);ctx.restore();}
 }
 function risingBeams(){
  const age=state.t-3;if(age<0||age>1.15)return;
  const w=rects.priest.w,front=smooth(age/.48),fade=1-smooth((age-.52)/.63),width=w*.069;
  for(let side=0;side<2;side++){
   const h=hand(side?'right':'left'),dir=(side?1:-1)*rects.priest.o.flip,top=mix(h.y,-w*.36,front),pts=[],spiral=[];
   for(let i=0;i<=90;i++){const u=i/90,y=mix(h.y,top,u),rise=h.y-y,sp=rise/Math.max(1,w*.55)*TAU-state.t*1.75*dir;
    const x=h.x+dir*w*.105*u+Math.sin(u*Math.PI)*dir*w*.028;
    pts.push({x,y});spiral.push({x:x+Math.cos(sp)*width*.83,y:y+Math.sin(sp)*width*.35});}
   // Broad royal-heal core and a soft winding sleeve remain separate per palm.
   softRibbon(pts,width,fade*.74);softRibbon(spiral,width*.40,fade*.7);
   for(let i=0;i<15;i++){const u=i/14,p=pts[Math.round(u*90)],edge=Math.sin(u*Math.PI);halo(p.x,p.y,width*1.7,[255,229,161],fade*edge*.11);}
   const end=pts[pts.length-1];halo(end.x,end.y,width*1.4,[255,242,207],fade*.44);
  }
 }

// Position the former card coordinates at the chest of a full figure; all widths scale with the fighter.
function actorBox(o){
 const [cx,cy]=o.box.chest,h=o.h, w=h*.67;
 return {x:cx-w*.5,y:cy-h*.365,cx,cy,w,h,o}
}
// Continuous rays stay on the moving focus. On resurrection both rays
// branch from the point of the equipped focus, or one per empty palm.
function hand(side){
 const a=rects.priest.o;
 if(side==='left'&&!a.record?.slots?.mainhand){
  const [x,y]=gearHand(a,true);return {x,y}
 }
 return focusTip(a)
}
function aim(){return {x:rects.target.cx,y:rects.target.cy}}
function holyPillar(q,t) {
 if(t<0||t>1.6)return;
 ctx.save();const life=1.6;
        const wdt = q.w * 1.3, x0 = q.cx - wdt / 2, yb = (q.y + q.h) * (clamp(t / .2,0,1)**2);
        const al = t > life - .45 ? (life - t) / .45 : 1, pulse = 1 + .08 * Math.sin(t * 20);
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createLinearGradient(x0, 0, x0 + wdt, 0);
        g.addColorStop(0, 'rgba(255,200,90,0)'); g.addColorStop(.25, 'rgba(255,215,120,.35)'); g.addColorStop(.5, 'rgba(255,252,235,.95)');
        g.addColorStop(.75, 'rgba(255,215,120,.35)'); g.addColorStop(1, 'rgba(255,200,90,0)');
        ctx.globalAlpha = al*.87; ctx.fillStyle = g;
        ctx.save(); ctx.translate(q.cx, 0); ctx.scale(pulse, 1); ctx.translate(-q.cx, 0); ctx.fillRect(x0, 0, wdt, yb); ctx.restore();

 ctx.restore();
 for(let i=0;i<(low?18:34);i++){
  const u=(rnd(i)+t*(.56+rnd(i+80)*.32))%1,px=q.cx+(rnd(i+69)-.5)*wdt*.76,py=u*yb;
  halo(px,py,2+rnd(i+120)*4,[255,245,200],al*Math.sin(u*Math.PI)*.82)
 }
 const dt=t-.2;if(dt<0)return;
 ring(q.cx,q.y+q.h*.9,q.w*1.1,dt,.50,[255,225,140],5,.27);
 ring(q.cx,q.cy,q.w*.8,dt,.40,[255,250,220],3);
 for(let i=0;i<(low?21:40);i++){
  const u=dt/(.6+rnd(i+190)*.6);if(u>=1)continue;
  const xx=q.cx+q.w*(rnd(i+100)-.5)+60*(rnd(i+22)-.5)*u;
  const yy=q.y+q.h*(.6+rnd(i+47)*.4)-q.h*(.4+.4*rnd(i+32))*u*(1.1-.25*u);
  halo(xx,yy,4+5*rnd(i+34),i%2?[255,235,170]:[255,255,230],1-u);
  if(i%4===0)star(xx,yy,q.w*.042,1-u)
 }
}
function seed(i){return ((Math.sin(i*127.1+31.8)*43758.5453)%1+1)%1}
function holyMote(x,y,r,color,a){c.save();c.globalAlpha=clamp(a);halo(x,y,r*3.8,colorRGB(color),a*.4);c.fillStyle=color;c.beginPath();c.moveTo(x,y-r*1.8);c.lineTo(x+r*.65,y);c.lineTo(x,y+r*1.8);c.lineTo(x-r*.65,y);c.closePath();c.fill();c.restore()}

function colorRGB(h){return h==='#ff747c'?[255,116,124]:h==='#83bdff'?[131,189,255]:[255,243,206]}
function prayer(age,strength=false){
 const b=rects.priest,p=hand('right'),x=p.x,y=p.y,color=strength?'#ff747c':'#83bdff',light='#fff3ce',holy='#ffe3a0';
 const glow=(x,y,r,color,a)=>halo(x,y,r,color===holy?[255,227,160]:colorRGB(color),a);
 if(age>.75&&age<4.2){
  const front=smooth((age-.75)/1.05),end=mix(-30,y,front),env=smooth((age-.75)/.3)*(1-smooth((age-3.25)/.95));
  c.save();c.lineCap='round';
  // Soft-edged light descends gradually rather than drawing an instant complete ray.
  for(let k=0;k<12;k++){const wide=90-k*6,narrow=12-k*.7,g=c.createLinearGradient(x,0,x,Math.max(1,end));g.addColorStop(0,holy+'00');g.addColorStop(.35,holy+'0c');g.addColorStop(1,light+'27');c.globalAlpha=env;c.fillStyle=g;c.beginPath();c.moveTo(x-wide,-5);c.lineTo(x+wide,-5);c.lineTo(x+narrow,end);c.quadraticCurveTo(x,end+10,x-narrow,end);c.closePath();c.fill()}
  c.restore();
  for(let i=0;i<(low?43:74);i++){const birth=.83+seed(i+111)*1.75,u=(age-birth)/(1.05+seed(i+210)*.35);if(u<=0||u>=1)continue;const px=x+(seed(i+20)*2-1)*70*(1-u)+Math.sin(u*5+i)*7*(1-u),py=mix(-10,y,u);holyMote(px,py,1+seed(i+32)*1.5,i%4===0?light:color,Math.sin(u*Math.PI)*env*.9)}
  const gather=smooth((age-1.55)/1.1)*env;glow(x,y,52,holy,gather*.45);glow(x,y,36,color,gather*.20);glow(x,y,21,light,gather*.72);
 }
 if(age>2.25&&age<6.4){

  const b=rects.target,x=b.cx,y=b.cy;
  const t=age-2.25,env=smooth(t/.7)*(1-smooth((age-4.5)/1.9));c.save();
  // Light follows the figure from palms into chest, head, arms and lower robe. No ring.
  const anchors=[[.5,.33,0,.24],[.5,.20,.2,.20],[.5,.10,.42,.17],[.35,.34,.25,.21],[.65,.34,.25,.21],[.23,.43,.48,.18],[.77,.43,.48,.18],[.5,.49,.28,.26],[.5,.64,.57,.28],[.43,.80,.85,.21],[.57,.80,.85,.21],[.43,.92,1.05,.15],[.57,.92,1.05,.15]];
  for(const [xx,yy,delay,r] of anchors){const a=smooth((t-delay)/.8)*env;glow(b.x+b.w*xx,b.y+b.h*yy,b.w*r,holy,a*.18);glow(b.x+b.w*xx,b.y+b.h*yy,b.w*r*.85,color,a*.12);glow(b.x+b.w*xx,b.y+b.h*yy,b.w*r*.5,light,a*.09)}
  for(let i=0;i<24;i++){const u=(t-seed(i+60)*.85)/1.8;if(u<=0||u>=1)continue;const direction=i%4,target=direction===0?[.5,.12]:direction===1?[.24,.43]:direction===2?[.76,.43]:[.5,.88];holyMote(mix(x,b.x+b.w*target[0],smooth(u))+Math.sin(u*5+i)*6*Math.sin(u*Math.PI),mix(y,b.y+b.h*target[1],smooth(u)),1.1,color,Math.sin(u*Math.PI)*env*.7)}
  c.restore();
 }
}

function manaCloud(r,t){
 if(t<0||t>2.7)return;
 const a=Math.sin(clamp(t/2.7,0,1)*Math.PI),x=r.cx,y=r.y+r.h*.38;
  ctx.save();ctx.globalCompositeOperation='screen';
  for(let i=0;i<17;i++){const p=i/16,side=(i%2?1:-1),cx=x+side*r.w*(.04+.4*p)*Math.sin(Math.min(1,t/1.2)*Math.PI/2),cy=y+r.h*(p-.25)*.38;
   const g=ctx.createRadialGradient(cx,cy,0,cx,cy,r.w*(.14+.1*p));g.addColorStop(0,`rgba(62,174,255,${a*.16})`);g.addColorStop(1,'rgba(62,174,255,0)');ctx.fillStyle=g;ctx.fillRect(cx-r.w*.25,cy-r.w*.25,r.w*.5,r.w*.5);}

 ctx.restore();
}
const purple=[190,120,255],gold=[255,220,140];
function focusTip(a){const [x,y]=gearTip(a);return {x,y}}
// A narrow tether bridges the old blessing arrival and its exact source.
// Time is relative to the hit so the head enters the body on the rules beat.
function blessingPath(dt,color,quiet=false){
 if(dt<=-17||dt>=9)return;
 const caster=rects.priest,target=rects.target,{x,y}=focusTip(caster.o);
 const size=caster.h/280,dx=target.cx-x,dy=target.cy-y;
 const amt=range(dt,-17,-10,0,9)*(quiet?.58:1),r=size*amt;
 halo(x,y,26*size,color,.86*amt);star(x,y,9*size,amt);
 if(dt<=-11)return;
 const a=Math.max(0,dt/9),b=Math.min(1,1+dt/11),path=[];
 const bend=Math.min(51*size,Math.hypot(dx,dy)*.16);
 for(let i=0;i<=24;i++){
  const u=mix(a,b,i/24);
  path.push({x:x+dx*u,y:y+dy*u-Math.sin(u*PI)*bend})
 }
 ctx.save();ctx.globalCompositeOperation='lighter';
 line(path,rgba(color,1),5*size,amt*.28);line(path,'#fff5dd',1.4*size,amt*.89);
 ctx.restore();
 const end=path[24];
 halo(end.x,end.y,23*size,color,.93*amt);star(end.x,end.y,8*r,amt)
}
function magicBolt(S,A,B,t){
 const isMage=S.r==='mage',col=isMage?purple:gold,crit=S.crit,miss=S.outcome==='miss',block=S.outcome==='block',partial=S.outcome==='partial';
 const travel=isMage&&S.meta.release!=null?S.hit-S.meta.release:7.2,release=S.hit-travel;
 const elapsed=t-release,d=t-S.hit,k=A.h/280,force=(crit?1.65:1)*k;
 const tip=focusTip(A);
 const charge=range(elapsed,-13,-1,1,5);
 if(charge>0){
  const power=charge*charge,r=force*(13+26*power);
  halo(tip.x,tip.y,r,col,charge);halo(tip.x,tip.y,r*.42,[255,255,236],power);
  for(let i=0;i<19;i++){
   const u=(rnd(i+16)+t*.09)%1,a=rnd(i+64)*TAU,rad=k*(.5+u)*(26+24*rnd(i+3))*(1-power*.8);
   halo(tip.x+Math.cos(a)*rad,tip.y+Math.sin(a)*rad,5*k,col,(1-u)*charge)
  }
 }
 if(elapsed<0||d>23)return;
 // Sample the exact release frame even while scrubbing. Later poses cannot redirect the projectile.
 const start={x:S.start[0],y:S.start[1]};
 const victim=B,end=S.end;
 const dx=end[0]-start.x,dy=end[1]-start.y,dist=Math.max(1,Math.hypot(dx,dy));
 const aimDX=dx-(block||partial?Math.sign(dx)*victim.h*.15:0),aimDY=dy-(miss?victim.h*.41:0);
 function sample(u){
  const wob=Math.sin(u*38)*4*k*Math.sin(PI*u);
  return {x:start.x+aimDX*u-wob*dy/dist,y:start.y+aimDY*u+wob*dx/dist-Math.sin(PI*u)*25*k}
 }
 const front=elapsed/travel,maxFront=miss?1.29:1;
 if(front<=maxFront+.65){
  const m=sample(Math.min(front,maxFront)),points=[],size=force*(isMage?1.25:1.16),count=low?27:46;
  for(let i=0;i<count;i++){
   const p=i/count,u=front-p*.74;if(u<0||u>maxFront)continue;
   const q=sample(u),alpha=(1-p)**1.65*(miss?1-smooth((u-.90)/.39):1);
   if(p<.45)points.push(q);
   halo(q.x+6*(rnd(i)-.5),q.y+6*(rnd(i+76)-.5),size*(5+rnd(i+8)*7),col,alpha);
   if(i%3===0)star(q.x+30*(rnd(i)-.5)*p,q.y+30*(rnd(i+12)-.5)*p,3*k,alpha)
  }
  if(points.length>1){ctx.save();ctx.globalCompositeOperation='lighter';line(points,rgba(col,.53),size*5);line(points,'#fff9ee',1.7*size,.72);ctx.restore()}
  if(front<maxFront){
   const f=miss?1-smooth((front-.99)/.3):1;
   halo(m.x,m.y,size*31,col,f);halo(m.x,m.y,size*10,[255,255,255],f);
   if(crit)star(m.x,m.y,size*11,f)
  }
 }
 if(d>=0&&!miss&&!block){
  const x=start.x+aimDX,y=start.y+aimDY;
  const age=d/24;
  halo(x,y,84*force,col,(1-smooth(age/.38))*.75);
  halo(x,y,52*force,[255,255,255],1-smooth(age/.20));
  ring(x,y,victim.h*(crit?.51:.245),age,crit?.35:.24,col,crit?4:2.5);
  if(crit)ring(x,y,victim.h*.32,age-.11,.44,[255,247,226],2.3,.63);
  for(let i=0;i<(crit?26:14);i++){
   const ang=TAU*rnd(i+222),life=.25+rnd(i)*.25,p=age/life;if(p>1)continue;
   const r=(80+180*rnd(i+50))*force*age*(1-.45*p),xx=x+Math.cos(ang)*r,yy=y+Math.sin(ang)*r;
   halo(xx,yy,(4+5*rnd(i+41))*force,col,1-p);
   if(crit&&i%3===0)star(xx,yy,8*k,1-p)
  }
 }
 if(S.id==='faith'&&!miss&&!block&&d>4){
  const f=range(d,4,11,16,23),r=A.h*.13,[x,y]=A.box.chest;
  halo(x,y,r*2,gold,.73*f);star(x,y,r*.8,f);
  for(let i=0;i<9;i++){const q=i*TAU/9;holyMote(x+Math.cos(q)*r,y+Math.sin(q)*r,2.7,'#fff3ce',f)}
 }
}
function oldPrayer(S,units,t){
 const id=S.id;
 if(t<0||!list(id,'light lightcrit faith bolt boltcrit prieststaff priestcrit magwand magwandcrit heal royal armor wisdom mana revive meditate'))return;
 ctx=c;DPR=low?.62:1;ctx.save();
 try{
 const a=units[S.i],b=units[S.j],dt=t-S.hit,remaining=Math.max(1,S.n-S.hit-2);
 rects.priest=actorBox(a);rects.target=actorBox(b);
 if(list(id,'light lightcrit faith bolt boltcrit prieststaff priestcrit magwand magwandcrit'))return magicBolt(S,a,b,t);
 if(list(id,'mana meditate')){
  const u=dt<0?.65+dt/24:.65+2.05*dt/remaining,r=rects.priest;
  blessingPath(dt,[106,185,255],true);
  manaCloud(r,u);
  if(dt>=-24&&dt<24){
   let f=range(dt,-24,-13,4,24);
   for(let n=0;n<17;n++){
    const phase=(t*.04+rnd(n))%1,k=phase*Math.PI*2+n*4.5;
    let x=r.cx+Math.cos(k)*r.w*.35*(1-phase),y=r.cy+r.h*(.31-phase*.52);
    holyMote(x,y,1+rnd(n+3)*1.5,dt<0&&id==='mana'?'#fff3ce':'#83bdff',Math.sin(phase*PI)*f)
   }
  }
  return
 }
 if(id==='armor'||id==='wisdom'){
  blessingPath(dt,id==='armor'?[255,124,117]:[131,189,255]);
  return prayer(dt<0?2.25*t/S.hit:2.25+4.15*dt/remaining,id==='armor')
 }
 state.spell=id==='heal'?'beam':id;
 const s=SPELLS[state.spell],tm=timings();
 state.t=dt<0?tm.arrival+dt/((S.hit-5)/tm.arrival):tm.arrival+(s.total-tm.arrival)*dt/remaining;
 const p={tip:hand('right')};
 if(id==='revive'){
  if(!a.record?.slots?.mainhand)palmEnergy(hand('left'),0);
  palmEnergy(p.tip,1);risingBeams()
  holyPillar(rects.target,state.t-tm.arrival);
  return
 }
 if(S.outcome==='miss'){
  if(dt<-1)charge(p);
  else if(dt<10){
   const x=p.tip.x,y=p.tip.y,u=clamp((dt+1)/11),r=a.h*.14;
   ring(x,y,r,u*.42,.34,[255,209,106],Math.max(1,r*.06));
   halo(x,y,r*(.5+Math.sin(u*Math.PI)),[255,209,106],1-u);
   for(let i=0;i<12;i++)star(x+r*Math.cos(i*2.4)*u,y+r*Math.sin(i*2.4)*u,3.4*(1-u),1-u)
  }
  return
 }
 charge(p);
 if(a!==b)drawBeam(p);
 else if(dt<4&&dt>-14){
  const {cx,cy}=rects.priest,u=smooth((dt+14)/14);
  halo(mix(p.tip.x,cx,u),mix(p.tip.y,cy,u),a.h*.15,s.color,range(dt,-14,-9,0,4)*.87)
 }
 healingArrival()
 }finally{ctx.restore()}
}

return oldPrayer
}


function weapon(u) {
  const key = u.record?.slots?.mainhand || u.record?.mainhand || '';
  return g.EquipmentGeometry?.kindOf(key, g.masterItemsDB?.[key] || {}, u.record || {}) || key;
}
function actionFor(ev, p, a, targets, critical) {
  const fx = p.fx, who = role(a), gear = weapon(a), hit = targets[0];
  const special = ev.ability || p.ability || ev.effectId || ev.skill;
  if (ev.type === 'intercept' || ev.interceptNotice) return 'approach';
  if (ev.wolfVisual || fx === 'wolfLeap' || fx === 'wolfMaul') {
    if (fx === 'wolfMaul' || ev.wolfMove?.action === 'maul' || /терзани/i.test(ev.summaryTitle || ev.outcome || '')) return 'maul';
    return ev.leapShown ? 'response' : 'leap';
  }
  // Some GM receipts contain the exact technique. Never infer a proc from a die or HP.
  const named = {
    power_strike:'power', hunter_mark:'mark', second_wind:'second', mass_aggro:'aggro',
    ice_arrow:'icebolt', fire_arrow:'firebolt', god_wisdom:'wisdom', god_strength:'armor',
    royal_heal:'royal', resurrection:'revive', hell_flex:'dance', riven_wound:'riven'
  }[special];
  if (typeof named === 'string') return named;
  if (list(special,'power stun intercept hamstring silence retreat mark arcana bonus faith second dance riven')) return special;
  if (fx === 'potion') return 'potionhp';
  if (fx === 'mana') return 'potionmp';
  if (fx === 'guard') return a.enemy ? 'brace' : 'guard';
  if (fx === 'heal' && isWarrior(a) && hit?.id === a.id) return 'second';
  if (fx === 'manaCloud') return who === 'priest' ? 'mana' : 'meditate';
  if (fx === 'double') return new Set(targets.map(t => t.id)).size > 1 ? 'split' : 'double';
  if (fx === 'arrow') return a.enemy ? 'shoot' : critical ? 'bullseye' : 'arrow';
  if (fx === 'bolt') {
    if (/wand/i.test(gear)) return critical ? 'magwandcrit' : 'magwand';
    return critical ? 'boltcrit' : 'bolt';
  }
  if (fx === 'pbolt') {
    if (/staff/i.test(gear)) return critical ? 'priestcrit' : 'prieststaff';
    return critical ? 'lightcrit' : 'light';
  }
  if (fx === 'bard') return critical ? 'chord' : 'song';
  if (fx === 'shadow') {
    if (ev.rollId && a.record?.hamstringRollId === ev.rollId) return 'hamstring';
    return p.actorHidden === false && !ev.sneaky ? 'exposed' : critical ? 'shadowcrit' : 'shadow';
  }
  if (fx === 'fireball') return critical ? 'firecrit' : 'fireball';
  const known = {
    sweep:'spin', cry:'aggro', claw:'punch', ice:'icebolt', fire:'firebolt', lightning:'spark',
    bardRiff:'riff', bardTaunt:'taunt', bardInspire:'anthem', bardFortune:'fortune',
    prayerStrength:'armor', prayerWisdom:'wisdom', royalHeal:'royal', howlHeal:'heal', roar:'shout'
  }[fx];
  if (typeof known === 'string') return known;
  if (Object.hasOwn(motions,fx)) return fx;
  if (p.healing) return 'heal';
  if (a.enemy) return a.model === 'bowman' || a.record?.isRanged ? 'shoot' : 'punch';
  return critical ? 'crit' : 'normal';
}

function finalOutcome(ev,p,t) {
  const result = t.outcome || p.outcome;
  if (p.targets?.length===1 && ev.guardOutcome) {
    if (ev.guardOutcome==='block') return 'block';
    if (list(ev.guardOutcome,'partial parry half dodge')) return 'partial';
  }
  if (result === 'miss' || ev.defenseOutcome === 'miss') return 'miss';
  if (result === 'block' || ev.defenseOutcome === 'block') return 'block';
  if (list(result,'parry half partial dodge') || list(ev.defenseOutcome,'parry half partial dodge')) return 'partial';
  return 'hit';
}
function actorSocket(u,action,progress) {
  const api = u.enemy ? g.GBEnemyActors : g.GBActionsActors;
  const pt = api?.tip?.(u, action, clamp(progress));
  if (Number.isFinite(pt?.x) && Number.isFinite(pt?.y)) return [pt.x,pt.y];
  return [u.x + u.dir*u.h*(isBow(action)?.46:.39), u.y-u.h*.73];
}
function chest(u) {
  if (u.action === 'floor') return [u.x-u.dir*.24*u.h, u.y-.11*u.h];
  const y = u.model === 'wolf' || u.model === 'direwolf' ? .53 : u.model === 'rat' ? .43 : role(u) === 'rogue' ? .52 : .625;
  return [u.x + u.dir*u.h*(isBeast(u)?.11:.022),u.y-y*u.h];
}
function equipped(u) {
  return {...u,flip:u.dir,box:{chest:chest(u),eye:[u.x+u.dir*u.h*.07,u.y-u.h*.88]}};
}
const gearTip = u => actorSocket(u,u.action,u.progress);
const gearHand = (u,left) => [u.x + u.h*u.dir*(left?-.04:.21), u.y-u.h*.62];

function reaction(u,beat) {
  if (beat.kill) return u.enemy ? 'fall' : 'floor';
  if (beat.flex) return 'dance';
  if (beat.result === 'miss') return u.enemy ? 'dodge' : 'miss';
  if (beat.result === 'block' || beat.result === 'partial') {
    if (u.enemy) return 'guard';
    if (isWarrior(u)) return beat.result === 'partial' ? 'partial' : 'passive';
    return beat.result === 'partial' ? 'hurt' : 'idle';
  }
  return isWarrior(u) ? (beat.crit ? 'hard' : 'enemy') : 'hurt';
}

function assemble(ev,units) {
  const p = ev.presentation || {}, intercept = ev.type === 'intercept' || ev.interceptNotice;
  const actor = intercept ? 'enemy:'+ev.enemyId : p.actor;
  const start = units.get(actor);
  if (!start) return null;
  const a = {...start};
  const guard = 'player:'+ev.interceptorId, goal = 'player:'+ev.targetId;
  const approach = units.has(guard) ? guard : goal;
  const targets = intercept ? [{id:approach}] : Array.isArray(p.targets) ? p.targets : [];
  const first = targets.find(t => units.has(t.id));
  const b = {...(units.get(first?.id) || a)};
  const critical = !!(p.critical || ev.isCrit || p.outcome === 'crit' || targets.some(t => t.outcome === 'crit'));
  const id = actionFor(ev,p,a,targets,critical);
  const [n,marks,release,name] = motions[id];
  const hit = id === 'second' ? marks[1] : marks[0];
  const support = p.healing || isPrayer(id) || isVoice(id) || isPotion(id) ||
    list(id,'guard brace riff taunt anthem fortune second mark retreat silence approach');
  const preview = id === 'leap' && ev.type === 'wolf' && ev.stage === 'leap';
  const proc = ev.proc || (ev.passive?.receipt?.applied ? ev.passive.receipt.key : '');
  const hunt=a.record?.wolfHunt;
  const bound = hunt?.phase === 'pinned' && 'player:'+hunt.targetId === b.id &&
    (!b.record?.wolfGrip || b.record.wolfGrip.enemyId===actor.slice(6) && b.record.wolfGrip.gripId===hunt.gripId);
  const shadow = behind(id), spin = id === 'spin';
  const direction = a.id === b.id ? a.dir : Math.sign(b.x-a.x) || a.dir;
  const dir = shadow ? -direction : direction;
  const same = id === 'double' && targets.length && targets.every(t => t.id === targets[0].id);
  const impacts = [], beats = [], actions = {};
  const extra = Object.create(null);
  const need = (key, motion) => {
    if (!key || !motion) return;
    if (!actions[key]) actions[key] = motion;
    else if (actions[key] !== motion) (extra[key] ||= new Set()).add(motion);
  };
  const actorAction = id === 'approach' ? 'run' : id === 'response' ? 'leap' :
    a.enemy && isPotion(id) ? 'potion' : id === 'death' ? 'idle' : id;
  need(actor,actorAction);
  if (intercept && units.has(guard)) need(guard,'guard');
  if (id === 'maul' || (bound && !preview)) need(b.id,'floor');
  if (id === 'howl') for (const u of units.values()) if (u.model === 'wolf') need(u.id,'alert');
  // Each actual row has an impact receipt, even if the art misses or vanished.
  // Mauling adds a visual bite only. A single-target volley pays both receipts together.
  for (const [i,row] of targets.entries()) {
    const frame = spin || isBow(id) ? marks[Math.min(i,marks.length-1)] : hit;
    const beat = {id:row.id, frame, result:finalOutcome(ev,p,row),
      get kill(){return !!row.killed || id === 'death'},
      crit:row.outcome === 'crit' || critical && (targets.length === 1 || !row.outcome)};
    if (!intercept && !preview) impacts.push({id:row.id,index:i,at:(same?marks[1]:frame)/n});
    const q = units.get(row.id);
    if (!q) continue;
    if (same && targets.length === 1) {
      beats.push({...beat,kill:false,crit:false});
      beat.frame = marks[1];
    }
    beat.flex = q.enemy && beat.result === 'hit' && (id === 'dance' ||
      isMusic(id) && (q.record?.disorientation || proc === 'hell_flex'));
    if (!support && !preview) need(q.id,reaction(q,beat));
    if (beat.kill && !q.enemy) need(q.id,'hurt');
    if (id === 'revive') need(q.id,'floor');
    beats.push(beat);
  }
  const result = beats[0]?.result || 'hit';
  const close = slash(id) || spin || list(id,'maul leap response approach');
  const titleText = showTitle(id) ? title[id] || name : '';
  const s = {a,b,actor,id,actorAction,hit,n,marks,release,name:titleText,guard,goal,intercept,preview,bound,dir,direction,
    shadow,spin,close,support,critical,result,beats,impacts,actions,extra,stage:ev.stage,proc,
    group:new Set([actor,...beats.map(b => b.id)]), artKey:badge[id],
    sides:[...new Set(beats.map(b=>b.id))].map(k => ({...units.get(k)}))};
  if (id === 'approach' && units.has(goal)) s.group.add(goal);
  return s;
}

// Match the attacking drawing to its target once. The victim's recoil must not
// move the strike, the camera or the release point on the following frame.
function geometry(s) {
  const {a,b,dir,id,hit,n} = s;
  const origin = {...a,dir:s.direction};
  const dx = s.result === 'miss' ? .32 : s.result === 'block' ? .18 : .036;
  const side = a.h * (a.model === 'chief' ? 1.32 : .9);
  const sc = Math.min(a.h,b.h);
  let x = a.x, y = a.y, rise = 0;
  if (slash(id) && a.id !== b.id) {
    const [tipX,tipY] = actorSocket(origin,s.actorAction,(hit+.01)/n);
    const reach = a.model==='chief' ? side : clamp((tipX-a.x)*dir,a.h*.39,a.h*1.34);
    const lowStrike = id === 'hamstring' || a.model === 'rat';
    const center = lowStrike ? (id === 'hamstring' ? .19 : .31) :
      isBeast(a) && a.model !== 'ratKing' ? .49 : .6;
    const overshoot = isBeast(b) ? .1*b.h : 0;
    x = b.x-dir*(reach+dx*b.h+overshoot);
    y = b.y+Math.min(.035*sc,7);
    const offset = y-(a.y-tipY) - (b.y-center*b.h);
    rise = clamp(offset, -a.h*(isBeast(b)?.27:.12), Math.min(.45*b.h, .55*a.h));
    if (a.model === 'ratKing') rise = 0;
  } else if (id === 'leap' || id === 'response' || id === 'maul') {
    x = b.x-dir*(a.h*.526 + (s.bound?.035:dx)*b.h);
    y = b.y;
    rise = Math.max(0,b.h*(role(b)==='rogue'?.35:.533)-a.h*.384);
  } else if (id === 'approach') {
    x = lerp(a.x,b.x-dir*(.45*a.h+.38*b.h),.78);
    y = lerp(a.y,b.y,.76);
  } else if (s.spin && s.sides.length) {
    // Remote sweep rows from older sessions can lack a live contact.
    // Move in toward the group, leaving the saved formation intact.
    const far = s.sides.every(u => Math.hypot(a.x-u.x,a.y-u.y)>1.75*a.h);
    if (far) {
      x = s.sides.reduce((v,u)=>v+u.x,0)/s.sides.length-dir*.57*a.h;
      y = s.sides.reduce((v,u)=>v+u.y,0)/s.sides.length;
    }
  }
  let shiftX=0, shiftY=0;
  if (slash(id)) {
    // Leave space behind the rogue's cloak. Keep the sword tip in the same
    // place relative to small animals when they are on the lowest row.
    const margin=Math.max(90,a.h*(s.shadow?.8:.52));
    shiftX=clamp(x,margin,1600-margin)-x;
    if (rise<0) shiftY=Math.min(0,854-y+rise);
    x+=shiftX;
    y+=shiftY;
  }
  x=clamp(x,72,1528);
  y=clamp(y,155+a.h,867);
  s.end={...a,x,y};
  s.rise=rise;
  s.distance=Math.hypot(a.x-x,a.y-y);
  s.far=s.distance>a.h*.53;
  if(s.far && (id==='punch' || id==='leap' && !s.bound && !s.preview)) s.extra[a.id] = new Set(['run']);
  s.spots=new Map();
  const group=[s.end];
  for (let j=0; j<s.sides.length; j++) {
    const u = s.sides[j];
    if (a.id===u.id) continue;
    const q={...u,x:u.x+shiftX,y:u.y+shiftY};
    if (s.spin) {
      const angle = Math.atan2(u.y-y,u.x-x);
      const far = Math.hypot(u.x-x,u.y-y)>1.55*a.h;
      const at = far ? (j/Math.max(1,s.sides.length))*2*PI : angle;
      q.x=clamp(x+Math.cos(at)*a.h*.91,85,1515);
      q.y=clamp(y+Math.sin(at)*a.h*.72,145+q.h,864);
    }
    s.spots.set(q.id,q);
    group.push(q);
  }
  const height = v => v.h * (v.model === 'direwolf' && id==='howl' ? 1.23 : 1);
  // The static frame includes space for names, crit text, blade tips and recoil.
  const left=Math.min(...group.map(v=>v.x-.65*v.h)), right=Math.max(...group.map(v=>v.x+.65*v.h));
  const top=Math.min(...group.map(v=>v.y-height(v)-(v.id===a.id ? Math.max(0,rise) : 0)));
  const bottom=Math.max(...group.map(v=>v.y+.08*v.h));
  const preferred = s.spin ? 1.53 : s.shadow ? 1.66 : id==='maul' ? 1.71 : s.critical || id==='power' ? 1.65 : a.enemy ? 1.43 : 1.51;
  const z=s.close ? Math.max(1,Math.min(preferred*clamp((267/a.h)**.6,.92,1.17),1430/(right-left),626/(bottom-top))) :
    a.id===b.id && !isVoice(id) ? 1.27 : 1;
  s.camera=lens((left+right)*.5,(top+bottom)*.5,z);
}
function lens(x,y,z) {
  return {z,x:clamp(800-x*z,1600*(1-z),0),y:clamp(526-y*z,900*(1-z),0)};
}
function camera(s,f) {
  const {a,id,hit,n} = s;
  const d=f-hit;
  const launch=s.release||hit-(isBow(id)?6:9);
  let w=range(f,0,Math.min(25,hit-2),Math.max(hit+6,n-20),n-1);
  let view=s.camera;
  if (id==='leap') {
    const fly=clamp((f-23)/(hit-23));
    const p=fly+.38*Math.sin(2*PI*fly)/(2*PI);
    const x=lerp(a.x,(s.b.x+s.end.x)/2,p);
    const y=lerp(a.y-.5*a.h,s.b.y-.5*s.b.h,p)-Math.sin(fly*PI)*a.h*.64;
    view=lens(x,y,lerp(1.20,1.61,sat(d,-24,3)));
  } else if (id==='response') w=range(f,0,6,17,32);
  else if (s.close && s.far && !s.spin) {
    w=range(f,0,Math.max(11,hit-6),Math.max(hit+5,n-22),n-1);
  } else if (!s.close && a.id!==s.b.id && (s.critical || s.name) && !isVoice(id)) {
    const peak=Math.max(4,Math.min(19,launch*.48));
    w=range(f,0,peak,Math.max(peak,launch-18),launch-1);
    view=lens(a.x,a.y-.57*a.h,1.25);
  }
  let kick=0;
  if (!s.support && !s.preview) for (const b of s.beats) {
    if (b.result==='miss') continue;
    const age=id==='maul' && d>10?d-10:f-b.frame;
    if(age<0 || age>9) continue;
    kick+=Math.sin(age*2.54)*(1-sat(age,1,9))*(b.crit||id==='leap'?6:b.result==='block'?1.6:3.2);
  }
  const intensity=range(f,0,Math.min(14,hit+3),n-15,n-1);
  return {x:view.x*w+kick*.5,y:view.y*w+kick,z:lerp(1,view.z,w),fade:intensity*(s.close?.51:.28)};
}
function move(u,x,y,rise=0) {
  u.x=x; u.y=y-rise; u.lift=Math.max(0,rise);
}
function pose(u,id,progress) {
  u.action=id;u.progress=clamp(progress);
}
function wolf(s,u,v,f) {
  const {a,b,id,end,hit,rise,dir,bound,preview}=s;
  const d=f-hit, tear=id==='maul', miss=!bound && !preview;
  u.missed=miss;
  u.z=Math.max(a.y,b.y)+5;
  if (!tear && v && (d<2 || !bound) && !(bound && id==='response')) {
    v.pinned=false;
    if(v.action==='floor') pose(v,'idle',0);
  }
  if(id==='response') pose(u,'leap',(64+d)/94);
  if (!tear && d<0) {
    const fly=id==='response' ? 1 : clamp((f-23)/(hit-23));
    const p=fly+.38*Math.sin(fly*2*PI)/(2*PI);
    const push=.125*a.h*range(f,4,16,19,26);
    const arc=clamp(Math.min(a.y,b.y)-a.h*1.04-162,.18*b.h,.94*b.h);
    move(u, lerp(a.x,end.x,p)-push*dir,lerp(a.y,b.y,p),
      4*fly*(1-fly)*arc+.026*a.h*range(f,15,19,21,25)+rise*sat(fly,.63,1));
  } else if (!tear && (miss || preview)) {
    const w = preview ? 0 : sat(d,2,hit===64?27:22);
    move(u,lerp(end.x,a.x,w),lerp(end.y,a.y,w),rise*(1-sat(d,0,4))+.05*a.h*range(d,5,9,10,14));
    if (!preview && w>0 && w<1 && s.far) {
      u.dir=-dir;
      pose(u,'run',w);
    }
  } else {
    const press=tear ? range(d,-4,0,3,7)+range(d,7,10,14,19) : range(d,3,6,9,14);
    const load=tear ? range(d,-17,-8,-6,-3)+.4*range(d,4,6,7,8) : 0;
    const snap=press>.47, jaw=snap?.349:.394;
    const lock=tear ? 1 : sat(d,0,5);
    const bite=b.x+dir*b.h*.251-dir*jaw*u.h+dir*u.h*(-.103+.096*press-.044*load+.011*Math.sin(d*1.82)*press);
    move(u,lerp(end.x,bite,lock),b.y,(1-lock)*rise+.01*a.h);
    if (v && (tear||d>=2)) {
      v.dir=-dir;
      pose(v,'floor',1);
      const shake=tear?range(d,0,1,1,6)+range(d,10,11,12,16):range(d,1,4,5,10);
      move(v,b.x+dir*b.h*(.023+.009*shake),b.y,shake*6);
      v.pinned=true;
    }
  }
}
function approach(s,u,v,f) {
  const {a,b,end,dir,hit,n,stage}=s;
  const pass=stage==='miss' || stage==='finish';
  const p=range(f,0,hit-3,hit+6,n);
  const distance=(a.h+b.h)*.26;
  const finish=pass ? Math.sin(p*PI)*.16 : 0;
  move(u,lerp(a.x,end.x,p)+dir*finish*a.h,lerp(a.y,end.y,p));
  if (v?.id===s.guard) {
    move(v,b.x-dir*distance*.21*p,b.y);
    pose(v,'guard',sat(f,0,hit));
    v.dir=-dir;
  }
}
function place(s,units,f,cam) {
  const {a,b,end,n,hit,id,dir,direction,actorAction} = s;
  const u=units.get(a.id), v=units.get(b.id), d=f-hit;
  if(!u) return;
  for (const q of units.values()) {
    if(!s.group.has(q.id)) q.alpha=(q.alpha??1)*(1-cam.fade);
    if (id==='howl' && q.model==='wolf' && !q.record?.frostbite && !q.record?.disorientation && q.hp>0) {
      const age=f-14-Math.hypot(q.x-a.x,q.y-a.y)*.019;
      if(age>0 && age<27) pose(q,'alert',age/27);
    }
  }
  if(id!=='death') pose(u,actorAction,f/n);
  if(!isVoice(id) && !s.spin && a.id!==b.id) u.dir=direction;
  if (slash(id) && v && v!==u) {
    const spot=s.spots.get(b.id), w=range(f,1,Math.max(11,hit-9),n-19,n-1);
    if(spot)move(v,lerp(b.x,spot.x,w),lerp(b.y,spot.y,w));
  }
  if (s.shadow) {
    // The painted tracks flip the dagger and mask the model for six frames.
    const vanish={shadow:28,shadowcrit:22,hamstring:26,riven:21}[id];
    if(f>=vanish && f<.9*n) {
      move(u,end.x-dir*a.h*.057*range(d,-13,-6,-5,-1),end.y,s.rise*range(d,-7,-.5,5,13));
      u.z=end.y+1;
      u.alpha=1;
    }
  } else if (s.intercept) approach(s,u,v,f);
  else if(list(id,'leap maul response')) wolf(s,u,v,f);
  else if (slash(id)||s.spin) {
    const closeIn=s.spin?21:hit-(a.enemy?13:10);
    const leave=s.spin?n-24:Math.min(hit+12,n-11);
    const p=range(f,a.enemy?0:4,closeIn,leave,n-1);
    const wind=range(d,-13,-7,-5,-1);
    const push=range(d,-6,.12,4,13);
    const step=(s.spin?0:a.h*(a.enemy?.121:.066))*(wind + .73*(1-push));
    const lift=s.far && !a.enemy ? Math.sin(PI*p)**2*.05*a.h : 0;
    move(u,lerp(a.x,end.x,p)-dir*step*p,lerp(a.y,end.y,p),lift+s.rise*push);
    if (a.enemy && !s.far && f<closeIn) pose(u,'idle',0);
    if (s.far && id==='punch' && f>leave && f<n-1) {
      pose(u,'run',1-p);u.dir=-dir;
    }
    if (p>.54) u.z=Math.max(end.y,b.y)+2;
    if(s.spin) {
      for(const q of s.sides) {
        const spot=s.spots.get(q.id), target=units.get(q.id);
        if(!target || !spot) continue;
        move(target,lerp(q.x,spot.x,p),lerp(q.y,spot.y,p));
      }
    }
  } else if (id==='retreat') u.x-=u.dir*.27*a.h*range(d,-12,0,5,22);
  if (id==='revive' && v && d<0 && a.id!==b.id) pose(v,'floor',1);
  if (s.critical && !s.support && !s.shadow && !s.spin) {
    const release=s.release||hit-(isBow(id)?6:4);
    u.x+=Math.sin(f*2.27)*u.h*.006*range(f,release-14,release-6,release-2,release);
  }
  if(s.support || s.preview) return;
  for(const beat of s.beats) {
    const q=units.get(beat.id), age=f-beat.frame;
    if (!q || (q===u && id!=='death') || q.pinned && (id==='maul'||s.bound&&age>=2)) continue;
    if(beat.kill && age<0 && !q.pinned && list(q.action,'down floor')) {
      pose(q,'idle',0);q.alpha=1;
    }
    if (q!==u && !s.shadow && age>=-12 && age<n-hit-4) q.dir=u.x<q.x?-1:1;
    const miss=beat.result==='miss', block=beat.result==='block', partial=beat.result==='partial';
    const direct= s.shadow ? dir : Math.sign(q.x-end.x)||dir;
    const gain=beat.crit?.154:miss?.146:block?.04:.076;
    const recoil=miss ? range(age,-8,-1,4,14) : range(age,0,4,6,beat.crit?19:15);
    q.x=clamp(q.x+direct*gain*q.h*recoil,58,1542);
    if (age>=0 && beat.kill) {
      if(!q.enemy && age<8) pose(q,'hurt',age/11);
      else pose(q,q.enemy?'fall':'floor',age/Math.min(31,n-beat.frame));
      continue;
    }
    if(q.pinned) continue;
    if (beat.flex && age>=0) { pose(q,'dance',age/54);continue }
    if (beat.result==='hit' && age<0 || age < -7 || age > (beat.crit?24:17)) continue;
    const react=reaction(q,beat);
    if (isWarrior(q)) {
      const [length,[frame]]=motions[react];
      pose(q,react,(frame+age)/length);
    } else if (miss||partial||block) pose(q,react,(age+7)/23);
    else pose(q,react,age/(beat.crit?22:16));
  }
}

// All effects below are sampled from the same local time as the actors.
// There are no timers on the scene and no independent damage callbacks.
function score(s) {
  const {id,a,hit:h,critical,beats}=s, cues=[];
  const put=(at,name,volume=.8) => cues.push([Math.max(0,at),'audio/'+name+'.mp3',volume]);
  const release=s.release||h-7.2;
  if(s.notice)put(s.notice.start,'breath',.6);
  if(s.name) put(0,id==='guard'?'guard_drop':'breath',.66);
  if(id==='howl') put(11,'howl',.69);
  if(id==='shout') put(h-2,'roar');
  if(id==='guard'||id==='brace') put(h,'block',.67);
  if(id==='approach') put(1,'rush',.68);
  if(id==='leap') {put(1,'growl',.52);put(21,'rush',.91);if(s.bound)put(h+4,'snap',.62)}
  if(id==='maul'){put(h-12,'growl',.39);put(h+10,'snap',.68)}
  if(id==='punch' && s.far) put(3,'step',.6);
  if(id==='punch' && isBeast(a)) {
    if(a.model==='ratKing') put(h-15,'rat_king',.43);
    else put(h-3,a.model==='rat'?'rat':'wolf_bite',a.model==='rat'?.43:.86);
  } else if (isMusic(id)) {
    if(id!=='dance') put(5,'lute',.73);
    put(id==='dance'?4:h-2,'chord',.81);
    if(id==='anthem'||id==='riff') put(h+17,'lute',.55);
  } else if (isPotion(id)) put(17,'tone_glint',.65);
  else if(id==='icebolt') put(release-5,'tone_crystal');
  else if(isFire(id)){
    if(id!=='embers') {
      put(release-(id==='firebolt'?7:22),id==='firebolt'?'tone_cast':'tone_ignite',.76);
      put(release-.6,'tone_roar',id==='firebolt'?.58:.84);
    }
  } else if(isBolt(id)) {put(release-9,'tone_cast');put(release,'tone_bolt')}
  else if (isPrayer(id) || id==='second') {put(h-25,'tone_prayer',.66);put(h-9,'tone_cast',.63)}
  else if (s.shadow || id==='silence') put(h-27,'smoke');
  else if (s.spin) put(h-8,'whirl',.89);
  else if (slash(id)) {
    if (s.far) {put(5,'rush',.77);put(13,'step',.68)}
    put(h-3,a.enemy?'swipe':'tone_blade');
  }
  if (id==='bullseye') put(h-30,'tension',.85);
  const supportEnd={heal:'heal',royal:'heal',revive:'dawn',armor:'seal',wisdom:'crystal',mana:'glint',meditate:'glint',second:'heal',potionhp:'heal',potionmp:'crystal',fortune:'glint'};
  if (s.support && supportEnd[id]) put(h,s.result==='miss'?'miss':'tone_'+supportEnd[id],.78);
  if (!s.support && !s.preview) for (const b of beats) {
    const at=b.frame;
    if(isBow(id)){put(at-6,'bow');put(at-5.5,'tone_flight',.64)}
    if(b.result==='miss') put(at,'miss');
    else if(b.result!=='hit') put(at,'block');
    else if(isBow(id)) put(at,'tone_shaft');
    else if(isBolt(id)) put(at,'tone_glint');
    else if(isFire(id)) {
      put(at,id==='icebolt'?'tone_frost':id==='embers'?'tone_embers':'tone_bloom');
      if(b.crit && id!=='icebolt')put(at+3,'tone_embers',.72)
    } else if(s.shadow||id==='exposed') put(at,'tone_pierce');
    else if(slash(id) && !a.enemy && /axe/i.test(weapon(a))) put(at,'tone_cleave');
    else if(id!=='death') put(at,b.crit || isBeast(a) || id==='power'?'heavy':'hit',s.spin?.56:.76);
    if(b.crit && b.result==='hit') put(at+.3,'tone_weight',.67);
    if(b.kill) put(Math.min(s.n-2,at+22),'tone_fall',.7);
  }
  return cues.sort((a,b)=>a[0]-b[0]);
}
function defend(s,q,beat,d,x,y,dir) {
  if(beat.result==='miss') {
    c.save();c.globalAlpha=range(d,-3,0,5,15);
    for(let i=0;i<5;i++)ray(x-dir*q.h*.31,y+(i-2)*q.h*.05,-.31,q.h*(.22+i*.032),1.7,'#f8eacc',.65);
    c.restore();return;
  }
  if(d<0 || d>18) return;
  const z=1-sat(d,5,18), h=q.h;
  c.save();c.globalAlpha=z;
  ellipse(x,y,h*.2+d,h*.33+d,'#ffe6a0',3.5);
  ellipse(x,y,h*.23+1.6*d,h*.37+1.6*d,'#efbc67bc',1.4);
  sparks(x,y,d,.45,h/385,low?12:25);
  gleam(x,y,z,.81,-.58);
  c.restore();
}
function bite(u,x,y,d) {
  if(d<0||d>10)return;
  c.save();c.translate(x,y);c.scale(u.dir*u.h/164,u.h/164);
  c.globalAlpha=1-sat(d,1,9);c.globalCompositeOperation='lighter';
  dab(0,0,65,42,'#ff732839');
  for(let i=0;i<8;i++)ray(0,0,(i-4)*.74,7+(d+3)*rand(i+31)*9,1.7,'#ffd990',.32);
  for(let sign of [-1,1]){
    c.beginPath();c.moveTo(-31,sign*34);c.quadraticCurveTo(1,sign*31,14,sign*3);
    c.quadraticCurveTo(8,sign*15,-31,sign*34);c.fillStyle='#ffdcb8';c.fill();
  }
  c.restore();
}
function contact(s,u,q,beat,f) {
  const d=f-beat.frame,{id,a}=s;
  if(d < -4 || d>28) return;
  let [x,y]=chest(q);
  const dir=s.spin?Math.sign(q.x-u.x)||1:s.dir;
  if(beat.result!=='hit') return defend(s,q,beat,d,x-dir*q.h*.15,y,dir);
  if(isBeast(a) && list(id,'maul leap punch response') && a.model!=='ratKing') {
    if(id==='punch') y=q.y-q.h*(a.model==='rat'?.31:.49);
    if(id==='maul'||q.pinned) { x=q.x+dir*q.h*.25;y=q.y-.1*q.h }
    bite(u,x,y,d);
    if(id==='maul') bite(u,x,y,d-10);
    return;
  }
  if(isBolt(id) || isFire(id)) return;
  const hard=beat.crit||id==='power', axe=/axe/i.test(weapon(a));
  if(id==='hamstring') y=q.y-.19*q.h;
  if((slash(id)||s.spin) && !isBeast(a)) {
    meleeTrail(s,u,{...q,h:Math.max(q.h,.81*u.h)},{
      crit:beat.crit,power:hard,dir,axe,spin:s.spin,dagger:s.shadow||id==='exposed',angle:hard?.77:.51
    },d,x,y);
  }
  if(d<0) return;
  const k=clamp(Math.max(u.h*.7,q.h)/270,.53,1.33);
  const flash=1-sat(d,1,hard?9:6);
  if(flash>0) {
    gleam(x,y,flash,(hard?1.17:.71)*k,dir*.48);
    if(hard) {
      c.save();c.globalAlpha=flash;c.globalCompositeOperation='lighter';
      dab(x,y,100*k,76*k,'#ff592dd5');c.strokeStyle='#ffdd937e';c.lineWidth=3*flash;
      c.beginPath();c.arc(x,y,k*(9+106*out(d/10)),0,PI*2);c.stroke();c.restore();
    }
  }
  sparks(x,y,d,.46,(hard?.67:.44)*k,low?11:hard?33:18);
  if(beat.kill && d>=17) dust(q.x,q.y,d-17,-dir,.37);
}
function shot(s,u,q,beat,f) {
  const d=f-beat.frame, miss=beat.result==='miss';
  if (d< -6 || d> (miss?2:11)) return;
  const aim=s.spots.get(q.id)||q;
  const dir=Math.sign(aim.x-u.x)||u.dir;
  const [sx,sy]=actorSocket({...s.a,dir},s.id,(beat.frame-6+.01)/s.n);
  const [ex,ey]=chest(aim);
  const dx=ex-sx+(miss?.53:beat.result!=='hit'?-.16:0)*dir*q.h;
  const dy=ey-sy-(miss?.48*q.h:0);
  const p=d<0||miss ? 1+d/6 : 1;
  const scale=clamp(u.h/310,.42,.91),head=Math.atan2(dy-PI*18*Math.cos(PI*p),dx);
  c.save();
  if (d>0) c.globalAlpha=miss ? 1-clamp(d/2) : 1-sat(d,3,11);
  const recoil=d>0&&!miss&&beat.result==='hit' ? q.x-aim.x : 0;
  arrow(sx+dx*p+recoil,sy+dy*p-Math.sin(p*PI)*18,head,scale,d<0);
  c.restore();
}
function call(s,u,units,f) {
  const howl=s.id==='howl',d=f-s.hit;
  const [x,y]=u.enemy ? gearTip(u) : [u.x+u.dir*u.h*.05,u.y-u.h*.875];
  c.save();c.translate(x,y);c.scale(u.dir,1);c.globalCompositeOperation='lighter';
  for(let i=0;i<(howl?6:3);i++) {
    const p=howl ? (f-13-i*5)/30 : (d-4.08*i)/26.4;
    if(p<0||p>1) continue;
    c.globalAlpha=Math.sin(PI*p)*.8;
    c.beginPath();
    if(howl) c.ellipse(0,0,12+p*457,10+p*283,0,-2.08,.69);
    else {
      const r=25+1120*out(p);
      for(let k=0;k<=90;k++) {
        const angle=k*2*PI/90,rad=r+5*Math.sin(angle*11+p*25+i);
        c.lineTo(Math.cos(angle)*rad,Math.sin(angle)*rad);
      }
    }
    c.strokeStyle=howl?'#53bff388':'#ef501c99';c.lineWidth=12*(1-p)+2;c.stroke();
    c.strokeStyle=howl?'#cffaff':'#ffb65e';c.lineWidth=2.4*(1-p)+.4;c.stroke();
  }
  c.restore();
  for(const b of s.beats){
    const q=units.get(b.id);
    if(!q || q===u || b.result==='miss') continue;
    const w=range(f-17-Math.abs(q.x-u.x)*.011,0,6,14,26);
    if(w>0) {
      c.save();c.globalAlpha=.72*w;
      ellipse(q.x,q.y-2,q.h*.36,q.h*.071,howl?'#9adeff':'#ffbb77',1.6);
      dab(q.x,q.y-.57*q.h,.29*q.h,.57*q.h,howl?'#449cfa52':'#ff5d3192');c.restore();
    }
  }
}
function music(s,u,units,f) {
  const [x,y]=gearTip(u),color=s.id==='anthem'?'#8efdda':s.id==='taunt'?'#eab0ff':'#ffce7d';
  for(const moment of s.marks) {
    const age=f-moment+10;
    if(age<0||age>30)continue;
    const t=age/30;
    c.save();c.globalAlpha=Math.sin(t*PI);
    ellipse(x,y,32+150*t,23+115*t,color,2.5);
    for(let i=0;i<7;i++) {
      const b=s.beats[i%s.beats.length],q=units.get(b?.id);
      if(!q) continue;
      const v=clamp((age-i*2)/14);
      if(b.flex && isBeast(q) && v>.78) continue;
      const px=lerp(x,q.x,v),py=lerp(y,q.y-q.h*(b.result==='miss'?1.22:.69),v)-71*Math.sin(v*PI);
      c.fillStyle=color;c.strokeStyle='#27112c';c.lineWidth=3;
      c.font='bold 32px Georgia,serif';
      const note=i%2?'♪':'♫';
      c.strokeText(note,px,py);c.fillText(note,px,py);
    }
    c.restore();
  }
}
function magic(s,u,v,f,back) {
  const {id,hit,n,release,result,critical}=s;
  if(back && !isFire(id)) return;
  const a=equipped(u), b=u===v?a:equipped(v);
  const ready=release||hit-7.2;
  const start=actorSocket({...s.a,dir:s.direction},id,(ready+.01)/n);
  const end=chest(s.b);
  const angle=id==='icebolt'?30:id==='firebolt'?45:0;
  const aim=result==='miss'?[end[0]+s.direction*127,s.b.y-s.b.h-34]:
    result==='block' || result==='partial' ? [end[0]-s.direction*b.h*.16,end[1]] : end;
  const spec={id,i:'actor',j:'victim',r:role(a),start,end,n,hit,outcome:result,crit:critical,
    lethal:s.beats[0]?.kill,meta:{release},flight:{start,end:aim,arc:angle}};
  const actors={actor:a,victim:b};
  if (id==='spark') archiveBolt(spec,actors,f);
  else if (isFire(id)) pyroAction(spec,actors,f,back);
  else (prayer ||= preparePrayer())(spec,actors,f);
}
function effects(s,units,f,back) {
  const {a,b,id,hit,end}=s, d=f-hit;
  const u=units.get(a.id), v=units.get(b.id);
  if(!u)return;
  if(s.spin) vortex(u,f,range(d,-14,-5,19,39),!back);
  if((isFire(id)||isBolt(id)||isPrayer(id)) && v) magic(s,u,v,f,back);
  if(back) {
    if(s.far && (s.spin || slash(id)) && !s.shadow) {
      dust(a.x,a.y,f-5,s.direction,.55);
      dust(end.x,end.y,d+8,-s.direction,.45);
    }
    if (id==='leap') {
      dust(a.x,a.y,f-20,-s.dir,.82);
      if(f>20&&d<0) {
        c.save();c.globalAlpha=range(f,21,31,hit-10,hit)*.63;c.globalCompositeOperation='lighter';
        const rot=Math.atan2(end.y-a.y+(.5+d/41)*a.h*5,end.x-a.x)+PI;
        for(let i=0;i<(low?5:11);i++) ray(u.x-u.dir*u.h*(.07+.29*rand(i+12)),u.y-u.h*(.17+.8*rand(i+21)),rot,u.h*(.52+.86*rand(i+4)),.8+2.5*rand(i+3),i%3?'#ff492d94':'#ffe1ad',.27);
        c.restore();
      }
    }
    if(!s.preview && (id==='leap'||id==='response')) for(const side of [-1,1]) dust(b.x,b.y,d-2,side,.88);
    return;
  }
  if (s.shadow || id==='silence') {
    const sd=d+(id==='shadowcrit'?9:0);
    smoke(a.x,a.y,a.h,f,range(sd,-32,-20,-14,-6));
    smoke(end.x,end.y,a.h,f,(.91-.71*sat(sd,-10,-2))*range(sd,-19,-10,-6,12));
    if(s.shadow) {
      smoke(end.x,end.y,a.h,f,.78*range(f,.75*s.n,.89*s.n,.93*s.n,s.n));
      smoke(a.x,a.y,a.h,f,.7*range(f,.82*s.n,.91*s.n,.95*s.n,s.n));
    }
  }
  if(isVoice(id)) call(s,u,units,f);
  if(isMusic(id)) music(s,u,units,f);
  if(isPotion(id)) stockPotion(equipped(v||u),id,f);
  if(id==='guard'||id==='brace') {
    const z=range(d,-6,0,4,13),x=u.x+u.dir*u.h*.24,y=u.y-u.h*.59;
    c.save();c.globalAlpha=z;
    dab(x,y,.36*u.h,.44*u.h,'#78beff9e');
    ellipse(x,y,.2*u.h,.33*u.h,'#ffe29bdd',3);
    gleam(x,y,z,.67,-.3);c.restore();
  }
  if(s.notice && d>=1 && d<25 && list(s.notice.id,'faith mastery')) {
    const color=s.notice.id==='faith'?'#ffcc74':'#73bbff';
    const x=u.x,y=u.y-.62*u.h;
    c.save();c.globalAlpha=range(d,1,6,12,25);
    dab(x,y,u.h*.31,u.h*.36,color+'c0');
    for (let j=0;j<9;j++) {
      const angle=j*2*PI/9+d*.07, r=u.h*.21*(1-sat(d,12,25));
      ray(x+r*Math.cos(angle),y+r*Math.sin(angle),angle,7,2,color,.5);
    }
    c.restore();
  }
  if(id==='second'&&d>=-9&&d<28) aura(u.x,u.y-u.h*.51,u.h*.43,'#ffc65a',f);
  if(id==='mark' && v && s.result!=='miss') {
    const [x,y]=chest(v);
    c.save();c.globalAlpha=range(d,-5,0,14,24);
    ellipse(x,y,37,37,'#ff7144',2.9);ellipse(x,y,28,28,'#ffbb67',1.8);c.restore();
  }
  if(!s.support && !s.preview) for (const b of s.beats) {
    const q=units.get(b.id);
    if(!q)continue;
    if(isBow(id))shot(s,u,q,b,f);
    contact(s,u,q,b,f);
  }
}

// Only confirmed passive receipts can generate a second, short caption.
const procName = {
  hell_flex:'dance', riven:'riven', riven_wound:'riven', stun:'stun', true_faith:'faith',
  head_stun:'headStun', mastery_sign:'mastery', impenetrable:'passive', tactical_superiority:'bonus'
};
const english = {
  power:'Power Strike', spin:'Whirlwind', guard:'Full Guard', second:'Second Wind', aggro:'Taunt',
  intercept:'Intercept', approach:'Intercept', passive:'Impenetrable', stun:'Skull Crusher', headStun:'Stunned',
  shadowcrit:'Shadow Strike', silence:'Stealth', hamstring:'Hamstring', riven:'Laceration',
  mark:'Hunter’s Mark', split:'Double Shot', double:'Double Shot', bonus:'Tactical Advantage',
  retreat:'Retreat', lightcrit:'Holy Light', heal:'Healing Beam', royal:'Royal Heal', armor:'Divine Protection',
  wisdom:'Divine Wisdom', revive:'Resurrection', faith:'True Faith', chord:'Power Chord', dance:'Hell Flex',
  riff:'Groovy Riff', taunt:'Cutting Remark', anthem:'Inspiring Riff', fortune:'Lady Luck',
  fireball:'Fireball', firecrit:'Fireball', firebolt:'Fire Arrow', icebolt:'Ice Arrow',
  arcana:'Arcane Empowerment', meditate:'Meditation', spark:'Lightning', mastery:'Sign of Mastery',
  howl:'Howl', leap:'Leap', maul:'Maul', shout:'Battle Cry'
};
function caption(s) {
  const key=procName[s.proc];
  if (!key || typeof key!=='string' || key===s.id || s.preview || s.intercept) return;
  const name=key==='headStun' ? 'Оглушение' : key==='mastery' ? 'Признак мастерства' : motions[key][3];
  const start=s.hit+2;
  return {id:key,name,artKey:badge[key],start,hit:Math.min(38,s.n-start+1)};
}
function bannerX(s,cam) {
  // Prefer the centre. If the top row is occupied, drift to the open side.
  const active=[s.end,...s.spots.values()];
  let best=800, penalty=Infinity;
  for(const x of [800,1160,440]) {
    let loss=Math.abs(800-x)*.14;
    for(const p of active) {
      const y=(p.y-p.h)*cam.z+cam.y;
      if(y>225) continue;
      loss+=Math.max(0,302+p.h*.22-Math.abs(p.x*cam.z+cam.x-x));
    }
    if(loss<penalty){penalty=loss;best=x}
  }
  return best;
}
function banner(s,f,cam) {
  const info = s.notice && f>=s.notice.start ? s.notice : s;
  if (!info.name) return;
  f-=info.start||0;
  const id=info.id, spin=id==='spin', name=g.GBLocale?.language==='en'?english[id]||info.name:info.name;
  const duration=Math.min(42,info.hit-2), dock=Math.min(8,duration*.22);
  if (f<=0 || f>=duration) return;
  const w=range(f,0,3,duration-5,duration), slide=(1-clamp(f/dock))**3-clamp((f-duration+7)/7)**3;
  const color=isFire(id) && id!=='icebolt'?'#ff8250':
    list(id,'icebolt howl wisdom meditate mastery')?'#9fddff':
    list(id,'heal royal revive split double mark')?'#b2ffa7':
    behind(id)||isMusic(id)?'#e0b6ff':'#ffd18a';
  const anchor=bannerX(s,s.camera);
  c.save();
  c.scale(1/cam.z,1/cam.z);c.translate(-cam.x,-cam.y);c.translate(anchor+slide*1440,156);
  c.globalAlpha=w;
  const im=art[info.artKey];
  c.font='bold '+(spin?39:34)+'px GBBook,Georgia,serif';
  c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
  const half=Math.min(204,c.measureText(name).width*.5);
  const picture=im && !spin, logo=picture ? id==='guard'?54:150 : 0;
  const shift=picture?logo*.5+10:0;
  const span=half+shift+106;
  const ink=c.createLinearGradient(-span,0,span,0);
  for(const [stop,tone] of [[0,'#120a0800'],[.22,'#120a08dc'],[.5,'#180e0af5'],[.78,'#120a08dc'],[1,'#120a0800']])ink.addColorStop(stop,tone);
  if (im && spin) {
    c.drawImage(im,-153,-51,306,102);
    const z=range(f,dock-2,dock+1,dock+3,dock+8);
    if(z>0) gleam(-102,-14,w*z,.3,.17);
  } else {
    c.fillStyle=ink;c.fillRect(-span,-31,span*2,62);
    const line=c.createLinearGradient(-span,0,span,0);
    for(const [at,value] of [[0,'#ffee9900'],[.31,color+'8c'],[.7,color+'8c'],[1,'#ffee9900']])line.addColorStop(at,value);
    c.fillStyle=line;c.fillRect(-span,-31,span*2,1);c.fillRect(-span,30,span*2,1);
    if (picture) {
      const x=-half-shift;
      if(id==='guard') c.drawImage(im,x+1,-46,52,92);
      else {
        c.save();
        c.beginPath();c.moveTo(x+14,-36);c.lineTo(x+logo+7,-36);
        c.lineTo(x+logo-7,36);c.lineTo(x,36);c.closePath();
        c.strokeStyle=color;c.lineWidth=2.4;c.stroke();c.clip();
        const zoom=1.07+.05*f/duration, height=im.height/im.width*logo*zoom;
        c.drawImage(im,x+(1-zoom)*logo*.5,-height*.5,logo*zoom,height);
        c.restore();
      }
    }
  }
  const start=spin?dock+4.8:dock*.57;
  if(f>=start) {
    const on=sat(f,start,start+3);
    c.globalAlpha=w*on;
    c.translate(shift,spin?-8:0);
    c.rotate(spin?-.065:0);
    c.lineWidth=6;c.strokeStyle='#170904';
    const fill=c.createLinearGradient(0,-16,0,16);
    fill.addColorStop(0,'#ffffff');fill.addColorStop(.39,'#fff6c9');fill.addColorStop(.83,color);fill.addColorStop(1,'#f5b458');
    c.fillStyle=fill;
    const width=spin?158:408;
    c.strokeText(name,0,0,width);c.fillText(name,0,0,width);
    if (!spin) for(const side of picture?[1]:[-1,1]){
      const a=side*(half+22);
      path([[a-5,0],[a,-5],[a+5,0],[a,5]],color);
      ray(a,0,side<0?PI:0,44,1.1,color,.02);
    }
    const sweep=clamp((f-start-4)/13);
    if(sweep>0&&sweep<1)gleam(lerp(-half,half,sweep),-8,.64*w*Math.sin(PI*sweep),.4,-.09);
  }
  c.restore();
}
function plan(ev,units) {
  const s=assemble(ev,units);
  if(!s) return null;
  if (s.id==='leap') {
    const prior=units.get('player:'+ev.fromTargetId);
    if(prior){s.a.x=prior.x+.16*prior.h;s.a.y=prior.y}
    if(Math.hypot(s.b.x-s.a.x,s.b.y-s.a.y)<s.a.h) s.a.x=clamp(s.b.x-s.direction*s.a.h*2.35,110,1490);
    s.dir=s.direction=Math.sign(s.b.x-s.a.x)||s.dir;
  }
  geometry(s);
  s.notice=caption(s);
  const cues=score(s);
  const end=s.preview?s.hit:s.n;
  const frame=t=>Math.min(end,end*clamp(t)+1e-7);
  const duration=s.preview?clamp(Number(ev.durationMs)||3060,260,3600):Math.round(Math.min(3600,s.n*31.25));
  const tasks=[image(s.artKey),image(s.notice?.artKey),image(accessory[s.id])];
  for (const [id,actions] of Object.entries(s.extra)) {
    const unit=units.get(id), actors=unit?.enemy?g.GBEnemyActors:g.GBActionsActors;
    if(unit) for (const action of actions) tasks.push(actors?.prepare?.(unit,action));
  }
  let next=0;
  return {
    id:s.id,duration,impacts:s.impacts,actions:s.actions,ready:Promise.all(tasks),
    camera(t){return camera(s,frame(t))},
    draw(ctx,t,frameUnits,paint,layer,sound) {
      const f=frame(t), cam=camera(s,f), back=layer==='before';
      c=ctx;low=c.canvas.width<=1000;
      if(back) {
        c.translate(cam.x,cam.y);c.scale(cam.z,cam.z);
        place(s,frameUnits,f,cam);
        while(next<cues.length && cues[next][0]<=f) {
          const [at,path,volume]=cues[next++];
          if(f-at<10) sound?.(path,volume,next);
        }
      }
      c.save();
      try {
        effects(s,frameUnits,f,back);
        if(!back) banner(s,f,cam);
      } finally {c.restore(); c=null}
    }
  };
}
g.GBActionDirector={init,plan};
})(window);
