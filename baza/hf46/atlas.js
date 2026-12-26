(function(g){'use strict';
const frameRate=24;
const atlas={rat:(()=>{
// Grivensburg · atlas format 2. Отсчёт кадров с нуля, +X вправо, +h вверх.
// Удар, контакт и конец рассчитываются на исходной шкале 24 кадра/с.
const frameRate=24,CONTACT=514;
const rig={
 idle:[760,4,475/851,225,364,-37],hero:[494,5,2/3,600,380,0],
 gather:[299,5,1.33,282,278,-8], push:[342,5,1.31,311,346,33],
 stretch:[358,5,1.439,185,405,-4],float:[323,5,1.413,286,396,24],
 reach:[317,4,1.347,300,365,-10],contact:[315,5,1.313,319,320,-32],
 support:[330,4,1.27,311,314,-38],fold:[341,5,1.25,270,291,-50],
 coil:[395,7,1.19,198,368,-14],wind:[325,6,1.134,250,342,-6],
 lift:[361,6,1.154,300,304,46],open:[352,5,1.31,260,389,0],
 snap:[379,6,1.345,264,403,0],catch:[348,5,1.20,295,325,-63],
 land:[376,5,1.177,248,357,0], alert:[400,6,.99,236,363,-23],
 shock:[390,5,1.11,232,360,-32],tense:[423,6,1.142,216,379,-35],
 sink:[400,6,1.12,202,369,-26],dead:[420,12,1.18,157,427,-18],
 dodge:[371,5,1.20,159,392,-22],whiff:[445,6,1.09,202,361,-20],
 brace:[376,6,1.04,232,346,-20],hurt:[237,5,1.26,325,273,-24],
 maw:[392,6,1.176,300,381,-6],crush:[402,6,1.176,300,381,-6]
};
rig.catch[0]=309;rig.dead[0]=382;rig.snap[0]=362;
for (const k of ['alert','brace','shock']) rig[k]=rig.idle.slice();
rig.wince=rig.idle.slice();
rig.grimace=rig.idle.slice();
const motions={},attacks=['bite','boost','empty'];
function frame(pose,x=CONTACT,h=0,angle=0,phase='Стойка',fx=''){return {pose,x,h,angle,phase,fx}}
function arc(at,text,kind){return {at,text,kind}}
function add(id,legacy,label,poster,len,gen,events=[],loop=false){
 const frames=Array.from({length:len},(_,t)=>gen(t));
 motions[id]={label,poster,legacy,frames,loop,events};
}
const gallop=[
 ['gather',0,0,'Толчок'],['push',0,-1,'Толчок'],['push',31,1,'Отрыв'],
 ['stretch',177,0,'Полёт'],['stretch',169,-3,'Полёт'],['float',54,-1,'Полёт'],
 ['reach',9,0,'Приземление'],['reach',0,0,'Опора'],['contact',0,0,'Опора'],
 ['support',0,0,'Перенос веса'],['fold',0,0,'Группировка'],['gather',0,0,'Группировка']
];
const F=(pose,x,phase,fx='')=>frame(pose,x,0,0,phase,fx);
function still(t){
 const cycle=t%60;
 return cycle>=22&&cycle<32?F('alert',CONTACT,'Насторожилась'):frame('idle')
}
add('rest','@rest','Стойка','idle',60,still,[],true);
add('run','@run','Бег','reach',24,t=>{
 const j=t%12,[p,h,a,phase]=gallop[j];
 return frame(p,2050-t*64,h,a,phase,j===6?'step':'')
},[],true);
function attack(t,id){
 const crit=id==='boost',miss=id==='empty',ht=crit?38:30,d=t-ht;
 if(t===0)return frame('idle',1300);
 if(t<13){const [p,h,a]=gallop[t-1];return frame(p,1296-(t-1)*58,h,a,'Разбег',t===7?'step':'')}
 if(t<18)return F(t<15?'land':'brace',[616,575,543,521,514][t-13],'Торможение',t===13?'step':'');
 if(t<20)return frame('idle');
 if(t<23)return F('brace',CONTACT,'Упор');
 if(t<25)return F('coil',526,'Подготовка');
 if(crit&&t<33)return F(t<29?'wind':'coil',530,'Накопление силы');
 if(d< -2)return F(d===-5?'wind':'lift',miss?585:532,'Толчок');
 if(miss){
  if(d<0)return frame('open',d===-2?531:486,d===-2?32:53,0,'Бросок');
  if(d<3)return frame('snap',[531,528,524][d],[40,28,14][d],0,'Промах',d===0?'whiff':'');
  if(d<7)return F('whiff',[530,528,526,524][d-3],'Промах',d===3?'step':'');
  if(d<10)return F('brace',522,'Торможение');
  if(d<14)return F('alert',518,'Возврат в стойку');
  return F('idle',CONTACT,'Рядом с целью')
 }
 if(d<0){
   const j=d+2;
   return crit?frame('maw',[450,353][j],[20,27][j],0,'Бросок'):frame('open',[445,355][j],[64,84][j],0,'Бросок')
 }
 if(d<(crit?6:4)){
   return crit?frame('crush',[362,362,362,362,369,389][d],[26,26,26,22,16,10][d],0,'Критический укус',d===0?'critical':''):
               frame('snap',[387,387,390,402][d],[77,77,73,56][d],0,'Укус',d===0?'hit':'')
 }
 const k=d-(crit?6:4);
 if(k<2)return F('catch',k?469:449,'Приземление',k===0?'step':'');
 if(k<5)return F('coil',[483,490,496][k-2],'Опора');
 if(k<8)return F('brace',505,'Упор');
 if(k<13)return F('alert',CONTACT,'Возврат в стойку');
 return F('idle',CONTACT,'Рядом с целью')
}
for(const [id,legacy,label,thumb,n,hit,kind] of [
 ['bite','punch','Укус','open',57,30,'hit'],
 ['boost','@boost','Критический укус','maw',65,38,'critical'],
 ['empty','@empty','Промах крысы','whiff',57,30,'whiff']
]){
 add(id,legacy,label,thumb,n,t=>attack(t,id),[arc(hit,label,kind)]);
 motions[id].meleeFrom=18;
}
function reaction(t,id){
 const heavy=id==='crit',whole=id==='block',part=id==='partial',evade=id==='miss';
 const d=t-(heavy?52:40);
 if(d< -12)return still(t);
 if(d< -6)return F('alert',CONTACT,'Угроза');
 if(evade){
  if(d< -4)return F('brace',CONTACT,'Уклонение');
  if(d< -2)return F('coil',536,'Пригнулась');
  if(d<7)return F('dodge',586,'Ушла под удар',d===0?'evade':'');
  if(d<11)return F('brace',565,'Подъём');
  if(d<14)return F('alert',535,'Возврат в стойку');
 }else if(whole||part){
  if(d< -3)return F('alert',CONTACT,'Подготовка');
  if(d<0)return F('brace',CONTACT,'Защита');
  if(whole){
   if(d<8)return F('brace',[524,538,546,549,549,549,548,545][d],'Полный блок',d===0?'block':'');
   if(d<12)return F('alert',530,'Снятие защиты');
  }else{
   if(d<3)return F('shock',[536,556,575][d],'Частичный блок',d===0?'partial':'');
   if(d<8)return F('tense',[590,602,602,602,601][d-3],'Отдача');
   if(d<12)return F('brace',575,'Опора');
   if(d<16)return F('alert',542,'Возврат в стойку');
  }
 }else{
  if(d<0)return F('idle',CONTACT,'Перед ударом');
  if(d<2)return F('shock',CONTACT+(d+1)*(heavy?44:21),heavy?'Тяжёлый удар':'Удар',d===0?(heavy?'heavy':'hurt'):'');
  if(heavy){
    if(d<10)return frame('hurt',[635,667,688,700,700,699,695,688][d-2],[7,14,15,12,8,3,0,0][d-2],0,'Потеря опоры');
    if(d<13)return F('land',676,'Приземление',d===10?'step':'');
    if(d<17)return F('dodge',663,'Припала к земле');
    if(d<20)return F('brace',636,'Подъём');
    if(d<23)return F('land',[611,588,568][d-20],'Шаг вперёд');
    if(d<27)return F('alert',538,'Возврат в стойку')
  }else{
    if(d<7)return F('tense',[570,583,589,589,587][d-2],'Отдача');
    if(d<11)return F('brace',570,'Опора');
    if(d<15)return F('alert',536,'Возврат в стойку')
  }
 }
 return frame('idle')
}
for(const [id,label,thumb,fx] of [
 ['hit','Получение удара','shock','hurt'],['crit','Тяжёлое попадание','hurt','heavy'],
 ['miss','Уклонение','dodge','evade'],['partial','Частичный блок','tense','partial'],
 ['block','Полный блок','brace','block']
])add(id,'@'+id,label,thumb,id==='crit'?90:78,t=>reaction(t,id),[arc(id==='crit'?52:40,label,fx)]);
// Две мимические позы. Перенос веса идёт непрерывно на общей шкале боя.
const flexTicks=40;
add('flex','@flex','Адский флекс','grimace',flexTicks,t=>{
 const phi=t*2*Math.PI/flexTicks;
 const deg=2.45*Math.sin(phi)+.28*Math.sin(2*phi),a=deg*Math.PI/180;
 const s=Math.sin(a),c=Math.cos(a),cy=rig.wince[3];
 const q=v=>Math.round(v*1000)/1000;
 // Поворот от пола. Крайняя опорная лапа остаётся на земле при смене наклона.
 const paw=s>0?198:-213;
 const x=CONTACT+cy*s+paw*(1-c);
 const h=paw*s+cy*(c-1);
 return frame(t<flexTicks/2?'wince':'grimace',q(x),q(h),q(deg),'Головокружение')
},[],true);
motions.flex.overlay={module:'dizzy.mjs',name:'drawDizzy',order:'afterSprite'};
// Вращение в наклонной плоскости. Вся анимация привязана к кадру клипа.
// Смерть идёт строго вниз. Опора на полу, направление и угол корпуса постоянны.
add('death','@dead','Смерть','dead',49,t=>{
 if(t<6)return F('idle',CONTACT,'Стойка');
 if(t<9)return F('shock',[522,535,541][t-6],'Удар',t===6?'fatal':'');
 if(t<14)return F('tense',554,'Вытянулась');
 if(t<20)return F('sink',554,'Осела');
 return F('dead',554,'Стоп-кадр');
},[arc(6,'Смертельный удар','fatal'),arc(20,'Стоп-кадр','hold')]);

return {rig,motions,attacks}})(), ratKing:(()=>{
// След ног босса и корона не входят в рост. За ноль взята точка удара перед щитом.
const CONTACT=1340,attacks=['bite','boost','empty'];
const rig={
 hero:[494,5,2/3,600,380,0],idle:[724.5,29,1440/917,649,822,-46],
 anger:[287,6,3.29,652,827,-43],growl:[276,6,3.30,677,828,-38],
 howl:[240,6,3.33,706,824,-44],roar:[285,6,3.345,708,821,-36],
 alert:[319,6,3.315,676,804,-42],brace:[247,6,3.283,640,820,-38],
 duck:[284,8,3.33,430,758,-32],dodge:[236,6,3.266,632,700,130],
 run1:[356,6,3.17,593,883,-30],run2:[296,6,3.19,603,684,-142],
 run3:[337,6,3.185,610,844,24],run4:[309,7,3.206,640,664,180],
 wind:[272,7,3.27,660,770,-32],high:[272,6,3.32,705,722,-28],
 strike:[380,6,3.37,600,845,72],follow:[354,10,3.45,481,828,22],
 crown:[299,6,3.31,710,813,-31],
 smash:[397,6,3.30,585,845,56],land:[341,9,3.30,547,902,-60],
 spent:[349,11,2.77,553,782,-44],kneel:[334,11,2.81,492,845,-126],
 fall:[341,9,3.31,358,1011,-123],dead:[348,13,3.69,275,1266,-28]
};
const motions={};
const arc=(at,text,kind)=>({at,text,kind});
const q=v=>Math.round(v*1000)/1000;
const F=(pose='idle',phase='Стойка',x=CONTACT,h=0,angle=0,fx='')=>({pose,x:q(x),h:q(h),angle:q(angle),phase,fx});
function add(id,legacy,label,poster,n,make,events=[],loop=false){
 const frames=Array.from({length:n},(_,t)=>make(t));
 motions[id]={label,poster,legacy,frames,loop,events}
}
add('rest','@rest','Стойка','idle',72,t=>F('idle','Стойка',CONTACT,0,.38*Math.sin(t*Math.PI/36)),[],true);
add('look','@look','Насторожился','alert',42,t=>{
 if(t<7||t>=35)return F();
 if(t<29)return F('alert','Прислушался');
 return F('idle','Возврат в стойку')
},[arc(7,'Насторожился','look')]);
// Две фазы опоры, чередуются передняя и дальняя лапа.
function stride(t,x){
 const j=t%16,k=(j+2)%16;
 const pose=['run1','run4','run3','run2'][Math.floor(k/4)];
 const lift=[28,8,0,0,0,0,26,65,71,33,0,0,0,0,12,39][j];
 return F(pose,lift?'Шаг':'Опора',x,lift,0,j===2||j===10?'step':'')
}
add('run','@run','Бег','run1',16,t=>stride(t,CONTACT+(15-t)*139),[],true);
function strike(t,id){
 const power=id==='boost',empty=id==='empty',contact=power?39:31,d=t-contact;
 if(!t)return F('idle','Стойка',CONTACT+2200);
 if(t<17)return stride(t-1,CONTACT+2200-(t-1)*134);
 if(t<20)return F(t<18?'land':'alert','Торможение',CONTACT+[88,28,6][t-17],0,0,t===17?'step':'');
 if(t<22)return F();
 if(power){
  if(t<25)return F('anger','Собрался');
  if(t<29)return F('wind','Замах');
  if(t<32)return F('high','Поднял лапу');
  if(d<-1)return F('crown','Замах двумя лапами');
  if(d===-1)return F('crown','Рывок',CONTACT-18,0,-1.7);
  if(d<4)return F('smash','Удар двумя лапами',CONTACT-[30,34,34,25][d],0,0,d===0?'critical':'');
  if(d<9)return F('land','Перенос веса',CONTACT-18,0,0,d===4?'fall':'');
  if(d<13)return F('duck','Опора');
 }else{
  if(t<25)return F('wind','Замах');
  if(d<-1)return F('high','Поднял лапу');
  if(d===-1)return F('high','Взмах',CONTACT,0,-2);
  if(d<4)return F('strike',empty?'Промах':'Удар лапой',CONTACT+(empty?127:-18),0,empty?2:0,d===0?(empty?'whiff':'hit'):'');
  if(d<9)return F('follow',empty?'Промах':'Пронос лапы',CONTACT+(empty?55:0),0,0,d===4?'step':'');
  if(d<13)return F('duck','Опора',CONTACT+(empty?32:0));
 }
 if(d<18)return F('alert','Возврат в стойку');
 return F('idle','Рядом с целью')
}
for(const [id,legacy,label,poster,n,hit,kind] of [
 ['bite','punch','Удар лапой','strike',57,31,'hit'],
 ['boost','@boost','Критический удар','smash',65,39,'critical'],
 ['empty','@empty','Промах короля','follow',57,31,'whiff']
]){
 add(id,legacy,label,poster,n,t=>strike(t,id),[arc(hit,label,kind)]);
 motions[id].meleeFrom=20
}
// При получении урона сначала сжимаются кулаки, затем вскидывается голова.
// Сила попадания задаёт длительность рёва. Без урона этой реакции нет.
function rage(d,kind){
 const r=kind==='heavy'?19:kind==='partial'?8:kind==='fatal'?10:13;
 if(d<3)return F('anger','Сжал кулаки',CONTACT,0,0,d===0?kind:'');
 if(d<6)return F('growl','Вскидывает голову');
 if(d<6+r)return F('roar','Рёв ярости');
 if(d<10+r)return F('howl','Рык');
 if(d<14+r)return F('growl','Опускает голову');
 if(d<18+r)return F('anger','Сжал кулаки');
 return F()
}
const hitFrames={hit:40,crit:52,partial:40,miss:40,block:40};
for(const [id,label,poster,kind] of [
 ['hit','Получение удара','roar','hurt'],['crit','Тяжёлое попадание','howl','heavy'],
 ['miss','Уклонение','duck','evade'],['partial','Частичный блок','growl','partial'],['block','Полный блок','brace','block']
]){
 const hit=hitFrames[id],damaged=!['block','miss'].includes(id);
 const events=[arc(hit,label,kind)];
 if(damaged)events.push(arc(hit+6,'Рёв','rage'));
 add(id,'@'+id,label,poster,hit+(id==='crit'?48:41),t=>{
  const d=t-hit;
  if(d< -12)return F();
  if(d< -5)return F('alert','Угроза');
  if(id==='miss'){
   if(d< -2)return F('dodge','Отклонился назад',CONTACT+62);
   if(d<7)return F('duck','Ушёл под удар',CONTACT+96,0,0,d===0?'evade':'');
   if(d<11)return F('land','Подъём',CONTACT+54);
   if(d<16)return F('alert','Возврат в стойку');
   return F()
  }
  if((id==='block'||id==='partial')&&d<0)return F('brace','Защита');
  if(d<0)return F('idle','Перед ударом');
  if(id==='block'){
   if(d<10)return F('brace','Полный блок',CONTACT,0,0,d===0?'block':'');
   if(d<16)return F('alert','Снял защиту');
   return F()
  }
  return rage(d,kind)
 },events)
}
add('flex','@flex','Адский флекс','idle',60,t=>{
 const a=t*Math.PI/30;
 return F('idle','Оглушение',CONTACT,0,1.64*Math.sin(a)+.14*Math.sin(2*a))
},[],true);
motions.flex.overlay={module:'dizzy.mjs',name:'drawKingDizzy',order:'afterSprite'};
add('death','@dead','Смерть','dead',60,t=>{
 if(t<6)return F();
 if(t<24)return rage(t-6,'fatal');
 if(t<27)return F('growl','Последний рык');
 if(t<32)return F('spent','Обессилел');
 if(t<37)return F('kneel','Упал на колени',CONTACT,0,0,t===32?'step':'');
 if(t<41)return F('fall','Осел на локти',CONTACT,0,0,t===37?'fall':'');
 return F('dead','Стоп-кадр')
},[arc(6,'Удар','fatal'),arc(12,'Рёв','rage'),arc(41,'Стоп-кадр','hold')]);

return {rig,motions,attacks}})()};
function drawDizzy(ctx,f,tick,length){
 const tau=Math.PI*2,phase=tau*tick/length,a=f.angle*tau/360;
 const c=Math.cos(a),s=Math.sin(a);
 const dx=-304,dy=-235;
 const x=f.x+dx*c-dy*s+8*Math.sin(phase-.8);
 const y=-f.h-225+dx*s+dy*c+5*Math.sin(phase*2-.35);
 const turn=2*phase-.65, tilt=.455+.042*Math.cos(phase);
 ctx.save();
 ctx.translate(x,y);
 ctx.rotate(-.095+.088*Math.sin(phase-.65));
 ctx.lineCap='round';ctx.lineJoin='round';
 const n=160,points=[];
 for(let j=0;j<=n;j++){
  const u=j/n,r=4+132*u,b=turn+(u-1)*tau*2.14;
  const px=r*Math.cos(b),py=r*tilt*Math.sin(b);
  const w=3.8+2.15*u+1.35*Math.sin(b)+.5*Math.cos(2*b);
  points.push([px,py,w])
 }
 // Цельный штрих с тёмным контуром и узким бликом на витке.
 function ribbon(pad,offset,color){
  ctx.beginPath();
  for(let side of [1,-1]){
   for(let k=0;k<=n;k++){
    const j=side===1?k:n-k;
    const [px,py,w]=points[j],l=points[Math.max(0,j-1)],r=points[Math.min(n,j+1)];
    const ux=r[0]-l[0],uy=r[1]-l[1],m=Math.sqrt(ux*ux+uy*uy);
    const z=side*(w+pad)/m;
    ctx.lineTo(px+uy*z,py-ux*z+offset)
   }
  }
  ctx.closePath();
  for(const j of [0,n]){
   const [px,py,w]=points[j];
   ctx.moveTo(px+w+pad,py+offset);ctx.arc(px,py+offset,w+pad,0,tau,false)
  }
  ctx.fillStyle=color;ctx.fill()
 }
 const gold=ctx.createLinearGradient(-90,-56,84,68);
 gold.addColorStop(0,'#fff3ad');gold.addColorStop(.42,'#ffdb6d');gold.addColorStop(1,'#ffb133');
 ribbon(2.85,1.3,'#422039');
 ribbon(.8,.7,'#bf6123');
 ribbon(-.22,-.58,gold);
 ctx.beginPath();
 for(const [px,py] of points)ctx.lineTo(px,py-1.6);
 ctx.lineWidth=2.3;ctx.strokeStyle='#fff8cf';ctx.stroke();
 ctx.restore()
}
// Лапы и хвост остаются на полу. Верх корпуса качается от пояса.
// Линия раздела проходит через талию и под свисающей кистью, вдали от суставов.
function drawKingIdle(ctx,image,frame){
 const scale=1440/917;
 ctx.save();ctx.translate(frame.x,-frame.h);ctx.scale(scale,scale);ctx.translate(-724.5,-1057);
 const render=()=>ctx.drawImage(image,0,0,1448,1086);
 if(!frame.angle){render();ctx.restore();return}
 function clip(upper){
  const y=upper?-200:1200;
  ctx.beginPath();ctx.moveTo(-200,y);ctx.lineTo(-200,745);
  ctx.lineTo(292,745);ctx.lineTo(456,621);ctx.lineTo(599,605);
  ctx.quadraticCurveTo(679,631,772,606);
  ctx.lineTo(795,649);ctx.lineTo(781,877);ctx.lineTo(984,884);
  ctx.lineTo(982,706);ctx.lineTo(1145,713);
  ctx.lineTo(1600,713);ctx.lineTo(1600,y);ctx.closePath();ctx.clip()
 }
 ctx.save();clip(false);render();ctx.restore();
 ctx.save();clip(true);ctx.translate(702,623);
 ctx.rotate(frame.angle*Math.PI/180);ctx.translate(-702,-623);render();ctx.restore();
 ctx.restore()
}
function drawKingDizzy(ctx,f,tick,length){
 const a=f.angle*Math.PI/180;
 // Следуем за короной по дуге поворота грудной клетки.
 const cx=f.x-470+990*Math.sin(a), cy=-f.h-1810-470*Math.sin(a);
 ctx.save();ctx.translate(cx,cy);ctx.scale(1.52,1.52);
 drawDizzy(ctx,{x:304,h:-460,angle:0},tick,length);
 ctx.restore()
}

function makeWolves(actor,rig){
 const boss=actor==='direwolf',height=boss?800:650,R=height/800,C=boss?939:787;
 const attacks=['bite','boost','empty'],motions={},stride=16*(boss?110:92);
 const ev=(at,text,kind)=>({at,text,kind}),rd=x=>Math.round(x*100)/100;
 const F=(pose='idle',phase='Стойка',x=C,h=0,angle=0,fx='')=>({pose,x:rd(x),h:rd(h),angle:rd(angle),phase,fx});
 const breathe=(t,x=C)=>F('idle','Стойка',x,0,.28*Math.sin(Math.PI*t/36));
 const clamp=t=>Math.min(1,Math.max(0,t)),mix=(x,y,t)=>x+(y-x)*clamp(t);
 function add(id,legacy,label,poster,N,draw,events=[],loop=false,properties={}){
  const frames=Array.from({length:N},(_,t)=>draw(t));
  motions[id]={legacy,label,poster,frames,events,loop,...properties};
 }
 add('rest','@rest','Стойка','idle',72,t=>breathe(t),[],true);
 add('look','@look','Насторожился','alert',42,t=>{
  if(t<6||t>=33)return F();
  if(t<10||t>=28)return F('idle','Взял след',C-6*R,0,-.6);
  return F('alert','Прислушался',C+26*R,0,.32*Math.sin(t*.32))
 },[ev(10,'Замер','look')]);
 function run(t,x){
  // Галоп. Два безопорных участка — после толчка и после переноса задних ног.
  if(t<2)return F('run1','Подбор лап',x,R*(26+14*t),-1);
  if(t<5)return F('run3','Толчок задними лапами',x,0,0,t===2?'step':'');
  if(t<7)return F('run6','Отрыв',x,R*(70+(t-5)*51),0);
  if(t<10)return F('run2','Полёт',x,R*[181,190,162][t-7],0);
  if(boss){
   if(t<12)return F('run5','Передние лапы вперёд',x,t===10?43:0,0,t===11?'step':'');
   return F('run4','Опора на передние лапы',x,0,0,t===12?'step':'')
  }
  if(t<13)return F('run4','Опора на передние лапы',x,0,0,t===10?'step':'');
  return F('run5','Перенос веса',x,0,0,t===13?'step':'')
 }
 add('run','@run','Бег','run2',16,t=>run(t,C+(15-t)*stride/16),[],true,{stride});
 for(const [id,key,label,poster,kind] of [
  ['bite','punch','Укус','snap','hit'],['boost','@boost','Критический укус','strike','critical'],['empty','@empty','Промах','clamp','whiff']]){
  const power=id==='boost',miss=id==='empty',mark=power?36:30;
  const contact=(boss?639:520)+(miss?259:power?-32:0);
  add(id,key,label,poster,mark+26,t=>{
    const d=t-mark;
    if(t<16)return run(t,C+(16-t)*stride/16);
    if(t<19)return F();
    if(d< -10)return F(power?'wind':'idle',power?'Поднялся на дыбы':'Прицел',C+R*42);
    if(d< -5)return F('coil','Присел перед рывком',C+R*45);
    if(d< -3)return F('run3','Толчок',C+R*19,0,0,d===-5?'step':'');
    if(d<0)return F('strike','Рывок',mix(C+27,Math.max(contact+46,C-96), (d+4)/3),R*(power?190:109),power?1:-2);
    if(d<3)return F('snap',miss?'Мимо цели':'Укус',contact+[29,7,0][d]*R,(power?124:58)*R,0,d===0?kind:'');
    if(d<(power?8:5))return F('clamp',miss?'Щёлкнул зубами':'Сомкнул челюсти',contact-26*R,(power?115:40)*R);
    if(d<10)return F('follow','Перенос веса',contact+14*R,0,0,d===(power?8:5)?'step':'');
    if(d<14)return F('brake','Упор передними лапами',C-(miss?0:88)*R,0,0,d===10?'step':'');
    if(d<19)return F('guard','Вернулся в стойку',C-22*R);
    return F()
  },[ev(mark,miss?'Промах':power?'Критический укус':'Укус',kind)],false,{meleeFrom:16})
 }
 for(const [id,label,poster,kind] of [
  ['hit','Получение удара','wince','hurt'],['crit','Тяжёлое попадание','hurt','heavy'],
  ['miss','Уклонение','dodge','evade'],['partial','Частичный блок','guard','partial'],['block','Полный блок','guard','block']]){
   const hard=id==='crit',avoid=id==='miss',block=id==='block',partial=id==='partial',mark=hard?52:40;
   add(id,'@'+id,label,poster,mark+(hard?42:32),t=>{
    const d=t-mark;
    if(d< -9)return breathe(t);
    if(avoid){
     if(d< -6||d>=19)return F();
     if(d< -3)return F('guard','Увидел замах');
     if(d<6)return F('dodge','Отпрянул',C+R*(d<0?100+47*(d+3):255),0,0,d===0?'evade':'');
     if(d<10)return F('coil','Пригнулся',C+145*R);
     return F('guard','Возврат',C+38*R)
    }
    if(d<0)return block||partial?F('guard','Сгруппировался',C+R*6):F();
    if(block)return d<10?F('guard','Устоял',C+(d<3?24:9)*R,0,0,d===0?'block':''):F();
    if(d<(partial?4:hard?3:6))return F('wince','Зажмурился от боли',C+R*(d===0?21:partial?40:63),0,0,d===0?kind:'');
    if(hard&&d<11)return F('hurt','Отбросило ударом',C+R*(140+9*(d-3)));
    if(hard&&d<16)return F('wince','Опустился на лапы',C+113*R,0,0,d===11?'step':'');
    if(d<(hard?23:partial?9:12))return F('guard','Пригнулся',C+R*(hard?64:17));
    return F()
   },[ev(mark,label,kind)])
 }
 add('flex','@flex','Адский флекс','idle',60,t=>{
  const a=Math.sin(Math.PI*t/15);return F('idle','Головокружение',C+R*3*a,0,.87*a)
 },[],true,{overlay:{module:'wolf.mjs',name:'drawWolfDizzy',order:'afterSprite'}});
 add('death','@dead','Смерть','down',56,t=>{
  if(t<6)return F();
  if(t<11)return F('wince','Последний удар',C+R*36,0,0,t===6?'fatal':'');
  if(t<19)return F('kneel','Лапы подогнулись',C+R*28,0,0,t===11?'step':'');
  if(t<25)return F('fall','Опустился на бок',C+R*11,0,0,t===19?'fall':'');
  return F('down','Без движения',C+R*5)
 },[ev(6,'Удар','fatal'),ev(25,'Стоп-кадр','hold')]);
 if(!boss){
  add('answer','@alert','Ответ на вой','howl',58,t=>{
   if(t<5||t>=51)return F();
   if(t<13||t>=43)return F('alert','Слышит вожака',C+24);
   return F('howl','Отвечает вожаку',C+58,0,.32*Math.sin((t-13)*.39))
  },[ev(13,'Вой','howl')])
 }else{
  add('howl','howl','Вой устрашения','howl',70,t=>{
   if(t<4||t>=61)return F();
   if(t<9)return F('coil','Собрался');
   if(t<15||t>=49&&t<55)return F('breath',t<15?'Вдох':'Выдох',C+33);
   if(t>=55)return F('alert','Прислушался',C+24);
   return F('howl','Вой вожака',C+73,0,.33*Math.sin(t*.41))
  },[ev(15,'Вой','howl')]);
  add('drop','@drop','Бросить мяч','idle',9,t=>{
    if(t<2)return F('idle','Мяч в пасти');
    if(t<6)return F('idle','Разжал челюсти',C-2,0,-.77);
    return F('idle','Мяч на земле')
  },[ev(2,'Выпустил мяч','drop'),ev(6,'Отскок','bounce')]);
  add('rage','@red','Бешенство','howl',65,t=>{
   if(t<5)return F();
   if(t<12)return F('guard','Напрягся');
   if(t<18)return F('rip','Рычит',C-10);
   if(t<24)return F('breath','Вдох',C+33);
   if(t<47)return F('howl',t<30?'Рёв ярости':'Глаза вспыхнули',C+73,0,.37*Math.sin((t-24)*.56));
   if(t<52)return F('breath','Выдох',C+33);
   if(t<58)return F('rip','Оскал',C+16);
   return F('idle','Бешенство')
  },[ev(12,'Рык','snarl'),ev(24,'Вой','howl'),ev(30,'Ярость','rage')],false,{rageFrom:30});
  makePounce();
 }
 function makePounce(){
  const pinX=167,hold=()=>F('pin','Удерживает цель',pinX);
  const prone=[0,'prone',-442,0];
  const rage={rageFrom:0};
  for(const miss of [false,true]){
   const id=miss?'leapMiss':'leap',mark=32;
   const targetTrack=miss?[[0,'hero',-210,0],[17,'brace',-210,0],[26,'brace',-243,0],[32,'brace',-578,0],[42,'brace',-578,0],[50,'hero',-476,0],[60,'hero',-210,0]]:
    [[0,'hero',-210,0],[16,'brace',-210,0],[32,'brace',-210,0],[33,'brace',-234,0],[34,'reel',-238,0],[36,'reel',-320,0],[37,'stagger',-372,0],[39,'stagger',-428,0],[40,'prone',-431,0],[43,'prone',-442,0]];
   const events=[ev(19,'Толчок','launch'),ev(mark,miss?'Промах':'Контакт',miss?'whiff':'catch'),ev(40,miss?'Посадка':'Захват',miss?'land':'pin')];
   add(id,miss?'@leapmiss':'leap',miss?'Прыжок мимо':'Прыжок','leap',miss?66:62,t=>{
    if(t<5)return F('idle','Выбрал цель',2590);
    if(t<10)return F('alert','Замер перед прыжком',2616);
    if(t<14)return F('guard','Перенёс вес назад',2625);
    if(t<19)return F('coil','Сжался для толчка',2634);
    if(t<21)return F('launch','Толчок задними лапами',2540-(t-19)*65,0,0,t===19?'step':'');
    // Координаты центра массы задают дугу. Нулевая высота — самая нижняя точка лап.
    if(t<32){
     const u=(t-20)/12, x=mix(2475,907,u);
     const cy=488+515*u+4*426*u*(1-u), key=t<25?'leap':t<28?'crest':'apex';
     return F(key,t<26?'Набор высоты':t<29?'Вершина прыжка':'Лапы вперёд',x,Math.max(0,cy-rig[key][3]),t<25?(t-22)*1.3:t<28?(t-26)*2:(t-28)*2.1)
    }
    const d=t-mark;
    if(miss){
     if(d<3)return F('impact','Цель ушла из-под лап',932-59*d,470-89*d,3,d===0?'whiff':'');
     if(d<6)return F('dive','Спуск',762-36*(d-3),[205,112,48][d-3]);
     if(d<8)return F('follow','Лапы касаются земли',669,0,0,d===6?'step':'');
     if(d<13)return F('brake','Торможение',741,0,0,d===8?'fall':'');
     if(d<18)return F('coil','Присел',799);
     if(d<23)return F('guard','Поднялся',879);
     return F()
    }
    if(d<4)return F('impact','Удар в щит',893-63*d,575-52*d,1+d*2,d===0?'catch':'');
    if(d<8)return F('dive','Сбивает с ног',[603,513,422,334][d-4],[362,267,194,109][d-4]);
    if(d<10)return F('land','Прижал к земле',251-25*(d-8),0,0,d===8?'fall':'');
    if(d<13)return F('pin','Захват',pinX);
    if(d<18)return F('maul','Сомкнул челюсти',pinX+51);
    return hold()
   },events,false,{...rage,targetTrack,...(miss?{}:{next:'@hold'})});
  }
  add('hold','@hold','Удержание','pin',48,t=>F('pin','Удерживает цель',pinX,0,.2*Math.sin(Math.PI*t/24)),[],true,{...rage,targetTrack:[prone]});
  add('tear','@tear','Разрывание','tug',48,t=>{
   if(t<5||t>=37)return hold();
   if(t<11||t>=19&&t<23)return F('maul','Схватил зубами',pinX+48,0,0,t===5?'maul':'');
   if(t<17||t>=23&&t<30)return F('tug','Рванул в сторону',pinX+29+(t%3)*5,0,0,t===11||t===23?'tear':'');
   return F('pin','Держит лапами',pinX)
  },[ev(5,'Хватка','maul'),ev(11,'Рывок','tear'),ev(23,'Рывок','tearAgain')],false,{...rage,targetTrack:[prone],next:'@hold'});
  add('release','@release','Освобождение','rip',50,t=>{
   if(t<6)return hold();
   if(t<11)return F('rip','Отпустил добычу',190+24*(t-6));
   if(t<16)return F('dodge','Отступил',348+68*(t-11),[5,33,55,40,9][t-11]);
   if(t<22)return F('guard','Опора',744+18*(t-16),0,0,t===16?'step':'');
   if(t<31)return F('alert','Ищет новую цель',C+19);
   return F()
  },[ev(6,'Отпустил','release')],false,{...rage,targetTrack:[prone,[12,'prone',-442,0],[13,'stagger',-430,0],[20,'rise',-346,0],[28,'brace',-272,0],[36,'hero',-210,0]]})
 }
 const groups=[['Движение',['rest','look','run']],['Атака',['bite','boost','empty']],
   ...(boss?[['Вожак',['drop','howl','rage']],['Бешенство',['leap','leapMiss','hold','tear','release']]]:[['Стая',['answer']]]),
   ['Реакции',['hit','crit','miss','partial','block']],['Состояния',['flex','death']]];
 return {motions,rig,attacks,groups,height}
}

function drawWolfDizzy(ctx,frame,tick,length,height){
 const k=height/650;
 ctx.save();ctx.translate(frame.x-442*k,-frame.h-691*k);ctx.scale(k,k);
 drawDizzy(ctx,{x:304,h:-460,angle:0},tick,length);ctx.restore()
}
// Один раз на каждую текстуру. Меняется только холодное свечение вокруг глаза.
function wolfRage(image,eye){
 if(!eye)return image;
 const c=document.createElement('canvas'),w=c.width=image.naturalWidth||image.width,h=c.height=image.naturalHeight||image.height;
 const ctx=c.getContext('2d');ctx.drawImage(image,0,0);
 const region=ctx.getImageData(0,0,w,h),d=region.data;
 for(let j=0;j<d.length;j+=4){
  if(!d[j+3])continue;
  const x=(j/4%w)-eye[0]*w,y=Math.floor(j/4/w)-eye[1]*h;
  if(Math.hypot(x,y)>w*.345)continue;
  const r=d[j],g=d[j+1],b=d[j+2];
  if(g<=r||b<=r+5)continue;
  let chroma=Math.min(b-r,(g-r)*1.8),k=Math.min(1,chroma/17)
  d[j]=r+(b-r)*k;
  d[j+1]=g+(r-g)*.84*k;
  d[j+2]=b+(r-b)*.98*k;
 }
 ctx.putImageData(region,0,0);return c;
}
// Состояние мяча хранится на одном экземпляре вожака, а не на отряде.
function firstAction(base,id,ready,drop,at){
 if(!ready)return base;
 if(['rest','look','run','flex'].includes(id))return {...base,carry:true};
 if(id==='drop')return {...base,carry:true,release:2};
 if(['leap','leapMiss','hold','tear','release','rage','flex'].includes(id))return base;
 const length=drop.frames.length;
 const events=[...drop.events.filter(e=>e.kind==='drop').map(e=>({...e,at:e.at+at})),...base.events.map(e=>({...e,at:e.at+length}))];
 const frames=[...base.frames.slice(0,at),...drop.frames,...base.frames.slice(at)];
 return {...base,frames,events,carry:true,release:at+2}
}
function jawFrame(image,sheet,map,ref,p){
 const r=map.poses[p];if(!r)return image;
 const c=document.createElement('canvas'),w=c.width=image.naturalWidth||image.width,h=c.height=image.naturalHeight||image.height;
 const ctx=c.getContext('2d'),s=(sheet.naturalWidth||sheet.width)/map.size;
 ctx.drawImage(image,0,0);
 const [u,v,l,b,x,y,sw,sh]=r;
 const a=Math.round(x*w/ref.w),d=Math.round(y*h/ref.h),dw=Math.round(sw*w/ref.w),dh=Math.round(sh*h/ref.h);
 ctx.clearRect(a,d,dw,dh);
 ctx.drawImage(sheet,u*s,v*s,l*s,b*s,a,d,dw,dh);
 return c
}
function drawBall(ctx,sheet,map,root,t){
 if(t<0||t>23)return;
 const r=44,s=(sheet.naturalWidth||sheet.width)/map.size;
 const [u,v,w,h]=map.ball;
 const x=root-657-17*Math.min(5,t)-8*Math.max(0,t-5);
 const y=t<4?254-13*t-10*t*t:t<9?r+39*Math.sin((t-4)*Math.PI/5):r;
 ctx.save();ctx.globalAlpha*=Math.max(0,Math.min(1,(23-t)/6));
 ctx.translate(x,0);ctx.fillStyle='#1c0b17a6';ctx.beginPath();ctx.ellipse(0,-3,r*.93,r*.21,0,0,Math.PI*2);ctx.fill();
 ctx.translate(0,-y);ctx.rotate(-t*.25);
 ctx.drawImage(sheet,u*s,v*s,w*s,h*s,-r,-r,2*r,2*r);
 ctx.restore()
}
function eyeFlare(ctx,frame,rig,dim,eye,amount){
 if(!eye||amount<=0)return;
 const {pose,x,h,angle}=frame,[anchor,base,scale,dy]=rig[pose],sz=dim[pose];
 const w=sz.w||sz[0],b=sz.h||sz[1];
 ctx.save();ctx.translate(x,-h-dy);ctx.rotate((angle||0)*Math.PI/180);
 ctx.translate((eye[0]*w-anchor)*scale,dy-(b-base-eye[1]*b)*scale);
 const grad=ctx.createRadialGradient(0,0,1,0,0,89);
 grad.addColorStop(0,'#ffce90');grad.addColorStop(.22,'#ff3512a1');grad.addColorStop(1,'#ff2d0800');
 ctx.globalAlpha*=amount;ctx.globalCompositeOperation='lighter';ctx.fillStyle=grad;ctx.fillRect(-90,-90,180,180);
 ctx.restore()
}

atlas.wolf=makeWolves("wolf",{"hero":[494,5,0.6666666666666666,600,380,0],"idle":[823,6,0.777512,327,567,-47],"alert":[763,6,0.75209,417,491,-60],"brake":[879,6,0.831706,369,593,-110],"clamp":[733,6,0.825732,461,546,-34],"coil":[994,6,0.724636,283,550,-145],"dodge":[900,6,0.787165,311,600,-81],"down":[975,6,0.736879,206,761,-33],"fall":[844,6,0.82046,222,626,-38],"follow":[662,6,0.855054,521,537,-4],"guard":[759,6,0.748361,315,564,22],"howl":[575,6,0.797786,398,452,15],"hurt":[665,6,0.79596,417,487,-20],"kneel":[908,6,0.705123,273,527,-88],"run1":[846,6,0.764964,363,543,-79],"run2":[945,6,0.823704,333,677,-70],"run3":[861,6,0.869998,432,658,-60],"run4":[703,6,0.872774,545,593,7],"run5":[858,4,0.783499,371,583,-62],"run6":[863,6,0.793936,291,603,-55],"snap":[806,6,0.830063,427,591,-50],"strike":[822,6,0.789051,392,561,-62],"wince":[807,6,0.764733,331,551,-40],"wind":[678,6,0.799269,418,488,-31]});
atlas.direwolf=makeWolves("direwolf",{"hero":[494,5,0.6666666666666666,600,380,0],"idle":[822,6,0.921679,394,673,-53],"alert":[711,6,0.985691,539,631,-41],"apex":[884,6,1.053832,358,802,-93],"brake":[1021,6,0.94496,318,732,-199],"breath":[656,6,0.959463,455,602,0],"clamp":[729,6,1.040403,565,708,-18],"coil":[871,6,0.88824,322,629,-115],"crest":[1105,6,0.954362,335,889,-124],"dive":[712,6,1.113686,659,692,-69],"dodge":[753,5,0.953952,383,665,-23],"down":[1041,6,0.920776,231,991,-66],"fall":[874,6,1.034102,262,777,-91],"follow":[698,6,1.04234,610,679,-17],"guard":[882,6,0.961468,326,728,-86],"howl":[564,6,1.013561,485,569,24],"hurt":[741,6,1.007185,460,660,-56],"impact":[837,6,0.959844,466,728,-41],"kneel":[814,6,0.916271,331,682,-32],"land":[913,6,0.989948,441,752,-117],"launch":[839,3,1.047395,488,785,-58],"leap":[793,6,1.168865,619,756,-135],"maul":[836,6,0.91593,435,610,-127],"pin":[810,6,0.970762,431,657,-99],"rip":[824,4,0.92961,372,698,-36],"run1":[855,6,0.930066,465,648,-117],"run2":[951,6,1.002884,401,848,-66],"run3":[815,6,1.062983,574,747,-84],"run4":[703,6,1.082137,659,738,11],"run5":[798,6,1.023171,483,758,-24],"run6":[912,6,1.017985,484,777,-116],"snap":[726,6,1.057867,582,723,-12],"strike":[836,6,1.010863,426,766,-44],"tug":[807,6,0.960731,439,653,-92],"wince":[826,5,0.915469,398,670,-55],"wind":[736,6,1.026728,488,677,-47]});
const victimRig={"brace":[542,6,0.888889,571,385,-79],"prone":[963,6,0.616361,157,570,3],"reel":[516,6,0.753481,499,384,13],"rise":[838,6,0.779543,379,476,-155],"stagger":[617,6,0.726504,400,434,6]};
const ballAtlas={"size":512,"cell":64,"poses":{"idle":[2,2,60,60,9,470,222,222],"alert":[66,2,60,60,9,205,192,192],"run1":[130,2,60,60,22,431,206,206],"run2":[194,2,60,60,64,288,250,250],"run3":[258,2,60,60,72,281,208,208],"run4":[322,2,60,60,14,461,200,200],"run5":[386,2,60,60,8,471,222,222],"run6":[450,2,60,60,117,267,222,222]},"ball":[2,66,60,60]};
const wolfEye={"idle":[0.0889,0.5006],"alert":[0.1001,0.1946],"apex":[0.1594,0.4664],"brake":[0.181,0.8052],"breath":[0.1145,0.0816],"clamp":[0.0973,0.5022],"coil":[0.15,0.6465],"crest":[0.181,0.2558],"dive":[0.1536,0.6049],"dodge":[0.1389,0.3597],"follow":[0.1003,0.5466],"guard":[0.1846,0.746],"howl":[0.1447,0.0973],"impact":[0.1366,0.5239],"land":[0.1754,0.7585],"launch":[0.1475,0.133],"leap":[0.198,0.151],"maul":[0.1258,0.7375],"pin":[0.2071,0.7313],"rip":[0.1306,0.158],"run1":[0.0981,0.4221],"run2":[0.117,0.4136],"run3":[0.1339,0.2915],"run4":[0.0946,0.4454],"run5":[0.09,0.5246],"run6":[0.1635,0.2968],"snap":[0.0919,0.4844],"strike":[0.1067,0.3217],"tug":[0.1703,0.413],"wind":[0.1258,0.1126]};

// Пакет для игры. Метод ZIP Store сохраняет отдельные WebP без перекодирования.

// Один актёр, один набор спрайтов. Координаты опор уже приведены к росту в бою.
function makeRaiders(actor,rig,opt){
 const bow=actor==='bowman',boss=actor==='chief',height=boss?1440:1200,K=height/1200,
   C=opt.distance, motions={},attacks=bow?[]:['bite','boost','empty'],stride=16*(boss?105:87);
 const ev=(at,text,kind)=>({at,text,kind}),round=v=>Math.round(v*100)/100;
 const F=(pose='idle',phase='Стойка',offset=0,h=0,angle=0,fx='')=>({pose,x:round(C+offset*K+(opt.x[pose]||0)),h:round(h*K),angle:round(angle),phase,fx});
 function add(id,legacy,label,poster,N,fn,events=[],loop=false,props={}){
   const frames=Array.from({length:N},(_,t)=>fn(t));
   motions[id]={legacy,label,poster,frames,events,loop,...props};
 }
 const stand=t=>F('idle','Стойка',0,0,.25*Math.sin(Math.PI*t/36));
 const ready=bow?'take':'alert';
 const prep=bow?'nock':'load', common=bow?'Приготовился':'Собрался';
 const rest=bow?'Взялся за стрелу':'Боевая стойка';
 const group=[['Движение',['rest','look','run']],['Атака',['bite','boost','empty']],['Приёмы',boss?['brace','shout']:['brace']],['Реакции',['hit','crit','miss','partial','block']],['Состояния',['stun','flex','death']]];
 add('rest','@rest','Стойка','idle',72,stand,[],true,{actor});
 add('look','@look','Насторожился',ready,42,t=>{
    if(t<6||t>=34)return F();
    if(t<10||t>=30)return F('idle','Заметил цель',0,0,-.48);
    return F(ready,bow?'Достал стрелу':'Следит за противником',0,0,.32*Math.sin(t*.28))
 },[ev(10,'Заметил цель','look')]);
 function running(t){
    const j=t%16, p=opt.run[Math.floor(j/4)];
    const x=stride*(1-j/16),h=[49,23,4,0,0,0,9,30][j%8];
    const frame=F(p,j%8<2||j%8>5?'Перенос ноги':'Опора',0,h,0,j%8===2?'step':'');
    frame.x+=x;return frame
 }
 add('run','@run','Бег','run1',16,running,[],true,{stride});
 if(!bow)for(const id of attacks){
   const power=id==='boost',miss=id==='empty',contact=power?38:30,kind=miss?'whiff':power?'critical':'hit',label=miss?'Промах':power?'Критический удар':boss?'Удар дубиной':'Удар дубинкой';
   add(id,id==='bite'?'punch':'@'+id,label,power?'crit':miss?'follow':'strike',power?65:57,t=>{
    if(t<16)return running(t);
    let d=t-contact;
    if(d<(power?-18:-11))return F('idle','Опора',0,0,-.35,t===16?'step':'');
    if(d<(power?-13:-8))return F('load','Поднимает дубину',0,0,.3);
    if(d<(power?-8:-2))return F('wind','Замах',0,0,.5*Math.sin(.47*d));
    if(d< -2)return F('crit','Перенёс вес назад',0,0,.62*Math.sin(.63*d));
    if(d<0)return F('swing','Взмах',0,0,d===-2?1:-1);
    if(d<(miss?2:power?4:5))return F('strike',miss?'Мимо цели':power?'Тяжёлый удар':'Контакт',0,0,0,d===0?kind:'');
    if(d<(power?11:miss?9:8))return F(power?'slam':'follow',power?'Удар вниз':miss?'Инерция замаха':'Довёл удар',0,0,0,power&&d===4?'fall':'');
    if(d<(power?15:miss?14:11))return F('follow','Упор на переднюю ногу');
    if(d<(power?21:miss?20:17))return F('alert','Поднял корпус');
    return F('idle',rest)
   },[ev(contact,miss?'Промах':power?'Критический удар':'Удар',kind)],false,{meleeFrom:16,impact:opt.contact})
 }
 else for(const id of ['bite','boost','empty']){
   const power=id==='boost',miss=id==='empty',fire=power?34:26,contact=fire+6,kind=miss?'whiff':power?'critical':'hit';
   const label=miss?'Промах':power?'Критический выстрел':'Выстрел', aim=miss?'high':'aim';
   const shot={from:fire,to:contact,tip:[C+opt.arrow[aim][0],opt.arrow[aim][1]],target:miss?[-216,-1270]:power?[-81,-860]:[50,-802],travel:opt.arrow[aim][2],miss,power};
   add(id,id==='bite'?'shoot':'@'+id,label,miss?'high':power?'release':'aim',power?63:55,t=>{
    if(t<3)return F('idle','Взялся за стрелу');
    if(t<6)return F('take','Достал стрелу');
    if(t<9)return F('nock','Положил стрелу на тетиву');
    if(t<12)return F('raise','Поднял лук');
    if(t<16)return F('draw','Натянул тетиву');
    if(t<fire)return F(aim,power?'Держит на прицеле':'Прицелился');
    if(t<contact+3)return F(miss?'highRelease':'release',t===fire?'Спустил тетиву':t<contact?'Полёт стрелы':miss?'Стрела прошла выше':'Попадание',0,0,0,t===fire?'shoot':t===contact?kind:'');
    if(t<contact+11)return F('follow','Опустил лук');
    return F('idle','Тянется за новой стрелой')
   },[ev(fire,'Выпуск','shoot'),ev(contact,miss?'Промах':power?'Критический удар':'Попадание',kind)],false,{ranged:true,shot})
 }
 add('brace','brace','Оборона','guard',32,t=>{
   if(t<5)return F();
   if(t<10)return F(prep,common);
   if(t<14)return F('guard','Прикрыл корпус');
   if(t<21)return F('block','Принял защитную стойку',0,0,0,t===14?'brace':'');
   return F('guard','Держит оборону')
 },[ev(14,'Оборона','brace')]);
 if(boss)add('shout','shout','Ярость бандитов','yell',63,t=>{
   if(t<6||t>=54)return F();
   if(t<11||t>=48)return F('alert','Собрался');
   if(t<17)return F('load','Вдохнул');
   if(t<43)return F('yell',t<24?'Запрокинул голову':'Боевой крик',0,0,.6*Math.sin((t-17)*.37),t===24?'shout':'');
   return F('load','Выдохнул')
 },[ev(24,'Боевой крик','shout')]);
 for(const [id,label,poster,kind] of [
   ['hit','Получение удара','hit','hurt'],['crit','Тяжёлое попадание','heavy','heavy'],['miss','Уклонение','dodge','evade'],['partial','Частичный блок','guard','partial'],['block','Полный блок','block','block']]){
   const hard=id==='crit',avoid=id==='miss',block=id==='block',partial=id==='partial',mark=hard?52:40;
   add(id,'@'+id,label,poster,hard?100:81,t=>{
    const d=t-mark;
    if(d< -9)return stand(t);
    if(avoid){
     if(d< -6||d>=20)return F();
     if(d< -3)return F('guard','Увидел замах');
     if(d<7)return F('dodge','Ушёл под удар',0,0,0,d===0?'evade':'');
     if(d<13)return F('guard','Поднимается');
     return F(bow?'follow':'alert','Возврат в стойку')
    }
    if(d<0)return block||partial?F('guard','Прикрылся'):F();
    if(block||partial){
     if(d<(block?9:3))return F('block',block?'Отразил удар':'Смягчил удар',0,0,d===1?.82:0,d===0?kind:'');
     if(block)return d<15?F('guard','Устоял'):F()
    }
    if(d<(hard?3:partial?7:6))return F('hit',partial?'Удар прошёл частично':'Принял удар',d<2?14:32,0,d===1?1:0,d===0?kind:'');
    if(hard&&d<11)return F('heavy',actor==='bandit'?'Согнулся от боли':'Отброшен назад',68+8*Math.min(4,d-3),actor==='bandit'?0:[7,14,18,14,9,4,0,0][d-3]);
    if(hard&&d<18)return F('kneel','Опустился на колено',125,0,0,d===11?'step':'');
    if(d<(hard?25:13))return F('guard','Восстанавливает равновесие',hard?68:16);
    if(hard&&d<30)return F(bow?'follow':'alert','Возврат в стойку');
    return F()
   },[ev(mark,label,kind)])
 }
 add('stun','@stun','Стан','idle',60,t=>{
   const a=Math.sin(Math.PI*t/30);return F('idle','Головокружение',0,0,1.25*a)
 },[],true,{overlay:{module:'raider.mjs',name:'drawRaiderDizzy',head:opt.head,order:'afterSprite'}});
 // Ten drawings, each held on the 24 fps combat timeline. The third and eighth
 // silhouettes hit opposite beats, with a short airborne change of support.
 const dance=[
   [0,'Вприсядку'],[3,'Колено вверх'],[5,'Выброс влево'],[9,'Подобрал ногу'],[11,'Присел'],
   [14,'Подскок'],[18,'Смена ноги'],[20,'Выброс вправо'],[24,'Подобрал ногу'],[26,'Грудь колесом']
 ];
 add('flex','@flex','Адский флекс','d03',30,t=>{
  let j=0;while(j<9&&dance[j+1][0]<=t)++j;
  const [at,phase]=dance[j],p='d'+String(j+1).padStart(2,'0');
  const lift=j===5?[45,118,123,58][t-at]:0;
  return F(p,phase,0,lift,0,t===0||t===11||t===18||t===26?'step':'');
 },[ev(5,'Влево','danceLeft'),ev(14,'Подскок','danceHop'),ev(20,'Вправо','danceRight')],true);
 add('death','@dead','Смерть','dead',60,t=>{
   if(t<6)return F();
   if(t<9)return F('hit','Смертельный удар',22,0,0,t===6?'fatal':'');
   if(t<14)return F('heavy','Пошатнулся',36+7*(t-9));
   if(t<21)return F('kneel','Подогнулись ноги',76,0,0,t===14?'step':'');
   if(t<26)return F('fall','Падает',64);
   return F('dead','Без движения',44,0,0,t===26?'fall':'')
 },[ev(6,'Удар','fatal'),ev(26,'Падение','fall')]);
 return {motions,rig,attacks,groups:group,height,opt}
}
function drawRaiderDizzy(ctx,f,t,length,head){
 const [x,y,r]=head;
 ctx.save();ctx.translate(f.x+x+f.angle*9,-f.h-y);
 ctx.scale(r,r);drawDizzy(ctx,{x:304,h:-460,angle:0},t,length);ctx.restore()
}
// The arrow leaves the nock on the first unstrung-hand drawing.
// The event marks contact, not the start of the trajectory.
function drawBanditArrow(ctx,q,t,offsetX=0,showTarget=true){
 if(t<q.from)return;
 const n=q.to-q.from,dt=t-q.from,u=(dt+1)/(n+1),v=q.miss?u:Math.min(1,u);
 if(v>1.52||!showTarget&&u>1)return;
 const [X,Y]=q.tip,[tx,ty]=q.target,arc=q.miss?22:31;
 const x=X+(tx-X)*v+(u>=1?offsetX:0),y=Y+(ty-Y)*v-4*arc*v*(1-v);
 const a=Math.atan2(Y-ty+4*arc*(1-2*v),X-tx)+(u>=1&&!q.miss?.043*Math.sin((t-q.to)*2.8)*Math.exp(-.49*(t-q.to)):0);
 ctx.save();ctx.translate(x,y);ctx.rotate(a);
 const L=q.travel;
 if(v<1||q.miss){
   let g=ctx.createLinearGradient(0,0,L*1.46,0);
   g.addColorStop(0,'rgba(255,233,180,0)');g.addColorStop(.5,q.power?'rgba(249,191,84,.7)':'rgba(247,229,183,.4)');g.addColorStop(1,'rgba(239,217,180,0)');
   ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(60,0);ctx.lineTo(L*.75,-11);ctx.lineTo(L*1.46,0);ctx.lineTo(L*.75,11);ctx.fill()
 }
 function ln(x1,y1,x2,y2,w,color){ctx.strokeStyle=color;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke()}
 function ply(c,p){ctx.beginPath();ctx.moveTo(p[0],p[1]);for(let j=2;j<p.length;j+=2)ctx.lineTo(p[j],p[j+1]);ctx.closePath();ctx.fillStyle=c;ctx.fill();ctx.strokeStyle='#2a1b17';ctx.lineWidth=2;ctx.stroke()}
 const embed=v>=1&&!q.miss,front=embed?(q.power?148:55):0;
 ln(front+9,0,L,0,10,'#271816');ln(front+9,0,L,0,5.5,'#986741');ln(front+10,-2,L,-2,2,'#cea269');
 if(!embed){
  ply('#665f57',[0,0,41,-12,33,0,41,12]);ln(6,0,35,-6,3,'#e0d2ba');
  for(let k=40;k<65;k+=6)ln(k,-4,k+2,4,3,'#d6b88f')
 }
 for(let side of [-1,1]){
   ctx.save();ctx.scale(1,side);
   ply('#b59c77',[L-108,2,L-83,16,L-48,19,L-42,13,L-45,19,L-18,21,L-25,3]);
   for(let j=0;j<7;j++)ln(L-87+j*9,4,L-71+j*9,16,1.6,'#635140');
   ctx.restore()
 }
 ctx.restore()
}
function drawBanditCall(ctx,f,t,src){
 if(t<0||t>17)return;
 const [sx,sy]=src;
 ctx.save();ctx.translate(f.x+sx,-sy);ctx.rotate(.6);
 ctx.lineCap='round';
 for(let j=0;j<3;j++){
  let v=(t-j*3)/12;
  if(v<=0||v>=1)continue;
  ctx.globalAlpha=.7*Math.sin(v*Math.PI);ctx.strokeStyle='#ffdea0';ctx.lineWidth=7*(1-v)+1;
  ctx.beginPath();ctx.arc(0,0,50+v*322,Math.PI-.48,Math.PI+.48);ctx.stroke()
 }
 ctx.restore()
}

atlas.bandit=makeRaiders("bandit",{"hero":[494,5,0.6666666666666666,600,380,0],"idle":[560,6,0.949367,576,475,76],"alert":[466,7,0.947023,585,443,0],"run1":[565,3,1.000914,526,260,-436],"run2":[538,7,0.892776,564,260,-70],"run3":[578,7,1.051011,524,260,-496],"run4":[379,7,0.874633,573,260,4],"load":[605,7,0.904098,529,500,0],"wind":[580,7,0.968992,588,588,0],"swing":[935,7,0.995143,466,569,0],"strike":[1025,7,0.998878,427,666,0],"follow":[674,7,0.87594,447,606,0],"crit":[465,7,0.998412,588,486,0],"slam":[949,7,1.004878,297,1003,0],"guard":[611,7,0.83444,477,529,0],"block":[704,7,0.812281,436,443,0],"dodge":[868,7,0.788739,314,713,0],"hit":[639,7,0.912239,511,322,0],"heavy":[726,7,0.868027,516,301,0],"kneel":[651,7,0.750058,407,500,0],"fall":[686,7,0.790678,375,533,0],"dead":[1040,7,0.662239,140,648,0],"d01":[588,7,0.730434,449,261,0],"d02":[652,7,0.843348,526,260,0],"d03":[1048,5,0.888779,430,260,0],"d04":[846,7,0.820254,502,260,0],"d05":[595,7,0.731195,449,260,0],"d06":[534,7,0.802827,474,260,0],"d07":[465,7,0.929362,575,260,0],"d08":[420,7,0.863138,416,260,0],"d09":[414,7,0.9123,567,260,0],"d10":[569,7,0.833371,509,496,0]},{"distance":1070,"contact":[63,-730],"x":{"idle":72,"load":89,"alert":100,"wind":62,"strike":0,"follow":-35,"crit":131,"swing":16,"slam":-189,"block":67,"guard":101,"hit":158,"heavy":173,"kneel":132,"run4":0,"run3":0,"run2":0,"run1":0,"dead":238,"fall":166,"d01":112,"d02":220,"d03":220,"d04":220,"d05":72,"d06":72,"d07":-106,"d08":-106,"d09":-106,"d10":72},"head":[-49,1310,1.04],"feet":{"idle":[-282,466],"alert":[-326,355],"run1":[-436],"run2":[-70],"run3":[-496],"run4":[4],"load":[-376,399],"wind":[-462,475],"swing":[-444,465],"strike":[-520,565],"follow":[-544,-272,508],"crit":[-370,395],"slam":[-818,-154,218,880],"guard":[-403,431],"block":[-316,354],"dodge":[-470,-49,159,603],"hit":[-199,210],"heavy":[-186,229],"kneel":[-347,217],"fall":[-325,266],"dead":[-290],"d01":[-164,104],"d02":[0],"d03":[0],"d04":[0],"d05":[0],"d06":[0],"d07":[0],"d08":[0],"d09":[0],"d10":[-371,367]},"run":["run1","run2","run3","run4"]});
atlas.bowman=makeRaiders("bowman",{"hero":[494,5,0.6666666666666666,600,380,0],"idle":[459,7,0.96,588,413,-45],"run1":[495,7,1.052529,519,260,-412],"run2":[508,7,0.922353,564,260,-69],"run3":[569,7,1.104082,519,260,-506],"run4":[333,7,0.928683,569,260,-11],"follow":[659,7,0.946206,569,414,0],"take":[504,7,0.949493,588,412,0],"nock":[528,7,0.858947,588,383,0],"raise":[541,7,0.956718,569,420,0],"draw":[587,7,0.949886,588,417,0],"aim":[623,7,0.939235,588,410,0],"release":[595,7,0.932241,588,408,0],"high":[584,7,0.964141,588,419,0],"highRelease":[545,7,0.965528,588,420,0],"guard":[523,7,0.876802,532,441,0],"block":[552,7,0.886954,462,415,0],"dodge":[786,7,0.912706,345,754,0],"hit":[494,7,0.961163,562,347,0],"heavy":[504,7,0.942942,564,361,0],"kneel":[501,7,0.936164,457,491,0],"fall":[648,7,0.800105,360,544,0],"dead":[1023,7,0.683656,140,657,0],"d01":[478,7,0.923232,528,282,0],"d02":[465,7,1.016862,588,260,0],"d03":[724,7,1.128439,525,260,0],"d04":[496,7,1.148045,534,260,0],"d05":[483,7,0.897936,517,312,0],"d06":[463,7,1.030938,585,260,0],"d07":[334,7,0.990886,588,260,0],"d08":[226,7,1.138794,535,260,0],"d09":[291,7,0.932535,554,260,0],"d10":[452,7,1.041991,588,439,0]},{"distance":2240,"x":{"take":-40,"nock":-50,"aim":-38,"draw":-38,"release":-38,"raise":-38,"high":-38,"follow":-38,"highRelease":-38,"run4":0,"run3":0,"run2":0,"run1":0,"dead":134,"fall":58,"kneel":34,"hit":18,"heavy":49,"guard":-22,"block":-13,"d01":0,"d02":178,"d03":178,"d04":178,"d05":0,"d06":0,"d07":-178,"d08":-178,"d09":-178,"d10":0},"head":[-40,1360,1],"arrow":{"aim":[-618,-936,624],"high":[-598,-1112,620]},"feet":{"idle":[-347,289],"run1":[-412],"run2":[-69],"run3":[-506],"run4":[-11],"follow":[-304,332],"take":[-300,331],"nock":[-268,302],"raise":[-307,336],"draw":[-306,334],"aim":[-299,330],"release":[-299,328],"high":[-307,337],"highRelease":[-308,337],"guard":[-323,359],"block":[-251,313],"dodge":[-525,630],"hit":[-239,272],"heavy":[-249,278],"kneel":[0],"fall":[0],"dead":[-124,656],"d01":[-184,181],"d02":[0],"d03":[0],"d04":[0],"d05":[-123,192],"d06":[-90,91],"d07":[0],"d08":[0],"d09":[0],"d10":[-333,330]},"run":["run1","run2","run3","run4"]});
atlas.chief=makeRaiders("chief",{"hero":[494,5,0.6666666666666666,600,380,0],"idle":[558,6,1.210084,691,577,121],"alert":[543,7,1.206095,706,534,0],"run1":[543,1,1.343058,641,260,-561],"run2":[522,7,1.182193,688,260,-80],"run3":[606,7,1.331971,626,260,-622],"run4":[450,7,1.062407,686,260,-16],"load":[556,7,1.183775,686,642,0],"wind":[439,7,1.40856,706,645,0],"swing":[695,7,1.433724,706,859,0],"strike":[1193,7,1.351064,549,761,0],"follow":[819,7,1.290629,522,1097,0],"crit":[488,7,1.308934,706,667,0],"slam":[878,7,1.15797,466,1066,0],"yell":[628,7,1.17558,706,586,0],"guard":[608,7,1.190827,698,605,0],"block":[526,7,1.088879,602,600,0],"dodge":[838,7,1.217181,428,804,0],"hit":[631,7,1.19565,629,577,0],"heavy":[655,7,1.230684,682,717,0],"kneel":[618,7,1.15158,536,737,0],"fall":[712,7,0.958035,449,568,0],"dead":[1041,7,0.826923,140,810,0],"d01":[619,7,1.003552,542,433,0],"d02":[634,7,1.146245,696,260,0],"d03":[1102,7,1.160164,542,260,0],"d04":[698,7,1.122864,662,260,0],"d05":[546,7,1.008287,526,470,0],"d06":[529,7,1.115807,634,260,0],"d07":[326,7,1.155378,696,260,0],"d08":[286,7,1.129363,528,260,0],"d09":[319,7,1.112006,662,260,0],"d10":[548,7,1.132075,662,561,0]},{"distance":1686,"contact":[83,-835],"x":{"idle":0,"load":93,"alert":94,"wind":84,"swing":-58,"strike":0,"follow":-252,"crit":78,"slam":-242,"yell":92,"block":50,"guard":82,"run1":0,"run2":0,"run3":0,"run4":0,"dead":126,"fall":100,"kneel":82,"hit":101,"heavy":68,"dodge":36,"d01":0,"d02":249,"d03":249,"d04":249,"d05":0,"d06":0,"d07":-249,"d08":-249,"d09":-249,"d10":0},"head":[-114,1570,1.22],"voice":[-187,1348],"feet":{"idle":[-290,590],"alert":[-378,418],"run1":[-561],"run2":[-80],"run3":[-622],"run4":[-16],"load":[-498,487],"wind":[-477,518],"swing":[-673,733],"strike":[-585,617],"follow":[-938,-393,940],"crit":[-510,531],"slam":[-849,140,937],"yell":[-433,461],"guard":[-434,467],"block":[-452,455],"dodge":[-599,-222,657],"hit":[-414,458],"heavy":[-545,573],"kneel":[-568,184],"fall":[0],"dead":[-148],"d01":[-274,270],"d02":[0],"d03":[0],"d04":[0],"d05":[-310,294],"d06":[0],"d07":[0],"d08":[0],"d09":[0],"d10":[-397,400]},"run":["run1","run2","run3","run4"]});
const dims={"rat":{"idle":{"w":1509,"h":861},"alert":{"w":1509,"h":861},"gather":{"w":696,"h":406},"push":{"w":736,"h":438},"stretch":{"w":763,"h":275},"float":{"w":761,"h":357},"reach":{"w":704,"h":403},"contact":{"w":741,"h":454},"support":{"w":736,"h":451},"fold":{"w":803,"h":416},"brace":{"w":1509,"h":861},"dodge":{"w":747,"h":328},"shock":{"w":1509,"h":861},"tense":{"w":776,"h":393},"hurt":{"w":532,"h":520},"coil":{"w":733,"h":457},"land":{"w":756,"h":468},"wind":{"w":677,"h":460},"lift":{"w":709,"h":490},"open":{"w":752,"h":378},"snap":{"w":772,"h":391},"catch":{"w":724,"h":491},"maw":{"w":756,"h":455},"crush":{"w":761,"h":456},"whiff":{"w":857,"h":405},"wince":{"w":1509,"h":861},"grimace":{"w":1509,"h":861},"sink":{"w":746,"h":389},"dead":{"w":775,"h":331},"hero":{"w":989,"h":1815}},"ratKing":{"idle":{"w":1448,"h":1086},"alert":{"w":629,"h":525},"run1":{"w":705,"h":488},"run2":{"w":648,"h":499},"run3":{"w":695,"h":494},"run4":{"w":669,"h":521},"brace":{"w":589,"h":496},"dodge":{"w":598,"h":536},"duck":{"w":657,"h":361},"land":{"w":682,"h":452},"wind":{"w":600,"h":544},"high":{"w":594,"h":559},"strike":{"w":718,"h":457},"follow":{"w":713,"h":378},"crown":{"w":629,"h":556},"smash":{"w":732,"h":508},"anger":{"w":609,"h":503},"growl":{"w":601,"h":524},"roar":{"w":597,"h":555},"howl":{"w":563,"h":545},"spent":{"w":666,"h":577},"kneel":{"w":667,"h":510},"fall":{"w":692,"h":299},"dead":{"w":739,"h":212}},"wolf":{"idle":{"w":1695,"h":849},"alert":{"w":1518,"h":1004},"run1":{"w":1651,"h":845},"run2":{"w":1911,"h":728},"run3":{"w":1760,"h":876},"run4":{"w":1580,"h":970},"run5":{"w":1730,"h":886},"run6":{"w":1765,"h":739},"guard":{"w":1753,"h":870},"dodge":{"w":1772,"h":874},"coil":{"w":1764,"h":870},"strike":{"w":1652,"h":852},"snap":{"w":1656,"h":873},"clamp":{"w":1537,"h":974},"follow":{"w":1461,"h":995},"brake":{"w":1659,"h":931},"wind":{"w":1421,"h":1004},"wince":{"w":1676,"h":860},"hurt":{"w":1422,"h":1076},"kneel":{"w":1739,"h":862},"fall":{"w":1773,"h":649},"down":{"w":2066,"h":678},"howl":{"w":1319,"h":1155}},"direwolf":{"idle":{"w":1699,"h":883},"alert":{"w":1488,"h":1007},"run1":{"w":1620,"h":950},"run2":{"w":1966,"h":723},"run3":{"w":1635,"h":940},"run4":{"w":1585,"h":970},"run5":{"w":1722,"h":875},"run6":{"w":1774,"h":876},"guard":{"w":1761,"h":819},"dodge":{"w":1620,"h":884},"coil":{"w":1647,"h":894},"strike":{"w":1762,"h":802},"snap":{"w":1589,"h":927},"clamp":{"w":1582,"h":920},"follow":{"w":1515,"h":966},"brake":{"w":1801,"h":801},"wind":{"w":1534,"h":977},"wince":{"w":1701,"h":887},"hurt":{"w":1524,"h":999},"kneel":{"w":1731,"h":834},"fall":{"w":1747,"h":627},"down":{"w":2153,"h":640},"breath":{"w":1458,"h":993},"howl":{"w":1306,"h":1141},"pin":{"w":1574,"h":934},"maul":{"w":1550,"h":979},"tug":{"w":1580,"h":937},"launch":{"w":1742,"h":887},"leap":{"w":1505,"h":947},"crest":{"w":2166,"h":692},"apex":{"w":1769,"h":699},"impact":{"w":1764,"h":880},"dive":{"w":1445,"h":1053},"land":{"w":1767,"h":882},"rip":{"w":1746,"h":880}},"bandit":{"idle":{"w":1120,"h":1276},"run1":{"w":1152,"h":1103},"run2":{"w":1071,"h":1328},"run3":{"w":1167,"h":1052},"run4":{"w":1037,"h":1377},"guard":{"w":1216,"h":1204},"block":{"w":1227,"h":1131},"dodge":{"w":1728,"h":843},"hit":{"w":1179,"h":1181},"heavy":{"w":1061,"h":1251},"kneel":{"w":1288,"h":1144},"fall":{"w":1439,"h":1002},"dead":{"w":2081,"h":540},"d01":{"w":1119,"h":1293},"d02":{"w":1018,"h":1312},"d03":{"w":1408,"h":1018},"d04":{"w":1122,"h":1289},"d05":{"w":1145,"h":1293},"d06":{"w":1062,"h":1244},"d07":{"w":948,"h":1302},"d08":{"w":1520,"h":1016},"d09":{"w":1173,"h":1307},"d10":{"w":1138,"h":1285},"alert":{"w":915,"h":1301},"load":{"w":1134,"h":1233},"wind":{"w":1160,"h":1303},"swing":{"w":1481,"h":988},"strike":{"w":1661,"h":904},"follow":{"w":1335,"h":1077},"crit":{"w":949,"h":1529},"slam":{"w":1898,"h":628}},"bowman":{"idle":{"w":918,"h":1304},"run1":{"w":1165,"h":1041},"run2":{"w":1025,"h":1288},"run3":{"w":1138,"h":993},"run4":{"w":956,"h":1289},"guard":{"w":1005,"h":1278},"block":{"w":1026,"h":1098},"dodge":{"w":1572,"h":800},"hit":{"w":929,"h":1231},"heavy":{"w":930,"h":1260},"kneel":{"w":1002,"h":1031},"fall":{"w":1392,"h":950},"dead":{"w":2046,"h":582},"d01":{"w":1001,"h":1204},"d02":{"w":958,"h":1272},"d03":{"w":1089,"h":982},"d04":{"w":863,"h":982},"d05":{"w":1007,"h":1212},"d06":{"w":947,"h":1195},"d07":{"w":1036,"h":1250},"d08":{"w":968,"h":992},"d09":{"w":958,"h":1250},"d10":{"w":940,"h":1299},"take":{"w":978,"h":1312},"nock":{"w":955,"h":1438},"raise":{"w":963,"h":1253},"draw":{"w":1009,"h":1330},"aim":{"w":1042,"h":1346},"release":{"w":1016,"h":1356},"follow":{"w":1078,"h":1266},"high":{"w":1001,"h":1371},"highRelease":{"w":962,"h":1375}},"chief":{"idle":{"w":1116,"h":1202},"run1":{"w":1167,"h":1001},"run2":{"w":1023,"h":1226},"run3":{"w":1375,"h":992},"run4":{"w":1031,"h":1359},"guard":{"w":1094,"h":1234},"block":{"w":1054,"h":1164},"dodge":{"w":1468,"h":745},"hit":{"w":1093,"h":1109},"heavy":{"w":1211,"h":1167},"kneel":{"w":1230,"h":983},"fall":{"w":1401,"h":990},"dead":{"w":2083,"h":637},"d01":{"w":1222,"h":1139},"d02":{"w":1042,"h":1278},"d03":{"w":1471,"h":987},"d04":{"w":1023,"h":1242},"d05":{"w":1197,"h":1099},"d06":{"w":1064,"h":1196},"d07":{"w":992,"h":1268},"d08":{"w":1488,"h":987},"d09":{"w":1026,"h":1254},"d10":{"w":1043,"h":1232},"alert":{"w":1003,"h":1260},"load":{"w":1079,"h":1221},"wind":{"w":879,"h":1298},"swing":{"w":1267,"h":1122},"strike":{"w":1732,"h":859},"follow":{"w":1627,"h":856},"crit":{"w":975,"h":1285},"slam":{"w":1754,"h":852},"yell":{"w":1106,"h":1280}},"props":{"ball":{"w":512,"h":128}},"victim":{"brace":{"w":1008,"h":1176},"prone":{"w":2151,"h":715},"reel":{"w":1186,"h":1227},"rise":{"w":1421,"h":1013},"stagger":{"w":1389,"h":1070}}},paths={"rat":{"idle":"assets/animations/combat/enemies/fat_rat/idle/512/idle.webp","alert":"assets/animations/combat/enemies/fat_rat/idle/512/alert.webp","gather":"assets/animations/combat/enemies/fat_rat/run/512/gather.webp","push":"assets/animations/combat/enemies/fat_rat/run/512/push.webp","stretch":"assets/animations/combat/enemies/fat_rat/run/512/stretch.webp","float":"assets/animations/combat/enemies/fat_rat/run/512/float.webp","reach":"assets/animations/combat/enemies/fat_rat/run/512/reach.webp","contact":"assets/animations/combat/enemies/fat_rat/run/512/contact.webp","support":"assets/animations/combat/enemies/fat_rat/run/512/support.webp","fold":"assets/animations/combat/enemies/fat_rat/run/512/fold.webp","brace":"assets/animations/combat/enemies/fat_rat/block/512/brace.webp","dodge":"assets/animations/combat/enemies/fat_rat/dodge/512/dodge.webp","shock":"assets/animations/combat/enemies/fat_rat/hit/512/shock.webp","tense":"assets/animations/combat/enemies/fat_rat/hit/512/tense.webp","hurt":"assets/animations/combat/enemies/fat_rat/heavy_hit/512/hurt.webp","coil":"assets/animations/combat/enemies/fat_rat/attack/512/coil.webp","land":"assets/animations/combat/enemies/fat_rat/attack/512/land.webp","wind":"assets/animations/combat/enemies/fat_rat/attack/512/wind.webp","lift":"assets/animations/combat/enemies/fat_rat/attack/512/lift.webp","open":"assets/animations/combat/enemies/fat_rat/attack/512/open.webp","snap":"assets/animations/combat/enemies/fat_rat/attack/512/snap.webp","catch":"assets/animations/combat/enemies/fat_rat/attack/512/catch.webp","maw":"assets/animations/combat/enemies/fat_rat/critical/512/maw.webp","crush":"assets/animations/combat/enemies/fat_rat/critical/512/crush.webp","whiff":"assets/animations/combat/enemies/fat_rat/miss/512/whiff.webp","wince":"assets/animations/combat/enemies/fat_rat/stun/512/wince.webp","grimace":"assets/animations/combat/enemies/fat_rat/stun/512/grimace.webp","sink":"assets/animations/combat/enemies/fat_rat/death/512/sink.webp","dead":"assets/animations/combat/enemies/fat_rat/death/512/dead.webp","hero":"assets/animations/combat/enemies/alfa_wolf/leap/target/512/hero.webp"},"ratKing":{"idle":"assets/animations/combat/enemies/rat_king/idle/512/idle.webp","alert":"assets/animations/combat/enemies/rat_king/alert/512/alert.webp","run1":"assets/animations/combat/enemies/rat_king/run/512/run1.webp","run2":"assets/animations/combat/enemies/rat_king/run/512/run2.webp","run3":"assets/animations/combat/enemies/rat_king/run/512/run3.webp","run4":"assets/animations/combat/enemies/rat_king/run/512/run4.webp","brace":"assets/animations/combat/enemies/rat_king/block/512/brace.webp","dodge":"assets/animations/combat/enemies/rat_king/dodge/512/dodge.webp","duck":"assets/animations/combat/enemies/rat_king/dodge/512/duck.webp","land":"assets/animations/combat/enemies/rat_king/attack/512/land.webp","wind":"assets/animations/combat/enemies/rat_king/attack/512/wind.webp","high":"assets/animations/combat/enemies/rat_king/attack/512/high.webp","strike":"assets/animations/combat/enemies/rat_king/attack/512/strike.webp","follow":"assets/animations/combat/enemies/rat_king/attack/512/follow.webp","crown":"assets/animations/combat/enemies/rat_king/critical/512/crown.webp","smash":"assets/animations/combat/enemies/rat_king/critical/512/smash.webp","anger":"assets/animations/combat/enemies/rat_king/hit/512/anger.webp","growl":"assets/animations/combat/enemies/rat_king/hit/512/growl.webp","roar":"assets/animations/combat/enemies/rat_king/hit/512/roar.webp","howl":"assets/animations/combat/enemies/rat_king/hit/512/howl.webp","spent":"assets/animations/combat/enemies/rat_king/death/512/spent.webp","kneel":"assets/animations/combat/enemies/rat_king/death/512/kneel.webp","fall":"assets/animations/combat/enemies/rat_king/death/512/fall.webp","dead":"assets/animations/combat/enemies/rat_king/death/512/dead.webp"},"wolf":{"idle":"assets/animations/combat/enemies/wolf/idle/512/idle.webp","alert":"assets/animations/combat/enemies/wolf/alert/512/alert.webp","run1":"assets/animations/combat/enemies/wolf/run/512/run1.webp","run2":"assets/animations/combat/enemies/wolf/run/512/run2.webp","run3":"assets/animations/combat/enemies/wolf/run/512/run3.webp","run4":"assets/animations/combat/enemies/wolf/run/512/run4.webp","run5":"assets/animations/combat/enemies/wolf/run/512/run5.webp","run6":"assets/animations/combat/enemies/wolf/run/512/run6.webp","guard":"assets/animations/combat/enemies/wolf/block/512/guard.webp","dodge":"assets/animations/combat/enemies/wolf/dodge/512/dodge.webp","coil":"assets/animations/combat/enemies/wolf/attack/512/coil.webp","strike":"assets/animations/combat/enemies/wolf/attack/512/strike.webp","snap":"assets/animations/combat/enemies/wolf/attack/512/snap.webp","clamp":"assets/animations/combat/enemies/wolf/attack/512/clamp.webp","follow":"assets/animations/combat/enemies/wolf/attack/512/follow.webp","brake":"assets/animations/combat/enemies/wolf/attack/512/brake.webp","wind":"assets/animations/combat/enemies/wolf/critical/512/wind.webp","wince":"assets/animations/combat/enemies/wolf/hit/512/wince.webp","hurt":"assets/animations/combat/enemies/wolf/heavy_hit/512/hurt.webp","kneel":"assets/animations/combat/enemies/wolf/death/512/kneel.webp","fall":"assets/animations/combat/enemies/wolf/death/512/fall.webp","down":"assets/animations/combat/enemies/wolf/death/512/down.webp","howl":"assets/animations/combat/enemies/wolf/answer_howl/512/howl.webp"},"direwolf":{"idle":"assets/animations/combat/enemies/alfa_wolf/idle/512/idle.webp","alert":"assets/animations/combat/enemies/alfa_wolf/alert/512/alert.webp","run1":"assets/animations/combat/enemies/alfa_wolf/run/512/run1.webp","run2":"assets/animations/combat/enemies/alfa_wolf/run/512/run2.webp","run3":"assets/animations/combat/enemies/alfa_wolf/run/512/run3.webp","run4":"assets/animations/combat/enemies/alfa_wolf/run/512/run4.webp","run5":"assets/animations/combat/enemies/alfa_wolf/run/512/run5.webp","run6":"assets/animations/combat/enemies/alfa_wolf/run/512/run6.webp","guard":"assets/animations/combat/enemies/alfa_wolf/block/512/guard.webp","dodge":"assets/animations/combat/enemies/alfa_wolf/dodge/512/dodge.webp","coil":"assets/animations/combat/enemies/alfa_wolf/attack/512/coil.webp","strike":"assets/animations/combat/enemies/alfa_wolf/attack/512/strike.webp","snap":"assets/animations/combat/enemies/alfa_wolf/attack/512/snap.webp","clamp":"assets/animations/combat/enemies/alfa_wolf/attack/512/clamp.webp","follow":"assets/animations/combat/enemies/alfa_wolf/attack/512/follow.webp","brake":"assets/animations/combat/enemies/alfa_wolf/attack/512/brake.webp","wind":"assets/animations/combat/enemies/alfa_wolf/critical/512/wind.webp","wince":"assets/animations/combat/enemies/alfa_wolf/hit/512/wince.webp","hurt":"assets/animations/combat/enemies/alfa_wolf/heavy_hit/512/hurt.webp","kneel":"assets/animations/combat/enemies/alfa_wolf/death/512/kneel.webp","fall":"assets/animations/combat/enemies/alfa_wolf/death/512/fall.webp","down":"assets/animations/combat/enemies/alfa_wolf/death/512/down.webp","breath":"assets/animations/combat/enemies/alfa_wolf/howl/512/breath.webp","howl":"assets/animations/combat/enemies/alfa_wolf/howl/512/howl.webp","pin":"assets/animations/combat/enemies/alfa_wolf/hold/512/pin.webp","maul":"assets/animations/combat/enemies/alfa_wolf/maul/512/maul.webp","tug":"assets/animations/combat/enemies/alfa_wolf/tear/512/tug.webp","launch":"assets/animations/combat/enemies/alfa_wolf/leap/512/launch.webp","leap":"assets/animations/combat/enemies/alfa_wolf/leap/512/leap.webp","crest":"assets/animations/combat/enemies/alfa_wolf/leap/512/crest.webp","apex":"assets/animations/combat/enemies/alfa_wolf/leap/512/apex.webp","impact":"assets/animations/combat/enemies/alfa_wolf/leap/512/impact.webp","dive":"assets/animations/combat/enemies/alfa_wolf/leap/512/dive.webp","land":"assets/animations/combat/enemies/alfa_wolf/leap/512/land.webp","rip":"assets/animations/combat/enemies/alfa_wolf/release/512/rip.webp"},"bandit":{"idle":"assets/animations/combat/enemies/bandit/idle/512/idle.webp","run1":"assets/animations/combat/enemies/bandit/run/512/run1.webp","run2":"assets/animations/combat/enemies/bandit/run/512/run2.webp","run3":"assets/animations/combat/enemies/bandit/run/512/run3.webp","run4":"assets/animations/combat/enemies/bandit/run/512/run4.webp","guard":"assets/animations/combat/enemies/bandit/block/512/guard.webp","block":"assets/animations/combat/enemies/bandit/block/512/block.webp","dodge":"assets/animations/combat/enemies/bandit/dodge/512/dodge.webp","hit":"assets/animations/combat/enemies/bandit/hit/512/hit.webp","heavy":"assets/animations/combat/enemies/bandit/heavy_hit/512/heavy.webp","kneel":"assets/animations/combat/enemies/bandit/death/512/kneel.webp","fall":"assets/animations/combat/enemies/bandit/death/512/fall.webp","dead":"assets/animations/combat/enemies/bandit/death/512/dead.webp","d01":"assets/animations/combat/enemies/bandit/flex/512/d01.webp","d02":"assets/animations/combat/enemies/bandit/flex/512/d02.webp","d03":"assets/animations/combat/enemies/bandit/flex/512/d03.webp","d04":"assets/animations/combat/enemies/bandit/flex/512/d04.webp","d05":"assets/animations/combat/enemies/bandit/flex/512/d05.webp","d06":"assets/animations/combat/enemies/bandit/flex/512/d06.webp","d07":"assets/animations/combat/enemies/bandit/flex/512/d07.webp","d08":"assets/animations/combat/enemies/bandit/flex/512/d08.webp","d09":"assets/animations/combat/enemies/bandit/flex/512/d09.webp","d10":"assets/animations/combat/enemies/bandit/flex/512/d10.webp","alert":"assets/animations/combat/enemies/bandit/alert/512/alert.webp","load":"assets/animations/combat/enemies/bandit/attack/512/load.webp","wind":"assets/animations/combat/enemies/bandit/attack/512/wind.webp","swing":"assets/animations/combat/enemies/bandit/attack/512/swing.webp","strike":"assets/animations/combat/enemies/bandit/attack/512/strike.webp","follow":"assets/animations/combat/enemies/bandit/attack/512/follow.webp","crit":"assets/animations/combat/enemies/bandit/critical/512/crit.webp","slam":"assets/animations/combat/enemies/bandit/critical/512/slam.webp"},"bowman":{"idle":"assets/animations/combat/enemies/bandit_archer/idle/512/idle.webp","run1":"assets/animations/combat/enemies/bandit_archer/run/512/run1.webp","run2":"assets/animations/combat/enemies/bandit_archer/run/512/run2.webp","run3":"assets/animations/combat/enemies/bandit_archer/run/512/run3.webp","run4":"assets/animations/combat/enemies/bandit_archer/run/512/run4.webp","guard":"assets/animations/combat/enemies/bandit_archer/block/512/guard.webp","block":"assets/animations/combat/enemies/bandit_archer/block/512/block.webp","dodge":"assets/animations/combat/enemies/bandit_archer/dodge/512/dodge.webp","hit":"assets/animations/combat/enemies/bandit_archer/hit/512/hit.webp","heavy":"assets/animations/combat/enemies/bandit_archer/heavy_hit/512/heavy.webp","kneel":"assets/animations/combat/enemies/bandit_archer/death/512/kneel.webp","fall":"assets/animations/combat/enemies/bandit_archer/death/512/fall.webp","dead":"assets/animations/combat/enemies/bandit_archer/death/512/dead.webp","d01":"assets/animations/combat/enemies/bandit_archer/flex/512/d01.webp","d02":"assets/animations/combat/enemies/bandit_archer/flex/512/d02.webp","d03":"assets/animations/combat/enemies/bandit_archer/flex/512/d03.webp","d04":"assets/animations/combat/enemies/bandit_archer/flex/512/d04.webp","d05":"assets/animations/combat/enemies/bandit_archer/flex/512/d05.webp","d06":"assets/animations/combat/enemies/bandit_archer/flex/512/d06.webp","d07":"assets/animations/combat/enemies/bandit_archer/flex/512/d07.webp","d08":"assets/animations/combat/enemies/bandit_archer/flex/512/d08.webp","d09":"assets/animations/combat/enemies/bandit_archer/flex/512/d09.webp","d10":"assets/animations/combat/enemies/bandit_archer/flex/512/d10.webp","take":"assets/animations/combat/enemies/bandit_archer/alert/512/take.webp","nock":"assets/animations/combat/enemies/bandit_archer/attack/512/nock.webp","raise":"assets/animations/combat/enemies/bandit_archer/attack/512/raise.webp","draw":"assets/animations/combat/enemies/bandit_archer/attack/512/draw.webp","aim":"assets/animations/combat/enemies/bandit_archer/attack/512/aim.webp","release":"assets/animations/combat/enemies/bandit_archer/attack/512/release.webp","follow":"assets/animations/combat/enemies/bandit_archer/attack/512/follow.webp","high":"assets/animations/combat/enemies/bandit_archer/miss/512/high.webp","highRelease":"assets/animations/combat/enemies/bandit_archer/miss/512/highRelease.webp"},"chief":{"idle":"assets/animations/combat/enemies/bandit_boss/idle/512/idle.webp","run1":"assets/animations/combat/enemies/bandit_boss/run/512/run1.webp","run2":"assets/animations/combat/enemies/bandit_boss/run/512/run2.webp","run3":"assets/animations/combat/enemies/bandit_boss/run/512/run3.webp","run4":"assets/animations/combat/enemies/bandit_boss/run/512/run4.webp","guard":"assets/animations/combat/enemies/bandit_boss/block/512/guard.webp","block":"assets/animations/combat/enemies/bandit_boss/block/512/block.webp","dodge":"assets/animations/combat/enemies/bandit_boss/dodge/512/dodge.webp","hit":"assets/animations/combat/enemies/bandit_boss/hit/512/hit.webp","heavy":"assets/animations/combat/enemies/bandit_boss/heavy_hit/512/heavy.webp","kneel":"assets/animations/combat/enemies/bandit_boss/death/512/kneel.webp","fall":"assets/animations/combat/enemies/bandit_boss/death/512/fall.webp","dead":"assets/animations/combat/enemies/bandit_boss/death/512/dead.webp","d01":"assets/animations/combat/enemies/bandit_boss/flex/512/d01.webp","d02":"assets/animations/combat/enemies/bandit_boss/flex/512/d02.webp","d03":"assets/animations/combat/enemies/bandit_boss/flex/512/d03.webp","d04":"assets/animations/combat/enemies/bandit_boss/flex/512/d04.webp","d05":"assets/animations/combat/enemies/bandit_boss/flex/512/d05.webp","d06":"assets/animations/combat/enemies/bandit_boss/flex/512/d06.webp","d07":"assets/animations/combat/enemies/bandit_boss/flex/512/d07.webp","d08":"assets/animations/combat/enemies/bandit_boss/flex/512/d08.webp","d09":"assets/animations/combat/enemies/bandit_boss/flex/512/d09.webp","d10":"assets/animations/combat/enemies/bandit_boss/flex/512/d10.webp","alert":"assets/animations/combat/enemies/bandit_boss/alert/512/alert.webp","load":"assets/animations/combat/enemies/bandit_boss/attack/512/load.webp","wind":"assets/animations/combat/enemies/bandit_boss/attack/512/wind.webp","swing":"assets/animations/combat/enemies/bandit_boss/attack/512/swing.webp","strike":"assets/animations/combat/enemies/bandit_boss/attack/512/strike.webp","follow":"assets/animations/combat/enemies/bandit_boss/attack/512/follow.webp","crit":"assets/animations/combat/enemies/bandit_boss/critical/512/crit.webp","slam":"assets/animations/combat/enemies/bandit_boss/critical/512/slam.webp","yell":"assets/animations/combat/enemies/bandit_boss/shout/512/yell.webp"},"props":{"ball":"assets/animations/combat/enemies/alfa_wolf/drop_ball/512/props.webp"},"victim":{"brace":"assets/animations/combat/enemies/alfa_wolf/leap/target/512/brace.webp","prone":"assets/animations/combat/enemies/alfa_wolf/leap/target/512/prone.webp","reel":"assets/animations/combat/enemies/alfa_wolf/leap/target/512/reel.webp","rise":"assets/animations/combat/enemies/alfa_wolf/leap/target/512/rise.webp","stagger":"assets/animations/combat/enemies/alfa_wolf/leap/target/512/stagger.webp"}};
// Enemy Motion v1 • 24 fps. The field owns world X, facing and the camera.
// Model measurements are in atlas units, not texture-pixel dimensions.
const root=document.currentScript?.src?new URL('../../',document.currentScript.src):new URL('.',document.baseURI);
const remote=g.GITHUB_URL&&new URL(g.GITHUB_URL,document.baseURI);
const banks=new Map(),red=new Map(),jaw=new Map();
let lastTypes='',safeSrc;
function img(src){
 const a=new Image();
 return new Promise((res,rej)=>{
  a.onload=()=>res(a);a.onerror=()=>rej(Error('Не загрузилась текстура врага · '+src.slice(0,156)));
  if(/^https?:/.test(src)&&new URL(src).origin!==location.origin)a.crossOrigin='anonymous';
  a.src=src;
 })
}
function localRed(){
 if(!safeSrc)safeSrc=new Promise((res,rej)=>{
   const tag=document.createElement('script');tag.src=new URL('baza/hf46/rage-local.js',root).href;
   tag.onload=()=>res(g.gb46WolfSD);tag.onerror=rej;document.head.appendChild(tag)
 });
 return safeSrc
}
async function load(k,b,preferRemote){
 const row=paths[k];
 await Promise.all(Object.entries(row).filter(([id])=>id!=='hero').map(async([id,path])=>{
   const first=preferRemote&&remote?remote:root,second=first===root?remote:root;
   try{b[id]=await img(new URL(path,first).href)}
   catch(err){
    if(!second||first.href===second.href)throw err;
    b[id]=await img(new URL(path,second).href)
   }
 }));
 if(k==='direwolf'){
   let safe=null;
   if(root.protocol==='file:'||remote){
     // Local WebP can be drawn but may taint a canvas. Decode identical bytes
     // into a detached, origin-clean canvas for the per-pixel eye mask only.
     const c=document.createElement('canvas'),ctx=c.getContext('2d');
     try{ctx.drawImage(b.idle,0,0);ctx.getImageData(0,0,1,1)}
     catch(_){safe=await localRed()}
   }
   const entries=await Promise.all(Object.entries(b).map(async([p,image])=>[p,wolfRage(safe?await img(safe[p]):image,wolfEye[p])]));
   if(banks.get(k)?.b===b)for(const [id,image] of entries)red.set(id,image);
 }
}
function prepare(types,opts={}){
 const names=new Set(Array.from(types).filter(k=>Object.hasOwn(atlas,k)));
 if(names.has('direwolf'))names.add('props');
 const tag=Array.from(names).sort().join('|');
 if(tag!==lastTypes){
  for(const k of banks.keys())if(!names.has(k))banks.delete(k);
  if(!names.has('direwolf')){red.clear();jaw.clear()}
  lastTypes=tag
 }
 return Promise.all(Array.from(names,k=>{
  if(!banks.has(k)){
   const b={},entry={b};banks.set(k,entry);
   entry.promise=load(k,b,opts.preferRemote).catch(err=>{if(banks.get(k)===entry)banks.delete(k);throw err})
  }
  return banks.get(k).promise
 }))
}
const size={rat:475,ratKing:1440,wolf:650,direwolf:800,bandit:1200,bowman:1200,chief:1440};
function draw(ctx,opts){
 const {type,action,frame=0,height,rage=false,ball=false,dropFrame}=opts;
 const d=atlas[type];if(!d||!banks.has(type))return false;
 const key=d.motions[action]?action:'rest',m=d.motions[key],n=m.frames.length;
 let i=Math.max(0,Math.trunc(frame)||0);i=m.loop?i%n:Math.min(n-1,i);
 const f={...m.frames[i],x:0},p=f.pose,ref=dims[type][p];
 let image=banks.get(type)?.b[p];
 if(!image||!ref||!height)return false;
 const alpha=type==='direwolf',isRed=alpha&&(key==='rage'?i>=m.rageFrom:rage);
 const sheet=alpha&&banks.get('props')?.b.ball;
 const drop=Number.isFinite(dropFrame)?dropFrame:key==='drop'?i-2:null;
 if(isRed)image=red.get(p)||image;
 else if(sheet&&ball&&(drop==null||drop<0)){
  if(!jaw.has(p))jaw.set(p,jawFrame(image,sheet,ballAtlas,ref,p));
  image=jaw.get(p)
 }
 const sc=height/size[type];
 ctx.save();
 try{
  ctx.scale(sc,sc);
  if(type==='ratKing'&&p==='idle')drawKingIdle(ctx,image,f);
  else{
   const [anchor,base,s,dy]=d.rig[p];
   ctx.save();ctx.translate(0,-f.h-dy);
   if(f.angle)ctx.rotate(f.angle*Math.PI/180);
   ctx.drawImage(image,-anchor*s,dy-(ref.h-base)*s,ref.w*s,ref.h*s);
   ctx.restore()
  }
  if(sheet&&drop!=null&&drop>=0)drawBall(ctx,sheet,ballAtlas,0,drop);
  if(isRed)eyeFlare(ctx,f,d.rig,dims[type],wolfEye[p],key==='rage'&&i<44?.23+.71*Math.sin(Math.PI*(i-29)/15):.23+.045*Math.cos(.24*i));
  if(m.overlay||key==='flex'&&['wolf','direwolf'].includes(type)){
   if(d.opt&&m.overlay?.head)drawRaiderDizzy(ctx,f,i,n,m.overlay.head);
   if(type==='ratKing')drawKingDizzy(ctx,f,i,n);
   if(type==='rat')drawDizzy(ctx,f,i,n);
   if(type==='wolf'||alpha)drawWolfDizzy(ctx,f,i,n,size[type])
  }
  if(key==='shout')for(const e of m.events)if(e.kind==='shout')drawBanditCall(ctx,f,i-e.at,d.opt.voice);
  return true
 }finally{ctx.restore()}
}
g.GB46Atlas={atlas,prepare,draw,paths,size,dims,drawBanditArrow,frameRate,version:'Enemy Motion v1 · 512'};

})(window);
