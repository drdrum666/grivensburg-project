/* Grivensburg / local battle effects. All particles are functions of elapsed
   attack time. No per-turn particle store, timers, music or remote assets. */
(function(g){
'use strict';
const PI=Math.PI,TAU=PI*2,cs=Math.cos,sn=Math.sin,sat=v=>Math.min(1,Math.max(0,v));
const span=(x,a,b)=>sat((x-a)/(b-a)),fade=(x,a,b)=>1-span(x,a,b);
const ease=x=>1-(1-sat(x))**3, bell=x=>sn(PI*sat(x)),mix=(a,b,x)=>a+(b-a)*x;
let seed=95617;
const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const bits=Array.from({length:64},()=>[rnd(),rnd(),rnd(),rnd(),rnd()]);
// Gradients are cached in small canvases. Each frame only scales and blends them.
const lights=new Map();
function glow(c,x,y,r,rgb,a=1,yr=r){
 if(!(a>.004&&r>0&&yr>0))return;
 let img=lights.get(rgb);
 if(!img){
  img=document.createElement('canvas');img.width=img.height=128;
  const k=img.getContext('2d'),d=k.createRadialGradient(64,64,0,64,64,64);
  for(const [u,v] of [[0,'ff'],[.13,'ca'],[.3,'7e'],[.6,'25'],[1,'00']])d.addColorStop(u,rgb+v);
  k.fillStyle=d;k.fillRect(0,0,128,128);lights.set(rgb,img);
 }
 const a0=c.globalAlpha;c.globalAlpha*=sat(a);
 c.drawImage(img,x-r,y-yr,r*2,yr*2);c.globalAlpha=a0;
}
function poly(c,p,col,lineWidth=0){
 c.beginPath();c.moveTo(p[0],p[1]);
 for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
 if(lineWidth){c.strokeStyle=col;c.lineWidth=lineWidth;c.stroke()}
 else{c.closePath();c.fillStyle=col;c.fill()}
}
function ellipse(c,x,y,a,b,col,w=0,start=0,end=TAU){
 c.beginPath();c.ellipse(x,y,Math.max(.01,a),Math.max(.01,b),0,start,end);
 if(w){c.lineWidth=w;c.strokeStyle=col;c.stroke()}
 else{c.fillStyle=col;c.fill()}
}
function star(c,x,y,r,col,aspect=1){
 if(r<.2)return;
 c.save();c.translate(x,y);c.scale(r,r*aspect);
 poly(c,[0,-1,.14,-.12,1,0,.14,.12,0,1,-.14,.12,-1,0,-.14,-.12],col);c.restore()
}
const fire=['#ff5c16','#ffbf39','#fff4be'],ice=['#37aaff','#8aeaff','#edffff'],gold=['#ed9b38','#ffda77','#fff8d2'],holy=['#53e9ae','#faf399','#ffffe0'],arc=['#7051ff','#9ac4ff','#fffaff'],mist=['#7445c8','#dfbcff','#fff1fe'],blood=['#db2426','#ff7240','#ffe9b5'];
function flash(c,x,y,s,p,pal){
 if(p<0||p>1)return;
 const a=(1-p)**2,r=s*(.46+.54*ease(p));
 c.save();c.translate(x,y);c.globalCompositeOperation='lighter';c.globalAlpha*=a;
 glow(c,0,0,r,pal[0],.92);glow(c,0,0,.58*r,pal[1],.88);
 ellipse(c,0,0,.58*r,.58*r,pal[1],1.8*(1-p));star(c,0,0,r*.84,pal[2],.5);
 c.rotate(.54);star(c,0,0,r*.44,pal[2]);c.restore()
}
function sparks(c,x,y,u,pal,r,n=16,grav=15,bias=0){
 if(u<0||u>=1)return;
 c.save();c.translate(x,y);c.globalCompositeOperation='lighter';
 const a=c.globalAlpha;
 for(let i=0;i<n;i++){
  const [k,l,q,f,m]=bits[i],p=sat(u*(1.1+l*.85)-q*.12);
  if(!p||p===1)continue;
  const dx=cs(TAU*k)+bias,dy=sn(TAU*k),d=r*(.25+.75*f)*ease(p);
  const x=dx*d,y=dy*d+grav*p*p,t=r*(.02+.12*m)*(1-p);
  c.globalAlpha=a*bell(p)**.55;
  poly(c,[x-dx*t,y-dy*t,x,y],pal[i%3],.8+q*1.5);
  if(i%3===0)glow(c,x,y,r*.10,pal[0],.9);
 }
 c.restore()
}
// Ribbon follows an ellipse. Sharp tip, narrow splits and a hot inner edge.
function ribbon(c,rx,ry,start,end,w,col){
 const p=[],q=[],n=28;
 for(let i=0;i<=n;i++){
  const f=i/n,a=mix(start,end,f),v=w*bell(f)**.68;
  p.push(cs(a)*rx,sn(a)*ry);q.unshift(cs(a)*(rx-v),sn(a)*(ry-v));
 }
 poly(c,p.concat(q),col)
}
function spiral(c,t,rad,pal,count=3,tilt=.31){
 for(let i=0;i<count;i++){
  const a=t*7.4+i*TAU/count;c.save();c.rotate(a);
  ribbon(c,rad,.77*rad,-1.25+tilt*i,.45,.09*rad,pal[i%2]);c.restore()
 }
}
function charge(c,t,k,pal,r){
 const a=span(t,.035,.26)*fade(t,.35,.42);
 if(!a)return;
 c.save();c.globalCompositeOperation='lighter';c.globalAlpha*=a;
 const z=span(t,.04,.35);glow(c,0,0,r*(1+.8*z),pal[0],.8);
 for(let i=0;i<13;i++){
  const [j,h,q]=bits[i],f=(q+z*.78)%1,d=r*(1-f)*(1.8+h),b=TAU*j+z*2;
  star(c,cs(b)*d,sn(b)*d,4.2*bell(f),pal[i%3],.54+h);
 }
 spiral(c,t,r*(1.06+.45*z),pal);
 glow(c,0,0,r*(.3+.55*z),pal[1],1);star(c,0,0,r*(.4+.52*z),pal[2],.56);c.restore();
}
function comet(c,t,r,len,pal,kind){
 // Local +X is forward. Flame tongues fan out behind a white-hot core.
 const hot=pal===fire,frost=pal===ice;
 if(hot){
  c.save();
  for(let i=0;i<9;i++){
   const [j,q,k]=bits[i],p=(j+t*2.55)%1;
   glow(c,-p*len,(q-.55)*r*2.2-r*p*p*.48,r*(.69+k*.83),'#342638',.45*bell(p));
  }
  c.restore()
 }
 c.save();c.globalCompositeOperation='lighter';
 const tail=c.createLinearGradient(-len,0,0,0);tail.addColorStop(0,pal[0]+'00');tail.addColorStop(.72,pal[0]+'a0');tail.addColorStop(1,pal[1]);
 poly(c,[-len,0,-r*.34,-r*.75,r*.5,0,-r*.34,r*.75],tail);
 for(let i=0;i<18;i++){
  const [j,q,k,f]=bits[i],p=(t*2.8+j)%1,w=(2*q-1)*r*(1.35-.38*p),x=-len*p;
  const b=(1-p)**.7,z=(1.2+f)*b;
  poly(c,[x,w,x+Math.min(24,(.02+.17*k)*len),w*b],pal[i%3],z);
  if(i%5===0)star(c,x,w,4*bell(p),pal[2],.7);
 }
 glow(c,0,0,r*2.35,pal[0],.86);
 if(frost){
  const reach=r*1.46;
  poly(c,[-r*1.7,-r*.88,-r*.7,-r*.83,reach,0,-r*.8,r*.84,-r*1.7,r*.72,-r*.85,0],pal[0]);
  poly(c,[-r*1.8,-r*.86,reach,0,-r*.68,0],pal[1]);
  poly(c,[-r*2.25,.5,reach,.1,-r*.7,.28*r],pal[2]);
  star(c,.55*r,0,r*.85,pal[2],1.8)
 }else{
  c.globalCompositeOperation='source-over';
  if(hot)for(let i=0;i<12;i++){
   const [j,q,k,f]=bits[i],p=(j+t*2.31)%1,x=-r*(.4+2.78*p),y=(q*2-1)*r*1.15,b=.14+k*.35;
   c.save();c.translate(x,y);c.rotate((i%2===0?1:-1)*(.07+.33*f)*sn(14*t+j*TAU));
   c.scale(r*b*(1.4-p*.4),r*b*(1-p*.5));c.fillStyle=i%2?'#ff6f14ce':'#ff3116b5';
   c.beginPath();c.moveTo(-2.9,-.5);c.bezierCurveTo(-.6,.25,-.5,-1.45,.8,-.85);
   c.bezierCurveTo(2.32,-.2,1,1.3,-.16,1);c.quadraticCurveTo(-1,.86,-2.9,-.5);c.fill();c.restore()
  }
  const ball=c.createRadialGradient(r*.22,-r*.2,0,0,0,r);
  ball.addColorStop(0,'#ffffff');ball.addColorStop(.38,pal[2]);ball.addColorStop(.7,pal[1]);ball.addColorStop(1,pal[0]);
  ellipse(c,0,0,r,r,ball);
  c.globalCompositeOperation='lighter';spiral(c,t,r*1.14,pal,2);
  glow(c,r*.36,0,r*.71,pal[1],.8)
 }
 c.restore()
}
function arrow(c,crit,p,hit){
 const sunk=hit&&p>=0;
 // Shaft extends back from the point of entry. A buried head is never drawn
 // on the archer's side. A critical point only emerges on the far side.
 c.save();c.translate(sunk?(crit?25:5)*ease(p*11):0,0);
 if(!sunk){
  c.globalAlpha*=.54;
  poly(c,[-155,0,-42,-2.4,-19,0,-42,2.4],crit?'#ffda73':'#f8dfba');
  c.globalAlpha/=.54
 }
 const end=sunk?crit?-33:-8:-7;
 poly(c,[-76,0,end,0],'#24171b',4.6);poly(c,[-76,-.42,end,-.42],'#d2a16a',2.1);
 for(const side of [-1,1]){
  poly(c,[-75,0,-80,side*5.4,-67,side*5.4,-59,0],crit?'#ffe7a3':'#f0cab0');
  poly(c,[-71,side*.4,-75,side*4.7,-69,side*4.7,-64,side*.4],'#a32821')
 }
 if(!sunk||crit){
  poly(c,[3.2,0,-11,-5,-8,0,-11,5],'#181018');
  poly(c,[1.5,0,-10,-4,-7,0],'#fff8df');poly(c,[1.5,0,-10,4,-7,0],'#949598')
 }
 c.restore()
}
function frost(c,x,y,r,t){
 const b=span(t,.64,.85);
 if(!b)return;
 c.save();c.translate(x,y);c.scale(r,r);c.globalAlpha*=fade(t,.94,1);
 glow(c,0,-9,76,'#54dafa',.58,24);ellipse(c,0,-1,44,8,'#cafaff',1.5);
 for(let i=0;i<11;i++){
  const [q,f,k,d]=bits[i],x=-38+i*7.6,h=(16+q*39)*ease(b*1.45-k*.32);
  if(h<.1)continue;
  c.save();c.translate(x,4*sn(i*.75));c.rotate(x*.01+(f-.5)*.3);
  const w=5+7*d;
  poly(c,[-w,0,-w*.85,-h*.7,1,-h,w,-h*.62,w,0],'#347ec7d9');
  poly(c,[-w,0,-w*.85,-h*.7,1,-h,0,-h*.55],'#c8f7ff');
  poly(c,[0,-h*.55,1,-h,w,-h*.62],'#f3ffff');
  poly(c,[0,-h*.55,w,-h*.62,w,0,1,-3],'#68cbe5ce');
  poly(c,[-w,0,0,-h*.55,1,-h],'#e5feff',1.15);c.restore()
 }
 c.globalCompositeOperation='lighter';
 for(let i=0;i<9;i++){
  const [j,q,k]=bits[i],p=(j+b*.59)%1,x=(q-.5)*93;
  glow(c,x,-11-p*(13+21*k),13+5*p,'#a4f5ff',.41*bell(p));
  star(c,x,-9-p*42,5*bell(p),ice[2],1.45)
 }
 c.restore()
}
function burst(c,p,pal,r){
 c.save();c.globalCompositeOperation='lighter';
 for(let i=0;i<13;i++){
  const [j,k,q,m]=bits[i],f=sat(p*(1.1+j*.54)-.1*k);
  if(!f||f===1)continue;
  const a=TAU*k,d=(.45+q*.65)*ease(f)*r;
  c.save();c.globalAlpha*=(1-f)**.73;c.rotate(a);c.translate(d,0);
  const h=(.1+m*.2)*r,w=h*(.14+.27*q);
  if(pal===ice){
   poly(c,[h,0,0,-w,-.55*h,0,.1*h,w],ice[0]);
   poly(c,[h,0,0,-w,-.55*h,0],ice[2])
  }else{
   glow(c,0,0,h*1.7,pal[0],.88);
   poly(c,[h,0,0,-w,-.55*h,0,.1*h,w],pal[1])
  }
  c.restore()
 }
 c.restore()
}
function ranged(c,o,kind){
 const {x,y,tx,ty,t,crit,dx,dy,hit,th,feetY}=o;
 const shaft=kind==='arrow',pal=kind==='ice'?ice:kind==='magic'?arc:kind==='heal'?holy:shaft?gold:fire;
 const isFire=pal===fire,small=kind==='spark'||o.action==='spark';
 const r=(small?12:isFire?23:16)*(crit?1.34:1),distance=Math.hypot(dx,dy),ang=Math.atan2(dy,dx);
 const ratio=(t-.35)/.29,p=sat(ratio),q=(t-.64)/.36;
 const end=hit?p:ratio,ex=hit?tx:tx,ey=hit?ty:ty-th*.42;
 const lift=shaft?Math.min(14,distance*.017):0;
 const X=mix(x,ex,end),Y=mix(y,ey,end)-lift*4*end*(1-end);
 if(t<.44){
  c.save();c.translate(x,y);
  if(shaft&&crit){glow(c,0,0,32,gold[0],.6*bell(t/.42));star(c,0,0,17*bell(t/.42),gold[2],.32)}
  if(!shaft)charge(c,t,kind,pal,r*1.3);
  c.restore()
 }
 if(t<.35)return;
 if(shaft){
  c.save();c.translate(X,Y);c.rotate(Math.atan2(ey-y-lift*4*(1-2*end),dx));
  c.globalAlpha*=fade(t,hit?.95:.69,hit?1:.82);
  if(o.action==='double'){
   for(const offset of [-6,6]){c.save();c.translate(0,offset);arrow(c,crit,q,hit);c.restore()}
  }else arrow(c,crit,q,hit);
  c.restore()
 }else if(q<0||!hit){
  c.save();c.translate(X,Y);c.rotate(Math.atan2(ey-y,dx));c.globalAlpha*=fade(t,.71,.89);
  comet(c,t,r,Math.max(r*2.6,Math.min(170,p*distance*.84)),pal,kind);c.restore()
 }
 if(q>=0&&hit){
  const l=shaft?42:4.5*r;
  flash(c,tx,ty,l,q*1.94,pal);
  if(!shaft)burst(c,Math.min(1,q*1.14),pal,l*.93);
  sparks(c,tx,ty,q,pal,l*.95,crit?25:16,isFire?-43:34,cs(ang)*.15);
  if(pal===ice)frost(c,tx,feetY,sat(th/180)*.61+.47,t);
  if(isFire){
   c.save();c.globalCompositeOperation='lighter';c.globalAlpha*=fade(q,.45,1);
   for(let i=0;i<11;i++){
    const [k,j,f,w]=bits[i],v=(q*1.32+k)%1;
    const X=tx+(j-.5)*r*2.2,Y=ty+(f-.45)*th*.5-r*1.8*v;
    glow(c,X,Y,r*(.55+w*.4),fire[0],bell(v)*.72,r*(1.25+w*.52));star(c,X,Y,5*bell(v),fire[1],2);
   }
   c.restore()
  }
 }
}
function weapon(c,o){
 const {actor,t,crit,hit,tx,ty,dir,action,type}=o;
 const f=(t-.58)/.42,animal=['wolf','direwolf','rat'].includes(actor)||['jump','maul'].includes(type);
 const ghost=actor==='rogue',heavy=crit||action==='power',pal=ghost?mist:animal?blood:gold;
 const p=span(t,.34,.71),contact=hit?0:-dir*29;
 if(p>0&&p<1){
  c.save();c.translate(tx+contact,ty);c.scale(dir,1);
  c.globalCompositeOperation='lighter';c.globalAlpha*=bell(p)**.54;
  if(animal){
   c.rotate(-.82);const v=span(p,.11,.84);
   for(const side of [-1,1]){
    const d=37*(1-ease(v))+(1-v)*6;c.save();c.translate(0,d*side);c.scale(1,side);
    for(let i=-2;i<=2;i++){
     const h=Math.abs(i)===2?17:9;
     poly(c,[i*11-5,20+Math.abs(i)*2,i*11+1,21-h,i*11+5,20+Math.abs(i)*2],pal[1])
    }
    poly(c,[-32,29,0,19,32,29,0,24],pal[0]);c.restore()
   }
  }else{
   const r=heavy?106:ghost?64:82;
   c.translate(-r*.77,0);c.rotate(.17);
   const a=-2.15+ease(p*.71)*2.96,tail=a-(heavy?1.93:1.5)*bell(p)**.55;
   ribbon(c,r,r*.9,tail,a,heavy?23:13,pal[0]+'ce');
   ribbon(c,r+1,r*.9+1,tail+.03,a+.11,heavy?7:4,pal[2]);
   ribbon(c,r+8,r*.9+7,tail-.18,a-.1,2,pal[1]);
   if(ghost)ribbon(c,r-19,r*.86,tail-.2,a-.06,3,pal[2])
  }
  c.restore()
 }
 if(ghost&&t<.65){
   c.save();c.globalAlpha*=bell(t/.65);
   for(let i=0;i<12;i++){
    const [k,j,f,u]=bits[i];glow(c,tx-dir*(50+k*106),ty+(j-.5)*108+32*(.45-t),16+u*35,'#695592',.25+f*.14)
   }
   c.restore()
 }
 if(hit&&f>=0){
  flash(c,tx,ty,heavy?100:56,f*1.85,pal);
  sparks(c,tx,ty,f,pal,heavy?107:61,heavy?27:14,44,.23*dir);
  if((actor==='warrior'||ghost||animal)&&o.amount!==0){
    c.save();c.translate(tx,ty);c.scale(dir,1);c.rotate(ghost?-.73:animal?2:.81);c.globalAlpha*=fade(f,.64,.98);
    const d=(heavy?49:23)*ease(f*5);
    for(let i=0;i<(animal?3:1);i++){
     const y=(i-1)*8;
     poly(c,[-d,y,-2,y-2.7,d*.8,y+1,6,y+2.9],'#4d0a14');poly(c,[-d,y,0,y-1,d*.8,y+1,4,y+.6],'#cd273a')
    }
    c.restore()
  }
 }
}
function whirl(c,o){
 const {t,x,y,hit,crit}=o;
 const p=span(t,.23,.89);
 if(!p||p>=1)return;
 c.save();c.translate(x,y);c.rotate(-.13);c.globalCompositeOperation='lighter';c.globalAlpha*=bell(p)**.55;
 for(let i=0;i<3;i++){
  const a=TAU*1.35*p+i*2.16,r=(crit?198:168)*(.56+.44*ease(p*2))*(1-.06*i);
  ribbon(c,r,49,a-2.5,a,13,blood[i%2]+'aa');ribbon(c,r+2,51,a-2.16,a+.18,5,gold[1]);
  ribbon(c,r+5,56,a-1.61,a+.31,2,gold[2]);glow(c,r*cs(a),51*sn(a),20,gold[0],.9)
 }
 for(let i=0;i<20;i++){
  const [q,k,b,j]=bits[i],a=q*TAU+p*5.1,r=130+k*63;
  star(c,r*cs(a),53*sn(a)+44*(b-.5),1.4+3.6*j,gold[i%3],.55)
 }
 c.restore()
}
function blessings(c,o,pal){
 const {t,tx,ty,feetY,h,th,hit}=o;
 if(o.type==='heal'&&Math.hypot(o.dx,o.dy)>26){
  if(t<.41){c.save();c.translate(o.x,o.y);charge(c,t,o.type,pal,17);c.restore()}
  const p=span(t,.33,.64),a=bell(span(t,.33,.78));
  if(a>0){
   c.save();c.translate(o.x,o.y);c.rotate(Math.atan2(o.dy,o.dx));c.globalCompositeOperation='lighter';c.globalAlpha*=a;
   const d=Math.hypot(o.dx,o.dy)*p;
   const pts=[];
   for(let i=0;i<=25;i++){const u=i/25;pts.push(d*u,12*sn(u*TAU-9*t)*bell(u))}
   poly(c,pts,pal[0]+'52',14);poly(c,pts,pal[1],3);glow(c,d,0,24,pal[0]);c.restore()
  }
 }
 const p=span(t,.45,1);
 if(!hit||p<=0||p>=1)return;
 c.save();c.translate(tx,feetY);c.globalCompositeOperation='lighter';c.globalAlpha*=Math.min(1,bell(p)*1.5);
 const w=44,hh=Math.max(42,th*.82);
 glow(c,0,-hh*.45,w*1.55,pal[0],.4,hh*.85);
 ellipse(c,0,-3,w,11,pal[1],1.3);ellipse(c,0,-3,w+5,13,pal[0],.8);
 for(let i=0;i<2;i++){
  const s=[];
  for(let j=0;j<22;j++){
   const q=j/21,f=(.06+p*.91)-q*.4;
   if(f<0)break;
   s.push(cs(f*TAU*1.45+t*4.7+i*PI)*w*(1-.39*f),-hh*f)
  }
  if(s.length>2){poly(c,s,pal[i]+'66',7);poly(c,s,pal[i],1.6);star(c,s[0],s[1],6,pal[2])}
 }
 for(let i=0;i<16;i++){
  const [j,q,k,d]=bits[i],b=(p*.71+k)%1;
  star(c,(q-.5)*2.1*w,-b*hh,6*bell(b)*(.58+d),pal[i%3],1.34)
 }
 c.restore()
}
function wave(c,o,kind){
 const {x,y,t,action}=o,p=span(t,.24,.99),song=kind==='song';
 if(!p||p===1)return;
 const pal=song?arc:kind==='howl'||action==='howl'?ice:blood;
 c.save();c.translate(x,y);c.globalCompositeOperation='lighter';
 const alpha=c.globalAlpha;
 for(let i=0;i<3;i++){
  const u=span(p,i*.12,.76+i*.12);if(!u||u>=1)continue;
  c.globalAlpha=alpha*(1-u)**.72;
  const r=25+ease(u)*228,ry=r*.37;
  ellipse(c,0,0,r,ry,pal[0]+'67',4.5);
  ellipse(c,0,0,r,ry,pal[1],1.15);
  for(const j of [0,PI])ribbon(c,r+5,ry+3,j-.61,j+.52,4,pal[2])
 }
 c.globalAlpha=alpha*bell(p);
 if(song){
  for(let i=0;i<9;i++){
   const [j,q,d,f]=bits[i],v=(p*.74+j*.59)%1;
   c.save();c.globalAlpha*=bell(v);c.translate((i%2?-1:1)*(40+q*130)*(.75+p),-v*98+sn(i+p*9)*18);
   c.rotate(d-.36);c.scale(.68+f*.46,.68+f*.46);
   glow(c,2,-4,17,pal[0],.82);ellipse(c,0,0,5,3.5,pal[2]);poly(c,[4,0,4,-16,13,-12,13,-8,4,-11,6,0],pal[1]);
   c.restore()
  }
 }else{
  for(let i=0;i<18;i++){
   const [j,q,k,m]=bits[i],a=j*TAU,r=39+136*p+36*k;
   poly(c,[r*cs(a),r*.31*sn(a),(r+19*m)*cs(a),(r+19*m)*.31*sn(a)],pal[i%3],.65+q*1.26);
  }
 }
 c.restore()
}
function sigil(c,o,kind){
 const {t,tx,ty,feetY}=o,p=span(t,.2,.98);
 if(!p||p>=1)return;
 const trap=kind==='trap',pal=trap?gold:kind==='mark'?blood:ice;
 c.save();c.translate(tx,trap?feetY:ty);c.globalAlpha*=Math.min(1,bell(p)*1.6);c.globalCompositeOperation='lighter';
 const r=46-22*ease(p*1.45);
 if(trap)c.scale(1,.51);
 glow(c,0,0,59,pal[0],.5);ellipse(c,0,0,r,r,pal[1],2);ellipse(c,0,0,r+4,r+4,pal[0],1);
 const n=trap?12:4;
 for(let i=0;i<n;i++){
  c.rotate(TAU/n);poly(c,[r+7,-3,r*.58,0,r+7,3],pal[2])
 }
 c.restore()
}
function draw(c,event){
 const o={...event};o.t=sat(o.t);if(!(o.t>0&&o.t<1))return;
 o.x=Number(o.x)||0;o.y=Number(o.y)||0;
 if(!Number.isFinite(o.tx))o.tx=o.x;if(!Number.isFinite(o.ty))o.ty=o.y;
 o.h=o.h||180;o.th=o.th||o.h;o.feetY=o.feetY??(o.ty+o.th*.63);o.hit=o.hit!==false;
 o.dx=o.tx-o.x;o.dy=o.ty-o.y;o.dir=o.dir||Math.sign(o.dx)||1;
 let type=o.type;if(type==='status')type=o.action;
 c.save();c.lineJoin='round';c.lineCap='round';
 try{
  switch(type){
   case 'arrow':case 'fire':case 'ice':case 'spark':case 'magic':ranged(c,o,type);break;
   case 'heal':case 'potion':case 'prayer':blessings(c,o,holy);break;
   case 'empower':blessings(c,o,arc);break;
   case 'melee':case 'power':case 'jump':case 'maul':case 'intercept':case 'shadow':weapon(c,o);break;
   case 'spin':whirl(c,o);if(o.hit){flash(c,o.tx,o.ty,60,(o.t-.58)*4,gold);sparks(c,o.tx,o.ty,(o.t-.58)/.42,blood,72)}break;
   case 'shout':case 'aggro':case 'charge':case 'roar':case 'howl':case 'song':wave(c,o,type);break;
   case 'mark':case 'trap':case 'block':sigil(c,o,type);break;
  }
 }finally{c.restore()}
}
let context,bus,noise,muted=false;
function unlock(){
 const Constructor=g.AudioContext||g.webkitAudioContext;
 if(!Constructor)return;
 if(!context){
  try{context=new Constructor()}catch{return}
  bus=context.createGain();bus.gain.value=muted?0:.5;bus.connect(context.destination);
  const n=context.sampleRate*.69|0;noise=context.createBuffer(1,n,context.sampleRate);
  const ch=noise.getChannelData(0);
  for(let i=0;i<n;i++)ch[i]=rnd()*2-1;
 }
 if(context.state==='suspended')context.resume().catch(()=>{})
}
function mute(value=true){
 muted=!!value;
 if(bus){bus.gain.cancelScheduledValues(context.currentTime);bus.gain.setTargetAtTime(muted?0:.5,context.currentTime,.008)}
}
function sound(type,critical=false){
 if(muted||!bus||context.state!=='running'||['aggro','charge','shout','roar','howl','pass','wait','status','move'].includes(type))return;
 const ctx=context,start=ctx.currentTime+.009,loud=critical?1.25:1;
 const synth=(noiseSource,delay,duration,from,to,amp,wave='sine',peak=.013)=>{
  const at=start+delay,source=noiseSource?ctx.createBufferSource():ctx.createOscillator(),gain=ctx.createGain();
  let ramp;
  if(noiseSource){source.buffer=noise;const f=ctx.createBiquadFilter();f.type='bandpass';f.Q.value=.82;source.connect(f);f.connect(gain);ramp=f.frequency}
  else{source.type=wave;source.connect(gain);ramp=source.frequency}
  ramp.setValueAtTime(from,at);ramp.exponentialRampToValueAtTime(to,at+duration);
  gain.gain.setValueAtTime(.0001,at);gain.gain.linearRampToValueAtTime(amp*loud,at+peak);
  gain.gain.exponentialRampToValueAtTime(.0001,at+duration);gain.connect(bus);
  source.start(at);source.stop(at+duration+.01)
 };
 const air=(...p)=>synth(true,...p),note=(...p)=>synth(false,...p);
 if(type==='heal'||type==='prayer'||type==='song'||type==='potion'){
  const key=type==='song'?392:523.25;
  for(const [i,f]of [1,1.5,2,2.5].entries())note(i*.056,.51,key*f,key*f*.997,.062,i===0?'triangle':'sine');
  air(0,.43,850,4900,.057,'sine',.14);return
 }
 if(type==='fire'||type==='spark'){
  air(0,.44,330,1430,.37,'sine',.1);air(.19,.44,1350,97,.32);note(.2,.36,130,40,.16);return
 }
 if(type==='ice'||type==='magic'||type==='empower'){
  air(0,.39,750,4200,.16,'sine',.06);
  note(0,.24,440,1180,.044);for(let i=0;i<4;i++)note(.19+.017*i,.32,1190+i*601,1200+i*580,.042);
  return
 }
 if(type==='arrow'){
  note(0,.19,221,97,.1,'triangle');air(.007,.32,3350,650,.2);air(.18,.23,1160,180,.21);note(.19,.13,121,53,.14);return
 }
 air(0,.28,525,2850,.25,'sine',.06);air(.109,.17,2670,650,.17);
 note(.106,.25,critical?150:196,52,.16);
 if(['spin','melee','intercept','power','trap','block'].includes(type)){
  note(.112,.23,1330,1264,.033);note(.112,.17,2100,2088,.017)
 }
}
g.Flourish={draw,unlock,sound,mute,get audio(){return context}};
})(globalThis);


// HF45 · проекция поля, передвижение и дождь. В том же окне, без вложенного HTML.

(function(g){
'use strict';
const A=Arena,PI=Math.PI,lim=(x,a=0,b=1)=>Math.max(a,Math.min(x,b)),mix=(a,b,t)=>a+(b-a)*t,ease=x=>{let u=lim(x);return u*u*(3-2*u)};
let tall46;
function load46(){
 if(!tall46){tall46=new Image();tall46.src=g.HF45Media.src_stage_0}
 return tall46.decode()
}
const sheet=new Image();sheet.src=g.HF45Media.src_stage_1;
const rectangles={tree:[3,14,503,470],bush:[517,201,505,280],pillar:[1163,17,250,470],heap:[3,683,506,222],table:[520,629,500,303],stage:[1031,698,504,209]};

// Floor space is separate from the board that owns collisions. Every row of soles
// is projected with the same perspective transform as the cover and path nodes.
const cache=new WeakMap();
// A lane always owns the full interval between two projected seams. One fixed
// transverse pitch keeps vertical neighbours on the same plumb line.
const pitch=148, bottom=(900-94)/.919;
const edges=[350,415,484,556,631,710,792,bottom];
const centre=i=>(edges[i]+edges[i+1])*.5;
const five=[350,444,544,649,760,bottom],three44=[365,527,697,bottom],seams43=s=>s?.rows===3?three44:s?.rows===5?five:edges;
function floorY(y,s){
 const edges=seams43(s),i=lim(Math.floor(y+.5),0,edges.length-2);
 return mix(edges[i],edges[i+1],y+.5-i)
}
function plane(x,y,s){return {x:800+(x-5)*pitch,y:floorY(y,s)}}
function pt(s,p){return plane(A.X(p),A.Y(p),s)}
function footprint(s,p){
 const edges=seams43(s);
 const r=A.Y(p),q=pt(s,p);q.rx=pitch*.5;q.seam=(edges[r+1]-edges[r])*.5;q.ry=Math.min(q.seam,43);return q
}
function pos(s,p,u){
 const q=pt(s,p);
 // Only the painted stance moves. The cell, collision, ring and reach stay put.
 if(!u||!u.hp||u.pinned||u.pinnedTo)return q;
 if(s.cfg?.encircle&&!u.bad&&u.contact)q.x+=pitch*.115;
 if(!s.cfg?.encircle&&s.rows>=5&&p===s.initial46?.[u.id]){
  const ally=d=>Object.keys(s.initial46).some(k=>s.initial46[k]===p+d*A.W&&s.u[k]?.bad===u.bad);
  const lower=ally(1)||ally(2),upper=ally(-1)||ally(-2);
  if(upper||lower){
   const margin=(A.X(p)===0||A.X(p)===10)?.16:.264;
   q.x+=pitch*margin*(lower&&!upper?-1:1);
   if(upper&&lower)q.x+=pitch*.016;
   if(upper&&!lower&&(ally(-3)||ally(-4)))q.x-=pitch*margin*2
  }
 }
 const top=s.u&&A.Y(p)>0&&A.at(s,p-A.W).find(a=>!a.pinnedTo&&a.id!==u.id);
 if(top&&u.bad&&!top.bad&&!top.hidden&&!top.pinned&&!!s.high[top.p]===!!s.high[p])q.x-=pitch/3;
 return q
}
const pair=(s,p)=>{const q=pt(s,p);return [q.x,q.y]};
function scale(s,p,u){
 const n=Object.keys(s.u).length,row=A.Y(p);
 if(s.cfg?.encircle)return (s.rows===7?(u.bad?199:222):(u.bad?215:246))*(.989+.03*row/(s.rows-1));
 let k=(n<7?319:n<=10?290:n<=13?273:n<=17?249:238)*(.991+.028*row/6);
 if(u.t==='wolf'||u.t==='direwolf'||u.t==='rat')k*=1.055;
 return Math.min(k,261+row*26)
}
function cpath(c,pts,close=false){
 c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));if(close)c.closePath()
}
function ring(c,x,y,color,w=56,h=15,width=2.3){
 c.beginPath();c.ellipse(x,y,w,h,0,0,2*PI);c.strokeStyle=color;c.lineWidth=width;c.stroke()
}
function label(c,txt,x,y,size=18,color='#fff2dc',face='Georgia,serif',stroke=4){
 c.save();c.font='bold '+size+'px '+face;c.textAlign='center';c.lineJoin='round';c.strokeStyle='#180f13ee';c.lineWidth=stroke;if(stroke)c.strokeText(txt,x,y);c.fillStyle=color;c.fillText(txt,x,y);c.restore()
}
function shade(c,x,y,r,alpha=.7){
 c.save();c.translate(x,y);c.scale(1,.24);
 const g=c.createRadialGradient(0,0,0,0,0,r);g.addColorStop(0,'rgba(12,7,14,'+alpha+')');g.addColorStop(1,'rgba(8,4,12,0)');c.fillStyle=g;c.fillRect(-r,-r,r*2,r*2);c.restore()
}

function props(s){
 if(s.cfg.encircle||s.cfg.field==='hall')return [];
 const parts=s.props||Fields.all[s.cfg.field].props,edges=seams43(s);
 if(propLayout43.has(parts))return propLayout43.get(parts);
 const out=parts.map(b=>{
  const kind=b.type,level=kind==='stage';
  const x=plane(b.x+(b.w-1)/2,b.y,s).x;
  const y=(edges[b.y+b.h-1]+edges[b.y+b.h])/2;
  const w=({tree:390,bush:290,table:274,pillar:161,heap:265,stage:488})[kind];
  let h=({tree:402,bush:155,table:171,pillar:530,heap:133})[kind];
  let foot=y+({tree:20,bush:22,table:29,pillar:17,heap:19})[kind];
  if(level){foot=edges[b.y+b.h]+76;h=foot-edges[b.y]+8}
  return {prop44:true,id:'@'+kind,x,y:level?100:y+12,foot,h,w,b}
 });
 propLayout43.set(parts,out);return out
}
const propLayout43=new WeakMap(),propArt43=new Map();
// A small cached layer per prop. The original atlas is shared and untouched.
function propArtLayer43(o,field){
 const {w,h,b}=o,k=b.type,key=field+'/'+k+'/'+w+'/'+h;
 if(propArt43.has(key))return propArt43.get(key);
 const forest=field==='forest',hall=field==='hall';
 const tall=k==='tree'||k==='pillar';
 const [sx,sy,sw,sh]=k==='tree'?[476,0,778,1228]:k==='pillar'?[84,0,359,1228]:rectangles[k];
 const s=1.35,pad=5;
 const art=document.createElement('canvas');art.width=Math.ceil((w+pad*2)*s);art.height=Math.ceil((h+pad*2)*s);
 const g=art.getContext('2d');
 g.scale(s,s);g.translate(pad,pad);g.imageSmoothingQuality='high';
 g.filter=forest?'saturate(.43) brightness(.73) contrast(.95) blur(.45px)':hall?'sepia(.29) saturate(.85) brightness(.88) contrast(.9) blur(.48px)':'sepia(.30) saturate(.83) brightness(.86) contrast(.91) blur(.42px)';
 if(k==='stage'){
  // Keep both elevated rank centres on the boards, compress only the stair face.
  const cut=85,deck=h-91;
  g.drawImage(sheet,sx,sy,sw,cut,0,0,w,deck+1);
  g.drawImage(sheet,sx,sy+cut,sw,sh-cut,0,deck,w,h-deck)
 }else if(tall){
  g.filter=forest?'saturate(.82) brightness(1.02)':'saturate(.86) brightness(1.02)';
  g.drawImage(tall46,sx,sy,sw,sh,0,0,w,h);
 }else g.drawImage(sheet,sx,sy,sw,sh,0,0,w,h);
 g.filter='none';
 const tint=g.createLinearGradient(w*.06,0,w*.95,h*.72);
 const tones=k==='tree'?['#315eb856','#20397345','#1c254532']:forest?['#315eb899','#20397392','#1c254567']:hall?['#f2a15862','#8c452a4a','#3e182649']:['#e3a24e53','#99491b25','#3b251f47'];
 tones.forEach((col,i)=>tint.addColorStop(i*.5,col));
 g.globalCompositeOperation='source-atop';g.fillStyle=tint;g.fillRect(-pad,-pad,w+pad*2,h+pad*2);
 // Sky fill above and the local floor colour reflected at the feet.
 const cold=forest&&k==='tree';
 const fill=g.createLinearGradient(0,0,0,h);
 fill.addColorStop(0,cold?'#5c94db48':forest?'#917dba26':'#f6ae5418');
 fill.addColorStop(.42,'#714e5d00');fill.addColorStop(.81,'#412d4006');
 fill.addColorStop(1,forest?'#815e8d43':hall?'#f4975734':'#d8853e41');
 g.fillStyle=fill;g.fillRect(-pad,-pad,w+pad*2,h+pad*2);
 if(tall){
  const alpha=g.createLinearGradient(0,0,0,h);
  const falloff=cold?[[0,0],[.05,.12],[.155,.54],[.28,.67],[.51,.90],[.75,.98],[.96,1]]:[[0,0],[.08,.04],[.27,.3],[.51,.76],[.76,.98],[1,1]];
  for(const [pos,amp] of falloff)alpha.addColorStop(pos,'rgba(255,255,255,'+amp+')');
  g.globalCompositeOperation='destination-in';g.fillStyle=alpha;g.fillRect(-pad,-pad,w+2*pad,h+2*pad)
 }
 const result={art,pad,s};propArt43.set(key,result);return result
}
function castShade43(c,x,y,w,h,density,color,angle=0){
 c.save();c.translate(x,y);if(angle)c.rotate(angle);
 c.scale(w,h);c.globalAlpha*=density;
 const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,color);g.addColorStop(.45,color+'ad');g.addColorStop(1,color+'00');
 c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
}
function unocclude46(l,o,s){
 if(l.seen===s)return l.layer;
 l.seen=s;l.layer=l.art;
 const left=o.x-o.w*.5-l.pad,top=o.foot-o.h-l.pad;
 let g;
 for(const u of A.alive(s)){
  const p=pos(s,u.p,u);
  if(p.y>o.y||p.y<top||Math.abs(p.x-o.x)>o.w*.5+90)continue;
  if(!g){
   if(!l.clear){l.clear=document.createElement('canvas');l.clear.width=l.art.width;l.clear.height=l.art.height}
   l.layer=l.clear;g=l.clear.getContext('2d');g.globalCompositeOperation='copy';g.drawImage(l.art,0,0);
   g.globalCompositeOperation='destination-out'
  }
  const animal=['rat','wolf','direwolf'].includes(u.t),h=scale(s,u.p,u)*(animal?.58:.96);
  const rx=animal?185:135,ry=h*.76+37;
  g.save();g.scale(l.s,l.s);g.translate(p.x-left,p.y-top-h*.49);g.scale(rx,ry);
  const soft=g.createRadialGradient(0,0,0,0,0,1);
  soft.addColorStop(0,'rgba(0,0,0,.96)');soft.addColorStop(.49,'rgba(0,0,0,.87)');soft.addColorStop(.76,'rgba(0,0,0,.31)');soft.addColorStop(1,'rgba(0,0,0,0)');
  g.fillStyle=soft;g.fillRect(-1,-1,2,2);g.restore()
 }
 return l.layer
}
function rock(c,s,o,on,walk){
 const {x,foot:y,h,w,b}=o,kind=b.type,field=s.cfg.field;
 const cross=kind!=='stage'&&A.alive(s).some(a=>{
  const v=pos(s,a.p,a),depth=y-v.y;
  return depth>=-3&&depth<h-(a.t==='rat'||a.t==='wolf'?25:75)&&Math.abs(v.x-x)<w*(kind==='tree'?.28:.45)
 });
 c.save();
 const tall=kind==='tree'||kind==='pillar';
 const near=walk&&Math.abs(walk.x-x)<w*.48+50&&walk.y<y+12&&walk.y>y-h;
 const opacity=kind==='stage'?(on?.58:1):tall?(near?.27:on?.32:1):on?.23:cross?.43:walk?.77:1;
 const dark=field==='forest'?'#130e29':field==='drains'?'#28150f':'#341421';
 c.globalAlpha*=opacity;
 if(kind==='pillar'){
  castShade43(c,x+80,y+4,166,20,.55,dark,.13);
  castShade43(c,x+2,y-6,93,18,.83,dark);
  castShade43(c,x,y-5,66,6,.91,dark)
 }else if(kind==='table'){
  castShade43(c,x+37,y-16,w*.77,47,.57,dark,.065);
  castShade43(c,x,y-19,w*.58,31,.58,dark);
  for(let side of [-1,1]){
   castShade43(c,x+side*w*.39,y-h*.053,29,8,.91,dark);
   castShade43(c,x+side*w*.289,y-h*.165,22,5,.83,dark)
  }
 }else if(kind==='stage'){
  castShade43(c,x,y-13,w*.64,33,.71,dark);
  castShade43(c,x,y-10,w*.46,13,.82,dark)
 }else{
  castShade43(c,x+21,y-8,w*.71,kind==='tree'?56:38,.7,dark);
  castShade43(c,x,y-13,w*.56,22,.86,dark)
 }
 const l=propArtLayer43(o,field);
 const skin=tall&&!on?unocclude46(l,o,s):l.art;
 c.drawImage(skin,x-w*.5-l.pad,y-h-l.pad,l.art.width/l.s,l.art.height/l.s);
 c.restore()
}

function pickAt(x,y,m,boxes,cam){
 const edges=seams43(m.s);
 const s=m.s,choices=[];
 if(!m.cell){
  let floorPick=null;
  for(const a of contacts(s).fighters){
   if(a.pinnedTo)continue;
   const r=footprint(s,a.p);
   const d=((x-r.x)/r.rx)**2+((y-r.y)/r.ry)**2;
   if(d<1&&(!floorPick||d<floorPick.d))floorPick={id:a.id,p:a.p,d}
  }
  if(floorPick&&(floorPick.d<.7||m.valid.includes(floorPick.p)))return floorPick;
  for(const b of boxes){
   let u=s.u[b.id];if(!u||!u.hp)continue;
   const dx=(cam.x+x*cam.z-b.cx)/(Math.min(109,Math.max(49,b.w*.39)));
   const dy=(cam.y+y*cam.z-b.y-b.h*.50)/(.5*b.h+12);
   if(Math.abs(dx)<1&&Math.abs(dy)<=1)choices.push({id:u.id,p:u.p,d:dx*dx+dy*dy-(m.valid.includes(u.p)?2:0)})
  }
  if(choices.length){
   const best=choices.sort((a,b)=>a.d-b.d)[0];
   if(!floorPick||best.d<0)return best
  }
  if(floorPick)return floorPick
 }
 let row=edges.findIndex(edge=>edge>y)-1;
 if(row<0||row>=edges.length-1)return null;
 for(let col=0;col<11;col++){
  const p=A.xy(col,row);
  if(x>=boundary(s,col,row)&&x<boundary(s,col+1,row))return {p,id:A.at(s,p)[0]?.id}
 }
 return null
}
function boundary(s,col,row){
 const X=x=>pt(s,A.xy(x,row)).x;
 if(!col)return X(0)-Math.min(85,(X(1)-X(0))*.5);
 if(col===11)return X(10)+Math.min(85,(X(10)-X(9))*.5);
 return (X(col-1)+X(col))*.5
}
function tile(c,s,p,bg,border){
 const edges=seams43(s);
 const x=A.X(p),y=A.Y(p),left=boundary(s,x,y)+2,right=boundary(s,x+1,y)-2,near=edges[y+1]-2,far=edges[y]+2;
 cpath(c,[[left+1,far],[right-1,far],[right,near],[left,near]],true);
 c.fillStyle=bg;c.fill();c.strokeStyle=border;c.lineWidth=1.7;c.stroke()
}
const gold='#ffdb8c',red='#ff9472',mint='#9beedb';
function arrow(c,x,y,a,k,z){
 c.save();c.translate(x,y);c.rotate(a);
 cpath(c,[[-z*.68,-z*.58],[z*.25,0],[-z*.68,z*.58],[-z*.42,0]],true);
 c.fillStyle=k;c.fill();c.strokeStyle='#3b1a13';c.lineWidth=1.35;c.stroke();c.restore()
}
function route(c,xy,col,dash=[10,8],w=3.1,head=false){
 if(xy.length<2)return;
 c.save();c.lineJoin='round';c.lineCap='round';c.beginPath();c.moveTo(...xy[0]);
 for(let i=1;i<xy.length-1;i++){
  const [x,y]=xy[i],a=xy[i-1],b=xy[i+1];
  c.lineTo(mix(x,a[0],.19),mix(y,a[1],.19));c.quadraticCurveTo(x,y,mix(x,b[0],.19),mix(y,b[1],.19))
 }
 let [x,y]=xy.at(-1),[px,py]=xy.at(-2);
 c.lineTo(x,y);c.strokeStyle='#170d14a8';c.lineWidth=w+4;c.stroke();c.strokeStyle=col;c.setLineDash(dash);c.lineWidth=w;c.stroke();c.setLineDash([]);
 if(head)arrow(c,x,y,Math.atan2(y-py,x-px),col,19);
 c.restore()
}
function nodes(s,trail){
 if(cache.has(trail))return cache.get(trail);
 let a=trail.path.map(p=>pair(s,p));
 for(let i=1;i<a.length-1;i++){
  let p=trail.path;
  if(A.Y(p[i-1])===A.Y(p[i])&&A.Y(p[i])===A.Y(p[i+1]))continue;
  if(A.X(p[i-1])===A.X(p[i])&&A.X(p[i])===A.X(p[i+1]))a[i][0]=pt(s,p[i]).x
 }
 cache.set(trail,a);return a
}
// Compute edges only for live links resolved by Duel. A geometric neighbour
// alone is not proof of engagement (mist, ledges and the wolf's grip).
const byState=new WeakMap();
function contacts(s){
 let data=byState.get(s);if(data)return data;
 const fighters=A.alive(s),edges=[],linked=new Set(),done=new Set();
 for(const a of fighters){
  const b=s.u[a.contact];if(!b?.hp||a.bad===b.bad||a.hidden||b.hidden||a.pinned||b.pinned||a.pinnedTo||b.pinnedTo||A.dist(a.p,b.p)!==1||!!s.high[a.p]!==!!s.high[b.p])continue;
  const code=Math.min(a.p,b.p)*A.N+Math.max(a.p,b.p);if(done.has(code))continue;
  done.add(code);linked.add(a.id);linked.add(b.id);
  const q=footprint(s,a.p),dx=Math.sign(A.X(b.p)-A.X(a.p)),dy=Math.sign(A.Y(b.p)-A.Y(a.p));
  edges.push({a,b,x:q.x+q.rx*dx,y:q.y+q.seam*dy,dx,dy})
 }
 data={fighters,edges,linked};byState.set(s,data);return data
}
function footprints(c,m){
 const {s,target,anim}=m,links=contacts(s);
 c.save();c.lineCap='round';
 for(const a of links.fighters){
  if(a.pinnedTo||anim?.fx.actor===a.id)continue;
  const {x,y,rx,ry}=footprint(s,a.p);
  const active=a.id===(m.actor??s.hero),chosen=a.id===target,hover=m.hover===a.p,combat=links.linked.has(a.id);
  const color=combat?'#ff553b':active?gold:hover?mint:chosen?red:'#e9c189';
  const lit=active||chosen||hover||combat;
  c.globalAlpha=(m.fade??1)*(anim?.55:1)*(lit?1:a.hidden?.15:.31);
  if(lit)ring(c,x,y,color+'3a',rx,ry,7);
  ring(c,x,y,'#2612159c',rx,ry,lit?4.6:2.8);
  ring(c,x,y,color,rx,ry,lit?2.4:1.45);
  if(lit){
   c.beginPath();c.ellipse(x,y,rx,ry,0,.25*PI,.75*PI);
   c.strokeStyle=combat?'#ffb173':'#fff4c4';c.lineWidth=1.9;c.stroke()
  }
  if(combat&&(active||chosen||hover)){
   c.beginPath();c.ellipse(x,y,rx-5,ry-4,0,.16*PI,.84*PI);
   c.strokeStyle=active?gold:hover?mint:'#ffbd92';c.lineWidth=2;c.stroke()
  }
 }
 c.restore()
}
// A single opposed pair of notches per common tangent, facing in on both sides.
function joints(c,m){
 const {s}=m;
 c.save();c.lineJoin='round';c.lineCap='round';
 // The front rank can hide a tangent. Leave a thin broken rim in view
 // only on the section that connects a pair of engaged units.
 for(const e of contacts(s).edges){
  for(const u of [e.a,e.b]){
   const q=footprint(s,u.p),t=Math.atan2(e.y-q.y,e.x-q.x),w=e.dy?.34:.47;
   if(e.dy&&q.seam>q.ry+2){
    const dir=Math.sign(e.y-q.y);
    c.beginPath();c.moveTo(q.x,q.y+dir*q.ry);c.lineTo(e.x,e.y-9*dir);
    c.strokeStyle='#411820cb';c.lineWidth=4.3;c.stroke();
    c.strokeStyle='#ff7954';c.lineWidth=1.65;c.stroke()
   }
   c.beginPath();c.ellipse(q.x,q.y,q.rx,q.ry,0,t-w,t+w);
   c.lineWidth=4;c.strokeStyle='#541618b0';c.stroke();
   c.lineWidth=1.9;c.strokeStyle='#ff7954ea';c.stroke()
  }
  c.save();c.translate(e.x,e.y);c.rotate(Math.atan2(e.dy,e.dx));
  for(const sign of [-1,1]){
   c.save();c.scale(sign,1);
   cpath(c,[[-14,-8],[-2.6,0],[-14,8],[-10,0]],true);
   c.lineWidth=3.8;c.strokeStyle='#351012e0';c.stroke();
   c.fillStyle='#ff6039';c.fill();
   c.lineWidth=1.1;c.strokeStyle='#ffd191';c.stroke();c.restore()
  }
  c.restore()
 }
 c.restore()
}

function floor(c,m,U,slot){
 const edges=seams43(m.s);
 let {s,plan:v,anim,target}=m;
 c.save();
 if(!anim&&m.grid){
  for(let i=0;i<edges.length;i++){
   let l=plane(-.5,i-.5,s).x,r=plane(10.5,i-.5,s).x;
   c.beginPath();c.moveTo(l,edges[i]);c.lineTo(r,edges[i]);
   c.setLineDash([6,8]);c.lineWidth=3.5;c.strokeStyle='#26151450';c.stroke();
   c.lineWidth=1.35;c.strokeStyle='#ffe8ba94';c.stroke();c.setLineDash([]);
   if(i<edges.length-1)label(c,String(i+1),-39,(edges[i]+edges[i+1])*.5+7,19,gold)
  }
 }
 if(!anim&&m.action==='rain')rainPreview43(c,m,false);
 if(!anim&&m.cell&&m.action!=='rain')for(const p of m.valid)tile(c,s,p,p===target?'#f3be7355':p===m.hover?'#6fceb644':'#86dbbb20',p===target?gold:'#b9ffcd99');
 if(!anim&&v?.area?.length&&!m.cell){
  for(let p of v.area)if(A.valid(p)&&!s.ob[p]){
   let q=pt(s,p);ring(c,q.x,q.y,'#edb16785',47,13,1.7)
  }
 }
 for(let p of s.traps){
   const q=pt(s,p);ring(c,q.x,q.y,red,31,11,3);
   c.strokeStyle='#ffbc76';c.lineWidth=4;for(let i=-2;i<=2;i++){c.beginPath();c.moveTo(q.x+10*i-4,q.y+4);c.lineTo(q.x+10*i,q.y-8);c.lineTo(q.x+10*i+4,q.y+4);c.stroke()}
 }
 footprints(c,m);
 c.restore()
}
function top(c,m,U,slot){
 let {s,plan:v,target}=m;
 joints(c,m);
 if(m.action==='rain'){rainPreview43(c,m,true);return}
 if(!v||!m.trails||!A.valid(v.from))return;
 c.save();
 const origin=pair(s,v.from),dest=pair(s,v.to),to=s.u[target]?.p??target;
 if(v.blocked&&v.originShot?.block!=null){
  let h=pt(s,v.originShot.block);
  route(c,[origin,[h.x,h.y]],red,[7,9],2.7);label(c,'×',h.x,h.y+10,39,red,'Arial',4)
 }
 if(v.shot&&!v.shot.blocked&&A.valid(to)){
  let src=U[slot(s.hero)],b=U[slot(target)];
  route(c,[[dest[0],dest[1]-(src?.h||206)*.60],[...pair(s,to).slice(0,1),pair(s,to)[1]-(b?.h||170)*.54]],mint,[7,11],2.1,true)
 }
 if(v.trail?.path?.length>1){
   const points=nodes(s,v.trail);
   route(c,points,gold,[13,10],3.4,true);{const r=footprint(s,v.to);ring(c,r.x,r.y,gold,r.rx,r.ry,2.2)}
   for(let a of v.trail.yield||[])route(c,[pair(s,a.origin),pair(s,a.side)],mint,[5,8],2,true);
   const offsets={};
   for(const [i,h] of v.guards.entries()){
     let u=U[slot(h.id)];if(!u)continue;
     let [x,y]=points[h.step]||pair(s,h.pt);x+=29*(offsets[h.step]||0);offsets[h.step]=(offsets[h.step]||0)+1;
     const red=h.glance?'#d3a4ff':'#ff8c69',d=Math.atan2((y-u.y)*1.68,x-u.x);
     const r=footprint(s,s.u[h.id].p);ring(c,r.x,r.y,h.glance?'#c494ffdc':'#f59266dc',r.rx,r.ry,2.5);
     route(c,[[u.x,u.y],[x,y]],red,[3,5],1.7);
     arrow(c,r.x+Math.cos(d)*r.rx,r.y+Math.sin(d)*r.ry,d,red,20);
     c.beginPath();c.arc(x,y,14,0,2*PI);c.fillStyle='#2a161d';c.fill();c.strokeStyle=red;c.lineWidth=2;c.stroke();label(c,String(i+1),x,y+6,18,gold,'Georgia',1)
   }
 }
 c.restore()
}
function walk(part){
 let {fx,before:s,t}=part,trail=fx.trail;
 const a=nodes(s,trail).slice(),len=a.length-1;
 const u=s.u[fx.actor],end=part.after.u[fx.actor];
 const start=pos(s,u.p,u),finish=pos(part.after,end.p,end);
 a[0]=[start.x,start.y];a[len]=[finish.x,finish.y];
 if(len<1)return null;
 const r=(.51*t+.49*ease(t))*len,i=Math.min(Math.floor(r),len-1),p=r-i;
 let x=mix(a[i][0],a[i+1][0],p),y=mix(a[i][1],a[i+1][1],p);
 const shadow=!!s.u[fx.actor].hidden;
 if(shadow){let k=ease((t-.23)/.54);x=mix(a[0][0],a[len][0],k);y=mix(a[0][1],a[len][1],k)}
 else if(len>1){
   const j=Math.round(r),z=.19;
   if(j>0&&j<len&&Math.abs(r-j)<z){let d=(r-j+z)/(2*z),calc=k=>a[j][k]+z*((1-d)**2*(a[j-1][k]-a[j][k])+d*d*(a[j+1][k]-a[j][k]));x=calc(0);y=calc(1)}
 }
 const others=[];
 for(const h of trail.yield||[]){
  let k=1-ease((Math.abs(r-h.step)-.17)/.86),u=pos(s,h.origin),v=pos(s,h.side);
  others.push([h.id,{x:mix(u.x,v.x,k),y:mix(u.y,v.y,k)}])
 }
 return {x,y,others,dist:r*141,shadow}
}
function extra(c,m,U,slot){
 const a=m.anim,q=U[slot(a.fx.actor)],k=a.fx.action;
 if(!q||k==='stride')return;
 if(k==='rain'){rainFX43(c,m,U,slot,true);rainResults43(c,m,U,slot);return}
 const trap=k==='trap'||a.fx.interrupted;
 if(trap){const p=pt(a.before,a.fx.events.find(z=>z.type==='trap')?.p??a.before.u[a.fx.actor].p);
  Flourish.draw(c,{type:'trap',t:a.t,x:q.x,y:q.y-q.h*.5,tx:p.x,ty:p.y,th:90,feetY:p.y,h:q.h})}
 const t=a.t;c.save();c.globalAlpha=Math.sin(PI*t)**.54;
 label(c,a.title,q.x,Math.max(188,q.y-q.h-56-25*t),30,gold);c.restore()
}
function tracks(s){
 const things=new Set(Object.values(s.u).map(q=>q.t));
 let keys=[];
 for(const t of things){
  if(['rat','ratKing','bandit','wolf','direwolf'].includes(t))for(let n=1;n<=4;n++)keys.push(t+'_run'+n);
  if(t==='chief')keys.push('chief_run');
  if(t==='warrior')keys.push('blade00','blade01','blade02','blade03','warShield');
  if(t==='direwolf')keys.push('direwolf_pin');
  if(['rat','ratKing','wolf','direwolf','chief','bandit','bowman'].includes(t))keys.push(t+'_down');
 }
 return keys
}
// Fire rain, two canvas passes. The casting clock is the only time source.
function rainFX43(c,m,U,slot,front){
 const part=m.anim;if(!part?.fx?.area?.length||part.t<=0||part.t>=1)return;
 const {before:s,t,fx}=part,aim=footprint(s,fx.target),mage=U[slot(fx.actor)];
 const tau=2*Math.PI,cut=n=>Math.min(1,Math.max(0,n)),smooth=n=>{n=cut(n);return n*n*(3-2*n)};
 const fade=(a,b,d,e,v=t)=>smooth((v-a)/(b-a))*smooth((e-v)/(e-d));
 const rnd=n=>{let k=Math.imul(n^0x71837,0x45d9f3b);k=Math.imul(k^(k>>>16),0x45d9f3b);return ((k^(k>>>16))>>>0)/4294967296};
 const tau0=0.5*tau;
 // Reuse just two soft brushes. All sharp contours are paths, with no blur filters.
 if(!rainFX43.brush){
  rainFX43.brush=[['#fff9ce','#ffaf35dd','#ff5416a8','#fa220042','#ed100000'],['#2b1523ce','#3514208f','#37122055','#2f10172a','#270a1100']].map(stops=>{
   const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
   const g=canvas.getContext('2d'),r=g.createRadialGradient(64,64,0,64,64,64);
   stops.forEach((col,i)=>r.addColorStop([0,.14,.34,.62,1][i],col));
   g.fillStyle=r;g.fillRect(0,0,128,128);return canvas
  })
 }
 c.save();c.lineCap='round';c.lineJoin='round';
 const alpha=c.globalAlpha;
 function light(x,y,w,h,a,shadow=false){
  if(a<.003||w<=0||h<=0)return;
  c.globalAlpha=alpha*cut(a);c.drawImage(rainFX43.brush[+shadow],x-w,y-h,2*w,2*h)
 }
 function line(col,a,w){c.globalAlpha=alpha*cut(a);c.lineWidth=w;c.strokeStyle=col;c.stroke()}
 function fill(col,a){c.globalAlpha=alpha*cut(a);c.fillStyle=col;c.fill()}
 function arc(x,y,w,h,b,len,col,a,weight){
  c.beginPath();c.ellipse(x,y,w,h,0,b,b+len);line(col,a,weight)
 }
 function glint(x,y,h,v,w,col,a){
  c.beginPath();c.moveTo(x-v*w,y+h*w);c.lineTo(x+h,y+v);c.lineTo(x+v*w,y-h*w);c.lineTo(x-h,y-v);c.closePath();fill(col,a)
 }
 function flash(x,y,r,a){
  light(x,y,r,r*.83,a);light(x,y,r*1.65,r*.135,a*.8);
  glint(x,y,r,r*-.055,.035,'#ffcc51',a);glint(x,y,r*.07,r*.57,.048,'#ffe594',a);
  glint(x,y,r*.52,-r*.03,.033,'#fffde6',a)
 }
 const k=aim.rx/74,sign=(mage?.x??300)>aim.x?-1:1;
 const cloudX=aim.x-sign*Math.min(144,aim.y*.20),cloudY=99;
 if(!front){
  // The pent-up heat darkens the surrounding ground before the first strike.
  const dusk=fade(.01,.23,.50,.89);
  c.globalAlpha=.26*dusk*alpha;c.fillStyle='#270e21';c.fillRect(-120,-160,1840,1120);
  const a=fade(.14,.35,.57,.74),r=(.67+.33*smooth((t-.12)/.22))*k;
  light(aim.x,aim.y,387*r,178*r,a*.53,true);
  light(aim.x,aim.y,308*r,141*r,a*.43);
  if(a>0){
   c.save();c.translate(aim.x,aim.y);c.scale(r,aim.ry/38*r);
   for(let j=0;j<6;j++){
    const z=j*tau/6+t*1.9;
    arc(0,0,228,112,z,.96,'#ff6416',a*.5,5);
    arc(0,0,228,112,z,.96,'#ffcf64',a,1.6);
    arc(0,0,206,100,z+.05,.84,'#ff9524',a*.82,1.3);
    glint(217*Math.cos(z),106*Math.sin(z),16*Math.cos(z),8*Math.sin(z),.27,'#ffdf80',a)
   }
   c.restore()
  }
 }
 if(front&&mage&&t<.44){
  const [sx,sy]=mage.rainTip||mage.box?.tip||[mage.x,mage.y-.84*mage.h];
  const q=fade(.005,.105,.14,.285),rr=(13+28*smooth(t/.14))*k;
  if(q>0){
   light(sx,sy,137*k,137*k,q*.88);flash(sx,sy,rr*1.6,q);
   for(let j=0;j<11;j++){
    const b=t*8+j*tau/11,d=rr*(.7+.79*rnd(j+6));
    arc(sx,sy,d,d,b,.23+rnd(j)*.56,j%2?'#ff8020':'#ffe78a',q,1+j%3);
    glint(sx+Math.cos(b)*d,sy+Math.sin(b)*d,2,3,.55,'#ffefad',q)
   }
  }
  // A curved incandescent tracer rises from the exact staff socket.
  const u=(t-.124)/.188,v=fade(.124,.155,.302,.38);
  if(v>0){
   const orb=p=>[sx+(cloudX-sx)*p,sy+(cloudY-sy)*p-Math.min(106,(sy-cloudY)*.32)*Math.sin(tau0*p)];
   const [ox,oy]=orb(cut(u));
   for(let i=1;i<=22;i++){
    const p=u-i*.021;if(p<0||p>1)continue;
    const [x,y]=orb(p),b=v*(1-i/23);
    light(x,y,26,23,.23*b);
    const [x2,y2]=orb(cut(p+.024));
    c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);line('#ff5d0d',b*.74,10*b);line('#fff3ad',b,3.6*b);
    glint(x,y+28*Math.sin(i*42+t*18)*(1-b),5,-3,.19,'#ffa328',b)
   }
   flash(ox,oy,49,v)
  }
  const release=fade(.26,.317,.33,.44);if(release>0)flash(cloudX,cloudY,172,release)
 }
 // Each meteor has its own fall time and a stable final ground sample.
 const land=[.503,.552,.482,.603,.65,.57,.528,.587,.624];
 for(let i=0;i<fx.area.length;i++){
  const p=fx.area[i],q=footprint(s,p),j=4+(q.x>aim.x+2?1:q.x<aim.x-2?-1:0)+(q.y>aim.y+2?3:q.y<aim.y-2?-3:0);
  const seed=p*71+11,r=n=>rnd(seed+n),age=t-land[j],force=(j===4?1.30:.79+r(2)*.28)*q.rx/74;
  const x=q.x+(r(3)-.5)*23*force,y=q.y+(r(4)-.5)*12*force;
  const dropH=y+75,tilt=sign*(.22+.11*r(9)),duration=.208+.045*r(1);
  if(age<0&&!front){
   const w=fade(-.25,-.12,-.02,.03,age);
   light(x,y,80*force,32*force,w*.62);
   if(w>.06)arc(x,y,(27-age*70)*force,(11-age*27)*force,0,tau,'#ffad44',w*.8,1.65)
  }
  if(age>=-duration&&age<.018&&front){
   const u=cut(1+age/duration),h=dropH*(1-u*(.52+.48*u)),cx=x-tilt*h,cy=y-h;
   const a=smooth((cy-45)/100)*smooth((.018-age)/.025);
   if(a>.001){
    const z=t*59+seed,tail=(140+62*r(5))*(.61+.39*u);
    c.save();c.translate(cx,cy);c.rotate(-Math.atan(tilt));c.scale(force,force);
    light(0,-tail*.33,59,tail*.89,.57*a);
    light(0,0,82,82,.78*a);
    // Long sharp flame envelope, then the bright tongues and molten core.
    for(let h=0;h<5;h++){
     const side=h%2?1:-1,b=side*[0,13,14,4,0][h],w=[21,8,7,10,8][h];
     const l=tail*[.96,.68,.48,.76,.49][h]*(1+.09*Math.sin(z+h*11));
     const dx=b*1.6+9*Math.sin(z*.55+h*19);
     c.beginPath();c.moveTo(b-w,-4);
     c.bezierCurveTo(b-w*1.35,-l*.33,dx+6,-l*.43,dx,-l);
     c.bezierCurveTo(dx+5,-l*.6,b+w*1.3,-l*.35,b+w,-4);
     c.quadraticCurveTo(b,30,b-w,-4);
     fill(['#f22e03','#ff5b04','#ff8721','#ffac18','#fff290'][h],a*(h?.87:.72))
    }
    for(let g=0;g<10;g++){
     const life=(t*10+r(24+g))%1,d=(g%2?1:-1)*(10+life*25*r(42+g));
     glint(d,-tail*life,Math.sin(g+z)*2,7+r(61+g)*18,.085,g%3?'#ff9d17':'#fff490',a*(1-life))
    }
    // Facets tumble together, leaving bright seams where the crust has split.
    c.save();c.rotate(seed+u*(j%2?-4:4));
    const crust=[[-17,-6],[-7,-17],[7,-15],[18,-3],[13,11],[2,18],[-13,13]];
    c.beginPath();
    for(const [tx,ty] of crust)c.lineTo(tx*1.15,ty*1.15);
    c.closePath();fill('#ffdc49',a);line('#ff9a0d',a,2);
    for(let g=0;g<7;g++){
     const [ax,ay]=crust[g],[bx,by]=crust[(g+1)%7],size=.21+.22*r(275+g);
     c.beginPath();c.moveTo(ax,ay);c.lineTo(bx,by);
     c.lineTo(bx*.7+ax*.12,by*.7+ay*.12);
     c.lineTo(ax*size+bx*.14,ay*size+by*.14);c.closePath();
     fill(['#ab2106','#e42b00','#ff7a08','#bc2206','#f94d00','#ff8c13','#eb3f00'][g],a);
    }
    glint(-1,1,11,-8,.33,'#ffffd8',a);
    c.restore();arc(0,-2,22,24,.14,2.72,'#fff497',a,2.7);
    arc(0,-8,25,34,.39,1.29,'#ff9110',a,1.6);c.restore()
   }
  }
  if(age<0)continue;
  const d=age/.35,heat=fade(0,.026,.116,.345,age),zap=1-smooth(age/.091);
  if(heat<=0&&zap<=0)continue;
  c.save();c.translate(x,y);c.scale(force,force);
  if(!front){
   light(0,0,106,42,heat*.89,true);
   light(0,-23,128,122,heat*.62);
   light(0,1,105,34,heat*.81);
   const rim=(1-(1-cut(age/.135))**3)*79+13;
   if(age<.135)arc(0,0,rim,rim*.4,.06,tau,'#ffb949',(1-age/.135)*.94,3);
   // Erupting tongues break into sparks as the heat leaves the ground.
   for(let g=0;g<7;g++){
    const life=cut((age-r(82+g)*.027)/(.125+.147*r(93+g)));
    if(life<=0||life>=1)continue;
    const b=14*(g-3),z=Math.sin(life*tau+g*42),rise=Math.sin(life*tau0)**.8;
    const h=(81+72*r(103+g)-Math.abs(b))*rise,off=b*(.48+life)+z*12;
    const w=18*(1-life)+3;
    for(let n=0;n<3;n++){
     const e=w*(1-n*.32),f=h*(1-n*.27);
     c.beginPath();c.moveTo(b-e,1);
     c.bezierCurveTo(b-e*1.3,-f*.46,b+off,-f*.5,b+off*.73,-f);
     c.bezierCurveTo(b+off*.67+e,-f*.58,b+e*1.35,-f*.48,b+e,1);c.closePath();
     fill(['#ea3603','#ff9312','#ffeb61'][n],heat*(.88-n*.11))
    }
   }
  }else{
   if(zap>0){flash(0,-12,87,zap);light(0,-50,50,136,zap*.78)}
   light(0,-11,68,32,heat*.38);
   for(let g=0;g<17;g++){
    const u=age/(.115+r(121+g)*.218);if(u>=1)continue;
    const sp=(r(144+g)-.5)*193,up=100+r(171+g)*242;
    const px=sp*u*(1-.29*u)+Math.sin(9*u+g)*8*u,py=-up*u+u*u*175;
    const vx=sp*(1-.58*u),vy=-up+350*u,size=(1-u)**1.3*(.024+.046*r(191+g));
    glint(px,py,vx*size,vy*size,.135,g%4===0?'#fff0a9':g%4===1?'#ff4d0c':'#ffb637',cut((1-u)*3));
   }
   for(let g=0;g<8;g++){
    const u=(d*1.7+r(211+g))%1;
    const px=(r(226+g)-.5)*114+12*Math.sin(6*u+g),py=-u*(66+r(241+g)*103);
    glint(px,py,.98,3.65,.41,g%3?'#ffa026':'#fff8b5',heat*(1-u))
   }
  }
  c.restore()
 }
 c.restore()
}

function rainPreview43(c,m,front){
 const {s,plan:z,target:p}=m;
 if(!z?.area?.length||!A.valid(p))return;
 const edges=seams43(s),x=pt(s,p).x,y=A.Y(p),l=x-pitch*1.5,r=x+pitch*1.5,t=edges[y-1],b=edges[y+2];
 c.save();c.lineJoin='round';
 if(!front){
  for(const j of z.area){
   const ally=A.at(s,j).some(u=>!u.bad);
   tile(c,s,j,ally?'#fe3d367d':j===p?'#ff9e3075':'#f753114e',ally?'#ff8278':'#ffb158df')
  }
 }else{
  c.strokeStyle='#541a08bd';c.lineWidth=4;c.strokeRect(l,t,r-l,b-t);
  c.strokeStyle='#ffc278';c.lineWidth=1.9;c.strokeRect(l,t,r-l,b-t);
  c.lineWidth=4;c.strokeStyle='#fff1a8';
  for(const a of [l,r])for(const d of [t,b]){
   cpath(c,[[a+(a===l?23:-23),d],[a,d],[a,d+(d===t?17:-17)]]);c.stroke()
  }
  const q=pt(s,p);c.translate(q.x,q.y);c.scale(1,.62);
  c.beginPath();c.arc(0,0,17,0,2*PI);
  for(let i=0;i<4;i++){c.moveTo(11,0);c.lineTo(26,0);c.rotate(PI/2)}
  c.strokeStyle='#351100';c.lineWidth=6;c.stroke();c.strokeStyle='#ffe89b';c.lineWidth=3;c.stroke()
 }
 c.restore()
}
function rainResults43(c,m,U,slot){
 const {fx,t,before:s}=m.anim;
 if(t<.49)return;
 c.save();const seen={};
 for(const e of fx.events){
  if(e.type!=='fire'||!A.valid(e.p))continue;
  const u=s.u[e.target],a=U[slot(e.target)],q=pos(s,e.p,u);
  const j=seen[e.p]||0;seen[e.p]=j+1;
  const impact=[.503,.552,.482,.603,.65,.57,.528,.587,.624][fx.area.indexOf(e.p)]??.6;
  let dy=lim((t-impact)/(1-impact)),x=lim(q.x,35,1565),y=Math.max(168,q.y-(a?.h||190)*.77-40*ease(dy)-37*j);
  c.globalAlpha=ease(dy*5)*ease((1-dy)*6);
  const amount=e.hit===false?'Промах':e.amount?(e.crit?'Крит ':'')+'−'+Math.abs(e.amount):'Блок';
  label(c,amount,x,y,e.crit?39:32,e.hit===false?'#e3dfd9':!u?.bad?'#ff8476':e.crit?'#ffec80':'#ffad73','Georgia,serif',6)
 }
 c.restore()
}

const bridge={rainFX43,tracks,floor,top,extra,walk,props,rock,pos,scale,pickAt,footprints,joints};
let host,job=0;
const loaded=g.assembled;
async function live(s){
 const j=++job;
 if(host)host.abort();
 [host]=await Promise.all([loaded,s.cfg.field==='hall'?null:sheet.decode(),s.props?.some(p=>p.type==='tree'||p.type==='pillar')||!s.props&&s.cfg.field!=='hall'?load46():null]);
 if(j===job)await host.reset(s,bridge)
}
function pick(x,y,m){return host?.pick(x,y,m)}
g.Stage={live,pick,run:(p,m,notify)=>host.run(p,m,notify),tick:(m,dt,redraw)=>host?.step(m,dt,redraw),get host(){return host},abort(){host?.abort()}};
})(globalThis);
