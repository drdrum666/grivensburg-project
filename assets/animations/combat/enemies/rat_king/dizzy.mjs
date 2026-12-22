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
export function drawKingDizzy(ctx,f,tick,length){
 const a=f.angle*Math.PI/180;
 // Следуем за короной по дуге поворота грудной клетки.
 const cx=f.x-470+990*Math.sin(a), cy=-f.h-1810-470*Math.sin(a);
 ctx.save();ctx.translate(cx,cy);ctx.scale(1.52,1.52);
 drawDizzy(ctx,{x:304,h:-460,angle:0},tick,length);
 ctx.restore()
}
export function drawKingIdle(ctx,image,frame){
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