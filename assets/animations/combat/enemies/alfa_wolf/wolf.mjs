export function drawDizzy(ctx,f,tick,length){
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
export function drawWolfDizzy(ctx,frame,tick,length,height){
 const k=height/650;
 ctx.save();ctx.translate(frame.x-442*k,-frame.h-691*k);ctx.scale(k,k);
 drawDizzy(ctx,{x:304,h:-460,angle:0},tick,length);ctx.restore()
}
export function wolfRage(image,eye){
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
export function jawFrame(image,sheet,map,ref,p){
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
export function drawBall(ctx,sheet,map,root,t){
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
export function eyeFlare(ctx,frame,rig,dim,eye,amount){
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
export function firstAction(base,id,ready,drop,at){
 if(!ready)return base;
 if(['rest','look','run','flex'].includes(id))return {...base,carry:true};
 if(id==='drop')return {...base,carry:true,release:2};
 if(['leap','leapMiss','maul','hold','tear','release','rage','flex'].includes(id))return base;
 const length=drop.frames.length;
 const events=[...drop.events.filter(e=>e.kind==='drop').map(e=>({...e,at:e.at+at})),...base.events.map(e=>({...e,at:e.at+length}))];
 const frames=[...base.frames.slice(0,at),...drop.frames,...base.frames.slice(at)];
 return {...base,frames,events,carry:true,release:at+2}
}