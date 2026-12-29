// Enemy Motion v9 · generated from the supplied enemy modules and their rigs.
(function(g){
"use strict";
const frameRate=24,size={"rat":475,"ratKing":1440,"wolf":650,"direwolf":800,"bandit":1200,"bowman":1200,"chief":1440},paths={"768":{"rat":"assets/animations/combat/enemies/v9/768px/rat.js","ratKing":"assets/animations/combat/enemies/v9/768px/ratKing.js","wolf":"assets/animations/combat/enemies/v9/768px/wolf.js","direwolf":"assets/animations/combat/enemies/v9/768px/direwolf.js","bandit":"assets/animations/combat/enemies/v9/768px/bandit.js","bowman":"assets/animations/combat/enemies/v9/768px/bowman.js","chief":"assets/animations/combat/enemies/v9/768px/chief.js"},"512":{"rat":"assets/animations/combat/enemies/v9/512px/rat.js","ratKing":"assets/animations/combat/enemies/v9/512px/ratKing.js","wolf":"assets/animations/combat/enemies/v9/512px/wolf.js","direwolf":"assets/animations/combat/enemies/v9/512px/direwolf.js","bandit":"assets/animations/combat/enemies/v9/512px/bandit.js","bowman":"assets/animations/combat/enemies/v9/512px/bowman.js","chief":"assets/animations/combat/enemies/v9/512px/chief.js"}};
// Rat · Enemy Motion v9
const Rat=(()=>{
function ratWhirl(ctx,f,tick,length){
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
// World coordinates, with (0,0) at ground level on the shield side of the target.
// Pose drawings contain the full attack and fall. Only living holds use secondary animation.
function drawRatPose(ctx,im,rig,actor,f,id,t){
 const royal=actor==='ratKing',p=f.pose,twopi=2*Math.PI;
 const [px,b,s,cy]=rig,w=im.width,h=im.height;
 const rest=id==='rest',dizzy=id==='flex';
 const phase=t*twopi/(dizzy?(royal?60:40):(royal?72:60));
 const breath=Math.sin(phase),inhale=(1-Math.cos(phase))*.5;
 const add=(f.angle||0)*Math.PI/180;
 const x=f.x||0,up=f.h||0;
 function paint(){ctx.drawImage(im,0,0,w,h)}
 function clip(x,y,W,H){ctx.beginPath();ctx.rect(x,y,W,H);ctx.clip()}
 ctx.save();ctx.translate(x,-up);
 if(p==='idle'&&royal){
  // Chest settles over a fixed pelvis, the tail follows a beat behind.
  const swivel=add+(rest?.018*breath-.010*inhale:0);
  const lift=(rest?(3.0*breath-3.3*inhale+1.05*Math.sin(phase*2)):dizzy?1.4*Math.sin(phase*2):0);
  const tilt=rest?.071*Math.sin(phase*1.0)-.058*inhale:dizzy?.023*breath:0;
  ctx.scale(s,s);ctx.translate(-px,-h+b);ctx.scale(w/768,h/576);
  const img=()=>ctx.drawImage(im,0,0,768,576);
  function shape(upper){
   ctx.beginPath();ctx.moveTo(-15,upper?-20:610);
   ctx.lineTo(-15,388);ctx.lineTo(238,upper?339:328);ctx.lineTo(304,upper?327:318);
   if(upper){
    ctx.quadraticCurveTo(338,353,408,330);ctx.lineTo(419,350);ctx.lineTo(416,467);ctx.lineTo(522,469);ctx.lineTo(524,382);ctx.lineTo(810,379);
   }else{
    ctx.quadraticCurveTo(338,344,408,321);ctx.lineTo(426,343);ctx.lineTo(424,459);ctx.lineTo(513,461);ctx.lineTo(515,373);ctx.lineTo(810,370);
   }
   ctx.lineTo(810,upper?-20:610);ctx.closePath();
  }
  // Painted lower silhouette & feet. Tail hinged outside the haunch.
  ctx.save();shape(false);ctx.clip();
  ctx.save();clip(-1,0,588.5,590);img();ctx.restore();
  ctx.save();clip(583.5,0,227,600);ctx.translate(583,427);ctx.rotate(tilt);ctx.translate(-583,-427);img();ctx.restore();
  ctx.restore();
  // Keep the head, crown and extended paw together. No deformation of the face.
  ctx.save();ctx.translate(361,331+lift);ctx.rotate(swivel);ctx.translate(-361,-331);
  shape(true);ctx.clip();img();ctx.restore();
 }else if(!royal && ((rest&&p==='idle')||dizzy)){
  // Stand on the toes, lower the chest, pause, sniff. Tail tip is a separate curl.
  const z=rest?Math.sin(phase*2):breath;
  const turn=dizzy?add*.74:.016*z-.009*inhale;
  const dy=rest?4.4*z+2.6*breath:1.55*breath;
  ctx.scale(s,s);ctx.translate(-px,-h+b);ctx.scale(w/768,h/438);
  const img=()=>ctx.drawImage(im,0,0,768,438);
  // The supporting feet and first tail arch share one ground plane.
  ctx.save();
  ctx.beginPath();ctx.moveTo(-12,363);ctx.lineTo(785,363);ctx.lineTo(785,458);ctx.lineTo(697,458);ctx.lineTo(697,390);
  ctx.lineTo(638,390);ctx.lineTo(606,411);ctx.lineTo(606,465);ctx.lineTo(-12,465);ctx.closePath();ctx.clip();
  img();ctx.restore();
  ctx.save();ctx.translate(0,364);ctx.transform(1,0,-turn,1-dy/364,0,0);ctx.translate(0,-364)
  clip(-12,-38,816,403.6);img();ctx.restore();
  ctx.save();ctx.translate(696,411);ctx.rotate((rest?.186:.10)*inhale);ctx.translate(-696,-411);
  ctx.beginPath();ctx.moveTo(605,411);ctx.lineTo(639,389);ctx.lineTo(700,389);ctx.lineTo(700,458);ctx.lineTo(605,458);ctx.closePath();ctx.clip();
  img();ctx.restore()
 }else{
  ctx.translate(0,-cy);ctx.rotate(add);ctx.translate(0,cy);
  if(p==='roar'||p==='howl'){
   const dt=t-({hit:46,crit:58,partial:46,death:12}[id]||0);
   const rise=Math.max(0,Math.min(1,dt*.4));
   ctx.transform(1,0,.006*rise*Math.sin(dt*.84),1+.006*rise*Math.sin(dt*1.1),0,0)
  }
  ctx.scale(s,s);ctx.translate(-px,-h+b);paint()
 }
 ctx.restore();
 if(dizzy){
  if(royal){
    ctx.save();ctx.translate(x-470+990*Math.sin(add),-up-1810-470*Math.sin(add));ctx.scale(1.52,1.52);
    ratWhirl(ctx,{x:304,h:-460,angle:0},t,60);ctx.restore();
  }else ratWhirl(ctx,{x,h:up,angle:f.angle||0},t,40)
 }
}

return {drawRatPose};
})();
// Wolf · Enemy Motion v9
const Wolf=(()=>{
function drawWolfDizzy(ctx, frame, tick, length, height = 650) {
const unit = height / 650;
const tau = 2 * Math.PI;
const t = tau * tick / (length || 60);
ctx.save();
ctx.translate(frame.x - 300 * unit, -(frame.h || 0) - 770 * unit);
ctx.scale(unit, unit);
ctx.translate(0, 6 * Math.sin(2 * t));
ctx.lineCap = 'round';
ctx.lineJoin = 'round';
ctx.beginPath();
for (let i = 0; i <= 112; i++) {
const f = i / 112;
const a = f * tau * 2.28 + 2 * t;
const r = 5 + 92 * f;
const x = r * Math.cos(a);
const y = .51 * r * Math.sin(a) - 9 * f;
if (i) ctx.lineTo(x, y);
else ctx.moveTo(x, y);
}
for (const [width, color] of [[17, '#3e2018db'], [11, '#f09a32'], [5, '#ffe396']]) {
ctx.strokeStyle = color;
ctx.lineWidth = width;
ctx.stroke();
}
for (let i = 0; i < 3; i++) {
const a = t + i * tau / 3;
const x = 134 * Math.cos(a);
const y = 76 * Math.sin(a) - 4;
const s = 21 + 4 * Math.cos(3 * t + i * tau / 3);
ctx.beginPath();
ctx.moveTo(x, y - s);
for (let j = 1; j < 8; j++) {
const r = j % 2 ? s * .35 : s;
ctx.lineTo(x + r * Math.sin(j * tau / 8), y - r * Math.cos(j * tau / 8));
}
ctx.closePath();
ctx.strokeStyle = '#54291e';
ctx.lineWidth = 6;
ctx.stroke();
ctx.fillStyle = '#ffcf63';
ctx.fill();
}
ctx.restore();
}
function sample(clip,t){const [at,pose,x,h,angle,phaseIndex,fx,lane=0]=clip.frames.findLast(a=>a[0]<=t);return {at,pose,x,h,angle,phaseIndex,fx:at===t?fx:"",lane}}
function faceHeight(d,held){return d?(held?522:529):516}
const expressionLayers=new Map()
function drawStance(g,img,t,d,held,red){
const H=faceHeight(d,held)
if(held){g.drawImage(img,0,0,768,H);return}
g.save()
tailClip5(g,img,t,d);pawClip5(g,img,t,d)
g.drawImage(img,0,0,768,H)
g.restore()
pawLayer5(g,img,t,d)
const tick=Math.floor((t%72+72)%72),key=tick+(d?(red?144:72):0),top=d?107:151
let mask=expressionLayers.get(key)
if(!mask){
const make=()=>{let c=typeof OffscreenCanvas==='function'?new OffscreenCanvas(134,112):document.createElement('canvas');c.width=134;c.height=112;return c}
const paint=make(),fg=paint.getContext('2d')
fg.translate(-5,-top);expression(fg,tick,d,red)
mask=make()
const z=mask.getContext('2d')
if('filter' in z)z.filter='blur(0.72px)'
z.drawImage(paint,0,0)
expressionLayers.set(key,mask)
}
g.drawImage(mask,5,top)
}
function expression(g,t,d,red){
const ease=(a,b,z)=>{let u=Math.min(1,Math.max(0,(z-a)/(b-a)));return u*u*(3-2*u)}
const moment=z=>ease(5,21,z)-.26*ease(22,30,z)+.26*ease(31,37,z)-ease(41,62,z)
t=(t%72+72)%72
const lid=moment(t+2),growl=moment(t),fold=moment(t-2)
const opacity=g.globalAlpha
g.save()
function mark(col,alpha,draw){
if(alpha<=0)return
g.globalAlpha=opacity*alpha
g.fillStyle=col;let path=new Path2D();draw(path);path.closePath();g.fill(path)
}
function shade(x,y,w,h,rgb,alpha){
if(alpha<=0)return
g.save();g.translate(x,y);g.scale(w,h)
let grad=g.createRadialGradient(0,0,0,0,0,1)
grad.addColorStop(0,rgb);grad.addColorStop(1,rgb+'00')
g.fillStyle=grad;g.globalAlpha=opacity*alpha;g.fillRect(-1,-1,2,2);g.restore()
}
const p=lid*(d?.8:.86)
g.save()
if(d)g.translate(1,-44)
const dark=d?(red?'#512027':'#1c334b'):'#21151d'
const light=d?(red?'#f3908f':'#7ecade'):'#cf9986'
const crease=d?'#392b41':'#2e1a23'
shade(91,175,37,12,d?'#201d37':'#130c16',.55*p)
mark(dark,(d?.98:1.11)*p,g=>{
g.moveTo(76,184)
g.bezierCurveTo(86,177,95,171,112,171)
g.bezierCurveTo(103,172+3*p,96,175+5*p,85,181+3.5*p)
g.quadraticCurveTo(82,185,76,184)
})
mark(light,.20*p,g=>{
g.moveTo(73,177);g.quadraticCurveTo(80,181+4*p,90,173)
g.quadraticCurveTo(79,184+4*p,73,177)
})
mark(dark,.43*p,g=>{
g.moveTo(82,185);g.quadraticCurveTo(97,187-2.9*p,104,179)
g.quadraticCurveTo(99,190,82,185)
})
if(!d)shade(48,183,8,5,'#1b0c13',.88*p)
else shade(94,182,10,4,red?'#ff7842':'#39f4ff',.24*p)
g.restore()
const a=1-growl
g.save()
if(d)g.translate(-3,-66)
if(d){
shade(55,242,38,8,'#25111c',.68*a)
mark('#311a26',.43*a,g=>{
g.moveTo(24,239);g.bezierCurveTo(56,247,68,229,92,240)
g.bezierCurveTo(70,234+4.2*a,50,247+4.7*a,24,241)
})
}else{
shade(56,243,37,9,'#290f18',.74*a)
mark('#2d131d',.42*a,g=>{
g.moveTo(25,243);g.bezierCurveTo(64,251,69,210,94,223)
g.bezierCurveTo(73,216+3.5*a,62,253+4.1*a,25,245)
})
}
g.restore()
lip5(g,d,growl)
g.save()
if(d)g.translate(-5,-55)
shade(66,198,33,10,crease,.38*fold)
for(let i=0;i<2;i++){
g.save();g.translate(0,9*i-fold*(i?4:1.5))
mark(crease,(i?.34:.43)*fold,g=>{
g.moveTo(38,207);g.bezierCurveTo(49,195,65,188,84,201)
g.bezierCurveTo(66,193+2*fold,50,200,38,207)
})
mark(d?'#f2ebff':'#f2c1ac',.21*fold,g=>{
g.moveTo(42,202);g.quadraticCurveTo(56,187,76,195)
g.quadraticCurveTo(57,191,42,202)
})
g.restore()
}
g.restore()
g.save()
if(d)g.translate(-6,-46)
shade(96,220,22,14,crease,.29*growl)
mark(crease,.22*growl,g=>{
g.moveTo(70,215-4*growl);g.bezierCurveTo(84,204-4*growl,106,219-6*growl,112,233)
g.bezierCurveTo(100,218-4*growl,81,210-3*growl,70,215-4*growl)
})
g.restore()
g.restore()
}
function lip5(g,d,a){
if(a<.006)return
g.save()
const path=new Path2D(),edge=new Path2D()
for(let p of [path,edge]){
if(d){
p.moveTo(17,173)
p.bezierCurveTo(42,184-10*a,51,171-20*a,73,171-12*a)
p.quadraticCurveTo(91,172-8*a,96,184)
}else{
p.moveTo(24,243)
p.bezierCurveTo(53,249-8*a,63,225-14*a,80,221-10*a)
p.quadraticCurveTo(94,217-6*a,101,236)
}
}
if(d){
path.bezierCurveTo(80,172,48,190,17,175)
}else path.bezierCurveTo(82,214,64,257,24,245)
g.save()
g.clip(path)
const gum=g.createLinearGradient(52,d?156:217,58,d?180:244)
gum.addColorStop(0,'#1d111b');gum.addColorStop(.48,'#673239');gum.addColorStop(1,'#32141c')
g.fillStyle=gum;g.globalAlpha=Math.min(1,a*3)
g.fillRect(10,150,94,102)
const roots=d?[[22,175,4,25,185],[25,175,5.5,27,184],[30,176,5,32,185],[35,174,5,37,188],[40,173,6,43,188],[49.5,165,9.8,54,196],[60,170,5,61,179],[68,166,6,69,180],[76,165,5.5,75,178],[83,170,5,82,178]]:[[29,241,5,31,249],[35,241,6,37,250],[40,239,6,42,250],[46,237,6.6,48,249],[56,229,11,65,259],[64,232,4,64,243],[69,227,5.4,70,241],[76,222,6.3,76,237],[83,221,6.6,82,233],[89,223,4,88,231]]
g.restore()
const opening=new Path2D(edge)
if(d)opening.lineTo(89,203);else opening.lineTo(98,266)
opening.lineTo(d?17:24,d?203:266)
opening.closePath()
g.save();g.clip(opening)
g.globalAlpha=Math.min(1,a*1.5)
for(const [x,y,w,u,v] of roots){
const z=g.createLinearGradient(x-0.3*w,y+1,x+(u-x)*.36,y+(v-y)*.76)
z.addColorStop(0,'#765043');z.addColorStop(.32,'#b58a68');z.addColorStop(.64,'#e9cfa4');z.addColorStop(1,'#f1dfbe')
let j=w*.52,h=v-y,q=u-x
const tooth=new Path2D()
tooth.moveTo(x-j,y+h*.28)
tooth.bezierCurveTo(x-j,y-.2,x+j*.48,y-2,x+j,y+h*.17)
tooth.bezierCurveTo(x+j+q*.28,y+h*.6,u-j*.07,v-h*.29,u,v)
tooth.quadraticCurveTo(x-j*.92+q*.26,y+h*.67,x-j,y+h*.28)
g.fillStyle=z;g.strokeStyle='#321820';g.lineWidth=1.15
g.stroke(tooth);g.fill(tooth)
g.save();g.clip(tooth)
let hi=g.createLinearGradient(x-j,y,x+j,y-q*.39)
hi.addColorStop(0,'#561e1999');hi.addColorStop(.45,'#fffadc1f');hi.addColorStop(.75,'#a5795c00');hi.addColorStop(1,'#743d3392')
g.fillStyle=hi;g.fillRect(x-j,y,w+Math.abs(q)+1,h)
g.restore()
}
g.lineWidth=7;g.strokeStyle='#1d0e16a0';g.stroke(edge)
g.restore()
g.globalAlpha=Math.min(1,a*2)
g.strokeStyle=d?'#29202d':'#21131a';g.lineWidth=2.4;g.stroke(edge)
g.translate(0,-1.9);g.lineWidth=1.8;g.strokeStyle=d?'#d5c9d776':'#d6afa078';g.stroke(edge)
g.restore()
}
const tailRig5=new WeakMap()
function tailClip5(g,img,t,d){
let row=tailRig5.get(img)
if(!row){
const H=d?529:516
const leg=d?'M562 158Q588 191 600 212L593 209Q607 222 614 251L604 240Q616 255 617 273L601 258Q604 287 613 304Q621 313 622 319Q636 336 646 342Q656 348 654 361Q652 379 662 400L675 430L686 440L686 449L703 469L705 500':'M576 129Q604 157 603 199L612 221L606 217Q612 232 614 249L609 245Q608 274 614 293L606 286L615 309L609 306Q607 330 630 345Q644 349 643 362L644 379L647 391L654 403L661 439L677 473'
const tail=d?'M534 125Q554 200 610 233L616 265L612 296L629 319L649 339L657 349L656 370L664 398L677 426L686 439L687 451L703 469L705 500':'M565 119Q606 160 612 214L615 241L613 270L617 302L612 318L622 335L632 344L644 353L645 375L648 390L654 402L663 419L676 449L680 482'
const layers=[0,1].map(upper=>{
const a=document.createElement('canvas')
a.width=234;a.height=447
const c=a.getContext('2d')
c.translate(-534,-66)
c.save()
c.clip(new Path2D(d?'M537 159Q575 261 594 306L607 325L605 311Q624 343 638 352L636 342Q644 371 660 381L646 369L665 388V211Z':'M537 143Q571 239 592 298L608 320L606 308Q617 333 634 350L632 340L647 373L649 340V186Z'))
c.fillStyle=d?'#271f2f':'#211c24';c.fillRect(534,65,235,413)
c.globalAlpha=.52;c.drawImage(img,-22,0,768,H)
c.restore()
c.save()
c.clip(new Path2D(tail+'H771V64H540Z'))
c.drawImage(img,0,0,768,H)
c.restore()
c.globalCompositeOperation='destination-in'
const z=c.createLinearGradient(0,upper?328:306,0,upper?358:324)
z.addColorStop(0,upper?'#fff':'#fff0');z.addColorStop(1,upper?'#fff0':'#fff')
c.fillStyle=z;c.fillRect(531,60,246,475)
return a
})
row={layers,outline:new Path2D(leg+'V548H-1V-5H538Z')};tailRig5.set(img,row)
}
const {layers,outline}=row
let a=t*Math.PI/36
const swing=x=>.5-.5*Math.cos(x+(d?.64:.44)*Math.sin(2*x))
function tilt(x,y,v){g.translate(x,y);g.rotate(v);g.translate(-x,-y)}
g.save()
tilt(593,178,-.071*swing(a+.45))
g.save()
tilt(684,330,-.115*swing(a-.17))
g.drawImage(layers[0],534,66)
g.restore()
g.drawImage(layers[1],534,66)
g.restore()
g.clip(outline)
}
function pawPose5(t,d){
const z=(t+72-(d?6:0))%72
const step=(a,b,x)=>{let u=Math.min(1,Math.max(0,(x-a)/(b-a)));return u*u*(3-2*u)}
const bend=x=>step(15,28,x)-step(32,45,x)
return [bend(z),bend(z-1.4),bend(z-2.4)]
}
function pawClip5(g,img,t,d){
const shape=new Path2D(d?'M99 304L139 315L242 363L194 410L157 465L160 519H4V319Z':'M111 311L136 313L243 367L190 415L168 461L169 510H10V357Z')
shape.rect(-5,-5,780,545)
g.clip(shape,'evenodd')
}
const pawCache5=new WeakMap()
function pawLayer5(g,img,t,d){
const [e,w,p]=pawPose5(t,d)
const H=d?529:516
const E=[188,d?316:330],W=d?[135,413]:[146,408],P=d?[113,462]:[118,458]
if(!pawCache5.has(img)){
function layer(path,L,R){
const c=document.createElement('canvas')
c.width=240;c.height=225
const k=c.getContext('2d')
k.translate(-10,-290);k.save();k.clip(new Path2D(path))
k.drawImage(img,0,0,768,H);k.restore()
function fade([x,y,width],sense){
const a=k.createLinearGradient(x,y,x-width*.5,y+width)
a.addColorStop(0,sense?'#0000':'#000');a.addColorStop(1,sense?'#000':'#0000')
k.globalCompositeOperation='destination-in';k.fillStyle=a;k.fillRect(10,290,240,225)
}
if(L)fade(L,true)
if(R)fade(R,false)
return c
}
const fixed=layer('M95 290H248V413H95Z',null,[181,352,9])
const fore=layer(d?'M95 316L137 310L242 365L171 458L74 407Z':'M95 316L136 311L240 364L188 462L90 409Z',[180,339,7],[W[0],W[1]-2,9])
const palm=layer(d?'M60 355L192 394L174 485L146 504L49 460Z':'M80 353L198 390L173 501L55 460Z',[W[0],W[1]-20,11],[P[0],P[1]+3,9])
const paw=layer(d?'M3 425L84 426L121 426L168 456L160 511H3Z':'M8 409L101 414L173 451L167 505H8Z',[P[0],P[1]-22,12])
pawCache5.set(img,[fixed,fore,palm,paw])
}
const sprites=pawCache5.get(img)
function joint([x,y],a){g.translate(x,y);g.rotate(a*Math.PI/180);g.translate(-x,-y)}
function render(k){g.drawImage(sprites[k],10,290)}
g.save()
g.translate((d?6.8:8)*e,-(d?12:14)*e)
joint(E,4*e)
render(1)
joint(W,-17*w)
render(2)
joint(P,15.5*p)
render(3)
g.restore()
render(0)
}
function drawIdle(ctx,images,tick,motion,{x=motion.clips['@rest'].startX,carry=true,phase=1}={}){
const held=false,pose=held?'idle':'snarl'
let img=images[pose],[px,pad,s]=motion.rig[pose]
ctx.save()
ctx.translate(x-px*s,-(img.height-pad)*s)
ctx.scale(s*img.width/768,s*img.height/faceHeight(false,held))
drawStance(ctx,img,tick,false,held,phase===2)
ctx.restore()
}

return {drawWolfDizzy,sample,drawIdle};
})();
// Alpha · Enemy Motion v9
const Alpha=(()=>{
function drawWolfDizzy(ctx, frame, tick, length, height = 650) {
const unit = height / 650;
const tau = 2 * Math.PI;
const t = tau * tick / (length || 60);
ctx.save();
ctx.translate(frame.x - 300 * unit, -(frame.h || 0) - 770 * unit);
ctx.scale(unit, unit);
ctx.translate(0, 6 * Math.sin(2 * t));
ctx.lineCap = 'round';
ctx.lineJoin = 'round';
ctx.beginPath();
for (let i = 0; i <= 112; i++) {
const f = i / 112;
const a = f * tau * 2.28 + 2 * t;
const r = 5 + 92 * f;
const x = r * Math.cos(a);
const y = .51 * r * Math.sin(a) - 9 * f;
if (i) ctx.lineTo(x, y);
else ctx.moveTo(x, y);
}
for (const [width, color] of [[17, '#3e2018db'], [11, '#f09a32'], [5, '#ffe396']]) {
ctx.strokeStyle = color;
ctx.lineWidth = width;
ctx.stroke();
}
for (let i = 0; i < 3; i++) {
const a = t + i * tau / 3;
const x = 134 * Math.cos(a);
const y = 76 * Math.sin(a) - 4;
const s = 21 + 4 * Math.cos(3 * t + i * tau / 3);
ctx.beginPath();
ctx.moveTo(x, y - s);
for (let j = 1; j < 8; j++) {
const r = j % 2 ? s * .35 : s;
ctx.lineTo(x + r * Math.sin(j * tau / 8), y - r * Math.cos(j * tau / 8));
}
ctx.closePath();
ctx.strokeStyle = '#54291e';
ctx.lineWidth = 6;
ctx.stroke();
ctx.fillStyle = '#ffcf63';
ctx.fill();
}
ctx.restore();
}
function sample(clip,t){const [at,pose,x,h,angle,phaseIndex,fx,lane=0]=clip.frames.findLast(a=>a[0]<=t);return {at,pose,x,h,angle,phaseIndex,fx:at===t?fx:"",lane}}
function firstAction(base,id,ready,drop,at=base.meleeFrom||0){
id=base.id||id
if(!ready)return base
if(id==='rest'){
const held=Array.isArray(base.frames[0])?[[0,'idle',base.startX,0,0,base.renderer.heldPhase,'',0]]:[{...base.frames[0],pose:'idle',phase:'Держит мяч'}]
return {...base,carry:true,keys:[0],frames:held}
}
if(['look','run','flex'].includes(id))return {...base,carry:true}
if(id==='drop')return {...base,carry:true,release:2}
if(['leap','leapMiss','hold','tear','release','rage'].includes(id))return base
if(['hit','crit','miss','partial','block','death'].includes(id)){
const i=base.frames.findIndex(f=>(f.pose??f[1])!=='idle'),release=base.frames[i]?.[0]??Math.max(0,i)
const events=[...base.events,{at:release,text:'Выпустил мяч',kind:'drop'},{at:release+4,text:'Отскок',kind:'bounce'}].sort((a,b)=>a.at-b.at)
return {...base,events,carry:true,release}
}
const n=drop.length||drop.frames.length
const events=[...drop.events.map(e=>({...e,at:e.at+at})),...base.events.map(e=>({...e,at:e.at>=at?e.at+n:e.at}))].sort((a,b)=>a.at-b.at)
let frames
if(Array.isArray(base.frames[0])){
let rows=base.frames.filter(row=>row[0]<at),rest=base.frames.filter(row=>row[0]>=at)
if(rest[0]?.[0]!==at)rest.unshift([at,...rows.at(-1).slice(1)])
frames=[...rows,...drop.frames.map(([t,...v])=>[t+at,...v]),...rest.map(([t,...v])=>[t+n,...v])]
}else frames=[...base.frames.slice(0,at),...drop.frames,...base.frames.slice(at)]
return {...base,frames,events,length:(base.length||base.frames.length)+n,carry:true,release:at+2}
}
function wolfRage(image,eye){
if(!eye)return image
let c=document.createElement('canvas'),w=c.width=image.width,h=c.height=image.height,g=c.getContext('2d')
g.drawImage(image,0,0)
let pix=g.getImageData(0,0,w,h),d=pix.data
for(let i=0;i<d.length;i+=4){
if(!d[i+3]||i/4%w>w*.65)continue
let r=d[i],a=d[i+1],b=d[i+2],p=Math.min(1,Math.max(0,(a-r-1)/14),Math.max(0,(b-r-6)/21))
if(p){d[i]=r+(b-r)*p;d[i+1]=a+(r*.92-a)*p;d[i+2]=b+(r-b)*p}
}
g.putImageData(pix,0,0);return c
}
function eyeFlare(ctx,frame,rig,dim,eye,amount){
if(!eye||amount<=0)return
const {pose,x,h,angle}=frame,[anchor,base,scale,dy]=rig[pose],[w,b]=dim[pose]
ctx.save();ctx.translate(x,-h-dy);ctx.rotate((angle||0)*Math.PI/180)
ctx.translate((eye[0]*w-anchor)*scale,dy-(b-base-eye[1]*b)*scale)
const a=ctx.createRadialGradient(0,0,0,0,0,76)
a.addColorStop(0,'#fff1aa');a.addColorStop(.16,'#ff4208');a.addColorStop(.45,'#ff210590');a.addColorStop(1,'#ff2d0000')
ctx.globalAlpha*=amount;ctx.globalCompositeOperation='lighter';ctx.fillStyle=a;ctx.fillRect(-80,-80,160,160);ctx.restore()
}
function jawFrame(image,sheet,map,ref,p){
const point=map.poses[p];if(!point)return image
let c=document.createElement('canvas'),w=c.width=image.width,h=c.height=image.height,g=c.getContext('2d')
if(p==='idle'&&map.master){let [x,y,a,b]=map.master;g.drawImage(sheet,x,y,a,b,0,0,w,h);return c}
g.drawImage(image,0,0)
let [x,y,r]=point,[a,b,d,e]=map.ball
g.save();g.translate(x*w,y*h);g.drawImage(sheet,a,b,d,e,-r*w,-r*w,2*r*w,2*r*w);g.restore()
return c
}
function drawBall(ctx,sheet,map,root,t){
if(t<0||t>=25)return
const [u,v,w,h]=map.ball, [dx,height,r]=map.origin
const x=root+dx-17*Math.min(5,t)-7*Math.max(0,t-5),y=t<4?height-(height-r)*t*t/16:t<9?r+48*Math.sin((t-4)*Math.PI/5):r
ctx.save();ctx.globalAlpha*=Math.max(0,Math.min(1,(24-t)/8))
ctx.translate(x,0);ctx.fillStyle='#11091aa6';ctx.beginPath();ctx.ellipse(0,-3,r*.95,r*.22,0,0,Math.PI*2);ctx.fill()
ctx.translate(0,-y);ctx.rotate(-t*.24);ctx.drawImage(sheet,u,v,w,h,-r,-r,2*r,2*r);ctx.restore()
}
function faceHeight(d,held){return d?(held?522:529):516}
const expressionLayers=new Map()
function drawStance(g,img,t,d,held,red){
const H=faceHeight(d,held)
if(held){g.drawImage(img,0,0,768,H);return}
g.save()
tailClip5(g,img,t,d);pawClip5(g,img,t,d)
g.drawImage(img,0,0,768,H)
g.restore()
pawLayer5(g,img,t,d)
const tick=Math.floor((t%72+72)%72),key=tick+(d?(red?144:72):0),top=d?107:151
let mask=expressionLayers.get(key)
if(!mask){
const make=()=>{let c=typeof OffscreenCanvas==='function'?new OffscreenCanvas(134,112):document.createElement('canvas');c.width=134;c.height=112;return c}
const paint=make(),fg=paint.getContext('2d')
fg.translate(-5,-top);expression(fg,tick,d,red)
mask=make()
const z=mask.getContext('2d')
if('filter' in z)z.filter='blur(0.72px)'
z.drawImage(paint,0,0)
expressionLayers.set(key,mask)
}
g.drawImage(mask,5,top)
}
function expression(g,t,d,red){
const ease=(a,b,z)=>{let u=Math.min(1,Math.max(0,(z-a)/(b-a)));return u*u*(3-2*u)}
const moment=z=>ease(5,21,z)-.26*ease(22,30,z)+.26*ease(31,37,z)-ease(41,62,z)
t=(t%72+72)%72
const lid=moment(t+2),growl=moment(t),fold=moment(t-2)
const opacity=g.globalAlpha
g.save()
function mark(col,alpha,draw){
if(alpha<=0)return
g.globalAlpha=opacity*alpha
g.fillStyle=col;let path=new Path2D();draw(path);path.closePath();g.fill(path)
}
function shade(x,y,w,h,rgb,alpha){
if(alpha<=0)return
g.save();g.translate(x,y);g.scale(w,h)
let grad=g.createRadialGradient(0,0,0,0,0,1)
grad.addColorStop(0,rgb);grad.addColorStop(1,rgb+'00')
g.fillStyle=grad;g.globalAlpha=opacity*alpha;g.fillRect(-1,-1,2,2);g.restore()
}
const p=lid*(d?.8:.86)
g.save()
if(d)g.translate(1,-44)
const dark=d?(red?'#512027':'#1c334b'):'#21151d'
const light=d?(red?'#f3908f':'#7ecade'):'#cf9986'
const crease=d?'#392b41':'#2e1a23'
shade(91,175,37,12,d?'#201d37':'#130c16',.55*p)
mark(dark,(d?.98:1.11)*p,g=>{
g.moveTo(76,184)
g.bezierCurveTo(86,177,95,171,112,171)
g.bezierCurveTo(103,172+3*p,96,175+5*p,85,181+3.5*p)
g.quadraticCurveTo(82,185,76,184)
})
mark(light,.20*p,g=>{
g.moveTo(73,177);g.quadraticCurveTo(80,181+4*p,90,173)
g.quadraticCurveTo(79,184+4*p,73,177)
})
mark(dark,.43*p,g=>{
g.moveTo(82,185);g.quadraticCurveTo(97,187-2.9*p,104,179)
g.quadraticCurveTo(99,190,82,185)
})
if(!d)shade(48,183,8,5,'#1b0c13',.88*p)
else shade(94,182,10,4,red?'#ff7842':'#39f4ff',.24*p)
g.restore()
const a=1-growl
g.save()
if(d)g.translate(-3,-66)
if(d){
shade(55,242,38,8,'#25111c',.68*a)
mark('#311a26',.43*a,g=>{
g.moveTo(24,239);g.bezierCurveTo(56,247,68,229,92,240)
g.bezierCurveTo(70,234+4.2*a,50,247+4.7*a,24,241)
})
}else{
shade(56,243,37,9,'#290f18',.74*a)
mark('#2d131d',.42*a,g=>{
g.moveTo(25,243);g.bezierCurveTo(64,251,69,210,94,223)
g.bezierCurveTo(73,216+3.5*a,62,253+4.1*a,25,245)
})
}
g.restore()
lip5(g,d,growl)
g.save()
if(d)g.translate(-5,-55)
shade(66,198,33,10,crease,.38*fold)
for(let i=0;i<2;i++){
g.save();g.translate(0,9*i-fold*(i?4:1.5))
mark(crease,(i?.34:.43)*fold,g=>{
g.moveTo(38,207);g.bezierCurveTo(49,195,65,188,84,201)
g.bezierCurveTo(66,193+2*fold,50,200,38,207)
})
mark(d?'#f2ebff':'#f2c1ac',.21*fold,g=>{
g.moveTo(42,202);g.quadraticCurveTo(56,187,76,195)
g.quadraticCurveTo(57,191,42,202)
})
g.restore()
}
g.restore()
g.save()
if(d)g.translate(-6,-46)
shade(96,220,22,14,crease,.29*growl)
mark(crease,.22*growl,g=>{
g.moveTo(70,215-4*growl);g.bezierCurveTo(84,204-4*growl,106,219-6*growl,112,233)
g.bezierCurveTo(100,218-4*growl,81,210-3*growl,70,215-4*growl)
})
g.restore()
g.restore()
}
function lip5(g,d,a){
if(a<.006)return
g.save()
const path=new Path2D(),edge=new Path2D()
for(let p of [path,edge]){
if(d){
p.moveTo(17,173)
p.bezierCurveTo(42,184-10*a,51,171-20*a,73,171-12*a)
p.quadraticCurveTo(91,172-8*a,96,184)
}else{
p.moveTo(24,243)
p.bezierCurveTo(53,249-8*a,63,225-14*a,80,221-10*a)
p.quadraticCurveTo(94,217-6*a,101,236)
}
}
if(d){
path.bezierCurveTo(80,172,48,190,17,175)
}else path.bezierCurveTo(82,214,64,257,24,245)
g.save()
g.clip(path)
const gum=g.createLinearGradient(52,d?156:217,58,d?180:244)
gum.addColorStop(0,'#1d111b');gum.addColorStop(.48,'#673239');gum.addColorStop(1,'#32141c')
g.fillStyle=gum;g.globalAlpha=Math.min(1,a*3)
g.fillRect(10,150,94,102)
const roots=d?[[22,175,4,25,185],[25,175,5.5,27,184],[30,176,5,32,185],[35,174,5,37,188],[40,173,6,43,188],[49.5,165,9.8,54,196],[60,170,5,61,179],[68,166,6,69,180],[76,165,5.5,75,178],[83,170,5,82,178]]:[[29,241,5,31,249],[35,241,6,37,250],[40,239,6,42,250],[46,237,6.6,48,249],[56,229,11,65,259],[64,232,4,64,243],[69,227,5.4,70,241],[76,222,6.3,76,237],[83,221,6.6,82,233],[89,223,4,88,231]]
g.restore()
const opening=new Path2D(edge)
if(d)opening.lineTo(89,203);else opening.lineTo(98,266)
opening.lineTo(d?17:24,d?203:266)
opening.closePath()
g.save();g.clip(opening)
g.globalAlpha=Math.min(1,a*1.5)
for(const [x,y,w,u,v] of roots){
const z=g.createLinearGradient(x-0.3*w,y+1,x+(u-x)*.36,y+(v-y)*.76)
z.addColorStop(0,'#765043');z.addColorStop(.32,'#b58a68');z.addColorStop(.64,'#e9cfa4');z.addColorStop(1,'#f1dfbe')
let j=w*.52,h=v-y,q=u-x
const tooth=new Path2D()
tooth.moveTo(x-j,y+h*.28)
tooth.bezierCurveTo(x-j,y-.2,x+j*.48,y-2,x+j,y+h*.17)
tooth.bezierCurveTo(x+j+q*.28,y+h*.6,u-j*.07,v-h*.29,u,v)
tooth.quadraticCurveTo(x-j*.92+q*.26,y+h*.67,x-j,y+h*.28)
g.fillStyle=z;g.strokeStyle='#321820';g.lineWidth=1.15
g.stroke(tooth);g.fill(tooth)
g.save();g.clip(tooth)
let hi=g.createLinearGradient(x-j,y,x+j,y-q*.39)
hi.addColorStop(0,'#561e1999');hi.addColorStop(.45,'#fffadc1f');hi.addColorStop(.75,'#a5795c00');hi.addColorStop(1,'#743d3392')
g.fillStyle=hi;g.fillRect(x-j,y,w+Math.abs(q)+1,h)
g.restore()
}
g.lineWidth=7;g.strokeStyle='#1d0e16a0';g.stroke(edge)
g.restore()
g.globalAlpha=Math.min(1,a*2)
g.strokeStyle=d?'#29202d':'#21131a';g.lineWidth=2.4;g.stroke(edge)
g.translate(0,-1.9);g.lineWidth=1.8;g.strokeStyle=d?'#d5c9d776':'#d6afa078';g.stroke(edge)
g.restore()
}
const tailRig5=new WeakMap()
function tailClip5(g,img,t,d){
let row=tailRig5.get(img)
if(!row){
const H=d?529:516
const leg=d?'M562 158Q588 191 600 212L593 209Q607 222 614 251L604 240Q616 255 617 273L601 258Q604 287 613 304Q621 313 622 319Q636 336 646 342Q656 348 654 361Q652 379 662 400L675 430L686 440L686 449L703 469L705 500':'M576 129Q604 157 603 199L612 221L606 217Q612 232 614 249L609 245Q608 274 614 293L606 286L615 309L609 306Q607 330 630 345Q644 349 643 362L644 379L647 391L654 403L661 439L677 473'
const tail=d?'M534 125Q554 200 610 233L616 265L612 296L629 319L649 339L657 349L656 370L664 398L677 426L686 439L687 451L703 469L705 500':'M565 119Q606 160 612 214L615 241L613 270L617 302L612 318L622 335L632 344L644 353L645 375L648 390L654 402L663 419L676 449L680 482'
const layers=[0,1].map(upper=>{
const a=document.createElement('canvas')
a.width=234;a.height=447
const c=a.getContext('2d')
c.translate(-534,-66)
c.save()
c.clip(new Path2D(d?'M537 159Q575 261 594 306L607 325L605 311Q624 343 638 352L636 342Q644 371 660 381L646 369L665 388V211Z':'M537 143Q571 239 592 298L608 320L606 308Q617 333 634 350L632 340L647 373L649 340V186Z'))
c.fillStyle=d?'#271f2f':'#211c24';c.fillRect(534,65,235,413)
c.globalAlpha=.52;c.drawImage(img,-22,0,768,H)
c.restore()
c.save()
c.clip(new Path2D(tail+'H771V64H540Z'))
c.drawImage(img,0,0,768,H)
c.restore()
c.globalCompositeOperation='destination-in'
const z=c.createLinearGradient(0,upper?328:306,0,upper?358:324)
z.addColorStop(0,upper?'#fff':'#fff0');z.addColorStop(1,upper?'#fff0':'#fff')
c.fillStyle=z;c.fillRect(531,60,246,475)
return a
})
row={layers,outline:new Path2D(leg+'V548H-1V-5H538Z')};tailRig5.set(img,row)
}
const {layers,outline}=row
let a=t*Math.PI/36
const swing=x=>.5-.5*Math.cos(x+(d?.64:.44)*Math.sin(2*x))
function tilt(x,y,v){g.translate(x,y);g.rotate(v);g.translate(-x,-y)}
g.save()
tilt(593,178,-.071*swing(a+.45))
g.save()
tilt(684,330,-.115*swing(a-.17))
g.drawImage(layers[0],534,66)
g.restore()
g.drawImage(layers[1],534,66)
g.restore()
g.clip(outline)
}
function pawPose5(t,d){
const z=(t+72-(d?6:0))%72
const step=(a,b,x)=>{let u=Math.min(1,Math.max(0,(x-a)/(b-a)));return u*u*(3-2*u)}
const bend=x=>step(15,28,x)-step(32,45,x)
return [bend(z),bend(z-1.4),bend(z-2.4)]
}
function pawClip5(g,img,t,d){
const shape=new Path2D(d?'M99 304L139 315L242 363L194 410L157 465L160 519H4V319Z':'M111 311L136 313L243 367L190 415L168 461L169 510H10V357Z')
shape.rect(-5,-5,780,545)
g.clip(shape,'evenodd')
}
const pawCache5=new WeakMap()
function pawLayer5(g,img,t,d){
const [e,w,p]=pawPose5(t,d)
const H=d?529:516
const E=[188,d?316:330],W=d?[135,413]:[146,408],P=d?[113,462]:[118,458]
if(!pawCache5.has(img)){
function layer(path,L,R){
const c=document.createElement('canvas')
c.width=240;c.height=225
const k=c.getContext('2d')
k.translate(-10,-290);k.save();k.clip(new Path2D(path))
k.drawImage(img,0,0,768,H);k.restore()
function fade([x,y,width],sense){
const a=k.createLinearGradient(x,y,x-width*.5,y+width)
a.addColorStop(0,sense?'#0000':'#000');a.addColorStop(1,sense?'#000':'#0000')
k.globalCompositeOperation='destination-in';k.fillStyle=a;k.fillRect(10,290,240,225)
}
if(L)fade(L,true)
if(R)fade(R,false)
return c
}
const fixed=layer('M95 290H248V413H95Z',null,[181,352,9])
const fore=layer(d?'M95 316L137 310L242 365L171 458L74 407Z':'M95 316L136 311L240 364L188 462L90 409Z',[180,339,7],[W[0],W[1]-2,9])
const palm=layer(d?'M60 355L192 394L174 485L146 504L49 460Z':'M80 353L198 390L173 501L55 460Z',[W[0],W[1]-20,11],[P[0],P[1]+3,9])
const paw=layer(d?'M3 425L84 426L121 426L168 456L160 511H3Z':'M8 409L101 414L173 451L167 505H8Z',[P[0],P[1]-22,12])
pawCache5.set(img,[fixed,fore,palm,paw])
}
const sprites=pawCache5.get(img)
function joint([x,y],a){g.translate(x,y);g.rotate(a*Math.PI/180);g.translate(-x,-y)}
function render(k){g.drawImage(sprites[k],10,290)}
g.save()
g.translate((d?6.8:8)*e,-(d?12:14)*e)
joint(E,4*e)
render(1)
joint(W,-17*w)
render(2)
joint(P,15.5*p)
render(3)
g.restore()
render(0)
}
const redSprites=new WeakMap(),heldSprites=new WeakMap()
function drawIdle(ctx,images,tick,motion,{x=motion.clips['@rest'].startX,carry=true,phase=1}={}){
const held=phase===1&&!!carry,pose=held?'idle':'alert'
let img=images[pose],[px,pad,s]=motion.rig[pose]
if(held){
if(!heldSprites.has(img))heldSprites.set(img,jawFrame(img,images.props,motion.ball,null,'idle'))
img=heldSprites.get(img)
}else if(phase===2){
if(!redSprites.has(img))redSprites.set(img,wolfRage(img,motion.eye[pose]))
img=redSprites.get(img)
}
ctx.save()
ctx.translate(x-px*s,-(img.height-pad)*s)
ctx.scale(s*img.width/768,s*img.height/faceHeight(true,held))
drawStance(ctx,img,tick,true,held,phase===2)
ctx.restore()
}

return {drawWolfDizzy,sample,firstAction,wolfRage,eyeFlare,jawFrame,drawBall,drawIdle};
})();
// Raider · Enemy Motion v9
const Raider=(()=>{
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
 const embed=v>=1&&!q.miss,front=embed?(q.power?52:22):0;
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

// World-space coordinates. The stance has a planted support, moving hips and an upper body
// pivot. The whole weapon and both grip points belong to a single rigid segment.
function drawRaiderPose(ctx,im,rig,actor,f,id,t){
 const [px,b,s,cy]=rig,w=im.width*s,h=im.height*s,ox=-px*s,oy=(b-im.height)*s;
 const isBoss=actor==='chief',isBow=actor==='bowman',p=f.pose;
 const idle=p==='idle',dazed=id==='stun',cry=p==='yell'||p==='bellow';
 const tilt=idle||cry||p==='crit'||p==='wind'||p==='aim'||p==='high'||p==='guard'||p==='block'||p==='alert';
 ctx.save();ctx.translate(f.x,-f.h);
 const raw=()=>ctx.drawImage(im,ox,oy,w,h);
 if(!tilt){ctx.translate(0,-cy);ctx.rotate(f.angle*Math.PI/180);ctx.translate(0,cy);raw();ctx.restore();return}
 const phase=t*2*Math.PI/(dazed?60:72);
 const air=Math.sin(phase),slack=(1-Math.cos(phase))/2;
 const weight=(isBoss?1.22:1);
 let dip=0,dx=0,angle=0;
 if(idle){
  const amp=id==='rest'||dazed?1:Math.min(1,Math.max(0,(42-t)*.14))*Math.min(1,t/6);
  dip=weight*amp*(dazed?21*slack+9*Math.sin(2*phase):13*air+8*slack+4*Math.sin(phase*2));
  dx=weight*amp*(dazed?29*air:12*air-14*slack);
  angle=amp*(dazed?3.75*air-1.5*slack:(isBow?1.25:1.7)*air-1.06*slack);
 }else if(cry){
  const u=t-24;
  dip=6*Math.sin(.9*u)-14*Math.sin(u*.23);dx=6*Math.cos(u*.67);angle=1.45*Math.cos(u*.35)+.55*Math.sin(u*1.1)
 }else if(p==='aim'||p==='high'){
  const u=Math.min(1,Math.max(0,(t-16)/8));angle=.46*(u-1);dip=(1-u)*7;dx=-6*u
 }else if(p==='crit'||p==='wind'){dip=8*Math.sin(.41*t);angle=1.25*Math.sin(.42*t)}
 else {angle=f.angle||0;dip=3*Math.sin(.39*t)}
 const upper=isBoss?(p==='guard'?.88:p==='bellow'?.81:.748):isBow?.68:.72,lower=.93;
 const pivot=oy+h*upper,end=oy+h*lower,rot=angle*Math.PI/180;
 if(Math.abs(angle)+Math.abs(dip)+Math.abs(dx)<.001){raw();ctx.restore();return}
 // Boots fixed. The seams on the legs move at the knee, far below the club and bow.
 const c=Math.cos(rot),q=Math.sin(rot)
 const X=x=>dx+x*c,Y=x=>pivot+dip+x*q;
 ctx.save();ctx.translate(dx,pivot+dip);ctx.rotate(rot);ctx.translate(0,-pivot);
 ctx.beginPath();ctx.rect(ox-1,oy-1,w+2,pivot-oy+2.6);ctx.clip();raw();ctx.restore();
 // Map both triangles of the support limb into a common seam at each joint.
 const right=ox+w,depth=end-pivot
 function vertex(x,u){return [X(x)*(1-u)+x*u,Y(x)*(1-u)+end*u]}
 function edge(a,b,c,sign,ux,uy,dh){
   const m=(b[0]-a[0])/(sign*w),n=(b[1]-a[1])/(sign*w),j=(c[0]-a[0])/(sign*dh),k=(c[1]-a[1])/(sign*dh);
   ctx.save();ctx.transform(m,n,j,k,a[0]-m*ux-j*uy,a[1]-n*ux-k*uy);
   const ex=sign*1.65,ey=sign*1.65;
   ctx.beginPath();ctx.moveTo(ux-ex,uy-ey);ctx.lineTo(ux+sign*w+ex,uy-ey);ctx.lineTo(ux-ex,uy+sign*dh+ey*2);ctx.closePath();ctx.clip();raw();ctx.restore()
 }
 const count=3
 for(let i=0;i<count;i++){
   let u=i/count,v=(i+1)/count,L=vertex(ox,u),R=vertex(right,u),l=vertex(ox,v),r=vertex(right,v);
   edge(L,R,l,1,ox,pivot+u*depth,depth/count);
   edge(r,l,R,-1,right,pivot+v*depth,depth/count)
 }
 ctx.beginPath();ctx.rect(ox,end-.9,w,h+1);ctx.clip();raw();ctx.restore()
}

return {drawDizzy,drawRaiderDizzy,drawBanditArrow,drawBanditCall,drawRaiderPose};
})();

// One script per actor + quality. Classic scripts and inline WebP bytes also work from file://.
const source=document.currentScript?.src;
const root=source?new URL('../../',source):new URL('.',document.baseURI);
const loading=new Map();
let active={quality:768,atlas:{},dims:{},banks:{}},requested=768,epoch=0;

function packageData(url){
 return new Promise((resolve,reject)=>{
  const tag=document.createElement('script');
  let payload;
  const clear=()=>{
   tag.remove();
   tag.gb46EnemyV9=tag.onload=tag.onerror=null;
  };
  tag.gb46EnemyV9=(motion,webp)=>{payload={motion,webp}};
  tag.onload=()=>{
   clear();
   if(payload)resolve(payload);
   else reject(Error('В файле нет данных Enemy Motion v9 · '+url));
  };
  tag.onerror=()=>{clear();reject(Error('Не загружен модуль врага · '+url))};
  tag.charset='utf-8';
  tag.src=url;
  document.head.appendChild(tag);
 });
}

async function unpack(url,type,q){
 const {motion:d,webp}=await packageData(url);
 if(d.actor!==type||d.texture.longSide!==q||d.frameRate!==frameRate||d.facing!==-1)
  throw Error('Неверная версия анимации · '+type+' · '+q);
 const images={},red={},jaw={},motions={},dims={};
 const poses=Object.keys(d.dims);
 if(type==='direwolf')poses.push('props');
 for(let i=0;i<poses.length;i+=6)await Promise.all(poses.slice(i,i+6).map(async p=>{
  const image=new Image();
  image.src='data:image/webp;base64,'+webp[p];
  await image.decode();
  if(p!=='props'){
   const [w,h]=d.dims[p];
   if(w!==image.naturalWidth||h!==image.naturalHeight)throw Error('Неверный размер текстуры · '+type+'/'+p);
   dims[p]={w,h};
  }
  images[p]=image;
 }));
 // Expand the sparse motion keys. One-shot markers belong to the first tick only.
 for(const clip of Object.values(d.clips)){
  const frames=[],keys=clip.frames;
  for(let i=0,j=0;i<clip.length;i++){
   while(j+1<keys.length&&keys[j+1][0]<=i)j++;
   const [at,pose,x,h,angle,phaseIndex,fx,lane=0]=keys[j];
   frames.push({at,pose,x,h,angle,phaseIndex,phase:d.phases[phaseIndex],fx:at===i?fx:'',lane});
  }
  motions[clip.id]={...clip,frames};
 }
 if(type==='direwolf'){
  for(const p of Object.keys(d.dims)){
   if(d.eye[p])red[p]=Alpha.wolfRage(images[p],d.eye[p]);
   if(d.ball.poses[p])jaw[p]=Alpha.jawFrame(images[p],images.props,d.ball,d.dims[p],p);
  }
 }
 return {type,images,red,jaw,dims,data:{...d,motions}};
}

function base(value){
 const text=String(value);
 return new URL(text.endsWith('/')?text:text+'/',document.baseURI);
}
async function fetchBank(type,q,opts){
 const local=opts.baseURL?base(opts.baseURL):root,remote=g.GITHUB_URL&&base(g.GITHUB_URL);
 const bases=opts.preferRemote?[remote,local,root]:[local,root,remote];
 const urls=new Set(bases.filter(Boolean).map(b=>new URL(paths[q][type],b).href));
 let failure;
 for(const url of urls){
  let pending=loading.get(url);
  if(!pending){
   pending=unpack(url,type,q);
   loading.set(url,pending);
   const done=()=>loading.delete(url);
   pending.then(done,done);
  }
  try{return await pending}catch(e){failure=e}
 }
 throw failure;
}

// Prepare all requested banks off-screen. A synchronous swap keeps images, timing
// and rig dimensions from one quality together even across overlapping GM requests.
async function prepare(types,opts={}){
 const input=opts.quality??g.GB46EnemyTextureSize??768;
 const q=/^(512(px)?|sd)$/i.test(String(input))?512:768;
 const names=Array.from(new Set(types)).filter(t=>Object.hasOwn(size,t));
 if(opts.replace||q!==requested)epoch++;
 requested=q;
 const token=epoch;
 const ready=await Promise.all(names.map(type=>active.quality===q&&active.banks[type]||fetchBank(type,q,opts)));
 if(token!==epoch)return false;
 const banks=!opts.replace&&active.quality===q?{...active.banks}:{};
 for(const bank of ready)banks[bank.type]=bank;
 const atlas={},dims={};
 for(const [type,b] of Object.entries(banks)){atlas[type]=b.data;dims[type]=b.dims}
 active={quality:q,banks,atlas,dims};
 return true;
}

// The playfield owns the path and facing. The source poses start at the feet,
// facing left. Preserve the source height, rotations and displacement in depth.
function draw(ctx,{type,action,frame=0,height,rage=false,ball=false,dropFrame}){
 const bank=active.banks[type];
 if(!bank||!height)return false;
 const {images,red,jaw,data:d}=bank;
 const m=d.motions[action]||d.motions.rest,key=m.id,n=m.length;
 const tick=Math.max(0,Math.trunc(frame)||0),i=m.loop?tick%n:Math.min(n-1,tick);
 const f={...m.frames[i],x:0},p=f.pose,rig=d.rig[p];
 const k=height/size[type];
 ctx.save();
 try{
  ctx.scale(k,k);
  if(type==='rat'||type==='ratKing'){
   Rat.drawRatPose(ctx,images[p],rig,type,f,key,i);
  }else if(type==='wolf'||type==='direwolf'){
   const alpha=type==='direwolf',engine=alpha?Alpha:Wolf;
   const angry=alpha&&(m.rageFrom!=null?i>=m.rageFrom:rage);
   const drop=Number.isFinite(dropFrame)?dropFrame:key==='drop'?i-d.ball.releaseAt:null;
   const held=alpha&&!angry&&(ball||key==='drop')&&(drop==null||drop<0);
   if(key==='rest'){
    engine.drawIdle(ctx,images,i,d,{x:0,carry:held,phase:angry?2:1});
   }else{
    const img=(angry&&red[p])||(held&&jaw[p])||images[p];
    const [anchor,inset,s,dy]=rig,[w,h]=d.dims[p];
    ctx.save();
    ctx.translate(0,-f.lane);
    ctx.save();
    ctx.translate(0,-f.h-dy);
    if(f.angle)ctx.rotate(f.angle*Math.PI/180);
    ctx.drawImage(img,-anchor*s,dy-(h-inset)*s,w*s,h*s);
    ctx.restore();
    if(angry)Alpha.eyeFlare(ctx,f,d.rig,d.dims,d.eye[p],.28);
    if(key==='flex')engine.drawWolfDizzy(ctx,f,i,n,size[type]);
    ctx.restore();
   }
   if(alpha&&drop!=null&&drop>=0)Alpha.drawBall(ctx,images.props,d.ball,0,drop);
  }else{
   Raider.drawRaiderPose(ctx,images[p],rig,type,f,key,i);
   if(m.overlay?.head)Raider.drawRaiderDizzy(ctx,f,i,n,m.overlay.head);
   if(key==='shout')Raider.drawBanditCall(ctx,f,i-m.events[0].at,d.voice);
  }
  return true;
 }finally{ctx.restore()}
}

g.GB46Atlas={
 get quality(){return active.quality},
 get atlas(){return active.atlas},
 get dims(){return active.dims},
 image(type,pose='idle'){return active.banks[type]?.images[pose]},
 prepare,draw,paths,size,frameRate,version:'Enemy Motion v9',
 drawBanditArrow:Raider.drawBanditArrow
};
})(window);
