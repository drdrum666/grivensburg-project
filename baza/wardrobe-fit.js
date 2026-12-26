/* Grivensburg wardrobe 9.8 | model with external textures. Usage: await GrivensburgFit.load() */
window.GrivensburgFit={version:9,create:function createDrowFit8(model,assetsRoot){
 'use strict';
 const bundle=model.bundle,settings=model.profiles,canvas=null,drag=null,holdBare=false;
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const {roster,cards,marks,poses,sequence,orig,ref,gear}=bundle;
const $=id=>document.getElementById(id),ids=Object.keys(sequence),items=Object.fromEntries(gear.map(g=>[g.id,g]));
const names={warriorM1:'Воин со шрамами',warriorM2:'Воин в доспехах',warriorF1:'Рыжая воительница',warriorF2:'Воительница с каре',bardM:'Бард · Сердце',bardM2:'Бард · Лютня',mageF2:'Розоволосая магичка',mageF1:'Магичка · Малина'};
const nameOf=id=>names[id]||roster[id].title;
const groups={head:'Голова',chest:'Тело',gloves:'Перчатки',belt:'Пояс',feet:'Обувь',mainhand:'Правая рука',offhand:'Левая рука',ring:'Кольцо 1',ring2:'Кольцо 2',amulet:'Амулет'};
const groupNames={warrior:'Воин',archer:'Лучник',mage:'Маг',bard:'Бард',common:'Общие'};
const baseSlots=['head','chest','gloves','belt','feet'];
const lru=new Map();
function img(src){
 let entry=lru.get(src);
 if(entry)return entry;
 const image=new Image();
 const url=new URL(src,assetsRoot||document.baseURI);
 if(window.gbArtPath&&window.gbArtPath(src)!==src){
   return {image,ready:Promise.reject(Error('Legacy art'))}
 }
 // Anonymous CORS must precede src. Otherwise canvas reads fail on remote art.
 if((url.protocol==='https:'||url.protocol==='http:')&&url.origin!==location.origin)image.crossOrigin='anonymous';
 image.src=url.href;
 entry={image,ready:image.decode().catch(error=>{
    if(lru.get(src)===entry)lru.delete(src);
    throw error;
 })};
 lru.set(src,entry);
 return entry;
}
const state={id:'warriorM1',set:'warrior',gear:{},active:[],adjust:{},heights:{},bare:false,grid:false,zoom:false,editing:false,part:'chest',old:false,view:[0,0]};
const isNew=()=>false;
const variant=()=>state.id==='warriorM1'?'original':state.id;
const current=()=>variant()==='original'?orig.card:cards[state.id+'-front'];
const body=()=>variant()==='original'?orig.pose:poses[state.id];
const points=()=>variant()==='original'?orig.marks:marks[state.id];
const heightOf=id=>state.heights[id]??(id==='warriorF1'?103:roster[id].back/9);
const kItem=slot=>graphic7(items[state.gear[slot]]),on=slot=>!slotOnly(slot)&&state.active.includes(slot);
const maleArmor='chainmail',femaleArmor='chainmail';
const empty=()=>({x:0,y:0,w:100,h:100,a:0});
const fitKey=t=>[variant(),t.item.id,t.key].join('|');
const adjust=t=>state.adjust[fitKey(t)]||empty();
const deg=x=>x*Math.PI/180;
const rect=([x,y,w,h],rx,ry,rw,rh)=>[x+w*rx,y+h*ry,w*rw,h*rh];

function priorParts(){
 const id=state.id,m=points(),p=body(),r=current().m,store=[];
 const k=r.w/1024,newBase=isNew();
 const make=(slot,key,pos,o={})=>{
   if(!on(slot)||!kItem(slot))return;
   const item=kItem(slot);
   const [x,y,w,h]=pos;
   const [l,u,R,B]=item.box;
   store.push({slot,key,item,x,y,w,h,src:item.src,cut:[l,u,R-l,B-u],angle:0,flip:false,...o});
 };
 const kit=bundle.kit;
 const female=id.includes('F');
 const a=state.gear;
 const hatAngle=({bardM:-9,bardF:-12})[id]||0;

 if(a.feet){
   const shoe=kItem('feet'),isSteel=shoe.id==='iron_boots';
   for(const [index,b] of [p.leftboot,p.rightboot].entries()){
     const key=index?'footR':'footL';
     const [l,t,R,B]=shoe.box,cx=shoe.w/2,short=shoe.id==='worn_shoes';
     const pos=short?rect(b,.01,.678,.98,.322):b;
     if(isSteel){
      const c=index?[597,979,230,494]:[201,979,224,494];
      let q=newBase?pos:rect(pos,index?.045:.07,-.008,.91,1.012);
      if(!newBase&&id.startsWith('mageF'))q=rect(pos,index?-.08:.06,0,.98,1);
      make('feet',key,q,{src:kit,cut:c});
     }else make('feet',key,pos,{cut:index?[cx,t,R-cx,B-t]:[l,t,cx-l,B-t]});
   }
 }
 if(a.chest===maleArmor&&!state.id.includes('F')){
    make('chest','chest',newBase?p.chest:rect(p.chest,-.054,-.024,1.108,1.037),{src:kit,cut:[230,343,565,610],clipChest:true});
 }else if(a.chest===femaleArmor)make('chest','chest',rect(p.chest,-.028,-.006,1.056,1.058));
 else if(a.chest==='old_gypsy_shirt')make('chest','chest',newBase?rect(p.chest,-.25,.1,1.50,.88):rect(p.chest,-.265,.012,1.53,.98));
 else if(a.chest==='old_robe'){
   const [x,y,w,h]=p.chest;
   const top=Math.max(y,m[1]+92*k);
   make('chest','chest',[x-w*.26,top,w*1.52,r.bottom-top-105*k]);
 }else make('chest','chest',newBase?rect(p.chest,-.04,.085,1.08,.915):rect(p.chest,-.04,0,1.08,1));
 if(on('belt')){
  const box=a.belt==='old_belt'?rect(p.belt,-.01,.18,1.02,3.72):a.belt==='favorite_belt'?rect(p.belt,-.05,.05,1.1,3.58):a.belt==='iron_belt'&&on('chest')&&a.chest===maleArmor&&!state.id.includes('F')?rect(p.belt,-.032,.008,1.064,1):p.belt;
  make('belt','belt',box);
 }
 make('neck','neck',rect(p.neck,0,.045,1,.96));
 if(a.head==='rusty_helmet'){
  const [hx,hy,hw,hh]=p.helmet;
  make('head','head',[m[0]-hw*.51,m[1]-hh*.505,hw*1.02,hh],{src:kit,cut:[399,10,227,327],angle:hatAngle});
 }else if(a.head==='leather_hood')make('head','head',newBase?rect(p.helmet,-.29,.005,1.58,1.30):rect(p.helmet,-.29,-.09,1.58,1.39),{angle:hatAngle});
 else if(a.head==='linen_hat'){
   const w=p.helmet[2]*1.96,h=w*.71;
   make('head','head',[m[0]-w*.526,m[1]-h*.975,w,h],{angle:hatAngle-4});
 }else{
   const w=p.helmet[2]*1.92,h=w*.89;
   make('head','head',[m[0]-w*.48,m[1]-h*.77,w,h],{angle:hatAngle+13});
 }
 for(let i=0;i<2;i++){
   const dx=i?1:-1,x=m[10+i*2],y=m[11+i*2],sx=m[6+i*2],sy=m[7+i*2];
   const key=i?'handR':'handL';
   const angle=Math.atan2(y-sy,x-sx)*180/Math.PI-90;
   const u=(newBase?1:((female&&id!=='warriorF1')?.945:1))*k;
   if(a.gloves==='old_plated_gloves'){
     const w=(newBase?167:160)*u,h=(newBase?196:173)*u;
     const px=x+dx*(newBase?42:31)*u,py=y+(newBase?42:31)*u;
     make('gloves',key,[px-w/2,py-h/2,w,h],{src:bundle.gloves,cut:i?[859,30,611,701]:[67,30,611,701],angle:i?-6:6});
   }else if(a.gloves==='grandmother_bracers'){
     make('gloves',key,[x+(sx-x)*.34-55*u,y+(sy-y)*.34-78*u,110*u,156*u],{angle,flip:!!i});
   }else{
     const old=a.gloves==='old_gloves';
     const w=(old?137:141)*u,h=(old?272:221)*u;
     make('gloves',key,[x+dx*14*u-w/2,y+14*u-h/2,w,h],{angle,flip:old?!i:!!i});
   }
 }
 if(a.rings)make('rings','rings',[m[14]-16*k,m[15]+12*k,26*k,31*k],{angle:-44});
 if(a.mainhand){
   const item=kItem('mainhand'),[x,y]=[m[14],m[15]];
   const h=({long_bow:947,short_bow:700,daddy_old_lute:564,dead_bards_lute:622,stick_staff:1100,ambrosia_wand:420,rusty_dagger:298,rusty_double_hands_axe:695,rusty_axe:462,faceted_club:628,rusty_sword:681})[a.mainhand]*k||480*k;
   const w=h*(item.box[2]-item.box[0])/(item.box[3]-item.box[1]);
   const music=a.mainhand.includes('lute');
   make('mainhand','mainhand',[x-w/2+(music?85:0)*k,y-h*(([ 'long_bow','short_bow','stick_staff'].includes(a.mainhand))?.5:music?.41:.77),w,h],{angle:music?-19:0});
 }
 if(a.offhand){
   const [x,y]=[m[16],m[17]],item=kItem('offhand');
   const h=({dried_frog:214,torch:470,wooden_shield:434,rusty_dagger_off:296})[item.id]*k;
   const w=h*(item.box[2]-item.box[0])/(item.box[3]-item.box[1]);
   make('offhand','offhand',[x-w/2,y-h*(item.id==='dried_frog'?.06:item.id==='wooden_shield'?.5:.75),w,h]);
 }
 return store;
}
const shape=t=>{
 const q=adjust(t),w=t.w*q.w/100,h=t.h*q.h/100;
 const angle=deg(t.angle+q.a),cx=t.x+t.w/2,cy=t.y+t.h/2;
 if(t.palm6&&!q.center5){
  const [x,y]=t.palm6,dx=(cx-x)*q.w/100,dy=(cy-y)*q.h/100,co=Math.cos(angle),si=Math.sin(angle);
  return {w,h,cx:x+q.x+co*dx-si*dy,cy:y+q.y+si*dx+co*dy,angle};
 }
 return {w,h,cx:cx+q.x,cy:cy+q.y,angle};
};
function priorLayer(c,t,debug=false){
 const g=shape(t),{w,h,cx,cy,angle}=g;
 c.save();c.translate(cx,cy);c.rotate(angle);if(t.flip)c.scale(-1,1);
 if(!debug){
   const [x,y,sw,sh]=t.cut;
   if(t.clipChest){
     c.beginPath();c.moveTo(-w/2,-h/2);c.lineTo(w/2,-h/2);c.lineTo(w/2,.007*h);c.lineTo(w*.34,.007*h);c.lineTo(w*.34,h/2);c.lineTo(-w*.34,h/2);c.lineTo(-w*.34,.007*h);c.lineTo(-w/2,.007*h);c.closePath();c.clip();
   }
   c.shadowColor='rgba(19,8,11,0.62)';c.shadowOffsetY=Math.max(2,3.7*current().m.w/1024);c.shadowBlur=5;
   c.drawImage(img(t.src).image,x,y,sw,sh,-w/2,-h/2,w,h);
 }else{
   c.lineWidth=2;c.strokeStyle='#ffe2a1';c.setLineDash([9,6]);c.strokeRect(-w/2,-h/2,w,h);c.setLineDash([]);
   c.fillStyle='#ffd998';for(const i of [-1,1])for(const j of [-1,1])c.fillRect(i*w/2-4,j*h/2-4,8,8);
 }
 c.restore();
}

function priorUnder(c,source,show){
 c.save();c.drawImage(source,0,0);if(show&&isNew()){
    c.globalCompositeOperation='destination-out';c.fillStyle='#000';
    const poly=(coords)=>{c.beginPath();for(const pt of coords)c.lineTo(...pt);c.closePath();c.fill()};
    for(const k of [1,-1]){
     c.save();if(k<0){c.translate(1024,0);c.scale(-1,1)}
     if(on('gloves')&&state.gear.gloves!=='grandmother_bracers')poly([[0,635],[163,635],[220,703],[240,839],[0,839]]);
     if(on('feet')){const y=state.gear.feet==='worn_shoes'?1408:1146;poly([[209,y],[449,y],[444,1536],[209,1536]])}
     c.restore();
    }
    if(on('head')&&state.gear.head==='rusty_helmet')poly([[400,10],[626,10],[597,98],[564,78],[458,78],[422,106]]);
 }
 c.restore();
}

function markPose(c){
 const a=points(),r=current().m;
 const list=Array.from({length:14},(_,i)=>[a[2*i],a[2*i+1]]);
 c.save();c.lineWidth=1.3;c.strokeStyle='#ffe0ae45';c.beginPath();
 const d=r.height/20;
 for(let i=0;i<=20;i++){c.moveTo(0,r.bottom-i*d);c.lineTo(r.w,r.bottom-i*d)}
 for(let x=r.w/2% d;x<=r.w;x+=d){c.moveTo(x,r.y);c.lineTo(x,r.bottom)}c.stroke();
 c.lineWidth=2;c.strokeStyle='#f6da94a8';c.beginPath();c.moveTo(r.w/2,r.y);c.lineTo(r.w/2,r.bottom);c.moveTo(0,r.bottom);c.lineTo(r.w,r.bottom);c.stroke();
 for(const path of [[7,5,3,1,2,4,6,8],[0,9],[1,9,2],[12,10,9,11,13]]){
   c.beginPath();c.moveTo(...list[path[0]]);for(const i of path.slice(1))c.lineTo(...list[i]);
   c.strokeStyle='#130e18aa';c.lineWidth=5;c.stroke();c.strokeStyle='#8bf6e8';c.lineWidth=2.4;c.stroke();
 }
 for(const point of list){c.fillStyle='#ffdaa2';c.beginPath();c.arc(...point,7,0,Math.PI*2);c.fill();c.strokeStyle='#261720';c.lineWidth=2;c.stroke()}
 c.restore();
}

let replacementArm;
function coverShoulder(c){
 if(!replacementArm){
  const W=251,H=310,x0=548,y0=215;
  const mask=surf(W,H),patch=surf(W,H);
  const mc=mask.getContext('2d'),copy=patch.getContext('2d');
  mc.save();mc.translate(-x0,-y0);
  const line=new Path2D('M582 260Q614 236 669 229L796 270L795 507Q751 506 713 497Q669 484 649 440L600 372L582 338Z');
  mc.fill(line);mc.restore();
  const fade=mc.createLinearGradient(0,197,0,292);
  fade.addColorStop(0,'#000');fade.addColorStop(.57,'#000');fade.addColorStop(1,'rgba(0,0,0,0)');
  mc.globalCompositeOperation='destination-in';mc.fillStyle=fade;mc.fillRect(0,0,W,H);
  const m=surf(W,H),b=m.getContext('2d');b.filter='blur(6px)';b.drawImage(mask,0,0);
  copy.save();copy.translate(1021-x0,-y0);copy.scale(-1,1);
  copy.drawImage(img(current().src).image,0,0);copy.restore();
  const im=copy.getImageData(0,0,W,H),d=im.data;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const o=(y*W+x)*4,v=(d[o]+d[o+1]+d[o+2])/3;
    const t=Math.min(1,Math.max(0,(y+y0-300)/78));
    const l=.41+t*.45,s=.28+t*.45;
    d[o]=(v+(d[o]-v)*s)*l;d[o+1]=(v+(d[o+1]-v)*s)*l;d[o+2]=(v+(d[o+2]-v)*s)*l+4;
  }
  copy.putImageData(im,0,0);copy.globalCompositeOperation='destination-in';copy.drawImage(m,0,0);
  replacementArm={m,patch,x0,y0};
 }
 const {m,patch,x0,y0}=replacementArm;
 c.save();c.globalCompositeOperation='destination-out';c.drawImage(m,x0,y0);c.globalCompositeOperation='source-over';c.drawImage(patch,x0,y0);c.restore();
}
// Controls measured in the 1024-pixel frontal reference space.
// center of shoulder line, width across deltoids, ribcage, lower chest, waist, center of belt,
// height of collar base, shoulder ridge, armpits, center of belt, lean of waist.
const tailoring={
 warriorM1:[511,445,279,239,239,509,266,306,433,640,0],
 original:[510,430,272,224,236,502,264,305,422,632,5],
 warriorM2:[511,430,270,232,238,505,265,305,425,631,3],
 warriorF1:[505,385,228,170,208,493,289,327,442,625,6],
 warriorF2:[508,319,201,147,178,506,287,318,435,621,2],
 bardM:[518,385,259,213,225,506,290,332,449,669,11],
 bardM2:[518,384,259,213,225,506,290,332,449,669,11],
 bardF:[518,334,220,165,193,493,287,324,437,619,7],
 priestM:[511,377,266,216,231,507,285,329,438,653,9],
 priestF2:[507,317,205,160,187,504,292,329,430,611,9],
 priestF:[505,320,207,158,185,506,294,338,436,629,7],
 mageM:[513,365,245,198,224,503,294,340,442,640,-4],
 mageF1:[505,265,202,139,163,497,268,301,399,528,-3],
 mageF2:[505,265,202,139,163,497,298,333,432,563,-3],
 archerM:[514,362,244,202,224,501,289,329,446,643,0],
 rogueM:[514,362,244,202,224,501,289,329,446,643,0],
 archerF:[510,310,211,155,192,493,308,340,442,650,-2],
 rogueF:[510,310,211,155,192,493,308,340,442,650,-2]
};
function cutProfile(make,slot,rows,options={}){
 const k=current().m.w/1024;
 const x0=Math.floor(Math.min(...rows.map(r=>r[3]-r[2]*.5))*k)-1;
 const x1=Math.ceil(Math.max(...rows.map(r=>r[3]+r[2]*.5))*k)+1;
 const margin=Math.ceil(((options.tilt?Math.abs(options.tilt):0)+(options.arc||0))*k)+2;
 const y0=Math.floor(rows[0][1]*k)-margin;
 const y1=Math.ceil(rows.at(-1)[1]*k)+margin;
 const frame=[x0,y0,x1-x0,y1-y0];
 const shapeRows=rows.map(a=>[a[0]*.01,a[1]*k-y0,a[2]*k,a[3]*k-x0,a[4]??.25,(a[5]??a[2]*.25)*k]);
 make(slot,slot,frame,{paint:paintSurface,warp:shapeRows,detail:options});
}
const clothMaps=new Map();
function paintSurface(c,t,im){
 const [ox,oy,w,h]=t.cut,rows=t.warp,opt=t.detail;
 let tex=clothMaps.get(t.src);
 if(!tex){
  const cvs=surf(w,h),s=cvs.getContext('2d',{willReadFrequently:true});s.drawImage(im,ox,oy,w,h,0,0,w,h);
  tex=s.getImageData(0,0,w,h).data;clothMaps.set(t.src,tex);
 }
 const W=Math.floor(t.w),H=Math.floor(t.h),buf=c.createImageData(W,H),d=buf.data;
 const K=current().m.w/1024,tilt=(opt.tilt||0)*K,arc=(opt.arc||0)*K;
 // Inverse texture sampling from the actual edges, waist and both sleeve seams.
 const traces=[];
 for(let y=0,j=0;y<H*2;y++){
   const py=(y+.5)*.5;
   if(py<rows[0][1]||py>rows.at(-1)[1])continue;
   while(j+1<rows.length-1&&py>rows[j+1][1])j++;
   const r=rows[j],s=rows[j+1],a=(py-r[1])/(s[1]-r[1]);
   const inter=n=>{
     const m=rows[Math.max(0,j-1)],b=rows[Math.min(rows.length-1,j+2)],len=s[1]-r[1];
     const d1=len*(s[n]-m[n])/(s[1]-m[1]),d2=len*(b[n]-r[n])/(b[1]-r[1]);
     const t=a*a*(3-2*a);
     return r[n]+t*(s[n]-r[n])+a*(1-a)*((1-a)*d1-a*d2);
   };
   const div=inter(4),half=inter(2)*.5,seam=Math.min(half-.01,inter(5));
   const v=Math.max(0,Math.min(h-1.001,inter(0)*h-.5)),vi=v|0;
   traces[y]={vi:vi*w*4,f:v-vi,half,center:inter(3),seam,inside:div/seam,outside:(.5-div)/(half-seam),div};
 }
 for(let y=0,i=0;y<H;y++)for(let x=0;x<W;x++,i+=4){
   const z=2*(x+.5)/W-1;
   const tr=traces[Math.round((y+.5-tilt*z+arc*z*z)*2-.5)];
   if(!tr)continue;
   const dx=x+.5-tr.center,abs=Math.abs(dx);
   if(abs>=tr.half)continue;
   const bias=abs<tr.seam?abs*tr.inside:tr.div+(abs-tr.seam)*tr.outside;
   const u=Math.min(w-1.001,Math.max(0,w*(dx>0?.5+bias:.5-bias)-.5)),ui=u|0,fx=u-ui,fy=tr.f;
   let idx=tr.vi+ui*4;
   if(t.item.id==='old_robe'&&on('belt')&&Math.abs(u/w-.5)<.142){
    const rn=tr.vi/(w*4*h);
    if(rn>.266 && rn<.329)idx=4*(Math.floor(h*(.266-.59*(rn-.266)))*w+ui);
   }
   const idx2=idx+w*4;
   const p0=(1-fx)*(1-fy)*tex[idx+3],p1=fx*(1-fy)*tex[idx+7],p2=(1-fx)*fy*tex[idx2+3],p3=fx*fy*tex[idx2+7];
   const alpha=p0+p1+p2+p3;
   if(alpha<.7)continue;
   const m=1/alpha;
   const depth=abs/tr.half;
   const shade=(1-(t.slot==='belt'?.31:.125)*depth**2);
   for(let l=0;l<3;l++)d[i+l]=(p0*tex[idx+l]+p1*tex[idx+l+4]+p2*tex[idx2+l]+p3*tex[idx2+l+4])*m*shade;
   d[i+3]=alpha;
 }
 c.putImageData(buf,0,0);
 if(opt.neckline){
   const [cx,y,w,h,lean]=opt.neckline,px=cx*K-t.x,py=y*K-t.y;
   c.save();c.globalCompositeOperation='destination-out';c.fillStyle='#000';
   c.beginPath();c.moveTo(px-w*K*.42,py);c.bezierCurveTo(px-w*K*.62,py+h*K*.22,px-w*K*.16,py+h*K*.60,px+lean*K,py+h*K);c.bezierCurveTo(px+w*K*.2,py+h*K*.52,px+w*K*.58,py+h*K*.33,px+w*K*.42,py);c.closePath();c.fill();c.restore();
 }
}
const atlas4=bundle.atlas8;
// Original-card contours in screen left/right order. The upper end tucks into the sleeve.
const armContours4={
 bardM:[
 'M267 551 Q262 563 247 579 C230 599 233 611 199 644 L175 662 L163 671 L193 703 Q209 693 228 678 C249 663 279 648 297 626 Q307 614 319 593Z',
 'M765 549 Q769 556 783 579 C798 600 798 612 824 642 L847 661 L858 670 L832 702 Q811 688 792 676 C775 663 758 652 744 645 Q730 638 722 629 L706 599Z'
 ],
 bardM2:[
 'M267 551 Q262 563 246 579 C229 599 232 611 199 644 L175 662 L163 671 L193 703 Q209 693 228 678 C249 663 279 647 296 626 Q308 613 319 593Z',
 'M765 549 Q769 556 783 579 C798 600 798 612 824 642 L847 661 L858 670 L832 702 Q811 688 792 676 C775 663 758 652 744 645 Q730 638 722 629 L706 599Z'
 ],
 bardF:[
 'M308 541 Q295 558 285 566 C269 581 259 604 249 615 Q234 634 216 648 L193 665 L182 669 L207 705 Q219 698 239 681 C260 661 308 635 332 611 L352 585Z',
 'M724 525 Q734 544 744 552 C758 565 766 582 779 603 Q793 627 808 638 L831 661 L845 669 L816 702 Q794 684 778 668 C759 652 716 626 699 603 Q690 595 680 574Z'
 ],
 mageM:[
 'M305 530 Q292 551 265 577 C241 603 220 634 192 651 L166 666 L194 705 L212 690 C228 668 250 675 280 656 Q313 641 334 617 L349 579Z',
 'M726 526 Q741 549 758 563 C777 581 782 605 799 621 Q818 643 846 663 L824 703 Q804 682 790 675 C761 658 737 651 713 630 Q694 610 683 570Z'
 ],
 mageF1:[
 'M331 474 Q321 498 301 515 C284 531 273 557 252 581 Q228 607 211 622 L195 632 L219 659 L235 649 C245 633 287 601 309 584 Q334 566 347 550 L363 523Z',
 'M692 473 Q700 493 715 509 C730 526 745 557 759 578 Q783 607 804 622 L818 632 L793 661 L778 649 C767 628 727 601 702 580 Q677 560 667 544 L650 517Z'
 ],
 mageF2:[
 'M333 512 Q321 532 302 555 C286 574 280 587 260 608 Q225 642 205 652 L188 664 L213 686 L231 676 C251 657 292 634 310 620 Q338 600 350 589 L366 563Z',
 'M691 506 Q698 533 716 551 C730 570 741 589 757 608 Q787 640 805 650 L824 660 L796 687 L777 672 C756 651 713 624 694 608 Q678 597 668 584 L651 556Z'
 ],
 priestM:[
 'M262 550 Q252 570 237 583 C224 599 220 611 211 621 Q189 649 170 660 L154 671 L182 706 L201 699 C214 685 227 675 250 660 Q283 639 294 625 L311 601Z',
 'M765 549 Q777 573 788 586 C798 600 807 615 815 625 Q835 650 849 660 L867 670 L842 708 L818 699 Q802 684 773 663 Q756 654 730 629 L709 602Z'
 ],
 priestF2:[
 'M274 566 Q255 569 246 593 C227 613 202 639 184 650 L162 656 L191 697 L208 684 C238 659 271 641 296 617 L300 606 Q297 575 274 566Z',
 'M739 562 Q752 568 766 590 C784 611 812 637 831 647 L852 655 L819 696 L801 681 Q763 648 718 618 Q708 581 739 562Z'
 ],
 priestF:[
 'M275 548 Q265 567 248 579 C236 594 228 608 219 618 Q189 653 172 659 L154 667 L184 710 L201 697 C225 673 239 663 266 647 Q286 633 296 621 L313 594Z',
 'M731 548 Q737 566 748 579 C761 596 771 611 782 624 Q803 648 823 660 L839 670 L810 704 L794 695 C768 672 753 662 728 646 Q710 634 700 622 L683 593Z'
 ]
};

const foreLocks4={
 "mageM": [
 "M462 226 C452 271 409 327 394 363 C394 357 399 344 402 339 Q386 369 390 405 Q390 387 401 375 C393 403 399 422 418 443 Q410 429 409 424 Q418 432 426 430 C408 429 400 398 414 376 Q428 352 436 348 Q423 361 422 395 C424 363 450 340 449 311 Q464 262 462 226 Z",
 "M563 225 C572 265 599 323 587 375 C582 397 568 404 583 428 C578 409 589 401 596 390 C608 370 610 350 599 317 C623 358 607 365 598 379 C629 356 610 317 594 290 Q571 251 569 229 Z"
 ],
 "mageF1": [
  "M448 228 C447.5 259 415 283 415 307 Q415 320.5 424 331 Q426 351.5 412 364 Q402.5 374 401.5 387.5 Q405 372 415 366 C404 380.5 405.5 397.5 421 398.5 Q404 393.5 414.5 371 C419 363 439.5 353 429.5 328 Q440.5 334 445 338 Q444.5 334.5 433.5 326 C432.5 306.5 459 280 457.5 260.5 Q464.5 236.5 462 228 Z",
  "M443.5 240 C443 263 454 292.5 449.5 310.5 Q443.5 319.5 430.5 326 Q449.5 318 452.5 310 C453 291.5 444 260.5 443.5 240 Z",
  "M425.5 271 Q387 309.5 418.5 322.5 C390.5 309.5 414 284.5 425.5 271 Z",
  "M560 225 C555 254.5 594 279 571 312.5 C566 318.5 557.5 325 548.5 333 Q538.5 344 549.5 356.5 C540 338 554 331 564.5 324.5 C554 348.5 565.5 352 576.5 369.5 Q585 388.5 568 396 Q589 389 578 368 L588 371.5 Q556 343 582 320 Q597 302 579 269 Q573.5 253.5 570.5 227 Z",
  "M571 242 Q612.5 318.5 573 325 Q616 320.5 571 242 Z",
  "M565 227 C554 259.5 530.5 289 559 300.5 Q539.5 289.5 555.5 292.5 Q527.5 321.5 550 329.5 C526.5 316.5 572.5 296.5 564.5 272 C559 300 539.5 304.5 565 227 Z"
 ],
 "mageF2": [
  "M453.5 235.5 Q446 257 456.5 282.5 Q456 290 446.5 300.5 C416 330 450.5 350.5 437 382.5 C424.5 399.5 418.5 424.5 441.5 435 C422.5 423 432 402.5 444 387 Q453 377.5 448.5 362.5 Q462 377.5 455.5 389.5 Q465 377 449 360 Q440.5 342 448 329.5 C460.5 321.5 471 279 464 236 Z",
  "M447 358.5 C450 356 479 341 473 304 Q483.5 338.5 447 360.5 Z",
  "M451 288 Q423 312.5 416 328.5 Q408 352.5 434.5 360 Q408 349 418.5 329 Q422.5 322.5 451 288 Z",
  "M560 231.5 C563 248.5 563.5 269.5 554 286 Q546.5 306.5 553.5 330.5 Q562 299.5 559 316.5 Q558 331.5 552.5 340 Q543 352.5 551 378 Q558.5 390.5 565.5 399.5 C574.5 407.5 580.5 422.5 563.5 430 Q583.5 422.5 572 400.5 Q541 365.5 569 330 Q580.5 317 575 301 C579 310 580.5 314.5 587.5 323.5 Q585.5 315.5 575.5 299.5 C571.5 279.5 569 262.5 572 235 Z"
 ],
 "priestF2": [
 "M452 221 C429 253 429 281 449 307 C465 325 468 367 447 389 C421 408 423 430 438 434 C420 434 410 410 429 393 Q455 365 440 324 C435 311 423 293 432 265 Q419 275 417 290 C419 264 432 236 452 221Z",
 "M451 268 C451 296 474 310 470 338 Q469 355 453 370 C465 358 468 350 464 331 Q463 318 451 300 Q437 281 451 268Z",
 "M549 209 C549 242 565 270 560 294 C557 317 542 334 552 351 C561 365 586 371 581 388 Q581 401 568 406 C589 407 602 377 588 362 C581 352 561 347 564 326 Q575 306 577 281 C578 265 558 217 566 203Z"
 ],
 "priestF": [
  "M443 255.5 C442.5 299.5 416.5 308 410 329.5 Q399.5 359.5 426 359.5 Q405 353.5 430.5 321 C448.5 307 461 299.5 458 273.5 L453.5 254 Z",
  "M574.5 231.5 Q560 274.5 590.5 297 C602 309.5 621 337.5 596.5 333.5 Q611.5 348 619.5 327 C623 311.5 586.5 293.5 578.5 262 L583 237 Z"
 ],
 "priestM": [
  "M445 239.5 C408 300 399.5 359 441 398.5 Q411.5 361.5 424.5 313 C427.5 354.5 471.5 374.5 461 435.5 C485.5 389 424.5 338.5 462 237.5 Z"
 ],
 "bardF": [
  "M418.5 257 C405.5 280.5 454.5 316.5 404.5 335.5 C380.5 347.5 385.5 375.5 402.5 385 Q377.5 355 414.5 335 C393 359 435 386.5 403.5 404 C376 412.5 375.5 440.5 382 453 Q374 417.5 410 410.5 C438 403 436 368.5 426 359.5 Q422 345 430.5 331.5 Q456.5 325 449.5 301 Q448.5 322 439.5 325.5 C458 281 414 289.5 435 253.5 Z",
  "M553 202 C571.5 219 556.5 249.5 594 264 Q621.5 278.5 627 293.5 C621 250.5 582 249 577 213.5 L564.5 203 Z"
 ]
};
function fabricFront4(c,t){
 const keys=foreLocks4[state.id];if(!keys)return;
 c.save();
 const strands=new Path2D();
 for(const line of keys)strands.addPath(new Path2D(line));
 const shade=c.createLinearGradient(0,222,0,287);
 shade.addColorStop(0,'rgba(19,7,19,0)');shade.addColorStop(1,'rgba(19,7,19,0.92)');
 c.save();
 c.fillStyle=shade;c.shadowColor='#0c0712dc';c.shadowOffsetY=3;c.shadowOffsetX=1.25;c.shadowBlur=5;
 c.fill(strands);c.restore();
 c.clip(strands);
 c.drawImage(img(current().src).image,0,0);
 c.restore();
}

// Map neck opening, pauldron hems, armpit seams and waist to the control points of the selected body.
function metalSurface9(make,rows){
 cutProfile((s,k,r,o)=>make(s,k,r,{...o,color:false,paint:metalPaint9}),"chest",rows)
}
function metalPaint9(c,t,im){
 paintSurface(c,t,im);
 const buf=c.getImageData(0,0,t.w,t.h),d=buf.data;
 const steel=t.item.id===maleArmor;
 const day=state.id.startsWith("priest"),gain=day?.97:state.id==="warriorF1"?.93:steel?.84:.85;
 for(let i=0;i<d.length;i+=4){
  if(!d[i+3])continue;
  const br=(d[i]*.33+d[i+1]*.57+d[i+2]*.1);
  const value=gain+.17*Math.max(0,Math.min(1,(br-85)/120)),sat=steel?.84:.72;
  d[i]=(br*(1-sat)+d[i]*sat)*value;
  d[i+1]=(br*(1-sat)+d[i+1]*sat)*value;
  d[i+2]=(br*(1-sat)+d[i+2]*sat)*value+4
 }
 c.putImageData(buf,0,0)
}
function plateChest4(make){
 const [x,S,C,L,W,bx,neck,top,arm,B]=tailoring[variant()];
 const F=state.id.includes("F"),priest=state.id.startsWith("priest");
 const D=S+(F?47:35);
 const ct=x-(F?3:6);
 const xy=a=>ct+(bx-ct)*a;
 const rib=C+(F?14:8),w=L+(F?20:13),gap=F?(priest?47:53):(priest?52:64);
 const row=F?[
 [0,neck-8,D*.91,ct,.147,gap],
 [6,top-(priest?23:16),D*.995,ct,.15,gap+2],
 [14,top+(priest?9:19),D,ct,.152,gap+3],
 [20,arm-(priest?53:63),D+4,ct,.225,rib*.392],
 [24,arm-(priest?22:28),D+11,xy(.15),.263,rib*.456],
 [29,arm+10,D+18,xy(.24),.289,rib*.493],
 [32,arm+27,rib/.604,xy(.32)],
 [39,arm+65,rib*.957/.577,xy(.42)],
 [47,arm+93,(rib*.54+w*.46)/.48,xy(.60)],
 [56,B-49,w/.415,xy(.80)],
 [62,B-25,W*.94/.426,bx],
 [67,B-4,W*.996/.505,bx],
 [74,B+18,W*1.116/.60,bx],
 [79,B+38,W*1.164/.64,bx],
 [90,B+66,W*1.34/.736,bx],
 [100,B+91,W*1.37/.738,bx]
 ]:[
 [0,neck+1,D*.91,ct,.14,gap],
 [5,top-13,D*.987,ct,.148,gap+1],
 [11,top+23,D,ct,.155,gap+8],
 [17,arm-47,D+4,ct,.235,rib*.378],
 [21,arm-22,D+11,xy(.17),.26,rib*.411],
 [28,arm+22,D+19,xy(.23),.288,rib*.444],
 [32,arm+45,rib/.649,xy(.32)],
 [39,arm+70,rib*.968/.622,xy(.47)],
 [47,arm+102,(rib*.44+w*.56)/.555,xy(.61)],
 [56,B-52,w/.49,xy(.78)],
 [62,B-25,W*.95/.476,bx-4],
 [68,B-4,W*.996/.545,bx-4],
 [74,B+20,W*1.116/.61,bx-4],
 [80,B+37,W*1.16/.64,bx-4],
 [89,B+63,W*1.254/.72,bx-4],
 [100,B+96,W*1.283/.735,bx-4]
 ];metalSurface9(make,row)
}
function leatherChest4(make){
 const F=state.id.endsWith('F');
 const row=F?[
 [0,289,356,503,.13,48],
 [6,303,365,503,.125,47],
 [12,317,367,504,.124,47],
 [19,349,381,509,.22,83],
 [27,390,384,511,.291,104],
 [33,421,386,511,.292,108],
 [36,439,392,509,.3,110],
 [40,461,363,504],
 [48,492,371,502],
 [56,531,361,498],
 [63,567,370,495],
 [70,596,355,494],
 [76,626,321,493],
 [81,653,303,493],
 [88,681,316,493],
 [100,716,342,493]
 ]:[
 [0,273,393,511,.14,60],
 [7,288,401,512,.14,60],
 [13,304,431,513,.14,60],
 [19,332,441,514,.218,86],
 [27,378,447,516,.258,103],
 [31,400,450,516,.285,113],
 [37,435,454,515,.303,122],
 [41,459,404,512],
 [48,494,395,509],
 [57,538,410,505],
 [66,579,421,502],
 [72,608,399,500],
 [79,641,373,500],
 [88,670,372,499],
 [100,721,385,499]
 ];metalSurface9(make,row)
}
// Keep each portrait's existing hip accessory in front of both the coat hem and belt.
const hipShapes9={
 warriorM1:'M609 581 A14 14 0 0 0 602 608 L606 615 L621 684 L595 704 L598 715 L610 716 L623 710 L631 739 L663 727 L668 719 L656 691 L670 673 L668 660 L651 660 L642 671 L624 607 L622 603 A14 14 0 0 0 609 581Z',
 warriorM2:'M600 563 A13.5 13.5 0 0 0 594 589 L616 658 L595 683 L597 695 L605 699 L624 690 L629 724 L661 715 L653 677 L665 655 L661 640 L651 640 L638 647 L613 583 A13.5 13.5 0 0 0 600 563Z',
 warriorF1:'M607 603 L594 620 Q605 626 604 634 L622 722 Q588 736 594 752 Q602 764 612 749 L623 742 L639 783 L670 773 L656 724 Q685 724 682 711 Q679 698 668 707 L649 713 L643 701 L621 631 L621 610Z',
 warriorF2:'M626 603 L615 619 Q624 623 622 635 L634 719 Q602 735 610 747 Q613 757 628 746 L642 740 L649 781 L679 771 L664 726 Q687 726 686 709 Q684 697 673 706 L660 711 L655 703 L640 630 L639 612Z'
};
function metalForeground9(c,t){
 const path=hipShapes9[state.id];if(!path)return;
 if(t.slot!=='belt'&&(t.slot!=='chest'||on('belt')))return;
 const k=current().m.w/1024;
 c.save();c.scale(k,k);
 const plate=new Path2D(path);
 c.save();c.globalCompositeOperation='source-atop';c.shadowColor='rgba(13,6,8,.65)';c.shadowOffsetX=-2*k;c.shadowOffsetY=4*k;c.shadowBlur=4*k;c.fillStyle='#281a1a';c.fill(plate);c.restore();
 c.clip(plate);c.globalCompositeOperation='source-atop';c.drawImage(img(current().src).image,0,0,1024,current().m.h/k);
 c.restore();
}

const plateUnderlays4=new Map();
function plateBefore4(c,t){
 if(t.item.id!==maleArmor&&t.item.id!==femaleArmor)return;
 const v=variant(),item=adjust(t),k=current().m.w/1024;
 const patches={
  original:[1022,'M582 295Q603 237 661 248L756 311L773 443L765 487L709 479L655 453L603 370Z'],
  warriorF1:[1059,'M577 311Q602 265 640 260L704 304L731 412L726 458L674 449L632 426L585 373Z'],
  warriorF2:[1019,'M574 331Q596 261 638 285L690 326L712 435L697 467L652 450L574 363Z']
 };
 if(patches[v]&&Math.abs(item.x)<33&&Math.abs(item.y)<32&&Math.abs(item.a)<10&&item.w>85&&item.h>86){
  if(!plateUnderlays4.has(v)){
   const [axis,path]=patches[v];
   const mask=surf(256,280),m=mask.getContext('2d');
   m.translate(-543,-218);m.filter='blur(5px)';m.fill(new Path2D(path));
   const board=surf(256,280),b=board.getContext('2d');
   b.save();b.translate(axis-543,-218);b.scale(-1,1);
   b.filter=v==='warriorF1'?'brightness(.96)':'brightness(.87)';b.drawImage(img(current().src).image,0,0);b.restore();
   b.globalCompositeOperation='destination-in';b.drawImage(mask,0,0);
   plateUnderlays4.set(v,board);
  }
  c.save();c.scale(k,k);c.drawImage(plateUnderlays4.get(v),543,218);c.restore()
 }
 const {w,h,cx,cy,angle}=shape(t),img0=renderPart(t);
 c.save();c.translate(cx,cy);c.rotate(angle);c.globalCompositeOperation='source-atop';
 c.shadowColor='rgba(7,3,13,.72)';c.shadowOffsetY=8*k;c.shadowOffsetX=2*k;c.shadowBlur=13*k;
 drawTexture5(c,t,img0);
 c.restore();
}

function leatherBefore4(c,t){
 if(t.item.id!=='leather_jacket')return;
 const {cx,cy,w,h,angle}=shape(t),k=current().m.w/1024;
 c.save();c.translate(cx,cy);c.rotate(angle);c.scale(w/t.w,h/t.h);
 c.globalAlpha=.60;c.filter='brightness(0) blur('+6*k+'px)';
 c.translate(0,7*k);c.scale(t.w/w,t.h/h);drawTexture5(c,t,renderPart(t));
 c.restore();
}
function leatherAfter4(c,t){
 if(t.item.id!=='leather_jacket')return;
 const k=current().m.w/1024,src=img(current().src).image;
 const paths=state.id.endsWith('F')?[
 'M444 250C463 262 470 284 462 303C470 321 456 345 453 348Q449 374 428 405L425 416C433 437 433 460 417 484Q416 479 415 474L412 481Q394 465 400 436L414 410Q411 398 422 379Q411 362 422 348Q419 333 430 321L429 300L434 272Z',
 'M551 236Q572 253 575 284Q593 316 581 331Q589 352 578 376L572 401L572 414C584 431 586 457 566 486C552 464 547 441 565 411Q546 389 553 375Q539 353 546 334Q535 313 545 297L544 256Z'
 ]:[
 'M558 227C593 244 595 263 590 278Q604 298 594 317Q599 336 583 350Q585 367 578 378L578 394C593 420 579 454 569 472L569 465L564 473C554 436 554 411 572 391L568 379Q558 375 562 351Q557 330 566 317Q559 301 566 291L555 260Z'
 ];
 c.save();c.scale(k,k);
 for(const line of paths){
  const path=new Path2D(line);c.save();c.shadowColor='rgba(11,6,12,.87)';c.shadowBlur=6*k;c.shadowOffsetX=2*k;c.shadowOffsetY=4*k;c.fillStyle='#160f18';c.fill(path);c.restore();
  c.save();c.clip(path);c.drawImage(src,0,0,1024,src.naturalHeight/k);c.restore();
 }
 c.restore();
}

// Reference canvas is 1024 px wide. Neck, shoulder crest, armpit, belt, ribcage and
// left/right elbow and open cuff centre are measured on the unscaled portraits.
const seams4={
 // neckX Y   sx Y  span  chestY width waistwidth beltX Y   left:elbow,cuff    right:elbow,cuff   neckR
 bardM: [518,268,517,327,397,452,265,222,505,662, 294,546,253,612, 730,546,770,612,57],
 bardM2:[518,286,517,327,397,452,265,222,505,662, 294,546,253,612, 730,546,770,612,57],
 bardF: [520,277,518,316,350,447,225,175,496,617, 333,537,289,600, 694,530,735,589,48],
 mageM: [510,284,513,336,365,449,253,223,502,640, 318,527,280,607, 717,527,744,607,55],
 mageF1:[506,265,505,297,286,405,205,150,498,523, 343,481,304,554, 672,481,711,554,43],
 mageF2:[507,298,505,331,285,439,205,150,498,559, 343,519,303,593, 672,519,711,593,43],
 priestM:[511,282,510,329,397,451,268,225,507,652, 289,542,246,613, 734,542,777,613,55],
 priestF2:[507,286,506,325,341,435,219,184,503,610, 304,533,263,605, 704,534,746,605,47],
 priestF:[511,288,506,331,345,448,223,182,504,626, 305,542,259,607, 699,542,739,607,47]
};
function zoneTextile4(key){return state.adjust[variant()+'|'+state.gear.chest+'|'+key]||empty()}
function textilePins4(){
 const [nx,ny,sx,sy,S,ry,C,W,bx,B,ex0,ey0,cx0,cy0,ex1,ey1,cx1,cy1,nr]=seams4[state.id],bard=state.set==='bard',f=state.id.includes('F');
 const pins=[],midY=ry+(B-ry)*.68,midX=sx*.34+bx*.66,centerX=sx*.85+bx*.15;
 function pin(u,v,x,y,zone=null,qx=0,qy=0,weight=1){
   if(zone){
    const q=zoneTextile4(zone),co=Math.cos(deg(q.a)),si=Math.sin(deg(q.a));
    const [dx,dy]=(q.corners||q.edges)?zonePin5(zone,x,y,qx,qy,q):[(x-qx)*q.w*.01,(y-qy)*q.h*.01];
    x+=weight*(qx+q.x+dx*co-dy*si-x);y+=weight*(qy+q.y+dx*si+dy*co-y);
   }
   pins.push([u,v,x,y])
 }
 const neckline=(u,v,x,y,a=1)=>pin(u,v,x,y,'collar',nx,ny+50,a);
 if(bard){
  neckline(627,4,nx,ny-2);neckline(627,190,nx-3,sy+56,.88);
  neckline(627,381,(nx+bx)*.5,B-127,.32);
  pin(627,563,bx,B+6);
 }else{
  neckline(627,646,nx,ny);neckline(627,714,nx,sy+17);neckline(627,879,nx-2,ry-19,.66);
  pin(627,1045,midX,midY);pin(627,1168,bx,B+4);
 }
 for(const d of [-1,1]){
   const [ex,ey,cx,cy]=d===-1?[ex0,ey0,cx0,cy0]:[ex1,ey1,cx1,cy1],left=d===-1,zone=left?'sleeveL':'sleeveR';
   const pinD=(u,v,x,y,blend=0)=>pin(left?u:1254-u,v,x,y,blend?zone:null,cx,cy,blend);
   const neckD=(u,v,x,y,a=1)=>neckline(left?u:1254-u,v,x,y,a);
   if(bard){
    neckD(568,10,nx+d*nr*.79,ny+1);neckD(537,56,nx+d*nr,ny+28);neckD(428,81,sx+d*C*.411,sy-7,.55);
    neckD(590,195,nx+d*nr*.455,sy+57,.75);
    pinD(382,102,sx+d*S*.398,sy+9);
    pinD(319,160,sx+d*S*.496,sy+50,.13);
    pinD(427,301,centerX+d*C*.505,ry);
    pinD(474,410,midX+d*W*.468,midY);
    pinD(426,532,bx+d*W*.545,B-17);pinD(543,600,bx+d*W*.239,B+28);
   }else{
    neckD(540,646,nx+d*nr*.88,ny);neckD(525,673,nx+d*nr,ny+19);neckD(592,716,nx+d*nr*.37,sy+16);
    const mage=state.id.startsWith('mage'),extra=mage?(f?14:19):6;
    const lift=mage?(f?12:14):4;
    pinD(386,709,sx+d*(S*.372+extra),sy+7-lift);
    pinD(330,767,sx+d*(S*.492+extra*.67),sy+54-lift,.12);
    pinD(477,678,nx+d*(nr+27),sy-13-(mage?9:4));
    pinD(417,905,centerX+d*C*(f?.521:.489),ry);
    pinD(459,1056,midX+d*W*.465,midY);pinD(443,1130,bx+d*W*.519,B-30);pinD(456,1165,bx+d*W*.50,B+4);
   }
   const R=bard?(f?55:63):(f?62:72);
   const k=f?.91:1;
   if(bard){
    pinD(277,254,(ex+(sx+d*S*.463))*.5+d*28,ey-95,.4);
    pinD(292,339,ex,ey-13,.63);
    pinD(174,356,ex+d*61*k,ey-19,.75);
    pinD(364,391,ex-d*51*k,ey+33,.64);
    pinD(229,391,cx-d*35*k,cy-53*k,.86);
    pinD(278,447,cx-d*65*k,cy-13*k,.95);
   }else{
    pinD(290,840,(ex+(sx+d*S*.46))*.5+d*27,ey-87,.35);
    pinD(316,937,ex,ey-15,.59);
    pinD(224,932,ex+d*54*k,ey-16,.7);
    pinD(379,975,ex-d*48*k,ey+26,.57);
    pinD(240,1016,cx-d*31*k,cy-61*k,.85);
   }
   // The front hem and the back return of the cuff share these coordinates.
   const ux=bard?166:164,uy=bard?537:1150;
   const angle=bard?.19:.07;
   const scale=R/(bard?118:128);
   const tip=(u,v)=>{
    const x=(u-ux)*scale,y=(v-uy)*scale;
    pinD(u,v,cx-d*(x*Math.cos(angle)-y*Math.sin(angle)),cy+x*Math.sin(angle)+y*Math.cos(angle),1);
   };
   if(bard){tip(59,504);tip(279,570);tip(167,533);tip(171,605);tip(109,473)}
   else {tip(54,1103);tip(273,1212);tip(164,1150);tip(165,1218);tip(143,1066)}
 }
 return pins
}
// Smooth 2D inverse thin-plate spline, sampled on a fine regular grid. Both components
// share a factored system. Mild regularisation prevents sharp creases at constraints.
function spline4(P){
 const n=P.length,k=n+3,u=k,v=k+1;
 const A=Array.from({length:k},()=>new Float64Array(k+2));
 const phi=(x,y)=>{const q=x*x+y*y;return q>1e-11?q*Math.log(q):0};
 const X=P.map(p=>p[2]/256),Y=P.map(p=>p[3]/256);
 for(let i=0;i<n;i++){
  const row=A[i];
  for(let j=0;j<n;j++)row[j]=i===j?.0024:phi(X[i]-X[j],Y[i]-Y[j]);
  row[n]=A[n][i]=1;row[n+1]=A[n+1][i]=X[i];row[n+2]=A[n+2][i]=Y[i];row[u]=P[i][0];row[v]=P[i][1];
 }
 for(let i=0;i<k;i++){
   let h=i;for(let j=i+1;j<k;j++)if(Math.abs(A[j][i])>Math.abs(A[h][i]))h=j;
   const t=A[h];A[h]=A[i];A[i]=t;
   const m=1/t[i];for(let j=i;j<=v;j++)t[j]*=m;
   for(let j=0;j<k;j++){if(j===i)continue;const r=A[j],a=r[i];for(let z=i;z<=v;z++)r[z]-=t[z]*a}
 }
 const xCoef=A.map(r=>r[u]),yCoef=A.map(r=>r[v]);
 return function(x,y){
  x/=256;y/=256;
  let a=xCoef[n]+xCoef[n+1]*x+xCoef[n+2]*y,b=yCoef[n]+yCoef[n+1]*x+yCoef[n+2]*y;
  for(let j=0;j<n;j++){const w=phi(X[j]-x,Y[j]-y);a+=xCoef[j]*w;b+=yCoef[j]*w}
  return [a,b]
 }
}
let wovenSource4;
const cavities4=new WeakMap();
function prepareTextile4(source){
 const w=source.naturalWidth,h=source.naturalHeight;
 const el=surf(w,h),ct=el.getContext('2d',{willReadFrequently:true});ct.drawImage(source,0,0);
 const atlas=ct.getImageData(0,0,w,h).data;
 ct.clearRect(0,0,w,h);
 const lipBard=new Path2D('M53 517 C84 501 88 484 114 483 C144 483 151 509 187 511 Q242 516 217 540 C227 561 241 553 258 555 Q283 556 286 578 L302 627 L20 626 Z');
 const lipMage=new Path2D('M54 1108 C94 1061 155 1074 190 1101 Q265 1155 274 1214 L289 1254 H20Z');
 for(let j=0;j<2;j++){
  ct.save();if(j){ct.translate(w,0);ct.scale(-1,1)}
  ct.fillStyle='white';ct.fill(lipBard);ct.fill(lipMage);ct.restore();
 }
 const hole=ct.getImageData(0,0,w,h).data;
 wovenSource4={atlas,hole,w};return wovenSource4
}
function textile4(make){
 const bard=state.set==='bard',seams=seams4[state.id],belt=seams[9];
 const end=state.id==="priestF2"?1420:current().m.bottom-((state.id==="mageF1"||state.id==="mageF2")?47:101);
 const w=888,x=68,y=seams[1]-78,h=(bard?belt+132:end+4)-y;
 make('chest','chest',[x,y,w,h],{src:atlas4,paint:weave4,tailored:true,warp:{pins:textilePins4(),atlas:'cloth4',cuffs:armContours4[state.id],hem:bard?null:end}});
}
function openHem7(c,t,im){
 const second=state.id==='mageF2';
 const outline=second?
 'M350 39 Q422 43 493 39 L507 100 516 117 521 130 Q552 186 564 256 Q585 345 620 420 Q670 561 710 657 Q746 746 809 850 Q802 878 730 930 L726 884 Q715 882 700 886 Q688 892 676 884 L663 884 Q651 888 641 875 Q633 880 617 876 L625 888 Q588 904 535 900 L531 873 Q492 877 487 865 L468 867 447 855 424 851 379 846 351 853 337 866 303 871 302 888 Q268 906 227 889 L232 872 205 869 194 862 176 861 163 868 146 866 145 882 134 914 Q95 892 80 849 Q126 755 164 660 Q200 564 238 420 Q264 332 274 290 Q292 175 331 110 L340 86Z':
 'M343 15 Q418 11 489 15 L503 58 513 62 520 85 Q562 157 589 271 Q610 347 638 420 L684 540 Q719 635 767 720 Q800 776 831 822 Q831 850 751 907 L745 862 732 860 715 862 700 855 686 857 678 850 660 853 649 842 635 847 626 841 635 868 Q588 884 534 871 L534 843 Q502 844 490 832 L473 831 463 821 438 817 398 809 369 813 351 820 345 833 317 841 299 840 298 870 Q250 887 208 864 L214 845 195 841 193 832 175 834 172 825 158 827 152 845 131 845 116 836 103 893 Q46 853 32 812 Q77 730 111 660 Q137 600 159 540 L205 420 Q233 345 253 268 Q286 131 326 70 L335 50Z';
 const opening=second?
 'M313 408 Q332 396 349 395 L348 451 425 407 Q430 387 433 380 Q451 362 522 396 C513 444 481 491 487 539 C516 617 493 651 476 719 L466 793 Q477 814 466 908 L373 908 Q379 830 391 820 L388 790 Q386 759 356 676 Q337 617 348 554 Q348 504 313 408Z':
 'M308 363 Q331 344 352 343 L352 397 433 351 436 326 Q453 307 526 342 Q521 375 500 418 Q483 455 493 508 Q515 594 485 660 L465 745 Q480 802 463 884 L370 884 Q368 824 391 808 L391 751 Q394 727 365 655 Q336 588 351 514 Q359 475 333 420Z';
 // Keep the original outer folds, slit, and thin metallic brocade on the
 // tailored panel. Use the robe's fabric hue and light response, preserving
 // seam shading and retaining the warm embroidery as a separate material.
 const W=c.canvas.width,H=c.canvas.height;
 c.save();c.translate(80-t.x,480-t.y);
 const path=new Path2D(outline);
 c.clip(path);
 c.drawImage(img(current().src).image,-80,-480);
 c.globalCompositeOperation='destination-out';c.fill(new Path2D(opening));
 c.restore();
 // Matching lining on the two triangular backs of the flared sleeves.
 // Only the fabric below the forearms is copied; the top is overlapped
 // by the deformable cuff.
 const tails=second?
 ['M85 173 Q81 258 74 322 C148 232 166 229 176 119 L165 86 145 115 134 139 Q120 153 85 173Z',
  'M507 173 L504 327 C441 251 430 238 419 124 L428 85 446 121 471 145 Q484 158 507 173Z']:
 ['M81 141 L68 282 C125 222 158 191 170 75 L160 49 136 84 Q117 115 81 141Z',
  'M504 135 L503 284 C445 214 429 181 417 72 L430 49 455 84 Q478 116 504 135Z'];
 for(const line of tails){
   c.save();c.translate(212-t.x,455-t.y);c.clip(new Path2D(line));
   c.drawImage(img(current().src).image,-212,-455);c.restore();
 }
 const buf=c.getImageData(0,0,W,H),px=buf.data;
 const sat=x=>Math.max(0,Math.min(1,x));
 for(let i=0;i<px.length;i+=4){
   if(!px[i+3])continue;
   const r=px[i],g=px[i+1],b=px[i+2],l=r*.24+g*.55+b*.21;
   const x=(i>>2)%W+t.x-80, y=Math.floor((i>>2)/W)+t.y-480;
   if((x<300||x>545)&&y>205&&y<835&&b>r*1.7+14&&b>g*1.83&&b>57){px[i+3]=0;continue}
   if(x>293 && x<530 && y>(second?452:398) && r>64 && r>b && b-g>4 && g>45){px[i+3]=0;continue}
   const trim=sat((r-b-1)*.094)*sat((r-g-3)*.07)*sat((g-b+8)*.09);
   const silk=(l*1.15+1)*(1-trim);
   px[i]=silk*.729+r*trim*1.14;
   px[i+1]=silk*.978+(g*1.25+r*.128)*trim;
   px[i+2]=silk*1.462+(b*.927+r*.147)*trim;
 }
 c.putImageData(buf,0,0);
}
function priestHem8(c,t){
 const second=state.id==='priestF2';
 const outline=second?
 'M229 14 Q305 30 400 4 L407 53 417 77 425 105 C456 167 466 247 481 325 Q510 500 574 731 Q572 744 551 755 L557 781 Q553 802 495 828 L483 765 454 762 406 772 384 775 382 760 C345 752 328 767 326 784 Q301 809 266 789 L248 785 222 881 Q90 845 78 800 L82 783 Q39 772 36 747 C78 608 97 489 139 351 L174 189 196 152 220 82Z':
 'M221 25 Q300 40 401 16 L412 76 423 108 435 145 C469 227 481 324 507 436 Q538 592 571 704 L576 722 Q573 735 557 746 L557 760 516 797 511 718 Q496 719 482 723 L465 762 442 769 Q424 761 410 768 Q379 795 334 770 L335 749 Q308 738 292 752 Q247 764 223 746 L224 730 Q180 743 151 726 L151 706 129 702 130 720 103 721 105 696 96 778 Q67 762 63 744 Q37 731 42 719 C78 585 106 452 129 375 L179 172 209 113Z';
 const leg=second?
 'M390 192 Q435 288 436 363 C438 417 414 465 440 516 C451 538 462 587 457 608 L463 604 466 645 Q457 719 480 799 L404 798 410 746 Q405 686 385 650 L378 606 C371 576 379 539 358 498 Q337 427 334 365 Q351 260 390 192Z':
 'M399 237 C422 282 455 288 462 364 Q464 408 459 451 Q457 489 468 514 Q488 550 488 589 L496 584 502 637 496 654 495 714 503 791 434 792 441 747 Q436 683 415 649 L406 645 402 598 410 598 C405 567 406 540 391 511 C375 460 352 398 345 341 Q348 276 399 237Z';
 const book=second?
 'M161 190 L246 204 252 221 248 248 243 270 216 368 114 348 136 272 146 212Z':
 'M137 204 L225 213 248 222 250 249 234 292 230 309 210 390 184 387 101 362 117 312 119 266 132 226Z';
 const cuffs=second?
 ['M78 106 L105 90 103 39 118 42 149 66 Q126 152 113 182 Q86 149 78 106Z',
 'M560 110 L528 83 528 36 509 39 480 78 Q504 172 522 187 Q545 160 560 110Z']:
 ['M76 117 L103 97 96 46 114 51 127 84 100 142 Q86 136 76 117Z',
 'M541 116 L510 92 516 49 502 56 485 84 517 142 Q532 134 541 116Z'];
 const src=img(current().src).image;
 c.save();c.translate(190-t.x,530-t.y);
 c.clip(new Path2D([outline,...cuffs].join(' ')));
 c.drawImage(src,-190,-530);
 c.globalCompositeOperation='destination-out';
 c.fill(new Path2D(leg));c.fill(new Path2D(book));
 c.restore();
 // Belt follows the selected item. Continue the skirt folds behind the
 // replacement belt instead of leaving a second buckle below its edge.
 if(on('belt')){
   c.save();c.translate(190-t.x,530-t.y);
   c.clip(new Path2D(second?'M257 74 L356 86 377 92 378 108 345 108 247 93Z':'M262 77 L367 92 377 104 379 139 255 117Z'));
   c.drawImage(src,-190,-530-(second?39:55));
   c.restore();
 }
 // Preserve the textured goldwork and the hanging chain while the cloth
 // picks up the same blue dye as the robe bodice.
 const W=c.canvas.width,H=c.canvas.height,buf=c.getImageData(0,0,W,H),d=buf.data;
 const sat=x=>Math.max(0,Math.min(1,x));
 for(let i=0;i<d.length;i+=4){
   if(!d[i+3])continue;
   const r=d[i],g=d[i+1],b=d[i+2],l=r*.24+g*.55+b*.21;
   const x=(i>>2)%W+t.x-190,y=Math.floor((i>>2)/W)+t.y-530;
   if((x<155||x>460)&&y<185&&r>b&&r-g<44&&b-g>4){d[i+3]=0;continue}
   
   const trim=sat((r-b-1)*.105)*sat((r-g-2)*.09)*sat((g-b+7)*.11);
   const silk=(l*(second?1.14:1.015)+.9)*(1-trim);
   d[i]=silk*.729+r*trim*1.16;
   d[i+1]=silk*.978+(g*1.19+r*.123)*trim;
   d[i+2]=silk*1.462+(b*.927+r*.152)*trim;
 }
 c.putImageData(buf,0,0);
}
function robeLining9(c,t){
 if(state.id==='priestM'){
   // Leave the book, its suspension chain and the small leather case in front of the tabard.
   c.save();c.translate(-t.x,-t.y);c.globalCompositeOperation='destination-out';
   c.fill(new Path2D('M375 607 Q393 596 404 620 L392 704 Q376 722 343 698 L350 666 Z M326 736 L350 736 L384 745 L425 759 L389 921 L344 912 L289 892 L303 818 L317 776 Z M392 747 Q401 738 413 744 L416 759 392 761Z'));
   c.lineCap='round';c.lineWidth=11.5;c.stroke(new Path2D('M417 665 Q416 685 407 745 M415 673 Q398 717 348 734'));
   c.restore();return;
 }
 if(state.id!=='mageM')return;
 // Preserve the long flared lining visible past the elbows on this particular male model.
 const cv=surf(t.w,t.h),ctx=cv.getContext('2d',{willReadFrequently:true});
 ctx.save();ctx.translate(-t.x,-t.y);
 ctx.clip(new Path2D('M258 668 Q286 658 308 632 Q329 614 357 597 Q347 735 288 790 Q264 751 258 668Z M685 596 Q710 609 730 624 Q750 646 787 667 Q782 723 758 791 Q704 726 685 596Z M374 745 C361 812 338 864 316 918 L238 1128 Q196 1241 198 1288 Q206 1314 234 1336 L237 1280 Q307 1260 357 1232 L409 828Z M648 744 C682 827 692 863 716 919 Q757 1044 785 1113 C815 1202 835 1260 830 1274 Q806 1312 768 1352 L769 1286 Q732 1254 671 1249 L631 799Z'));
 ctx.drawImage(img(current().src).image,0,0);ctx.restore();
 const pixels=ctx.getImageData(0,0,cv.width,cv.height),d=pixels.data;
 for(let i=0;i<d.length;i+=4){
   if(!d[i+3])continue;
   const r=d[i],g=d[i+1],b=d[i+2],l=.28*r+.5*g+.22*b;
   if(b>r*1.70||r>1.68*b){d[i+3]=0;continue}
   d[i]=l*.82;d[i+1]=l*1.01;d[i+2]=l*1.55;
 }
 ctx.putImageData(pixels,0,0);
 c.save();c.globalCompositeOperation='destination-over';c.drawImage(cv,0,0);c.restore()
}

function skirt4(c,t,im){
 if((state.id==="priestF"||state.id==="priestF2")&&t.item.id==="old_robe")return priestHem8(c,t);
 if(state.id==="mageF1"||state.id==="mageF2")return openHem7(c,t,im);
 const [,,,,,,,W,bx,B]=seams4[state.id],end=t.warp.hem;
 const width=tailoring[state.id][4];
 const rows=[
  [24.9,B-41,W/.345],[27.6,B-20,W/.33],[31.5,B+7,W/.346],[34,B+20,W/.35],[39,B+51,W*1.14/.392],[47,B+124,W*1.32/.46],
  [50,B+157,width*1.38/.50],[60,B+(end-B)*.44,width*1.55/.58],[80,B+(end-B)*.77,Math.max(width*1.99,399)/.788],[93,end-16,Math.max(width*2.26,460)],[100,end,Math.max(width*2.28,468)]
 ];
 const sub={...t,warp:rows.map(([u,v,w])=>[u*.01,v-t.y,w,bx-t.x,.25,.25*w]),detail:{}};
 paintSurface(c,sub,im);
 c.save();c.globalCompositeOperation='destination-in';
 c.beginPath();c.moveTo(bx-t.x-W*.55,B-43-t.y);c.lineTo(bx-t.x+W*.55,B-43-t.y);
 c.lineTo(bx-t.x+W*.79,B+173-t.y);c.lineTo(t.w,t.h*.7);c.lineTo(t.w,t.h);c.lineTo(0,t.h);c.lineTo(0,t.h*.7);c.lineTo(bx-t.x-W*.79,B+173-t.y);c.closePath();c.fill();c.restore()
}
function weave4(c,t,source){
 const bard=state.set==='bard',seams=seams4[state.id],B=seams[9];
 if(!bard)skirtBase4(c,t,img(t.item.src).image);
 const {atlas,hole,w}=wovenSource4||prepareTextile4(source);
 const field=spline4(t.warp.pins),W=t.w,H=Math.min(t.h,B+175-t.y);
 const buf=c.getImageData(0,0,W,H),d=buf.data;
 const v0=bard?1:627,v1=bard?623:1252;
 const pocket=surf(W,H),pc=pocket.getContext('2d'),mask=pc.createImageData(W,H);
 const female=state.id.includes('F'), C=seams[6], bodyX=seams[2],bodyY=seams[5]+(female?5:-14);
 const step=5;
 function line(y){
  const f=[];for(let x=0;x<W+step;x+=step)f.push(field(t.x+x+.5,t.y+y+.5));return f
 }
 let r0=line(0),r1=line(step);
 for(let y=0;y<H;y++){
  if(y&&y%step===0){r0=r1;r1=line(y+step)}
  const fy=(y%step)/step,ty=t.y+y;
  let u=0,v=0,du=0,dv=0;
  for(let x=0,i=4*W*y;x<W;x++,i+=4){
   if(x%step===0){
    const j=x/step,a=r0[j],b=r1[j],e=r0[j+1],f=r1[j+1];
    u=a[0]+(b[0]-a[0])*fy;v=a[1]+(b[1]-a[1])*fy;
    du=(e[0]+(f[0]-e[0])*fy-u)/step;dv=(e[1]+(f[1]-e[1])*fy-v)/step;
   }else {u+=du;v+=dv}
   if(!(v>v0&&v<v1&&u>1&&u<w-2))continue;
   const ix=u|0,iy=v|0,a=u-ix,b=v-iy,j=(iy*w+ix)*4,k=j+4*w;
   const p0=(1-a)*(1-b)*atlas[j+3],p1=a*(1-b)*atlas[j+7],p2=(1-a)*b*atlas[k+3],p3=a*b*atlas[k+7],alpha=p0+p1+p2+p3;
   if(alpha<.7)continue;
   const h=(1-a)*(1-b)*hole[j+3]+a*(1-b)*hole[j+7]+(1-a)*b*hole[k+3]+a*b*hole[k+7];
   if(h>0)mask.data[i+3]=h;
   const dx=Math.abs(u-627);
   const fade=!bard&&dx<230?Math.min(1,Math.max(0,(B+(on('belt')?5:female?-16:-37)-ty)*.105)):1;
   const mix=alpha*fade/255,old=d[i+3]*(1-mix)/255,z=mix+old;
   if(!z)continue;
   const div=1/alpha;
   let shade=(bard?.97:.949)*(1-.07*Math.min(1,Math.pow(dx/205,2)));
   if(dx<213){
     const dx0=(x+t.x-bodyX)/C,ax=Math.abs(dx0),dy=(ty-bodyY)/C;
     const edge=Math.max(0,Math.min(1,(212-dx)*.029));
     const falloff=1/(1+Math.pow(ax/.482,8));
     const wave=dy-(female?.246:.187)+(female?.86:.37)*(ax-.20)*(ax-.20);
     const taper=1/(1+Math.pow(wave/(female?.074:.069),2));
     const sun=1/(1+Math.pow((ax-.22)/.196,2)+Math.pow((dy+.012)/.169,2));
     const valley=1/(1+Math.pow(ax/.09,2)+Math.pow(dy/.196,2));
     shade*=1+edge*falloff*((female?.225:.075)*sun-(female?.26:.107)*taper-(female?.11:.03)*valley);
   }
   for(let p=0;p<3;p++){
    const val=(p0*atlas[j+p]+p1*atlas[j+4+p]+p2*atlas[k+p]+p3*atlas[k+4+p])*div;
    d[i+p]=(mix*val*shade+d[i+p]*old)/z;
   }
   d[i+3]=z*255
  }
 }
 pc.putImageData(mask,0,0);c.putImageData(buf,0,0);cavities4.set(c.canvas,pocket)
}
const textileMem4=new WeakMap();
function openCuffs4(t,cv){
 const pocket=cavities4.get(cv);if(!pocket)return cv;
 const q=shape(t),sig=JSON.stringify(q),last=textileMem4.get(cv);if(last?.sig===sig)return last.el;
 const el=surf(cv.width,cv.height),c=el.getContext('2d');
 c.translate(t.w/2,t.h/2);c.scale(t.w/q.w,t.h/q.h);c.rotate(-q.angle);c.translate(-q.cx,-q.cy);
 for(const line of t.warp.cuffs)c.fill(new Path2D(line));
 c.resetTransform();c.globalCompositeOperation='destination-in';c.drawImage(pocket,0,0);
 c.globalCompositeOperation='source-out';c.drawImage(cv,0,0);
 textileMem4.set(cv,{sig,el});return el;
}
// A selected pin group gets its own fine guide in the fitting view only.
function guide4(c,t){
 const key=fitZone4(),s=seams4[state.id],n=key==='collar',left=key==='sleeveL',q=zoneTextile4(key),p=shape(t);
 const x=n?s[0]:s[left?12:16],y=n?s[1]+50:s[left?13:17],w=n?s[18]*2+47:165,h=n?134:154;
 c.save();c.translate(p.cx,p.cy);c.rotate(p.angle);c.scale(p.w/t.w,p.h/t.h);c.translate(x-t.x-t.w/2+q.x,y-t.y-t.h/2+q.y);c.rotate(deg(q.a));c.scale(q.w/100,q.h/100);
 c.strokeStyle='rgba(255,230,170,.94)';c.lineWidth=1.6;c.shadowColor='#130e1c';c.shadowBlur=3;
 for(const dx of [-1,1])for(const dy of [-1,1]){
  c.beginPath();c.moveTo(dx*(w/2-17),dy*h/2);c.lineTo(dx*w/2,dy*h/2);c.lineTo(dx*w/2,dy*(h/2-17));c.stroke()
 }
 c.restore()
}
const textileSkirt4=new Map();
function skirtBase4(c,t,im){
 const k=state.id+'-'+Number(on('belt'));
 if(!textileSkirt4.has(k)){
   const canvas=surf(t.w,t.h);
   skirt4(canvas.getContext('2d',{willReadFrequently:true}),t,im);robeLining9(canvas.getContext('2d'),t);
   if(textileSkirt4.size>=4)textileSkirt4.delete(textileSkirt4.keys().next().value);
   textileSkirt4.set(k,canvas)
 }
 c.drawImage(textileSkirt4.get(k),0,0)
}

function bodyFit(make){
 const [ax,S,C,L,W,bx,neck,top,arm,B,tilt]=tailoring[variant()];
 const a=state.gear,steel=a.chest===maleArmor&&!state.id.includes('F'),F=state.id.includes('F');
 const k=current().m.w/1024,m=points().map(i=>i/k);
 const faceX=(ax+m[0])*.5;
 const xy=y=>ax+(bx-ax)*Math.min(1,Math.max(0,(y-top)/(B-top)));
 const depth=B-arm,mid=arm+depth*.53,waist=arm+depth*.80;
 const hasB=on('belt');
 const slim=W*(F?.92:.93);
 if(on('chest')){
   if(steel||a.chest===femaleArmor){plateChest4(make)}
   else if(a.chest==='leather_jacket'){leatherChest4(make)}
   else if(['old_robe','old_gypsy_shirt'].includes(a.chest)){textile4(make)}
   else if(steel){
    const D=S+12;
    cutProfile(make,'chest',[
     [0,neck-4,D*.85,faceX],[10,top-9,D*.9,ax],[15,top+6,D*.979,ax],
     [25,top+(arm-top)*.56,D,ax,.28,C*.443],[31,arm-18,D+6,xy(arm),.303,C*.466],
     [38,arm+14,D+9,xy(arm),.321,C*.477],
     [43,arm+34,D+12,xy(arm+34),.346,C*.488],
     [45,arm+42,D+10,xy(arm+42),.366,C*.503],[51,arm+depth*.37,C/.69,xy(arm+66)],[55,mid,C*.954/.68,xy(mid)],
     [62,waist,L/.651,xy(waist)],[68,B-29,slim/.625,bx],
     [74,B-4,W*.992/.68,bx],[80,B+12,W*.998/.72,bx],[100,B+(hasB?36:64),W*1.043/.72,bx]
    ]);
   }else if(a.chest===femaleArmor){
    const D=S+14;
    cutProfile(make,'chest',[
     [0,neck+6,D*.86,faceX],[6,top+1,D*.95,ax],[15,top+(arm-top)*.50,D,ax],
     [25,arm-9,D+8,xy(arm),.335,C*.513],[32,arm+10,D+10,xy(arm),.337,C*.500],
     [35,arm+24,D+10,xy(arm+20),.357,C*.506],[41,arm+depth*.354,C*.955/.664,xy(arm+52)],[44,mid,(L+10)*1.13/.625,xy(mid)],
     [52,waist,Math.min(L,slim)/.585,xy(waist)],[57,B-22,slim/.59,bx],
     [62,B-5,W/.65,bx],[70,B+23,W*1.108/.76,bx],[86,B+68,W*1.27/.9,bx],[100,B+100,W*1.38/.93,bx]
    ]);
   }else if(a.chest==='leather_jacket'){
    const D=S+12;
    cutProfile(make,'chest',[
      [0,neck-1,D*.91,faceX],[10,top-6,D*.92,ax],[20,top+29,D,ax],
      [35,arm-9,D+18,xy(arm)],[40,arm+2,D+22,xy(arm)],
      [45,arm+20,C/.598,xy(arm+20)],[57,mid,(C+L)*.5/.538,xy(mid)],
      [64,waist,L/.51,xy(waist)],[70,B-24,slim/.52,bx],[76,B+1,W/.55,bx],
      [90,B+51,W*1.145/.64,bx],[100,B+72,W*1.15/.64,bx]
    ]);
   }else if(a.chest==='old_gypsy_shirt'){
    const el=(m[7]+m[9])*.5,eb=m[8]-m[6],roll=F?82:94;
    const edge=el+34,lower=Math.max(B-14,edge+36);
    const end=Math.max(edge+72,B+18);
    cutProfile(make,'chest',[
      [0,neck-3,S*1.04,faceX],[14,top-3,S*1.3,ax,.212,C*.44],
      [22,top+18,S*1.39,ax,.214,C*.5],[35,arm-9,(S+61)/.79,xy(arm),.216,C*.517],
      [46,arm+22,(S+96)/.897,xy(arm+20),.204,C*.498],
      [56,el-28,(eb+roll+8)/.958,xy(el-28),.18,(L+C)*.25],
      [61,el+8,(eb+roll+23)/.957,xy(el),.19,L*.508],
      [66,edge,eb+roll+37,xy(edge),.211,L*.529],
      [71,lower,eb+roll+69,bx,.237,W*.53],
      [81,end+10,eb+roll+88,bx,.225,W*.55],
      [100,end+31,eb+roll+107,bx,.22,W*.55]
    ],{neckline:[ax,neck-8,.49*C,(B-neck)*.73,bx-ax]});
   }else if(a.chest==='old_robe'){
    const el=(m[7]+m[9])*.5,eb=m[8]-m[6],wr=m[12]-m[10],end=current().m.bottom/k-101;
    const cuff=Math.max(el+108,B+65);
    cutProfile(make,'chest',[
     [0,neck+7,S*1.45,faceX,.178,C*.385],
     [5,top+6,S*1.67,ax,.18,C*.494],
     [13,arm-5,(S+31)/.61,xy(arm),.173,C*.52],
     [20,arm+depth*.38,(eb+85)/.711,xy(mid),.164,C*.495],
     [24,mid+3,(eb+132)/.79,xy(mid),.172,(C+L)*.251],
     [28,B-10,(eb+158)/.811,xy(waist),.169,L*.496],
     [31,B+1,(wr+47)/.895,bx,.164,slim*.50],
     [34,B+13,(wr+57)/.92,bx,.166,W*.50],
     [39,cuff-29,wr+47,bx,.199,W*.55],
     [47,cuff+31,wr+35,bx,.24,W*.608],
     [50,cuff+65,W*1.38/.50,bx],[60,B+(end-B)*.44,W*1.55/.58,bx],
     [80,B+(end-B)*.77,Math.max(W*1.99,399)/.788,bx],
     [93,end-16,Math.max(W*2.26,460),bx],[100,end,Math.max(W*2.28,468),bx]
    ]);
   }
 }
 if(hasB){
   const armor=on('chest')&&[maleArmor,femaleArmor,'leather_jacket'].includes(a.chest);
   const width9={original:249,warriorM2:252,warriorF1:221,warriorF2:203,bardM:245,bardM2:245,bardF:223,mageM:235,mageF1:188,mageF2:188,priestM:245,priestF:215,priestF2:195,archerM:243,rogueM:243,archerF:212,rogueF:212};
   const wide=(width9[variant()]||W)*(armor?1.026:1);
   const center=variant()==='original'?650:variant()==='mageM'?639:B;
   const angle=armor?tilt*.33:tilt*.77;
   if(a.belt==='iron_belt'||a.belt==='leather_belt'){
    const h=Math.min(77,wide*(a.belt==='iron_belt'?.305:.309));
    cutProfile(make,'belt',[[0,center-h*.56,wide*.96,bx],[50,center-h*.06,wide,bx],[100,center+h*.44,wide*1.024,bx]],{tilt:angle,arc:2});
   }else if(a.belt==='favorite_belt'){
    cutProfile(make,'belt',[[0,center-wide*.163,wide,bx],[27,center+wide*.026,wide*1.045,bx],[48,center+wide*.149,wide*1.06,bx],[100,center+wide*.593,wide*1.085,bx]],{tilt:angle,arc:1});
   }else{
    cutProfile(make,'belt',[[0,center-wide*.119,wide*.962,bx],[25,center+wide*.077,wide*1.036,bx],[100,center+wide*.666,wide*1.049,bx+wide*.022]],{tilt:angle,arc:2});
   }
 }
}

function bodyMask(c){
 if(!on('chest'))return;
 const chest=state.gear.chest,a=state.adjust[variant()+'|'+chest+'|chest'];
 if(a&&(Math.abs(a.x)>15||Math.abs(a.y)>15||Math.abs(a.a)>8||a.w<93||a.h<93))return;
 coverShoulder(c);
 if(chest==='old_robe'){
  for(const side of [0,1]){
   c.save();if(side){c.translate(1024,0);c.scale(-1,1)}
   const path=new Path2D('M185 451L291 455Q268 545 224 615L177 666L86 653Z');c.fill(path);c.restore()
  }
 }
}
function hairInFront(c){
 if(!on('chest'))return;
 const k=current().m.w/1024;
 let paths=[];
 if(state.id==='warriorF1'){
  paths=['M452 254 Q451 284 439 303 C430 324 423 330 415 344 L395 373 Q418 363 432 350 Q452 323 460 304 Q470 269 466 256Z'];
 }else if(state.id==='warriorM1'){
  paths=['M462 253 C450 276 431 301 436 329 Q439 339 452 353 Q458 367 445 376 C464 365 456 352 450 343 Q439 315 462 294 L465 255Z'];
 }else if(isNew()){
  paths=['M425 241Q394 264 431 308Q462 332 455 366Q474 342 452 311Q436 284 425 241Z','M593 232Q606 272 583 295L564 335Q566 312 572 280Z'];
 }else if(state.id==='archerM'||state.id==='rogueM'){
  paths=['M559 232Q595 253 594 294Q605 332 581 406Q597 430 567 481L558 445Q552 419 564 401Q553 370 559 352Q553 315 563 296L552 267Z'];
 }else if(state.id==='archerF'||state.id==='rogueF'){
  paths=['M438 244C460 263 462 316 448 348Q447 380 425 418L420 484L402 453L408 412Q407 374 422 352Q420 332 432 309Z','M548 239Q572 246 581 292L581 353L575 404Q587 438 566 490Q546 446 562 400L544 323Z'];
 }
 if(!paths.length)return;
 c.save();c.scale(k,k);const im=img(current().src).image;
 for(const str of paths){const path=new Path2D(str);c.save();c.shadowColor='#1008109c';c.shadowBlur=6;c.shadowOffsetY=4;c.fillStyle='#191119';c.fill(path);c.restore();c.save();c.clip(path);c.drawImage(im,0,0,1024,im.naturalHeight/k);c.restore()}
 c.restore()
}
// Pose-matched palm overlays. Coordinates on the 1024 px character canvas.
// Each second hand has an independent mirrored origin; preserve the actual pose.
const hfPos={
 warriorM1: [[40,590,1.04,1.03],[43,590,1.035,1.03]],
 original:  [[40,590,1.04,1.03],[43,590,1.035,1.03]],
 warriorM2: [[41,588,1,1],[48,590,1,1]],
 warriorF1: [[40,577,.995,.99],[47,576,.99,.99]],
 warriorF2: [[88,590,.964,.975],[91,591,.97,.975]],
 archerM: [[41,590,1,1],[44,592,1,1]],
 rogueM: [[41,590,1,1],[44,592,1,1]],
 archerF: [[95,596,.88,.87],[106,596,.88,.87]],
 rogueF: [[94,596,.88,.87],[104,596,.88,.87]],
 mageM: [[42,589,1,1.03],[46,591,1,1.03]],
 mageF1: [[91,573,.88,.83],[104,573,.88,.83]],
 mageF2: [[76,603,.91,.85],[87,600,.91,.85]],
 priestM: [[38,593,.99,.99],[43,596,.99,.99]],
 priestF: [[38,593,.99,.99],[65,597,.99,.99]],
 priestF2:[[52,583,.965,.96],[57,582,.965,.96]],
 bardM:[[211,656,1,1],[203,655,1,1]],
 bardM2:[[210,655,1,1],[204,655,1,1]],
 bardF:[[221,658,.93,.94],[222,657,.93,.94]]
};
// Approximate the local skin deformation with a multiquadric radial basis interpolator.
// Each pin is [reference x,y, view x,y]. The wrist is wider than the palm.
function hfField9(pins){
 const n=pins.length,m=n+3;
 const kernel=(x,y)=>Math.sqrt(x*x+y*y+.16);
 const A=Array.from({length:m},(_,i)=>new Float64Array(m+2));
 for(let i=0;i<n;i++){
   const [u,v,x,y]=pins[i];
   for(let j=0;j<n;j++)A[i][j]=kernel(x-pins[j][2],y-pins[j][3]);
   A[i][n]=A[n][i]=1;A[i][n+1]=A[n+1][i]=x;A[i][n+2]=A[n+2][i]=y;A[i][m]=u;A[i][m+1]=v;
 }
 for(let col=0;col<m;col++){
   let best=col;
   for(let i=col+1;i<m;i++)if(Math.abs(A[i][col])>Math.abs(A[best][col]))best=i;
   const pivot=A[best];A[best]=A[col];A[col]=pivot;
   const inv=1/pivot[col];
   for(let j=col;j<m+2;j++)pivot[j]*=inv;
   for(let i=0;i<m;i++)if(i!==col){
    const q=A[i][col];
    for(let j=col;j<m+2;j++)A[i][j]-=q*pivot[j];
   }
 }
 const pos=new Float64Array(2);
 return (x,y)=>{
  let u=A[n][m]+x*A[n+1][m]+y*A[n+2][m],v=A[n][m+1]+x*A[n+1][m+1]+y*A[n+2][m+1];
  for(let i=0;i<n;i++){const k=kernel(x-pins[i][2],y-pins[i][3]);u+=A[i][m]*k;v+=A[i][m+1]*k}
  pos[0]=u;pos[1]=v;return pos;
 };
}
const hfTextures9=new WeakMap();
function hfGlove9(c,t,texture,style){
 let table=hfTextures9.get(texture);if(!table)hfTextures9.set(texture,table=new Map());
 if(!table.has(style)){
  const narrow=style==='narrow',woman=style==='cloth',broad=style==='broad',mage=style==='maleMage';
  const field=hfField9([
    [108,197,46,woman?58:53],[145,211,59,woman?63:61],[223,254,85,80],[313,191,128,woman?50:57],
    [182,323,68,woman?99:102],[52,488,26,mage?154:157],[84,464,40,mage?143:148],[124,392,47,woman?123:mage?122:124],
    [210,410,80,132],[121,569,woman?45:47,mage?178:181],[149,552,woman?55:58,mage?168:171],
    [246,489,84,mage?150:158],[268,531,92,mage?162:170],[309,478,102,mage?150:157],
    [342,487,117,mage?157:160],[404,392,141,135],
    [462,289,160,104],[358,160,139,woman?51:58],[494,225,168,101],
    [392,71,broad?153:154,woman?21:broad?29:32],[493,47,180,32],[574,136,broad?212:208,broad?78:76],
    [280,320,108,106],[166,555,woman?62:64,mage?170:174]
  ]);
  const src=surf(627,627),dc=src.getContext('2d');dc.drawImage(texture,0,0);
  const rgb=dc.getImageData(0,0,627,627).data;
  const cv=surf(440,400),ctx=cv.getContext('2d'),o=ctx.createImageData(440,400);
  for(let y=0;y<400;y++)for(let x=0;x<440;x++){
   const uv=field(.5*x+.25,.5*y+.25),a=Math.floor(uv[0]),b=Math.floor(uv[1]);
   if(a<0||b<0||a>=627||b>=627)continue;
   const i=4*(a+b*627),j=4*(x+y*440);
   o.data[j]=rgb[i];o.data[j+1]=rgb[i+1];o.data[j+2]=rgb[i+2];o.data[j+3]=rgb[i+3];
  }
  ctx.putImageData(o,0,0);
  // Inside the fold of the ring finger and along the outer fingertip seams
  // a sliver of the original skin can remain visible, especially on pale hands.
  ctx.save();ctx.scale(2,2);ctx.globalCompositeOperation='destination-over';
  ctx.fillStyle=t.item.id==='old_gloves'?'#131627':'#201413';
  ctx.beginPath();ctx.moveTo(75,149);ctx.lineTo(90,130);ctx.lineTo(109,134);
  ctx.lineTo(99,mage?151:158);ctx.lineTo(76,mage?148:154);ctx.closePath();ctx.fill();
  if(mage||woman){
    ctx.beginPath();ctx.rect(35,140,49,54);ctx.clip();
    for(const [dx,dy] of [[-1.4,0],[.8,.4],[0,1.6]]){
     ctx.drawImage(cv,dx,dy,220,200);
    }
  }
  ctx.restore();table.set(style,cv)
 }
 c.drawImage(table.get(style),0,0,t.w,t.h);
}
function handFit(make){
 const id=variant(),k=current().m.w/1024;
 for(let i=0;i<2;i++){
  const key=i?'handR':'handL',kind=state.gear.gloves;
  const [x,y,w,h]=hfPos[id][i];
  if(kind==='grandmother_bracers'){
    const W=99*w,H=146*h;
    make('gloves',key,[(i?1024-x-.46*W:x-.54*W)*k,(y-.25*H)*k,W*k,H*k],{flip:!!i,angle:i?7:-7});
  }else if(kind){
    const style=id.startsWith('mageF')?'cloth':id==='mageM'?'maleMage':id.endsWith('F')?'narrow':id.startsWith('warrior')||id==='original'?'broad':'default';
    make('gloves',key,[(i?1024-x-220*w:x)*k,y*k,220*w*k,200*h*k],{flip:!!i,paint:(c,t,im)=>hfGlove9(c,t,im,style)});
  }
 }
}

function hfRing(c,t,source){
 const w=t.w,h=t.h,id=t.item.id;
 c.scale(w/20,h/16);const grad=c.createLinearGradient(0,0,20,0);
 const copper=id==='copper_ring',gem=id==='green_ring_agi';
 const stops=copper?['#45271d','#ba744c','#ffd095','#875335','#311c12']:['#392418','#ca9b4a','#fff5b8','#c68a3f','#52341c'];
 stops.forEach((s,i)=>grad.addColorStop([0,.25,.39,.8,1][i],s));c.fillStyle=grad;c.strokeStyle='#210f08';c.lineWidth=.9;
 const band=new Path2D('M0 5 Q10 9 20 5L20 12Q10 16 0 12Z');c.fill(band);c.stroke(band);
 if(gem||!copper){c.beginPath();c.arc(10,8,5.6,0,Math.PI*2);c.fill();c.stroke();c.fillStyle=gem?'#12de99':'#362823';c.beginPath();c.arc(10,8,3.7,0,Math.PI*2);c.fill();c.stroke();}
}

// Sized in each character's own drawing coordinates. Rotation uses the eye line
// as the pivot rather than the top of the rectangular card.
function headFit(make){
 const p=body(),id=variant(),a=state.gear,m=points();
 const k=current().m.w/1024,[x,y]=m,[,,hw,hh]=p.helmet;
 const tilt=({bardM:-9,bardF:-14,warriorF1:-3})[id]||0;
 const place=(w,h,fx,fy,angle,opt={})=>{
   const r=deg(angle),sx=(.5-fx)*w,sy=(.5-fy)*h;
   make('head','head',[x+sx*Math.cos(r)-sy*Math.sin(r)-w/2,y+sx*Math.sin(r)+sy*Math.cos(r)-h/2,w,h],{angle,...opt});
 };
 if(on('neck')){
   const armor=on('chest'),hood=on('head')&&a.head==='leather_hood';
   const female=id.includes('F'),wide=(female?.514:.557)*hw;
   const w=wide*(armor?1.08:1),h=hw*(armor?.759:.693);
   const center=m[0]*.31+(m[18]*.38+(m[2]+m[4])*.155);
   const top=Math.max(y+hw*(armor?.652:.604),p.neck[1]+(hood?34:10)*k);
   const cut={
     copper_amulet:[32,250,174,170],purple_amulet:[47,205,119,239],blue_amulet_int:[63,263,136,167]
   }[a.neck];
   make('neck','neck',[center-w/2,top,w,h],{cut,paint:neckPaint,color:false,shadow:false});
 }

 if(!on('head'))return;
 const hat=a.head;
 if(hat==='rusty_helmet'){
  // Shared texture, fitted in the hero's native drawing space. Registered at eye height.
  // eye midpoint, width at brows, crown rise, cheekguard length, roll, eye clearance, crown flare, jaw taper
  const helmFit93={
   warriorM1:[513,197,148,126,85,0,16,1.03,.91],
   warriorM2:[512,174,147,121,87,0,16,1.07,.92],
   warriorF1:[512,207,155,142,81,-2.4,16,1.12,.90],
   warriorF2:[509,211,154,131,77,0,16,1.12,.89],
   priestM:[511.5,192,153,128,91,0,16,1.06,.92],
   priestF:[511,196,154,125,83,0,16,1.09,.92],
   priestF2:[507,199,151,126,81,0,16,1.08,.90]
  };
  const [ex,ey,width,crown,chin,angle,brow,flare,taper]=helmFit93[state.id]||[x/k,y/k,hw/k,124,85,tilt,17,1,.95];
  const theta=deg(angle),dy=(chin-crown)*.5,w=width*k,h=(crown+chin)*k;
  const pos=[(ex-dy*Math.sin(theta))*k-w/2,(ey+dy*Math.cos(theta))*k-h/2,w,h];
  make('head','head',pos,{angle,paint(ctx,t,picture){
   const fw=picture.naturalWidth,fh=picture.naturalHeight,edge=Math.round((crown-brow)*k);
   const split=Math.round(295/634*fh),form=surf(fw,fh),cc=form.getContext('2d');
   const ease=v=>v<0?0:v>1?1:v*v*(3-2*v);
   // Round the upper arc to the hairline. Narrow only the lower plates, keeping the eye line fixed.
   for(let j=0;j<fh;j++){
    const v=j/fh,wide=Math.min((1+(flare-1)*(1-ease((v-.2)/.225))),1+.15*(1-ease((v-.21)/.146))+.032)+(taper-1)*ease((v-.49)/.3);
    const dest=fw*wide;
    cc.drawImage(picture,0,j,fw,1,(fw-dest)*.5, j,dest,1);
   }
   ctx.drawImage(form,0,0,fw,split,0,0,w,edge);
   const tip=Math.round(449/634*fh),end=Math.round(k*(crown+(state.id.includes('F')?27:31)));
   ctx.drawImage(form,0,split,fw,tip-split,0,edge,w,end-edge);
   ctx.drawImage(form,0,tip,fw,fh-tip,0,end,w,h-end);
  }});
 }else if(hat==='leather_hood'){
  const w=hw*1.254,h=w*.661;
  place(w,h,.456,1.145,id.includes('F')?-3:2);
 }else if(hat==='linen_hat'){
  const w=hw*1.541,h=w*.686;
  place(w,h,.505,1.057,tilt-5);
 }else{
  const w=hw*1.48,h=w*.632;
  place(w,h,.484,1.047,tilt-4);
 }
}
function neckPaint(c,t,im){
 const [u,v,sw,sh]=t.cut,{w,h}=t;
 const copper=t.item.id==='copper_amulet',purple=t.item.id==='purple_amulet';
 const pw=w*(copper?.324:.275),ph=pw*sh/sw;
 const px=(w-pw)/2,py=h-ph;
 c.save();
 c.lineJoin='round';c.lineCap='round';
 const y=py+(copper?.07:.042)*ph;
 // Necklace has two short arcs disappearing behind the neck, not a loop around the head.
 c.beginPath();c.moveTo(0,0);c.bezierCurveTo(.079*w,.277*y,.26*w,.879*y,.5*w,y);
 c.bezierCurveTo(.74*w,.879*y,.921*w,.277*y,w,0);
 c.shadowOffsetY=w*.015;c.shadowBlur=w*.017;c.shadowColor='rgba(12,3,9,.71)';
 c.lineWidth=w*.029;c.strokeStyle='#2b1914';c.stroke();c.shadowColor='transparent';
 c.lineWidth=w*.011;
 const tone=c.createLinearGradient(0,0,w,0);
 const bronze=copper?'#cb9260':purple?'#dfb27c':'#e7ba80';
 for(const [n,col] of [[0,'#553a29'],[.18,bronze],[.43,'#956134'],[.63,bronze],[.89,'#845731'],[1,'#422815']])tone.addColorStop(n,col);
 c.strokeStyle=tone;c.stroke();
 c.shadowColor='rgba(23,8,12,.87)';c.shadowOffsetY=w*.025;c.shadowBlur=w*.031;
 c.drawImage(im,u,v,sw,sh,px,py,pw,ph);
 c.restore();
}
function headMask(c){
 c.save(); c.globalCompositeOperation='source-over';
 headBacking(c,img(current().src).image);
 c.restore();
}
// A hood or helm presses the crown of the hair inwards. Blend back into the
// original scene above the crown and on both sides. Leave all facial features intact.
const crownPatches=new Map();
function headBacking(c,source){
 if(!on('head'))return;
 const key=state.gear.head,id=variant(),wide=key!=='rusty_helmet';
 const shift=state.adjust[id+'|'+key+'|head'];
 if(shift&&(Math.abs(shift.x)>14||Math.abs(shift.y)>14||Math.abs(shift.a)>12||shift.w<88||shift.h<88))return;
 const cacheID=id+'-'+(wide?'brim':'helm');
 if(!crownPatches.has(cacheID)){
   const m=points(),x=m[0],y=m[1],k=current().m.w/1024;
   const cx=x-Math.round((id==='bardM'?11:id==='bardF'?18:0)*k);
   const crown=current().m.y,depth=y-crown;
   const top=Math.max(0,Math.floor(crown-.53*depth)),bottom=Math.round(y-.22*depth);
   const side=Math.ceil(body().helmet[2]*.523),edge=Math.round(side*1.5),L=cx-edge;
   const patch=document.createElement('canvas');patch.width=edge*2;patch.height=bottom-top;
   const p=patch.getContext('2d');
   const tuck=depth*(wide?.435:.192);
   for(let row=0;row<patch.height;row++){
     const line=row+top+.5;
     const sy=line<crown+tuck?top+(line-top)*(crown-top)/(crown+tuck-top):
       crown+(line-crown-tuck)*(bottom-crown)/(bottom-crown-tuck);
     const u=Math.min(1,(sy-top)/(crown-top),(bottom-sy)/(bottom-crown));
     const squeeze=(wide?.37:.275)*side*u;
     const slice=(a,b,start,width)=>p.drawImage(source,a,sy-.5,b,1,start,row,width,1);
     const left=Math.round(edge-side+squeeze),mid=patch.width-left*2;
     slice(L,edge-side,0,left);slice(cx-side,side*2,left,mid);slice(cx+side,edge-side,left+mid,left);
   }
   crownPatches.set(cacheID,{patch,L,top});
 }
 const {patch,L,top}=crownPatches.get(cacheID);
 if(isNew())c.clearRect(L,top,patch.width,patch.height);
 c.drawImage(patch,L,top);
}

// The shaft and foot have separate landmarks. X values in this table are
// screen coordinates measured on 1024-wide cards, including toe endpoints.
// [rimY, calfX, calfWidth, ankleY, ankleX, ankleWidth, outerToeX, heelX, floorY].
const bootLandmarks={
  warriorM1:[[1007,370,134,1302,344,86,230,388,1454],[1008,641,133,1301,672,85,775,630,1464]],
  original:[[1007,370,134,1302,344,86,230,388,1454],[1008,641,133,1301,672,85,775,630,1464]],
  warriorM2:[[1013,366,121,1296,343,78,230,381,1440],[1015,646,123,1296,673,77,772,635,1450]],
  warriorF1:[[970,376,118,1298,344,76,234,384,1440],[970,648,121,1300,689,75,760,656,1461]],
  warriorF2:[[972,393,110,1295,364,74,282,399,1449],[973,639,115,1294,665,74,738,628,1457]],
  bardM:[[1073,386,114,1312,366,69,259,405,1446],[1073,647,114,1316,674,70,758,641,1461]],
  bardF:[[1070,387,110,1305,373,70,262,409,1452],[1072,649,117,1306,680,72,758,654,1461]],
  archerM:[[986,385,116,1288,352,78,238,393,1443],[986,643,114,1290,682,76,762,646,1465]],
  archerF:[[971,388,101,1265,358,68,265,394,1405],[979,632,108,1269,669,68,734,641,1430]],
  mageM:[[1100,385,103,1310,373,68,255,410,1442],[1100,659,103,1310,682,66,763,648,1462]],
  mageF1:[[1083,477,70,1290,483,50,433,517,1405],[1092,544,77,1305,521,51,457,547,1446]],
  priestM:[[1131,369,100,1301,357,83,247,397,1434],[1131,663,99,1301,673,81,775,635,1434]],
  priestF2:[[1180,351,68,1334,331,65,257,368,1466],[1079,609,92,1338,644,64,716,610,1466]],
  priestF:[[1170,352,70,1310,343,68,249,379,1431],[1082,640,94,1308,661,66,734,637,1455]]
};
function bootPair(){
 const id=variant(),key=({bardM2:'bardM',mageF2:'mageF1',rogueF:'archerF',rogueM:'archerM'})[id]||id;
 return bootLandmarks[key].map(a=>a.map((n,i)=>id==='mageF2'&&[0,3,8].includes(i)?n+30:n))
}
// Two mirrored halves in each item. Lift the recessed portion of the opening
// behind the leg before fitting the cuff, shaft, instep, heel and toe box.
const bootStyles9={
 leather_boots:[116,89,'M243 0H438L434 98 Q424 117 333 126 Q259 133 243 119Z'],
 pawnshop_winklepickers:[553,65,'M675 0H931L925 77 C915 102 772 124 737 154 Q722 157 717 172 Q694 150 677 142Z'],
 iron_boots:[584,798,'M712 760H930L916 810 C895 838 818 867 769 878 Q736 871 718 854Z'],
 worn_shoes:[82,1122,'M266 1070H430L422 1133 C421 1154 370 1180 345 1201 Q316 1181 273 1177Z']
};
function footFit(make){
 if(!on('feet')||!kItem('feet'))return;
 const shoe=state.gear.feet,steel=shoe==='iron_boots',low=shoe==='worn_shoes',bard=shoe==='pawnshop_winklepickers';
 const unit=current().m.w/1024;
 const pair=bootPair(),crossed=state.id.startsWith('mageF');
 for(let i=0;i<2;i++){
  const [rim,calf,cw,ankle,joint,jw,toe,heel,floor]=pair[i];
  const top=low?ankle-15:rim-(bard?24:steel&&state.id.startsWith('warrior')?20:0),facing=i&&!crossed;
  const left=Math.min(toe,heel,joint-jw/2,calf-cw/2)-36;
  const right=Math.max(toe,heel,joint+jw/2,calf+cw/2)+36;
  const x=Math.round(left*unit),y=Math.round(top*unit),w=Math.round(right*unit)-x,h=Math.round((floor+10)*unit)-y;
  const paint=(c,t,pic)=>{
    const local=p=>facing?right-p:p-left;
    const toeX=local(toe),heelX=local(heel),ankleX=local(joint),calfX=local(calf);
    const sw=pic.naturalWidth/2,sh=pic.naturalHeight;
    const [ox,oy,edge]=bootStyles9[shoe],src=surf(sw,sh),sc=src.getContext('2d');
    sc.drawImage(pic,0,0,sw,sh,0,0,sw,sh);
    sc.globalCompositeOperation='destination-out';sc.translate(-ox,-oy);sc.fill(new Path2D(edge));
    const size=right-left,height=floor-top+10;
    const dst=surf(size*2,height*2),g=dst.getContext('2d');
    const rows=[],blend=(a,b,s)=>a+(b-a)*s;
    const row=(sy,sl,sr,ty,tl,tr)=>rows.push([sy-oy,sl-ox,sr-ox,ty-top,tl,tr]);
    const shaft=(sy,sl,sr,p,v,drift=0)=>{const cx=calfX+(ankleX-calfX)*p+drift,wr=v/2;row(sy,sl,sr,top+(ankle-top)*p,cx-wr,cx+wr)};
    const sole=(sy,sl,sr,p,amount,amountR,margin=4)=>{
      const L=blend(ankleX-jw/2,toeX,amount)-margin;
      const R=blend(ankleX+jw/2,heelX,amountR)+margin;
      row(sy,sl,sr,ankle+(floor-ankle)*p,L,R);
    };
    if(steel){
      shaft(798,715,923,0,cw+13);
      shaft(902,722,910,.24,cw+17,2);
      shaft(966,733,897,.43,cw+12+(i&&state.id==="warriorM1"?8:0),3+(i&&state.id==="warriorM1"?4:0));
      shaft(1025,741,889,.62,blend(cw,jw,.47)+6+(state.id==="priestM"?11:0),state.id==="priestM"?5:1);
      shaft(1100,747,891,.86,jw+10+(state.id==="priestM"?8:0),state.id==="priestM"?4:0);
      shaft(1158,737,902,1,jw+15);
      sole(1200,727,902,.15,.035,.13,7);
      sole(1250,704,914,.34,.23,.52,6);
      sole(1299,654,911,.55,.59,.87,5);
      sole(1350,610,908,.74,.96,1,6);
      sole(1400,595,903,.93,1,1,7);
      sole(1426,594,902,1.053,1,1,6);
    }else if(bard){
      shaft(65,674,924,0,cw+7);
      shaft(154,685,938,.20,cw+9);
      shaft(215,691,932,.36,cw+18,4);
      shaft(278,723,902,.54,blend(cw,jw,.15)+12,6);
      shaft(370,734,882,.76,jw+6);
      shaft(451,744,888,.94,jw+8);
      shaft(484,742,892,1,jw+11);
      sole(537,725,905,.21,.10,.55,6);
      sole(590,699,914,.41,.37,.76,6);
      sole(640,660,906,.59,.71,1,5);
      sole(675,576,899,.72,1.11,1,8);
      sole(702,562,895,.85,1.13,1,8);
      sole(739,563,894,1.065,1.10,1,7);
    }else if(!low){
      shaft(89,245,433,0,cw+8);
      shaft(142,242,434,.135,cw+5);
      shaft(229,242,432,.31,cw+14,3);
      shaft(279,249,418,.44,blend(cw,jw,.26)+11,5);
      shaft(360,260,397,.64,blend(cw,jw,.64)+5);
      shaft(448,256,386,.86,jw+5);
      shaft(502,248,395,1,jw+12);
      sole(552,240,400,.19,.12,.4,5);
      sole(599,211,407,.4,.39,.89,6);
      sole(640,165,409,.57,.74,1,5);
      sole(681,134,408,.72,.98,1,6);
      sole(708,127,404,.85,1,1,7);
      sole(744,127,405,1.057,1,1,7);
    }else{
      row(1122,285,424,top,ankleX-jw*.53,ankleX+jw*.56);
      sole(1182,271,426,.135,.01,.12,5);
      sole(1220,249,439,.28,.18,.44,5);
      sole(1262,214,447,.43,.39,.70,5);
      sole(1304,162,447,.58,.70,1,6);
      sole(1354,97,445,.78,1,1,7);
      sole(1387,92,444,.94,1,1,7);
      sole(1412,92,445,1.07,1,1,7);
    }
    let idx=0;g.imageSmoothingEnabled=true;
    for(let yy=0;yy<height*2;yy++){
      const targetY=(yy+.5)/2;
      while(idx+2<rows.length&&rows[idx+1][3]<targetY)idx++;
      const a=rows[idx],b=rows[idx+1],s=(targetY-a[3])/(b[3]-a[3]);
      const mix=(j)=>{
       const am=rows[Math.max(0,idx-1)],bp=rows[Math.min(rows.length-1,idx+2)];
       const span=b[3]-a[3];
       const before=(b[j]-am[j])*span/(b[3]-am[3]);
       const after=(bp[j]-a[j])*span/(bp[3]-a[3]);
       return blend(a[j],b[j],s*s*(3-2*s))+s*(1-s)*((1-s)*before-s*after);
      };
      const sl=mix(1),sr=mix(2),l=mix(4),r=mix(5),sy=mix(0);
      const sx=2*(r-l)/(sr-sl),dx=2*l-sl*sx;
      const dh=Math.max(.45,.5*(b[0]-a[0])/(b[3]-a[3]));
      g.drawImage(src,0,sy-dh*.5,sw,dh,dx,yy,sw*sx,1);
    }
    // The right foot faces further towards the viewer on most cards.
    // Lower the rear edge of the sole without stretching the instep.
    const depth=crossed&&i?20:!facing?0:state.id.startsWith('priestM')?3:state.id.startsWith('warriorM')?4:steel?10:low?14:bard?21:24;
    let result=dst;
    if(depth){
      result=surf(dst.width,dst.height);
      const out=result.getContext('2d'),Y=2*(ankle-top),H=result.height-Y;
      out.drawImage(dst,0,0,result.width,Y,0,0,result.width,Y);
      for(let xx=0;xx<result.width;xx++){
        const u=Math.max(0,Math.min(1,(xx*.5-toeX)/(heelX-toeX)*1.8-(crossed?.52:.59)));
        out.drawImage(dst,xx,Y,1,H,xx,Y,1,H+2*depth*u*u*(3-2*u));
      }
    }
    c.save();
    if(crossed&&i===0){
     const d=state.id==='mageF2'?31:0;
     c.beginPath();c.moveTo(0,0);c.lineTo(498-left,0);
     c.bezierCurveTo(494-left,1322+d-top,485-left,1344+d-top,481-left,1362+d-top);
     c.lineTo(482-left,t.h);c.lineTo(0,t.h);c.closePath();c.clip();
    }
    if(state.id==='priestF2'&&i===0&&top<1411){
     c.beginPath();c.moveTo(0,1397-top);c.lineTo(292-left,1397-top);c.lineTo(301-left,1358-top);
     c.bezierCurveTo(314-left,1365-top,375-left,1396-top,422-left,1412-top);
     c.lineTo(t.w,1411-top);c.lineTo(t.w,t.h);c.lineTo(0,t.h);c.closePath();c.clip();
    }
    if(state.id==='priestF'&&i===0&&top<1240){
     c.beginPath();c.moveTo(0,1237-top);
     c.bezierCurveTo(264-left,1232-top,345-left,1274-top,379-left,1257-top);
     c.lineTo(t.w,1235-top);c.lineTo(t.w,t.h);c.lineTo(0,t.h);c.closePath();c.clip();
    }
    if(facing){c.translate(t.w,0);c.scale(-1,1)}
    if(steel)c.filter="brightness(112%) saturate(112%)";
    c.drawImage(result,0,0,t.w,t.h);
    c.restore();
  };
  make('feet',i?'footR':'footL',[x,y,w,h],{paint});
 }
}

function footMask(c){
 if(!on('feet')||!isNew())return;
 const y=({iron_boots:1133,pawnshop_winklepickers:1135,leather_boots:1154,worn_shoes:1416})[state.gear.feet];
 if(!y)return;
 c.fillRect(200,y,251,1540-y);c.fillRect(568,y,251,1540-y);
}

// The artwork is rotated around its hand landmark. The local layer only spans the
// occupied pixels, so the surrounding card stays at its original scale.
const propAnchors={"hunting_knife":[177,0.682,0.261,-37,-9,-3],"daddy_old_lute":[353,0.551,0.313,-23,-12,-7],"dead_bards_lute":[371,0.678,0.312,-20,-12,-7],"dried_frog":[178,0.594,0.105,-4,-38,-42],"stick_staff":[725,0.498,0.53,-8,-10,0],"ambrosia_wand":[274,0.492,0.785,-10,-10,-2],"torch":[325,0.486,0.717,10,-11,-1],"wooden_shield":[315,0.5,0.452,6,-2,8],"long_bow":[727,0.8,0.5,-5,-11,-2],"short_bow":[535,0.739,0.471,-8,-10,-1],"rusty_dagger":[240,0.5,0.818,-10,-11,-8],"rusty_dagger_off":[231,0.5,0.33,10,-11,1],"rusty_axe":[338,0.305,0.714,-10,-12,-2],"rusty_double_hands_axe":[401,0.5,0.698,-8,-11,-2],"rusty_sword":[481,0.5,0.853,-9,-11,-5],"faceted_club":[374,0.551,0.755,-10,-11,0]};
const propBounds=new Map();
function propGeometry(item){
 const id=item.id;
 if(propBounds.has(id))return propBounds.get(id);
 const [h,u,v,degrees]=propAnchors[id], [x,y,X,Y]=item.box;
 const w=(X-x)*h/(Y-y)*(id==="stick_staff"?.87:1),a=deg(degrees),cs=Math.cos(a),sn=Math.sin(a);
 let l=Infinity,r=-Infinity,b=-Infinity,t=Infinity;
 const accept=(dx,dy)=>{
   const px=dx*cs-dy*sn,py=dx*sn+dy*cs;
   l=Math.min(l,px);r=Math.max(r,px);b=Math.max(b,py);t=Math.min(t,py);
 };
 // Scan once per icon. Ignore transparent atlas corners at rotated bounds.
 const im=img(item.src).image;
 if(im.complete&&im.naturalWidth){
  const cv=document.createElement('canvas');cv.width=X-x;cv.height=Y-y;
  const c=cv.getContext('2d',{willReadFrequently:true});c.drawImage(im,x,y,X-x,Y-y,0,0,X-x,Y-y);
  const px=c.getImageData(0,0,cv.width,cv.height).data;
  for(let iy=0;iy<cv.height;iy++){
   const line=iy*cv.width;
   let min=0,max=cv.width-1;
   while(min<cv.width&&px[4*(line+min)+3]<15)min++;
   if(min===cv.width)continue;
   while(max>min&&px[4*(line+max)+3]<15)max--;
   for(const ix of [min,max+1])accept(w*(ix/cv.width-u),h*(iy/cv.height-v));
  }
  cv.width=cv.height=1;
 }else for(const ix of [0,1])for(const iy of [0,1])accept((ix-u)*w,(iy-v)*h);
 const result={l:l-2,t:t-2,width:r-l+4,height:b-t+4,a,w,h,u,v};
 if(im.complete&&im.naturalWidth)propBounds.set(id,result);
 return result;
}
// Occlusions are drawn in local, mirrored 1024-wide palm coordinates.
// Only the thumb sits in front of the held sprite.
function gloveMaskFit9(side){
 return state.adjust[[variant(),state.gear.gloves,side?'handR':'handL'].join('|')]||null;
}
function fingers9(path,id,side){
 if(on('gloves')&&state.gear.gloves!=='grandmother_bracers'&&typeof hfField9==='function'){
  const [x,y,w,h]=hfPos[variant()][side],m=points(),X=side?1024-m[16]:m[14],Y=m[side?17:15];
  const g=gloveMaskFit9(side)||empty(),sign=side?-1:1;
  let d=new DOMMatrix().translate(x+110*w-X+sign*g.x,y+100*h-Y+g.y).rotate(sign*g.a).scale(w*g.w/100,h*g.h/100).translate(-110,-100);
  const fabric=id.startsWith('mageF'),thumb=fabric?
   'M46 56 C51 42 68 51 82 52 Q125 34 138 59 C164 94 113 114 86 79 Q43 76 46 56Z':
   'M46 54 Q48 42 65 49 L82 54 Q122 45 133 61 Q147 89 122 93 Q102 96 85 79 C73 73 45 77 46 54Z';
  function add(contour,mat){
    if(g.corners||g.edges){
      const q=quad5(194,166,g.corners);
      contour=contour.replace(/(\d+) (\d+)/g,(_,a,b)=>{
       const [u,v]=map94(194,166,q,g.edges,+a-24,+b-19);return (u+24)+' '+(v+19)
      });
    }
    path.addPath(new Path2D(contour),mat)
  }
  add(thumb,d);return;
 }
 const thumb={
  broad:'M-60 -52 Q-59 -57 -51 -54 Q-40 -51 -31 -53 Q-22 -51 -12 -53 C-2 -52 17 -51 22 -38 Q29 -21 14 -15 Q-9 -10 -19 -32 Q-22 -38 -37 -37 Q-56 -36 -60 -48Z',
  bard:'M-69 -48 Q-67 -54 -60 -51 Q-51 -48 -43 -50 Q-27 -46 -17 -49 Q10 -50 19 -35 Q27 -21 10 -13 Q-11 -7 -26 -28 Q-30 -34 -41 -32 Q-68 -30 -69 -48Z',
  bardF:'M-67 -39 Q-65 -43 -55 -40 Q-43 -41 -34 -39 Q-18 -41 -10 -39 C12 -38 18 -25 10 -13 Q-5 3 -26 -17 Q-31 -26 -39 -26 Q-65 -24 -67 -36Z',
  mageF:'M-56 -32 Q-53 -35 -42 -34 Q-25 -37 -15 -39 Q3 -42 15 -38 C24 -31 21 -16 7 -12 Q-4 -6 -18 -19 Q-22 -24 -34 -22 Q-54 -20 -56 -30Z',
  slim:'M-56 -41 Q-53 -45 -45 -42 Q-28 -42 -18 -43 Q7 -46 17 -33 C25 -20 11 -8 -6 -11 Q-13 -12 -19 -25 Q-22 -30 -33 -29 Q-54 -28 -56 -41Z',
  cleric:'M-48 -51 Q-47 -56 -38 -53 L-20 -52 Q5 -55 23 -44 Q34 -32 24 -21 Q12 -11 -2 -21 Q-5 -25 -9 -32 Q-13 -37 -31 -37 Q-46 -38 -48 -48Z'
 };
 // Local shifts compensate for highlights on the upper edge of the hand.
 const [style,tx,ty]=({
  bardM:['bard',0,side?3:0],bardM2:['bard',1,side?3:0],
  bardF:['bardF',side?-3:0,0],
  mageF1:['mageF',0,0],mageF2:['mageF',side?2:4,side?-6:-4],
  archerF:['slim',0,0],rogueF:['slim',0,0],
  priestF2:['cleric',side?-8:0,side?-2:0],
  priestM:['broad',side?0:2,side?5:2],priestF:['broad',2,side?3:0],
  mageM:['broad',1,side?1:-1],
  warriorM1:['broad',0,side?0:-1],warriorM2:['broad',0,side?-1:-2],
  warriorF1:['broad',0,side?-3:-1],warriorF2:['broad',side?-3:0,2]
 })[id]||['broad',side?1:-1,side?0:-1];
 path.addPath(new Path2D(thumb[style]),{e:tx,f:ty});
}

function propFit(make){
 const m=points(),k=current().m.w/1024;
 const handScale=(isNew()?1.012:state.id==='warriorF1'?1:state.id.startsWith('mageF')?.89:state.id.includes('F')?.924:1)*k;
 for(const side of [0,1]){
  const slot=side?'offhand':'mainhand',item=kItem(slot);
  if(!on(slot)||!item||!propAnchors[item.id])continue;
  const dir=side?-1:1,X=m[14+side*2],Y=m[15+side*2];
  const g=propGeometry(item),[,,,,dx,dy]=propAnchors[item.id],factor=handScale;
  const ox=X+dir*dx*factor,oy=Y+dy*factor+(item.id==="dried_frog"&&state.id.startsWith("mage")?5*k:0);
  const reflected=item.slot!==slot;
  make(slot,slot,[ox+(reflected?-g.l-g.width:g.l)*factor,oy+g.t*factor,g.width*factor,g.height*factor],{
   palm6:[ox,oy],
   fingerCut6(c){
    c.translate(X,Y);c.scale(k*dir,k);
    // Occlude the texture with only the upper thumb already
    // on the portrait. Paths stay fixed in card space when an item is nudged.
    if(item.id!=='wooden_shield'){
     const path=new Path2D();
     path.rect(-3200,-3200,6400,6400);
     if(item.id==='dried_frog'){
       // Only the rear half of the loop passes behind the thumb.
       const xx=-38*factor/k;
       const yy=(oy-Y)/k;path.moveTo(xx,yy-6);path.lineTo(xx-13,yy-5);path.lineTo(xx-13,yy+6);path.lineTo(xx,yy+7);path.closePath();
     }else{
      fingers9(path,state.id,side);
     }
     c.clip(path,'evenodd');
    }
   },
   paint(c,t,im){
    c.save();if(reflected){c.translate(t.w,0);c.scale(-1,1)}
    c.translate(-g.l*factor,-g.t*factor);c.scale(factor,factor);
    c.rotate(g.a);c.translate(-g.u*g.w,-g.v*g.h);
    c.shadowBlur=4*k;c.shadowOffsetX=1*k;c.shadowOffsetY=2*k;c.shadowColor='rgba(20,10,16,.66)';
    c.filter=isNew()?'brightness(.86) saturate(.87)':'brightness(.76) saturate(.88)';
    c.drawImage(im,...t.cut,0,0,g.w,g.h);
    c.restore();
   }
  });
 }
}

function parts(){
 
 const store=[];
 function make(slot,key,pos,o={}){
  if(!on(slot)||!kItem(slot))return;
  const item=kItem(slot),[x,y,w,h]=pos,[l,u,R,B]=item.box;
  store.push({slot,key,item,x,y,w,h,src:item.src,cut:[l,u,R-l,B-u],angle:0,flip:false,...o});
 }
 function fallback(...names){for(const p of priorParts())if(names.includes(p.slot))store.push(p)}

 if(typeof footFit==='function')footFit(make);else fallback('feet');
 if(typeof bodyFit==='function')bodyFit(make);else fallback('chest','belt');
 if(typeof headFit==='function')headFit(make);else fallback('neck','head');
 if(typeof handFit==='function')handFit(make);else fallback('gloves','rings');
 if(typeof propFit==='function')propFit(make);else fallback('mainhand','offhand');
 return store;
}
const fittedCache=new Map();
function surf(w,h){
 const el=document.createElement('canvas');el.width=Math.max(1,Math.ceil(w));el.height=Math.max(1,Math.ceil(h));return el
}
function renderPart(t){
 const k=[variant(),state.prior?'v3':'v4',t.tailored?JSON.stringify(t.warp.pins):'',t.item.id,t.key,t.x,t.y,t.w,t.h,state.gear.chest,on('chest'),state.gear.belt,on('belt'),on('gloves'),state.gear.gloves,on('feet'),state.gear.feet].join('|');
 if(fittedCache.has(k))return fittedCache.get(k);if(t.tailored){for(const [key,v] of fittedCache)if(key.startsWith(variant()+'|v4|[')){fittedCache.delete(key);v.width=1;}}
 const img0=img(t.src).image;
 const render=surf(t.w,t.h),c=render.getContext('2d',{willReadFrequently:true});
 c.imageSmoothingQuality='high';c.save();
 if(t.paint)t.paint(c,t,img0);
 else c.drawImage(img0,...t.cut,0,0,t.w,t.h);
 c.restore();
 if(t.color!==false&&!t.slot.endsWith("hand"))gradePart(c,t,render.width,render.height);
 if(fittedCache.size>=56){const key=fittedCache.keys().next().value;const old=fittedCache.get(key);old.width=1;fittedCache.delete(key)}
 fittedCache.set(k,render);return render;
}
function gradePart(c,t,w,h){
 const buf=c.getImageData(0,0,w,h),d=buf.data;
 const iron=t.item.cls==='warrior'||/iron_|rusty_|plated/.test(t.item.id);
 const light=isNew()?1:state.id.startsWith('priest')?1.02:state.id.startsWith('mage')?.98:state.id==='rogueM'?.77:state.id.startsWith('bard')?.88:.91;
 const fullW=current().m.w;
 const accent=(t.slot==='head'&&t.item.id!=='rusty_helmet')||t.slot==='belt',sat=accent?.88:(iron?.61:.74),bright=t.item.id==='rusty_helmet'?(state.id.startsWith('priest')?.82:.78):accent?(state.id.startsWith('priest')?1.02:state.id.startsWith('bard')?.948:.92):light*(iron?.76:.87);
 const dim=state.id.startsWith('mage')&&!isNew();
 const edgeGlow=t.slot==='chest'||t.slot==='head'||t.slot==='feet'||t.slot==='gloves';
 const fiery=state.id.startsWith('bard')||isNew();const centerLit=['belt','chest'].includes(t.slot),warm0=dim?-.3:state.id.startsWith('bard')?1.25:isNew()?1:.45;
 for(let y=0;y<h;y++)for(let x=0,i=y*w*4;x<w;x++,i+=4){
  if(!d[i+3])continue;
  const l=.25*d[i]+.65*d[i+1]+.1*d[i+2],a=Math.min(1,l/100);
  const u=(t.x+x)/fullW,s=(x+.5)/w;
  const ang=1.005-.15*(u-.42)-(centerLit?.1*(2*s-1)*(2*s-1):0);
  const gain=bright*ang*(.94+.115*a)*(t.slot==='feet'&&iron?.888:1);
  const g0=l*(1-sat);
  const warm=warm0;
  const glint=l>150?a*Math.pow((l-150)/105,2.2):0;
  d[i]=Math.max(0,(g0+sat*d[i])*gain*(1.01+warm*.065)+glint*23);
  d[i+1]=Math.max(0,(g0+sat*d[i+1])*gain*.978+glint*11);
  d[i+2]=Math.max(0,(g0+sat*d[i+2])*gain*(.999-warm*.07)+4+glint*8);
  if(edgeGlow&&fiery){
   const j=(x<3||y<3)?0:buf.data[i-4*w*3-8];
   const outer=(x<2||y<3||buf.data[i-4*w*3-8+3]<42)&&s<.75;
   const amount=outer?Math.max(0,.82-u)*a*.90:0;
   d[i]+=amount*155; d[i+1]+=amount*86;d[i+2]+=amount*27;
  }
 }
 c.putImageData(buf,0,0);
}
function layer(c,t,debug=false){
 if(debug)return;
 const {w,h,cx,cy,angle}=shape(t);
 const raw=renderPart(t),out=transform5(t,raw,c.canvas===canvas&&/^(corner|edge)/.test(drag?.type||'')),render=out.el;
 if(c.canvas===canvas)liveRows5.push({t,raw,out,inverse:local5(t,raw).inverse()});
 if(t.slot==='chest'&&!state.prior){
  if(t.item.id==='leather_jacket')leatherBefore4(c,t);
  if(t.item.id===maleArmor||t.item.id===femaleArmor)plateBefore4(c,t);
  if(t.tailored&&typeof fabricBefore4==='function')fabricBefore4(c,t,render);
 }
 c.save();c.translate(cx,cy);c.rotate(angle);if(t.flip)c.scale(-1,1);
 if(t.shadow!==false){
  const k=current().m.w/1024;
  c.shadowColor='rgba(17,8,12,0.74)';c.shadowOffsetY=2.7*k;c.shadowOffsetX=1.6*k;c.shadowBlur=3.6*k;
 }
 drawTexture5(c,t,raw,out);
 c.restore();if(t.slot==='chest'){
  if(!state.prior&&t.item.id==='leather_jacket')leatherAfter4(c,t);
  else if((t.tailored||(!state.prior&&state.id.startsWith('priest')))&&typeof fabricFront4==='function')fabricFront4(c,t);
  else hairInFront(c)
 }
 if(!state.prior)metalForeground9(c,t);
}
function under(c,source,show){
 
 c.save();c.drawImage(source,0,0);
 
 if(show&&isNew()){
  for(const fn of [typeof footMask==='function'?footMask:null,typeof handMask==='function'?handMask:null,typeof headMask==='function'?headMask:null,typeof bodyMask==='function'?bodyMask:null]){
   if(fn){c.save();c.globalCompositeOperation='destination-out';c.fillStyle='#000';fn(c);c.restore()}
  }
 }
 c.restore();
}

// Keep the reference resolution. Compute padding from unmodified layers so that moving
// an item in the editor never moves the whole view.
function frameOf(pp,m){
 let lx=0,rx=m.w,ty=0,by=m.h;
 for(const t of pp){
   const a=deg(t.angle),ca=Math.abs(Math.cos(a)),sa=Math.abs(Math.sin(a));
   const dx=(t.w*ca+t.h*sa)*.5+5,dy=(t.w*sa+t.h*ca)*.5+5;
   const x=t.x+t.w/2,y=t.y+t.h/2;
   lx=Math.min(lx,x-dx);rx=Math.max(rx,x+dx);ty=Math.min(ty,y-dy);by=Math.max(by,y+dy);
 }
 const z=Math.min(m.w/(rx-lx),m.h/(by-ty));
 return {z,x:(m.w-(rx+lx)*z)/2,y:(m.h-(by+ty)*z)/2};
}
function backdrop(c,source,m,v){
 if(isNew()||v.z===1)return;
 const L=v.x/v.z,T=v.y/v.z,R=m.w/v.z-m.w-L,B=m.h/v.z-m.h-T;
 const bands=(a,n,b)=>[[0,20,-a,a],[0,n,0,n],[n-20,20,n,b]];
 for(const [u,sw,x,w] of bands(L,m.w,R))for(const [t,sh,y,h] of bands(T,m.h,B)){
   if(w<=0||h<=0||w===m.w&&h===m.h)continue;
   c.drawImage(source,u,t,sw,sh,x-.6,y-.6,w+1.2,h+1.2);
 }
}
// The original 2:3 reference remains the coordinate system. Anchor it once inside
// the taller client viewport. Never reframe the character when a layer toggles.
function edge8(c,source,m,pad){
 if(isNew()||pad<=0)return;
 const top=Math.max(2,Math.min(pad,Math.floor((m.y||32)*.78)));
 const floor=Math.max(2,Math.min(pad,Math.floor((m.h-m.bottom)*.84)));
 c.save();
 c.drawImage(source,0,0,m.w,top,0,-pad,m.w,pad+top);
 c.drawImage(source,0,m.h-floor,m.w,floor,0,m.h-floor,m.w,pad+floor+1);
 const blend=c.createLinearGradient(0,-pad,0,m.h+pad);
 blend.addColorStop(0,'rgba(12,8,16,.48)');blend.addColorStop(.08,'rgba(16,9,17,0)');
 blend.addColorStop(.91,'rgba(16,9,17,0)');blend.addColorStop(1,'rgba(12,8,16,.65)');
 c.fillStyle=blend;c.fillRect(0,-pad,m.w,m.h+2*pad+1);c.restore()
}
function scene(surface,helper=true,asCard8=surface===canvas){
 if(helper&&state.prior){
   const backup=state.adjust;state.adjust={};state.prior=false;
   try{return scene(surface,helper,asCard8)}finally{state.prior=true;state.adjust=backup}
 }
 const r=current(),m=r.m;
 const pp=parts(),height8=asCard8?Math.round(m.w*5/3):m.h,pad8=Math.round((height8-m.h)/2),view=asCard8?{z:1,x:0,y:pad8}:frameOf(pp,m);
 if(surface.width!==m.w||surface.height!==height8){surface.width=m.w;surface.height=height8}
 const c=surface.getContext('2d');c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,m.w,height8);c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
 c.save();
 if(helper&&state.zoom){
   const z=2.05;
   c.translate(m.w/2+state.view[0],height8/2+state.view[1]);c.scale(z,z);c.translate(-m.w/2,-height8/2);
 }
 const show=!(helper&&(state.bare||holdBare));
 c.translate(view.x,view.y);c.scale(view.z,view.z);
 if(surface===canvas){liveRows5=[];liveCamera5=c.getTransform()}
 if(!asCard8)backdrop(c,img(r.src).image,m,view);
 under(c,img(r.src).image,show);if(asCard8)edge8(c,img(r.src).image,m,pad8);
 if(show)for(const t of pp)layer(c,t);
 if(helper&&state.grid)markPose(c);
 if(surface===canvas)drawGuides5();
 c.restore();return view;
}
const roles=[
 ['warrior','Воин',['warriorM1','warriorM2','warriorF1','warriorF2']],
 ['bard','Бард',['bardM','bardM2','bardF']],
 ['mage','Маг',['mageM','mageF1','mageF2']],
 ['priest','Жрец',['priestM','priestF','priestF2']],
 ['rogue','Разбойник',['rogueM','rogueF']],
 ['archer','Охотник',['archerM','archerF']]
];
const kitLabels={warrior:'Латы',mage:'Ткань',archer:'Кожа',bard:'Наряд барда'};
const roleOf=id=>roles.find(r=>r[2].includes(id));
const allowedSets=id=>{const role=roleOf(id)[0];return role==='priest'?['warrior','mage']:[role==='rogue'?'archer':role]};
var GEAR_FOLDERS = {
    warrior: ['warrior'],
    archer:  ['archer'],
    mage:    ['mage'],
    
    priest:  ['mage', 'priest'],
    bard:    ['bard']
};

function equipmentKind(item) {
    if (!item) return '';
    if (item.equipmentKind) return item.equipmentKind;
    var s=String(item.icon || '').toLowerCase();
    if (/hunt(?:ing)?_knife/.test(s)) return 'tool_knife';
    if (/dagger|knife/.test(s)) return 'dagger';
    if (/shield/.test(s)) return 'shield';
    if (/crossbow|bow/.test(s)) return 'bow';
    if (/staff/.test(s)) return 'staff';
    if (/wand/.test(s)) return 'wand';
    if (/sword|axe|mace/.test(s)) return 'weapon';
    if (/lute/.test(s) || (item.slot==='mainhand' && (item.classes || []).indexOf('bard')>=0)) return 'instrument';
    if (item.isLight) return 'tool';
    if (item.slot==='offhand' && (/frog/.test(s) || (item.classes || []).some(function(c){return c==='mage'||c==='priest';}))) return 'focus';
    return '';
}
function canEquip(item, cls, slot) {
    if (!item) return false;
    if (cls==='rogue') cls='archer';
    var kind=equipmentKind(item),handSlot=slot==='mainhand'||slot==='offhand';
    if (slot) {
        var type=slot.indexOf('magic')===0?'magic':/^relic[12]$/.test(slot)?'relic':slot==='ring2'?'ring':slot;
        
        var flexibleHand=handSlot && (kind==='dagger'||kind==='tool_knife');
        if(item.slot!==type && !(slot==='offhand' && item.slot==='mainhand' && !item.isTwoHanded) && !flexibleHand)return false;
    }

    
    if (item.type === 'consumable' || item.type === 'quest') return true;
    if (item.slot === 'ring' || item.slot === 'amulet' || item.slot === 'relic') return true;

    if (item.slot==='mainhand' || item.slot==='offhand') {
        var kinds={warrior:['weapon','shield'],archer:['dagger','bow','tool_knife'],
            mage:['staff','wand','focus'],priest:['weapon','staff','wand','shield','focus'],bard:['instrument']};
        
        if (kind==='tool_knife') return !slot || (cls==='archer' && handSlot);
        if (kind==='tool') return !slot || slot==='offhand' || (cls==='archer' && slot==='mainhand');
        
        if (cls==='priest' && item.isTwoHanded && kind!=='staff') return false;
        if (kind && (kinds[cls] || []).indexOf(kind)<0) return false;
        if (slot==='offhand' && cls==='priest' && ['shield','focus'].indexOf(kind)<0)return false;
        if (slot==='offhand' && item.slot==='mainhand' && !((cls==='archer' && kind==='dagger') || (cls==='warrior' && kind==='weapon')))return false;
        if (kind) return true;
    }

    
    if (item.slot === 'magic') {
        if (item.subtype === 'utility') return cls === 'warrior';   
        if (item.subtype === 'heal')    return cls === 'priest';
        if (item.subtype === 'buff' || item.subtype === 'debuff') return cls === 'bard';
        return cls === 'mage' || cls === 'priest';                  
    }

    
    var folders = GEAR_FOLDERS[cls] || [];
    if (!item.classes) return false;
    if (item.classes.indexOf('all') !== -1) return true;
    if (cls==='priest' && ['head','chest','belt','gloves','feet'].includes(item.slot)
        && item.classes.includes('warrior')) return true;
    return folders.some(function (f) { return item.classes.indexOf(f) !== -1; });
}
// HF40.1. Two independent outfits for the priest, with the same slot permissions.
const handSlots6=['mainhand','offhand'],jewels7=['ring','ring2','amulet'];
const slotOnly=k=>jewels7.includes(k);
const wearOrder=['head','chest','gloves','belt','feet',...handSlots6];
const slotName7=k=>({rings:'ring',neck:'amulet'})[k]||k;
const gameId7=k=>({copper_ring:'copper_ring_atk',copper_amulet:'copper_amulet_def',rusty_plate_armor_man:'chainmail',rusty_plate_armor_chainmail_woman:'chainmail'})[k]||k;
const graphic7=(g,id=state.id)=>!id.includes('F')?g:g?.id==='chainmail'?{...g,...bundle.female7}:g?.id==='leather_jacket'?{...g,...bundle.leatherF9}:g;
const accepts7=(g,id,slot)=>!!g&&Object.hasOwn(groups,slot)&&canEquip(g,roleOf(id)[0],slot)&&canEquip(g,roleOf(id)[0]);
const allowed=(g,id,kit)=>!!g&&accepts7(g,id,g.slot);
const allowedItems=(id=state.id,kit=state.set)=>gear.filter(g=>allowed(g,id,kit)).map(g=>graphic7(g,id));
const garments=(id,kit)=>allowedItems(id,kit).filter(g=>baseSlots.includes(g.slot)&&g.cls===kit);
const choices7=(slot,id=state.id)=>gear.filter(g=>accepts7(g,id,slot)).map(g=>graphic7(g,id));
const outfitName7=()=>state.id.startsWith('priest')&&baseSlots.some(k=>on(k)&&kItem(k)?.cls!==state.set)?'Своя сборка':kitLabels[state.set];
const ensure=ok=>{if(!ok)throw new Error('invalid wardrobe record')};
const isObj=v=>v&&typeof v==='object'&&!Array.isArray(v);
// Ordered TL, TR, BR, BL in the unrotated source canvas. The Jacobian of a
// bilinear patch varies linearly, so four corner tests cover its entire area.
function quadOK5(w,h,q){
 if(!(w>0&&h>0)||!Array.isArray(q)||q.length!==4||q.some(p=>!Array.isArray(p)||p.length!==2||!Number.isFinite(p[0])||!Number.isFinite(p[1])))return false;
 const area=w*h;
 let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
 for(let i=0;i<4;i++){
  const [x,y]=q[i],b=q[(i+1)&3],d=q[(i+3)&3],bx=b[0]-x,by=b[1]-y,dx=d[0]-x,dy=d[1]-y;
  if(bx*dy-by*dx<area*.095 || bx*bx+by*by<.0225*(i%2?h*h:w*w))return false;
  x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
 }
 return x0>=-2*w&&y0>=-2*h&&x1<=3*w&&y1<=3*h&&(x1-x0)*(y1-y0)<=Math.max(4*area,32768);
}
function pointWarp5(w,h,q,x,y){
 if(!q)return [x,y];
 const u=x/w,v=y/h,a=(1-u)*(1-v),b=u*(1-v),c=u*v,d=(1-u)*v;
 return [q[0][0]*a+q[1][0]*b+q[2][0]*c+q[3][0]*d,q[0][1]*a+q[1][1]*b+q[2][1]*c+q[3][1]*d];
}
function unwarp5(w,h,q,x,y){
 if(!q)return [x,y];
 // r = u H + v V + uv G. The positive-Jacobian root avoids seam splits.
 const [A,B,C,D]=q,hx=B[0]-A[0],hy=B[1]-A[1],vx=D[0]-A[0],vy=D[1]-A[1],
       gx=C[0]-D[0]-hx,gy=C[1]-D[1]-hy,rx=x-A[0],ry=y-A[1],
       det=hx*vy-hy*vx,a=gx*vy-gy*vx,b=det-gx*ry+gy*rx,f=hx*ry-hy*rx,
       s=Math.sqrt(b*b+4*a*f),v=b>=0?2*f/(b+s):(s-b)/(2*a),
       u=(rx*vy-ry*vx)/(det+a*v);
 return [u*w,v*h];
}
// One deformation field shared by the editor, cloth pins, occlusions and runtime.
// Local offsets for thirds in clockwise pairs, then the four independent midpoints.
const n94=30;
const edgeBasis94=t=>t<0||t>2?0:t<1?t*(1+t*(1-t)):(2-t)*(2-t)*(2*t-1);
function side94(e,s,t,i){
 const p=e[2*s][i],r=e[2*s+1][i],m=e[8+s][i];
 return p*edgeBasis94(t*3)+r*edgeBasis94(3-3*t)+4*t*(1-t)*m
}
function bend94(e,u,v,i){
 u=Math.min(1,Math.max(0,u));v=Math.min(1,Math.max(0,v));
 return (1-v)*side94(e,0,u,i)+v*side94(e,2,1-u,i)+u*side94(e,1,v,i)+(1-u)*side94(e,3,1-v,i)
}
function map94(w,h,q,e,x,y){
 const p=pointWarp5(w,h,q,x,y);
 if(e){p[0]+=w*bend94(e,x/w,y/h,0);p[1]+=h*bend94(e,x/w,y/h,1)}
 return p
}
function back94(w,h,q,e,x,y){
 const p=unwarp5(w,h,q,x,y);
 if(!e)return p;
 let [a,b]=p.every(Number.isFinite)?p:[x,y];
 for(let i=0;i<10;i++){
  const [u,v]=map94(w,h,q,e,a,b),dx=x-u,dy=y-v;
  if(Math.abs(dx)+Math.abs(dy)<.00001)break;
  const [r,s]=map94(w,h,q,e,a+.01,b),[t,z]=map94(w,h,q,e,a,b+.01);
  const det=(r-u)*(z-v)-(t-u)*(s-v);
  if(Math.abs(det)<1e-9)break;
  a+=.01*(dx*(z-v)-dy*(t-u))/det;
  b+=.01*(dy*(r-u)-dx*(s-v))/det;
 }
 return [a,b]
}
function grid94(w,h,q,e){
 const n=n94,S=n+1,points=new Float64Array(2*S*S);
 let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
 for(let j=0,k=0;j<=n;j++)for(let i=0;i<=n;i++,k+=2){
  const [x,y]=map94(w,h,q,e,i/n*w,j/n*h);
  points[k]=x;points[k+1]=y;
  if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y
 }
 return {points,x0:Math.floor(x0),y0:Math.floor(y0),x1:Math.ceil(x1),y1:Math.ceil(y1)}
}
function valid94(c,e){
 if(!validCorners5(c))return false;
 if(e===undefined)return true;
 if(!Array.isArray(e)||e.length!==12||!e.every(v=>Array.isArray(v)&&v.length===2&&v.every(n=>Number.isFinite(n)&&Math.abs(n)<=1)))return false;
 const {points:p,x0,y0,x1,y1}=grid94(1024,1024,quad5(1024,1024,c),e);
 if((x1-x0)*(y1-y0)>4.02*1024*1024)return false;
 const n=n94,stride=2*(n+1),min=.038*1024*1024/(n*n);
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const a=j*stride+i*2,b=a+2,d=a+stride,r=d+2;
  const hx=p[b]-p[a],hy=p[b+1]-p[a+1],vx=p[d]-p[a],vy=p[d+1]-p[a+1],
        sx=p[r]-p[d],sy=p[r+1]-p[d+1],tx=p[r]-p[b],ty=p[r+1]-p[b+1];
  if(hx*vy-hy*vx<min||hx*ty-hy*tx<min||sx*vy-sy*vx<min||sx*ty-sy*tx<min)return false;
 }
 // Prevent the edge from crossing itself at extreme tangential displacements.
 const border=[];
 for(let i=0;i<n;i++)border.push(i*2);
 for(let i=0;i<n;i++)border.push(i*stride+n*2);
 for(let i=n;i>0;i--)border.push(n*stride+i*2);
 for(let i=n;i>0;i--)border.push(i*stride);
 const side=(a,b,c)=>(p[b]-p[a])*(p[c+1]-p[a+1])-(p[b+1]-p[a+1])*(p[c]-p[a]);
 const count=border.length;
 for(let i=0;i<count;i++)for(let j=i+2;j<count;j++){
  if(!i&&j===count-1)continue;
  const a=border[i],b=border[(i+1)%count],c=border[j],d=border[(j+1)%count];
  if(side(a,b,c)*side(a,b,d)<0&&side(c,d,a)*side(c,d,b)<0)return false;
 }
 return true
}
const memo94=new WeakMap();
function gridWarp94(src,q,e){
 const w=src.width,h=src.height,sig=q.join('|')+';'+e.join('|');
 let m=memo94.get(src);
 if(!m||m.w!==w||m.h!==h){
  const d=src.getContext('2d').getImageData(-1,-1,w+2,h+2).data;
  const el=surf(1,1),ctx=el.getContext('2d');
  m={w,h,d,el,ctx};memo94.set(src,m)
 }
 if(m.sig===sig)return m.last;
 const {el,d,ctx}=m,{points:p,x0,x1,y0,y1}=grid94(w,h,q,e);
 const W=x1-x0,H=y1-y0,n=n94,S=2*(n+1),du=w/n,dv=h/n;
 if(W<=0||H<=0||W*H>Math.max(50000,w*h*5))return {el:src,x:0,y:0,w,h};
 if(el.width!==W)el.width=W;if(el.height!==H)el.height=H;
 const out=ctx.createImageData(W,H),o=out.data,stride=(w+2)*4;
 // Each subpatch is inverted on the destination pixel grid. Shared vertices
 // and half-open scanlines avoid seams on partially transparent artwork.
 for(let gy=0;gy<n;gy++)for(let ix=0;ix<n;ix++){
  const A=gy*S+ix*2,B=A+2,D=A+S,C=D+2;
  const ax=p[A],ay=p[A+1],hx=p[B]-ax,hy=p[B+1]-ay,vx=p[D]-ax,vy=p[D+1]-ay,
        gx=p[C]-p[D]-hx,gyy=p[C+1]-p[D+1]-hy,det=hx*vy-hy*vx,a=gx*vy-gyy*vx;
  const start=Math.max(0,Math.ceil(Math.min(ay,p[B+1],p[C+1],p[D+1])-y0-.5)),
        end=Math.min(H,Math.ceil(Math.max(ay,p[B+1],p[C+1],p[D+1])-y0-.5));
  for(let row=start;row<end;row++){
   const py=y0+row+.5,ry=py-ay;
   let lo=Infinity,hi=-Infinity;
   for(let k=0;k<4;k++){
    const l=k===0?A:k===1?B:k===2?C:D,r=k===0?B:k===1?C:k===2?D:A;
    if((p[l+1]>py)===(p[r+1]>py))continue;
    const cross=p[l]+(py-p[l+1])*(p[r]-p[l])/(p[r+1]-p[l+1])-x0;
    lo=Math.min(lo,cross);hi=Math.max(hi,cross);
   }
   if(hi<lo)continue;
   const left=Math.max(0,Math.ceil(lo-.5)),right=Math.min(W,Math.ceil(hi-.5));
   const rx=x0+left+.5-ax;
   let b=det-gx*ry+gyy*rx,f=hx*ry-hy*rx,g=rx*vy-ry*vx;
   for(let x=left,i=(row*W+left)*4;x<right;x++,i+=4,b+=gyy,f-=hy,g+=vy){
    const s=Math.sqrt(Math.max(0,b*b+4*a*f)),v=b>=0?2*f/(b+s):(s-b)/(2*a),u=g/(det+a*v);
    const px=(ix+u)*du+.5,sy=(gy+v)*dv+.5,xi=px|0,yi=sy|0,j=yi*stride+xi*4,k=j+stride;
    const A0=d[j+3],A1=d[j+7],A2=d[k+3],A3=d[k+7];
    if(!(A0|A1|A2|A3))continue;
    const tx=px-xi,ty=sy-yi,p0=(1-tx)*(1-ty)*A0,p1=tx*(1-ty)*A1,p2=(1-tx)*ty*A2,p3=tx*ty*A3;
    const alpha=p0+p1+p2+p3;if(alpha<.5)continue;
    const r=1/alpha;
    o[i]=(p0*d[j]+p1*d[j+4]+p2*d[k]+p3*d[k+4])*r;
    o[i+1]=(p0*d[j+1]+p1*d[j+5]+p2*d[k+1]+p3*d[k+5])*r;
    o[i+2]=(p0*d[j+2]+p1*d[j+6]+p2*d[k+2]+p3*d[k+6])*r;
    o[i+3]=alpha
   }
  }
 }
 ctx.putImageData(out,0,0);m.sig=sig;
 return m.last={el,x:x0,y:y0,w:W,h:H}
}

const warpMemo5=new WeakMap(),warpDraft5=new WeakMap();
function warpSurface5(src,q,preview=false,edges){
 const w=src.width,h=src.height;
 if(!quadOK5(w,h,q))return {el:src,x:0,y:0,w,h};
 const [A,B,C,D]=q,ax=A[0],ay=A[1],hx=B[0]-ax,hy=B[1]-ay,vx=D[0]-ax,vy=D[1]-ay,
       gx=C[0]-D[0]-hx,gy=C[1]-D[1]-hy;
 if(!edges&&!gx&&!gy&&!hy&&!vx&&hx===w&&vy===h)return {el:src,x:ax,y:ay,w,h};
 // Optional interactive proxy. Always use full resolution for exports.
 if(preview&&w*h>150000&&w>=4&&h>=4){
  let p=warpDraft5.get(src);
  if(!p||p.width!==Math.ceil(w/2)||p.height!==Math.ceil(h/2)){
   p=document.createElement('canvas');p.width=Math.ceil(w/2);p.height=Math.ceil(h/2);
   const c=p.getContext('2d',{willReadFrequently:true});c.imageSmoothingQuality='medium';c.drawImage(src,0,0,p.width,p.height);
   warpDraft5.set(src,p)
  }
  const sx=p.width/w,sy=p.height/h,r=warpSurface5(p,q.map(([x,y])=>[x*sx,y*sy]),false,edges);
  return {el:r.el,x:r.x/sx,y:r.y/sy,w:r.w/sx,h:r.h/sy}
 }
 if(edges)return gridWarp94(src,q,edges);
 const sig=q.join('|');let m=warpMemo5.get(src);
 if(!m||m.w!==w||m.h!==h){
  // getImageData supplies transparent guard pixels outside the image.
  const d=src.getContext('2d').getImageData(-1,-1,w+2,h+2).data;
  const el=document.createElement('canvas'),ctx=el.getContext('2d');
  m={w,h,d,el,ctx};warpMemo5.set(src,m);
 }
 if(m.sig===sig)return m.last;
 const {el,ctx,d}=m,x0=Math.floor(Math.min(ax,B[0],C[0],D[0])),y0=Math.floor(Math.min(ay,B[1],C[1],D[1])),
       W=Math.ceil(Math.max(ax,B[0],C[0],D[0]))-x0,H=Math.ceil(Math.max(ay,B[1],C[1],D[1]))-y0;
 if(el.width!==W)el.width=W;if(el.height!==H)el.height=H;
 const out=ctx.createImageData(W,H),o=out.data,stride=(w+2)*4,det=hx*vy-hy*vx,a=gx*vy-gy*vx;
 // Intersect each scanline with the convex quad. One continuous inverse is
 // used across the entire surface, including all four edges and the centre.
 for(let row=0;row<H;row++){
  const py=y0+row+.5,ry=py-ay;
  let lo=Infinity,hi=-Infinity;
  for(let j=0;j<4;j++){
   const p=q[j],r=q[(j+1)&3];
   if((p[1]>py)===(r[1]>py))continue;
   const x=p[0]+(py-p[1])*(r[0]-p[0])/(r[1]-p[1])-x0;
   if(x<lo)lo=x;if(x>hi)hi=x;
  }
  if(hi<lo)continue;
  const left=Math.max(0,Math.ceil(lo-.5)),right=Math.min(W,Math.ceil(hi-.5));
  let rx=x0+left+.5-ax,b=det-gx*ry+gy*rx,f=hx*ry-hy*rx,g=rx*vy-ry*vx;
  for(let x=left,i=(row*W+left)*4;x<right;x++,i+=4,b+=gy,f-=hy,g+=vy){
   const s=Math.sqrt(b*b+4*a*f),v=b>=0?2*f/(b+s):(s-b)/(2*a),u=g/(det+a*v);
   // Pixel centres lie at half integers. Interpolate in premultiplied alpha
   // to retain fine outlines and avoid coloured fringes around cutouts.
   const px=u*w+.5,sy=v*h+.5,ix=px|0,iy=sy|0,j=iy*stride+ix*4,k=j+stride;
   const A0=d[j+3],A1=d[j+7],A2=d[k+3],A3=d[k+7];
   if(!(A0|A1|A2|A3))continue;
   const tx=px-ix,ty=sy-iy,p0=(1-tx)*(1-ty)*A0,p1=tx*(1-ty)*A1,p2=(1-tx)*ty*A2,p3=tx*ty*A3;
   const alpha=p0+p1+p2+p3;if(alpha<.5)continue;
   const r=1/alpha;
   o[i]=(p0*d[j]+p1*d[j+4]+p2*d[k]+p3*d[k+4])*r;
   o[i+1]=(p0*d[j+1]+p1*d[j+5]+p2*d[k+1]+p3*d[k+5])*r;
   o[i+2]=(p0*d[j+2]+p1*d[j+6]+p2*d[k+2]+p3*d[k+6])*r;
   o[i+3]=alpha;
  }
 }
 ctx.putImageData(out,0,0);
 m.sig=sig;return m.last={el,x:x0,y:y0,w:W,h:H};
}

// Local displacement is a fraction of the occupied width and height. All transforms
// below use source-image axes, so a mirrored glove stays mirrored on export.
const unitQuad5=[[0,0],[1,0],[1,1],[0,1]];
const copy5=q=>JSON.parse(JSON.stringify(q));
const point5=(m,p)=>[m.a*p[0]+m.c*p[1]+m.e,m.b*p[0]+m.d*p[1]+m.f];
const quad5=(w,h,d)=>unitQuad5.map(([x,y],i)=>[(x+(d?.[i][0]||0))*w,(y+(d?.[i][1]||0))*h]);
const validCorners5=cs=>cs===undefined||Array.isArray(cs)&&cs.length===4&&cs.every(p=>Array.isArray(p)&&p.length===2&&p.every(f=>Number.isFinite(f)&&Math.abs(f)<=1.25))&&quadOK5(1024,1024,quad5(1024,1024,cs));
const boundsMemo5=new WeakMap(),trimMemo5=new WeakMap(),cutMemo5=new WeakMap();
let liveRows5=[],liveCamera5=null;
function bounds5(src){
 let b=boundsMemo5.get(src);if(b)return b;
 const w=src.width,h=src.height,px=src.getContext('2d').getImageData(0,0,w,h).data;
 let x0=w,x1=-1,y0=h,y1=-1;
 for(let y=0;y<h;y++){
   let l=0,r=w-1,k=4*y*w+3;
   while(l<w&&px[k+4*l]<6)l++;
   if(l===w)continue;
   while(r>l&&px[k+4*r]<6)r--;
   x0=Math.min(x0,l);x1=Math.max(x1,r);y0=Math.min(y0,y);y1=y;
 }
 if(x0>x1||y0>y1){x0=y0=0;x1=w-1;y1=h-1}
 x0=Math.max(0,x0-1);y0=Math.max(0,y0-1);
 b={x:x0,y:y0,w:Math.min(x1+2,w)-x0,h:Math.min(y1+2,h)-y0};boundsMemo5.set(src,b);return b
}
function crop5(src,b){
 const key=[b.x,b.y,b.w,b.h].join('/');
 let hit=trimMemo5.get(src);if(hit?.key===key)return hit.canvas;
 const cv=surf(b.w,b.h);
 cv.getContext('2d',{willReadFrequently:true}).drawImage(src,-b.x,-b.y);
 trimMemo5.set(src,{key,canvas:cv});return cv
}
function local5(t,src){
 const p=shape(t);
 return new DOMMatrix().translate(p.cx,p.cy).rotate(p.angle*180/Math.PI).scale((t.flip?-1:1)*p.w/src.width,p.h/src.height).translate(-src.width*.5,-src.height*.5)
}
function sample5(src,q,preview,edges){
 const r=warpSurface5(src,q,preview,edges);
 if(r.el.width===r.w&&r.el.height===r.h)return r;
 const el=surf(Math.ceil(r.w),Math.ceil(r.h));
 el.getContext('2d').drawImage(r.el,0,0,r.w,r.h);return {...r,el}
}
const fingerMemo6=new WeakMap();
function transform5(t,raw,preview=false){
 const out=deform6(t,raw,preview);
 if(!t.fingerCut6||t.item.id==='wooden_shield')return out;
 const sig=JSON.stringify([shape(t),adjust(t).corners,adjust(t).edges,preview,gloveMaskFit9(t.slot==='offhand')]);
 const prev=fingerMemo6.get(raw);if(prev&&sig===prev.sig)return prev.result;
 const el=surf(out.el.width,out.el.height),c=el.getContext('2d',{willReadFrequently:true}),m=local5(t,raw).inverse();
 c.save();c.translate(-out.x,-out.y);c.transform(m.a,m.b,m.c,m.d,m.e,m.f);
 t.fingerCut6(c);c.resetTransform();c.drawImage(out.el,0,0);c.restore();
 const result={...out,el};fingerMemo6.set(raw,{sig,result});return result;
}
function deform6(t,raw,preview=false){
 const {corners:d,edges}=adjust(t);
 if(!d&&!edges)return {el:t.tailored?openCuffs4(t,raw):raw,x:0,y:0};
 const b=bounds5(raw),q=quad5(b.w,b.h,d),R=sample5(crop5(raw,b),q,preview,edges),x=b.x+R.x,y=b.y+R.y;
 const pocket=t.tailored?cavities4.get(raw):null;
 if(!pocket)return {el:R.el,x,y};
 // Deform the lining first. The arm mask then cuts through it in portrait space,
 // so moving a robe does not transfer the arm to a different part of the portrait.
 const sig=JSON.stringify([shape(t),q,edges,!!preview]);
 const old=cutMemo5.get(raw);if(old?.sig===sig)return old.out;
 const inner=sample5(crop5(pocket,b),q,preview,edges);
 const el=surf(R.el.width,R.el.height),ctx=el.getContext('2d');
 const m=local5(t,raw).inverse();
 ctx.translate(-x,-y);ctx.transform(m.a,m.b,m.c,m.d,m.e,m.f);
 for(const contour of t.warp.cuffs)ctx.fill(new Path2D(contour));
 ctx.resetTransform();ctx.globalCompositeOperation='destination-in';ctx.drawImage(inner.el,inner.x-R.x,inner.y-R.y);
 ctx.globalCompositeOperation='source-out';ctx.drawImage(R.el,0,0);
 const out={el,x,y};cutMemo5.set(raw,{sig,out});return out;
}
function drawTexture5(c,t,raw,out=transform5(t,raw)){
 const {w,h}=shape(t),sx=w/raw.width,sy=h/raw.height;
 c.drawImage(out.el,out.x*sx-w/2,out.y*sy-h/2,out.el.width*sx,out.el.height*sy)
}
function zoneBox5(zone){
 const s=seams4[state.id],n=zone==='collar',i=zone==='sleeveL'?12:16;
 return {x:n?s[0]:s[i],y:n?s[1]+50:s[i+1],w:n?s[18]*2+47:165,h:n?134:154};
}
function zonePin5(zone,x,y,cx,cy,q){
 const box=zoneBox5(zone),u=clamp((x-cx)/box.w+.5,0,1),v=clamp((y-cy)/box.h+.5,0,1);
 const [dx,dy]=map94(1,1,q.corners||[[0,0],[0,0],[0,0],[0,0]],q.edges,u,v);
 return [(x-cx+dx*box.w)*q.w*.01,(y-cy+dy*box.h)*q.h*.01];
}

 const requests=new WeakMap(),mounted=new WeakMap(),mappings=bundle.map8;
 function resolve8(o={}){
  if(o.id)return Object.hasOwn(settings,o.id)?o.id:null;
  const key=(o.race||'drow')+'_'+(o.isRogue?'rogue':o.cls)+'_'+o.gender+'_v'+(Number(o.portrait)||1);
  return ids.find(id=>mappings[id].fitKey===key)||null;
 }
 function snapshot8(o={}){
  const id=resolve8(o);if(!id)return null;
  const profile=settings[id];
  const kit=o.kit||(roleOf(id)[0]==='priest'&&o.slots?.chest&&profile.sets[profile.selected].gear.chest!==o.slots.chest?(o.slots.chest==='chainmail'?'warrior':'mage'):profile.selected);
  const pr=profile.sets[kit];if(!pr||!allowedSets(id).includes(kit))return null;
  const slots=o.slots===undefined?pr.gear:(o.slots||{});
  const wearing={},hidden=o.hidden||{},enabled=[];
  for(const k of wearOrder){
   const v=slots[k];
   if(!v)continue;
   if(!Object.hasOwn(items,v)||!accepts7(items[v],id,k))return null;
   wearing[k]=v;
   if(o.slots===undefined&&!pr.active.includes(k))continue;
   if(hidden[k]||hidden[{gloves:'trink',chest:'body',mainhand:'weapon',offhand:'weapon'}[k]])continue;
   enabled.push(k)
  }
  if(items[wearing.mainhand]?.isTwoHanded&&wearing.offhand)return null;
  const adjust=o.kit||o.slots===undefined?pr.adjust:Object.assign({},...Object.values(profile.sets).map(s=>s.adjust),pr.adjust);
  return {id,set:kit,gear:wearing,active:enabled,adjust,old:o.old??model.old,prior:false,heights:model.heights,bare:false,zoom:false,grid:false};
 }
 async function run8(target,o,only){
  const snap=snapshot8(o),token={};requests.set(target,token);
  if(!snap)return false;
  const deps=new Set([snap.id==='warriorM1'&&snap.old?orig.card.src:cards[snap.id+'-front'].src]);
  for(const k of snap.active)deps.add(graphic7(items[snap.gear[k]],snap.id).src);
  if(snap.active.includes('chest')&&['old_robe','old_gypsy_shirt'].includes(snap.gear.chest))deps.add(atlas4);
  if(snap.active.some(k=>items[snap.gear[k]].cls==='warrior')){deps.add(bundle.kit);deps.add(bundle.gloves)}
  await Promise.all([...deps].filter(Boolean).map(src=>img(src).ready));
  if(requests.get(target)!==token)return false;
  Object.assign(state,snap);
  const more=parts().flatMap(t=>t.tailored?[t.src,t.item.src]:[t.src]);
  await Promise.all([...new Set(more)].map(src=>img(src).ready));
  if(requests.get(target)!==token)return false;
  Object.assign(state,snap);
  if(only){
   const m=current().m;target.width=m.w;target.height=Math.round(m.w*5/3);
   const ctx=target.getContext('2d');ctx.imageSmoothingQuality='high';
   ctx.translate(0,Math.round((target.height-m.h)/2));
   const layers=parts().filter(t=>t.slot===only);
   for(const t of layers)layer(ctx,t);
   return !!layers.length;
  }
  scene(target,false,o.card!==false);return true
 }
 function detach8(doll){
  const old=mounted.get(doll);if(!old)return;
  mounted.delete(doll);requests.delete(old.surface);old.surface.remove();
  doll.classList.remove('gv-dressed8')
 }
 function install8(){
  if(document.getElementById('gv-fit-style8'))return;
  const el=document.createElement('style');el.id='gv-fit-style8';
  el.textContent='.gv-dressed8 .doll-face > .gv-surface8{position:absolute;inset:0;z-index:1;width:100%;height:100%;object-fit:cover;pointer-events:none}.gv-dressed8 .doll-face > :is(#hero-img,.s-head,.s-chest,.s-feet,.s-gloves,.s-belt,.s-mainhand,.s-offhand,.no-art){visibility:hidden!important;pointer-events:none!important}';
  document.head.append(el)
 }
 async function attach8(doll,o){
  const face=doll.querySelector('.doll-face');if(!face)throw Error('Missing .doll-face');
  const snap=snapshot8(o);if(!snap){detach8(doll);return false}
  const key=JSON.stringify([snap.id,snap.set,snap.gear,snap.active,snap.old]);
  let rec=mounted.get(doll);
  if(rec&&rec.key===key&&rec.surface.parentNode===face)return rec.ready;
  install8();
  if(!rec){const surface=surf(1,1);surface.className='gv-surface8';surface.hidden=true;face.prepend(surface);rec={surface};mounted.set(doll,rec)}
  else if(rec.surface.parentNode!==face)face.prepend(rec.surface);
  doll.classList.remove('gv-dressed8');rec.surface.hidden=true;
  const currentToken={};rec.latest=currentToken;rec.key=key;
  rec.ready=run8(rec.surface,{...o,card:true}).then(ok=>{
   if(rec.latest!==currentToken||mounted.get(doll)!==rec)return false;
   if(!ok){detach8(doll);return false}
   rec.surface.hidden=false;doll.classList.add('gv-dressed8');return true;
  }).catch(e=>{if(rec.latest===currentToken&&mounted.get(doll)===rec)detach8(doll);throw e});
  return rec.ready
 }
 return {resolve:resolve8,draw:(target,o={})=>run8(target,o),drawLayer:(target,k,o={})=>run8(target,o,k),attach:attach8,detach:detach8}
}};

(function(api,script){
 'use strict';
 const fromScript=script?.src ? new URL('../',script.src).href : null;
 api.load=async function(root,options={}){
  const base=new URL(root||fromScript||window.GITHUB_URL||'./',document.baseURI);
  if(!base.pathname.endsWith('/'))base.pathname+='/';
  const url=new URL('baza/wardrobe.json',base);
  let db;
  try{
   if(url.protocol==='file:')throw Error('Embedded data');
   const res=await fetch(url.href,{cache:'no-cache',credentials:'omit',signal:typeof AbortSignal!=='undefined'&&AbortSignal.timeout?AbortSignal.timeout(5000):undefined});
  if(!res.ok)throw Error('wardrobe.json HTTP '+res.status);
  db=await res.json();
  if(db.wardrobeRevision!=='9.8-axe190-webp'||!db.bundle?.cards||!db.profiles)throw Error('Unsupported wardrobe revision');
  }catch(e){
    db={"version":9,"helmetRevision":4,"rig":{"version":1,"view":"front","side":"anatomical","coordinates":"sourcePx","origin":"topLeft","y":"down","names":["eyes","shoulderR","shoulderL","elbowR","elbowL","wristR","wristL","palmR","palmL","waist","kneeR","kneeL","ankleR","ankleL"],"byLayerKey":{"head":["eyes"],"chest":["waist","shoulderR","shoulderL","elbowR","elbowL"],"belt":["waist","shoulderR","shoulderL"],"footL":["ankleR","kneeR"],"footR":["ankleL","kneeL"],"handL":["palmR","wristR"],"handR":["palmL","wristL"],"mainhand":["palmR","wristR"],"offhand":["palmL","wristL"]},"poseField":"templates.pose","stride":2,"unitAngle":"radians"},"bundle":{"roster":{"priestM":{"title":"Жрец","type":"men","stem":"priest_male_drow_base_2","back":927,"walk":983},"mageM":{"title":"Маг","type":"men","stem":"mage_male_drow_base_3","back":927,"walk":983},"archerM":{"title":"Лучник","type":"men","stem":"archer_male_drow_base_1","back":927,"walk":983},"rogueM":{"title":"Разбойник","type":"men","stem":"rogue_male_drow_base_1","back":927,"walk":983},"warriorM1":{"title":"Воин №1","type":"men","stem":"warrior_male_drow_base_1","back":927,"walk":983},"warriorM2":{"title":"Воин №2","type":"men","stem":"warrior_male_drow_base_2","back":927,"walk":983},"warriorF1":{"title":"Воительница №1","type":"strong","stem":"warrior_female_drow_base_1","back":918,"walk":918},"priestF":{"title":"Жрица №1","type":"regular","stem":"priest_female_drow_base_1","back":918,"walk":918},"mageF1":{"title":"Магичка №1","type":"regular","stem":"mage_female_drow_base_1","back":918,"walk":918},"archerF":{"title":"Лучница","type":"regular","stem":"archer_female_drow_base_1","back":918,"walk":918},"bardF":{"title":"Бардесса","type":"regular","stem":"bard_female_drow_base_1","back":918,"walk":918},"rogueF":{"title":"Разбойница","type":"regular","stem":"rogue_female_drow_base_1","back":918,"walk":918},"mageF2":{"title":"Магичка №2","type":"short","stem":"mage_female_drow_base_2","back":882,"walk":882},"warriorF2":{"title":"Воительница №2","type":"short","stem":"warrior_female_drow_base_2","back":882,"walk":882},"bardM":{"title":"Бард · Сердце","type":"men","stem":"bard_male_drow_base_1","back":927,"walk":983},"bardM2":{"title":"Бард · Лютня","type":"men","stem":"bard_male_drow_base_2","back":927,"walk":983},"priestF2":{"title":"Жрица №2","type":"regular","stem":"priest_female_drow_base_4","back":918,"walk":918}},"marks":{"priestM":[511,192,361,380,666,376,289,562,730,561,184,680,832,680,148,702,870,702,509,660,374,1000,649,1000,347,1306,675,1306],"mageM":[511,196,373,369,662,369,307,548,723,548,190,679,833,679,154,703,870,703,500,639,405,1010,635,1016,375,1310,675,1330],"archerM":[514,196,379,363,662,363,305,549,723,549,190,679,833,679,154,703,870,703,504,647,395,963,625,963,341,1326,688,1327],"rogueM":[514,196,379,363,662,363,305,549,723,549,190,679,833,679,154,703,870,703,504,647,395,963,625,963,341,1326,688,1327],"warriorM1":[512,197,367,375,661,375,298,545,726,545,191,676,828,676,153,698,869,698,504,648,370,980,646,980,337,1307,683,1307],"warriorM2":[514,174,369,351,657,353,303,531,723,532,191,670,828,670,153,699,868,699,505,634,370,980,646,980,337,1307,683,1307],"bardM":[514,190,377,374,657,374,299,561,727,561,198,673,828,674,160,699,865,699,511,675,391,1011,629,1011,349,1325,679,1325],"bardM2":[517,202,379,374,658,374,299,563,727,563,198,674,829,674,159,699,866,699,511,676,391,1013,629,1013,349,1327,679,1327],"warriorF1":[507,207,394,368,649,365,329,536,707,536,192,661,826,660,152,690,867,690,501,631,385,969,638,969,341,1325,689,1326],"priestF":[512,195,393,373,629,373,308,557,692,558,186,677,813,679,149,701,849,703,504,632,389,1014,641,1019,347,1315,674,1323],"mageF1":[504,190,413,335,606,335,337,496,683,496,221,636,791,636,193,658,821,658,497,529,458,938,561,971,487,1223,526,1231],"mageF2":[504,221,413,365,606,365,340,531,683,531,214,667,797,667,179,692,833,692,499,568,458,968,561,1001,487,1253,526,1261],"archerF":[505,215,400,369,632,369,331,548,687,548,222,666,791,666,192,689,821,689,506,652,398,949,606,949,359,1285,674,1285],"rogueF":[505,223,400,369,632,369,331,548,687,548,222,666,791,666,192,689,821,689,506,652,398,949,606,949,359,1285,674,1285],"bardF":[493,200,391,365,647,365,331,539,692,538,216,671,805,671,177,696,843,696,499,626,384,999,626,998,359,1314,675,1315],"warriorF2":[510,210,407,367,617,367,350,538,676,538,233,670,789,670,195,697,825,697,507,627,394,964,628,964,364,1327,672,1327],"priestF2":[507,199,392,362,624,362,307,544,701,544,190,665,817,665,154,689,855,689,505,613,375,1019,586,1013,331,1334,639,1338]},"poses":{"priestM":{"helmet":[424,73,174,259],"chest":[292,289,438,430],"belt":[370,616,282,87],"leftboot":[192,1048,248,394],"rightboot":[585,1048,248,394],"neck":[456,287,111,218]},"mageM":{"helmet":[425,76,172,258],"chest":[299,286,427,418],"belt":[365,598,276,85],"leftboot":[221,1148,211,287],"rightboot":[597,1149,194,317],"neck":[455,281,111,216]},"archerM":{"helmet":[429,77,170,258],"chest":[305,286,424,414],"belt":[360,600,284,91],"leftboot":[195,1004,252,447],"rightboot":[603,1004,222,467],"neck":[461,278,100,197]},"rogueM":{"helmet":[429,77,170,258],"chest":[305,286,424,414],"belt":[360,600,284,91],"leftboot":[195,1004,252,447],"rightboot":[603,1004,222,467],"neck":[461,278,100,197]},"warriorM1":{"helmet":[423,76,178,253],"chest":[275,282,480,440],"belt":[366,603,292,96],"leftboot":[174,1049,275,408],"rightboot":[573,1049,275,420],"neck":[458,284,108,211]},"warriorM2":{"helmet":[425,58,178,252],"chest":[274,258,480,444],"belt":[366,589,292,96],"leftboot":[174,1037,275,408],"rightboot":[573,1037,275,420],"neck":[460,263,108,211]},"bardM":{"helmet":[424,70,180,260],"chest":[304,296,430,424],"belt":[370,626,271,90],"leftboot":[195,1092,255,359],"rightboot":[586,1092,236,375],"neck":[459,252,110,215]},"bardM2":{"helmet":[427,78,180,270],"chest":[304,296,430,424],"belt":[370,626,271,90],"leftboot":[195,1092,255,359],"rightboot":[586,1092,236,375],"neck":[461,257,107,210]},"warriorF1":{"helmet":[416,78,182,280],"chest":[306,278,410,451],"belt":[356,582,284,99],"leftboot":[186,992,268,455],"rightboot":[582,992,254,476],"neck":[464,287,89,174]},"priestF":{"helmet":[424,77,176,257],"chest":[322,288,370,438],"belt":[370,586,267,90],"leftboot":[195,1095,245,342],"rightboot":[577,1095,230,366],"neck":[453,275,113,222]},"mageF1":{"helmet":[422,77,164,246],"chest":[332,256,343,376],"belt":[395,495,207,70],"leftboot":[372,1130,147,281],"rightboot":[456,1141,132,307],"neck":[463,246,83,162]},"mageF2":{"helmet":[422,108,164,246],"chest":[332,287,343,376],"belt":[395,535,207,70],"leftboot":[372,1160,147,281],"rightboot":[456,1171,132,307],"neck":[463,277,83,162]},"archerF":{"helmet":[420,94,170,263],"chest":[324,304,370,424],"belt":[365,606,267,89],"leftboot":[214,991,236,422],"rightboot":[582,991,231,446],"neck":[459,288,93,182]},"rogueF":{"helmet":[420,96,170,276],"chest":[324,304,370,424],"belt":[365,606,267,89],"leftboot":[214,991,236,422],"rightboot":[582,991,231,446],"neck":[459,288,93,182]},"bardF":{"helmet":[403,74,180,274],"chest":[305,290,399,427],"belt":[361,580,267,91],"leftboot":[199,1067,240,396],"rightboot":[585,1067,228,400],"neck":[454,275,88,172]},"warriorF2":{"helmet":[426,90,168,262],"chest":[328,290,366,427],"belt":[375,580,258,88],"leftboot":[208,999,250,454],"rightboot":[579,999,222,459],"neck":[467,284,86,168]},"priestF2":{"helmet":[419,78,176,256],"chest":[324,282,364,430],"belt":[372,567,264,92],"leftboot":[194,1140,238,336],"rightboot":[555,1112,224,364],"neck":[451,274,112,215]}},"sequence":{"warriorM1":11,"warriorM2":13,"warriorF1":15,"warriorF2":17,"bardM":2,"bardM2":5,"bardF":9,"priestM":19,"mageM":23,"mageF1":25,"mageF2":27,"priestF":21,"archerM":29,"archerF":31,"rogueM":33,"rogueF":35,"priestF2":4},"slots8":{"amulet":{"x":62,"y":59.5,"w":20,"h":17,"rot":0,"z":8,"shape":"rect"},"ring":{"x":38,"y":55,"w":13.3,"h":8,"rot":0,"z":8,"shape":"circle"},"ring2":{"x":38,"y":64,"w":13.3,"h":8,"rot":0,"z":8,"shape":"circle"},"magic1":{"x":11,"y":5.5,"w":16.7,"h":10,"rot":0,"z":11,"shape":"circle"},"magic2":{"x":89,"y":5.5,"w":16.7,"h":10,"rot":0,"z":11,"shape":"circle"},"magic3":{"x":89,"y":93.5,"w":16.7,"h":10,"rot":0,"z":11,"shape":"circle"},"magic4":{"x":11,"y":93.5,"w":16.7,"h":10,"rot":0,"z":11,"shape":"circle"},"relic1":{"x":89,"y":82.5,"w":16.7,"h":10,"rot":0,"z":10,"shape":"square"},"relic2":{"x":11,"y":82.5,"w":16.7,"h":10,"rot":0,"z":10,"shape":"square"}},"map8":{"warriorM1":{"cls":"warrior","gender":"male","race":"drow","portrait":1,"variant":1,"isRogue":false,"artClass":"warrior","fitKey":"drow_warrior_male_v1","file":"warrior_male_drow_base_1.webp","path":"assets/heroes/client/drow/warrior_male_drow_base_1.webp","wardrobeStem":"warrior_male_drow_base_1","availableInHF401":true,"portraitSource":"v9"},"warriorM2":{"cls":"warrior","gender":"male","race":"drow","portrait":2,"variant":2,"isRogue":false,"artClass":"warrior","fitKey":"drow_warrior_male_v2","file":"warrior_male_drow_base_2.webp","path":"assets/heroes/client/drow/warrior_male_drow_base_2.webp","wardrobeStem":"warrior_male_drow_base_2","availableInHF401":true,"portraitSource":"v8"},"warriorF1":{"cls":"warrior","gender":"female","race":"drow","portrait":1,"variant":1,"isRogue":false,"artClass":"warrior","fitKey":"drow_warrior_female_v1","file":"warrior_female_drow_base_1.webp","path":"assets/heroes/client/drow/warrior_female_drow_base_1.webp","wardrobeStem":"warrior_female_drow_base_1","availableInHF401":true,"portraitSource":"v9"},"warriorF2":{"cls":"warrior","gender":"female","race":"drow","portrait":2,"variant":2,"isRogue":false,"artClass":"warrior","fitKey":"drow_warrior_female_v2","file":"warrior_female_drow_base_2.webp","path":"assets/heroes/client/drow/warrior_female_drow_base_2.webp","wardrobeStem":"warrior_female_drow_base_2","availableInHF401":true,"portraitSource":"v9"},"bardM":{"cls":"bard","gender":"male","race":"drow","portrait":1,"variant":1,"isRogue":false,"artClass":"bard","fitKey":"drow_bard_male_v1","file":"bard_male_drow_base_1.webp","path":"assets/heroes/client/drow/bard_male_drow_base_1.webp","wardrobeStem":"bard_male_drow_base_1","availableInHF401":true,"portraitSource":"v9"},"bardM2":{"cls":"bard","gender":"male","race":"drow","portrait":2,"variant":2,"isRogue":false,"artClass":"bard","fitKey":"drow_bard_male_v2","file":"bard_male_drow_base_2.webp","path":"assets/heroes/client/drow/bard_male_drow_base_2.webp","wardrobeStem":"bard_male_drow_base_2","availableInHF401":false,"hf401FallbackFile":"bard_male_drow_base_1.webp","portraitSource":"v9"},"bardF":{"cls":"bard","gender":"female","race":"drow","portrait":1,"variant":1,"isRogue":false,"artClass":"bard","fitKey":"drow_bard_female_v1","file":"bard_female_drow_base_1.webp","path":"assets/heroes/client/drow/bard_female_drow_base_1.webp","wardrobeStem":"bard_female_drow_base_1","availableInHF401":true,"portraitSource":"v9"},"mageM":{"cls":"mage","gender":"male","race":"drow","portrait":1,"variant":1,"isRogue":false,"artClass":"mage","fitKey":"drow_mage_male_v1","file":"mage_male_drow_base_3.webp","path":"assets/heroes/client/drow/mage_male_drow_base_3.webp","wardrobeStem":"mage_male_drow_base_3","availableInHF401":true,"portraitSource":"v9"},"mageF1":{"cls":"mage","gender":"female","race":"drow","portrait":1,"variant":1,"isRogue":false,"artClass":"mage","fitKey":"drow_mage_female_v1","file":"mage_female_drow_base_1.webp","path":"assets/heroes/client/drow/mage_female_drow_base_1.webp","wardrobeStem":"mage_female_drow_base_1","availableInHF401":true,"portraitSource":"v9"},"mageF2":{"cls":"mage","gender":"female","race":"drow","portrait":2,"variant":2,"isRogue":false,"artClass":"mage","fitKey":"drow_mage_female_v2","file":"mage_female_drow_base_2.webp","path":"assets/heroes/client/drow/mage_female_drow_base_2.webp","wardrobeStem":"mage_female_drow_base_2","availableInHF401":true,"portraitSource":"v9"},"priestM":{"cls":"priest","gender":"male","race":"drow","portrait":1,"variant":1,"isRogue":false,"artClass":"priest","fitKey":"drow_priest_male_v1","file":"priest_male_drow_base_2.webp","path":"assets/heroes/client/drow/priest_male_drow_base_2.webp","wardrobeStem":"priest_male_drow_base_2","availableInHF401":true,"portraitSource":"v9"},"priestF":{"cls":"priest","gender":"female","race":"drow","portrait":1,"variant":1,"isRogue":false,"artClass":"priest","fitKey":"drow_priest_female_v1","file":"priest_female_drow_base_1.webp","path":"assets/heroes/client/drow/priest_female_drow_base_1.webp","wardrobeStem":"priest_female_drow_base_1","availableInHF401":true,"portraitSource":"v9"},"priestF2":{"cls":"priest","gender":"female","race":"drow","portrait":2,"variant":2,"isRogue":false,"artClass":"priest","fitKey":"drow_priest_female_v2","file":"priest_female_drow_base_4.webp","path":"assets/heroes/client/drow/priest_female_drow_base_4.webp","wardrobeStem":"priest_female_drow_base_4","availableInHF401":true,"portraitSource":"v9"},"rogueM":{"cls":"archer","gender":"male","race":"drow","portrait":1,"variant":1,"isRogue":true,"artClass":"rogue","fitKey":"drow_rogue_male_v1","file":"rogue_male_drow_base_1.webp","path":"assets/heroes/client/drow/rogue_male_drow_base_1.webp","wardrobeStem":"rogue_male_drow_base_1","availableInHF401":true,"portraitSource":"v9"},"rogueF":{"cls":"archer","gender":"female","race":"drow","portrait":1,"variant":1,"isRogue":true,"artClass":"rogue","fitKey":"drow_rogue_female_v1","file":"rogue_female_drow_base_1.webp","path":"assets/heroes/client/drow/rogue_female_drow_base_1.webp","wardrobeStem":"rogue_female_drow_base_1","availableInHF401":true,"portraitSource":"v9"},"archerM":{"cls":"archer","gender":"male","race":"drow","portrait":1,"variant":1,"isRogue":false,"artClass":"archer","fitKey":"drow_archer_male_v1","file":"archer_male_drow_base_1.webp","path":"assets/heroes/client/drow/archer_male_drow_base_1.webp","wardrobeStem":"archer_male_drow_base_1","availableInHF401":true,"portraitSource":"v9"},"archerF":{"cls":"archer","gender":"female","race":"drow","portrait":1,"variant":1,"isRogue":false,"artClass":"archer","fitKey":"drow_archer_female_v1","file":"archer_female_drow_base_1.webp","path":"assets/heroes/client/drow/archer_female_drow_base_1.webp","wardrobeStem":"archer_female_drow_base_1","availableInHF401":true,"portraitSource":"v9"}},"cards":{"warriorM1-front":{"src":"assets/heroes/client/drow/warrior_male_drow_base_1.webp","front":true,"height":927,"m":{"w":1024,"h":1536,"x":0,"y":86,"right":1024,"width":1024,"bottom":1460,"height":1374,"crownX":512,"shoulderX":518}},"warriorM2-front":{"src":"assets/heroes/client/drow/warrior_male_drow_base_2.webp","front":true,"height":927,"m":{"w":1024,"h":1536,"x":0,"y":72,"right":1024,"width":1024,"bottom":1449,"height":1377,"crownX":512,"shoulderX":512}},"warriorF1-front":{"src":"assets/heroes/client/drow/warrior_female_drow_base_1.webp","front":true,"height":918,"m":{"w":1024,"h":1536,"x":0,"y":85,"right":1024,"width":1024,"bottom":1461,"height":1376,"crownX":512,"shoulderX":512}},"warriorF2-front":{"src":"assets/heroes/client/drow/warrior_female_drow_base_2.webp","front":true,"height":882,"m":{"w":1024,"h":1536,"x":0,"y":102,"right":1024,"width":1024,"bottom":1453,"height":1351,"crownX":512,"shoulderX":512}},"bardM-front":{"src":"assets/heroes/client/drow/bard_male_drow_base_1.webp","front":true,"height":927,"m":{"w":1024,"h":1536,"x":0,"y":86,"right":1024,"width":1024,"bottom":1461,"height":1375,"crownX":514,"shoulderX":514}},"bardM2-front":{"src":"assets/heroes/client/drow/bard_male_drow_base_2.webp","front":true,"height":927,"m":{"w":1024,"h":1536,"x":0,"y":90,"right":1024,"width":1024,"bottom":1464,"height":1374,"crownX":517,"shoulderX":514}},"bardF-front":{"src":"assets/heroes/client/drow/bard_female_drow_base_1.webp","front":true,"height":918,"m":{"w":1024,"h":1536,"x":0,"y":84,"right":1024,"width":1024,"bottom":1462,"height":1378,"crownX":512,"shoulderX":512}},"priestM-front":{"src":"assets/heroes/client/drow/priest_male_drow_base_2.webp","front":true,"height":927,"m":{"w":1024,"h":1536,"x":0,"y":88,"right":1024,"width":1024,"bottom":1432,"height":1344,"crownX":512,"shoulderX":512}},"mageM-front":{"src":"assets/heroes/client/drow/mage_male_drow_base_3.webp","front":true,"height":927,"m":{"w":1024,"h":1536,"x":0,"y":86,"right":1024,"width":1024,"bottom":1461,"height":1375,"crownX":512,"shoulderX":518}},"mageF1-front":{"src":"assets/heroes/client/drow/mage_female_drow_base_1.webp","front":true,"height":918,"m":{"w":1024,"h":1536,"x":0,"y":90,"right":1024,"width":1024,"bottom":1443,"height":1353,"crownX":512,"shoulderX":512}},"mageF2-front":{"src":"assets/heroes/client/drow/mage_female_drow_base_2.webp","front":true,"height":882,"m":{"w":1024,"h":1536,"x":0,"y":119,"right":1024,"width":1024,"bottom":1470,"height":1351,"crownX":512,"shoulderX":512}},"priestF-front":{"src":"assets/heroes/client/drow/priest_female_drow_base_1.webp","front":true,"height":918,"m":{"w":1024,"h":1536,"x":0,"y":96,"right":1024,"width":1024,"bottom":1456,"height":1360,"crownX":512,"shoulderX":512}},"archerM-front":{"src":"assets/heroes/client/drow/archer_male_drow_base_1.webp","front":true,"height":927,"m":{"w":1024,"h":1536,"x":0,"y":88,"right":1024,"width":1024,"bottom":1466,"height":1378,"crownX":512,"shoulderX":512}},"archerF-front":{"src":"assets/heroes/client/drow/archer_female_drow_base_1.webp","front":true,"height":918,"m":{"w":1024,"h":1536,"x":0,"y":105,"right":1024,"width":1024,"bottom":1431,"height":1326,"crownX":512,"shoulderX":512}},"rogueM-front":{"src":"assets/heroes/client/drow/rogue_male_drow_base_1.webp","front":true,"height":927,"m":{"w":1024,"h":1536,"x":0,"y":87,"right":1024,"width":1024,"bottom":1466,"height":1379,"crownX":512,"shoulderX":512}},"rogueF-front":{"src":"assets/heroes/client/drow/rogue_female_drow_base_1.webp","front":true,"height":918,"m":{"w":1024,"h":1536,"x":0,"y":105,"right":1024,"width":1024,"bottom":1429,"height":1324,"crownX":512,"shoulderX":512}},"priestF2-front":{"src":"assets/heroes/client/drow/priest_female_drow_base_4.webp","front":true,"height":918,"m":{"w":1024,"h":1536,"x":0,"y":96,"right":1024,"width":1024,"bottom":1469,"height":1373,"crownX":507,"shoulderX":508}}},"orig":{"card":{"src":"assets/heroes/client/drow/warrior_male_drow_base_1.webp","front":true,"height":927,"m":{"w":1024,"h":1536,"x":0,"y":86,"right":1024,"width":1024,"bottom":1460,"height":1374,"crownX":512,"shoulderX":518}},"pose":{"helmet":[423,76,178,253],"chest":[275,282,480,440],"belt":[366,603,292,96],"leftboot":[174,1049,275,408],"rightboot":[573,1049,275,420],"neck":[458,284,108,211]},"marks":[512,197,367,375,661,375,298,545,726,545,191,676,828,676,153,698,869,698,504,648,370,980,646,980,337,1307,683,1307]},"kit":"assets/gear/warrior/chest/rusty_plate_armor_man.webp","gloves":"assets/gear/templates/gloves.webp","atlas8":"assets/gear/templates/textiles.webp","leatherF9":{"src":"assets/gear/archer/chest/leather_jacket_woman.webp","w":449,"h":541,"box":[0,0,449,541]},"female7":{"src":"assets/gear/warrior/chest/rusty_plate_armor_chainmail_woman.webp","w":507,"h":568,"box":[0,0,507,568]},"badges8":[{"id":"scroll_fire","name":"Том: Огненный Шар","subtype":"attack","asset":"fireball","slot":"magic","type":"gear","src":"assets/gear/spells/fireball.webp"},{"id":"scroll_aggro","name":"Свиток: Агр","subtype":"utility","asset":"aggro","slot":"magic","type":"gear","src":"assets/gear/spells/aggro.webp"},{"id":"book_heal","name":"Царский подхил","subtype":"heal","asset":"royal_top_up","slot":"magic","type":"gear","src":"assets/gear/spells/royal_top_up.webp"},{"id":"book_revive","name":"Воскрешение","subtype":"revive","asset":"resurection","slot":"magic","type":"gear","src":"assets/gear/spells/resurection.webp"},{"id":"relic_spook","name":"Мистер Спук","subtype":"","asset":"relic_spook","slot":"relic","type":"gear","src":"assets/gear/relic/relic_spook.webp"}],"gear":[{"id":"rusty_sword","name":"Ржавый Меч","cls":"warrior","slot":"mainhand","src":"assets/gear/warrior/mainhand/rusty_sword.webp","file":"warrior/mainhand/rusty_sword.webp","w":144,"h":542,"box":[0,0,144,542],"type":"gear","classes":["warrior","priest"],"equipmentKind":"weapon","isTwoHanded":false,"isLight":false,"icon":"assets/gear/warrior/mainhand/rusty_sword.webp"},{"id":"rusty_axe","name":"Ржавый Топор","cls":"warrior","slot":"mainhand","src":"assets/gear/warrior/mainhand/rusty_axe.webp","file":"warrior/mainhand/rusty_axe.webp","w":180,"h":491,"box":[0,0,180,491],"type":"gear","classes":["warrior","priest"],"equipmentKind":"weapon","isTwoHanded":false,"isLight":false,"icon":"assets/gear/warrior/mainhand/rusty_axe.webp"},{"id":"rusty_double_hands_axe","name":"Ржавый Двуручный Топор","cls":"warrior","slot":"mainhand","src":"assets/gear/warrior/mainhand/rusty_double_hands_axe.webp","file":"warrior/mainhand/rusty_double_hands_axe.webp","w":217,"h":479,"box":[0,0,217,479],"type":"gear","classes":["warrior"],"equipmentKind":"weapon","isTwoHanded":true,"isLight":false,"icon":"assets/gear/warrior/mainhand/rusty_double_hands_axe.webp"},{"id":"faceted_club","name":"Череполом","cls":"warrior","slot":"mainhand","src":"assets/gear/warrior/mainhand/faceted_club.webp","file":"warrior/mainhand/faceted_club.webp","w":89,"h":566,"box":[0,0,89,566],"type":"gear","classes":["warrior"],"equipmentKind":"weapon","isTwoHanded":true,"isLight":false,"icon":"assets/gear/warrior/mainhand/faceted_club.webp"},{"id":"rusty_dagger","name":"Ржавый Кинжал","cls":"archer","slot":"mainhand","src":"assets/gear/archer/mainhand/rusty_dagger.webp","file":"archer/mainhand/rusty_dagger.webp","w":91,"h":417,"box":[0,0,91,417],"type":"gear","classes":["archer"],"equipmentKind":"dagger","isTwoHanded":false,"isLight":false,"icon":"assets/gear/archer/mainhand/rusty_dagger.webp"},{"id":"short_bow","name":"Короткий Лук","cls":"archer","slot":"mainhand","src":"assets/gear/archer/mainhand/short_bow.webp","file":"archer/mainhand/short_bow.webp","w":100,"h":545,"box":[0,0,100,545],"type":"gear","classes":["archer"],"equipmentKind":"bow","isTwoHanded":true,"isLight":false,"icon":"assets/gear/archer/mainhand/short_bow.webp"},{"id":"long_bow","name":"Длинный Лук","cls":"archer","slot":"mainhand","src":"assets/gear/archer/mainhand/long_bow.webp","file":"archer/mainhand/long_bow.webp","w":79,"h":595,"box":[0,0,79,595],"type":"gear","classes":["archer"],"equipmentKind":"bow","isTwoHanded":true,"isLight":false,"icon":"assets/gear/archer/mainhand/long_bow.webp"},{"id":"stick_staff","name":"Посох из Палки","cls":"mage","slot":"mainhand","src":"assets/gear/mage/mainhand/stick_staff.webp","file":"mage/mainhand/stick_staff.webp","w":86,"h":574,"box":[0,0,86,574],"type":"gear","classes":["mage"],"equipmentKind":"staff","isTwoHanded":true,"isLight":false,"icon":"assets/gear/mage/mainhand/stick_staff.webp"},{"id":"ambrosia_wand","name":"Палочка (Амброзия)","cls":"mage","slot":"mainhand","src":"assets/gear/mage/mainhand/ambrosia_wand.webp","file":"mage/mainhand/ambrosia_wand.webp","w":48,"h":412,"box":[0,0,48,412],"type":"gear","classes":["mage","priest"],"equipmentKind":"wand","isTwoHanded":false,"isLight":false,"icon":"assets/gear/mage/mainhand/ambrosia_wand.webp"},{"id":"wooden_shield","name":"Деревянный Щит","cls":"common","slot":"offhand","src":"assets/gear/offhand/wooden_shield.webp","file":"offhand/wooden_shield.webp","w":273,"h":427,"box":[0,0,273,427],"type":"gear","classes":["warrior","priest"],"equipmentKind":"shield","isTwoHanded":false,"isLight":false,"icon":"assets/gear/offhand/wooden_shield.webp"},{"id":"dried_frog","name":"Сушеная Лягушка","cls":"common","slot":"offhand","src":"assets/gear/offhand/dried_frog.webp","file":"offhand/dried_frog.webp","w":131,"h":483,"box":[0,0,131,483],"type":"gear","classes":["mage","priest"],"equipmentKind":"focus","isTwoHanded":false,"isLight":false,"icon":"assets/gear/offhand/dried_frog.webp"},{"id":"rusty_dagger_off","name":"Кинжал (Левый)","cls":"archer","slot":"offhand","src":"assets/gear/archer/mainhand/rusty_dagger_off.webp","file":"archer/mainhand/rusty_dagger_off.webp","w":74,"h":441,"box":[0,0,74,441],"type":"gear","classes":["archer"],"equipmentKind":"dagger","isTwoHanded":false,"isLight":false,"icon":"assets/gear/archer/mainhand/rusty_dagger_off.webp"},{"id":"rusty_helmet","name":"Ржавый Шлем","cls":"warrior","slot":"head","src":"assets/gear/warrior/head/rusty_helmet.webp","file":"warrior/head/rusty_helmet.webp","w":444,"h":634,"box":[0,0,444,634],"type":"gear","classes":["warrior"],"isTwoHanded":false,"isLight":false,"icon":"assets/gear/warrior/head/rusty_helmet.webp"},{"id":"leather_hood","name":"Шляпа вольного стрелка","cls":"archer","slot":"head","src":"assets/gear/archer/head/leather_hood.webp","file":"archer/head/leather_hood.webp","w":405,"h":280,"box":[0,0,405,280],"type":"gear","classes":["archer"],"isTwoHanded":false,"isLight":false,"icon":"assets/gear/archer/head/leather_hood.webp"},{"id":"linen_hat","name":"Льняная Шляпа","cls":"mage","slot":"head","src":"assets/gear/mage/head/linen_hat.webp","file":"mage/head/linen_hat.webp","w":469,"h":339,"box":[0,0,469,339],"type":"gear","classes":["mage","priest"],"isTwoHanded":false,"isLight":false,"icon":"assets/gear/mage/head/linen_hat.webp"},{"id":"chainmail","name":"Ржавый Латный Доспех","cls":"warrior","slot":"chest","src":"assets/gear/warrior/chest/rusty_plate_armor_man.webp","file":"warrior/chest/rusty_plate_armor_man.webp","w":544,"h":581,"box":[0,0,544,581],"type":"gear","classes":["warrior"],"isTwoHanded":false,"isLight":false,"icon":"assets/gear/warrior/chest/rusty_plate_armor_man.webp"},{"id":"leather_jacket","name":"Кожанка","cls":"archer","slot":"chest","src":"assets/gear/archer/chest/leather_jacket.webp","file":"archer/chest/leather_jacket.webp","w":512,"h":577,"box":[0,0,512,577],"type":"gear","classes":["archer"],"isTwoHanded":false,"isLight":false,"icon":"assets/gear/archer/chest/leather_jacket.webp"},{"id":"old_robe","name":"Старая Роба","cls":"mage","slot":"chest","src":"assets/gear/mage/chest/old_robe.webp","file":"mage/chest/old_robe.webp","w":866,"h":1475,"box":[0,0,866,1475],"type":"gear","classes":["mage","priest"],"isTwoHanded":false,"isLight":false,"icon":"assets/gear/mage/chest/old_robe.webp"},{"id":"iron_boots","name":"Железные Сапоги","cls":"warrior","slot":"feet","src":"assets/gear/warrior/feet/iron_boots.webp","file":"warrior/feet/iron_boots.webp","w":688,"h":630,"box":[6,5,682,625],"type":"gear","classes":["warrior"],"isTwoHanded":false,"isLight":false,"icon":"assets/gear/warrior/feet/iron_boots.webp"},{"id":"leather_boots","name":"Легкие Сапоги","cls":"archer","slot":"feet","src":"assets/gear/archer/feet/leather_boots.webp","file":"archer/feet/leather_boots.webp","w":680,"h":656,"box":[6,5,674,651],"type":"gear","classes":["archer"],"isTwoHanded":false,"isLight":false,"icon":"assets/gear/archer/feet/leather_boots.webp"},{"id":"worn_shoes","name":"Понош. Туфли","cls":"mage","slot":"feet","src":"assets/gear/mage/feet/worn_shoes.webp","file":"mage/feet/worn_shoes.webp","w":756,"h":290,"box":[6,5,750,285],"type":"gear","classes":["mage","priest"],"isTwoHanded":false,"isLight":false,"icon":"assets/gear/mage/feet/worn_shoes.webp"},{"id":"dead_bards_lute","name":"Лютня Мёртвого Барда","cls":"bard","slot":"mainhand","src":"assets/gear/bard/mainhand/dead_bards_lute.webp","file":"bard/mainhand/dead_bards_lute.webp","w":227,"h":470,"box":[0,0,227,470],"type":"gear","classes":["bard"],"equipmentKind":"instrument","isTwoHanded":true,"isLight":false,"icon":"assets/gear/bard/mainhand/dead_bards_lute.webp"},{"id":"daddy_old_lute","name":"Папочкина Старая Лютня","cls":"bard","slot":"mainhand","src":"assets/gear/bard/mainhand/daddy_old_lute.webp","file":"bard/mainhand/daddy_old_lute.webp","w":281,"h":482,"box":[0,0,281,482],"type":"gear","classes":["bard"],"equipmentKind":"instrument","isTwoHanded":true,"isLight":false,"icon":"assets/gear/bard/mainhand/daddy_old_lute.webp"},{"id":"someone_hat","name":"Чья-то Шляпа","cls":"bard","slot":"head","src":"assets/gear/bard/head/someone_hat.webp","file":"bard/head/someone_hat.webp","w":504,"h":330,"box":[0,0,504,330],"type":"gear","classes":["bard"],"isTwoHanded":false,"isLight":false,"icon":"assets/gear/bard/head/someone_hat.webp"},{"id":"old_gypsy_shirt","name":"Старая Цыганская Рубаха","cls":"bard","slot":"chest","src":"assets/gear/bard/chest/old_gypsy_shirt.webp","file":"bard/chest/old_gypsy_shirt.webp","w":1152,"h":619,"box":[0,0,1152,619],"type":"gear","classes":["bard"],"isTwoHanded":false,"isLight":false,"icon":"assets/gear/bard/chest/old_gypsy_shirt.webp"},{"id":"favorite_belt","name":"Любимый Пояс","cls":"bard","slot":"belt","src":"assets/gear/bard/belt/favorite_belt.webp","file":"bard/belt/favorite_belt.webp","w":552,"h":383,"box":[0,0,552,383],"type":"gear","classes":["bard"],"isTwoHanded":false,"isLight":false,"icon":"assets/gear/bard/belt/favorite_belt.webp"},{"id":"grandmother_bracers","name":"Бабушкины Наручи","cls":"bard","slot":"gloves","src":"assets/gear/bard/gloves/grandmother_bracers.webp","file":"bard/gloves/grandmother_bracers.webp","w":627,"h":627,"box":[192,37,563,593],"type":"gear","classes":["bard"],"isTwoHanded":false,"isLight":false,"icon":"assets/gear/bard/gloves/grandmother_bracers.webp"},{"id":"pawnshop_winklepickers","name":"Ломбардные Остроносы","cls":"bard","slot":"feet","src":"assets/gear/bard/feet/pawnshop_winklepickers.webp","file":"bard/feet/pawnshop_winklepickers.webp","w":828,"h":674,"box":[6,5,822,669],"type":"gear","classes":["bard"],"isTwoHanded":false,"isLight":false,"icon":"assets/gear/bard/feet/pawnshop_winklepickers.webp"},{"id":"leather_belt","name":"Кожаный Пояс","cls":"archer","slot":"belt","src":"assets/gear/archer/belt/leather_belt.webp","file":"archer/belt/leather_belt.webp","w":573,"h":187,"box":[0,0,573,187],"type":"gear","classes":["archer"],"isTwoHanded":false,"isLight":false,"icon":"assets/gear/archer/belt/leather_belt.webp"},{"id":"leather_gloves","name":"Кожаные Перчатки","cls":"archer","slot":"gloves","src":"assets/gear/archer/gloves/leather_gloves.webp","file":"archer/gloves/leather_gloves.webp","w":627,"h":627,"box":[51,32,586,586],"type":"gear","classes":["archer"],"isTwoHanded":false,"isLight":false,"icon":"assets/gear/archer/gloves/leather_gloves.webp"},{"id":"iron_belt","name":"Железный Пояс","cls":"warrior","slot":"belt","src":"assets/gear/warrior/belt/iron_belt.webp","file":"warrior/belt/iron_belt.webp","w":559,"h":183,"box":[0,0,559,183],"type":"gear","classes":["warrior"],"isTwoHanded":false,"isLight":false,"icon":"assets/gear/warrior/belt/iron_belt.webp"},{"id":"old_plated_gloves","name":"Старые Латные Перчатки","cls":"warrior","slot":"gloves","src":"assets/gear/warrior/gloves/old_plated_gloves.webp","file":"warrior/gloves/old_plated_gloves.webp","w":627,"h":627,"box":[49,34,580,587],"type":"gear","classes":["warrior"],"isTwoHanded":false,"isLight":false,"icon":"assets/gear/warrior/gloves/old_plated_gloves.webp"},{"id":"old_belt","name":"Ветхий Пояс","cls":"mage","slot":"belt","src":"assets/gear/mage/belt/old_belt.webp","file":"mage/belt/old_belt.webp","w":521,"h":382,"box":[0,0,521,382],"type":"gear","classes":["mage","priest"],"isTwoHanded":false,"isLight":false,"icon":"assets/gear/mage/belt/old_belt.webp"},{"id":"old_gloves","name":"Ветхие Перчатки","cls":"mage","slot":"gloves","src":"assets/gear/mage/gloves/old_gloves.webp","file":"mage/gloves/old_gloves.webp","w":627,"h":627,"box":[50,32,590,588],"type":"gear","classes":["mage","priest"],"isTwoHanded":false,"isLight":false,"icon":"assets/gear/mage/gloves/old_gloves.webp"},{"id":"hunting_knife","cls":"archer","slot":"offhand","path":"gear/offhand/hunting_knife.webp","w":214,"h":312,"box":[0,0,214,312],"src":"assets/gear/offhand/hunting_knife.webp","name":"Охотничий Нож","type":"gear","classes":["all"],"isTwoHanded":false,"isLight":false,"icon":"assets/gear/offhand/hunting_knife.webp","file":"offhand/hunting_knife.webp","equipmentKind":"tool_knife"},{"id":"torch","name":"Факел","cls":"common","slot":"offhand","src":"assets/gear/offhand/torch.webp","file":"offhand/torch.webp","w":103,"h":509,"box":[0,0,103,509],"type":"gear","classes":["all"],"isTwoHanded":false,"isLight":true,"icon":"assets/gear/offhand/torch.webp"},{"id":"copper_ring_atk","name":"Медное Кольцо","cls":"common","slot":"ring","src":"assets/gear/rings/copper_ring.webp","file":"rings/copper_ring.webp","w":269,"h":381,"box":[7,7,262,374],"type":"gear","classes":["all"],"isTwoHanded":false,"isLight":false,"icon":"assets/gear/rings/copper_ring.webp"},{"id":"copper_amulet_def","name":"Медное Ожерелье","cls":"common","slot":"amulet","src":"assets/gear/neck/copper_amulet.webp","file":"neck/copper_amulet.webp","w":256,"h":512,"box":[7,7,249,505],"type":"gear","classes":["all"],"isTwoHanded":false,"isLight":false,"icon":"assets/gear/neck/copper_amulet.webp"},{"id":"green_ring_agi","name":"Кольцо Зеленый Глаз","cls":"common","slot":"ring","src":"assets/gear/rings/green_ring_agi.webp","file":"rings/green_ring_agi.webp","w":266,"h":395,"box":[7,7,259,388],"type":"gear","classes":["all"],"isTwoHanded":false,"isLight":false,"icon":"assets/gear/rings/green_ring_agi.webp"},{"id":"blue_amulet_int","name":"Амулет Синяя Слеза","cls":"common","slot":"amulet","src":"assets/gear/neck/blue_amulet_int.webp","file":"neck/blue_amulet_int.webp","w":235,"h":520,"box":[7,7,228,513],"type":"gear","classes":["all"],"isTwoHanded":false,"isLight":false,"icon":"assets/gear/neck/blue_amulet_int.webp"},{"id":"knuckle_ring","name":"Перстень-Кастет","cls":"common","slot":"ring","src":"assets/gear/rings/knuckle_ring.webp","file":"rings/knuckle_ring.webp","w":252,"h":423,"box":[7,7,245,416],"type":"gear","classes":["all"],"isTwoHanded":false,"isLight":false,"icon":"assets/gear/rings/knuckle_ring.webp"},{"id":"purple_amulet","name":"Фиолетовый Кулон","cls":"common","slot":"amulet","src":"assets/gear/neck/purple_amulet.webp","file":"neck/purple_amulet.webp","w":212,"h":511,"box":[7,7,205,504],"type":"gear","classes":["all"],"isTwoHanded":false,"isLight":false,"icon":"assets/gear/neck/purple_amulet.webp"}]},"profiles":{"warriorM1":{"selected":"warrior","sets":{"warrior":{"gear":{"head":"rusty_helmet","chest":"chainmail","feet":"iron_boots","belt":"iron_belt","gloves":"old_plated_gloves","mainhand":"faceted_club"},"active":["head","chest","gloves","belt","feet","mainhand"],"adjust":{"original|rusty_helmet|head":{"x":0,"y":0,"w":95,"h":95,"a":0,"edges":[[0,0],[0,0],[0.033229999999999996,-0.00333],[0,0],[0,0],[0,0],[0,0],[-0.028482999999999998,0.016648],[0,0],[0,0],[0,0],[0,0]]},"original|chainmail|chest":{"x":9,"y":-11,"w":86,"h":86,"a":0,"corners":[[-0.08356,0.010522],[0.176901,0.000842],[0.014266,-0.004209],[0,0]],"edges":[[-0.024457,-0.028619],[-0.048505,-0.040824],[0.002038,0.046296],[-0.036684999999999995,0],[0,0],[0,0],[-0.012228,0.002104],[-0.031878,-0.054444],[0,0],[0,0],[0,0],[0,0]]},"original|iron_belt|belt":{"x":0,"y":0,"w":95,"h":95,"a":0},"original|rusty_sword|mainhand":{"x":0,"y":12,"w":122,"h":122,"a":6},"original|wooden_shield|offhand":{"x":-21,"y":-30,"w":142,"h":142,"a":-5},"original|iron_boots|footL":{"x":1,"y":19,"w":86,"h":86,"a":0,"corners":[[0.15090599999999998,-0.097634],[0.025869,0.024928],[0,0],[-0.051739,0.029082999999999998]],"edges":[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[-0.08191999999999999,-0.010386999999999999],[0,0],[0,0],[0,0],[0,0]]},"original|iron_boots|footR":{"x":0,"y":8,"w":90,"h":90,"a":0,"corners":[[-0.008388999999999999,0.089395],[-0.10905799999999999,-0.044697999999999995],[-0.004195,0.036924],[0,0]],"edges":[[0,0],[0,0],[0.050335,0.00583],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},"original|faceted_club|mainhand":{"x":-22,"y":10,"w":218,"h":218,"a":9},"original|rusty_axe|offhand":{"x":0,"y":0,"w":132,"h":132,"a":0},"original|rusty_double_hands_axe|mainhand":{"x":-11,"y":-18,"w":190,"h":190,"a":14}},"savedAt":1797455329650,"handSource98":"local"}}},"warriorM2":{"selected":"warrior","sets":{"warrior":{"gear":{"head":"rusty_helmet","chest":"chainmail","feet":"iron_boots","belt":"iron_belt","gloves":"old_plated_gloves","offhand":"rusty_sword","mainhand":"rusty_axe"},"active":["head","chest","gloves","belt","feet","offhand","mainhand"],"adjust":{"warriorM2|rusty_helmet|head":{"x":0,"y":0,"w":95,"h":95,"a":0,"edges":[[0,0],[0,0],[0.033229999999999996,-0.00333],[0,0],[0,0],[0,0],[0,0],[-0.028482999999999998,0.016648],[0,0],[0,0],[0,0],[0,0]]},"warriorM2|chainmail|chest":{"x":5,"y":-25,"w":86,"h":86,"a":0,"corners":[[-0.059104,0.044337999999999995],[0.110053,0.031277],[0.014266,-0.004209],[0,0]],"edges":[[-0.027718,-0.064126],[-0.037092,-0.076331],[-0.006114,0.058976999999999995],[-0.005706999999999999,0.047342999999999996],[0,0],[0,0],[-0.057879999999999994,-0.009732],[-0.026494999999999998,-0.054676999999999996],[0,0],[0,0],[0,0],[0,0]]},"warriorM2|iron_belt|belt":{"x":0,"y":0,"w":105,"h":105,"a":0,"corners":[[0.012319,0.019864],[0,0],[0,0],[0,0]]},"warriorM2|rusty_sword|mainhand":{"x":0,"y":12,"w":122,"h":122,"a":6},"warriorM2|wooden_shield|offhand":{"x":3,"y":-45,"w":149,"h":149,"a":-5},"warriorM2|iron_boots|footL":{"x":1,"y":19,"w":86,"h":86,"a":0,"corners":[[0.15090599999999998,-0.097634],[0.025869,0.024928],[0,0],[-0.051739,0.029082999999999998]],"edges":[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[-0.08191999999999999,-0.010386999999999999],[0,0],[0,0],[0,0],[0,0]]},"warriorM2|iron_boots|footR":{"x":0,"y":8,"w":90,"h":90,"a":0,"corners":[[-0.008388999999999999,0.089395],[-0.154277,-0.05081],[-0.004195,0.036924],[0,0]],"edges":[[0,0],[0,0],[0.072944,-0.00028199999999999997],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},"warriorM2|faceted_club|mainhand":{"x":-22,"y":10,"w":218,"h":218,"a":9},"warriorM2|rusty_double_hands_axe|mainhand":{"x":-11,"y":-18,"w":190,"h":190,"a":14},"warriorM2|torch|offhand":{"x":5,"y":14,"w":110,"h":110,"a":-13},"warriorM2|rusty_axe|mainhand":{"x":0,"y":0,"w":132,"h":132,"a":0},"warriorM2|rusty_sword|offhand":{"x":2,"y":7,"w":132,"h":132,"a":0},"warriorM2|rusty_axe|offhand":{"x":0,"y":0,"w":132,"h":132,"a":0}},"savedAt":1797452563097,"handSource98":"local","origins96":{"warriorM2|rusty_helmet|head":"warriorM1","warriorM2|rusty_sword|mainhand":"warriorM1","warriorM2|iron_boots|footL":"warriorM1","warriorM2|faceted_club|mainhand":"warriorM1","warriorM2|rusty_axe|offhand":"warriorM1"}}}},"warriorF1":{"selected":"warrior","sets":{"warrior":{"gear":{"head":"rusty_helmet","chest":"chainmail","feet":"iron_boots","belt":"iron_belt","gloves":"old_plated_gloves","mainhand":"rusty_axe","offhand":"rusty_sword"},"active":["head","chest","gloves","belt","feet","mainhand","offhand"],"adjust":{"warriorF1|rusty_helmet|head":{"x":0,"y":6,"w":95,"h":95,"a":3,"corners":[[0.00859,-0.031569],[0.021949999999999997,-0.04742],[0,0],[0,0]],"edges":[[0,0],[0,0],[0.028935,0.012454999999999999],[0,0],[0,0],[0,0],[0,0],[-0.028151,0.0387],[0,0],[0,0],[0,0],[0,0]]},"warriorF1|chainmail|chest":{"x":13,"y":-38,"w":78,"h":78,"a":0,"corners":[[-0.085904,0.042362],[0.169395,-0.00034199999999999996],[-0.031677,0.023457],[0,0]],"edges":[[-0.043032,-0.085864],[-0.023691999999999998,-0.090164],[-0.006114,0.058976999999999995],[0.011522,0.051295],[0,0],[0,0],[-0.057879999999999994,-0.009732],[-0.026494999999999998,-0.054676999999999996],[0,0],[0,0],[0,0],[0,0]]},"warriorF1|iron_belt|belt":{"x":0,"y":0,"w":105,"h":105,"a":0,"corners":[[0.034721,0.019864],[0,0],[0,0],[0,0]]},"warriorF1|rusty_sword|mainhand":{"x":0,"y":12,"w":122,"h":122,"a":6},"warriorF1|wooden_shield|offhand":{"x":3,"y":-45,"w":149,"h":149,"a":-5},"warriorF1|iron_boots|footL":{"x":1,"y":19,"w":86,"h":86,"a":0,"corners":[[0.15090599999999998,-0.097634],[0.050676,0.021754],[0,0],[-0.051739,0.029082999999999998]],"edges":[[0.003544,-0.022219],[0.003544,-0.019045],[0,0],[0,0],[0,0],[0,0],[0,0],[-0.08191999999999999,-0.010386999999999999],[0,0],[0,0],[0,0],[0,0]]},"warriorF1|iron_boots|footR":{"x":0,"y":8,"w":90,"h":90,"a":0,"corners":[[0.027112999999999998,0.08794099999999999],[-0.174001,-0.07989199999999999],[-0.004195,0.036924],[0,0]],"edges":[[0,0],[0,0],[0.100557,-0.025002],[0.09467199999999999,0.007271],[-0.05917,0.008725],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},"warriorF1|rusty_axe|mainhand":{"x":0,"y":0,"w":142,"h":142,"a":0},"warriorF1|faceted_club|mainhand":{"x":-22,"y":10,"w":218,"h":218,"a":9},"warriorF1|rusty_double_hands_axe|mainhand":{"x":-11,"y":-18,"w":190,"h":190,"a":14},"warriorF1|torch|offhand":{"x":15,"y":2,"w":115,"h":115,"a":-10},"warriorF1|rusty_sword|offhand":{"x":2,"y":7,"w":132,"h":132,"a":0},"warriorF1|rusty_axe|offhand":{"x":0,"y":0,"w":132,"h":132,"a":0}},"savedAt":1797452525484,"handSource98":"local","origins96":{"warriorF1|rusty_sword|mainhand":"warriorM1","warriorF1|wooden_shield|offhand":"warriorM2","warriorF1|faceted_club|mainhand":"warriorM1","warriorF1|rusty_double_hands_axe|mainhand":"warriorM2","warriorF1|rusty_sword|offhand":"warriorM2","warriorF1|rusty_axe|offhand":"warriorM1"}}}},"warriorF2":{"selected":"warrior","sets":{"warrior":{"gear":{"head":"rusty_helmet","chest":"chainmail","feet":"iron_boots","belt":"iron_belt","gloves":"old_plated_gloves","mainhand":"rusty_axe","offhand":"rusty_sword","ring":"copper_ring_atk","ring2":"green_ring_agi","amulet":"purple_amulet"},"active":["head","chest","gloves","belt","feet","mainhand","offhand"],"adjust":{"warriorF2|rusty_helmet|head":{"x":-1,"y":9,"w":90,"h":90,"a":-1,"corners":[[0.00859,-0.031569],[0.021949999999999997,-0.04742],[0,0],[0,0]],"edges":[[0.0006,-0.025463],[0.038071,-0.009696],[0.028935,0.012454999999999999],[0,0],[0,0],[0,0],[0,0],[-0.009995,-0.001818],[0,0],[0,0],[0,0],[0,0]]},"warriorF2|chainmail|chest":{"x":10,"y":-20,"w":74,"h":74,"a":0,"corners":[[-0.130291,0.0057399999999999994],[0.281842,-0.005574],[0.074851,-0.01578],[-0.13316,-0.018311]],"edges":[[-0.040073,-0.054473999999999995],[-0.11838299999999999,-0.07447],[0.002763,0.058976999999999995],[0.011522,0.051295],[0,0],[0,0],[-0.057879999999999994,0.000731],[-0.07384099999999999,-0.041597999999999996],[0,0],[0,0],[0,0],[0,0]]},"warriorF2|iron_belt|belt":{"x":0,"y":0,"w":100,"h":100,"a":0,"corners":[[0.034721,0.019864],[0,0],[0,0],[0,0]]},"warriorF2|rusty_sword|mainhand":{"x":0,"y":12,"w":122,"h":122,"a":6},"warriorF2|wooden_shield|offhand":{"x":15,"y":-117,"w":149,"h":149,"a":-5},"warriorF2|iron_boots|footL":{"x":1,"y":19,"w":82,"h":82,"a":0,"corners":[[0.117547,-0.120198],[0.050676,0.021754],[0,0],[-0.073978,0.053697999999999996]],"edges":[[0.003544,-0.022219],[0.003544,-0.019045],[0,0],[0,0],[0.055597,0.004102],[0.066716,0.045127999999999995],[-0.094515,-0.01641],[-0.08748,-0.039105],[0,0],[0,0],[0,0],[0,0]]},"warriorF2|iron_boots|footR":{"x":0,"y":8,"w":82,"h":82,"a":0,"corners":[[-0.055222,0.049585],[-0.19164399999999998,-0.102098],[0.054616,0.099504],[0,0]],"edges":[[0,0],[0,0],[0.147606,-0.1219],[0.112315,0.007271],[-0.123862,0.022855999999999998],[-0.058810999999999995,-0.020187],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},"warriorF2|rusty_axe|mainhand":{"x":0,"y":0,"w":142,"h":142,"a":0},"warriorF2|faceted_club|mainhand":{"x":-35,"y":-88,"w":190,"h":190,"a":10,"corners":[[0,0],[0,0],[0.192403,0.221097],[0,0]]},"warriorF2|torch|offhand":{"x":17,"y":-24,"w":115,"h":115,"a":-11},"warriorF2|rusty_double_hands_axe|mainhand":{"x":-9,"y":-16,"w":199,"h":199,"a":8},"warriorF2|rusty_sword|offhand":{"x":2,"y":7,"w":132,"h":132,"a":0},"warriorF2|rusty_axe|offhand":{"x":0,"y":0,"w":132,"h":132,"a":0}},"savedAt":1797452622126,"handSource98":"local","origins96":{"warriorF2|rusty_sword|mainhand":"warriorM1","warriorF2|rusty_axe|mainhand":"warriorF1","warriorF2|rusty_sword|offhand":"warriorM2","warriorF2|rusty_axe|offhand":"warriorM1"}}}},"bardM":{"selected":"bard","sets":{"bard":{"gear":{"head":"someone_hat","chest":"old_gypsy_shirt","belt":"favorite_belt","gloves":"grandmother_bracers","feet":"pawnshop_winklepickers","mainhand":"daddy_old_lute"},"active":["head","chest","gloves","belt","feet","mainhand"],"adjust":{"bardM|someone_hat|head":{"x":2,"y":-5,"w":92,"h":92,"a":0},"bardM|daddy_old_lute|mainhand":{"x":-42,"y":-89,"w":173,"h":173,"a":0},"bardM|grandmother_bracers|handR":{"x":6,"y":-3,"w":100,"h":100,"a":-33},"bardM|old_gypsy_shirt|chest":{"x":4,"y":-3,"w":100,"h":100,"a":0},"bardM|favorite_belt|belt":{"x":2,"y":-11,"w":100,"h":100,"a":0,"corners":[[0,0],[0.047325,-0.0035139999999999998],[0,0],[0,0]],"edges":[[0,0],[0,0],[-0.013146,0.010543],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},"bardM|pawnshop_winklepickers|footL":{"x":1,"y":7,"w":88,"h":88,"a":0,"corners":[[0.053370999999999995,-0.114938],[0.085393,0.035671],[0,0],[-0.039139,0.055487999999999996]],"edges":[[0,0],[0,0],[-0.010674,-0.08125],[0,0],[0,0],[0,0],[0,0],[-0.06404499999999999,0.025762],[0,0],[0,0],[0,0],[0,0]]},"bardM|pawnshop_winklepickers|footR":{"x":-2,"y":-27,"w":88,"h":88,"a":0,"corners":[[-0.098338,0.15162599999999998],[-0.102271,-0.022744],[0.082603,0.20279999999999998],[0,0]],"edges":[[0,0],[0,0],[0.039334999999999995,-0.018952999999999998],[0.003934,0.009477],[0,0],[-0.055069,0.0037909999999999997],[0,0],[0.059003,0],[0,0],[0,0],[0,0],[0,0]]},"bardM|torch|offhand":{"x":19,"y":45,"w":132,"h":132,"a":-12},"bardM|dead_bards_lute|mainhand":{"x":-24,"y":-162,"w":190,"h":190,"a":0}},"savedAt":1797452898750,"handSource98":"local"}}},"bardM2":{"selected":"bard","sets":{"bard":{"gear":{"head":"someone_hat","chest":"old_gypsy_shirt","belt":"favorite_belt","gloves":"grandmother_bracers","feet":"pawnshop_winklepickers","mainhand":"daddy_old_lute"},"active":["head","chest","gloves","belt","feet","mainhand"],"adjust":{"bardM2|someone_hat|head":{"x":2,"y":-5,"w":92,"h":92,"a":0},"bardM2|daddy_old_lute|mainhand":{"x":-42,"y":-89,"w":173,"h":173,"a":0},"bardM2|grandmother_bracers|handR":{"x":10,"y":-4,"w":101,"h":101,"a":-33},"bardM2|old_gypsy_shirt|chest":{"x":4,"y":-3,"w":100,"h":100,"a":0},"bardM2|favorite_belt|belt":{"x":2,"y":-11,"w":100,"h":100,"a":0,"corners":[[0.008764,0.011715],[0.047325,-0.0035139999999999998],[0,0],[0,0]],"edges":[[0,0],[0,0],[-0.013146,0.010543],[0,0],[0,0],[0,0],[0,0],[-0.015337,0.0029289999999999997],[0,0],[0,0],[0,0],[0,0]]},"bardM2|pawnshop_winklepickers|footL":{"x":1,"y":7,"w":88,"h":88,"a":0,"corners":[[0.053370999999999995,-0.114938],[0.085393,0.035671],[0,0],[-0.039139,0.055487999999999996]],"edges":[[0,0],[0,0],[-0.010674,-0.08125],[0,0],[0,0],[0,0],[0,0],[-0.06404499999999999,0.025762],[0,0],[0,0],[0,0],[0,0]]},"bardM2|pawnshop_winklepickers|footR":{"x":-2,"y":-27,"w":88,"h":88,"a":0,"corners":[[-0.098338,0.15162599999999998],[-0.102271,-0.022744],[0.082603,0.20279999999999998],[0,0]],"edges":[[0,0],[0,0],[0.039334999999999995,-0.018952999999999998],[0.003934,0.009477],[0,0],[-0.055069,0.0037909999999999997],[0,0],[0.059003,0],[0,0],[0,0],[0,0],[0,0]]},"bardM2|torch|offhand":{"x":19,"y":45,"w":132,"h":132,"a":-12},"bardM2|dead_bards_lute|mainhand":{"x":-24,"y":-162,"w":190,"h":190,"a":0}},"savedAt":1797452894421,"handSource98":"local","origins96":{"bardM2|someone_hat|head":"bardM","bardM2|old_gypsy_shirt|chest":"bardM","bardM2|pawnshop_winklepickers|footL":"bardM","bardM2|pawnshop_winklepickers|footR":"bardM","bardM2|torch|offhand":"bardM","bardM2|dead_bards_lute|mainhand":"bardM"}}}},"bardF":{"selected":"bard","sets":{"bard":{"gear":{"head":"someone_hat","chest":"old_gypsy_shirt","belt":"favorite_belt","gloves":"grandmother_bracers","feet":"pawnshop_winklepickers","mainhand":"daddy_old_lute"},"active":["head","chest","gloves","belt","feet","mainhand"],"adjust":{"bardF|someone_hat|head":{"x":-1,"y":-10,"w":92,"h":92,"a":0},"bardF|daddy_old_lute|mainhand":{"x":-42,"y":-89,"w":181,"h":181,"a":0},"bardF|grandmother_bracers|handR":{"x":13,"y":-7,"w":101,"h":101,"a":-33},"bardF|old_gypsy_shirt|chest":{"x":4,"y":-3,"w":100,"h":100,"a":0},"bardF|favorite_belt|belt":{"x":2,"y":-11,"w":100,"h":100,"a":0,"corners":[[0.008764,0.011715],[0.047325,-0.0035139999999999998],[0,0],[0,0]],"edges":[[0,0],[0,0],[-0.013146,0.010543],[0,0],[0,0],[0,0],[0,0],[-0.015337,0.0029289999999999997],[0,0],[0,0],[0,0],[0,0]]},"bardF|pawnshop_winklepickers|footL":{"x":1,"y":7,"w":88,"h":88,"a":0,"corners":[[0.053370999999999995,-0.114938],[0.085393,0.035671],[0,0],[-0.039139,0.055487999999999996]],"edges":[[0,0],[0,0],[-0.010674,-0.100578],[0,0],[0,0],[0,0],[0,0],[-0.037114999999999995,0.025762],[0,0],[0,0],[0,0],[0,0]]},"bardF|pawnshop_winklepickers|footR":{"x":-2,"y":-27,"w":88,"h":88,"a":0,"corners":[[-0.098338,0.15162599999999998],[-0.102271,-0.022744],[0.082603,0.20279999999999998],[0,0]],"edges":[[0,0],[0,0],[0.039334999999999995,-0.018952999999999998],[0.003934,0.009477],[0,0],[-0.055069,0.0037909999999999997],[0,0],[0.059003,0],[0,0],[0,0],[0,0],[0,0]]},"bardF|torch|offhand":{"x":19,"y":45,"w":132,"h":132,"a":-12},"bardF|dead_bards_lute|mainhand":{"x":-24,"y":-162,"w":190,"h":190,"a":0},"bardF|grandmother_bracers|handL":{"x":-9,"y":-1,"w":100,"h":100,"a":24}},"savedAt":1797452888813,"handSource98":"local","origins96":{"bardF|old_gypsy_shirt|chest":"bardM","bardF|favorite_belt|belt":"bardM2","bardF|pawnshop_winklepickers|footR":"bardM","bardF|torch|offhand":"bardM","bardF|dead_bards_lute|mainhand":"bardM"}}}},"priestM":{"selected":"mage","sets":{"warrior":{"gear":{"head":"rusty_helmet","chest":"chainmail","feet":"iron_boots","belt":"iron_belt","gloves":"old_plated_gloves","mainhand":"rusty_sword"},"active":["head","chest","gloves","belt","feet","mainhand"],"adjust":{"priestM|stick_staff|mainhand":{"x":0,"y":0,"w":120,"h":120,"a":0},"priestM|rusty_helmet|head":{"x":0,"y":0,"w":92,"h":92,"a":0,"edges":[[0,0],[0,0],[0.05005,0.008936],[0.018351,0.004274],[0,0],[0,0],[-0.030586,0.004274],[-0.030586,0],[0,0],[0,0],[0,0],[0,0]]},"priestM|chainmail|chest":{"x":0,"y":25,"w":110,"h":110,"a":0,"corners":[[-0.002444,0.040752],[0.021998,0.072447],[-0.019554,-0.144895],[0.014665,-0.185646]],"edges":[[0.029085999999999997,-0.033224],[-0.029942,-0.052638],[0,0],[-0.018331999999999998,-0.0033959999999999997],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},"priestM|rusty_sword|mainhand":{"x":0,"y":0,"w":115,"h":115,"a":0},"priestM|wooden_shield|offhand":{"x":-5,"y":-26,"w":138,"h":138,"a":-5},"priestM|iron_boots|footR":{"x":-2,"y":2,"w":88,"h":88,"a":-1,"corners":[[-0.02208,0.166071],[0.010048999999999999,0.097326],[0.020975999999999998,0.018127],[0,0]],"edges":[[0,0],[0,0],[0,0],[0,0],[-0.004301,0.035813],[-0.043602999999999996,0.020014999999999998],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},"priestM|iron_boots|footL":{"x":0,"y":0,"w":88,"h":88,"a":0,"corners":[[0.026208,0.208301],[-0.053,0.194414],[0,0],[-0.008154,0.046044999999999996]],"edges":[[0,0],[0,0],[0,0],[0.032615,-0.025581],[0.020385,0],[-0.012230999999999999,0.038370999999999995],[-0.097846,-0.089533],[-0.020385,-0.08441599999999999],[0,0],[0,0],[0,0],[0,0]]},"priestM|rusty_axe|mainhand":{"x":0,"y":0,"w":126,"h":126,"a":0},"priestM|ambrosia_wand|mainhand":{"x":0,"y":0,"w":120,"h":120,"a":0},"priestM|dried_frog|offhand":{"x":-9,"y":81,"w":190,"h":190,"a":0},"priestM|torch|offhand":{"x":9,"y":34,"w":120,"h":120,"a":-13}},"savedAt":1797456373142,"handSource98":"local","origins96":{"priestM|stick_staff|mainhand":"mageM:mage"}},"mage":{"gear":{"head":"linen_hat","chest":"old_robe","feet":"worn_shoes","belt":"old_belt","gloves":"old_gloves","offhand":"torch"},"active":["head","chest","gloves","belt","feet","offhand"],"adjust":{"priestM|stick_staff|mainhand":{"x":0,"y":0,"w":120,"h":120,"a":0},"priestM|linen_hat|head":{"x":1,"y":-3,"w":96,"h":96,"a":0},"priestM|old_robe|chest":{"x":6,"y":-29,"w":96,"h":96,"a":0,"corners":[[-0.001567,0.021376],[0.018808,0.019431999999999998],[0,0],[0,0]],"edges":[[-0.007837,-0.009715999999999999],[0,-0.011659],[0,0],[0,0],[0,0],[0,0],[-0.012539,0.038865],[0,0],[0,0],[0,0],[0,0],[0,0]]},"priestM|old_belt|belt":{"x":6,"y":-1,"w":100,"h":100,"a":0,"corners":[[0.015436,0.014542999999999999],[0,0],[0,0],[0,0]]},"priestM|worn_shoes|footL":{"x":1,"y":-3,"w":88,"h":88,"a":0,"corners":[[0,0],[0,0],[0,0],[-0.030697,0.087558]]},"priestM|worn_shoes|footR":{"x":1,"y":0,"w":92,"h":92,"a":0,"edges":[[0,0],[0,0],[0,0],[0,0],[0,0],[-0.038997,0.041876],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},"priestM|dried_frog|offhand":{"x":-12,"y":106,"w":190,"h":190,"a":0},"priestM|ambrosia_wand|mainhand":{"x":0,"y":0,"w":120,"h":120,"a":0},"priestM|torch|offhand":{"x":0,"y":0,"w":115,"h":115,"a":-9},"priestM|wooden_shield|offhand":{"x":-9,"y":-46,"w":158,"h":158,"a":-5}},"savedAt":1797456603970,"handSource98":"local","origins96":{"priestM|stick_staff|mainhand":"mageM:mage"}}}},"mageM":{"selected":"mage","sets":{"mage":{"gear":{"head":"linen_hat","chest":"old_robe","feet":"worn_shoes","belt":"old_belt","gloves":"old_gloves","offhand":"dried_frog","mainhand":"ambrosia_wand"},"active":["head","chest","gloves","belt","feet","offhand","mainhand"],"adjust":{"mageM|linen_hat|head":{"x":3,"y":1,"w":92,"h":92,"a":0},"mageM|old_robe|chest":{"x":23,"y":-15,"w":96,"h":96,"a":0,"corners":[[0,0],[0.028881999999999998,-0.0010609999999999999],[-0.018803,0.038683999999999996],[-0.057328,0.036173]],"edges":[[-0.010831,-0.0042439999999999995],[-0.037908,-0.02047],[0.003384,0.015406999999999999],[0,0],[0,0],[0,0],[-0.055958999999999995,0.014855],[-0.051146,0.007737],[0,0],[0,0],[0,0],[0,0]]},"mageM|old_belt|belt":{"x":0,"y":0,"w":100,"h":100,"a":0,"corners":[[-0.028116,0.0060739999999999995],[0,0],[0,0],[0,0]]},"mageM|worn_shoes|footR":{"x":0,"y":0,"w":84,"h":84,"a":0,"corners":[[0,0],[0,0],[0.055911999999999996,0.048812],[0,0]],"edges":[[0,0],[0,0],[0,0],[0.006212,0.053693],[0,0.122031],[-0.080762,0.024406],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},"mageM|worn_shoes|footL":{"x":0,"y":0,"w":92,"h":92,"a":0,"corners":[[0,0],[0,0],[0,0],[-0.047334,0.055649]]},"mageM|stick_staff|mainhand":{"x":0,"y":0,"w":120,"h":120,"a":0},"mageM|torch|offhand":{"x":12,"y":14,"w":105,"h":105,"a":-14},"mageM|dried_frog|offhand":{"x":-43,"y":83,"w":190,"h":190,"a":0},"mageM|old_gloves|handR":{"x":0,"y":0,"w":100,"h":100,"a":0,"edges":[[0,0],[0,0],[0,0],[0,0],[0,0],[-0.025512999999999997,0.040049],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},"mageM|ambrosia_wand|mainhand":{"x":0,"y":0,"w":115,"h":115,"a":0}},"savedAt":1797455597930,"handSource98":"local"}}},"mageF1":{"selected":"mage","sets":{"mage":{"gear":{"head":"linen_hat","chest":"old_robe","feet":"worn_shoes","belt":"old_belt","gloves":"old_gloves","mainhand":"ambrosia_wand","offhand":"torch"},"active":["head","chest","gloves","belt","feet","mainhand","offhand"],"adjust":{"mageF1|linen_hat|head":{"x":3,"y":1,"w":84,"h":84,"a":0},"mageF1|old_robe|chest":{"x":23,"y":-15,"w":96,"h":96,"a":0,"corners":[[0,0],[0.028881999999999998,-0.0010609999999999999],[-0.018803,0.038683999999999996],[-0.040692,0.039805]],"edges":[[-0.033226,0.006084],[-0.032309,0.0033629999999999997],[0.017461,-0.009106999999999999],[0.017915999999999998,-0.001816],[0,0],[0,0],[-0.055958999999999995,0.014855],[-0.026830999999999997,0.008645],[0,0],[0,0],[0,0],[0,0]]},"mageF1|old_belt|belt":{"x":0,"y":0,"w":88,"h":88,"a":0,"corners":[[-0.028116,0.0060739999999999995],[0,0],[0,0],[0,0]]},"mageF1|worn_shoes|footR":{"x":0,"y":0,"w":84,"h":84,"a":0,"corners":[[0.037965,0.056378],[0,0],[0.19258599999999998,-0.022942],[-0.045558,0.076879]],"edges":[[-0.121488,-0.005124999999999999],[0,0],[0,0],[0.006212,0.053693],[-0.022779,-0.047103],[-0.080762,0.024406],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},"mageF1|worn_shoes|footL":{"x":0,"y":0,"w":92,"h":92,"a":0,"corners":[[0,0],[0,0],[0,0],[-0.047334,0.055649]]},"mageF1|stick_staff|mainhand":{"x":0,"y":0,"w":126,"h":126,"a":0},"mageF1|torch|offhand":{"x":12,"y":14,"w":115,"h":115,"a":-12},"mageF1|dried_frog|offhand":{"x":-9,"y":64,"w":190,"h":190,"a":0},"mageF1|old_gloves|handR":{"x":0,"y":0,"w":100,"h":100,"a":0,"edges":[[0,0],[0,0],[0,0],[0,0],[0,0],[-0.025512999999999997,0.040049],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},"mageF1|ambrosia_wand|mainhand":{"x":0,"y":0,"w":105,"h":105,"a":0}},"savedAt":1797455614643,"handSource98":"local","origins96":{"mageF1|worn_shoes|footL":"mageM","mageF1|old_gloves|handR":"mageM"}}}},"mageF2":{"selected":"mage","sets":{"mage":{"gear":{"head":"linen_hat","chest":"old_robe","feet":"worn_shoes","belt":"old_belt","gloves":"old_gloves","mainhand":"stick_staff"},"active":["head","chest","gloves","belt","feet","mainhand"],"adjust":{"mageF2|linen_hat|head":{"x":-4,"y":2,"w":84,"h":84,"a":-9},"mageF2|old_robe|chest":{"x":23,"y":-15,"w":96,"h":96,"a":0,"corners":[[0.005608999999999999,0.002748],[0.028881999999999998,-0.0010609999999999999],[-0.008987,0.042348],[-0.05191,0.033393]],"edges":[[-0.033226,0.006084],[-0.032309,0.0033629999999999997],[0.009047,-0.0036109999999999996],[0.017915999999999998,-0.001816],[0,0],[0.007011,0.0073279999999999994],[-0.055958999999999995,0.014855],[-0.043518,0.004798],[0,0],[0,0],[0,0],[0,0]]},"mageF2|old_belt|belt":{"x":0,"y":0,"w":88,"h":88,"a":0,"corners":[[-0.028116,0.0060739999999999995],[0,0],[0,0],[0,0]]},"mageF2|worn_shoes|footR":{"x":0,"y":0,"w":76,"h":76,"a":0,"corners":[[0.037965,0.056378],[0,0],[0.19258599999999998,-0.022942],[-0.045558,0.076879]],"edges":[[-0.18442999999999998,-0.028728],[0,0],[0,0],[0.006212,0.053693],[-0.022779,-0.047103],[-0.080762,0.024406],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},"mageF2|worn_shoes|footL":{"x":0,"y":0,"w":88,"h":88,"a":0,"corners":[[0,0],[0,0],[0,0],[-0.047334,0.055649]],"edges":[[0,0],[0,0],[0,0],[0,0],[0,0.041891],[-0.01812,0.083783],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},"mageF2|stick_staff|mainhand":{"x":0,"y":0,"w":126,"h":126,"a":0},"mageF2|torch|offhand":{"x":12,"y":14,"w":115,"h":115,"a":-12},"mageF2|dried_frog|offhand":{"x":-9,"y":64,"w":190,"h":190,"a":0},"mageF2|old_gloves|handR":{"x":0,"y":0,"w":96,"h":96,"a":0,"edges":[[0,0],[0,0],[0,0],[0,0],[0,0],[-0.025512999999999997,0.040049],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},"mageF2|ambrosia_wand|mainhand":{"x":0,"y":0,"w":105,"h":105,"a":0}},"savedAt":1797456159652,"handSource98":"mageM","origins96":{"mageF2|old_belt|belt":"mageF1","mageF2|stick_staff|mainhand":"mageF1","mageF2|torch|offhand":"mageF1","mageF2|dried_frog|offhand":"mageF1","mageF2|ambrosia_wand|mainhand":"mageF1"}}}},"priestF":{"selected":"mage","sets":{"warrior":{"gear":{"head":"rusty_helmet","chest":"chainmail","feet":"iron_boots","belt":"iron_belt","gloves":"old_plated_gloves","mainhand":"rusty_sword","offhand":"wooden_shield"},"active":["head","chest","gloves","belt","feet","mainhand","offhand"],"adjust":{"priestF|stick_staff|mainhand":{"x":0,"y":0,"w":120,"h":120,"a":0},"priestF|rusty_helmet|head":{"x":0,"y":0,"w":92,"h":92,"a":0,"edges":[[0,0],[0,0],[0.05005,0.008936],[0.018351,0.004274],[0,0],[0,0],[-0.030586,0.004274],[-0.030586,0],[0,0],[0,0],[0,0],[0,0]]},"priestF|chainmail|chest":{"x":0,"y":25,"w":110,"h":110,"a":0,"corners":[[-0.002444,0.040752],[0.021998,0.072447],[-0.019554,-0.144895],[0.014665,-0.185646]],"edges":[[0.029085999999999997,-0.033224],[-0.029942,-0.052638],[0,0],[-0.018331999999999998,-0.0033959999999999997],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},"priestF|rusty_sword|mainhand":{"x":0,"y":0,"w":115,"h":115,"a":0},"priestF|wooden_shield|offhand":{"x":-5,"y":-26,"w":138,"h":138,"a":-5},"priestF|iron_boots|footR":{"x":-2,"y":2,"w":88,"h":88,"a":-1,"corners":[[-0.02208,0.166071],[0.010048999999999999,0.097326],[0.020975999999999998,0.018127],[0,0]],"edges":[[0,0],[0,0],[0,0],[0,0],[-0.004301,0.035813],[-0.043602999999999996,0.020014999999999998],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},"priestF|iron_boots|footL":{"x":0,"y":0,"w":88,"h":88,"a":0,"corners":[[0.026208,0.208301],[-0.053,0.194414],[0,0],[-0.008154,0.046044999999999996]],"edges":[[0,0],[0,0],[0,0],[0.032615,-0.025581],[0.020385,0],[-0.012230999999999999,0.038370999999999995],[-0.097846,-0.089533],[-0.020385,-0.08441599999999999],[0,0],[0,0],[0,0],[0,0]]},"priestF|rusty_axe|mainhand":{"x":0,"y":0,"w":126,"h":126,"a":0},"priestF|ambrosia_wand|mainhand":{"x":0,"y":0,"w":120,"h":120,"a":0},"priestF|dried_frog|offhand":{"x":-9,"y":81,"w":190,"h":190,"a":0},"priestF|torch|offhand":{"x":9,"y":34,"w":120,"h":120,"a":-13}},"savedAt":0,"origins96":{"priestF|stick_staff|mainhand":"mageM:mage","priestF|rusty_helmet|head":"priestM","priestF|chainmail|chest":"priestM","priestF|rusty_sword|mainhand":"priestM","priestF|wooden_shield|offhand":"priestM","priestF|iron_boots|footR":"priestM","priestF|iron_boots|footL":"priestM","priestF|rusty_axe|mainhand":"priestM","priestF|ambrosia_wand|mainhand":"priestM","priestF|dried_frog|offhand":"priestM","priestF|torch|offhand":"priestM"}},"mage":{"gear":{"head":"linen_hat","chest":"old_robe","feet":"worn_shoes","belt":"old_belt","gloves":"old_gloves","mainhand":"rusty_axe","offhand":"torch"},"active":["head","chest","gloves","belt","feet","mainhand","offhand"],"adjust":{"priestF|stick_staff|mainhand":{"x":0,"y":0,"w":120,"h":120,"a":0},"priestF|linen_hat|head":{"x":1,"y":-3,"w":96,"h":96,"a":0},"priestF|old_robe|chest":{"x":17,"y":-32,"w":96,"h":96,"a":0,"corners":[[0.005464999999999999,0.017425],[-0.016336,0.032319],[-0.0030559999999999997,0.038661],[-0.059591,0.044674]],"edges":[[-0.007837,-0.009715999999999999],[-0.013751999999999999,-0.009941],[0.015279999999999998,-0.017183],[0,0],[0.0015279999999999998,0.038661],[0.009167999999999999,0.021478],[-0.012539,0.038865],[-0.044310999999999996,0.018042],[0,0],[0,0],[0,0],[0,0]]},"priestF|old_belt|belt":{"x":6,"y":-1,"w":100,"h":100,"a":0,"corners":[[0.015436,0.014542999999999999],[0,0],[0,0],[0,0]]},"priestF|worn_shoes|footL":{"x":1,"y":-3,"w":80,"h":80,"a":0,"corners":[[-0.07321799999999999,-0.0419],[0,0],[0,0],[-0.074628,0.187071]]},"priestF|worn_shoes|footR":{"x":-1,"y":-17,"w":80,"h":80,"a":1,"corners":[[0.0691,0.188416],[0,0],[0.118034,0.08309899999999999],[0,0]],"edges":[[0,0],[0,0],[0,0],[0.011763,0.052825],[0.082341,0.228908],[-0.080167,0.10790699999999999],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},"priestF|dried_frog|offhand":{"x":-12,"y":106,"w":190,"h":190,"a":0},"priestF|ambrosia_wand|mainhand":{"x":0,"y":0,"w":120,"h":120,"a":0},"priestF|torch|offhand":{"x":7,"y":5,"w":110,"h":110,"a":-10},"priestF|rusty_axe|mainhand":{"x":0,"y":0,"w":126,"h":126,"a":0},"priestF|rusty_sword|mainhand":{"x":-7,"y":14,"w":138,"h":138,"a":0},"priestF|wooden_shield|offhand":{"x":0,"y":0,"w":165,"h":165,"a":-5}},"savedAt":1797456585350,"handSource98":"local","origins96":{"priestF|stick_staff|mainhand":"mageM:mage","priestF|linen_hat|head":"priestM","priestF|old_belt|belt":"priestM","priestF|dried_frog|offhand":"priestM","priestF|ambrosia_wand|mainhand":"priestM"}}}},"archerM":{"selected":"archer","sets":{"archer":{"gear":{"head":"leather_hood","chest":"leather_jacket","feet":"leather_boots","belt":"leather_belt","gloves":"leather_gloves","offhand":"torch"},"active":["head","chest","gloves","belt","feet","offhand"],"adjust":{"archerM|leather_jacket|chest":{"x":1,"y":-16,"w":92,"h":92,"a":0,"corners":[[0,0],[0,0],[0.028272,0.00955],[-0.021204,-0.007163]],"edges":[[-0.014136,0],[0,0],[0.028272,-0.002388],[0.042408,0.011937999999999999],[0,0],[0,0],[-0.021204,0.026262999999999998],[-0.040052,0],[0,0],[0,0],[0,0],[0,0]]},"archerM|leather_hood|head":{"x":-1,"y":5,"w":92,"h":92,"a":0},"archerM|long_bow|mainhand":{"x":0,"y":0,"w":126,"h":126,"a":-175},"archerM|leather_boots|footL":{"x":-1,"y":14,"w":92,"h":92,"a":0,"corners":[[0.138533,-0.09873499999999999],[0,0],[0,0],[0,0]]},"archerM|leather_boots|footR":{"x":3,"y":12,"w":84,"h":84,"a":0,"corners":[[-0.046022999999999994,-0.027507],[-0.12970099999999998,-0.156445],[0.041839,0.068767],[0,0]],"edges":[[0,0],[0,0],[0.07531,0.015472999999999999],[0,0],[-0.07531,0.015472999999999999],[-0.025103,-0.02063],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},"archerM|short_bow|mainhand":{"x":-3,"y":-7,"w":138,"h":138,"a":-170},"archerM|torch|offhand":{"x":7,"y":21,"w":115,"h":115,"a":-11}},"savedAt":1797457871089,"handSource98":"local"}}},"archerF":{"selected":"archer","sets":{"archer":{"gear":{"head":"leather_hood","chest":"leather_jacket","feet":"leather_boots","belt":"leather_belt","gloves":"leather_gloves","offhand":"torch"},"active":["head","chest","gloves","belt","feet","offhand"],"adjust":{"archerF|leather_jacket|chest":{"x":9,"y":-33,"w":84,"h":84,"a":0,"corners":[[-0.050196,0.043311999999999996],[0,0],[0.028272,0.00955],[-0.079326,0.004868]],"edges":[[-0.056406,0.021655999999999998],[0,0],[0.028272,-0.002388],[-0.0025039999999999997,0.129844],[0,0],[0,0],[-0.005353,0.050324999999999995],[-0.040052,0],[0,0],[0,0],[0,0],[0,0]]},"archerF|leather_hood|head":{"x":-1,"y":5,"w":84,"h":84,"a":0},"archerF|long_bow|mainhand":{"x":0,"y":0,"w":126,"h":126,"a":-175},"archerF|leather_boots|footL":{"x":-6,"y":19,"w":88,"h":88,"a":0,"corners":[[0.133541,-0.12365],[0.029952999999999997,-0.031709],[0,0],[-0.019969,0.01359]]},"archerF|leather_boots|footR":{"x":3,"y":12,"w":80,"h":80,"a":0,"corners":[[-0.046022999999999994,-0.027507],[-0.12970099999999998,-0.156445],[0.07853099999999999,0.090293],[0,0]],"edges":[[0,0],[0,0],[0.07531,0.015472999999999999],[0,0],[-0.07531,0.015472999999999999],[-0.025103,-0.02063],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},"archerF|short_bow|mainhand":{"x":-3,"y":-7,"w":138,"h":138,"a":-170},"archerF|torch|offhand":{"x":7,"y":21,"w":115,"h":115,"a":-11},"archerF|leather_gloves|handR":{"x":0,"y":0,"w":96,"h":96,"a":0,"edges":[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[-0.010764,-0.006228999999999999],[0,0],[0,0],[0,0],[0,0],[0,0]]},"archerF|leather_gloves|handL":{"x":0,"y":0,"w":92,"h":92,"a":0,"edges":[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[-0.0056159999999999995,-0.032497],[0,0],[0,0],[0,0],[0,0],[0,0]]}},"savedAt":1797457955488,"handSource98":"local","origins96":{"archerF|long_bow|mainhand":"archerM","archerF|short_bow|mainhand":"archerM","archerF|torch|offhand":"archerM"}}}},"rogueM":{"selected":"archer","sets":{"archer":{"gear":{"head":"leather_hood","chest":"leather_jacket","feet":"leather_boots","belt":"leather_belt","gloves":"leather_gloves","mainhand":"rusty_dagger_off","offhand":"hunting_knife"},"active":["head","chest","gloves","belt","feet","mainhand","offhand"],"adjust":{"rogueM|leather_hood|head":{"x":-7,"y":9,"w":84,"h":84,"a":0},"rogueM|leather_jacket|chest":{"x":-2,"y":-1,"w":100,"h":100,"a":0,"corners":[[0.058523,0.039538],[-0.002168,0.021965],[0,0],[0,0]],"edges":[[-0.045517999999999996,-0.0065899999999999995],[0,0],[0,0],[-0.0043349999999999994,-0.008786],[0,0],[0,0],[0.0043349999999999994,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},"rogueM|leather_belt|belt":{"x":0,"y":0,"w":100,"h":100,"a":0,"corners":[[-0.043126,-0.012456],[0,0],[0,0],[0,0]]},"rogueM|rusty_dagger|mainhand":{"x":-15,"y":-2,"w":126,"h":126,"a":10},"rogueM|leather_gloves|handR":{"x":0,"y":0,"w":96,"h":96,"a":0},"rogueM|hunting_knife|offhand":{"x":0,"y":0,"w":127,"h":127,"a":5},"rogueM|rusty_dagger_off|offhand":{"x":5,"y":15,"w":115,"h":115,"a":-13},"rogueM|rusty_dagger|offhand":{"x":8,"y":-20,"w":100,"h":100,"a":169},"rogueM|torch|offhand":{"x":7,"y":17,"w":105,"h":105,"a":-12},"rogueM|leather_boots|footR":{"x":2,"y":4,"w":88,"h":88,"a":0,"corners":[[-0.047924999999999995,0.011486999999999999],[-0.167737,-0.09518],[0.027955999999999998,0.042667],[0,0]],"edges":[[0,0],[0,0],[0,0],[0,0],[-0.055911999999999996,0.052513],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},"rogueM|leather_boots|footL":{"x":1,"y":21,"w":88,"h":88,"a":0,"corners":[[0.127588,-0.178919],[0.013793,-0.032687],[0,0],[-0.055173,0.036128]]},"rogueM|hunting_knife|mainhand":{"x":-21,"y":-18,"w":126,"h":126,"a":173},"rogueM|rusty_dagger_off|mainhand":{"x":-13,"y":-21,"w":120,"h":120,"a":-171},"rogueM|leather_gloves|handL":{"x":0,"y":3,"w":96,"h":96,"a":0},"rogueM|long_bow|mainhand":{"x":0,"y":0,"w":126,"h":126,"a":-175},"rogueM|short_bow|mainhand":{"x":-3,"y":-7,"w":138,"h":138,"a":-170}},"savedAt":1797457778382,"handSource98":"local","origins96":{"rogueM|long_bow|mainhand":"archerM:archer","rogueM|short_bow|mainhand":"archerM:archer"}}}},"rogueF":{"selected":"archer","sets":{"archer":{"gear":{"head":"leather_hood","chest":"leather_jacket","feet":"leather_boots","belt":"leather_belt","gloves":"leather_gloves","mainhand":"hunting_knife","offhand":"rusty_dagger"},"active":["head","chest","gloves","belt","feet","mainhand","offhand"],"adjust":{"rogueF|leather_hood|head":{"x":2,"y":1,"w":80,"h":80,"a":0},"rogueF|leather_jacket|chest":{"x":-2,"y":-1,"w":96,"h":96,"a":-2,"corners":[[0.035406,0.018483],[0.014013999999999999,-0.009616999999999999],[0.030032999999999997,0.0009549999999999999],[-0.043585,-0.017573]],"edges":[[-0.045517999999999996,-0.0065899999999999995],[0,0],[0,0],[-0.005142,0.012256],[0,0],[0,0],[-0.007222999999999999,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},"rogueF|leather_belt|belt":{"x":0,"y":0,"w":100,"h":100,"a":0,"corners":[[-0.043126,-0.012456],[0,0],[0,0],[0,0]]},"rogueF|rusty_dagger|mainhand":{"x":-15,"y":-2,"w":126,"h":126,"a":10},"rogueF|leather_gloves|handR":{"x":0,"y":0,"w":96,"h":96,"a":0},"rogueF|hunting_knife|offhand":{"x":0,"y":0,"w":127,"h":127,"a":5},"rogueF|rusty_dagger_off|offhand":{"x":5,"y":15,"w":115,"h":115,"a":-13},"rogueF|rusty_dagger|offhand":{"x":8,"y":-20,"w":100,"h":100,"a":169},"rogueF|torch|offhand":{"x":7,"y":17,"w":105,"h":105,"a":-10},"rogueF|leather_boots|footR":{"x":5,"y":7,"w":80,"h":80,"a":0,"corners":[[-0.12742499999999998,-0.012431],[-0.088237,-0.126273],[0.052418,0.090503],[0,0]],"edges":[[0,0],[0,0],[0.061154,0.002392],[0,0],[-0.055911999999999996,0.052513],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},"rogueF|leather_boots|footL":{"x":0,"y":36,"w":76,"h":76,"a":0,"corners":[[0.040881999999999995,-0.307426],[0.11784,-0.148081],[0,0],[-0.118757,0.057109]]},"rogueF|hunting_knife|mainhand":{"x":-21,"y":-18,"w":126,"h":126,"a":173},"rogueF|rusty_dagger_off|mainhand":{"x":-13,"y":-21,"w":120,"h":120,"a":-171},"rogueF|leather_gloves|handL":{"x":0,"y":3,"w":96,"h":96,"a":0},"rogueF|long_bow|mainhand":{"x":0,"y":0,"w":126,"h":126,"a":-175},"rogueF|short_bow|mainhand":{"x":-3,"y":-7,"w":138,"h":138,"a":-170}},"savedAt":1797457463277,"handSource98":"local","origins96":{"rogueF|leather_belt|belt":"rogueM","rogueF|rusty_dagger|mainhand":"rogueM","rogueF|leather_gloves|handR":"rogueM","rogueF|hunting_knife|offhand":"rogueM","rogueF|rusty_dagger_off|offhand":"rogueM","rogueF|rusty_dagger|offhand":"rogueM","rogueF|hunting_knife|mainhand":"rogueM","rogueF|rusty_dagger_off|mainhand":"rogueM","rogueF|leather_gloves|handL":"rogueM","rogueF|long_bow|mainhand":"archerM:archer","rogueF|short_bow|mainhand":"archerM:archer"}}}},"priestF2":{"selected":"mage","sets":{"warrior":{"gear":{"head":"rusty_helmet","chest":"chainmail","feet":"iron_boots","belt":"iron_belt","gloves":"old_plated_gloves","mainhand":"rusty_sword","offhand":"wooden_shield"},"active":["head","chest","gloves","belt","feet","mainhand","offhand"],"adjust":{"priestF2|stick_staff|mainhand":{"x":0,"y":0,"w":120,"h":120,"a":0},"priestF2|rusty_helmet|head":{"x":0,"y":0,"w":92,"h":92,"a":0,"edges":[[0,0],[0,0],[0.05005,0.008936],[0.018351,0.004274],[0,0],[0,0],[-0.030586,0.004274],[-0.030586,0],[0,0],[0,0],[0,0],[0,0]]},"priestF2|chainmail|chest":{"x":0,"y":25,"w":110,"h":110,"a":0,"corners":[[-0.002444,0.040752],[0.021998,0.072447],[-0.019554,-0.144895],[0.014665,-0.185646]],"edges":[[0.029085999999999997,-0.033224],[-0.029942,-0.052638],[0,0],[-0.018331999999999998,-0.0033959999999999997],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},"priestF2|rusty_sword|mainhand":{"x":0,"y":0,"w":115,"h":115,"a":0},"priestF2|wooden_shield|offhand":{"x":-5,"y":-26,"w":138,"h":138,"a":-5},"priestF2|iron_boots|footR":{"x":-2,"y":2,"w":88,"h":88,"a":-1,"corners":[[-0.02208,0.166071],[0.010048999999999999,0.097326],[0.020975999999999998,0.018127],[0,0]],"edges":[[0,0],[0,0],[0,0],[0,0],[-0.004301,0.035813],[-0.043602999999999996,0.020014999999999998],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},"priestF2|iron_boots|footL":{"x":0,"y":0,"w":88,"h":88,"a":0,"corners":[[0.026208,0.208301],[-0.053,0.194414],[0,0],[-0.008154,0.046044999999999996]],"edges":[[0,0],[0,0],[0,0],[0.032615,-0.025581],[0.020385,0],[-0.012230999999999999,0.038370999999999995],[-0.097846,-0.089533],[-0.020385,-0.08441599999999999],[0,0],[0,0],[0,0],[0,0]]},"priestF2|rusty_axe|mainhand":{"x":0,"y":0,"w":126,"h":126,"a":0},"priestF2|ambrosia_wand|mainhand":{"x":0,"y":0,"w":120,"h":120,"a":0},"priestF2|dried_frog|offhand":{"x":-9,"y":81,"w":190,"h":190,"a":0},"priestF2|torch|offhand":{"x":9,"y":34,"w":120,"h":120,"a":-13}},"savedAt":0,"origins96":{"priestF2|stick_staff|mainhand":"mageM:mage","priestF2|rusty_helmet|head":"priestM","priestF2|chainmail|chest":"priestM","priestF2|rusty_sword|mainhand":"priestM","priestF2|wooden_shield|offhand":"priestM","priestF2|iron_boots|footR":"priestM","priestF2|iron_boots|footL":"priestM","priestF2|rusty_axe|mainhand":"priestM","priestF2|ambrosia_wand|mainhand":"priestM","priestF2|dried_frog|offhand":"priestM","priestF2|torch|offhand":"priestM"}},"mage":{"gear":{"head":"linen_hat","chest":"old_robe","feet":"worn_shoes","belt":"old_belt","gloves":"old_gloves","mainhand":"rusty_axe","offhand":"dried_frog"},"active":["head","chest","gloves","belt","feet","mainhand","offhand"],"adjust":{"priestF2|stick_staff|mainhand":{"x":0,"y":0,"w":120,"h":120,"a":0},"priestF2|linen_hat|head":{"x":5,"y":-6,"w":88,"h":88,"a":0},"priestF2|old_robe|chest":{"x":24,"y":-37,"w":96,"h":96,"a":0,"corners":[[0.005464999999999999,0.017425],[-0.016336,0.032319],[-0.0030559999999999997,0.038661],[-0.059591,0.044674]],"edges":[[-0.007837,-0.009715999999999999],[-0.013751999999999999,-0.009941],[0.015279999999999998,-0.017183],[0,0],[0.0015279999999999998,0.038661],[0.009167999999999999,0.021478],[-0.012539,0.038865],[-0.044310999999999996,0.018042],[0,0],[0,0],[0,0],[0,0]]},"priestF2|old_belt|belt":{"x":6,"y":-1,"w":100,"h":100,"a":0,"corners":[[0.015436,0.014542999999999999],[0,0],[0,0],[0,0]]},"priestF2|worn_shoes|footL":{"x":1,"y":-3,"w":80,"h":80,"a":0,"corners":[[-0.07321799999999999,-0.0419],[0,0],[0,0],[-0.074628,0.187071]]},"priestF2|worn_shoes|footR":{"x":-1,"y":-17,"w":80,"h":80,"a":1,"corners":[[0.0691,0.188416],[0,0],[0.118034,0.08309899999999999],[0,0]],"edges":[[0,0],[0,0],[0,0],[0.011763,0.052825],[0.082341,0.228908],[-0.080167,0.10790699999999999],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},"priestF2|dried_frog|offhand":{"x":-10,"y":82,"w":190,"h":190,"a":0},"priestF2|ambrosia_wand|mainhand":{"x":0,"y":0,"w":120,"h":120,"a":0},"priestF2|torch|offhand":{"x":7,"y":5,"w":110,"h":110,"a":-10},"priestF2|rusty_axe|mainhand":{"x":0,"y":0,"w":132,"h":132,"a":0},"priestF2|rusty_sword|mainhand":{"x":-7,"y":14,"w":138,"h":138,"a":0},"priestF2|wooden_shield|offhand":{"x":0,"y":0,"w":165,"h":165,"a":-5}},"savedAt":1797457196317,"handSource98":"local","origins96":{"priestF2|stick_staff|mainhand":"mageM:mage","priestF2|old_belt|belt":"priestM","priestF2|worn_shoes|footL":"priestF","priestF2|worn_shoes|footR":"priestF","priestF2|ambrosia_wand|mainhand":"priestM","priestF2|torch|offhand":"priestF","priestF2|rusty_sword|mainhand":"priestF","priestF2|wooden_shield|offhand":"priestF"}}}}},"selected":"archerF","names":{"warriorM1":"Воин со шрамами","warriorM2":"Воин в доспехах","warriorF1":"Рыжая воительница","warriorF2":"Воительница с каре","bardM":"Бард · Сердце","bardM2":"Бард · Лютня","bardF":"Бардесса","priestM":"Жрец","mageM":"Маг","mageF1":"Магичка · Малина","mageF2":"Розоволосая магичка","priestF":"Жрица №1","archerM":"Лучник","archerF":"Лучница","rogueM":"Разбойник","rogueF":"Разбойница","priestF2":"Жрица №2"},"old":false,"heights":{},"kitNames":{"warrior":"Латы","mage":"Ткань","archer":"Кожа","bard":"Наряд барда"},"level8":1,"frames8":true,"wardrobeRevision":"9.8-axe190-webp"};
  }
  // An alternative front-portrait library may override a path by actor ID.
  for(const [id,path] of Object.entries(options.portraits||{})){
   const card=db.bundle.cards[id+'-front'];
   if(!card||typeof path!=='string'||!path)continue;
   card.src=path;
   if(id==='warriorM1')db.bundle.orig.card.src=path;
  }
  return api.create(db,base.href);
 };
})(window.GrivensburgFit,document.currentScript);

// HF41 — one fit instance per page. The game always supplies real slots.
(function(w){
 const api=w.GrivensburgFit,entries=new WeakMap(),renders=new Map();
 let instance,loading;
 const root=w.GITHUB_URL||new URL('./',document.baseURI).href;
 function load(){
  if(!loading)loading=api.load(root).then(x=>instance=x).catch(()=>null);
  return loading
 }
 const keys=['head','chest','gloves','belt','feet','mainhand','offhand'];
 function options(p,isRogue,cls,hidden){
  if(!p||p.art||p.race!=='drow'||w.GBSpook45?.is(p))return null;
  const slots={};
  for(const k of keys){const key=p.slots?.[k];if(key)slots[k]=key}
  if(slots.offhand==='rusty_dagger'&&slots.mainhand==='rusty_dagger')slots.offhand='rusty_dagger_off';
  return {race:p.race,cls:cls||p.cls,gender:p.gender||'male',isRogue:!!isRogue,portrait:Number(p.portrait)||1,slots,hidden:hidden||{},card:true}
 }
 function begin(el,opts){
  const key=JSON.stringify(opts),old=entries.get(el);
  if(old?.key===key&&(!old.until||old.until>Date.now()))return null;
  const task={key};entries.set(el,task);return task
 }
 function current(el,task){return entries.get(el)===task}
 function doll(el,p,rogue,hidden){
  if(!el)return;
  const opts=options(p,rogue,p.cls,{...hidden}),task=begin(el,opts);
  if(!task)return;
  // Invalidate even when changing race or dropping every piece while a decode is pending.
  if(!opts){instance?.detach(el);return}
  load().then(fit=>{
   if(!current(el,task)||!fit)return;
   return fit.attach(el,opts)
  }).catch(()=>{task.until=Date.now()+15000});
 }
 function compose(opts,key){
  const prior=renders.get(key);
  if(prior&&(!prior.until||prior.until>Date.now())){renders.delete(key);renders.set(key,prior);return prior.promise}
  const entry={};
  entry.promise=load().then(async fit=>{
   if(!fit||!fit.resolve(opts))return '';
   const raw=document.createElement('canvas');
   if(!await fit.draw(raw,opts))return '';
   // Cache a compact portrait per outfit, not per HP or effects change.
   const small=document.createElement('canvas');small.width=480;small.height=800;
   const ctx=small.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(raw,0,0,480,800);
   raw.width=raw.height=1;
   return small.toDataURL('image/webp',.92)
  }).catch(()=>{entry.until=Date.now()+15000;return ''});
  renders.set(key,entry);if(renders.size>20)renders.delete(renders.keys().next().value);
  return entry.promise
 }
 function card(header,d){
  if(!header)return;
  const p=d.p,opts=options(p,d.isRogue,d.cls);
  const task=begin(header,opts);if(!task)return;
  let img=header.querySelector('.gb-front');
  if(!opts){img?.remove();return}
  if(!img){
   img=document.createElement('img');img.className='gb-front base-character';img.alt='';
   img.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center top;pointer-events:none;';
   img.onerror=()=>{img.hidden=true};img.onload=()=>{img.hidden=false};
   header.prepend(img)
  }
  img.src=w.heroArt({race:opts.race,gender:opts.gender,cls:opts.cls,isRogue:opts.isRogue,variant:opts.portrait});
  if(!Object.keys(opts.slots).length)return;
  compose(opts,task.key).then(url=>{
   if(!current(header,task)||!header.isConnected)return;
   if(url)img.src=url;
   else task.until=Date.now()+15000
  })
 }
 w.GBOutfit={load,options,doll,card};
})(window);
