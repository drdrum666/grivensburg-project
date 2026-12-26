/* Grivensburg XI — the queue and vitals are entirely derived from the room. */
(function(w){
'use strict';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const accents={warrior:'#fb5942',rogue:'#bda1ff',archer:'#86d96f',mage:'#61caff',priest:'#ffc863',bard:'#c18bff'};
const faceTuning={
 face_archerF1:[.565,.415,1.10],face_archerM1:[.51,.38,1.07],
 face_bandit:[.48,.45,1.03],face_bowman:[.44,.35,1],face_chief:[.51,.435,1],
 face_bardM2:[.518,.416,1.06],face_bardM1:[.52,.385,1.07],face_bardF1:[.53,.4,1.08],
 face_mageF1:[.57,.435,1.08],face_mageF2:[.46,.442,1.08],face_mageM1:[.5,.42,1.04],
 face_priestF1:[.47,.39,1.07],face_priestF2:[.515,.4,1.03],face_priestM1:[.5,.415,1.03],
 face_rogueF1:[.55,.49,1.11],face_rogueM1:[.48,.456,1.06],
 face_warriorF1:[.51,.4,1.06],face_warriorF2:[.54,.4,1.07],face_warriorM1:[.515,.40,1.05]
};
const statusMap={hunterMark:'mark',stun:'stunned',frostbite:'ice',burn:'fire',wolf_grip:'grip',disorientation:'dazed',deep_wound:'deepWound',intercepted:'intercept',taunt:'taunted',shield:'guard',shieldWall:'guard',fury:'rageup',hamstring:'cripple',inspiring_riff:'music',prayer:'bless',royal_heal:'bless'};
const statusSet=new Set('aggro alert bleed bless chorus cripple dazed deepWound faith fear fire grip guard ice infected_wound infection intercept king luck mark music presence rageup riven second_wind sickness stealth stunned surrounded taunted'.split(' '));
const en=()=>w.GBLocale?.language==='en';
const brush=(c,y,h,a,b)=>{const g=c.createLinearGradient(0,y,0,y+h);g.addColorStop(0,a);g.addColorStop(1,b);return g};
function text(c,t,x,y,size,color,width=150,stroke=4,style='GBBook,Georgia,serif'){
 c.font='bold '+size+'px '+style;c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
 if(stroke){c.strokeStyle='#100909eb';c.lineWidth=stroke;c.strokeText(t,x,y,width)}
 c.fillStyle=color;c.fillText(t,x,y,width);
}
function compact(u,max=18){
 let word=u.name||'…';
 if(u.enemy&&u.number)word=(word.split(' ').length>1&&word.length>max-3?word.split(' ').at(-1):word)+' №'+u.number;
 if(word.length<=max)return word;
 const suffix=u.enemy&&u.number?' '+u.number:'';
 return word.slice(0,max-1-suffix.length)+'…'+suffix
}
function face(c,u,im,x,y,width,height){
 if(!im){
  c.fillStyle='#231a18';c.fillRect(x,y,width,height);text(c,u.name[0],x+width/2,y+height*.54,24,'#f2d9a6',width);return
 }
 const [cx,cy,zoom]=faceTuning['face_'+u.model]||[.5,.43,1];
 const sw=im.naturalWidth||im.width,sh=im.naturalHeight||im.height;
 const unit=Math.max(width,height*1.8*zoom);
 const scale=Math.max(width/sw,height/sh,unit/sw);
 const ox=clamp(sw*cx*scale-width*.5,0,sw*scale-width),oy=clamp(sh*cy*scale-height*.48,0,sh*scale-height);
 c.drawImage(im,x-ox,y-oy,sw*scale,sh*scale)
}
function medal(c,u,x,y,size,active,time,art){
 const col=active?'#ffcd6d':u.enemy?'#b76543':accents[u.cls]||'#a0c8c8';
 const k=active?1.14:1, width=size*k, half=width/2, h=Math.min(99,size*.95)*k;
 c.save();c.translate(x,y);
 c.beginPath();c.moveTo(-half+14,-h/2);c.lineTo(half+14,-h/2);c.lineTo(half-14,h/2);c.lineTo(-half-14,h/2);c.closePath();
 c.fillStyle='#170e0b';if(active){c.shadowColor='#ffaf39';c.shadowBlur=9+4*Math.sin(time*3)}
 c.fill();c.strokeStyle=col;c.lineWidth=active?4:1.6;c.stroke();c.shadowBlur=0;
 c.clip();const f=art(u.model?'face_'+u.model:u.art);
 face(c,u,f,-half-14,-h/2+4,width+28,h*.98);
 c.fillStyle=brush(c,-h/2,h*.65,'#090402fa','#13080600');c.fillRect(-half-14,-h/2,width+28,h);
 if(!active){c.fillStyle='#1009092d';c.fillRect(-half-14,-h/2,width+28,h)}
 const name=compact(u,10);
 text(c,name+(u.init?' ⚡'+u.init:''),8,-h/2+12,16,active?'#ffdc8c':'#ffe3c1',width-8,3);
 c.fillStyle=col;c.fillRect(-half-16,h/2-3,width+32,3);
 if(active){
  const s=((time*.52)%1)*2.6-1.3;
  const shade=c.createLinearGradient(width*s-18,5,width*s+18,18);
  shade.addColorStop(0,'#fff2b400');shade.addColorStop(.5,'#ffe4a340');shade.addColorStop(1,'#ffda7800');
  c.fillStyle=shade;c.fillRect(-half-15,-h/2,width+30,h);
 }
 c.restore()
}
function queue(c,s,time,art,zoom,phone){
 const count=s.order.length;
 if(!count)return;
 const reserved=Math.min(798,(innerWidth>740?282:249)*1600/Math.max(500,innerWidth));
 const right=phone?1550:1590-reserved;
 const left=phone?50:96;
 const size=Math.min(106,(right-left)/(count+.55));
 const x=phone?800:Math.min(800,right-size*count/2-19);
 const y=phone?59:68;
 c.save();c.globalAlpha=zoom?.46:1;
 const items=s.order.map(k=>s.units.get(k)).filter(Boolean);
 for(let i=items.length-1;i>=0;i--){
  medal(c,items[i],x+size*(i-(count-1)/2)+(i===0?-6:2),y,size*.98,i===0,time,art)
 }
 c.restore();
}
function gauge(c,x,y,w,h,value,max,a,b){
 c.fillStyle='#170e11de';c.fillRect(x-1,y-1,w+2,h+2);
 c.fillStyle='#6a5152';c.fillRect(x,y,w,h);
 const len=Math.max(0,(w-2)*clamp(value/Math.max(1,max),0,1));
 c.fillStyle=brush(c,y,h,a,b);c.fillRect(x+1,y+1,len,h-2);
 text(c,String(Math.round(value)),x+13,y+h*.5+1,h+2,'#ffefdc',23,2.5,'Georgia,serif');
}
function tag(c,u,art,scale=1,occupied=[]){
 if(u.hp<=0||u.alpha<.22)return;
 const w=clamp(u.h*.57,90,120),off=u.pinned?.27:/^rogue/.test(u.model)?.78:1;
 const power=['mage','priest'].includes(u.cls)?[u.record.power||0,100,u.cls==='priest'?'#fcc761':'#aa99ff']:
   u.resource&&u.resource!=='none'&&u.resourceMax>0?[u.record.resource||0,u.resourceMax,u.resource==='rage'?'#ff9833':'#1fc898']:null;
 let x=clamp(u.x,w*.5+10,1590-w*.5),y=u.y-u.h*off-12;
 const h=12, lines=u.enemy?1:1+Number(u.maxMP>0)+Number(!!power);
 y=Math.max(146,y-h*lines*scale);
 // Move colliding plates independently of the avatars, never move the actor itself.
 const ww=w*scale+8, hh=(lines*h+24+(u.enemy?22:0))*scale;
 const overlaps=(a,b)=>occupied.some(t=>Math.abs(t.x-a)<(t.w+ww)*.5&&b+hh>t.y&&b<t.y+t.h);
 if(overlaps(x,y-22)){
  outer: for(let dy of [-32,24,-60,56])for(let dx of [0,ww*.77,-ww*.77,ww,-ww]){
   if(x+dx-ww/2<3||x+dx+ww/2>1597||y+dy<124||y+dy>843)continue;
   if(!overlaps(x+dx,y-22+dy)){x+=dx;y+=dy;break outer}
  }
 }
 occupied.push({x,y:y-22,w:ww,h:hh});
 c.save();c.translate(x,y);c.scale(scale,scale);
 const effects=u.effects||[];
 text(c,compact(u,17),0,-12,20,u.enemy?'#ffd0b2':'#ffe4b3',w+22,4);
 gauge(c,-w/2,0,w,h,u.hp,u.maxHP,'#ed745b','#9e191b');
 if(!u.enemy&&u.maxMP>0)gauge(c,-w/2,h,w,h,u.mp,u.maxMP,'#669dee','#223d91');
 if(!u.enemy&&power)gauge(c,-w/2,h*(lines-1),w,h,...power,'#37221c');
 if(u.enemy&&u.attack!=null)text(c,'⚔ '+String(u.attack),0,h+12,16,'#ffdda5',w,4);
 for(let [i,f] of effects.slice(0,7).entries()){
  const key=statusMap[f.id]||f.id;
  const img=art(statusSet.has(key)?'status_'+key:(f.icon45||f.icon));
  const px=(i-(Math.min(7,effects.length)-1)*.5)*22;
  c.fillStyle='#1a1010';c.strokeStyle=f.kind==='debuff'?'#d86646':'#e4c47f';
  c.lineWidth=1.4;c.beginPath();c.arc(px,-35,10.4,0,Math.PI*2);c.fill();c.stroke();
  if(img)c.drawImage(img,px-9,-44,18,18);
  else text(c,(f.kind==='debuff'?'◆':'✦'),px,-34,13,'#eac99a',16,2);
  if(Number(f.counter)>0)text(c,f.counter,px+7,-28,12,'#fff3cc',17,2);
 }
 c.restore()
}
function shadow(c,u,first,t){
 const x=u.x,y=u.y+(u.lift||0),r=clamp(u.h*(/wolf|rat/i.test(u.model)?.72:.44),30,168);
 c.save();c.translate(x,y);c.scale(1,.163);
 const g=c.createRadialGradient(0,0,0,0,0,r);g.addColorStop(0,'#170804c0');g.addColorStop(1,'#10050300');
 c.fillStyle=g;c.fillRect(-r,-r,r*2,r*2);
 if(first&&u.hp>0){
  c.beginPath();c.arc(0,0,r*.86,0,Math.PI*2);c.strokeStyle='#ffd97b';c.globalAlpha=.72+.22*Math.sin(t*4);c.lineWidth=4;
  c.shadowBlur=9;c.shadowColor='#ffb54c';c.stroke()
 }
 c.restore()
}
function token(c,u,art){
 const h=Math.min(155,Math.max(54,u.h*.64)),y=u.y-h*.5;
 c.save();c.beginPath();c.ellipse(u.x,y,h*.41,h*.5,0,0,Math.PI*2);c.fillStyle='#1f1310';c.fill();
 c.strokeStyle=u.enemy?'#9e5947':'#c5a979';c.lineWidth=4;c.stroke();c.clip();
 const im=art(u.art)||art(u.model?'face_'+u.model:null);
 face(c,u,im,u.x-h*.41,u.y-h*.5,h*.82,h);c.restore()
}
function backdrop(c,s,art,box){
 const image=art(s.bg);
 if(image){
  const dx=box?.L||0,dy=box?.Y||0;
  if(dx>3||dy>3){
   const z=Math.max(1+dx/800,1+dy/450);
   c.drawImage(image,800-800*z,450-450*z,1600*z,900*z)
  }else c.drawImage(image,0,0,1600,900)
 }
 else{c.fillStyle=brush(c,0,900,'#100911bd','#44260d55');c.fillRect(0,0,1600,900)}
}
function results(c,fx,t,map){
 for(let a of fx){
  const u=map.get(a.id); if(!u)continue;
  const f=clamp((t-a.start)/1170,0,1);
  const n=a.value,word=typeof n==='string'?n:(n>0?'+':'−')+Math.abs(n)+(a.kind==='mana'?' MP':en()?' HP':' ХП');
  const scale=1+.2*Math.sin(Math.min(1,f*4)*Math.PI);
  c.save();c.globalAlpha=clamp((1-f)*3,0,1);
  const top=u.y-u.h*(/^rogue/.test(u.model)?.77:1);
  const high=top<193;
  const x=clamp(u.x+(high?(u.x>800?-1:1)*Math.min(143,u.h*.67):0),90,1510);
  const y=clamp(top-36-64*f,143,862);
  const color=typeof n==='string'?'#fce1a9':a.kind==='mana'?'#8ccaff':n>0?'#96ff9b':'#ff6653';
  text(c,word,x,y-(a.kind==='mana'?32:0),scale*(a.crit?52:39),color,208,6);
  c.restore()
 }
}
w.GBActionUI={text,queue,tag,shadow,token,backdrop,results,compact};
})(window);
