// HF45 v4.6 · исходные блоки визуализации #429. Только подтверждённые события.
// Вместо встроенного архива и симулятора используются таблицы ресурсов и снимки хоста.
const media45=window.HF45Media;
const D=structuredClone(window.HF45Source);
if(!D?.tracks||!media45)throw Error('Нужны HF45Source и HF45Media');

// One view per action. Work directly in the 1600 x 900 space of the field.
// A fixed wide composition also serves as the first and last camera key.
const smoother=v=>v*v*v*(v*(v*6-15)+10),smooth=(t,a,b)=>smoother(clamp((t-a)/(b-a)));
function blend(u,v,p){return {z:lerp(u.z,v.z,p),x:lerp(u.x,v.x,p),y:lerp(u.y,v.y,p)}}
function spinApproach(S,q){
 const dy=S.after[S.i].y-q.y;
 return Math.sign(dy)*clamp(Math.abs(dy)-.735*q.h,0,.177*q.h)
}
const fieldShots=new WeakMap(),parentShot=new WeakMap();
let panorama;
function wideFrame(){
 if(window.floor44)return floor44.cam();
 if(panorama?.layout===formation&&panorama.hud===visibleHud)return panorama.cam;
 const pack=setup==='pack',base=visibleHud?(pack?.868:.878):(pack?.86:.91);
 let left=0,top=H,right=W,bottom=0;
 for(const id of [...friends,...enemyRear]){
   const [x,y,h]=formation[id],bad=enemyRear.includes(id);
   left=Math.min(left,x-h*.61);right=Math.max(right,x+h*(bad?.92:.61));
   top=Math.min(top,y-h);bottom=Math.max(bottom,y+h*(bad?.36:.06))
 }
 const upper=visibleHud?Math.min(top,72):top,y0=visibleHud?175:16;
 const z=Math.min(base,(W-22)/(right-left),(H-10-y0)/(bottom-upper));
 const x=clamp((1-base)*800,11-left*z,W-11-right*z);
 const y=Math.min(163*z,clamp((visibleHud?(pack?119:113):(1-base)*450)+(base-z)*450,y0-upper*z,H-10-bottom*z));
 const cam={z,x,y};
 panorama={layout:formation,hud:visibleHud,cam};return cam
}
function terrainFrame(im,cam){
 // Let the distant wall travel less than the floor contact. Keep the light
 // and horizon in shot when the duel is in the lowest lane. The same single
 // backdrop covers all four edges even when the rear ranks are centred.
 const open=wideFrame(),p=.42;
 const size=open.z+(cam.z-open.z)*p;
 const horizon=packKind==='wolves'?.331:packKind==='rats'?.35:.348;
 const wide=(open.y+350*open.z+4)/(horizon*open.z);
 const h=wide*size,w=h*2140/1204,pad=(wide*2140/1204-W)*.5;
 const left=clamp(open.x-pad*open.z+(cam.x-open.x-pad*(cam.z-open.z))*p,W+1-w,-1);
 const y0=open.y+350*open.z-horizon*wide*open.z;
 const top=clamp(y0+(cam.y-open.y-164*(cam.z-open.z))*.095,H+1-h,-1);
 c.drawImage(im,(left-cam.x)/cam.z,(top-cam.y)/cam.z,w/cam.z,h/cam.z)
}
function pairBounds(S,ranged=false){
 // Measure once after prime. Body, weapon and reaction cels are different
 // sizes. Combining their bounds avoids a camera wobble on every change.
 const group=[...new Set([S.i,...S.group])],j=S.j;
 let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
 let anchorL=Infinity,anchorR=-Infinity,feet=-Infinity,heads=Infinity;
 const path=[];
 let step;
 const take=(x,y,r=0)=>{
   if(step){
     step[0]=Math.min(step[0],x-r);step[1]=Math.max(step[1],x+r);
     step[2]=Math.min(step[2],y-r);step[3]=Math.max(step[3],y+r);
     return
   }
   left=Math.min(left,x-r);top=Math.min(top,y-r);right=Math.max(right,x+r);bottom=Math.max(bottom,y+r)};
 const h=S.hit,stop=Math.min(S.n-1,S.lastHit+14);
 const marks=new Set([h-8,h-5,h-3,h-2,h-1,...S.hits,h+1,h+2,h+4,h+6,h+9,h+12,stop]);
 if(S.spin)marks.add(h-12);
 if(S.id==='leap'){marks.add(h+3);marks.add(h-14);marks.add(h-13)}
 if(S.lethal)marks.add(S.lastHit+15);
 const settle=new Set(marks);
 // Cache the route once. Slow approaches may already be part-way in
 // while the runner is still in the opposite corner of the field.
 if(ranged){
   // All targets share one camera. Include the weapon, the dodge, the
   // stagger after the second impact, and the last visible falling pose.
   for(let i=0;i<S.n;i+=3)marks.add(i);
   for(const hit of S.hits)for(const dt of [-7,-3,1,4,7,11,13,15,16,18,22,24])marks.add(Math.min(S.n-1,hit+dt));
   marks.add(S.n-1);
 }else for(let i=0;i<h-8;i++)marks.add(i);
 for(const t0 of marks){
   step=ranged||settle.has(t0)?null:(path[t0]=[Infinity,-Infinity,Infinity,-Infinity]);
   const t=animeTime(S,t0),units={};
   for(const k of group)units[k]=unitAt(S.before,k,S,t,t);
   closeContact(S,t,units);
   for(const k of group){
     const o=units[k],b=o.box;
     if(o.dead||o.collapsed||o.opacity<.01)continue;
     const x=o.x,y=o.y-o.lift,co=Math.cos(o.lean),si=Math.sin(o.lean);
     const dx=(.5-b.u)*b.ww*o.flip,dy=b.top+.5*b.hh-y;
     const cx=x+dx*co-dy*si,cy=y+dx*si+dy*co;
     const w=(Math.abs(co)*b.ww+Math.abs(si)*b.hh)*.5;
     const r=(Math.abs(co)*b.hh+Math.abs(si)*b.ww)*.5;
     take(cx-w,cy-r);take(cx+w,cy+r);
     if(b.club)take(...b.tip,o.h*.089);
     if(ranged&&k===S.i&&casterGear[k])take(...gearTip(o),o.h*.04);
     if(t0===h){
       const center=lerp(x,cx,.42);
       anchorL=Math.min(anchorL,center);anchorR=Math.max(anchorR,center);
       feet=Math.max(feet,o.y);heads=Math.min(heads,o.y-o.h*(k==='rogue'?.79:1))
     }
   }
 }
 step=null;
 // On a missed intercept, the runner, warrior and intended victim share
 // one frame until the runner takes over. Their actual contact is unchanged.
 if(S.evade&&S.follow){
   const q=S.follow.before[S.follow.j];
   take(q.x-.39*q.h,q.y-q.h*1.08);take(q.x+.39*q.h,q.y+.04*q.h)
 }
 for(const k of ranged?S.group:[j]){
   const r=S.after[k].remains;
   if(!r)continue;
   const size=S.after[k].h;
   take(r.x-size*.54,r.y);take(r.x+size*.54,r.y+(ranged?size*.04:0))
 }
 return {left,right,top,bottom,feet,heads,path,cx:(anchorL+anchorR)*.5}
}
// For each moving pose, limit the blend from the wide shot to the duel.
// Both projections are affine, so each edge gives a linear bound.
// A look-ahead pass and a short trailing filter prevent focal-length pumping.
function approachLimits(path,frame){
 const base=wideFrame(),n=path.length;
 const cap=new Float32Array(n+6).fill(1);
 for(let i=n-1;i>=0;i--){
   const pose=path[i];
   let u=cap[i+1]===1?1:cap[i+1]*.985;
   if(pose)for(let j=0;j<4;j++){
     const value=pose[j];
     if(!isFinite(value))continue;
     const a=value*base.z+(j<2?base.x:base.y),b=value*frame.z+(j<2?frame.x:frame.y);
     const edge=j===0?10:j===1?W-10:j===2?(visibleHud?139:10):H-10;
     if(j%2?b>edge:b<edge)u=Math.min(u,(j%2?a>=edge:a<=edge)?0:(edge-a)/(b-a))
   }
   cap[i]=clamp(u)
 }
 for(let i=cap.length-1;i>=1;i--)cap[i]=(cap[i]+2*cap[i-1]+3*cap[Math.max(0,i-2)]+2*cap[Math.max(0,i-3)]+cap[Math.max(0,i-4)])/9;
 return cap
}
function safeApproach(S,t,u){
 const caps=fieldShots.get(S).caps;
 if(t>=caps.length-1||!u)return u;
 const i=Math.max(0,Math.floor(t)),w=lerp(caps[i],caps[i+1],Math.max(0,t)-i);
 if(w>=1)return u;
 const k=.095*Math.min(1,4*w,4*(1-w),4*u);
 return Math.min(u,w)-(k>0?Math.max(0,k-Math.abs(u-w))**2/(4*k):0)
}
// The attacking actor defines the shot. A hero hitting a common foe
// keeps the hero shot. In all three packs the boss occupies "chief".
function minorEnemy(S){return !!S?.foe&&S.i!=='chief'}
const ordinaryShot=Object.freeze({travel:.42,focus:.52});
const focusStrength=s=>minorEnemy(s)?ordinaryShot.focus:1;
function contactView(S){
 const hit=fieldShots.get(S);
 const valid=hit&&hit.hud===visibleHud&&hit.layout===formation;
 if(valid&&hit.width===lens.width)return hit.frame;
 const bounds=valid?hit.bounds:pairBounds(S);
 const {left,right,top,bottom,feet,heads,cx}=bounds;
 const hero=S.after[S.foe?S.j:S.i];
 const grapple=S.id==='maul',whirl=S.spin;
 const closer=clamp((100-lens.width)/35);
 const peak=(visibleHud?163:31)-closer*16,foot=H-39+closer*18;
 // The 100% reference is the actual fitted shot. Even a group that
 // already touches the safe frame (e.g. whirlwind) can be framed wider.
 const wide=wideFrame(),normal=(grapple?585:whirl?502:509)/hero.h;
 const fit=Math.min(2.45+closer*.18,(W-112)/(right-left),(foot-peak)/(bottom-top));
 const reference=Math.max(wide.z,Math.min(normal,fit));
 const track=clamp((1-100/lens.width)/(1-100/180));
 const distant=Math.max(wide.z,reference/1.8);
 const z=lens.width>=100?lerp(reference,distant,track):Math.max(wide.z,Math.min(normal*100/lens.width,fit));
 const x=clamp(800-z*cx,50-z*left,W-50-z*right);
 const mid=visibleHud?532:483;
 const centerY=grapple?(top+bottom)*.5:(heads+feet)*.5;
 const y=clamp(mid-centerY*z,peak-z*top,foot-z*bottom);
 const frame={x,y,z};
 if(distant===wide.z&&lens.width>100){
   // Interpolate the translation at the same two scales as the zoom.
   // Applying track twice pushes the bottom lane past the floor at 150%.
   const refX=clamp(800-reference*cx,50-reference*left,W-50-reference*right);
   const refY=clamp(mid-centerY*reference,peak-reference*top,foot-reference*bottom);
   frame.x=clamp(lerp(refX,wide.x,track),24-z*left,W-24-z*right);
   frame.y=clamp(lerp(refY,wide.y,track),(visibleHud?142:15)-z*top,H-15-z*bottom)
 }
 if(minorEnemy(S))Object.assign(frame,blend(wide,frame,ordinaryShot.travel));
 const caps=approachLimits(bounds.path,frame);
 fieldShots.set(S,{layout:formation,hud:visibleHud,frame,bounds,caps,width:lens.width});return frame
}
// Keep an actual duel in the close camera even if the attacker uses a bow.
// A mark, damage over time and self-buffs have no moving projectile.
function rangedShot(S){
 return !S.foe&&!S.aid&&!closeShot(S)&&(
   S.r==='archer'&&S.shot || S.r==='mage'&&S.id!=='embers'&&S.meta.release>0 ||
   S.r==='bard'&&list(S.id,'song chord dance'))
}
const rangedFrames=new WeakMap();
function rangedView(S){
 const old=rangedFrames.get(S),valid=old&&old.layout===formation&&old.hud===visibleHud;
 if(valid&&old.width===lens.width)return old.frame;
 const bounds=valid?old.bounds:pairBounds(S,true);
 const {left,right,top,bottom}=bounds,base=wideFrame(),a=S.before[S.i];
 // Fit the whole exchange once. Pan just enough to keep the shooter's
 // position stable, leaving the rest of the push for the far side.
 const pad=24,ceiling=visibleHud?150:pad,ground=H-18;
 const cap=Math.min((W-2*pad)/(right-left),(ground-ceiling)/(bottom-top));
 const gain=Math.min(.16,.082*150/lens.width);
 const z=Math.max(base.z,Math.min(base.z*(1+gain),cap));
 let frame=base;
 if(z>base.z+.00001){
   const aimX=lerp(W*.5,a.x,.93),aimY=lerp(H*.5,a.y-.56*a.h,.64);
   const x=clamp(base.x-(z-base.z)*aimX,pad-left*z,W-pad-right*z);
   const y=clamp(base.y-(z-base.z)*aimY,ceiling-top*z,ground-bottom*z);
   frame={x,y,z}
 }
 rangedFrames.set(S,{layout:formation,hud:visibleHud,bounds,width:lens.width,frame});
 return frame
}
// Percentages. 100 keeps the XII close composition and travel times.
// Frame width is the visible field width, so a smaller value means closer.
const defaultLens=Object.freeze({in:70,out:55,width:150,shake:120});
const lens={...defaultLens};
const lensLimits={in:[50,250,5],out:[50,250,5],width:[65,180,1],shake:[0,400,5]};
const shotPlans=new WeakMap(),noTravel={lead:0,tail:0};
function cameraPlan(S){
 if(!S?.zoom||!(closeShot(S)||rangedShot(S)))return noTravel;
 const memo=shotPlans.get(S);
 if(memo&&memo.in===lens.in&&memo.out===lens.out)return memo;
 if(rangedShot(S)){
   // Finish the soft push as the projectile leaves. Keep both ends
   // of the trajectory still until all hits and reactions have read.
   const fire=S.shot?S.hit-6:S.r==='bard'?S.hit-10:S.meta.release;
   const span=clamp(fire*.70,9,31)*100/lens.in;
   const to=Math.min(fire,span),from=to-span;
   const end=S.n-1,returnTime=Math.max(1,Math.min(15,(end-S.lastHit-6)*.60));
   const out=returnTime*100/lens.out;
   const release=Math.max(S.lastHit+6,end-Math.max(out,returnTime));
   const until=release+out;
   const plan={from,to,release,until,lead:Math.max(0,Math.ceil(-from-S.cast)),tail:Math.max(0,Math.ceil(until-end)),in:lens.in,out:lens.out};
   shotPlans.set(S,plan);return plan
 }
 const far=Math.abs(S.before[S.i].x-S.after[S.i].x)>420,leap=S.id==='leap';
 // A faster move waits for the running attacker. A stationary fighter
 // can be framed earlier without losing anyone on the edge of the field.
 const start=leap?25:S.shadow?Math.max(0,S.hit-19-(S.charge?.extra||0)):
   S.pass?0:S.spin?-7:S.r==='warrior'&&!S.link?8:far?1:0;
 const stop=leap?S.hit-3:S.pass?S.hit-8:S.spin?S.hit-15:S.shadow?S.hit-2:Math.min(S.hit-5,start+(far?33:28));
 const span=Math.max(1,stop-start),duration=span*100/lens.in;
 const to=stop+(duration>span?Math.min(duration-span,S.hit-2-stop):(duration-span)*((S.link||S.spin) ? .9 : 0));
 const from=to-duration;
 const end=S.n-1,before=Math.max(S.lastHit+6,end-25);
 const spanOut=Math.max(1,end-before)*100/lens.out;
 const release=before+Math.max(0,(end-before-spanOut)*.6);
 const until=release+spanOut;
 const lead=parentShot.has(S)?0:Math.max(0,Math.ceil(-from-S.cast));
 const tail=S.follow?cameraPlan(S.follow).tail:Math.max(0,Math.ceil(until+S.cast-S.total+1));
 const plan={from,to,release,until,lead,tail,in:lens.in,out:lens.out};
 shotPlans.set(S,plan);
 return plan
}
function chargeCamera(cam,S,t,local){
 // Phase is tied to the attack rather than wall time. Pause and seek
 // return exactly the same offset. No shake after the projectile leaves.
 if(!lens.shake||minorEnemy(S))return;
 const q=S.charge,d=t-S.hit;
 let force=0;
 if(q&&t>q.start&&t<q.release){
   const u=(t-q.start)/q.extra;
   force=(.3*u+.98*sat(u,0,.85))*(1-sat(u,.87,1))*(q.fierce?1.2:1);
 }
 if(local&&S.outcome==='hit'){
   const heavy=S.crit||S.spin||S.id==='power'||S.id==='leap';
   force+=range(d,-.05,1.2,2,8)*(heavy?2.4:.82)
 }
 if(!force)return;
 force*=lens.shake/100;
 cam.x+=(.78*Math.sin(d*1.39)+.22*Math.sin(d*.67+.48))*force;
 cam.y+=(.64*Math.sin(d*1.78-.8)+.18*Math.sin(d*1.1))*force
}
function closeShot(S){
 // Being a ranged hero doesn't veto a duel. Only an actual single-target
 // attack on the enemy in contact counts, never a distant second target.
 return S.melee||S.spin||!!(S.link&&!S.aid&&S.group.length===1&&S.id!=='embers')
}
// HF44 • The host already moved the actors along the route. Only frame the
// confirmed exchange. Keep the original cast, contact, slow-motion and tail clock.
const laneCamera=(()=>{
 const shots=new WeakMap();
 function compose(S,base,local){
   const old=shots.get(S);
   if(old&&old.hud===visibleHud&&old.width===lens.width&&old.base.x===base.x&&old.base.y===base.y&&old.base.z===base.z)return old.frame;
   // Use the real weapon and reaction cels, including secondary/falling targets.
   // Take this measurement only once. Reframing on every cel makes the floor slide.
   const b=pairBounds(S,true),a=S.before[S.i],hero=S.before[S.foe?S.j:S.i];
   if(![b.left,b.right,b.top,b.bottom,b.cx,b.heads,b.feet].every(Number.isFinite))return base;
   const small=minorEnemy(S);
   const margin=local?41:13,bottom=H-(local?34:14);
   // Leave the result strip clear over a close duel. At long range that strip
   // sits in the open middle, away from both ends of the projectile's flight.
   const ceiling=visibleHud?(local&&S.result?254:153):18;
   const fit=Math.min((W-2*margin)/Math.max(1,b.right-b.left),(bottom-ceiling)/Math.max(1,b.bottom-b.top));
   let x,y,z;
   if(local){
     const target=(S.spin?516:S.id==='maul'?572:554)*100/lens.width;
     const full=Math.min(fit,2.47,Math.max(base.z,target/hero.h));
     z=lerp(base.z,full,small?.46:1);
     const mid=(ceiling+bottom)*.5+7;
     const cy=(b.heads+b.feet)*.5;
     // Blend screen anchors, not translations. Even a minor attacker in
     // the extreme corner should pull the composition towards the duel.
     x=lerp(base.x+b.cx*base.z,W*.5,small?.59:1)-b.cx*z;
     y=lerp(base.y+cy*base.z,mid,small?.59:1)-cy*z;
   }else{
     // A small push towards the shooter. If the pair fills the entire width,
     // seeing the impact takes priority over magnification.
     const gain=Math.min(.14,(small?.047:.095)*150/lens.width);
     z=base.z*(1+gain);
     x=base.x-(z-base.z)*lerp(W*.5,a.x,.83);
     y=base.y-(z-base.z)*lerp(H*.5,a.y-a.h*.51,.68)
   }
   z=Math.min(z,fit);
   x=clamp(x,margin-z*b.left,W-margin-z*b.right);
   y=clamp(y,ceiling-z*b.top,bottom-z*b.bottom);
   const frame={x,y,z};
   shots.set(S,{base:{...base},width:lens.width,hud:visibleHud,frame});
   return frame
 }
 return function laneCamera(S,f,base){
   const still={...base,focus:0,fade:0,showTarget:1,local:false};
   if(!S?.zoom||S.input?.placed44?.camera===false)return still;
   const local=!!(S.melee||S.spin||S.pass||S.shadow||S.input?.placed44?.guard);
   if(!local&&S.i===S.j)return still;
   const clock=cameraPlan(S),t=f-S.cast,last=S.n-1;
   const from=clock.from??0,to=clock.to??Math.max(1,Math.min(20,S.hit-5));
   const until=clock.until??last,release=clock.release??Math.max(0,Math.min(last-1,Math.max(S.lastHit+6,last-17)));
   const zoom=smooth(t,from,to)*(1-smooth(t,release,until));
   if(!(zoom>0))return still;
   const frame=blend(base,compose(S,base,local),zoom);
   const accent=minorEnemy(S)?.72:1;
   chargeCamera(frame,S,t,local);
   return {...frame,local,showTarget:1,focus:zoom*accent,fade:zoom*accent*(local?.62:.52)}
 }
})();

function view(S,f){
 const base=wideFrame();
 if(S?.input?.placed44?.lanes)return laneCamera(S,f,base);
 if(!S?.zoom)return {...base,fade:0,focus:0,showTarget:1};
 const t=f-S.cast,join=parentShot.get(S);
 const local=closeShot(S),ranged=rangedShot(S);
 const end=S.n-1;
 const track=cameraPlan(S);
 const back=S.follow?0:(local||ranged)?smooth(t,track.release,track.until):smooth(t,Math.max(S.lastHit+6,end-25),end);
 const on=join?1:sat(f+track.lead,0,Math.min(15,S.hit*.6));
 // An intercept and its attached enemy reply share an unbroken shot.
 // Ease the contrast down at the same time as the lens changes.
 let accent=focusStrength(S);
 if(join)accent=lerp(focusStrength(join),accent,sat(f,join.evade?0:-6,join.evade?19:14));
 if(S.follow&&!S.evade)accent=lerp(accent,focusStrength(S.follow),sat(f-S.followAt,-6,14));
 const focus=on*(1-back)*accent;
 const showTarget=join||S.pass||S.spin||S.id==='maul'?1:sat(t,S.hit-(local?19:15),S.hit-(local?6:2));
 // Increase the opacity of spectators by ten percentage points at
 // full focus. Motion, active faces and the light on the stage stay intact.
 const fade=on*(1-back)*Math.max(0,accent*(local?.73:.65)-.10);
 let v={...base};
 if(ranged){
   v=blend(base,rangedView(S),smooth(t,track.from,track.to)*(1-back))
 }else if(local){
   // One continuous approach, full hold across the impact, one release.
   // A follow-up inherits the previous shot directly without a wide flash.
   const begin=join?contactView(join):base;
   const goal=contactView(S);
   const u=join?sat(f,join.evade?0:-6,join.evade?19:14):safeApproach(S,t,sat(t,track.from,track.to));
   v=blend(blend(begin,goal,u),base,back);
   if(S.follow){
     const dt=f-S.followAt;
     if(!S.evade&&dt> -6)v=blend(v,contactView(S.follow),sat(dt,-6,14))
   }
 }
 chargeCamera(v,S,t,local);
 return {...v,fade,focus,showTarget,local}
}
function inFocus(S,cam,id){
 if(!S||S.i===id)return 1;
 if(S.group.includes(id))return 1-cam.fade*.73*(1-cam.showTarget);
 return 1-cam.fade
}
// A translucent stage wash between planes. No blur or full-size offscreen
// copy. Cache the gradient in a small texture, including on TV.
let shadeMap;
function fieldLight(S,cam){
 if(cam.focus<=.001)return;
 if(!shadeMap){
   shadeMap=make(384,216);
   const g=shadeMap.getContext('2d');
   const shade=g.createRadialGradient(192,132,24,192,125,223);
   shade.addColorStop(0,'rgba(31,12,20,.18)');
   shade.addColorStop(.57,'rgba(20,11,26,.35)');
   shade.addColorStop(1,'rgba(9,6,20,.72)');
   g.fillStyle=shade;g.fillRect(0,0,384,216)
 }
 c.save();c.globalAlpha=cam.focus*(cam.local?1:.83);
 c.drawImage(shadeMap,-cam.x/cam.z,-cam.y/cam.z,W/cam.z,H/cam.z);
 c.restore()
}

'use strict';
// Screen-space feedback for changes that have already been resolved by the battle.
// Scene-local cues are sampled on the replay clock. No timers, additional audio,
// image downloads or damage rolls. Free turns use a separate short-lived track.
const hpFX=(()=>{
 const stamps=new Map(),loose=new Map();
 const total=q=>!q||q.dead||q.fled?0:Math.max(0,q.hp)+(q.tempHP||0);
 function roundDelta(n){return Math.round(n*100)/100}
 function contact(S,k){return S.id==='double'?S.hits.at(-1):hitFor(S,k)}
 function plan(S){
  const events=S.woundTick?[S.woundTick]:[];
  const heal=list(S.id,'heal royal revive potionhp');
  for(const id of new Set(S.group)){
   const a=S.before[id],b=S.after[id],result=S.outcomeBy[id]??S.outcome;
   if(!a||!b||b.fled||list(result,'miss block')||(S.aid&&!heal))continue;
   const base=S.woundTick?.id===id?total(S.woundTick):total(a);
   const delta=roundDelta(total(b)-base);
   if(!delta||(heal&&delta<0)||(!heal&&delta>0&&S.react!=='second'))continue;
   const critical=!!(S.crit&&(result==='hit'||heal)&&S.id!=='embers');
   const at=delta>0&&S.react==='second'?(S.hits[1]??S.hit+20):contact(S,id);
   events.push({id,delta,critical:critical&&(S.react!=='second'||delta<0),
     reason:delta>0?'heal':'damage',at})
  }
  S.healthCues=events
 }
 function amount(S){
  return roundDelta(S.healthCues.reduce((n,e)=>e.reason==='wound'?n:n+e.delta,0))
 }
 // The little two-line HP gauge and its value change on the same contact.
 // An injury at the beginning of a turn can precede a heal on the same actor.
 function bars(S,k,a,b,t){
  const tick=S.woundTick;
  if(tick?.id===k){
   const intermediate={...a,hp:tick.hp,tempHP:tick.tempHP};
   if(t<0)return [a,b,0];
   if(t<7)return [a,intermediate,sat(t,0,7)];
   a=intermediate
  }
  const hit=S.react==='second'&&k===S.j&&total(b)>total(a)?S.hits[1]??S.hit:contact(S,k);
  return [a,b,sat(t,hit,hit+7)]
 }

 // Lettering is drawn as outlines, so the dimensions do not depend on fonts
 // installed on the streamer's device. Each nonempty label is rasterised once.
 const glyph={
 '0':'M15 0Q29 -1 29 15L29 29Q29 45 14 45Q0 45 0 31L0 15Q0 0 15 0ZM14 9Q10 9 10 16V30Q10 36 14 36Q19 36 19 29V15Q19 9 14 9Z',
 '1':'M0 8L12 1H21L20 35H27L26 44H1L1 35H10L11 13L2 17Z',
 '2':'M0 11Q3 0 16 0Q31 0 29 14Q28 21 18 29L11 35L29 34L28 44H0L0 36Q4 29 12 23Q20 16 19 12Q19 8 15 8Q10 8 9 15Z',
 '3':'M0 9Q6 -1 17 0Q30 0 29 11Q29 18 22 21Q30 23 29 32Q27 45 13 45Q2 45 -1 36L7 31Q10 37 15 36Q20 36 19 30Q19 25 9 26L9 18Q19 18 19 12Q19 9 15 9Q11 9 8 14Z',
 '4':'M16 1H27L26 26H31L30 35H25V44H15V35H-1L0 26ZM16 14L9 26H16Z',
 '5':'M3 1H30L28 10H11L10 17Q27 13 29 27Q30 45 14 45Q3 45 -1 35L8 31Q11 37 15 36Q20 36 19 28Q18 21 9 26L1 24Z',
 '6':'M29 7L22 13Q17 5 12 11L10 19Q15 15 20 16Q31 18 29 31Q28 46 13 45Q-2 45 0 24Q1 0 16 0Q25 -1 29 7ZM15 24Q10 24 10 30Q10 37 15 37Q20 37 19 30Q19 24 15 24Z',
 '7':'M0 1L30 1L29 9Q17 24 13 44L2 44Q5 28 17 10H0Z',
 '8':'M15 0Q29 0 29 11Q29 18 23 21Q31 26 29 34Q27 45 14 45Q-1 45 0 31Q0 25 7 21Q-1 18 1 10Q3 0 15 0ZM15 8Q10 8 10 13Q10 18 15 18Q20 17 19 13Q19 8 15 8ZM15 26Q9 26 10 32Q10 37 14 37Q20 37 20 31Q20 26 15 26Z',
 '9':'M0 38L7 32Q11 39 17 34L19 26Q13 30 7 28Q-1 25 0 14Q1 0 16 0Q31 0 29 21Q28 45 13 45Q4 45 0 38ZM14 21Q20 21 19 15Q20 8 14 8Q10 8 10 15Q10 21 14 21Z',
 '−':'M0 18H25L24 27H-1Z','+':'M9 8H18V18H28L27 27H18V37H8L9 27H-1V18H9Z',
 ',':'M3 35H13L7 51H0Z',
 'Х':'M1 1H12L16 14L23 1H34L22 23L31 44H19L14 31L7 44H-4L8 22Z',
 'П':'M1 1H30L28 44H18L19 11H11L10 44H-1Z'
 };
 // A heavy, forward slant and chipped ends echo the hand-lettered critical cards.
 const title=[
 'M1 1L13 0L12 17L21 1L34 -1L19 22L33 43L20 46L11 29L10 45L-1 47Z',
 'M0 1Q32 -6 29 12Q28 26 11 29L10 45L-1 46ZM12 9L11 20Q19 18 19 12Q19 8 12 9Z',
 'M0 1L12 0L11 23L22 1L34 0L32 45L20 46L21 23L9 46L-2 47Z',
 'M1 1L33 0L31 11L21 11L19 45L7 46L9 12L-1 12Z',
 'M1 1L14 0L9 29L0 30ZM5 33C13 32 12 46 3 46C-6 46 -4 34 5 33Z'
 ];
 function digits(text){
  let x=0,parts=[];
  for(const l of text){
   const small=l==='Х'||l==='П';
   if(l==='Х')x+=9;
   parts.push([glyph[l],x,small?15:0,small?.65:1]);
   x+=small?22:l===','?14:l==='−'?28:32
  }
  return [parts,x-2]
 }
 function stamp(delta,critical){
  const key=delta+'/'+Number(critical);
  if(stamps.has(key))return stamps.get(key);
  const good=delta>0,number=(good?'+':'−')+String(Math.abs(delta)).replace('.',',');
  const [parts,amountWidth]=digits(number+(critical?'':'ХП'));
  const rawW=amountWidth+(critical?219:35),rawH=critical?124:86;
  const factor=critical?.83:.96;
  const width=Math.min(rawW*factor,critical?295:182),height=rawH*width/rawW;
  const img=make(Math.ceil(rawW*1.6),Math.ceil(rawH*1.6)),p=img.getContext('2d');
  p.scale(1.6,1.6);p.translate(rawW/2,rawH/2);
  const red=good?'#006d49':'#ac0913',deep=good?'#031b1e':'#160611';
  const textPath=(parts,colors,thick)=>{
   const paths=parts.map(([s,x,y,f])=>[new Path2D(s),x,y,f]);
   const color=p.createLinearGradient(0,0,0,46);
   colors.forEach((v,j)=>color.addColorStop(j/(colors.length-1),v));
   p.lineJoin='round';p.lineCap='round';
   for(const [size,ink,yoff] of [[thick+3,deep,1.9],[thick-1,red,.4],[0,color,0]]){
    for(const [path,x,y,f] of paths){
     p.save();p.translate(x,y+yoff);p.scale(f,f);
     if(size){p.lineWidth=size/f;p.strokeStyle=ink;p.stroke(path)}
     else{p.fillStyle=ink;p.fill(path,'evenodd')}
     p.restore()
    }
   }
  };
  const amountColor=good?['#ebffe7','#8bffb0','#42ed83','#12d77e']:['#ffdfb3','#ff7861','#ff4033','#ff302b'];
  p.rotate(critical?-.112:-.062);
  if(critical){
   p.save();p.translate(-rawW/2+98,-1);p.rotate(-.076);
   const burst=new Path2D('M-75 -10L-96 -25L-65 -21L-75 -42Q-52 -26 -42 -33L-42 -38Q-26 -28 -11 -43L-13 -34L7 -40L5 -34Q22 -30 35 -45L33 -35L58 -42L54 -36L91 -43L82 -24L99 -29L80 -9L91 -5L74 7L84 24L66 21L70 37L46 32L44 42L32 33Q12 30 7 44L5 36Q-23 33 -32 42L-34 35L-66 40L-60 33L-86 36L-78 23L-99 25L-82 9L-96 3Z');
   p.scale(.885,.91);p.lineJoin='miter';p.miterLimit=3;
   for(const [width,ink] of [[7,deep],[5,good?'#6efec1':'#ff7716'],[3,good?'#079b69':'#f22c08']]){
     p.strokeStyle=ink;p.lineWidth=width;p.stroke(burst)
   }
   p.fillStyle=good?'#033124':'#1e0305';p.fill(burst);
   p.scale(.947,.895);p.fillStyle='#0d060b';p.fill(burst);
   p.restore();
   p.save();p.translate(-rawW/2+31,-19);p.rotate(-.075);p.transform(1,0,-.124,1,0,0);
   textPath(title.map((s,i)=>[s,[0,34,66,102,136][i],0,1]),['#fff27a','#ffdc12','#ffbf00','#ff9704'],3.1);
   p.restore()
  }
  p.save();p.translate(critical?(-rawW/2+193):(-amountWidth/2+3),-22);
  p.transform(1,0,-.13,1,0,0);
  textPath(parts,amountColor,critical?7.3:6.4);p.restore();
  const tag={img,width,height,text:(critical?'КРИТ! ':'')+number+(critical?'':' ХП')};
  if(stamps.size>=24)stamps.delete(stamps.keys().next().value);
  stamps.set(key,tag);return tag
 }
 function duration(S,e){
  return Math.min(e.reason==='wound'?22:e.critical?32:28,S.n-e.at-.5)
 }
 // When shots hit the first row immediately under the initiative strip, give
 // the number its own actor's space briefly. Never move it to a neighbour.
 function plateAlpha(S,t,id,y){
  if(y>=249)return 1;
  let r=1;
  function mask(age,life,critical){
    if(age<0||age>=life)return;
    const span=critical?113:85;
    const cover=1-sat(y,136+span-33,136+span);
    r=Math.min(r,1-cover*(.55+.45*sat(age,0,1.2))*(1-sat(age/life,.64,.96)))
  }
  if(S)for(const e of S.healthCues||[])if(e.id===id)mask(t-e.at,duration(S,e),e.critical);
  const tick=loose.get(id);
  if(tick&&tick.unit===board[id])mask((performance.now()-tick.start)*.024,23,false);
  return r
 }
 function draw(S,f,units,cam,plates){
  if(!S?.healthCues?.length&&!loose.size)return;
  const shown=[],baseTop=visibleHud?136:3,pack=setup==='pack';
  function label(e,age,life,q){
    if(age<0||age>=life||!q)return;
    const tag=stamp(e.delta,e.critical),crit=e.critical;
    const a=age/life,fade=(.5+.5*sat(age,0,1.6))*(1-sat(a,.68,1));
    const burst=(crit?.34:.22)*range(age,0,2,2.4,6.3);
    const zoom=(1+burst-.33*(1-sat(age,0,1.8)))*(pack?.86:1);
    const w=tag.width*zoom,h=tag.height*zoom;
    const roomW=tag.width*(pack?.88:1),roomH=tag.height*(pack?.88:1);
    const o=units[e.id];
    const sx=q.x*cam.z+cam.x,sy=q.y*cam.z+cam.y;
    const targetH=q.h*cam.z*(q.bad?1:silhouette(heroes[e.id]));
    const nominal=sy-targetH;
    const own=plates?.find(z=>z.id===e.id);
    // Use the stable standing silhouette through recoil and collapse. A label
    // follows the camera, not each alternating hair / knee / fall drawing.
    const dead=q.dead||q.fled;
    let x=sx+(e.id==='rogue'?targetH*.18*q.dir:0);
    let y=nominal-(visibleHud?(q.bad?43:56):3);
    if(o?.onFloor||q.pinnedBy){
      // The pinning wolf faces the hero. The victim's head is on the
      // trailing side of their own sprite, even across the midline.
      x=own?.x??(sx-q.h*cam.z*.38*q.dir);
      y=own?own.y+own.h-own.height:sy-targetH*.50-30
    }else if(own&&!dead){
      x+=clamp(own.x-x,-42,42)*.6;
      y=Math.min(y,own.y+own.h-own.height)
    }
    if(o?.status.dazed&&beastType(o.type)&&!own)y-=28;
    const falloff=out(a*.83);
    let rise=(crit?52:58)*(pack?.8:1);
    const lower=S?.spin&&q.y>S.after[S.i].y+q.h*.4;
    if(lower)rise*=.5;
    const room=roomH*(crit?.4:.36);
    // Keep floating damage below the numbers strip or to its sides.
    // Do not yank a label up when the camera starts returning.
    const rollHere=S?.result&&rollMode!=='off'&&x+roomW*.58>353&&x-roomW*.58<1247;
    const top=rollHere?(visibleHud?239:126):baseTop;
    const ceiling=top+room+2;
    const start=Math.max(y-room,ceiling+rise*.64);
    const travel=clamp(start-ceiling,0,rise);
    let cx=x+(x<W*.5?-1:1)*(crit?8:5)*falloff;
    let cy=start-travel*falloff;
    if(lower){cx-=roomW*.51;cy+=13}
    if(S?.spin&&!lower&&q.y<S.after[S.i].y-q.h*.4)cx+=roomW*.5*(1-sat(y,top+room,top+room*2));
    const xmax=W-roomW*.56-6;
    cx=clamp(cx,W-xmax,xmax);
    for(const m of shown)if(Math.abs(cx-m.x)<(roomW+m.w)*.48&&Math.abs(cy-m.y)<room+m.h*.36){
      const shift=(roomW+m.w)*.51;
      cx=clamp(m.x+(cx>=m.x?1:-1)*shift,W-xmax,xmax);
      if(Math.abs(cx-m.x)<shift*.7)cy+=roomH*.76
    }
    cx=clamp(cx,w/2+2,W-w/2-2);
    cy=clamp(cy,top+h*.42,H-h*.48-5);
    c.save();c.globalAlpha=fade;
    c.translate(cx,cy);
    if(crit&&!low&&age<10){
      const v=sat(age,0,10);c.save();c.globalAlpha*=1-v;c.globalCompositeOperation='lighter';
      for(let n=0;n<9;n++){
       const angle=(n*2.4+.4),dx=Math.cos(angle)*(w*.44+v*43),dy=Math.sin(angle)*(h*.27+v*21);
       if(cy+dy<top+7)continue;
       ray(dx,dy,angle,(16+rand(n)*19)*(1-v),2.6,n%2?'#ffc023':e.delta>0?'#58ffa6':'#ff5c21')
      }
      c.restore()
    }
    c.drawImage(tag.img,-w*.5,-h*.5,w,h);
    c.restore();shown.push({id:e.id,x:cx,y:cy,w,h,text:tag.text})
  }
  if(S)for(const e of S.healthCues||[]){
    const start=e.reason==='wound',life=duration(S,e);
    label(e,f-S.cast-e.at,life,start?S.before[e.id]:S.after[e.id])
  }
  for(const [id,e] of loose){
    const age=(performance.now()-e.start)*.024;
    if(board[id]!==e.unit||age>=23)loose.delete(id);
    else label(e,age,23,e.unit)
  }
  return shown
 }
 return {plan,amount,bars,draw,plateAlpha,active:()=>loose.size>0}
})();


'use strict';
const $=s=>document.getElementById(s),W=1600,H=900,PI=Math.PI,stage=$('field'),screenPen=stage.getContext('2d',{alpha:false}),art={};let c=screenPen;
const {library,specs,tracks,sk}=D;
const roles={warrior:'Воин',rogue:'Разбойник',archer:'Лучник',priest:'Жрец',bard:'Бард',mage:'Маг'};
let packKind='bandits';
function beastType(type){return ['rat','ratKing','wolf','direwolf'].includes(type)}
function packOf(id){
 if(id==='chief')return packKind==='wolves'?'direwolf':packKind==='rats'?'ratKing':'chief';
 if(/^b[0-9]+$/.test(id))return packKind==='wolves'?'wolf':packKind==='rats'?'rat':'bandit';
 if(/^e[0-9]+$/.test(id))return 'bowman';
 return id
}
// Stature is anatomical. The drawing can extend beyond it (archer's hand)
// or end well below it (rogue's crouch). Slot depth never changes the scale.
const HEIGHT={rat_idle:42.9,ratKing_idle:121,wolf_idle:60,direwolf_idle:75,bandit_idle:110,bowman_idle:110,chief_idle:121};
// Preserve the original warrior-to-enemy ratio, using the v13 walking lineup.
for(const [key,p] of Object.entries(D.stature))HEIGHT[key]=110*p.px/D.stature.warriorM1.px;
function silhouette(key){
 const p=D.stature[key];
 return p?p.pose*p.sole/(p.sole-p.crown):1
}
// Idle drawings use the recorded crown/sole landmarks. Action drawings
// are authored in units of standing height already, including their own
// squat, stride and reach. Never divide them by the idle crop a second time.
function figureMetrics(o,im,m){
 if(o.onFloor)return {hh:o.h*1.05*im.height/im.width,ww:o.h*1.05,down:0};
 const variant=o.bad?null:o.variant||heroes[o.id],p=D.stature[variant];
 if(!p){
  const hh=o.scale*m[1]/sk[idle(o)][1];
  return {hh,ww:hh*im.width/im.height,down:o.scale*(m[4]||0)}
 }
 const still=o.key===variant||o.key===variant+'Two'||(o.type==='rogue'&&o.key===variant+'_0');
 let hh,down;
 if(still){
  hh=o.scale*p.pose*p.canvas/(p.sole-p.crown);
  down=hh*(p.canvas-p.sole)/p.canvas
 }else{
  const actionScale=o.type==='rogue'?p.pose/.85:1;
  hh=o.scale*m[1]*actionScale;
  down=o.scale*(m[4]||0)*actionScale
 }
 return {hh,ww:hh*im.width/im.height,down}
}

let rollMode='numbers',visibleHud=true;
const mainValue=a=>a.main, turnOrder=state=>queueView(state)||[];
function sampleHostValues(q,stats){
 if(!stats||typeof stats!=='object')return;
 if(q.type==='warrior'||q.type==='bard'){
   const warrior=q.type==='warrior';
   if(Number.isFinite(stats.resource))q[warrior?'rage':'power']=stats.resource;
   if(Number.isFinite(stats.maxResource))q[warrior?'maxRage':'maxMood']=stats.maxResource
 }
 for(const key of ['hp','mp','maxHP','maxMP','main','mainCap','power','rage','maxRage','maxMood','tempHP','tempMP','init','die']){
   if(Number.isFinite(stats[key]))q[key]=stats[key]
 }
 // The tabletop host stores combined totals. Our local bars store base
 // and reserve separately, so an unspent reserve must not be shown twice.
 const pools=stats.resourcePools;
 if(pools?.version===1)for(const key of ['hp','mp']){
   const suffix=key.toUpperCase();
   if(Number.isFinite(stats[key])&&Number.isFinite(pools[key])){
     const saved=clamp(pools[key],0,Math.max(0,stats[key]));
     q[key]=stats[key]-saved;q['temp'+suffix]=saved
   }
   if(Number.isFinite(pools[key+'BaseMax']))q['max'+suffix]=pools[key+'BaseMax'];
   else if(Number.isFinite(stats['max'+suffix])&&Number.isFinite(pools[key+'Cap']))q['max'+suffix]=stats['max'+suffix]-pools[key+'Cap']
 }
}
const resultCue=(S,ev)=>gbRoll(ev);
// V7. One-stage callouts emitted by the resolved attack, never by a separate turn.
// The same art and timing are used by the preview. No random checks occur here.
const PROC_TABLE={
 passive: ['W24','warrior','Непробиваемый','impenetrable','Полный блок физического удара щитом.'],
 second:  ['W23','warrior','Второе дыхание','second_wind','Подъём с четвертью здоровья за 5 ярости.'],
 stun:    ['W25','warrior','Череполом','stunned','Попадание оружием оглушает цель.'],
 riven:   ['R15','rogue','Рваная рана','riven','Кровотечение на три хода цели.'],
 bonus:   ['A15','archer','Тактическое превосходство','tactical','Один дополнительный выстрел в конце очереди.'],
 faith:   ['P29','priest','Истинная вера','faith','До 5 Веры за попадание палочкой или посохом.'],
 dance:   ['B09','bard','Адский флекс','dazed','Человек танцует, зверь замирает со значком головокружения. Цель пропускает ход.'],
 mastery: ['M22','mage','Признак мастерства','mastery','До 5 Арканы за попадание палочкой или посохом.'],
 immunity:['W27','warrior','Иммунитет','infected_wound','При проверке гнойной раны риск болезни снижается до 25%.']
};
const PROC_TONE={
 warrior:['#ffb05f','#fff2c5','#c42e27'],rogue:['#bb83ff','#fae2ff','#8037ce'],
 archer:['#8ed98b','#ffffdf','#357f6e'],priest:['#f4c251','#fffde4','#c38c23'],
 bard:['#ff9dac','#ffe6bf','#d13b81'],mage:['#77c8ff','#ecf9ff','#295dce']
};
const procFace=key=>'face_'+heroes[PROC_TABLE[key][1]];
const procIcon=key=>PROC_TABLE[key][3]?'status_'+PROC_TABLE[key][3]:procFace(key);
const procKeys=key=>[procFace(key),procIcon(key),...(key==='riven'?['card_riven']:[])];
function registerProc(S,ev){
 if(ev?.secondWind){S.procKey='second';return}
 const receipt=ev?.passive?.receipt||ev?.receipt||ev?.proc?.receipt||ev?.passive||ev?.proc;
 if(receipt===false||receipt?.proc===false||receipt?.applied===false)return;
 const source=ev?.defense?.passiveBlock?'impenetrable':typeof receipt==='string'?receipt:receipt?.key;
 const explicit=({impenetrable:'passive',hell_flex:'dance',true_faith:'faith',mastery_sign:'mastery',riven_wound:'riven',tactical_superiority:'bonus'})[source]||source;
 const key=S.flex?'dance':explicit||S.react||S.id;
 if(!Object.prototype.hasOwnProperty.call(PROC_TABLE,key))return;
 const [,role]=PROC_TABLE[key],target=S.after[S.j],a=S.after[S.i],prev=S.before[S.j];
 const hit=list(S.outcome,'hit partial')&&ev?.damage!==0;
 // Special outcomes, failed checks, resisted control and an existing wound are distinct.
 const confirmed=({
  passive:target.type==='warrior'&&S.foe&&S.outcome==='block',
  second:target.type==='warrior'&&S.foe&&hit&&target.hp>0&&!target.dead,
  riven:a.type==='rogue'&&hit&&!target.dead&&!prev.status.bleed&&!!(target.status.bleed||explicit==='riven'),
  stun:a.type==='warrior'&&hit&&!target.dead&&!prev.status.stunned&&!!(target.status.stunned||explicit==='stun'&&!prev.status.alert&&!prev.status.ice&&!prev.status.cripple&&!prev.status.dazed),
  faith:a.type==='priest'&&hit&&list(S.id,'faith light prieststaff')&&casterGear.priest.weapon!=='none',
  mastery:a.type==='mage'&&hit&&list(S.id,'bolt magwand')&&casterGear.mage.weapon!=='none',
  dance:a.type==='bard'&&hit&&!target.dead&&!!S.flex&&!!target.status.dazed,
  bonus:a.type==='archer'&&!a.dead&&!(S.id==='bonus'&&S.before[S.i].agenda?.some(x=>x.bonusAttack)),
  immunity:false
 })[key];
 if(!confirmed)return;
 S.procKey=key;
}
function timeProc(S){
 if(!S.procKey)return;
 const k=S.procKey,when=k==='second'?(S.hits[1]||S.hit+20):k==='bonus'&&S.id!=='bonus'?S.n-13:S.hit;
 S.procAt=S.cast+when+(k==='second'?0:2);
 S.procLen=k==='bonus'||k==='riven'?44:36;
 S.total=Math.max(S.total,S.procAt+S.procLen+1)
}
function procRibbon(key,f,span,y){
 if(f<=0||f>=span)return;
 const [,role,title]=PROC_TABLE[key],tint=PROC_TONE[role],face=art[procFace(key)],im=art[procIcon(key)];
 const img=key==='riven'?art.card_riven:null;
 const wide=key==='bonus',h=img?232:166,w=wide?1090:940;
 const white=tint[1],edge=tint[0],deep=tint[2];
 const mid=img?y+5:y;
 const t0=6,hold=span-7;
 const iconX=-w/2+157;
 ribbonPlane(f,0,t0,hold,span,1,800,mid,w,h,tint,(d,v)=>{
   c.save();c.fillStyle='#110d16';c.fillRect(-w/2,-h/2,w,h);
   if(img){
    const z=(1.01+d*.045)*w/img.width,ih=img.height*z;
    c.drawImage(img,-img.width*z*.5,-ih*.53,img.width*z,ih);
    const grad=c.createLinearGradient(0,0,0,h*.5);
    grad.addColorStop(0,'#0f071100');grad.addColorStop(1,'#100711ca');
    c.fillStyle=grad;c.fillRect(-w*.5,0,w,h*.5);
   }else{
    const grad=c.createLinearGradient(-w*.5,0,w*.5,0);
    grad.addColorStop(0,deep+'d0');grad.addColorStop(.33,deep+'45');grad.addColorStop(.68,'#09091466');grad.addColorStop(1,deep+'cd');
    c.fillStyle=grad;c.fillRect(-w/2,-h/2,w,h);
    if(face&&im!==face){
     const size=397+28*d,fx=w/2-339;
     c.save();c.globalAlpha=.78;c.drawImage(face,fx,-size*.405,size,size);
     let veil=c.createLinearGradient(fx,0,fx+298,0);
     veil.addColorStop(0,'#0e0b15');veil.addColorStop(.52,'#0e0b15b0');veil.addColorStop(1,'#0e0b1510');
     c.fillStyle=veil;c.fillRect(fx,-h/2,340,h);
     const ease=c.createLinearGradient(fx-110,0,fx,0);
     ease.addColorStop(0,'#0e0b1500');ease.addColorStop(1,'#0e0b15');c.fillStyle=ease;c.fillRect(fx-110,-h/2,111,h);
     c.restore()
    }
    for(let i=0;i<(low?6:16);i++){
     const ry=h*(rand(i+62)-.5),rx=((rand(i+7)+d*.47)%1-.5)*w;
     ray(rx,ry,.009,18+53*rand(i+370),.6+rand(i+880),i%3?edge+'80':white+'60',1.5)
    }
   }
   if(im){
    const cx=iconX,rad=img?62:68,sy=img?-20:0;
    c.save();c.translate(cx,sy);
    const z=.92+.08*sat(f,1,6)+.055*range(f,2,5,6,10);
    c.scale(z,z);
    c.save();c.beginPath();c.arc(0,0,rad,0,2*PI);c.clip();c.fillStyle='#21141b';c.fill();
    c.drawImage(im,-rad,-rad,2*rad,2*rad);c.restore();
    const rim=c.createLinearGradient(-rad,-rad,rad,rad);
    rim.addColorStop(0,edge);rim.addColorStop(.25,'#fff1c7');rim.addColorStop(.5,'#af7034');rim.addColorStop(.85,'#ffe6a0');rim.addColorStop(1,deep);
    for(const [r,b] of [[rad,3.5],[rad+5,1.1]]){
     c.strokeStyle=rim;c.lineWidth=b;c.beginPath();c.arc(0,0,r,0,PI*2);c.stroke()
    }
    if(key==='immunity'){
     c.strokeStyle='#a2f1c9';c.lineWidth=4.3;c.beginPath();c.arc(0,0,rad+4,0,PI*2);c.stroke();
     c.beginPath();c.moveTo(-rad*.75,rad*.75);c.lineTo(rad*.75,-rad*.75);
     c.lineCap='round';c.lineWidth=13;c.strokeStyle='#0f261f';c.stroke();c.strokeStyle='#b6ffe3';c.lineWidth=7;c.stroke()
    }
    const a=f*.084-2.76;
    gleam(Math.cos(a)*rad,Math.sin(a)*rad,.78*range(f,2,5,14,24),.64,-.18);
    c.restore()
   }
   c.restore()
 });
 c.save();
 const mx=img?800:wide?843:832,my=mid+(img?72:0),s=img?.57:wide?.58:.54;
 c.translate(mx,my);c.scale(s,s);c.translate(-800,0);
 writtenName({banner:span-4,pass:false,foe:false,id:key,r:role,i:role,before:{[role]:{y:0,h:0}}},f-4,procCaption(title),0,(wide?654:img?610:518)/s);
 c.restore()
}
function drawProc(S,f,units,cam){
 if(!S?.procKey||f<=S.procAt||f>=S.procAt+S.procLen)return;
 const unit=units[S.j],hero=units[S.i];
 const center=((unit.y-unit.h*.45)+(hero.y-hero.h*.45))*.5*cam.z+cam.y;
 const dst=S.after[S.j];
 let y=S.procKey==='dance'?(dst.y-.62*dst.h<450?764:258):center<485?722:303;
 if(S.result&&rollMode!=='off'&&visibleHud&&y<400)y=Math.max(y,S.procKey==='riven'?365:337);
 procRibbon(S.procKey,f-S.procAt,S.procLen,y)
}
function cuePlan(S,ev){
 registerProc(S,ev);
 S.presentation=rollMode;
 S.result=resultCue(S,ev);
 const p=ev?.gbReceipt?gbEyesLead(S):0;
 const performance=S.r==='bard'&&S.crit&&list(S.id,'song chord riff anthem taunt fortune dance');
 S.bardArt=performance;
 const named=S.meta.card||list(S.id,'mana riff anthem taunt fortune')||S.r==='bard'&&S.id==='dance';
 S.card=!!(S.zoom&&(S.pass||S.id==='guard'||performance||named&&!S.crit));
 if(list(S.id,'riven dance')&&!performance)S.card=false;
 if(S.spin)S.card=true;
 if(S.pass&&ev?.eyesSeen)S.card=false;
 S.skillArt=S.spin?'spin':S.card&&!S.crit?({double:'double',split:'double',hamstring:'hamstring',mark:'mark',revive:'revive',riven:'riven'})[S.id]||'':'';
 S.banner=!S.card?0:S.pass?64:performance?45:S.id==='guard'?58:S.spin?42:S.skillArt?51:S.r==='rogue'?43:37;
 S.rollAt=p+S.banner;S.bannerAt=p;
 S.cast=p+S.banner-(S.pass&&S.banner?20:0);S.total=S.cast+S.n;timeProc(S);
}
function measureLine(str,x,y,size,face,color,width=1300){
 c.save();c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;
 c.font=size+'px '+face+', Georgia, serif';
 c.shadowColor='#0b0610';c.shadowBlur=5;c.shadowOffsetY=2;
 c.fillText(str,x,y,width);c.restore()
}
// HF40.2 streamer: the same cn-raw, cn-total and cn-tag type and colours.
// Composite the text once per cast. No full-screen overlay or pause.
const rollCaptions=new WeakMap();
function makeRollCaption(S){
 const R=S.result, sw=1060, sh=116;
 const canvas=document.createElement('canvas');canvas.width=sw;canvas.height=sh;
 const g=canvas.getContext('2d');
 const warm='#ea8d02',red='#e42e18',milk='#f4e6c8',good='#59da82';
 const cx=sw/2, cy=sh/2;
 g.save();g.translate(cx,cy);g.scale(cx,cy);
 const veil=g.createRadialGradient(0,0,.04,0,0,1);
 veil.addColorStop(0,'#0f0908ef');veil.addColorStop(.56,'#100909d6');veil.addColorStop(.86,'#130b0a72');veil.addColorStop(1,'#12070a00');
 g.fillStyle=veil;g.fillRect(-1,-1,2,2);g.restore();
 g.translate(cx,0);g.textBaseline='middle';g.lineJoin='round';g.textAlign='center';
 function font(weight,size,tracking=0){
   g.font=weight+' '+size+'px "Segoe UI",Tahoma,Arial,sans-serif';
   if('letterSpacing' in g)g.letterSpacing=tracking+'px'
 }
 function word(str,x,y,max,color,stroke=3){
   g.strokeStyle='#0c0805';g.lineWidth=stroke;g.strokeText(str,x,y,max);
   g.fillStyle=color;g.fillText(str,x,y,max)
 }
 const bar=g.createLinearGradient(0,13,0,99);
 for(const [t,v] of [[0,'#f0d9a000'],[.32,'#f0d9a09c'],[.68,'#f0d9a09c'],[1,'#f0d9a000']])bar.addColorStop(t,v);
 g.fillStyle=bar;g.fillRect(-.75,13,1.5,86);
 const d=82;
 font(700,19,1.5);
 word(R.seal?'ЗАЩИТА':'ВЫПАЛО',-d,24,146,milk);
 word('С БОНУСАМИ',d,24,155,milk);
 font(900,64);word(String(R.raw),-d,72,140,warm,5);word(String(R.total),d,72,140,red,5);
 const route=R.target, left=-297, right=297;
 font(800,29);word(R.name,left,route?39:58,255,warm,4);
 if(route){
   font(800,23);word((R.seal?'':'→ ')+route,left,74,251,red,3.5)
 }
 const delta=Number(R.delta)||0;
 let summary=R.verdict;
 if(delta){
  font(800,26);
  const hp=(delta>0?'+':'−')+Math.abs(delta)+' HP', w1=Math.min(161,g.measureText(summary).width), w2=Math.min(100,g.measureText(hp).width);
  word(summary,right-(w2+12)*.5,39,w1,milk,4);
  word(hp,right+(w1+12)*.5,39,w2,delta>0?good:red,4)
 }else{
  font(800,26);word(summary,right,39,260,milk,4)
 }
 const tags=Object.values(S.input?.tags||{}).filter(Boolean);
 const details=tags.length>1&&R.gain?'Бонусы '+(R.gain>0?'+':'')+R.gain:R.note||(R.gain?'Бонус '+(R.gain>0?'+':'')+R.gain:'Без бонусов');
 const pair=String(details).match(/^(.+)\s([+−-]?\d+(?:[.,]\d+)?%?)$/u);
 font(700,22);
 if(pair){
  const width=Math.min(183,g.measureText(pair[1]).width);
  font(800,23);const amount=Math.min(71,g.measureText(pair[2]).width);
  word(pair[2],right+(width+7)*.5,74,amount,tags.length===1?(tags[0].kind==='good'?good:red):R.gain>0?good:red);
  font(700,22);word(pair[1],right-(amount+7)*.5,74,width,warm)
 }else word(details,right,74,255,milk);
 return canvas
}
// Keep just the last raster, not the finished action and its board snapshots.
// The step gate can replace scene, queue and active actor before the next click.
let settledRoll=null;
function captionFor(S){
 let sheet=rollCaptions.get(S);
 if(!sheet){sheet=makeRollCaption(S);rollCaptions.set(S,sheet)}
 return sheet
}
function rollOpacity(S,f){
 if(rollMode==='off')return 0;
 if(!S)return settledRoll?1:0;
 if(!S.result||f<=S.rollAt)return 0;
 // A linked interception changes attacker before the camera returns.
 // Never display the interceptor's result as the enemy's reply.
 const swap=S.follow?1-sat(f,S.followAt-6,S.followAt):1;
 return sat(f,S.rollAt,S.rollAt+4)*swap
}
function rollDisplay(S,f){
 const alpha=rollOpacity(S,f);
 if(!alpha)return;
 const sheet=S?captionFor(S):settledRoll;
 c.save();c.globalAlpha=alpha;
 const y=visibleHud?146:12;
 c.drawImage(sheet,(W-sheet.width*.85)*.5,y,sheet.width*.85,sheet.height*.85);
 c.restore()
}

// A snapshot may include multiple turns for one actor. Keep position and turn identity
// independent of the actor and of the name printed on the card.
function queueView(state){
 const live=Object.values(state).filter(q=>!q.dead);
 if(!live.some(q=>q.agenda))return null;
 return live.flatMap(q=>(q.agenda||[]).map(entry=>({...q,...entry,acted:0}))).sort((a,b)=>a.rank-b.rank)
}
function assignQueue(state,rows){
 const byId=new Map(Object.keys(state).map(k=>[k,[]]));
 if(rows===null){for(const q of Object.values(state))delete q.agenda;return}
 if(!Array.isArray(rows))throw Error('Ожидался список ходов.');
 const turns=new Set();
 rows.forEach((entry,rank)=>{
  const row=typeof entry==='string'?{id:entry}:entry;
  if(!row||!byId.has(row.id)||!inFight(state[row.id]))throw Error('Неизвестный или выбывший боец в очереди.');
  const turnId=String(row.turnId??('slot-'+rank));
  if(turns.has(turnId))throw Error('Повтор turnId в очереди.');
  turns.add(turnId);
  const r={rank,turnId,ownTurnId:String(row.ownTurnId??turnId),bonusAttack:!!row.bonusAttack};
  if(Number.isFinite(row.roll))r.die=row.roll;
  if(Number.isFinite(row.init))r.init=row.init;
  byId.get(row.id).push(r)
 });
 for(const [k,entries] of byId)state[k].agenda=entries
}
function releaseScene(S,ok){
 if(S?.doneSignal)S.doneSignal(ok,ok?copy(board):null)
}

const allFront=['priest','warrior','rogue'],allBack=['archer','mage','bard'],allHeroes=Object.keys(roles);
const enemyNames={chief:'Главарь',e1:'Стрелок I',e2:'Стрелок II',e3:'Стрелок III'};
for(let [i,v] of ['I','II','III','IV','V','VI','VII','VIII','IX','X','XI'].entries())enemyNames['b'+(i+1)]='Бандит '+v;
const names={...roles,...enemyNames},heroes={warrior:'warriorM1',rogue:'rogueM1',archer:'archerF1',priest:'priestF1',bard:'bardM2',mage:'mageF2'};
let friends=[],front=[],backs=[],enemies=[],enemyFront=[],enemyRear=[],ids=[],formation={},setup='line';
const inFight=a=>!!a&&!a.dead&&a.hp>0;
const rooted=a=>!!(a.status.ice||a.status.cripple);
const contacts=(s,id)=>inFight(s[id])?enemyFront.filter(k=>inFight(s[k])&&s[k].type!=='bowman'&&s[k].link===id):[];
function roundNo(state=board){return state[friends[0]]?.round||Object.values(state)[0]?.round||1}
const effectNames={grip:'Прижат лютоволком',king:'Король',fear:'Устрашение',deepWound:'Глубокая рана',infection:'Гнойная рана',sickness:'Болезнь',bleed:'Кровотечение',fire:'Горение',ice:'Лёд',cripple:'Подкошен',stunned:'Оглушение',dazed:'Дезориентация',alert:'Готовность',luck:'Удача',wisdom:'Мудрость',bless:'Защита',mark:'Метка',music:'Риф',chorus:'Бодрящий фон',taunted:'Насмешка',rageup:'Ярость банды',presence:'Присутствие',faith:'Вера'};
const inRounds=['wisdom','bless','mark','music','chorus','taunted'];
function connection(a,b){return a.bad?a.link===b.id:b.link===a.id||b.type==='bowman'&&a.nextTo===b.id&&Math.hypot(a.x-b.x,a.y-b.y)<290}
function moveTo(o,x,y){o.x=x;o.y=y;o.nextTo=''}
function face(a,b){if(Math.abs(b.x-a.x)>47)a.dir=b.x<a.x?-1:1}
const list=(v,s)=>s.split(' ').includes(v),copy=x=>JSON.parse(JSON.stringify(x));
function idle(a){return a.bad?a.type+'_idle':a.type==='rogue'?heroes[a.id]+'_0':heroes[a.id]}
function protectedPose(a){return beastType(a.type)?animalPose(a,'guard'):a.bad?a.type+'_guard':a.type==='warrior'?heroes[a.id]==='warriorM1'?'warBrace':heroes[a.id]+'_5':idle(a)}
const attackTypes={howl:['Вой',66,26],leap:['Прыжок',94,64],maul:['Терзание',58,28],punch:['Удар',57,30],shoot:['Выстрел',55,32],brace:['Оборона',32,14],shout:['Боевой крик',63,24]};
for(let [i,[title,n,f]] of Object.entries(attackTypes))specs[i]={title,n,marks:[f],card:i==='shout'};
const physical='leap maul normal power crit intercept stun exposed punch';
const inShadow='shadow shadowcrit riven hamstring';
const healList='heal royal armor wisdom revive fortune';
const selfList='howl potionhp potionmp guard brace aggro shout anthem riff silence retreat meditate mana';
const attacksIn='enemy hard miss partial second passive';
const magicBall='fireball firecrit arcana firebolt icebolt';
const procTime={bless:3,wisdom:3,ice:1,fire:2,bleed:3,guarded:1,luck:3,music:3,mark:3,stunned:1,cripple:1,faith:2};

let board={},selected='warrior',chosen='b1',ally='warrior',mode='auto',cinema=true,low=false,mute=false;
let focusId='intercept',scene=null,frame=0,playing=false,busy=false,stamp=0,serial=0,auto=-1,rate=1,finished=false,hover='',lastFocus='',nextAudio=0;
function track(S,t){
 if(S.charge)t=chargeTrack(S,t);
 const h=heroes[S.who],seq=tracks[h]?.[S.what];if(!seq)return null;
 let t0=Math.min(seq.length-1,Math.max(0,Math.floor(t))),a=seq[t0],b=seq[t0+1];if(!a||a.length<2)return null;
 if(!b||b.length<2||b[5]!==a[5])return a;
 let f=clamp(t-t0);return [t,a[1],lerp(a[2],b[2],f),lerp(a[3],b[3],f),lerp(a[4],b[4],f),a[5]]
 return null
}
function hitFor(S,k){
 let i=S.group.indexOf(k);
 return S.hits[i]??S.hit
}
function sounds(S){
 const {cast:a,id,hit:h,melee,shot,shadow,spin,card,r}=S,E=[];
 const put=(f,name,gain=1)=>E.push([f,name,gain]);
 if(S.procKey)put(S.procAt,'breath',.64);
 if(card){
  if(id==='guard')put(S.bannerAt,'guard_drop',.75);
  else if(S.pass){put(S.bannerAt+8,'breath',.84);put(S.bannerAt+21,'breath',.84)}
  else put(S.bannerAt+(S.bardArt?3:0),'breath',.86)
 }
 if(S.charge?.bow)put(a+S.charge.start,'tension',.9);
 if(packKind!=='bandits'&&animalAudio(S,E))return E.sort((a,b)=>a[0]-b[0]);
 if(id==='aggro')return E;
 if(id==='shout')put(a+h-2,'roar',.83);
 else if(id==='guard'||id==='brace')put(a+h,'block',.67);
 else if(id==='dance'){put(a+4,'chord',.76)}
 else if(r==='bard'){put(a+5,'lute');put(a+h-2,'chord');if(list(id,'riff anthem'))put(a+h+17,'lute',.74)}
 else if(r==='priest'||id==='meditate')put(a+h-20,'ward');
 else if(list(id,magicBall)){put(a+S.meta.release-2,'fire',.54)}
 else if(shadow||id==='silence')put(a+Math.max(0,h-27-(S.charge?.extra||0)),'smoke');
 else if(spin)put(a+h-8,'whirl');
 else if(melee){if(!S.link){put(S.pass?S.bannerAt+1:a+5,'rush',.77);put(S.pass?a+9:a+13,'step',.68)}put(a+h-3,'swipe')}
 if(!S.aid)for(let [idx,f] of S.hits.entries()){
   if(S.react==='second'&&idx===1){put(a+f-6,'ward',.8);continue}
   let result=gbArrowCode(S,idx,S.outcomeBy[S.group[idx]]||S.outcome);
   if(shot)put(a+f-6,'bow');
   let hit=result==='miss'?'miss':list(result,'block partial')?'block':id==='icebolt'?'ice':list(id,magicBall+' embers')?'burst':shot?'arrow':S.crit?'heavy':'hit';
   if(idx===0||id!=='faith')put(a+f,id==='power'&&hit==='hit'?'heavy':hit,spin?.65:.94)
 }
 newScore(S,E);
 if(S.charge&&!S.charge.bow&&!S.foe&&!S.charge.magic)for(const q of E)if(list(q[1],'heavy hit tone_cleave tone_blade tone_weight'))q[2]*=q[1]==='heavy'?1.62:1.19;
 return E.sort((a,b)=>a[0]-b[0])
}
function beastGrip(s,a,g,m){
 a.pin=g.id;a.target=g.id;a.link=g.id;g.link=a.id;g.nextTo='';
 g.pinnedBy=a.id;g.status.grip=1;
 const arriving=m.before[a.id].x<g.x?-1:1;
 const side=arriving<0&&g.x-.21*g.h>104?-1:g.x+.21*g.h<W-104?1:-1;
 a.x=g.x+side*g.h*.21;a.y=g.y;a.dir=-side;
}
// Адаптер для готовых результатов. Геометрию задаёт floor44, состояние меняется
// только у временных копий, выбор цели и правила боя остаются в клиенте.
function describeMove(who,what,target,choice,start,zoom,ev,follow=false){
 const before=copy(start),after=copy(start);
 const i=who,j=target,id=what,react='',note='',victimOfPass=ev.passTarget||'';
 const A=after[i],B=after[j],woundTick=null,old=A.link;
 const meta=specs[what],r=A.type,foe=A.bad,pass=id==='intercept',spin=id==='spin',shadow=list(id,inShadow),melee=list(id,physical)||shadow,shot=list(id,'arrow bullseye split double bonus shoot');
 let aid=list(id,healList+' '+selfList+' mark taunt'),crit=list(id,'crit shadowcrit firecrit bullseye lightcrit chord priestcrit boltcrit magwandcrit')||list(choice,'crit killcrit');
 let hits=[...meta.marks],hit=hits[0],n=meta.n;
 const card=false,cast=0;
 const outcome=ev.outcome||ev.rows[0]?.outcome||'hit';
 const group=[...new Set([j,...ev.rows.map(row=>row.target).filter(k=>after[k])])];
 const outcomeBy=Object.fromEntries(group.map(k=>[k,ev.outcomeBy?.[k]??ev.rows.find(t=>t.target===k)?.outcome??outcome]));
 if(spin)hits=hits.slice(0,group.length);
 const link=ev.placed44&&!spin&&!list(id,'leap maul')?melee||pass:connection(A,B);
 const evade=pass&&outcome==='miss',flex=r==='bard'&&requestsDance(id,ev);
 if(ev.placed44?.lanes&&shadow)A.lastShadow=j;
 if(flex&&!list(outcome,'miss block'))B.status.dazed=1;
 const cardId=id==='priestcrit'?'lightcrit':id==='shout'?'aggro':id==='royal'?'heal':list(id,'split')?'double':id;
 const m={who,what,id,i,j,r,foe,pass,spin,shadow,shot,melee,aid,react,before,after,woundTick,group,hits,hit,n,cast,crit,zoom,card,cardId,meta,choice,outcome,outcomeBy,link,old,order:serial+1,evade,victimOfPass,flex,note};
 return finishSetup(m,ev,follow)
}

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
function moteLayer(n,scale=1,motion=0){
 c.save();c.globalCompositeOperation='lighter';
 for(let i=0;i<67;i++){
  let d=rand(i*842+8),x=rand(i*77+124)*1760-80+Math.sin(i+n*.064)*9*d-motion*d,y=rand(i+84)*986-60-n*(.18+d*.71);
  y=(y+1090)%1040-50;
  let a=scale*(.16+.12*Math.cos(.091*n+i*3.9))*(.3+.7*(1-x/1704))*d;
  c.globalAlpha=clamp(a);
  if(i%7===0)dab(x,y,9,10,'#f6ce87');
  ray(x,y,.04*n+i,1+2*d,1.53,'#ffde96',.7)
 }
 c.restore()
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
function curve(keys,n){
 if(n<=keys[0][0])return keys[0][1];
 let i=0;while(i+1<keys.length&&keys[i+1][0]<n)i++;
 if(i>=keys.length-1)return keys[i][1];
 const a=keys[i-1]||keys[i],b=keys[i],d=keys[i+1],e=keys[i+2]||d;
 const dt=d[0]-b[0],u=(n-b[0])/dt,v=(d[1]-b[1])/dt;
 function slope(k,j){return k*j>0?2*k*j/(k+j):0}
 const left=slope((b[1]-a[1])/(b[0]-a[0]||1),v),right=slope(v,(e[1]-d[1])/(e[0]-d[0]||1));
 return lerp(b[1],d[1],ease(u))+dt*u*(1-u)*((1-u)*left-u*right)
}
const sample=(ls,n)=>{let j=ls.length-1;while(j>0&&n<ls[j][0])--j;return ls[j][1]};
const range=(n,a,b,d,e)=>sat(n,a,b)-sat(n,d,e);
function lightFloor(x,y,width,weight=1,angle=.02){
 c.save();c.globalAlpha*=weight;dab(x+width*.6,y+7,width*1.82,width*.124,'#110d17b8',angle+.021);
 dab(x,y,width*1.26,width*.165,'#0e0910d9',angle);
 dab(x,y,width,.057*width,'#0e0708ec',angle);c.restore()
}
function wound(x,y,size,n,crit,rot=-.36){
 if(n<28)return;
 c.save();c.translate(x,y);c.rotate(rot);let k=size*(crit?1.45:1)*(.82+.18*sat(n,28,32));c.scale(k,k);
 dab(0,0,40,17,'#b31302cd');path([[-41,1],[-10,-4],[0,-3],[25,-2],[42,-5],[8,2],[0,1],[-16,4]],'#450a10');
 ray(-2,-.8,-.055,31,1.36,n<34?'#ff9b6e':'#e3371f',1);
 if(crit){c.rotate(-rot);const l=sat(n,31,59);ray(-6,3,1.68,21*l,1.7,'#9e170a',.15);ray(5,0,1.48,12*l,1.2,'#a71f0a',.25)}
 c.restore()
}
function emblem(x,y,n,size=1){
 c.save();c.translate(x,y+Math.sin(n*.126)*4);c.scale(size,size);dab(0,0,54,42,'#d87d273d');
 path([[-23,-14],[0,-4],[23,-14],[0,15]],'#140f12');
 path([[-21,-13],[0,-4],[21,-13],[0,12]],'#efd09a');path([[-14,-10],[0,-4],[14,-10],[0,3]],'#712e20');
 path([[-5,-15],[0,-22],[5,-15],[0,-8]],'#ffe1aa');c.restore()
}
// Additional full drawings from Focus. Original event frames are the timing anchors.
function enrichTracks(){
 if(enrichTracks.ready)return;
 enrichTracks.ready=true;
 Object.assign(sk,{
  timing_blade14:[.4421,.7431,.9948,.9852,0],
  timing_blade15:[.3525,.7229,.9926,.6269,0],
  timing_rogueF1_1:[.567,.842,.091,.427,0],timing_rogueM1_1:[.577,.85,.069,.451,0],
  timing_rogueF1_6:[.478,.79,.994,.011,0],timing_rogueM1_6:[.422,.81,.993,.012,0],
  timing_warriorF1_0:[.518,1,.838,.302,0],timing_warriorF2_0:[.465,1,.876,.262,0]
 });
 for(const [base,abilities] of Object.entries(tracks)){
  const r=D.cast[base].role;
  for(const [id,src] of Object.entries(abilities)){
   const spec=specs[id],h=spec.marks[0],n=spec.n;
   // Keep the spatial samples and all intentional empty cels in smoke.
   const rows=[];let ix=0;
   for(let j=0;j<n;j++){
    while(ix+1<src.length&&src[ix+1][0]<=j)ix++;
    const a=src[ix],b=src[ix+1],v=[j,...a.slice(1)];
    if(b&&b.length>1&&a.length>1&&b[5]===a[5]&&b[0]-a[0]<6)
     for(let k=2;k<=4;k++)v[k]=lerp(a[k],b[k],(j-a[0])/(b[0]-a[0]));
    rows.push(v)
   }
   function ink(start,end,cell){
    const key=typeof cell==='number'?base+'_'+cell:cell;
    if(!sk[key])throw Error('Отсутствует поза '+key);
    for(let j=Math.max(start,0);j<Math.min(end,n);j++)if(rows[j].length>1)rows[j][1]=key
   }
   if(r==='warrior'){
    const man=base==='warriorM1';
    if(list(id,'normal stun')){
     if(man){
      ink(h-3,h,'blade17');ink(h,h+4,'blade09');
      ink(h+4,h+8,'timing_blade15');ink(h+8,h+11,'timing_blade14');
      ink(h+11,h+15,'blade12');ink(h+15,h+19,'blade13')
     }else{
      ink(h===40?5:7,h===40?11:15,'timing_'+base+'_0');
      ink(h-6,h,11);ink(h,h+6,3);ink(h+6,h+14,4);
      ink(h+14,h+19,'timing_'+base+'_0');ink(h+19,h+24,base)
     }
    }
    if(man&&list(id,'power crit intercept')){
     if(id==='intercept'){
      ink(h-15,h-12,'blade06');ink(h-12,h-9,'blade04');
     }else{
      ink(h-14,h-12,'blade06');ink(h-12,h-9,'blade04')
     }
     ink(h-9,h-6,'blade05');ink(h-6,h-4,'blade07');
     ink(h-4,h-2,'blade08');ink(h-2,h,'blade17');ink(h,h+5,'blade09');
     ink(h+5,h+9,'blade10');ink(h+9,h+13,'timing_blade14');ink(h+13,h+17,'blade12');
     ink(h+17,h+21,'blade13')
    }
    if(!man&&list(id,'power crit intercept')){
     ink(id==='intercept'?23:3,id==='intercept'?30:7,'timing_'+base+'_0');
     ink(h-5,h,11);ink(h,h+6,3);ink(h+6,h+15,4);ink(h+15,h+20,'timing_'+base+'_0')
    }
    if(!man&&id==='guard')ink(3,10,'timing_'+base+'_0');
    if(!man&&id==='aggro'){ink(14,h,'timing_'+base+'_0');ink(59,69,'timing_'+base+'_0')}
    if(man&&id==='hard'){ink(59,63,'warReel');ink(63,67,'warFlinch');ink(67,n,base)}
    if(id==='spin'){
     ink(0,4,base);
     if(man){
      ink(29,32,'whirl3');ink(32,35,'whirl4');ink(35,37,'whirl5');ink(37,39,'whirl6');
      ink(39,42,'whirl7');ink(42,45,'whirl8');ink(45,48,'whirl2');ink(48,51,'whirl3');
     }
     ink(n-5,n,base)
    }
   }
   if(r==='rogue'){
    if(list(id,'shadow shadowcrit hamstring riven')){
     ink(h-25,h-21,5);ink(h-21,h-17,'timing_'+base+'_1')
    }
    if(id==='exposed'){
     ink(16,19,5);ink(19,25,'timing_'+base+'_1');ink(25,30,2);ink(30,h,5);
     ink(h,h+4,3);ink(h+4,h+8,'timing_'+base+'_6');ink(h+8,h+13,5);
     ink(h+13,h+18,2);ink(h+18,n,0)
    }
    if(id==='silence'){ink(8,13,5);ink(24,28,4);ink(28,34,5)}
   }
   if(r==='archer'&&list(id,'arrow bullseye double split bonus')){
    for(const at of spec.marks){
     // Loose on the first frame of flight, then let the hand carry through.
     if(at===h){ink(at-13,at-10,5);ink(at-10,at-6,2)}
     ink(at-6,at+1,3);ink(at+1,at+4,6);
     if(at!==spec.marks[spec.marks.length-1]){ink(at+3,at+6,4);ink(at+6,at+8,1);ink(at+8,at+10,5);ink(at+10,at+12,2)}
     else {ink(at+4,at+9,6);ink(at+9,at+13,4);ink(at+13,at+20,0)}
    }
   }
   if(r==='priest'){
    if(list(id,'light lightcrit faith prieststaff priestcrit')){ink(4,11,0);ink(h+17,h+25,0);ink(h+25,n,base)}
    else if(list(id,'heal royal armor wisdom revive mana')){
      ink(id==='mana'?13:20,id==='mana'?17:26,1);
      ink(id==='mana'?17:26,id==='mana'?22:32,5);
      if(id!=='mana')ink(32,36,1);
      if(id==='mana'){ink(40,47,1);ink(47,56,5);ink(56,61,1)}
      if(id==='revive'){ink(82,86,2);ink(86,90,4)}
    }
   }
   if(r==='mage'){
    if(id==='meditate'){
     ink(20,34,2);ink(34,55,1);ink(55,64,4)
    }else if(id!=='embers'){
     const release=spec.release;
     ink(0,4,base);
     if(id==='firecrit')ink(4,14,1)
     ink(release-1,h+2,3);ink(h+2,h+17,4);ink(h+17,n,base)
    }
   }
   if(r==='bard'){
    if(id==='dance'){
     // The musician now keeps playing through all seven steps of the dance.
     for(let j=41,z=0;j<98;j+=4.5,z++)ink(Math.round(j),Math.round(j+4.5),z===5||z===11?2:z%2);
     ink(99,104,4);ink(104,n,base)
    }
    if(id==='chord'){ink(19,23,1);ink(31,34,0);ink(43,47,1);ink(55,59,2);ink(75,80,2)}
    if(id==='song')ink(47,51,2);
    if(id==='fortune')ink(51,57,2)
   }
   softenChannels(rows,r);
   abilities[id]=rows
  }
 }
}
function heroBeat(o,a,S,t,cell){
 if(t<0||t>=S.n||a.bad||!o.key)return;
 const id=S.id,r=a.type,h=S.hit,dt=t-h,base=heroes[a.id],H=a.h;
 const pulse=(u,p,q,r,s)=>range(u,p,q,r,s);
 let shift=0,tilt=0,rise=0;
 const sway=Math.sin(.19*t);
 if(r==='warrior'){
  const man=base==='warriorM1';
  // Turn with the new windup cel, so a long intercept never mirrors a
  // stationary drawing on adjacent frames.
  if(S.pass&&S.charge&&dt>= (man?-24:-22))o.flip=o.dir=S.after[S.i].dir;
  if(S.melee&&!S.spin){
   if(S.link||S.pass){
    if(man&&list(o.key,'blade01 blade02 blade03'))o.key=dt<-18?'blade11':'blade06';
    if(!man&&o.key===base+'_1')o.key=dt<-17?'timing_'+base+'_0':base+'_2'
   }
   if(man&&S.bladeFinish&&list(id,'power crit intercept')&&dt>=11&&dt<14)o.key='timing_blade14';
   const prep=pulse(dt,-20,-10,-7,-2),follow=pulse(dt,-5,.6,4,15);
   shift=.033*follow-.014*prep;tilt=.025*follow-.015*prep;
   if(!S.link&&!S.pass&&o.key===base+'_1')rise=.025*Math.sin(Math.PI*clamp((t-5)/(h-14)))
  }else if(id==='spin'){
   const wind=pulse(dt,-26,-15,-7,-1),arc=pulse(dt,-10,0,17,32);
   shift=-.016*wind+.029*Math.cos(.375*dt)*arc;tilt=.019*Math.sin(.375*dt)*arc;
   rise=.013*(1-Math.cos(.435*dt))*arc
  }else if(id==='aggro'){
   const charge=pulse(dt,-26,-17,-9,-1),roar=pulse(dt,-6,1,23,34);
   shift=-.019*charge+.017*roar;tilt=-.021*charge+.018*roar
  }else if(id==='guard')shift=.016*pulse(t,4,13,21,36)
 }else if(r==='rogue'){
  if(id==='exposed'&&S.link&&o.key==='timing_'+base+'_1')o.key=base+'_5';
  if(S.bladeFinish){
   if(id==='hamstring'&&dt>=-3&&dt<0)o.key=base+'_4';
   if(dt>=11&&dt<15)o.key=base+'_5';
   if(dt>=15&&dt<19)o.key=base+'_2'
  }
  const lunge=pulse(dt,-4,1,4,11);
  shift=.039*lunge-.018*pulse(dt,-12,-7,-5,-2);tilt=.019*lunge;
  if(id==='exposed'&&!S.link)rise=.05*pulse(dt,-17,-12,-11,-7);
  if(S.shadow&&shadowOffset(S,t)< -18)rise=.011*pulse(dt,-24,-21,-20,-18);
  // Stay registered during the launch. The turn in smoke has its own invisible interval.
  if(S.shadow&&shadowOffset(S,t)> -17&&shadowOffset(S,t)< -11)o.opacity=0;
 }else if(r==='archer'){
  if(S.shot)for(const at of S.hits){
    const d=t-at,draw=pulse(d,-18,-10,-8,-5),snap=pulse(d,-8,-5,-3,4),easeBack=pulse(d,-2,3,4,10);
    tilt+=-.017*draw+.019*snap-.008*easeBack;shift+=-.012*draw+.015*snap-.007*easeBack
  }
  if(id==='mark'){const draw=pulse(dt,-19,-8,6,17);tilt=-.013*draw;shift=-.01*draw}
 }else if(r==='mage'){
  if(id==='meditate'){tilt=.012*sway;shift=.007*sway}
  else if(id!=='embers'){
   const d=t-S.meta.release,charge=pulse(d,-26,-10,-6,-1),cast=pulse(d,-6,0,4,16),settle=pulse(d,9,15,20,32);
   tilt=-.022*charge+.031*cast-.009*settle;shift=-.020*charge+.021*cast-.008*settle
  }
 }else if(r==='priest'){
  const draw=pulse(dt,-34,-20,-18,-11),cast=pulse(dt,-18,-9,5,16);
  tilt=-.014*draw+.017*cast;shift=-.009*draw+.013*cast;
  if(id==='revive')rise=.03*pulse(dt,-15,-4,5,17)
 }else if(r==='bard'){
   const riff=id==='riff',down=id==='dance'?9:riff?8:9.1,phase=(t-h)*Math.PI*2/down;
   tilt=(riff?.031:.014)*Math.cos(phase);shift=(riff?.014:.007)*Math.cos(phase-.77)
 }
 const envelope=pulse(t,0,6,S.n-12,S.n-1);
 // Transfer the weight by rotating around the floor socket. The cel already
 // contains its stride, so a second translation would drag both planted feet.
 o.lean+=o.dir*(tilt+.55*shift)*envelope;o.lift+=H*rise*envelope
 if(S.charge)chargeRoot(o,a,S,t);
}

// A local 24 fps clock for the drawn poses, props and their attached particles.
// Event marks, projectiles, sound and the start/end of the turn remain synchronous.
function animeTime(S,t){
 if(!S||t<=0||t>=S.n-1||S.r==='bard'||S.id==='embers'||isPotion(S.id))return t;
 const holdSpell=S.meta.release>0,first=S.hit;
 // Bend just the anticipation. Arrive with unit velocity at the sound of the
 // swipe, the loose of the string, or the release of the spell.
 const cue=holdSpell?S.meta.release:S.shot?first-6:
     S.r==='priest'?first-7.2:S.spin?first-8:S.melee?first-6:first;
 if(t<cue){
  const span=Math.min(cue,holdSpell?22:S.melee?14:17);
  if(t<=cue-span)return t;
  const u=(cue-t)/span,e=4*u*(1-u);
  return t-span*(S.melee?.064:holdSpell?.070:.048)*e*e
 }
 if(S.aid||t<first)return t;
 // Each hit has its own decreasing pause. Do not shift the next hit, the
 // following arrow's release, the end of the clip, or a subsequent cast.
 for(let i=S.hits.length-1;i>=0;i--){
  const d=t-S.hits[i];
  if(d<0)continue;
  const result=gbArrowCode(S,i,S.outcomeBy[S.group[i]]||S.outcome);
  if(result==='miss'||(S.react==='second'&&i>0))return t;
  // A chained spin or a new nock must keep moving through the
  // intermediate contact. Hold the final follow-through only.
  if(i+1<S.hits.length&&(S.spin||S.shot))return t;
  const stop=result==='block'||result==='partial';
  const strong=!stop&&(S.crit||S.lethal||S.id==='power');
  const gap=(S.hits[i+1]??(S.n-1))-S.hits[i];
  const span=Math.min(gap,S.lethal?12:strong?19:stop?9:11.5);
  if(d>=span)return t;
  const factor=strong?.84:stop?.53:S.spin?.32:S.shot?.48:.61;
  const r=1-d/span;
  return t-factor*d*r*r
 }
 return t
}

// Ease only the root channels of a drawing. Never blend or warp limbs. The
// hidden gap between leaving and re-entering smoke must remain completely empty.
function softenChannels(rows,role){
 const axes=role==='rogue'?[2,3,4]:role==='warrior'?[3]:[2];
 const radius=role==='mage'||role==='priest'?4:role==='rogue'?3:2;
 const falloff=radius===4?[70,56,28,8,1]:radius===3?[20,15,6,1]:[6,4,1];
 for(let start=0;start<rows.length;){
  if(rows[start].length<2){start++;continue}
  let end=start;
  while(end+1<rows.length&&rows[end+1].length>1&&rows[end+1][5]===rows[start][5])end++;
  for(const axis of axes){
   const values=rows.slice(start,end+1).map(row=>row[axis]);
   for(let j=start;j<=end;j++){
    let v=0,sum=0;
    for(let k=-radius;k<=radius;k++){
     const w=falloff[Math.abs(k)];
     v+=w*values[clamp(j+k,start,end)-start];sum+=w
    }
    rows[j][axis]=v/sum
   }
  }
  start=end+1
 }
}

// Insert anticipation on the same timeline as the rest of the turn. The
// original shared movement data stays immutable, including after a replay.
function addCharge(S){
 // One hold for the whole gesture. The travel time after release and the
 // separation between consecutive hits (spin, double shot) remain untouched.
 if(S.aid||S.charge||!S.group.some(k=>S.outcomeBy[k]==='hit'))return;
 const fierce=S.id==='power'||S.spin;
 if(!S.crit&&!fierce)return;
 const bow=S.shot&&S.r==='archer',rogue=S.melee&&S.r==='rogue';
 const magic=S.r==='mage'&&S.meta.release>0||S.r==='priest'&&S.id!=='embers';
 if(!bow&&!magic&&!S.melee&&!S.spin)return;
 const extra=bow?24:fierce?14:S.foe?8:rogue?9:magic?10:12;
 const start=magic?(S.meta.release||S.hit-7.2)-1:S.hit-(bow?6:S.spin?14:S.foe?5:4);
 S.charge={bow,rogue,magic,fierce,extra,start,release:start+extra};
 if(magic&&S.meta.release>0)S.meta={...S.meta,release:S.meta.release+extra};
 S.n+=extra;S.hit+=extra;S.hits=S.hits.map(n=>n+extra)
}
// Motion time relative to the original cel. The rogue's clouds and physical
// relocation must finish before the held dagger, not during its swing.
function shadowOffset(S,t){
 return S.shadow&&S.charge?chargeTrack(S,t)-S.hit+S.charge.extra:t-S.hit
}
// Map only the painted cels to the shorter source. Flight and contact stay
// locked to the sound cues, and the next nock never incurs a second delay.
function chargeTrack(S,t){
 const {start,release,extra,bow}=S.charge;
 if(t>=release)return t-extra;
 if(!bow&&(S.charge.magic||S.charge.rogue||S.foe||S.spin)){
  // Settle into the held cel without advancing through the next pose.
  if(t<=start-2)return t;
  return lerp(start-2,start-.003,1-(1-clamp((t-start+2)/(extra+2)))**3)
 }
 const a=start-(bow?8:6);
 if(t<=a)return t;
 if(bow){
  const b=release-14;
  if(t<start)return lerp(a,start-7,(t-a)/(start-a));
  return t<b?lerp(start-7,start-4,(t-start)/(b-start)):lerp(start-4,start,(t-b)/(release-b))
 }
 const b=release-12;
 return t<b?lerp(a,start-2,(t-a)/(b-a)):lerp(start-2,start,(t-b)/(release-b))
}
function chargeRoot(o,a,S,t){
 const {release,bow,start,extra}=S.charge,d=t-release;
 if(d>7||t<1)return;
 const dir=o.dir;
 if(bow){
  // The three paintings move from nocking through a low draw to full aim.
  // Set the load into the back foot, then let the upper body recoil.
  const load=range(d,-31,-4,-1.5,1.8),recoil=range(d,-.3,1.8,2.1,7);
  o.lean+=dir*(-.041*load+.016*recoil);
  return
 }
 if(S.charge.magic||S.charge.rogue){
  const u=range(d,-extra-3,-2,-.4,3);
  o.lean-=dir*(S.charge.rogue?.038:.025)*u;
  return
 }
 const load=range(t,start-6,release-4,release-1,release+4);
 o.lean-=dir*(S.spin?.034:.048)*load;
 if(S.spin)return;
 // Finish the approach before the held drawing. Do not move the resting
 // opponent, nor shift the defender on a stationary hit or an interception.
 if(!S.pass&&!S.link){
  const b=S.after[S.i],u=sat(t,5,Math.max(11,S.hit-8)),v=sat(t,5,Math.max(11,S.hit-extra-8));
  o.x+=(b.x-a.x)*(v-u);o.y+=(b.y-a.y)*(v-u);
  if(u<1&&u>0){
   const period=Math.max(1,Math.round(Math.hypot(b.x-a.x,b.y-a.y)/188))*PI;
   o.lift+=6*(Math.sin(v*period)**2-Math.sin(u*period)**2)
  }
 }
 if(t<start-6||d>=4)return;
 if(heroes[a.id]==='warriorM1'){
  // A forced critical on normal/stun gets the same overhead poses as crit.
  o.key=d< -15?'blade04':d< -12?'blade05':d<0?'blade07':d<2?'blade08':'blade17'
 }else o.key=heroes[a.id]+(d<0?'_2':'_11')
}
// Coordinates in the original cel. A moving glint binds the increased
// tension to the two strings and to the actual profile of each painted blade.
const chargeBows={
 archerF1_5:[[292,6],[157,101],[259,237],[355,117]],
 archerF1_2:[[277,5],[165,106],[270,245],[368,105]],
 archerM1_5:[[289,7],[145,98],[246,239],[354,121]],
 archerM1_2:[[253,4],[150,99],[253,251],[354,100]]
};
const chargeEdge={
 blade07:[[135,14],[4,36]],
 warriorF1_2:[[143,20],[4,75]],warriorF2_2:[[164,20],[4,74]]
};
function chargeFlash(S,t,units){
 if(!S?.charge||S.spin||minorEnemy(S))return;
 const {bow,release}=S.charge,d=t-release;
 if(d>=0||d< (bow?-24:-12))return;
 const o=units[S.i],b=o.box,geo=(bow?chargeBows:chargeEdge)[o.key];
 if(!geo)return;
 c.save();c.translate(o.x,o.y-o.lift);c.rotate(o.lean);c.scale(o.flip,1);
 c.translate(-b.u*b.ww,b.top-o.y+o.lift);
 c.scale(b.ww/b.im.width,b.hh/b.im.height);
 c.globalCompositeOperation='lighter';
 const stroke=(A,B,u,k,width,delay=0)=>{
  const ax=A[0],ay=A[1],dx=B[0]-ax,dy=B[1]-ay;
  const m=clamp(u*1.45-delay),n=clamp(m-.48-(u-.52)*.16);
  if(m<=n)return;
  const g=c.createLinearGradient(ax+n*dx,ay+n*dy,ax+m*dx,ay+m*dy);
  g.addColorStop(0,'#ffc67400');g.addColorStop(.62,'#ffe4a5');g.addColorStop(1,'#fff5d000');
  c.globalAlpha=k;c.lineWidth=width;c.strokeStyle=g;c.beginPath();
  c.moveTo(ax+n*dx,ay+n*dy);c.lineTo(ax+m*dx,ay+m*dy);c.stroke()
 };
 if(bow){
  const [top,hand,bottom,tip]=geo,u=sat(d,-24,-8),v=sat(d,-15,0);
  const k=range(d,-24,-16,-10,-5);
  for(const limb of [top,bottom]){
   stroke(limb,hand,u,k*.32,5.5,.2);
   stroke(limb,hand,u,k*.96,1.95,.2)
  }
  stroke(hand,tip,v,.95,2.9,.09);
  // The flight effect takes over the arrowhead in its last eight frames.
  const glow=range(d,-17,-12,-10,-8);
  if(glow>0)gleam(tip[0],tip[1],glow*.60,.32,.06)
 }else{
  const u=sat(d,-12,-1),A=geo[0],B=geo[1],k=range(d,-12,-7,-1,0);
  stroke(A,B,u,.72*k,5.8,.15);
  stroke(A,B,u,k,2.7,.15);
  if(d>-6)gleam(B[0],B[1],.91*range(d,-6,-2,-1,0),.45,.04)
 }
 c.restore()
}
function finishSetup(m,ev,follow=false){
 m.input=ev;addCharge(m);resolveFinal(m);
 m.skipRoll=follow||m.id==='maul';m.input=ev;
 gbConfirmed(m,ev);
 for(const q of Object.values(m.after)){
   if(q.hp>0||q.dead)continue;
   if(q.bad)q.remains=restPose(q,m);
   q.dead=true;
 }
 if(ev?.gbReceipt&&!m.aid&&!m.foe){
  const falls=m.gbFalls=Object.create(null);
  for(const [index,row] of ev.rows.entries()){
   const k=row.target,q=m.after[k];
   if(!q?.bad||!q.dead||!q.remains||m.before[k]?.dead||falls[k]!=null||row.hpAfter>0||list(row.outcome,'miss block'))continue;
   const when=m.id==='double'?m.hits[index]??m.hit:hitFor(m,k);
   falls[k]=when;
   m.n=Math.max(m.n,when+45);
   if(k===m.j){m.lethal=true;m.finisher=k;m.lastHit=when}
  }
 }

 hpFX.plan(m);gbArrowCues(m);
 cuePlan(m,ev);
 m.events=sounds(m);
 return m
}
const settled=S=>S.finish||S.after;
function attackLimit(S){return S.follow?S.followAt+S.follow.cast+S.follow.hit:S.cast+S.hit}
function passingTrack(S,t){
 const q=t+S.cast-S.bannerAt;
 if(!S.banner)return sat(t,0,S.hit-3);
 return curve([[0,0],[15,.25],[42,.373],[60,.53],[S.hit+S.cast-S.bannerAt-4,1]],q)
}

// Six authored dance cels from the original Focus atlas, registered to the floor.
Object.assign(sk,{"flex0":[0.49612,0.91736,0.5,0.36,0.01653],"flex1":[0.64904,1.02542,0.5,0.36,0.02331],"flex2":[0.80409,1.01907,0.5,0.36,0.01907],"flex3":[0.5,0.92917,0.5,0.36,0.02292],"flex4":[0.49814,1.10493,0.5,0.36,0.02355],"flex5":[0.49583,0.89783,0.5,0.36,-0.21957]});
const flexCels={
 bandit:['flex0','flex1','flex2','flex3','flex4','flex5'],
 chief:['chief_guard','chief_idle','chief_yell','chief_guard','chief_wind','chief_hurt'],
 bowman:['bowman_guard','bowman_ready','bowman_idle','bowman_guard','bowman_idle','bowman_hurt']
};
const flexRhythm=[[7,0],[11,1],[15,2],[20,0],[24,3],[27,4],[32,5],[37,3],[41,1],[45,2],[50,3],[54,4],[59,5],[63,0]];
// B09 uses the same disorientation for the dedicated demonstration and a
// confirmed instrument attack. The renderer never rolls a second proc.
function requestsDance(id,ev){
 const r=ev?.passive?.receipt??ev?.receipt??ev?.proc?.receipt??ev?.passive??ev?.proc;
 if(r===false||r?.proc===false||r?.applied===false)return false;
 const key=typeof r==='string'?r:r?.key??ev?.passive?.key??ev?.proc?.key;
 return id==='dance'||(id==='song'||id==='chord')&&(key==='hell_flex'||key==='dance')
}

function flexKeys(a){return flexCels[a.type]||[]}
function flexActive(S){
 if(!S?.flex||S.after[S.j].dead||!S.after[S.j].status.dazed)return false;
 const result=S.outcomeBy?.[S.j]??S.outcome;
 return result!=='miss'&&result!=='block'
}
function danceUnit(o,a,dt,S,t){
 if(beastType(a.type)||!flexActive(S)||dt<7||dt>=9999||a.id!==S.j)return;
 return stylizeDance(o,a,dt)
}
function continueDancing(o,a,clock){
 if(!o.dead&&a.bad&&!beastType(a.type))stylizeDance(o,a,7+(((clock-(a.grooveAt||0)-7)%54)+54)%54,true)
}
function stylizeDance(o,a,dt,steady=false){
 const seq=flexKeys(a);if(!seq.length)return;
 if(dt>=61)dt=7+(dt-7)%54;
 const pose=sample(flexRhythm,dt),beat=(dt-9)/9,swing=Math.sin(beat*PI*.5),jump=Math.sin(PI*beat)**2;
 const power=steady?1:sat(dt,6,10),size=a.h,full=a.type==='bandit';
 o.key=seq[pose];
 o.x=a.x+o.flip*power*size*(full?.061:.078)*swing;
 o.y=a.y;
 o.lean=power*o.flip*(full?.036:.125)*Math.sin(beat*PI*.5+.57);
 o.lift=power*size*jump*(pose===5?(full?.043:.10):pose===0||pose===3?.006:full?.019:.042);
}
const flexSigns=[
 new Path2D('M 6 0 Q 0 6 -7 4 C -15 1 -7 -8 4 -5 L 4 -33 C 6 -25 26 -23 15 -10 C 17 -17 12 -18 7 -21 Z'),
 new Path2D('M 5 1 C -1 8 -15 5 -10 -2 Q -5 -8 2 -5 L 2 -30 L 24 -35 L 24 -5 C 19 2 5 0 9 -7 Q 13 -13 21 -10 L 21 -27 L 5 -23 Z')
];
function danceFX(S,units,t){
 if(!flexActive(S)||beastType(S.before[S.j].type))return;
 const o=units[S.j],dt=t-S.hit;
 if(!o||dt<3||dt>=74)return;
 const x=o.x,y=o.y,h=o.h,alpha=range(dt,4,10,61,68);
 const cy=Math.max(44,y-h*(1.14+.08*alpha)-Math.sin(.294*dt)*h*.033);
 c.save();
 for(let foot=9;foot<=63;foot+=9){
  const u=(dt-foot)/11;if(u<0||u>=1)continue;
  c.save();c.globalCompositeOperation='lighter';c.translate(x,y-2);
  const r=h*(.08+.39*(2*u-u*u));
  c.globalAlpha=.76*(1-u)**1.45;
  for(let k=0;k<3;k++){
   let a=k*2*PI/3+u;
   c.beginPath();c.ellipse(0,0,r,r*.16,0,a,a+1.78);
   c.strokeStyle='#913ee5';c.lineWidth=5.8;c.stroke();
   c.strokeStyle='#fff1fc';c.lineWidth=1.8;c.stroke()
  }
  c.restore()
 }
 if(alpha>.002){
  for(let j=0;j<5;j++){
   const q=dt*.11+j*2*PI/5,depth=Math.sin(q),z=(.71+.235*depth)*Math.min(1,h/275),px=x+h*.31*Math.cos(q),py=cy+h*.067*depth;
   const shape=flexSigns[j%2];
   c.save();c.translate(px,py);c.rotate(.41*depth);c.scale(z,z);
   c.globalAlpha=alpha*(.85+.15*depth);c.globalCompositeOperation='lighter';dab(2,-8,43,48,'#913affb0');
   c.globalCompositeOperation='source-over';c.lineJoin='round';c.strokeStyle='#300a42';c.lineWidth=5;c.stroke(shape);
   c.strokeStyle='#ffe2ff';c.lineWidth=2;c.stroke(shape);
   const g=c.createLinearGradient(0,-33,1,3);g.addColorStop(0,'#ffc9ff');g.addColorStop(.61,'#8f4ada');g.addColorStop(1,'#fff9e6');c.fillStyle=g;c.fill(shape);c.restore()
  }
 }
 c.restore()
}

// The board consumes outcomes already resolved by the tabletop engine.
let strikeStyle='one';
const staffKeys='spark bolt boltcrit prieststaff priestcrit',casterActions=staffKeys+' magwand magwandcrit';
const hotBall=id=>list(id,'fireball firecrit arcana');
const spellDamage=id=>list(id,magicBall+' '+casterActions+' light lightcrit faith embers');
const aliveTarget=(arr,s=board)=>arr.find(k=>inFight(s[k]));
function addSpells(){
 for(const [role,id,from,title,ref] of [
 ['mage','spark','firebolt','Искра · архив',''],
 ['mage','bolt','firebolt','Заряд посоха','M01'],['mage','boltcrit','firebolt','Крит посохом','M01'],
 ['mage','magwand','firebolt','Выстрел палочкой','M02'],['mage','magwandcrit','firebolt','Крит палочкой','M02'],
 ['priest','prieststaff','light','Свет посоха','P02'],['priest','priestcrit','lightcrit','Крит посохом','P02']]){
   specs[id]={...specs[from],title,card:role==='priest'&&id==='priestcrit'};
   library[role].push([id,title,ref]);
   for(const [key,obj] of Object.entries(tracks))if(D.cast[key].role===role){
     const seq=copy(obj[from]);
     if(role==='priest')for(let row of seq){
       if(row[1]===key+'_6')row[1]=key+'_4';
       if(row[1]===key+'_7')row[1]=key+'_2'
     }
     obj[id]=seq
   }
 }
 for(let id of ['fireball','firecrit','arcana']){specs[id].marks[0]+=6;specs[id].n+=6}
 specs.firebolt.marks[0]+=3;
}
addSpells();
for(let [id,title] of [['potionhp','Зелье здоровья'],['potionmp','Зелье маны']]){
 specs[id]={n:75,marks:[32],release:18,title,card:false};
 for(let [role,group] of Object.entries(library))if(role!=='bard')group.push([id,title,''])
}

function resolveFinal(S){
 const k=S.j,v=S.after[k],striker=S.after[S.i],result=S.outcomeBy[k];
 if(v.bad&&!S.aid&&list(result,'hit partial')&&(hotBall(S.id)||S.id==='firebolt'))v.burnKind=S.id==='firebolt'?'point':'whole';
 S.grip=S.r==='rogue'?'dual':strikeStyle==='axe'?'one':strikeStyle;
 S.weapon=S.r==='rogue'?'dagger':strikeStyle==='axe'?'axe':'sword';
 S.lethal=!S.aid&&!S.foe&&S.r!=='bard'&&v.bad&&list(S.choice,'kill killcrit')&&result==='hit';
 S.finisher=S.lethal?k:'';
 S.lastHit=S.id==='double'?S.hits.at(-1):hitFor(S,k);
 S.bladeFinish=!!(S.lethal&&S.melee&&!S.spin&&S.weapon!=='axe'&&list(S.r,'warrior rogue'));
 if(!S.aid&&v.bad&&result==='hit'){
   if(spellDamage(S.id)&&S.id!=='icebolt'){
     if(hotBall(S.id)||S.id==='firebolt'){
        v.coal=1;
        if(hotBall(S.id)&&S.crit&&!S.lethal)v.scorched=true
     }else if(!S.input?.gbReceipt&&S.id!=='embers')v.brand=S.r==='priest'?'light':'violet'
   }
 }
 if(S.lethal){
   v.remains=restPose(v,S);
   S.n=Math.max(S.n,S.lastHit+45)
 }
 legacyRemember(S)
}
// In the plane of the current hand-painted pose, normalized across all actor scales.
const marksByPose={
 bandit_idle:[[.513,.319],[.692,.286],[[.674,.19],[.865,.325],[.938,.50],[.821,.57],[.69,.404],[.666,.316]]],
 bandit_hurt:[[.627,.31],[.777,.346],[[.70,.331],[.759,.232],[.86,.24],[.994,.52],[.965,.651],[.805,.602]]],
 bowman_idle:[[.555,.302],[.766,.201],[[.683,.244],[.72,.149],[.71,.007],[.93,-.05],[1.04,.28],[.787,.327]]],
 bowman_hurt:[[.55,.302],[.748,.336],[[.655,.332],[.735,.16],[1.04,.409],[1.03,.64],[.817,.538]]],
 chief_idle:[[.565,.298],[.759,.346],[[.722,.31],[.798,.268],[.853,.36],[.778,.587],[.705,.629],[.687,.568],[.721,.438]]],
 chief_hurt:[[.644,.29],[.792,.337],[[.642,.398],[.77,.292],[.858,.253],[.905,.378],[.75,.48],[.59,.626],[.54,.511]]]
};
function poseMarks(key){
 let k=marksByPose[key];
 if(k)return {chest:k[0],arm:k[1],outline:k[2]};
 let a=sk[key];
 return {chest:[(a?.[0]??.5)-.026,.36],arm:[(a?.[0]??.5)+.118,.39]}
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
function pyroPath(S,units){
 const a=units[S.i],b=units[S.j],d=a.dir;
 const focus=heroes[S.i]+'-'+casterGear[S.i].weapon;
 if(!S.flight||S.flight.focus!==focus){
  const cast=unitAt(S.before,S.i,S,S.meta.release,S.meta.release);
  const dest=unitAt(S.before,S.j,null,0,0);
  let start=gearTip(cast);
  const arm=S.crit&&!S.lethal&&hotBall(S.id)&&S.outcome==='hit';
  let end=arm?dest.box.spot(...poseMarks(dest.key).arm):dest.box.chest;
  const miss=S.outcome==='miss';
  if(miss)end=[end[0]+d*127,Math.max(31,dest.box.top-34)];
  if(S.outcome==='block')end=[end[0]-d*b.h*.17,end[1]];
  S.flight={focus,start,end,arc:hotBall(S.id)?0:S.id==='icebolt'?30:45}
 }
 return S.flight
}
function pyroAction(S,units,t,behind=false){
 const a=units[S.i],b=units[S.j],id=S.id,d=t-S.hit,p=t-S.meta.release;
 const ice=id==='icebolt',big=hotBall(id),tick=id==='embers',miss=S.outcome==='miss',blocked=S.outcome==='block',heavy=S.crit||S.lethal;
 const scale=a.h/270,flyOut=big&&((S.lethal&&S.crit)||miss);
 if(behind&&(!flyOut||d<0||d>17))return;
 let [cx,cy]=turnSpot(b,b.box.chest);
 if(big&&S.crit&&!S.lethal&&!miss&&!blocked)[cx,cy]=b.box.spot(...poseMarks(b.key).arm);
 if(!tick){
  const {start:[ox,oy],end:[ex,ey],arc}=pyroPath(S,units);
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
 if(miss||blocked||S.outcome==='partial')impact(S,b,t,S.hit,0);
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

// Normalized scorched shoulder and silhouette for each remaining animation cel.
// Local 200 x 166 layout only used during calibration. The mask follows sprite reflection.
for(const [p,values] of Object.entries({
 bandit_dodge:[108,60,146,36,135,9,164,6,199,41,196,81,159,71,150,44],
 bandit_follow:[99,49,130,42,120,33,129,22,182,46,174,108,141,113,130,86,130,52],
 bandit_guard:[102,59,95,48,106,43,95,62,75,62,32,40,40,21,60,28,86,44],
 bandit_run1:[85,49,127,45,118,35,132,25,179,58,175,85,146,87,113,48],
 bandit_run2:[86,49,111,54,104,50,117,45,126,70,84,92,63,91,73,80,106,64],
 bandit_run3:[78,46,65,49,58,41,77,52,63,77,48,77,15,50,31,31,54,47],
 bandit_run4:[67,45,58,44,67,49,60,37,36,43,19,27,-12,22,0,61,43,64],
 bandit_strike:[116,48,149,36,141,39,154,23,196,49,178,78,159,70,149,48],
 bandit_wind:[104,70,158,70,146,67,155,52,203,84,204,116,165,111,137,75],
 bowman_aim:[129,50,170,41,172,28,132,33,125,42,138,48,167,47,197,53,199,27],
 bowman_dodge:[85,65,124,51,117,49,128,32,198,48,192,106,136,79,117,62],
 bowman_draw:[122,52,160,43,158,31,114,41,114,51,159,49,183,58,194,29],
 bowman_guard:[95,52,53,36,69,36,64,27,79,19,70,-10,17,14,16,45,63,49],
 bowman_ready:[117,48,87,59,91,48,66,47,58,58,72,60,92,58],
 bowman_release:[122,49,161,40,156,50,153,40,145,31,153,21,197,25,201,52],
 chief_follow:[96,50,109,61,116,58,95,50,82,102,91,109,102,108,111,79],
 chief_guard:[93,73,119,81,126,73,118,95,77,103,60,100,60,76,78,74,105,82,110,74],
 chief_run:[55,54,99,34,89,43,97,23,117,27,126,68,124,79,103,82,95,61],
 chief_strike:[116,57,104,47,111,34,105,58,81,65,68,66,68,47,84,42],
 chief_wind:[80,67,115,42,101,44,90,20,92,-2,103,-3,110,17,129,37,127,64,110,60]
})){
 const pts=[];for(let j=0;j<values.length;j+=2)pts.push([values[j]/200,values[j+1]/166]);
 marksByPose[p]=[pts[0],pts[1],pts.slice(2)];
}
// New two-handed chief, in the local space of each painted cel.
marksByPose.chief_yell=[[.535,.283],[.738,.361],[[.693,.293],[.753,.277],[.808,.368],[.762,.567],[.702,.628],[.671,.599],[.704,.437]]];
for (const [k,x,y] of [['run',.213,.25],['strike',.602,.26],['guard',.451,.456],['wind',.391,.362],['follow',.468,.288]]) {
 marksByPose['chief_'+k][0]=[x,y]
}
// When an arm is in front of the costume, only cut beyond the torso's silhouette.
// In the overlap, use a matte burn instead of opening a second hole through the ribs.
const backplates={
 bandit_follow:[.621,.336,.23,.51],bandit_guard:[.211,.123,.405,.366],bandit_run2:[.305,.25,.33,.31],
 bandit_run3:[.133,.165,.237,.337],bandit_run4:[.22,.2,.14,.28],
 bowman_aim:[.566,.179,.226,.178],bowman_draw:[.509,.14,.228,.222],bowman_ready:[.24,.23,.27,.28],
 chief_follow:[.39,.26,.19,.46],chief_guard:[.217,.325,.451,.345],chief_hurt:[.59,.281,.207,.35],
 chief_run:[.426,.15,.32,.40],chief_strike:[.267,.166,.34,.34],chief_wind:[.426,.00,.309,.428],
 chief_idle:[0.499,0.561,0.246,0.052],chief_yell:[0.476,0.569,0.251,0.056]
};

// Align the painted contact pose without changing any coordinates on the game board.
// Make a narrow lane behind the actual target. Other free enemies may
// sidestep into a clear spot, but a root or an existing melee contact wins.
function shadowStation(A,B,state,behind){
 const gap=clamp(A.h*.857,171,290),margin=clamp(A.h*.40,88,122);
 const left=margin,right=W-margin,nearby=Object.values(state).filter(inFight);
 const fixed=q=>rooted(q)||q.link||friends.some(k=>state[k]?.nextTo===q.id);
 if(!fixed(B))B.x=clamp(B.x,left+Math.max(0,-behind*gap),right-Math.max(0,behind*gap));
 const x=clamp(B.x+behind*gap,46,W-46);
 const y=clamp(B.y-.105*A.h,.85*A.h+65,H-47);
 moveTo(A,x,y);
 const crowd=(x,y,q,v)=>Math.max(0,1-Math.hypot((x-v.x)/((q.h+v.h)*.285),(y-v.y)/((q.h+v.h)*.32)));
 for(const q of nearby){
  if(q===A||q===B||!q.bad||fixed(q))continue;
  if(crowd(q.x,q.y,q,A)<.21&&crowd(q.x,q.y,q,B)<.21)continue;
  let best=Infinity,bx=q.x,by=q.y;
  for(const dx of [0,.14,-.14,.27,-.27,.38,-.38,.51,-.51]){
   for(const dy of [0,.14,-.14,.28,-.28]){
    const xx=clamp(q.x+dx*q.h,64,W-64),yy=clamp(q.y+dy*q.h,q.h+72,H-39);
    let cost=(Math.abs(xx-q.x)+1.32*Math.abs(yy-q.y))/q.h;
    for(const v of nearby)if(v!==q){
     const amount=crowd(xx,yy,q,v);
     cost+=amount*amount*(v===A||v===B?11:8)
    }
    if(cost<best){best=cost;bx=xx;by=yy}
   }
  }
  q.x=bx;q.y=by
 }
}
// The contact drawing has a longer reach than the crouch. Register the
// whole cel on the back or tendon for this beat, with no limb distortion.
function knifeContact(S,t,units){
 const d=t-S.hit;
 if(d< -6||d>=14||S.outcome==='miss'||S.outcome==='block')return;
 const a=units[S.i],b=units[S.j],leg=S.id==='hamstring';
 const key=heroes[a.id]+(leg?'_7':'_3');
 if(!art[key])return;
 const draw=coords({...a,key,scale:a.h*(leg?480:495)/525});
 const x=S.after[S.j].x,depth=S.crit?.105:.032;
 const tx=x+a.dir*b.h*((leg?(b.type==='chief'?.21:.135):b.type==='bandit'?-.08:0)+depth);
 const ty=S.after[S.j].y-b.h*(leg?.175:b.type==='chief'?.641:.659);
 const contact=range(d,-6,-.32,4,14);
 a.x=clamp(a.x+clamp(tx-draw.tip[0],-a.h*.29,a.h*.29)*contact,43,W-43);
 a.lift+=clamp(draw.tip[1]-ty,-.12*a.h,.25*a.h)*contact;
 a.box=coords(a)
}
function closeContact(S,t,units){
 if(S?.shadow&&!S.bladeFinish)knifeContact(S,t,units);
 if(!S?.bladeFinish)return;
 const a=units[S.i],b=units[S.j],d=t-S.lastHit;
 if(d< -6||d>=18)return;
 const tip=a.box.tip,sign=a.dir,H=b.h,isKnife=S.r==='rogue';
 const drive=range(d,-6,.2,9.8,17.6),engage=d>=0&&d<11;
 // Sample the contact pose even during anticipation and recovery.
 const key=isKnife?heroes[a.id]+'_3':heroes[a.id]==='warriorM1'?'blade09':heroes[a.id]+'_3';
 const socket=!engage&&art[key]?coords({...a,key}).tip:tip;
 if(!isKnife){
  // The sword exit is already drawn by finishFX. Chasing that exit with
  // the whole body dragged the warrior forward, then back with the victim.
  // Keep only a vertical reach correction for unusually high or low targets.
  const dy=socket[1]-(b.box.chest[1]+b.lift);
  const step=dy-clamp(dy,-H*.12,H*.15);
  if(step){
   a.lift+=clamp(step,-H*.4,H*.35)*drive;
   a.box=coords(a)
  }
  return
 }
 // The airborne knife still needs its backstab socket and edge clearance.
 const margin=H*1.04;
 b.x+=drive*(clamp(b.x,margin,1600-margin)-b.x);
 b.box=coords(b);
 const [tx,ty]=b.box.chest;
 const axisY=ty+H*.095,xGoal=tx+sign*H*.064;
 const dx=clamp(xGoal-socket[0],-H*.86,H*.86)*drive,oldX=a.x;
 a.opacity=lerp(a.opacity,1,drive);
 a.x=clamp(a.x+dx,46,1558);
 if(engage&&Math.abs(dx-(a.x-oldX))>.12*H){
  const len=tip[0]-oldX;
  a.scale*=clamp((xGoal-a.x)/len,.79,1.04);
  a.lift+=clamp(coords(a).tip[1]-axisY,-H*.49,H*.69)*drive
 }else a.lift+=clamp(socket[1]-axisY,-H*.4,H*.69)*drive;
 a.box=coords(a)
}

// Turbulent gas sampled in local space. Memory stays bounded independently of the number of cels.
const emberCloud=(()=>{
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
})();

const isPotion=m=>list(m,'potionhp potionmp');
function stockPotion(o,m,frame){
 const S={effect:m==='potionmp'?'mp':'hp',neckX:0,neckY:0,numbers:false},IM={[S.effect]:art[m==='potionmp'?'potion_mp':'potion_hp']};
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

// HF40.2 streamer.html, FX.spark and sparks(). Uses the scene clock for rewind.
// This archived focus has no separate FX.lightning implementation in that source.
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
  const [sx,sy]=gearTip(unitAt(S.before,S.i,S,S.meta.release,0));
  const [gx,gy]=unitAt(S.before,S.j,S,-1,0).box.chest;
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

// Wrist locations are measured on each source cel, in source-image pixels.
// No bones, skin deformation or interpolation between different silhouettes.
const casterGear={mage:{weapon:'staff',frog:false},priest:{weapon:'wand',frog:true}};
// The original two drawn prayer poses have their own wand. Use the paired
// open-hand drawings when no focus is equipped, both in preload and playback.
function prayerBarePose(key){return key.replace(/_6$/,'_4').replace(/_7$/,'_2')}
const {gearBeat,gearHand,gearTip,paintGear,gearAssets}=(()=>{
 // [wrist X,Y, wrist rotation, staff inclination, near palm X,Y, old finger mask]
 const R=(x,y,z)=>[x,y,x+162,y,x+162,z,x,z];
 const sockets={
  mageM1:[243,254, 28, 11,122,302, [248,238,309,235,309,292,235,291,234,263]],
  mageM1_1:[222,131,-63,24,190,127, [197,78,245,81,246,136,216,131,197,124]],
  mageM1_2:[188,11,-116,68,230,99, [178,-5,256,-5,256,34,194,34,181,20]],
  mageM1_3:[322,71, 1,79,144,204, R(319,22,95)],
  mageM1_4:[249,176,27,41,105,236, [254,157,299,158,299,225,227,225,242,183]],
  mageF1:[298,246, 27,11,167,289,[298,220,362,220,362,278,288,278,289,254]],
  mageF1_1:[222,136,-63,23,198,131, [208,91,248,91,248,142,220,134,208,118]],
  mageF1_2:[215,20,-110,68,241,115,[165,-4,220,-4,221,20,202,33,165,33]],
  mageF1_3:[310,72, -1,79,174,188, R(308,19,90)],
  mageF1_4:[259,174,31,41,121,237, [262,156,316,156,316,223,242,223,252,179]],
  mageF2:[301,239,26,11,180,287,[307,215,374,215,374,276,290,276,292,244]],
  mageF2_1:[221,124,-62,23,204,132,[207,87,245,88,244,132,222,128,212,122]],
  mageF2_2:[208,11,-33,68,260,108,[198,-4,288,-4,288,30,218,30,200,12]],
  mageF2_3:[313,80, -1,79,155,188, R(310,25,94)],
  mageF2_4:[260,166,26,41,118,238,[265,153,313,153,313,215,250,215,252,177]],

  priestM1:[159,143,-49,19,146,124,[166,87,200,87,195,147,158,148,158,129]],
  priestM1_0:[130,108,-49,18,111,101,[124,59,155,59,155,115,121,107]],
  priestM1_1:[184,123,-46,32,163,119,[182,81,220,81,220,136,181,132,177,121]],
  priestM1_2:[310,83, -3,72,162,119,R(307,34,101)],
  priestM1_3:[219,38,-40,66,48,27, [193,-3,264,-4,264,38,229,50,211,30]],
  priestM1_4:[189,91,-41,47,108,125,[174,33,214,33,214,94,181,92,173,76]],
  priestM1_5:[219,131,-17,38,69,132,[205,100,277,100,277,159,221,154,213,139]],
  priestM1_6:[144,126,-37,32,110,115,[126,30,217,20,218,162,153,137,139,121,126,110]],
  priestM1_7:[297,86,-4,81,169,117,R(294,49,116)],
  priestF1:[161,140,-48,19,150,121,[163,67,209,67,209,141,158,145]],
  priestF1_0:[127,105,-49,18,111,99,[120,59,159,59,159,111,120,109]],
  priestF1_1:[162,111,-48,32,141,109,[161,79,192,74,192,119,170,122,158,118]],
  priestF1_2:[341,87,-2,72,207,115,R(338,36,106)],
  priestF1_3:[220,39,-41,66,174,22,[196,-4,260,-5,265,45,224,48,211,34]],
  priestF1_4:[221,91,-46,47,158,118,[206,29,257,29,258,100,213,92,207,65]],
  priestF1_5:[183,128,-15,38,52,131,[173,100,235,100,235,152,193,142,177,133]],
  priestF1_6:[136,116,-41,32,110,114,[119,21,191,19,195,136,142,134,130,114,122,103]],
  priestF1_7:[331,85,-4,81,209,118,R(329,42,112)],
  priestF2:[169,139,-48,19,157,121,[171,67,210,67,211,144,167,145]],
  priestF2_0:[130,106,-49,18,114,99,[124,58,158,59,161,106,124,108]],
  priestF2_1:[170,108,-48,32,151,104,[168,71,197,71,197,129,167,115]],
  priestF2_2:[337,79,-5,72,199,111,R(335,30,101)],
  priestF2_3:[221,34,-40,66,179,25,[196,-5,261,-5,261,47,229,47,211,29]],
  priestF2_4:[225,80,-46,47,150,119,[209,22,245,22,246,88,217,78,208,53]],
  priestF2_5:[201,121,-16,38,22,128,[193,95,249,95,249,148,200,136,195,124]],
  priestF2_6:[158,102,-40,32,115,110,[146,8,229,10,225,135,175,119,151,98]],
  priestF2_7:[330,75,-5,81,201,112,R(328,34,100)]
 };
 // Local palm offsets from the wrist above. Draw unmodified open hands in
 // bare mode. Pointing poses are sampled at the heel of the fingers.
 const bareTips={
  mageM1:[[23,1],[-6,-17],[14,1],[11,-9],[11,6]],
  mageF1:[[24,0],[-3,-16],[-14,-3],[10,-8],[11,7]],
  mageF2:[[23,3],[1,-13],[15,-2],[10,-10],[11,8]],
  priestM1:[[-8,-21],[-3,-15],[11,-9],[11,-9],[9,-9],[2,-15],[16,-5]],
  priestF1:[[-7,-20],[-1,-13],[10,-10],[10,-8],[9,-9],[0,-14],[13,-6]],
  priestF2:[[-7,-20],[-1,-13],[9,-10],[9,-8],[9,-10],[0,-15],[14,-6]]
 };
 const deg=Math.PI/180;
 const charms=new WeakMap(),cleaned=new Map(),heads=new WeakMap(),fists=new WeakMap();
 function gearAssets(set){
  for(const key of ['sac_staff','sac_wand','gear_frog','gear_fistM','gear_fistF','gear_fistWarm'])set.add(key);
  return set
 }
 // Recover the clean silhouette under an equipped hand. Bound the mask cache to nine poses.
 function body(im,mask){
  let sheet=cleaned.get(im);if(sheet){cleaned.delete(im);if(cleaned.size>=9)cleaned.delete(cleaned.keys().next().value);cleaned.set(im,sheet);return sheet}
  sheet=make(im.width,im.height);const g=sheet.getContext('2d');
  g.drawImage(im,0,0);g.globalCompositeOperation='destination-out';
  g.beginPath();
  for(let i=0;i<mask.length;i+=2)g.lineTo(mask[i],mask[i+1]);
  g.closePath();g.fill();
  if(cleaned.size>=9)cleaned.delete(cleaned.keys().next().value);cleaned.set(im,sheet);return sheet
 }
 function fist(im,priest){
  let pair=fists.get(im);if(!pair){pair=[];fists.set(im,pair)}
  let sheet=pair[priest?1:0];if(sheet)return sheet;
  sheet=make(im.width,im.height);const g=sheet.getContext('2d');
  const m=im===art.gear_fistM;
  g.beginPath();g.moveTo(0,0);g.lineTo(104,0);g.lineTo(104,m?38:46);
  g.lineTo(137,m?36:42);g.lineTo(141,0);g.lineTo(174,0);g.lineTo(174,182);
  g.lineTo(143,182);g.lineTo(143,m?139:135);g.lineTo(104,m?150:144);g.lineTo(101,182);g.lineTo(0,182);g.closePath();g.clip();
  g.drawImage(im,0,0);
  // Match the existing drow palettes; fade only the overlap of forearm paint.
  const [r,y,b]=m?priest?[.98,1.16,1.16]:[1.01,1.04,1.1]:im===art.gear_fistWarm?priest?[.99,1.06,1.15]:[1,1,1.33]:priest?[.89,.92,.90]:[.93,.94,.99];
  const pixels=g.getImageData(0,0,im.width,im.height),u=pixels.data;
  for(let i=0;i<u.length;i+=4){
   const x=i/4%im.width;
   u[i]*=r;u[i+1]*=y;u[i+2]*=b;
   u[i+3]*=clamp(x/31)
  }
  g.putImageData(pixels,0,0);pair[priest?1:0]=sheet;return sheet
 }
 function amulet(image){
  const cached=charms.get(image);if(cached)return cached;
  const w=image.width,h=image.height,canvas=make(w,h),g=canvas.getContext('2d');
  g.drawImage(image,0,0);
  // A warm rim inside the frog's own contour keeps the dark charm legible on cloth.
  const data=g.getImageData(0,0,w,h),pix=data.data;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=4*(y*w+x);
   if(!pix[i+3])continue;
   const edge=x<3||y<4||pix[i-(4*w+3)*4+3]<68;
   const bias=edge?63:3;
   pix[i]=pix[i]*1.37+bias;pix[i+1]=pix[i+1]*1.35+bias*.75;pix[i+2]=pix[i+2]*1.24+bias*.42
  }
  g.putImageData(data,0,0);charms.set(image,canvas);return canvas
 }
 function staff(priest){
  const image=art.sac_staff;if(!image)return;
  let pair=heads.get(image);
  if(!pair){
   const tip=make(226,1138),g=tip.getContext('2d');
   g.drawImage(image,0,0,226,459,0,0,226,459);
   // Extend the stock by repeating its own painted leather wrapping.
   let dy=453;
   for(let i=0;i<7;i++)g.drawImage(image,63,361,34,79,63,dy+i*79,34,79);
   g.drawImage(image,36,453,88,132,36,1006,88,132);
   g.drawImage(image,135,451,91,78,135,451,91,78);
   pair=[tip];heads.set(image,pair)
  }
  if(priest&&!pair[1]){
   const gold=make(226,1138),g=gold.getContext('2d');g.drawImage(pair[0],0,0);
   const data=g.getImageData(0,0,226,1138),v=data.data;
   for(let i=0;i<v.length;i+=4){
    const r=v[i],m=v[i+1],b=v[i+2],u=clamp((b-Math.max(r,m))/29);
    if(u>0){v[i]=lerp(r,b,u);v[i+1]=lerp(m,(b*2+r)/3,u);v[i+2]=lerp(b,m*.76+r*.24,u)}
   }
   g.putImageData(data,0,0);pair[1]=gold
  }
  return pair[priest?1:0]
 }
 function gearBeat(o,S,t){
  const slot=sockets[o.key];if(!slot)return;
  o.gripTurn=slot[3];o.charmSwing=0;
  if(!S||S.i!==o.id||t<0||t>=S.n)return;
  const seq=tracks[heroes[o.id]]?.[S.what];
  if(!seq)return;
  const K=k=>sockets[seq[Math.min(seq.length-1,Math.max(0,k))]?.[1]]?.[3]??slot[3];
  const time=S.charge?.magic?chargeTrack(S,t):t,mid=Math.floor(time),f=time-mid;
  let z=0,weight=0;
  for(let j=-5;j<=5;j++){
   const w=6-Math.abs(j);
   z+=w*lerp(K(mid+j),K(mid+j+1),f);weight+=w
  }
  const dt=t-(S.meta.release??S.hit-7);
  const active=range(t,0,5,S.n-10,S.n-1);
  o.gripTurn=lerp(slot[3],z/weight+.9*Math.sin(t*.22)+3*range(dt,-5,0,2,9),active);
  o.charmSwing=active*(4.5*Math.sin(t*.23)+10*range(dt,-6,-1,3,7)-7*range(dt,5,10,12,18))
 }
 function geometry(o){
  const b=o.box,row=sockets[o.key];if(!row||!b)return;
  const opt=casterGear[o.id],wand=opt.weapon==='wand',priest=o.type==='priest';
  const m=o.key.includes('M'),warm=o.key.startsWith('mageF2')||o.key.startsWith('priestF2');
  const unit=b.hh/b.im.height,fit=o.h*(m?.103:.096)/176;
  const l=-b.ww*b.u,t=b.top-o.y+o.lift,rot=row[2]*deg,cs=Math.cos(rot),sn=Math.sin(rot);
  const wX=l+unit*row[0],wY=t+unit*row[1];
  const left=l+unit*row[4],up=t+unit*row[5];
  if(opt.weapon==='none'){
   const [base,pose]=o.key.split('_');
   const [dx,dy]=bareTips[base][pose===undefined?0:+pose+(priest?1:0)]||[0,0];
   const x=wX+dx*unit,y=wY+dy*unit;
   return {bare:true,x,y,tx:x,ty:y,left,up,l,t,frog:opt.frog}
  }
  const x=wX+(79*cs+22*sn)*fit,y=wY+(79*sn-22*cs)*fit;
  const size=o.h*(wand?.364/484:.856/980);
  const axis=wand?56.6:80,grip=wand?359:456;
  // Painted crystal apex (wand) or the leading horn (staff), in the
  // rod's own pixels. Use the exact same transformation as paintGear.
  const dx=((wand?57:96)-axis)*size,dy=((wand?8:9)-grip)*size;
  const aim=(o.gripTurn??row[3])*deg;
  // Keep the gem in frame on the back row, including lifted arms.
  const tilt=Math.max(aim,Math.acos(clamp((o.y-o.lift+y-.055*o.h)/-dy,0,1)));
  const tx=x+dx*Math.cos(tilt)-dy*Math.sin(tilt),ty=y+dx*Math.sin(tilt)+dy*Math.cos(tilt);
  return {row,fit,unit,wand,m,warm,priest,x,y,left,up,tx,ty,axis,grip,tilt,rot,l,t,size,frog:opt.frog}
 }
 function world(o,x,y){
  const r=o.lean,cs=Math.cos(r),sn=Math.sin(r);
  return [o.x+x*o.flip*cs-y*sn,o.y-o.lift+x*o.flip*sn+y*cs]
 }
 function gearTip(o){const a=geometry(o);return a?world(o,a.tx,a.ty):o.box.tip}
 function gearHand(o,off=false){const a=geometry(o);return a?off?world(o,a.left,a.up):world(o,a.x,a.y):o.box.tip}
 function paintGear(o,b){
  const q=geometry(o);if(!q)return false;
  if(q.bare)c.drawImage(b.im,q.l,q.t,b.ww,b.hh);
  else{
   const rod=q.wand?art.sac_wand:staff(q.priest),grip=art[q.m?'gear_fistM':q.warm?'gear_fistWarm':'gear_fistF'];
   if(!rod||!grip)return false;
   c.save();c.translate(q.x,q.y);c.rotate(q.tilt);c.scale(q.size,q.size);
   c.drawImage(rod,-q.axis,-q.grip);c.restore();
   c.drawImage(body(b.im,q.row[6]),q.l,q.t,b.ww,b.hh);
   c.save();c.translate(q.x,q.y);c.rotate(q.rot);c.scale(q.fit,q.fit);
   c.drawImage(fist(grip,q.priest),-124,-89);c.restore()
  }
  if(q.frog&&art.gear_frog){
   const charm=amulet(art.gear_frog),ht=o.h*.208,w=ht*charm.width/charm.height;
   c.save();c.translate(q.left,q.up);c.rotate((o.charmSwing??0)*deg);
   c.drawImage(charm,-w*.56,-ht*.02,w,ht);
   c.scale(w,w);c.lineCap='round';
   c.beginPath();c.moveTo(-.016,.025);c.bezierCurveTo(.12,-.12,.13,.59,.025,.90);
   c.strokeStyle='rgba(36,20,13,.93)';c.lineWidth=.072;c.stroke();
   c.strokeStyle='#ceac71';c.lineWidth=.03;c.stroke();
   c.fillStyle='#ebc97f';c.beginPath();c.arc(.024,.88,.058,0,2*PI);c.fill();c.restore()
  }
  return true
 }
 return {gearBeat,gearHand,gearTip,paintGear,gearAssets}
})();

// Shared flowing burn field. Noise is advected upwards at three speeds.
const mantle=(()=>{
 const table=new Float32Array(256*256);
 for(let i=0;i<table.length;i++)table[i]=rand(78012+21*i);
 function sample(x,y){
  const j=Math.floor(x),k=Math.floor(y),u=ease(x-j),v=ease(y-k),ix=j&255,ex=(j+1)&255,iy=(k&255)<<8,ey=((k+1)&255)<<8;
  return lerp(lerp(table[ix+iy],table[ex+iy],u),lerp(table[ix+ey],table[ex+ey],u),v)
 }
 const palette=new Uint8ClampedArray(256*4),stops=[[57,5,3,0],[90,13,1,0],[160,34,6,30],[181,25,2,87],[225,48,3,174],[255,110,5,235],[255,163,14,244],[255,224,77,247],[255,247,185,253]];
 for(let i=0;i<256;i++){
  const s=i*7.999/255,m=s|0;
  for(let a=0;a<4;a++)palette[4*i+a]=lerp(stops[m][a],stops[m+1][a],s-m)
 }
 let last=-1,sheet,ctx,cell;
 return function(t){
  let frame=Math.floor(t*(low?.52:1)),n=low?96:164;
  if(!sheet||sheet.width!==n){
    sheet=make(n,n);ctx=sheet.getContext('2d');cell=ctx.createImageData(n,n);last=-1
  }
  if(last===frame)return sheet;last=frame;
  const px=cell.data,clock=(low?frame/.52:frame);
  for(let j=0,k=0;j<n;j++){
    const y=j/n,cy=y*13+clock*.083,vy=y*18+clock*.177;
    for(let i=0;i<n;i++,k+=4){
      const x=i/n,drift=sample(18+x*13,cy)-.5;
      const x1=x*28.2+drift*1.21;
      const mid=sample(x1,vy*.60);
      const ripple=sample(x1*1.62+(mid-.5)*1.87,vy+clock*.039);
      const flame=sample(x1*2.93+ripple*1.15,vy*2.12+clock*.021+.36*mid);
      const p=(mid*.38+ripple*.43+flame*.19-Math.abs(drift)*.11);
      const ii=Math.max(0,Math.min(255,Math.floor((p-.322)*538)))*4;
      px[k]=palette[ii];px[k+1]=palette[ii+1];px[k+2]=palette[ii+2];px[k+3]=palette[ii+3]
    }
  }
  ctx.putImageData(cell,0,0);return sheet
 }
})();

// Persistent statuses are drawn inside the actor layer, before the camera and the hit rotation.
// Only a 64px occupancy map is read once per drawing. No framebuffer reads in the animation loop.
function turnSpot(o,v){
 const [px,py]=v,x=px-o.x,y=py-o.y+o.lift,cs=Math.cos(o.lean),sn=Math.sin(o.lean);
 return [o.x+x*cs-y*sn,o.y-o.lift+y*cs+x*sn]
}
const hotSites=new Map();
function heatSites(key){
 if(hotSites.has(key))return hotSites.get(key);
 const im=art[key],H=64,W=Math.max(1,Math.round(H*im.width/im.height));
 const tmp=make(W,H),g=tmp.getContext('2d',{willReadFrequently:true});
 g.drawImage(im,0,0,W,H);
 const a=g.getImageData(0,0,W,H).data,pts=[],extra=[];
 for(let y=3;y<H;y+=5){
   for(let x=(y%2?2:4);x<W;x+=5){
    const j=x*104+y*379;
    let xx=Math.min(W-1,x+Math.floor(3*rand(j))),yy=Math.min(H-1,y+Math.floor(3*rand(j+1)));
    if(a[4*(yy*W+xx)+3]<180)continue;
    const edge=a[4*((yy-2)*W+xx)+3]<114;
    const site=[(xx+.5)/W,(yy+.5)/H,rand(j+4),.5+rand(j+2)*.6,edge];
    (edge?extra:pts).push(site);
   }
 }
 const all=extra.concat(pts.sort((p,q)=>p[2]-q[2]));hotSites.set(key,all);return all
}
// A small bank of hand-shaped flame cells. Phase and density are varied per attachment.
let fireCells;
function flameStock(){
 if(fireCells)return fireCells;
 fireCells=[];
 for(let i=0;i<20;i++){
  const p=i*PI/10,v=make(60,88),b=v.getContext('2d'),lean=10*Math.sin(p),d=5*Math.cos(2*p);
  const l=b.createRadialGradient(30,65,1,30,65,31);
  l.addColorStop(0,'#fff9c6f8');l.addColorStop(.37,'#ff9c1ae1');l.addColorStop(.67,'#ff53048d');l.addColorStop(1,'#ff270000');
  b.fillStyle=l;b.fillRect(0,25,60,63);
  b.translate(30,74);
  function ink(s,color,shift,flip){
   b.save();b.scale(flip*s,s);b.translate(shift,0);
   b.beginPath();b.moveTo(-3,1);
   b.bezierCurveTo(-19,-4,-16,-23,-12,-33+d);b.quadraticCurveTo(-8,-20,-7,-23);
   b.bezierCurveTo(-10,-41,10+lean*.7,-45,lean,-68+d);
   b.bezierCurveTo(14+lean,-54,4,-40,10,-30+d);b.quadraticCurveTo(12,-26,16,-40);
   b.bezierCurveTo(15,-28,24,-3,-3,1);b.closePath();
   b.fillStyle=color;b.fill();b.restore()
  }
  ink(1,'#e83e07',0,1);ink(.81,'#ff8211',1,1);ink(.61,'#ffd036',-1,-1);ink(.37,'#fff7ae',-.5,1);
  fireCells.push(v)
 }
 return fireCells
}
function cindersOn(g,o,w,h,marks){
 const local=o.burnKind==='point',age=o.burnAge??40,at=marks.chest;
 const f=sat(age,-.7,local?4:8);
 if(f<=0)return;
 const t=o.clock??0,bank=flameStock(),x=at[0]*w,y=at[1]*h;
 g.save();g.globalCompositeOperation='source-atop';g.globalAlpha=f;
 if(local){
  const rad=.145*h,grad=g.createRadialGradient(x,y,0,x,y,rad);
  grad.addColorStop(0,'#fffac9');grad.addColorStop(.17,'#ffab20');grad.addColorStop(.37,'#ee4708ce');grad.addColorStop(.58,'#802212a6');grad.addColorStop(1,'#42151500');
  g.fillStyle=grad;g.fillRect(x-rad,y-rad,2*rad,2*rad)
 }else{
  const grad=g.createLinearGradient(0,0,0,h);
  grad.addColorStop(0,'#fc510b58');grad.addColorStop(.4,'#b02f1145');
  grad.addColorStop(.8,'#ff550968');grad.addColorStop(1,'#b2180760');
  g.fillStyle=grad;g.fillRect(0,0,w,h);
  g.globalAlpha=f*.77;const phase=(o.id.charCodeAt(o.id.length-1)%9)*.052;
  const uv=mantle(t);g.drawImage(uv,-w*phase,-h*.10,w*1.49,h*1.14)
 }
 const places=local?null:heatSites(o.key),N=local?6:places.length;
 for(let i=0;i<N;i++){
  if(low&&i%4===3||!local&&i%2!==1)continue;
  const a=local?i*2.399:0,rr=.016*Math.sqrt(i)*h,
     [u,v,s,z,edge]=local?[0,0,rand(i*29+2),.84+rand(50+i)*.55,false]:places[i];
  const px=local?x+Math.cos(a)*rr:u*w,py=local?y+Math.sin(a)*rr*.65:v*h;
  const spread=sat(age,(local?0:Math.hypot(px-x,py-y)*10/h)-1, (local?0:Math.hypot(px-x,py-y)*10/h)+4);
  if(spread<=0)continue;
  const p=t*(.255+.052*s)+s*54,sz=(local?.125:edge?.163:.161)*h*z*(.89+.20*Math.cos(p))*spread;
  const idx=Math.floor(t*(.64+s*.25)+2496*s+12000)%20;
  g.globalAlpha=(local?.91:.66+.28*Math.cos(p*.73))*spread;
  const size=sz*(.85+.37*Math.sin(p*1.17));
  g.drawImage(bank[idx],px-size*.295,py-size*.817,size*.59,size);
  if(i%3===1&&!low){
   const q=(s+t*.029)%1;
   g.globalAlpha=spread*Math.sin(q*PI);g.fillStyle='#ffcf54';
   g.fillRect(px+Math.sin(p*.52)*sz*.22,py-sz*q,h*.005,h*.012)
  }
 }
 g.restore()
}
// The two ankles usually have distinct silhouettes even in the follow-through.
// Read the source drawing once, never the battlefield. Other races can provide
// hand-picked normalized ankle centres in the same table if their boots overlap.
const frozenAnkles = new Map([
 ['chief_follow',[.358,.932]],['chief_idle',[.414,.856]],['chief_yell',[.368,.817]],['chief_guard',[.324,.898]],['chief_hurt',[.31,.87]],['bandit_dodge',[.507,.931]],['bowman_dodge',[.313,.926]]
]);
function bootPair(o){
 let pair=frozenAnkles.get(o.key);if(pair)return pair;
 const b=o.box,W=112,H=12,g=make(W,H).getContext('2d',{willReadFrequently:true});
 const im=b.im;
 g.drawImage(im,0,im.height*.84,im.width,im.height*.16,0,0,W,H);
 const pixels=g.getImageData(0,0,W,H).data;
 for(let row of [7,8,6,9,5,4,10]){
   const feet=[];let first=-1;
   for(let x=0;x<=W;x++){
     const occupied=x<W&&pixels[4*(row*W+x)+3]>100;
     if(occupied&&first<0)first=x;
     else if(!occupied&&first>=0){
       if(x-first>=4)feet.push((first+x)/(2*W));first=-1
     }
   }
   if(feet.length===2&&(feet[1]-feet[0])*b.ww>.12*o.h){pair=feet;break}
 }
 if(!pair)pair=[b.u-.16*o.h/b.ww,b.u+.16*o.h/b.ww];
 frozenAnkles.set(o.key,pair);return pair
}
// Cached in local space. The dark blue beneath the clear upper faces is the
// original spell texture. The broken ridge and points are separate growth layers.
let rimeBank;
function frostSheet(){
 const stock=art.ice_crust;
 if(rimeBank&&(!stock||rimeBank.textured))return rimeBank.glass;
 const V=600,H=238,glass=make(V,H),floor=make(V,H),peaks=make(V,H),mist=make(164,88),glint=make(72,72);
 function shine(g,x,y,rx,ry,color){
   g.save();g.translate(x,y);g.scale(rx,ry);const l=g.createRadialGradient(0,0,0,0,0,1);
   l.addColorStop(0,color);l.addColorStop(1,color.slice(0,7)+'00');
   g.fillStyle=l;g.fillRect(-1,-1,2,2);g.restore()
 }
 function tint(g,x,y,x2,y2,colors){
   const l=g.createLinearGradient(x,y,x2,y2);
   for(let [i,t] of colors.entries())l.addColorStop(i/(colors.length-1),t);
   return l
 }
 function facet(g,xy,fill,stroke='',sw=1){
   g.beginPath();g.moveTo(xy[0],xy[1]);
   for(let n=2;n<xy.length;n+=2)g.lineTo(xy[n],xy[n+1]);
   if(fill){g.closePath();g.fillStyle=fill;g.fill()}
   if(stroke){g.strokeStyle=stroke;g.lineWidth=sw;g.stroke()}
 }
 const bg=glass.getContext('2d');
 bg.fillStyle=tint(bg,0,0,0,H,['#a6edffc9','#2472b9a5','#002563e8','#1985c9bc']);bg.fillRect(0,0,V,H);
 function crystals(g,weight){
   if(!stock)return;
   g.save();g.globalAlpha=weight;
   g.drawImage(stock,0,0,600,242);
   g.globalAlpha=weight*.82;g.drawImage(stock,8,88,88,138,82,32,151,194);
   g.drawImage(stock,294,83,84,143,391,18,144,208);
   g.globalAlpha=weight*.7;g.drawImage(stock,76,199,220,28,175,142,270,82);
   g.restore()
 }
 crystals(bg,.84);
 const a=floor.getContext('2d'),p=peaks.getContext('2d');
 // The shared plinth is low at the centre, rising over the toe of each boot.
 const rib=[14,207,29,167,25,137,60,152,80,117,102,126,129,86,168,135,202,121,218,139,242,158,271,143,290,153,326,133,341,154,376,155,398,117,436,130,478,83,502,116,523,107,540,150,574,131,566,178,589,204,562,219,507,214,478,225,429,221,411,216,364,222,304,215,269,225,197,217,156,224,115,218,82,226,54,218];
 facet(a,rib,tint(a,0,94,0,224,['#aff8ffa1','#124ea1b5','#092968d0','#4071bdcd']),'#95ecfd',2.7);
 a.save();a.clip();crystals(a,.82);
 for(let i=0;i<30;i++){
   const x=8+20*i,y=215-rand(98+i)*61,s=13+rand(i+190)*64;
   facet(a,[x,y,x+s,y-s, x+s*.54,y+14,x-s*.67,y+17],['#7fe3ff57','#bff7ff52','#1987b85e','#063d8277'][i%4],'#c5faff40',1)
 }
 facet(a,[24,214,94,165,86,195,172,191,156,201,209,211,265,161,351,195,420,178,428,151,498,163,522,142,493,190,589,207,482,219,341,207,222,211,138,217],null,'#b3f7ff90',2);
 shine(a,100,223,162,42,'#99ecff99');shine(a,472,221,131,48,'#8aefff90');
 a.restore();
 // A hexagonal shard with asymmetric planes. Long hairline fractures inside the
 // glass are sampled from the same painted frost as the plinth.
 function prism(g,x,y,w,h,slant,opacity,side){
   g.save();g.globalAlpha=opacity;g.translate(x,y);g.transform(side,0,-slant,1,0,0);
   const l=-w*.53,r=w*.47,a=-h*.68,b=-h*.83;
   facet(g,[0,0,l*.88,-h*.21,l,a,0,-h,r,b,r*.85,-h*.145],
     tint(g,0,-h,0,0,['#c6faffdd','#529fce8f','#00518fc6','#002972bc']),'#acfbffe0',1.6);
   g.save();g.clip();
   if(stock){
     g.globalAlpha*=.38;
     g.drawImage(stock,7,92,92,148,l,-h,w,h)
   }
   g.restore();
   facet(g,[0,-h,l,a,-w*.16,a+.09*h,r,b],tint(g,l,b,r,a,['#4a95c991','#c7fbfff7','#6cbff89e']));
   facet(g,[0,-h,r,b,-w*.16,a+.09*h], '#e7ffff91');
   facet(g,[l,a,-w*.16,a+.09*h,-w*.04,-h*.062,l*.88,-h*.21],
       tint(g,l,a,0,-h*.2,['#cef9ffc9','#15a5ed61','#0759b290','#2bcbf870']));
   facet(g,[r,b,r*.85,-h*.145,0,0,-w*.04,-h*.062,-w*.16,a+.09*h],tint(g,r,b,0,-h*.11,['#429fdd5d','#0a4e97ce','#032e70be','#0463997c']));
   facet(g,[l,a,-w*.16,a+.09*h,r,b,.19*w,-h*.63,-w*.14,a+.14*h,l,a],'#ecffffbd');
   facet(g,[-w*.16,a+.08*h,-w*.08,a+.15*h,-w*.04,-h*.059],'#b1ebffad');
   facet(g,[r,b,r*.85,-h*.145,l*.66,-h*.193,r*.64,-h*.304],'#1caed66b');
   facet(g,[l*.94,-h*.35,r*.95,-h*.63,l*.95,-h*.45],'#c6fbff55');
   facet(g,[l,a,0,-h,r,b],null,'#d9ffffef',2.3);
   facet(g,[l*.86,a,l*.92,-h*.45,l*.67,-h*.62,0,-h],'#f1ffffae');
   g.restore()
 }
 for(const shape of [
   [63,203,50,128,-.35,.9,1],[106,206,88,180,-.26,.84,-1],[145,201,77,131,.27,.74,1],[184,201,44,118,.54,.9,1],
   [211,206,58,75,.36,.71,-1],[245,211,84,81,.24,.85,1],[344,210,57,113,.28,.84,-1],
   [401,206,62,103,-.26,.82,1],[440,206,81,139,-.21,.85,1],[487,205,94,194,.18,.83,-1],
   [532,202,67,129,.36,.99,1],[547,215,43,94,.40,.9,-1]
 ])prism(p,...shape);
 for(const shape of [
   [45,220,48,63,-.32,.95,1],[81,219,69,116,-.19,.88,-1],[117,222,60,78,.54,.88,1],[146,219,83,57,.28,.78,-1],[187,214,42,70,.37,.98,-1],
   [276,216,68,56,-.46,.79,1],[344,213,68,61,.47,.78,1],[427,216,72,89,-.32,.89,-1],[475,221,62,67,.42,.89,1],[521,211,80,108,.15,.85,1],[557,219,45,66,.32,.95,1]
 ])prism(a,...shape);
 for(const g of [a,p]){
   g.save();g.globalCompositeOperation='source-atop';
   g.globalAlpha=.40;g.drawImage(glass,0,0);
   g.globalCompositeOperation='screen';g.globalAlpha=.32;
   for(let i=0;i<57;i++)shine(g,rand(439+i)*568+16,rand(181+i)*99+113,1+rand(203+i)*3,2.2,'#ddfbff');
   g.restore()
 }
 const m=mist.getContext('2d');
 for(let j=0;j<36;j++){
   const x=rand(692+j)*2-1,f=1-x*x;
   shine(m,82+x*56,50+(rand(815+j)-.65)*36*f,14+rand(945+j)*18,10+rand(567+j)*17,'#b6ebff62')
 }
 // Thin filaments around the larger plume give the vapour a direction.
 for(let j=0;j<12;j++){
    const v=j+119;
    m.beginPath();m.moveTo(20+23*rand(v),50+22*rand(v+47));
    m.bezierCurveTo(116,57,72+42*rand(v+12),22+25*rand(v*8),133+17*rand(v+20),21+23*rand(v+59));
    m.strokeStyle=tint(m,24,22,151,44,['#a2e5ff00','#c1f1ff52','#bbf6ff00']);
    m.lineWidth=1+6*rand(v+82);m.stroke()
 }
 const s=glint.getContext('2d');
 shine(s,36,36,36,31,'#8bf7ff9a');
 facet(s,[1,36,31,33,36,0,40,33,71,36,40,39,36,71,32,39],'#ffffff');
 const full=make(V,H),z=full.getContext('2d');
 z.globalAlpha=.91;z.drawImage(peaks,0,0);
 z.globalAlpha=.93;z.drawImage(floor,0,0);
 rimeBank={glass,floor,peaks,full,mist,glint,textured:!!stock};return glass
}
function hoarfrost(g,o,w,h,age=o.frostAge??34){
 const rise=sat(age,-1,11),edge=sat(age,8,20),haze=sat(age,1,12);
 if(!rise)return;
 frostSheet();
 const t=(o.clock||0)+rand(531+ids.indexOf(o.id)*13)*239,{floor,peaks,full,mist,glint}=rimeBank,b=o.box;
 const [u,v]=bootPair(o),em=Math.min(o.h,b.hh*1.23);
 let at=(u+v)*.5*b.ww,span=(v-u)*b.ww;
 // After the hit, ice spreads towards the planted stance before the legs settle.
 // The main crystals grow last, hiding the change of the reaction drawing.
 if(age<18&&o.key.endsWith('_hurt')){
   const key=idle(o),im=art[key];
   if(im){
     const ww=o.h*im.width/im.height,[a,z]=bootPair({key,h:o.h,box:{im,u:sk[key][0],ww}});
     const settle=sat(age,4,13);
     at=lerp(at,b.ww*b.u+((a+z)*.5-sk[key][0])*ww,settle);
     span=lerp(span,(z-a)*ww,settle)
   }
 }
 const wide=span+em*.32,high=em*(o.type==='chief'?.314:.353);
 const x=at-wide*.5,y=b.hh;
 // Composite one shell behind the silhouette, then exactly the same shell atop
 // the opaque pixels. This lets the outer ice extend beyond cropped sprite edges.
 c.save();c.translate(-b.ww*b.u,b.top-o.y+o.lift);
 const light=c.globalAlpha;
 c.globalAlpha=light*rise;
 dab(at,y+em*.016,wide*.68,em*.063,'#0a1a33e8');
 dab(at,y,wide*.72,em*.069,'#3aaff79a');
 dab(at,y+em*.011,wide*.54,em*.037,'#64efffaa');
 g.save();g.globalCompositeOperation='source-atop';g.scale(w/b.ww,h/b.hh);
 const wash=g.createLinearGradient(0,y-high*(.44+.75*edge),0,y);
 wash.addColorStop(0,'#5caaff00');wash.addColorStop(.4,'#5bcbff6b');wash.addColorStop(.89,'#4cdbfcaf');wash.addColorStop(1,'#368bccda');
 g.globalAlpha=rise;g.fillStyle=wash;g.fillRect(x,y-high*1.3,wide,high*1.3);
 function shell(pen,a){
   if(edge===1){
     pen.globalAlpha=a;pen.drawImage(full,x,y-high*.906,wide,high)
   }else{
     if(edge>0){
       const h1=high*(.23+.77*edge);
       pen.globalAlpha=a*edge*.91;pen.drawImage(peaks,x,y-h1*.906,wide,h1)
     }
     const h0=high*(.24+.76*rise);
     pen.globalAlpha=a*rise*.93;pen.drawImage(floor,x,y-h0*.907,wide,h0);
   }
   if(!haze)return;
   const n=pen===g?(low?0:3):(low?6:12);
   for(let j=0;j<n;j++){
     const r=rand(197+j),life=(t*(.012+.006*rand(632+j))+j*.618+610)%1,side=j%2?1:-1;
     const u=at+side*wide*(r*.435+.19*life),v=y-em*(.012+life*(.105+.14*r));
     const w=em*(.151+life*(.34+.12*r));
     pen.globalAlpha=a*haze*(.24+.22*r)*Math.sin(life*PI);
     pen.save();pen.translate(u,v);pen.scale(side,1);pen.rotate(.31*Math.sin(j+life*5.6));
     pen.drawImage(mist,-w*.5,-w*.26,w,w*.52);pen.restore()
   }
   for(let [i,j,index] of [[59,28,0],[192,139,1],[312,160,2],[522,14,3],[539,98,4],[393,153,5]]){
     const g0=(.5+.5*Math.cos(t*.128+index*2.43))**10;
     if(g0<.04||low&&index%2===0)continue;
     const size=(.042+g0*.061)*em;
     pen.globalAlpha=a*edge*g0;
     pen.drawImage(glint,x+wide*i/600-size*.5,y+high*(j/238-.906)-size*.5,size,size)
   }
 }
 shell(c,light);shell(g,.72);
 g.restore();c.restore()
}
function surfaceFX(g,o,w,h,marks){
 if(o.status.fire)cindersOn(g,o,w,h,marks);
 if(o.status.ice)hoarfrost(g,o,w,h)
}

// The living formation keeps no contact for a defeated foe. The render record survives rewind.
const floorCels=new Map();
function restPose(v,S){
 const damage=hotBall(S.id)||list(S.id,'firebolt embers')?'fire':S.id==='icebolt'?'ice':S.r==='priest'?'light':S.r==='mage'?'violet':'steel';
 const flip=S.after[S.i].x<v.x?-1:1,h=v.h;
 const half=h*.533;
 let x=clamp(v.x-flip*h*.146,half+12,W-12-half),y=clamp(v.y+6,h*.28,H-16);
 // Keep the second and third defeated fighters visible if contact points are very close.
 for(const z of Object.values(S.after))if(z.remains&&z.dead){
   let r=z.remains;
   if(Math.abs(x-r.x)<half*1.32&&Math.abs(y-r.y)<h*.112)y=clamp(y+(y>H-78?-1:1)*.106*h,h*.28,H-14)
 }
 return {x,y,flip,damage,crit:S.crit,missArm:!!v.scorched,cut:S.id}
}
function floorFrame(v,still){
 const r=v.remains,key=v.type+(still?'_down':'_fall'),im=art[key];
 const tag=[key,r.damage,r.crit,r.missArm,v.coal,v.brand,JSON.stringify(v.arcCuts||[])].join('.');
 if(floorCels.has(tag))return floorCels.get(tag);
 const g=make(im.width,im.height),b=g.getContext('2d'),w=g.width,h=g.height;
 b.drawImage(im,0,0);
 const leaf=v.type==='bowman',big=v.type==='chief';
 const x=w*(still?big?.353:.344:big?.332:.302),y=h*(still?leaf?.576:.482:big?.355:.347),span=w*(still?.95:1.08);
 const tint=flameColors[r.damage];
 b.save();b.globalCompositeOperation='source-atop';
 b.fillStyle=still?'#1b0d1c47':'#3017221c';b.fillRect(0,0,w,h);
 if(v.coal||r.damage==='fire'){
   const q=b.createRadialGradient(x,y,.01*w,x,y,.236*w);
   q.addColorStop(0,'#0f0506');q.addColorStop(.5,'#220f11e0');q.addColorStop(.86,'#47191875');q.addColorStop(1,'#78180a00');
   b.fillStyle=q;b.fillRect(0,0,w,h)
 }
 if(r.damage==='ice'){
   b.save();b.globalAlpha=.7;b.drawImage(frostSheet(),w*.625,0,w*.39,h);b.restore()
 }
 if(r.missArm){
   const l=b.createRadialGradient(x-.062*w,y+.09*h,0,x-.06*w,y+.11*h,w*.122);
   l.addColorStop(0,'#0d0808');l.addColorStop(.5,'#170d0df2');l.addColorStop(1,'#21040200');
   b.fillStyle=l;b.fillRect(0,0,w,h)
 }
 b.restore();
 if(v.arcCuts?.length)paintCorpseCuts(b,v,x,y,span,still?-PI/2:-.59);
 if(r.damage!=='steel'&&r.damage!=='ice'){
   const cut=new Path2D(),rad=w*(r.damage==='fire'?(r.crit?.072:.054):.042);
   for(let i=0;i<30;i++){
    const a=2*PI*i/30,l=rad*(.89+.22*rand(i+843));
    cut.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l*.85)
   }
   cut.closePath();
   b.save();b.globalCompositeOperation='source-atop';
   for(const [th,col] of [[.54,'#190c11'],[.24,tint[0]],[.084,still?tint[1]:tint[2]]]){
    b.lineWidth=rad*th;b.strokeStyle=col;b.stroke(cut)
   }
   b.globalCompositeOperation='destination-out';b.fill(cut);b.restore()
 }
 if(floorCels.size>=13)floorCels.delete(floorCels.keys().next().value);
 floorCels.set(tag,g);return g
}
function fallenActor(v,d){
 const r=v.remains,still=d>=23;
 const im=floorFrame(v,still),H0=v.h;
 const w=H0*(beastType(v.type)?animalCels[v.type+(still?'_down':'_fall')][1]*im.width/im.height:still?1.041:.86),h=w*im.height/im.width;
 const q=sat(d,16,23),slide=still?1:.35+.57*q;
 let x=lerp(v.x,r.x,slide),y=lerp(v.y,r.y,slide);
 if(still)y-=H0*.019*range(d,23,24.2,24.2,27.8);
 c.save();c.translate(x,y);c.scale(r.flip,1);
 const sink=still?1:sat(d,16,20);
 dab(0,-H0*.012,w*.64,h*.34,'#160d17cc');
 dab(0,-H0*.013,w*.48,H0*.048,'#100c11d5');
 if(r.damage==='steel'||v.arcCuts?.length){
  const u=sat(d,19,40);
  if(u>.001){
   c.save();c.translate(-w*.174,-1);c.scale(w*.282*u,H0*.049*u);
   c.rotate(.021);c.fillStyle='#450c16db';c.beginPath();
   for(let i=0;i<34;i++){
    const a=i/34*2*PI,r=.83+rand(i+74)*.24;
    c.lineTo(Math.cos(a)*r,Math.sin(a)*r)
   }
   c.closePath();c.fill();
   c.fillStyle='#9f2930aa';
   for(let i=0;i<8;i++){
    c.beginPath();c.ellipse((rand(i+3)-.52)*2.4,rand(i+15)*1.3,.018+.066*rand(i+75),.067,0,0,PI*2);c.fill()
   }
   c.restore()
  }
 }
 if(!still){
   c.translate(0,-(1-sink)*H0*.058);c.rotate(.064*sat(d,18,23))
 }
 c.drawImage(im,-w/2,-h,w,h);
 if(r.damage==='steel'&&v.arcCuts?.some(a=>a.bow)){
  const recent=v.arcCuts.filter(a=>a.bow&&!(a.crit&&a.tag)).slice(-2);
  for(let i=0;i<recent.length;i++){
    const a=recent[i],x=(still?-.147:-.2)*w+.036*w*i, y=(still?-.52:-.636)*h;
    arrow(x,y,1.06+.36*i,H0*(a.crit?.0013:.0021),false,40)
  }
 }
 c.restore()
}
function drawRemains(S,t,units,ordered){
 for(const o of ordered){
   if(o.dead&&o.bad&&o.remains)fallenActor(o,100);
   else if(o.dead&&!o.bad&&art[floorKey(o.id)])gbHeroDown(o);
   else if(o.collapsed&&(S?.finisher===o.id||S?.gbFalls?.[o.id]!=null))fallenActor(S.after[o.id],t-(S.gbFalls?.[o.id]??S.lastHit))
 }
}

// Damage is composited in sprite space. The hole erases only this actor, revealing scenery behind.
function holdChiefContact(a,S,age){
 // Includes the killing blow. Changing the drawing only in the lethal
 // branch would pull the chest out of sword range on the contact frame.
 return a.type==='chief'&&S.r==='warrior'&&!S.spin&&age<2
}
function applyImpactPose(o,a,S,t){
 if(a.dead||S.foe||S.aid||S.r==='bard'&&!S.gbFalls)return;
 const k=a.id,d=t-(S.gbFalls?.[k]??S.lastHit),fatal=S.gbFalls?.[k]!=null||S.lethal&&S.finisher===k;
 if(k===S.i&&S.bladeFinish){
   const foe=S.after[S.j],dir=o.dir,drive=range(d,-5,1,9,17);
   if(d>=0&&d<11)o.key=a.type==='warrior'?heroes[a.id]==='warriorM1'?'blade09':heroes[a.id]+'_3':heroes[a.id]+'_3';
   if(drive>0){
    if(a.type==='rogue'){
     const gap=(foe.x-o.x)*dir;
     o.x+=dir*drive*clamp(gap-a.h*.562,a.h*.05,a.h*.28);
     if(Math.abs(foe.y-o.y)<a.h*.44)o.lift+=clamp(o.y-foe.y,-51,51)*drive
    }
    o.lean+=dir*.011*drive
   }
 }
 if(!S.group.includes(k)||!fatal&&gbArrowCode(S,t>=S.hits[1]-3?1:0,S.outcomeBy[k])!=='hit')return;
 const lag=t-hitFor(S,k);
 if(lag<0)return;
 const b=S.after[k],dir=S.after[S.i].x>a.x?-1:1,hard=S.crit||fatal;
 o.coal=b.coal;o.brand=b.brand;o.scorched=b.scorched;o.burnKind=b.burnKind;
 if(S.id==='icebolt')o.frostAge=lag;else if(hotBall(S.id)||S.id==='firebolt')o.burnAge=lag;
 if(hard){
  const jolt=range(lag,0,5,10,25);
  o.x=clamp(o.x+dir*a.h*(S.bladeFinish?-.105:.042)*jolt,82,1518);
  o.lean+=dir*(S.bladeFinish?-.053:.057)*jolt;
  o.lift+=a.h*.034*range(lag,0,6,7,15);
  if(lag<18&&!holdChiefContact(a,S,lag))o.key=enemyPose(a,'hurt')
 }
 if(!fatal||d<0)return;
 o.falling=true;o.count=d;
 if(!holdChiefContact(a,S,lag))o.key=enemyPose(a,'hurt');
 const down=sat(d,10,17),magic=spellDamage(S.id);
 o.fallAlpha=1-sat(d,13,16);
 if(d>=16){o.collapsed=true;o.opacity=0}
 o.lean+=dir*(magic?.13:.44)*down;
 o.lift-=o.h*down*.179;
 o.flash=d<5?1-sat(d,.8,4):0;
 o.damageType=hotBall(S.id)||list(S.id,'embers firebolt')?'fire':S.id==='icebolt'?'ice':S.r==='priest'?'light':S.r==='mage'?'violet':'steel';
 if(o.damageType==='fire')o.hole=sat(d,-1.5,6)*(S.crit?.119:.100);
 if(magic&&o.damageType!=='ice'&&o.damageType!=='fire')o.hole=sat(d,0,4)*.081;
 if(d>=34)o.opacity=0
}
const flameColors={fire:['#bb2905','#ff9925','#fff2a6'],light:['#f99f36','#ffe68e','#fffff1'],violet:['#6b27fe','#d598ff','#fceedf'],ice:['#2e96cb','#75dfff','#e6feff'],steel:['#87222a','#ce6d37','#ffe0a6']};
function paintFigure(o,b){
 const im=b.im,left=-b.ww*b.u,top=b.top-o.y+o.lift;
 if(!o.falling&&!o.coal&&!o.brand&&!o.scorched&&!o.arcCuts?.length&&!o.status.fire&&!o.status.ice){c.drawImage(im,left,top,b.ww,b.hh);return}
 const marks=poseMarks(o.key),d=o.count||0,palette=flameColors[o.damageType||o.brand||'fire'];
 const factor=low?.85:1.32,w=Math.ceil(b.ww*factor),h=Math.ceil(b.hh*factor);
 const fixed=!o.falling&&!o.status.fire&&!o.status.ice&&!o.status.bleed&&!(o.arcFresh&&o.arcTime-o.arcFresh.at(-1).t<23);
 const store=paintFigure.cache??=new Map();
 const tag=fixed?[o.key,o.h,o.brand,o.coal,o.scorched,o.burnKind,JSON.stringify(o.arcCuts),low].join('·'):'';
 const stored=fixed?store.get(tag):null;
 if(stored){c.drawImage(stored,left,top,b.ww,b.hh);return}
 if(!paintFigure.layer)paintFigure.layer=make(220,220);
 const buffer=paintFigure.layer;
 if(buffer.width<w||buffer.height<h){buffer.width=Math.max(buffer.width,w);buffer.height=Math.max(buffer.height,h)}
 const g=buffer.getContext('2d');
 g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,w,h);g.save();g.drawImage(im,0,0,w,h);
 const [x,y]=marks.chest.map((n,i)=>n*(i?h:w));
 const [ax,ay]=marks.arm.map((n,i)=>n*(i?h:w));
 function hole(cx,cy,r,seed,colors){
   const cut=new Path2D();
   for(let i=0;i<=56;i++){
    const a=2*PI*i/56,R=r*(1+.062*Math.sin(a*4+seed)+.04*Math.sin(9*a+seed)+.122*(rand(i%56+seed)-.5));
    cut.lineTo(cx+Math.cos(a)*R,cy+Math.sin(a)*R*.94)
   }
   cut.closePath();g.globalCompositeOperation='source-atop';
   for(let [weight,col] of [[.68,'#231019'],[.36,colors[0]],[.18,colors[1]],[.076,colors[2]]]){
    g.lineWidth=Math.max(1,r*weight);g.strokeStyle=col;g.stroke(cut)
   }
   if(art.coal_edge&&r>.057*h&&o.damageType==='fire')g.drawImage(art.coal_edge,cx-r*1.54,cy-r*1.54,r*3.08,r*3.08);
   g.globalCompositeOperation='destination-out';g.fill(cut)
 }
 if(o.flash){
  g.globalCompositeOperation='source-atop';g.globalAlpha=o.flash*.74;g.fillStyle=palette[2];g.fillRect(0,0,w,h);g.globalAlpha=1
 }
 if(o.brand&&!o.coal){
   g.globalCompositeOperation='source-atop';const rr=.077*h;
   let fire=g.createRadialGradient(x,y,0,x,y,rr);
   fire.addColorStop(0,palette[2]);fire.addColorStop(.39,palette[0]);fire.addColorStop(.62,'#241521cc');fire.addColorStop(1,'#210a1800');
   g.fillStyle=fire;g.fillRect(x-rr,y-rr,rr*2,rr*2)
 }
 if(o.coal&&art.coal_body){
   const pos=o.scorched&&!o.hole&&o.burnKind!=="point"?[ax,ay]:[x,y],len=h*(o.burnKind==="point"?.22:o.scorched?.42:.354);
   g.globalCompositeOperation='source-atop';g.globalAlpha=o.status.fire?.95:.72;
   g.drawImage(art.coal_body,pos[0]-len*.5,pos[1]-len*.5,len,len);g.globalAlpha=1
 }
 if(o.scorched){
   const plate=backplates[o.key];
   if(plate){
    g.save();g.beginPath();g.rect(0,0,w,h);const cx=(plate[0]+plate[2]/2)*w,cy=(plate[1]+plate[3]/2)*h;
    g.moveTo(cx+plate[2]*.52*w,cy);g.ellipse(cx,cy,plate[2]*w*.52,plate[3]*h*.56,0,0,PI*2);g.clip('evenodd');
   }
   if(marks.outline){
    const shape=new Path2D();for(const [i,j] of marks.outline)shape.lineTo(i*w,j*h);shape.closePath();
    g.globalCompositeOperation='destination-out';g.fill(shape);
   }
   const warm=o.status.fire||o.falling;
   hole(ax,ay,.072*h,17,warm?flameColors.fire:['#201010','#6e2519','#9d5546']);
   if(plate){
    g.restore();
    g.globalCompositeOperation='source-atop';
    const L=.184*h,fade=g.createRadialGradient(ax,ay,L*.13,ax,ay,L);
    fade.addColorStop(0,'#130a0bef');fade.addColorStop(.58,'#2312128a');fade.addColorStop(1,'#1b101000');
    g.fillStyle=fade;g.fillRect(ax-L,ay-L,2*L,2*L)
   }
 }
 if(o.hole)hole(x,y,h*o.hole,53,palette);
 if(o.arcCuts?.length)paintFigureCuts(g,o,w,h,o.clock||0);
 if(o.status.ice||o.status.fire)surfaceFX(g,o,w,h,marks);
 g.restore();
 if(fixed){
   let baked=make(w,h);baked.getContext('2d').drawImage(buffer,0,0,w,h,0,0,w,h);
   if(store.size>=(low?8:16))store.delete(store.keys().next().value);store.set(tag,baked)
 }
 c.drawImage(buffer,0,0,w,h,left,top,b.ww,b.hh)
}
function finishFX(S,units,t){
 if(S.foe||S.aid||S.r==='bard')return;
 const q=units[S.j],a=units[S.i],dt=t-S.lastHit;
 if(S.outcome!=='hit'||dt< -4||dt>45)return;
 let [x,y]=q.box.chest,h=q.h;
 if(S.crit||S.lethal){
   c.save();
   let u=range(dt,-1,0,1.3,5);
   if(u>0){
    c.globalAlpha=u*.21;c.fillStyle='#1e0e1b';c.fillRect(-18,-18,W+36,H+36);
    c.globalAlpha=u*.82;c.globalCompositeOperation='lighter';
    for(let i=0;i<19;i++){
      let v=2*PI*rand(i+31),dx=Math.cos(v),dy=Math.sin(v),q=h*(.27+rand(i+77)*.18+dt*.029);
      ray(x+q*dx,y+q*dy,v,h*rand(11+i)*.31,.9+rand(i+129)*1.1,'#ffefb8d9',.03)
    }
   }
   c.restore()
 }
 if(!S.lethal)return;
 let hue=flameColors[q.damageType||'steel'];
 if(S.bladeFinish&&dt>=-3&&dt<15){
   // The tip travels behind the drawn body and reappears at the far edge.
   const dir=a.dir,tip=a.box.tip,rogue=S.r==='rogue',v=range(dt,-3,.7,8,14);
   let strikeY=tip[1],w=h*(rogue?.062:.098),through=Math.abs(strikeY-y)<h*.21;
   const X=through?x:tip[0]-dir*h*.22,Y=through?strikeY:tip[1];
   if(through&&dt>=0){
    c.save();c.translate(X,Y);c.scale(dir,1);
    const start=h*(q.type==='chief'?.146:.112),end=start+h*(rogue?.175:.269)*v,bw=rogue?4.6:7.6;
    path([[start,-bw],[end-.24*h*v,-bw*.59],[end,0],[start,bw]],'#443a3c');
    path([[start,-bw*.91],[end-.10*h*v,-bw*.55],[end,0],[start,0]],'#fff2d8');
    path([[start,0],[end,0],[start,bw*.8]],'#a49488');
    ray(start+1,0,0,Math.min((end-start)*.8,w),bw*.94,'#972027',.04);
    ray(start+7,-bw*.43,0,(end-start)*.72,.75,'#fff5b6');
    c.restore()
   }
   c.save();c.globalAlpha=v;
   if(dt>=0){
    c.translate(x,y);c.scale(dir,1);
    const y0=through?strikeY-y:0;
    dab(-.06*h,y0,w*1.5,w*.57,'#6c0a19e5');
    path([[-h*.155,y0-2],[-h*.09,y0-w*.29],[0,y0],[-h*.077,y0+w*.19]],'#600c18');
    for(let i=0;i<17;i++){
      const f=rand(13+i),z=out(clamp(dt/15)),xx=(.09+f*.62*z)*h;
      const yy=y0+((rand(i+93)-.54)*.58*z+dt*dt*.001)*h;
      ray(xx,yy,(rand(i+93)-.55)*1.31,4+11*rand(34+i),1+rand(i+53)*2,i%2?'#b5262c':'#751521')
    }
   }c.restore();gleam(X-dir*.1*h,Y,range(dt,-3,.5,2,7),1.32,.04)
 }
 if(dt>=21&&dt<37){
   const q=S.after[S.j],at=q.remains;
   if(at)dust(at.x,at.y,dt-21,at.flip,.41)
 }
}

// Streamer HF40.2 physical effects. Replayable, frame-addressed; no off-timeline state.
const {legacyPhysical,legacyRemember,legacyStep,legacyWounds,paintFigureCuts,paintCorpseCuts,heroEntry}=(()=>{
// Local anchors in the unmirrored cel. Chest, shin and torso rotation, then
// the direction of the shin. All persistent marks and impact particles use
// the same local origin, even on the running cels.
const landmarks={
 direwolf_idle:[0.377,0.455,0.346,0.788,-0.21,0.25],
 direwolf_coil:[0.367,0.56,0.336,0.82,-0.21,0.25],
 direwolf_run1:[0.366,0.477,0.276,0.81,-0.21,0.25],
 direwolf_run2:[0.34,0.413,0.25,0.746,-0.21,0.25],
 direwolf_strike:[0.36,0.4,0.329,0.733,-0.21,0.25],
 direwolf_down:[0.38,0.58,0.349,0.82,-0.21,0.25],
 direwolf_alert:[0.343,0.395,0.312,0.728,-0.21,0.25],
 direwolf_brake:[0.39,0.6,0.359,0.82,-0.21,0.25],
 direwolf_breath:[0.298,0.373,0.267,0.706,-0.21,0.25],
 direwolf_clamp:[0.365,0.489,0.334,0.82,-0.21,0.25],
 direwolf_dive:[0.37,0.491,0.339,0.82,-0.21,0.25],
 direwolf_fall:[0.336,0.53,0.305,0.82,-0.21,0.25],
 direwolf_follow:[0.329,0.433,0.298,0.766,-0.21,0.25],
 direwolf_howl:[0.309,0.505,0.278,0.82,-0.21,0.25],
 direwolf_hurt:[0.412,0.361,0.381,0.694,-0.21,0.25],
 direwolf_leap:[0.394,0.356,0.363,0.689,-0.21,0.25],
 direwolf_maul:[0.4,0.541,0.392,0.82,-0.21,0.25],
 direwolf_pin:[0.424,0.431,0.392,0.764,-0.21,0.25],
 direwolf_run3:[0.356,0.358,0.266,0.691,-0.21,0.25],
 direwolf_run4:[0.394,0.397,0.304,0.73,-0.21,0.25],
 direwolf_snap:[0.34,0.468,0.309,0.801,-0.21,0.25],
 direwolf_wind:[0.356,0.424,0.325,0.757,-0.21,0.25],
 wolf_idle:[0.378,0.428,0.347,0.761,-0.21,0.25],
 wolf_coil:[0.369,0.496,0.338,0.82,-0.21,0.25],
 wolf_run1:[0.373,0.4,0.283,0.733,-0.21,0.25],
 wolf_run2:[0.351,0.399,0.261,0.732,-0.21,0.25],
 wolf_strike:[0.369,0.408,0.338,0.741,-0.21,0.25],
 wolf_down:[0.38,0.58,0.349,0.82,-0.21,0.25],
 wolf_alert:[0.355,0.398,0.324,0.731,-0.21,0.25],
 wolf_brake:[0.39,0.626,0.359,0.82,-0.21,0.25],
 wolf_clamp:[0.365,0.536,0.334,0.82,-0.21,0.25],
 wolf_fall:[0.329,0.53,0.298,0.82,-0.21,0.25],
 wolf_follow:[0.338,0.404,0.307,0.737,-0.21,0.25],
 wolf_hurt:[0.382,0.382,0.351,0.715,-0.21,0.25],
 wolf_run3:[0.352,0.355,0.262,0.688,-0.21,0.25],
 wolf_run4:[0.38,0.4,0.29,0.733,-0.21,0.25],
 wolf_snap:[0.333,0.483,0.302,0.816,-0.21,0.25],
 wolf_wind:[0.35,0.432,0.319,0.765,-0.21,0.25],
 rat_idle:[0.4187,0.585,0.388,0.82,-0.21,0.25],
 rat_alert:[0.3333,0.4383,0.302,0.771,-0.21,0.25],
 rat_coil:[0.4286,0.4242,0.398,0.757,-0.21,0.25],
 rat_wind:[0.3482,0.5025,0.317,0.82,-0.21,0.25],
 rat_strike:[0.3459,0.4785,0.315,0.811,-0.21,0.25],
 rat_follow:[0.4157,0.5984,0.385,0.82,-0.21,0.25],
 rat_brake:[0.474,0.6927,0.443,0.82,-0.21,0.25],
 rat_hurt:[0.3784,0.3763,0.347,0.709,-0.21,0.25],
 rat_run1:[0.2821,0.4985,0.192,0.82,-0.21,0.25],
 rat_run2:[0.3116,0.4392,0.222,0.772,-0.21,0.25],
 rat_run3:[0.3339,0.5302,0.244,0.82,-0.21,0.25],
 rat_run4:[0.317,0.5808,0.227,0.82,-0.21,0.25],
 rat_fall:[0.283,0.6378,0.252,0.82,-0.21,0.25],
 rat_down:[0.3456,0.6018,0.315,0.82,-0.21,0.25],
 ratKing_idle:[0.3776,0.3977,0.347,0.731,-0.21,0.25],
 ratKing_alert:[0.3921,0.4027,0.361,0.736,-0.21,0.25],
 ratKing_brake:[0.3378,0.4027,0.307,0.736,-0.21,0.25],
 ratKing_run1:[0.2793,0.4073,0.189,0.74,-0.21,0.25],
 ratKing_run2:[0.2678,0.4343,0.178,0.767,-0.21,0.25],
 ratKing_run3:[0.2557,0.4015,0.166,0.735,-0.21,0.25],
 ratKing_run4:[0.2965,0.4415,0.206,0.774,-0.21,0.25],
 ratKing_wind:[0.4154,0.3672,0.384,0.7,-0.21,0.25],
 ratKing_coil:[0.5322,0.3284,0.501,0.661,-0.21,0.25],
 ratKing_strike:[0.4831,0.3566,0.452,0.69,-0.21,0.25],
 ratKing_follow:[0.4153,0.3633,0.384,0.696,-0.21,0.25],
 ratKing_hurt:[0.481,0.2952,0.45,0.628,-0.21,0.25],
 ratKing_fall:[0.3879,0.4527,0.357,0.786,-0.21,0.25],
 ratKing_down:[0.3353,0.3871,0.304,0.72,-0.21,0.25],
 bandit_idle:[.521,.305,.299,.802,-.23,.32],bandit_run1:[.43,.287,.255,.813,-.48,.69],
 bandit_run2:[.45,.289,.462,.818,-.52,-.21],bandit_run3:[.393,.29,.193,.812,-.46,.68],
 bandit_run4:[.355,.278,.218,.611,-.54,-.3],bandit_wind:[.497,.406,.162,.84,.12,.27],
 bandit_strike:[.588,.326,.392,.76,-.36,.28],bandit_follow:[.489,.285,.344,.748,-.57,.14],
 bandit_guard:[.519,.347,.169,.757,-.14,.22],bandit_hurt:[.627,.296,.36,.841,.68,-.34],
 bandit_dodge:[.531,.328,.512,.848,-.35,-.09],
 chief_idle:[0.565,0.286,0.438,0.838,-0.15,0.19],chief_run:[0.212,0.254,0.153,0.758,-0.37,0.44],
 chief_wind:[0.382,0.36,0.152,0.808,0.23,0.42],chief_strike:[0.599,0.268,0.499,0.817,-0.25,0.18],
 chief_follow:[0.474,0.28,0.384,0.79,-0.42,0.19],chief_guard:[0.447,0.458,0.316,0.83,-0.4,-0.08],
 chief_hurt:[0.651,0.261,0.36,0.844,0.47,0.42],chief_yell:[0.534,0.269,0.376,0.84,0.19,0.37],
 bowman_idle:[.565,.288,.39,.811,.16,.27],bowman_ready:[.594,.287,.37,.802,.02,.37],
 bowman_draw:[.593,.277,.411,.796,-.24,.32],bowman_aim:[.616,.322,.469,.789,-.13,.28],
 bowman_release:[.573,.303,.406,.817,-.14,.29],bowman_guard:[.55,.301,.264,.807,-.64,.3],
 bowman_hurt:[.545,.265,.273,.853,.66,-.29],bowman_dodge:[.443,.371,.281,.753,-.61,.04],
 flex0:[.47,.299,.286,.846,-.36,-.52],flex1:[.593,.286,.26,.565,.06,-.14],
 flex2:[.782,.25,.174,.364,.42,1.33],flex3:[.497,.328,.269,.843,-.36,-.53],
 flex4:[.493,.355,.251,.619,.17,-.4],flex5:[.554,.45,.205,.578,.54,1.48]
};
const point=(o,x,y)=>{
 let u=x-o.x,v=y-o.y+o.lift,a=Math.cos(o.lean),b=Math.sin(o.lean);
 return[o.x+u*a-v*b,o.y-o.lift+u*b+v*a]
};
function anchor(o,r,w,h,H){
 const L=landmarks[o.key]||[o.box?.u??.5,.34,.33,.773,0,0],i=r.leg?2:0;
 const a=L[r.leg?5:4],cs=Math.cos(a),sn=Math.sin(a);
 const dx=r.leg?0:(r.dx||0),dy=r.leg?0:(r.dy||0);
 const x=w*L[i]+H*(dx*cs-dy*sn),y=h*L[i+1]+H*(dx*sn+dy*cs);
 if(r.bow&&o.box?.im){
   const [u,v]=seat(o.box.im,x/w,y/h);
   return [w*u,h*v,a]
 }
 return [x,y,a]
}
function site(o,r={}){
 const b=o.box,[x,y]=anchor(o,r,b.ww,b.hh,o.h);
 return point(o,o.x+(x-b.ww*b.u)*o.flip,b.top+y)
}

const weapon=S=>!S.foe&&(S.melee||S.spin||S.shot)&&list(S.r,'warrior archer rogue');
function legacyRemember(S){
 if(!weapon(S))return;
 const records=S.arcHits={};
 for(let [idx,t] of S.hits.entries()){
  const k=S.group[idx]||S.j,q=S.after[k],r=gbArrowCode(S,idx,S.outcomeBy[k]),src=S.after[S.i];
  if(!q?.bad||list(r,'miss block')||S.shot&&!q.arrow)continue;
  const dir=src.x<q.x?1:-1,dual=S.r==='warrior'&&S.grip==='dual';
  for(let i=0;i<(dual?2:1);i++){
   const bow=S.shot,dagger=S.r==='rogue',leg=S.id==='hamstring',crit=S.crit&&r==='hit',two=S.grip==='two'&&!dagger;
   const dbl=S.id==='double',axe=S.weapon==='axe'&&!dagger;
   const tag=S.lethal&&S.finisher===k&&t>=(S.lastHit??S.hit);
   const dy=bow?(dbl?idx?.089:-.018:.016):S.spin?.073+(dual?(i?.047:-.047):0):crit?.077:dagger?.037:0;
   const dx=(dual&&!S.spin?(i?.033:-.033):0)-(bow||dagger?dir*(q.dir===1?-1:1)*(q.type==='chief'?.057:.041):0);
   const slope=bow?clamp(Math.atan2(q.y-q.h*(.692-dy)-(src.y-src.h*.748)+76,Math.max(src.h*.28,Math.abs(q.x-src.x)-src.h*.445)),-1.04,1.04):0;
   let angle=bow?(dir===1?slope:PI-slope):
      S.spin?0:dagger?(crit||S.id==='riven'?1.47:leg?.1:.58):axe?1.403:dual?(i?2.14:1):crit?1.2:.83;
   const seed=(idx*3+i*7+(q.arcCuts?.length||0)+Math.floor(t)+k.length)%16;
   const rec={seed,dx,dy,crit,t:t+4.08*i,dir,angle,bow,dagger,leg,dual,two,axe,tag,spin:S.spin,idx,peer:i,power:S.id==='power',riven:S.id==='riven',len:src.h*.51,flip:q.dir===1?-1:1};
   (records[k]??=[]).push(rec);
  }
 }
 for(const [k,recs] of Object.entries(records)){
  const q=S.after[k],old=q.arcCuts||[],cuts=old.concat(recs);
  q.arcCuts=cuts.filter(a=>!a.bow).slice(-3).concat(cuts.filter(a=>a.bow).slice(-2));
 }
}
function legacyStep(o,S,t){
 if(S.foe&&S.shot&&S.j===o.id&&t>=S.hit&&!list(S.outcomeBy[o.id],'miss block')){
   o.bowEntry=S.after[o.id].bowEntry;o.pinAge=t-S.hit
 }
 if(o.bad&&S.arcHits?.[o.id]){
  const fresh=S.arcHits[o.id];
  if(t>=fresh[0].t){
   o.arcCuts=S.after[o.id].arcCuts;
   o.arcTime=t;o.arcFresh=fresh
  }
 }
}
// drawArrow, originally streamed by bowShot. Same palette, contour and dimensions.
function drawArrow(len,alpha=1,brush=c){
 brush.globalAlpha *= alpha;
 brush.lineCap = 'round';
 brush.strokeStyle = 'rgba(0,0,0,.55)'; brush.lineWidth = 7; brush.beginPath(); brush.moveTo(-len, 1.5); brush.lineTo(0, 1.5); brush.stroke();
 brush.strokeStyle = '#7a5530'; brush.lineWidth = 5; brush.beginPath(); brush.moveTo(-len, 0); brush.lineTo(0, 0); brush.stroke();
 brush.strokeStyle = '#c29a66'; brush.lineWidth = 1.6; brush.beginPath(); brush.moveTo(-len, -1.2); brush.lineTo(-2, -1.2); brush.stroke();
 brush.fillStyle = '#d9dce2'; brush.strokeStyle = '#34383e'; brush.lineWidth = 1.2;
 brush.beginPath(); brush.moveTo(16, 0); brush.lineTo(-4, -8); brush.lineTo(0, 0); brush.lineTo(-4, 8); brush.closePath(); brush.fill(); brush.stroke();
 brush.fillStyle = '#c93a32'; brush.strokeStyle = 'rgba(40,0,0,.7)';
 for(const s of [-1,1]){brush.beginPath();brush.moveTo(-len+4,0);brush.lineTo(-len-12,s*11);brush.lineTo(-len+22,s*2);brush.closePath();brush.fill();brush.stroke()}
}
function shaft(x,y,ang,L,depth=0,clip=false,pass=0){
 const m=clamp(L/149,.66,1.29);
 c.save();c.translate(x,y);c.rotate(ang);
 if(clip){c.beginPath();c.rect(-L-54,-36,L+54,72);if(pass)c.rect(pass,-36,1400,72);c.clip()}
 c.translate(depth,0);c.scale(m,m);c.translate(-16,0);
 drawArrow(L/m-16);c.restore()
}
function release(S,a,o,i,t){
 const d=t-S.hits[i];if(d< -14||d>=0)return;
 const man=a.key.startsWith('archerM'),draw=a.key.endsWith('_2');
 if(d< -6){
   if(draw){
    const [x,y]=point(a,...a.box.spot(.963,man?.222:.235));
    if(S.crit)gleam(x,y,.7+.23*Math.sin(t*1.25),.3,.02)
   }
   return
 }
 const [x0,y0]=point(a,...a.box.spot(.954,man?.245:.274));
 if(a.key.endsWith('_3')){
  const u=man?.834:.84,top=point(a,...a.box.spot(u,.02)),bot=point(a,...a.box.spot(u+(man?0:.012),.575));
  const mid=point(a,...a.box.spot(u+.067*Math.sin((d+6)*95/24)*Math.exp(-(d+6)*13/24),man?.245:.269));
  c.save();c.beginPath();c.moveTo(...top);c.lineTo(...mid);c.lineTo(...bot);c.strokeStyle='#24130c88';c.lineWidth=2.9;c.stroke();c.strokeStyle='#e9d2a3e0';c.lineWidth=1.25;c.stroke();c.restore()
 }
 const out=gbArrowCode(S,i,S.outcomeBy[o.id]),miss=out==='miss',def=list(out,'block partial');
 const wound=S.arcHits?.[o.id]?.find(z=>z.idx===i),goal=site(o,wound);
 const bx=goal[0]+(miss?.56:def?-.12:0)*a.dir*o.h,by=goal[1]-(miss?.28:0)*o.h;
 const u=1+d/6,p=1-u,mx=(x0+bx)*.5+13-27*rand(i+47),my=(y0+by)*.5-38;
 const x=p*p*x0+2*u*p*mx+u*u*bx,y=p*p*y0+2*u*p*my+u*u*by,ang=Math.atan2((p*(my-y0)+u*(by-my))*sat(u,0,.19),p*(mx-x0)+u*(bx-mx));
 const sz=a.h*.51;
 c.save();c.globalCompositeOperation='lighter';ray(x,y,ang+PI,sz*(S.crit?2.55:1.8),S.crit?5:2,S.crit?'#ffac477a':'#ffedcc7a',0);
 if(S.crit)dab(x,y,88,20,'#ffdd9477',ang);c.restore();shaft(x,y,ang,sz)
}
// Wounds are painted into an isolated sprite layer with source-atop. Their
// profiles are reused by all characters; no per-frame texture reads or masks.
const profiles=new Map();
function woundProfile(index,round,torn){
 const key=index*4+round*2+torn;
 if(profiles.has(key))return profiles.get(key);
 const n=round?18:24,seed=47+index*261;
 const profile=[];
 for(let j=0;j<=n;j++){
  const x=j/n,full=Math.sin(x*PI),tooth=rand(seed+j*13);
  const mid=(.098*Math.sin(x*8+index)+.069*(tooth-.5))*full;
  const width=.5*full**(round?.48:1.2)*(.78+.26*rand(seed+3+j));
  const nick=torn&&j%7===3&&full>.48?.22:0;
  profile.push([x-.5,mid,width*(.84+.27*rand(seed-j*3)+nick),width*(.8+.31*rand(seed-j*2)+.4*nick)])
 }
 function section(upper,lower,from=0,to=n){
  const p=new Path2D();
  for(let j=from;j<=to;j++){
   let [x,y,u,v]=profile[j];p.lineTo(x,y-upper*u)
  }
  for(let j=to;j>=from;j--){
   let [x,y,u,v]=profile[j];p.lineTo(x,y+lower*v)
  }
  p.closePath();return p
 }
 const flecks=new Path2D();
 for(let j=0;j<(torn?19:10);j++){
  let u=rand(seed+13*j),v=rand(seed+14*j);
  let r=.04+.116*rand(273+j+index);
  const px=(u-.5)*1.04,py=(j%2?-1:1)*(.18+v*.73),rx=r*(round?.8:.17);
  flecks.moveTo(px+rx,py);flecks.ellipse(px,py,rx,r*.81,0,0,2*PI);
  flecks.closePath()
 }
 const stains=[
  ['#4608177f',section(1.8,2.16)],['#7c0719df',flecks],
  ['#690715e2',section(1.32,1.44)],['#a3151b',section(.46,1.12)],
  ['#5d0711',section(.99,.76)],['#2d060d',section(.68,.49)],
  ['#17070d',section(.38,.22,4,n-3)],
  ['#ce2d26',section(-.76,1.01,Math.floor(n*.29),Math.ceil(n*.48))],
  ['#ed5c3d',section(-.92,1.27,Math.floor(n*.54),Math.ceil(n*.621))],
  ['#bf2620',section(1.25,-.88,Math.floor(n*.53),Math.ceil(n*.73))]
 ];
 profiles.set(key,stains);return stains
}
function seep(g,x,y,H,age,active,clock,seed,s,drops,lean){
 if(age<.5)return;
 g.save();g.translate(x,y);g.rotate(-lean);g.scale(H,H);
 for(let i=0;i<drops;i++){
  const j=seed+i*97,t=age-i*2.87;
  if(t<=0)continue;
  const wave=((clock+14*rand(j))%30)/30;
  const amt=sat(t,0,active?17:14);
  const l=(.043+.103*rand(j+1))*amt*s*(active?1.31+.33*wave:1);
  const xx=(i===0?0:i===1?-1:1)*(.012+.008*rand(j+2)),end=xx+.015*(rand(j+4)-.5);
  const w=(.0044+.0034*rand(j+13))*s;
  const shift=(rand(j+12)-.5)*.033;
  g.beginPath();g.moveTo(xx-w,.001);
  g.bezierCurveTo(xx+shift-w,.31*l,end-w*.38,.84*l,end-w*.4,l);
  g.quadraticCurveTo(end,l+w*1.8,end+w*.5,l);
  g.bezierCurveTo(end+w*.34,.84*l,xx+shift+w,.31*l,xx+w,.001);g.closePath();
  g.fillStyle='#5c0713';g.fill();
  if(l>.014){
   g.strokeStyle=active?'#dc2928':'#ac151c';g.lineWidth=w*.7;
   g.beginPath();g.moveTo(xx,.002);g.bezierCurveTo(xx+shift,.31*l,end,.84*l,end,l);g.stroke();
   g.fillStyle=active?'#e33425':'#920c18';g.beginPath();g.ellipse(end,l,w*.69,w*1.13,0,0,2*PI);g.fill()
  }
  if(active&&age>8){
   const y1=l+.173*wave*wave;
   g.save();g.globalAlpha*=1-sat(wave,.68,.98);
   g.fillStyle='#d22a22';g.beginPath();g.ellipse(end,y1,w*.69,w*(1+wave*1.2),0,0,2*PI);g.fill();g.restore()
  }
 }
 g.restore()
}
function damageOnLayer(g,o,r,H,x,y,turn,clock,fallen){
 const age=(fallen||!o.arcFresh?.includes(r))?100:o.arcTime-r.t;
 if(age<=0)return;
 const bleeding=!!(r.riven&&o.status?.bleed&&!fallen),strong=r.crit||r.tag;
 const amount=fallen?.88:1;
 const L=r.bow?(strong?.059:.038):r.leg?.083:r.dagger?(strong?.22:r.riven?.186:.096):r.spin?(strong?.33:.257):strong?(r.two?.429:r.dual?.207:.346):(r.two?.27:r.dual?.131:r.power?.237:.18);
 const T=r.bow?(strong?.039:.023):r.leg?.024:r.dagger?(strong?.045:r.riven?.037:.022):strong?(r.dual?.028:r.two?.054:.044):(r.power||r.two?.035:r.dual?.021:.026);
 const len=L*H*amount,thickness=T*H*amount;
 const side=(r.flip||1)*(r.dir||1);
 const angle=turn+(r.bow?r.angle*(r.flip||1):side*r.angle);
 const seed=r.seed??(r.idx*3+r.peer+1);
 const progress=sat(age+.67,0,r.bow?1.45:r.dagger&&strong?5.4:strong?3.72:2.64);
 g.save();g.globalAlpha*=fallen?.9:strong||bleeding||age<17?1:.87;
 if(!fallen&&(r.bow||strong||r.riven||r.dagger||r.power)){
   const bias=side*.021*H;
   seep(g,x+bias*Math.cos(angle),y+bias*Math.sin(angle),H,age,bleeding,clock,seed,
    bleeding?1.38:r.bow?.67:strong?1.06:.74,r.dual?1:bleeding||strong?3:r.riven?2:1,(o.lean||0)*(o.flip||1))
 }
 g.translate(x,y);g.rotate(angle);g.scale(side*len,thickness);
 if(progress<1){
   g.beginPath();g.rect(-.61,-1.54,1.22*progress,3.08);g.clip()
 }
 const strokes=woundProfile(seed,!!r.bow,!!(strong||r.riven||r.axe));
 for(let i=0;i<strokes.length;i++){
   if(low&&(i===1||i===8||i===9))continue;
   const [col,p]=strokes[i];g.fillStyle=col;g.fill(p)
 }
 g.restore()
}
// Hide wounds below a foreground bracer or a carried prop.
const foreground={
 bandit_guard:[.24,.20,.38,.29,.46,.235,.523,.35,.401,.42,.268,.335],
 bandit_run3:[.181,.259,.314,.38,.385,.27,.492,.376,.344,.47,.229,.408],
 bandit_run4:[.028,.26,.188,.355,.313,.281,.367,.394,.197,.422,.04,.351],
 chief_run:[0.185,0.414,0.55,0.37,0.64,0.359,0.63,0.461,0.282,0.555,0.159,0.542],
 chief_idle:[0.312,0.538,0.911,0.567,0.914,0.637,0.314,0.62],
 chief_guard:[0.221,0.422,0.35,0.545,0.554,0.505,0.547,0.659,0.348,0.671,0.216,0.506],
 chief_hurt:[0.426,0.535,0.581,0.465,0.72,0.348,0.763,0.396,0.602,0.558,0.437,0.606],
 chief_yell:[0.307,0.55,0.91,0.574,0.914,0.631,0.309,0.623],
 chief_follow:[0.536,0.404,0.592,0.416,0.484,0.739,0.376,0.774],
 bowman_aim:[.473,.251,.747,.222,.747,.279,.422,.305],
 bowman_draw:[.429,.31,.653,.253,.661,.304,.45,.352],
 bowman_ready:[.382,.362,.571,.293,.627,.353,.412,.431],
 bowman_guard:[.256,.41,.489,.33,.572,.421,.276,.47]
};
// Draw all the cuts into one small scratch area and composite over the
// sprite just once. No reads from GPU memory, no write into the world canvas.
let scratch;
function paintFigureCuts(g,o,w,h,clock=0){
 if(!o.arcCuts?.length)return;
 const H=h*(o.box?.hh&&o.h?o.h/o.box.hh:1);
 const block=foreground[o.key],spots=[];
 let left=w,top=h,right=0,bottom=0;
 for(const r of o.arcCuts){
   const spot=anchor(o,r,w,h,H),[x,y]=spot;spots.push(spot);
   const pad=H*(r.bow?.092:r.leg?.084:r.dagger?.159:r.two?.28:.232);
   const run=H*(r.riven&&o.status?.bleed ? .574 : (r.crit||r.tag ? .21 : .14));
   left=Math.min(left,x-pad);right=Math.max(right,x+pad);
   top=Math.min(top,y-pad);bottom=Math.max(bottom,y+Math.max(pad,run))
 }
 left=Math.max(0,Math.floor(left)-1);top=Math.max(0,Math.floor(top)-1);
 right=Math.min(w,Math.ceil(right)+1);bottom=Math.min(h,Math.ceil(bottom)+1);
 const tw=right-left,th=bottom-top;
 if(tw<=0||th<=0)return;
 if(!scratch)scratch=make(420,420).getContext('2d');
 const m=Math.min(1,(low?276:419)/Math.max(tw,th)),G=scratch;
 G.setTransform(1,0,0,1,0,0);G.clearRect(0,0,Math.ceil(tw*m)+1,Math.ceil(th*m)+1);
 G.save();G.setTransform(m,0,0,m,-left*m,-top*m);
 if(block){
   G.beginPath();G.rect(0,0,w,h);
   G.moveTo(w*block[0],h*block[1]);for(let j=2;j<block.length;j+=2)G.lineTo(w*block[j],h*block[j+1]);
   G.closePath();G.clip('evenodd')
 }
 for(let j=0;j<spots.length;j++){
   const [x,y,turn]=spots[j];
   damageOnLayer(G,o,o.arcCuts[j],H,x,y,turn,clock,false)
 }
 G.restore();
 g.save();g.globalCompositeOperation='source-atop';
 g.drawImage(G.canvas,0,0,tw*m,th*m,left,top,tw,th);g.restore()
}
function paintCorpseCuts(g,o,cx,cy,h,rotation=-PI/2){
 if(!o.arcCuts?.length)return;
 g.save();g.globalCompositeOperation='source-atop';
 const W=g.canvas.width,H=g.canvas.height,big=o.type==='chief',leaf=o.type==='bowman';
 const cs=Math.cos(rotation),sn=Math.sin(rotation);
 for(const r of o.arcCuts){
   // The fallen cels have bent knees and shins almost parallel to the floor.
   if(r.leg&&o.remains&&W>H){
     const rest=rotation< -1.1;
     const x=W*(rest?.838:big?.642:.686),y=H*(rest?leaf?.735:big?.668:.69:.908);
     damageOnLayer(g,o,r,h,x,y,rest?-1.52:-1.35,0,true);
     continue
   }
   const u=h*(r.leg?-.218:(r.dx||0)),v=h*(r.leg?.452:(r.dy||0)*.56);
   damageOnLayer(g,o,r,h,cx+u*cs-v*sn,cy+v*cs+u*sn,rotation,0,true)
 }
 g.restore()
}

function reticle(o,t,clock){
 const x=o.x,y=o.box.top-24,r=o.h*(.067+.18*(1-sat(t,-10,0))),p=sat(t,-10,0);
 c.save();c.translate(x,y);c.rotate(.75*(1-p)+.09*Math.cos(clock/19));c.globalAlpha*=sat(t,-11,-3)*(.76+.12*Math.sin(clock/7));
 for(let j=0;j<4;j++){
  c.rotate(PI/2);c.beginPath();c.arc(0,0,r,.22,1.35);
  c.lineWidth=r*.12;c.strokeStyle='#76120e';c.stroke();
  c.lineWidth=r*.055;c.strokeStyle='#ff8b45';c.stroke();
  ray(r*1.17,0,PI,r*.67,r*.082,'#ffc474',.12)
 }
 c.globalCompositeOperation='lighter';dab(0,0,r*.57,r*.57,'#ff6619');c.restore()
}
// A tiny per-cel occupancy mask locates the far edge of the chest. It is
// built from the original sprite, never from the battlefield framebuffer.
// Weak keys allow the mask to leave the cache with its decoded cel.
const arrowMasks=new WeakMap();
function arrowMask(im){
 let tile=arrowMasks.get(im);
 if(!tile){
  const scale=112/Math.max(im.width,im.height),w=Math.ceil(im.width*scale),h=Math.ceil(im.height*scale);
  const g=make(w,h).getContext('2d',{willReadFrequently:true});
  g.drawImage(im,0,0,w,h);
  const px=g.getImageData(0,0,w,h).data,mask=new Uint8Array(w*h);
  for(let j=0;j<mask.length;j++)mask[j]=px[j*4+3]>92;
  tile={w,h,mask,seats:new Map()};arrowMasks.set(im,tile)
 }
 return tile
}
// Keep entry wounds on opaque pixels as a target switches poses. Resolve
// once per sprite and anchor, sharing the tiny alpha mask with exit tests.
function seat(im,u,v){
 const {w,h,mask,seats}=arrowMask(im),xx=Math.floor(u*w),yy=Math.floor(v*h),id=yy*w+xx;
 const inside=(x,y)=>x>=2&&y>=2&&x<w-2&&y<h-2&&mask[y*w+x]&&mask[y*w+x-2]&&mask[y*w+x+2]&&mask[(y-2)*w+x]&&mask[(y+2)*w+x];
 if(inside(xx,yy))return [u,v];
 if(seats.has(id))return seats.get(id);
 let best=Infinity,spot=[u,v];
 for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++){
   const d=(x-xx)**2+(y-yy)**2;
   if(d<best&&inside(x,y)){best=d;spot=[(x+.5)/w,(y+.5)/h]}
 }
 seats.set(id,spot);return spot
}
function heroEntry(o){
 const b=o.box,[x,y]=b.chest;
 const [u,v]=seat(b.im,b.u+(x-o.x)*o.flip/b.ww,(y-b.top)/b.hh);
 return point(o,...b.spot(u,v))
}
function exitOfShaft(o,r,angle,sign){
 const b=o.box,{w,h,mask}=arrowMask(b.im),[x,y]=anchor(o,r,b.ww,b.hh,o.h);
 const cs=Math.cos(o.lean),sn=Math.sin(o.lean),u=sign*Math.cos(angle),v=Math.sin(angle);
 const vx=(u*cs+v*sn)*o.flip,vy=v*cs-u*sn;
 let edge=0,empty=0;
 const stride=Math.max(1,Math.min(b.ww/w,b.hh/h)*.67);
 for(let dist=0;dist<=r.len;dist+=stride){
   const ix=Math.floor((x+vx*dist)*w/b.ww),iy=Math.floor((y+vy*dist)*h/b.hh);
   if(ix>=0&&ix<w&&iy>=0&&iy<h&&mask[iy*w+ix]){edge=dist;empty=0}
   else if(++empty>=3)break
 }
 return Math.max(stride,edge-stride*.6)
}
function shaftAt(r,d,x,y,sign,h,turn=0,owner=null){
 const a=r.angle+turn+Math.sin(d*43/24)*(r.crit?.018:.035)*Math.exp(-d*6/24);
 const through=owner&&r.crit,finish=r.tag&&r.crit;
 const pass=through?exitOfShaft(owner,r,a,sign):0;
 // A normal hit buries the entire head. On a critical hit only the tip
 // clears the far silhouette. Foreshorten the visible tail on thin targets.
 const size=clamp(r.len/149,.66,1.29),p=sat(d,0,through?3.12:4.2);
 const target=through?Math.min(pass+17*size,r.len*.85):r.len*.39;
 const span=through&&!finish?lerp(r.len,Math.min(r.len,target+r.len*.29),p):r.len;
 let depth=lerp(21*size,target,p);
 if(finish)depth+=Math.max(0,d-1.65)*r.len*.50;
 if(finish&&d>=13)return;
 c.save();c.translate(x,y);c.scale(sign,1);
 if(finish)c.globalAlpha*=1-sat(d,7,13);
 else if(r.tag)c.globalAlpha*=owner?.fallAlpha??1;
 shaft(0,0,a,span,depth,true,pass);
 if(through&&depth>pass+4){
   c.rotate(a);
   const s=clamp(span/149,.66,1.29);
   c.globalAlpha*=sat(depth-pass,4,14);
   c.fillStyle='#6d1518';c.beginPath();c.moveTo(depth-.8,0);
   c.lineTo(depth-14*s,5.25*s);c.lineTo(depth-11*s,.3*s);c.closePath();c.fill();
   c.strokeStyle='#ffefcd';c.lineWidth=1.2*s;c.beginPath();c.moveTo(depth-3*s,-1*s);c.lineTo(depth-15*s,-5.7*s);c.stroke()
 }
 c.restore()
}
// Only the shaft and targeting marker may extend outside the silhouette.
function legacyWounds(o,clock,alpha){
 if(!o.bad||o.opacity<=.14)return;
 if(o.status.mark&&!visibleHud)reticle(o,12,clock);
 if(!o.arcCuts?.length)return;
 for(let r of o.arcCuts){
  if(!r.bow||r.tag)continue;
  const d=o.arcFresh?.includes(r)?o.arcTime-r.t:90;
  if(d<0)continue;
  const [x,y]=site(o,r),sign=r.flip===o.flip?1:-1;
  c.save();c.globalAlpha*=o.opacity;
  const pose=(landmarks[o.key]?.[4]||0)-(landmarks[o.type+'_idle']?.[4]||0);
  const turn=(pose*(r.flip||1)+(o.lean||0)*sign)*sat(d,0,6);
  shaftAt(r,d,x,y,sign,o.h,turn,o);c.restore()
 }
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
function strikeFX(S,a,o,r,t){
 const d=t-r.t;
 if(d< -4||d>26)return;
 const heavy=r.crit||r.two||r.power,h=o.h;
 const [x,y]=site(o,r);
 if(r.bow&&r.tag&&d>=0&&(r.crit||d<16))shaftAt(r,d,x,y,r.flip===o.flip?1:-1,h,0,o);
 if(!r.bow)meleeTrail(S,a,o,r,d,x,y);
 if(d<0)return;
 const z=1-sat(d,1,heavy?9:6);
 const rot=r.bow?r.angle:r.dagger?r.dir===1?.1:PI-.1:r.spin?0:r.dir>0?r.angle:PI-r.angle;
 if(z>0){
  const s=(r.crit?1.03:r.power?.85:.61)*h/290;
  gleam(x,y,z,s,rot);
  if(heavy){
   c.save();c.globalAlpha=z;c.globalCompositeOperation='lighter';
   dab(x,y,100*s,76*s,'#ff592dd5',rot);
   c.strokeStyle='#ffdd937e';c.lineWidth=3*z;c.beginPath();
   c.arc(x,y,s*(9+106*out(d/10)),0,PI*2);c.stroke();c.restore()
  }
 }
 sparks(x,y,d,rot,(heavy?.56:.35)*h/285,low?9:heavy?25:13);
}
function shout(a,d){
 const [x,y]=point(a,...a.box.eye),rad=W*.7;
 c.save();c.translate(x,y+a.h*.058);c.globalCompositeOperation='lighter';c.strokeStyle='#eb2d1e';
 for(let i=0;i<3;i++){
  let t=(d-4.08*i)/26.4;if(t<0||t>1)continue;
  const r=25+rad*out(t);c.beginPath();
  for(let k=0;k<=90;k++){
   const an=k/90*PI*2,rr=r+5*Math.sin(an*11+t*25+i);
   c.lineTo(Math.cos(an)*rr,Math.sin(an)*rr)
  }
  for(let [w,b] of [[40*(1-t)+6,.22],[12*(1-t)+3,.45],[2.5,.95]]){
   c.globalAlpha=(1-t)*b;c.lineWidth=w;c.stroke()
  }
 }
 const age=d/24;
 if(age>0&&age<.7){
  for(let j=0;j<(low?19:40);j++){
   const ang=2*PI*rand(77+j),z=age/(.4+rand(73+j)*.3),s=30+(500+rand(j)*400)*(1-Math.exp(-1.2*age))/1.2;
   if(z>=1)continue;
   c.globalAlpha=1-z;ray(Math.cos(ang)*s,Math.sin(ang)*s,ang,23,1.5+rand(j+9)*1.5,'#ff5431')
  }
 }
 c.restore()
}
function guard(o,d){
 const male=o.key==='warBrace',pos=point(o,...o.box.spot(male?.866:.924,male?.322:.425));
 const [x,y]=pos,s=o.h*.51,age=d/24;
 const flash=range(d,-5,0,4,13);
 c.save();c.globalCompositeOperation='lighter';
 if(d>=0&&d<9.12){
  c.globalAlpha=1-d/9.12;c.strokeStyle='#96d2ff';c.lineWidth=4*(1-d/9.12)+.5;c.beginPath();c.arc(x,y,s*out(d/9.12),0,2*PI);c.stroke()
 }
 if(flash>0){
  c.globalAlpha=.7*flash;dab(x,y,s*.68,s*.85,'#78beff');
  const f=clamp(age/.5)-.5;gleam(x+f*s*.28*o.dir,y+f*s,flash,.58,-.39)
 }
 c.restore()
}
function orbit(S,a,units,t){
 const h=a.h,g=S.grip,dual=g==='dual',q=t-S.hit;
 const z=range(q,-16,-6,16,28);
 if(z<.01)return;
 let midX=a.x,midY=a.y-h*.59;
 const spokes=S.group.map((v,j)=>{const b=units[v],p=site(b);return[S.hits[j],p[0]-midX,p[1]-midY]});
 let rx=Math.max(h*.66,...spokes.map(p=>Math.abs(p[1]))),ry=Math.max(h*.382,...spokes.map(p=>Math.abs(p[2])));
 let seq=spokes.map(([f,x,y])=>[f,Math.atan2(y/ry,x/rx)]);
 for(let i=1;i<seq.length;i++)while(seq[i][1]<seq[i-1][1])seq[i][1]+=2*PI;
 seq.unshift([seq[0][0]-12,seq[0][1]-2.7]);seq.push([seq.at(-1)[0]+12,seq.at(-1)[1]+2.7]);
 const ang=curve(seq,t);
 c.save();c.translate(midX,midY);c.scale(1,ry/rx);c.globalCompositeOperation='lighter';c.globalAlpha=.35*z;
 for(let j=0;j<(dual?2:1);j++)for(let k=0;k<3;k++){
  c.strokeStyle=k===0?'#ffdb91':'#e7f1ff';c.lineWidth=(9-k*2)*h/230*(g==='two'?1.28:1);
  c.beginPath();c.arc(0,0,rx-k*3,ang+j*PI-1.5-k*.2,ang+j*PI);c.stroke()
 }
 c.restore()
}
function legacyPhysical(S,units,t,clock){
 if(S.foe||t<0)return false;
 const a=units[S.i],b=units[S.j],d=t-S.hit;
 if(S.id==='guard'){guard(a,d);return true}
 if(S.id==='aggro'){shout(a,d);return true}
 if(S.id==='mark'){
  if(d<0&&d>=-11)reticle(b,d,clock);
  if(d>=0&&d<12)gleam(b.x,b.box.top-24,1-sat(d,0,12),.45,-.4);
  return true
 }
 if(!weapon(S))return false;
 if(S.melee&&d<16&&d> -3)dust(a.x,a.y,d+3,-a.dir,.4);
 if(S.spin)orbit(S,a,units,t);
 for(let [j,k] of S.hits.entries()){
  const o=units[S.group[j]||S.j];
  if(!o)continue;
  if(S.shot)release(S,a,o,j,t);
  const outcome=gbArrowCode(S,j,S.outcomeBy[o.id]);
  if(list(outcome,'miss partial block')){
   impact(S,o,t,k,j);
   if(S.shot&&outcome==='block'){
    let dt=(t-k)/24;
    if(dt>=0&&dt<.58){
     const [x,y]=site(o),dir=a.dir;
     c.save();c.globalAlpha=1-sat(dt,.38,.58);
     shaft(x-dir*(o.h*.12+150*dt),y-235*dt+190*dt*dt,(dir>0?0:PI)-dir*(sat(dt,0,.12)*.72+dt*.7),a.h*.49);c.restore()
    }
   }
  }
 }
 for(let [k,recs] of Object.entries(S.arcHits||{}))for(let r of recs)strikeFX(S,a,units[k],r,t);
 return true
}
return{legacyPhysical,legacyRemember,legacyStep,legacyWounds,paintFigureCuts,paintCorpseCuts,heroEntry}
})();

// HF40.2 / streamer.html. The renderer uses the fixed action clock and the selected fighter's cel.
// The same cast can be scrubbed, replayed or viewed from the TV panorama without particle lifetimes drifting.
const [oldPrayer,prayerExtras]=(()=>{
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
 if(side==='left'&&casterGear[a.id].weapon==='none'){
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
 const start=focusTip(unitAt(S.before,S.i,S,release,0));
 const victim=S.before[S.j],end=unitAt(S.before,S.j,S,-1,0).box.chest;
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
  if(casterGear[a.id].weapon==='none')palmEnergy(hand('left'),0);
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
function prayerExtras(o,t,alpha){
 if(!o.status||(!o.status.bless&&!o.status.wisdom))return;
 ctx=c;const [x,y]=o.box.chest,r=o.h*.18,both=o.status.bless&&o.status.wisdom;
 for(const side of [-1,1]){
  if(!(side<0?o.status.bless:o.status.wisdom))continue;
  const col=side<0?[247,57,41]:[44,144,255],cx=x+(both?side*r*.51:0),strength=alpha*o.opacity;
  halo(cx,y,r*1.45,col,(.55+.11*Math.sin(t*.11+side))*strength);
  for(let i=0;i<(low?4:9);i++){
   const p=(t*.013+rnd(i+36))%1,dx=(both?side:Math.sign(Math.cos(i)))*r*(.15+rnd(i+2)*.79);
   holyMote(cx+dx*.72,y+(1-p*2)*r,r*(.021+.017*rnd(i+21)),side<0?'#ff747c':'#83bdff',strength*Math.sin(PI*p)*.95)
  }
 }
}
return [oldPrayer,prayerExtras];
})();

// Keyed to the same 24 fps playhead as the painted cels. These cues are decoded
// on demand, so there are no per-frame audio nodes or timers on the streamer.
function newScore(S,E){
 if(S.r==='bard'||S.foe)return;
 if(isPotion(S.id)){E.push([S.cast+17,'tone_glint',.65],[S.cast+32,S.id==='potionhp'?'tone_heal':'tone_crystal',.44]);return}
 const {id,hit:h,cast:a,crit,lethal}=S;
 const add=(t,k,v)=>E.push([a+Math.max(0,t),'tone_'+k,v]);
 const tune=(k,g)=>{for(const e of E)if(e[1]===k)e[2]*=g};
 const remove=keys=>{for(let j=E.length-1;j>=0;j--)if(list(E[j][1],keys))E.splice(j,1)};
 const result=n=>gbArrowCode(S,n,S.outcomeBy[S.group[n]]||S.outcome);
 const contact=n=>result(n)==='hit';
 const release=S.meta.release??h-7.2;
 if(list(id,'fireball firecrit arcana firebolt icebolt embers')){
   remove('fire burst ice');
   if(id==='icebolt'){
     add(release-5,'crystal',1.08);
     if(contact(0))add(h,'frost',crit?1.14:.95)
   }else if(id==='embers'){
     if(contact(0))add(h-2,'embers',1.03)
   }else{
     const small=id==='firebolt';
     if(!small)add(release-22,'ignite',crit?1:.82);
     if(id==='arcana')add(release-31,'cast',.9);
     if(small)add(release-7,'cast',.62);
     add(release-.6,'roar',small?.58:.94);
     if(contact(0)){
       add(h,'bloom',small?.55:crit?1.08:.86);
       if(crit&&!small||lethal)add(h+3,'embers',.72);
       if(crit&&lethal&&!small)add(h+1,'roar',.81)
     }
   }
 }else if(list(id,'spark light lightcrit prieststaff priestcrit bolt boltcrit magwand magwandcrit faith')){
   remove('ward hit heavy');
   add(release-9,'cast',.79);
   add(release,'bolt',S.r==='mage'?.96:.73);
   if(contact(0)){
     add(h,'glint',crit?1.07:.92);
     if(id==='faith')add(h+9,'seal',.72)
   }
 }else if(list(id,'armor wisdom heal royal revive meditate mana')){
   remove('ward');
   const beam=list(id,'heal royal revive'),mana=list(id,'mana meditate');
   if(mana){
     add(h-16,'cast',.96);add(h-7,'prayer',.62)
   }else{
     add(h-25,'prayer',beam?.66:.98);
     if(beam)add(h-9,'cast',.66)
   }
   if(S.outcome==='miss'){E.push([a+h,'miss',.62]);return}
   if(id==='revive')add(h-1,'dawn',.98);
   if(list(id,'heal royal'))add(h,'heal',id==='royal'?1.18:1);
   if(id==='royal')add(h+3,'glint',.46);
   if(id==='armor')add(h,'seal',1.1);
   if(id==='wisdom'){add(h,'glint',.83);add(h+2,'crystal',.63)}
   return
 }else if(S.shot){
   remove('arrow');
   for(let n=0;n<S.hits.length;n++){
     const t=S.hits[n];add(t-5.5,'flight',.84);
     if(contact(n))add(t,'shaft',crit?1.12:.96)
   }
 }else if(S.melee||S.spin){
   if(S.spin)tune('whirl',1.17);
   else if(S.shadow||S.r==='rogue'){
     tune('hit',.41);tune('heavy',.48);
     if(contact(0))add(h,'pierce',crit?.93:.75)
   }else{
     tune('swipe',.56);add(h-3,'blade',crit||lethal||id==='power'?.97:.74);
     if(S.weapon==='axe'||S.grip==='two'){
       tune('hit',.53);tune('heavy',.54);
       if(contact(0))add(h,'cleave',.88)
     }
   }
   if(crit)tune('heavy',.71);
   if(S.bladeFinish&&S.r!=='rogue')add(S.lastHit+.6,'pierce',.78)
 }
 if(S.aid)return;
 if(crit){
   const n=S.hits.findIndex((t,i)=>contact(i));
   if(n>=0&&!list(id,'fireball firecrit arcana firebolt icebolt embers')){
     const t=lethal?S.lastHit:S.hits[n];
     add(t+.3,'weight',S.spin?.58:S.melee?.76:.91)
   }
 }
 if(lethal)add(S.lastHit+22,'fall',.8)
}


// One rigid asset. The body has its old dimensions so that wounds, arrows and
// status masks stay in cel coordinates. Clipping paths are built at decode.
const chiefClub = (()=>{
 const rig={"chief_idle":{"grip":[508,296.5],"front":[274,294],"remove":[[0,230,242,230,244,273,244,280,249,285,256,289,253,299,248,308,250,314,247,321,180,362,0,355],[542,278,681,261,691,303,691,383,630,383,615,328,540,314,538,308,538,297]],"hands":[[264,251,301,259,301,270,299,277,280,277,269,278,267,283,266,287,262,288,256,288,248,285,244,281,245,274,248,267,256,263],[249,307,253,301,257,289,265,288,269,281,272,280,277,281,279,283,283,281,287,282,289,285,293,284,296,286,299,292,300,299,296,310,292,314,286,315,282,317,275,317,272,316,268,318,263,318,261,316,257,318,252,317,249,313],[493,265,512,263,545,272,538,289,533,299,529,310,525,315,521,315,516,317,511,317,507,316,501,318,495,316,490,317,484,315,482,310,486,284,482,284,481,281,487,276]]},"chief_yell":{"grip":[488,311],"front":[270,308.5],"remove":[[0,249,230,249,240,288,240,296,246,300,252,303,249,317,244,324,246,329,245,335,172,371,0,367],[521,288,671,267,683,320,683,390,634,390,622,345,522,328,517,322,517,305]],"hands":[[258,268,294,273,298,283,295,292,273,292,265,293,264,298,262,301,257,303,250,301,242,297,240,294,241,286,245,281,251,277],[244,324,249,317,252,303,260,303,265,296,269,294,274,296,279,295,284,298,288,297,292,300,295,308,295,317,292,325,287,328,282,328,277,331,272,330,268,332,262,332,258,330,253,332,248,330],[469,286,482,279,519,289,515,303,512,317,509,324,505,327,500,327,495,329,489,328,483,330,477,328,473,329,467,328,463,324,464,299,460,297,459,295,465,289]]},"chief_run":{"grip":[178,230],"front":[342,203],"remove":[[367,190,370,186,585,120,650,110,650,251,396,229,368,220,365,216,369,211,369,202],[46,242,80,234,106,230,116,228,131,229,142,230,151,233,157,239,161,244,144,248,122,254,111,261,94,291,53,289]],"hands":[[312,178,343,164,364,170,370,201,369,215,364,219,359,219,356,224,351,226,344,225,339,228,333,227,328,229,324,226,322,222,322,214,318,200,312,192],[134,193,158,189,169,205,179,205,192,209,201,211,207,223,209,232,206,242,201,246,197,243,192,249,187,248,182,250,175,250,168,253,162,249,154,236,145,230,132,222]]},"chief_wind":{"grip":[258,24],"front":[293,34],"remove":[[311,0,631,0,631,189,430,114,370,86,354,80,333,60,323,55,318,53,314,34,319,23],[159,2,262,0,270,14,267,33,252,30,231,36,217,44,203,46,183,57,159,59]],"hands":[[271,51,268,45,273,32,274,23,268,19,261,16,264,11,277,8,284,10,291,8,304,11,311,16,316,21,317,34,315,42,328,63,341,79,305,91,289,89,281,69]]},"chief_strike":{"grip":[361,157],"front":[278,154],"remove":[[0,77,202,97,266,128,263,140,260,148,260,155,256,164,256,173,266,185,0,219],[376,170,405,163,425,157,444,156,465,157,476,182,463,211,447,214,409,212,357,184],[296,151,339,148,343,173,341,180,297,181]],"hands":[[268,126,286,118,300,118,313,127,311,142,304,145,288,144,277,144,272,152,271,158,267,161,261,158,260,145],[256,170,260,159,266,162,272,154,274,151,278,150,282,153,286,152,290,155,295,155,298,159,298,168,294,174,290,175,286,177,281,176,277,178,270,176,266,177,260,174],[349,133,374,127,401,111,428,112,436,154,410,163,385,163,381,171,375,176,369,175,364,178,358,176,353,177,347,175,342,175,339,170,340,157,345,145,337,145,340,140]]},"chief_follow":{"grip":[386,272],"front":[316,286],"remove":[[0,295,168,287,255,271,280,273,289,275,291,286,296,299,288,306,262,317,238,326,199,343,182,388,89,400,0,400],[398,286,413,257,419,249,425,241,452,242,455,332,408,334]],"hands":[[293,243,318,237,338,254,344,267,331,271,319,276,309,278,306,284,309,289,304,293,299,292,291,285,289,276,291,266],[294,304,298,292,305,293,310,282,316,280,319,282,324,277,331,280,336,278,341,289,339,297,334,303,329,306,322,308,316,310,312,309,304,312,296,308],[380,219,424,244,413,262,411,273,405,280,399,280,396,285,390,286,386,290,379,290,372,293,367,291,368,282,365,270,365,266,356,266,353,262,358,255,369,243]]},"chief_guard":{"grip":[155,299],"front":[125,236],"remove":[[0,0,142,0,154,110,125,198,130,209,126,215,110,225,100,229,64,204,0,83],[191,389,187,381,202,380,208,379,218,384,240,414,235,464,188,454]],"hands":[[101,230,106,221,118,212,126,210,130,213,133,219,138,221,139,226,143,228,144,234,147,237,148,245,142,248,132,255,127,263,124,264,116,259,109,250],[130,209,134,205,141,207,145,211,148,220,147,233,141,222,132,217],[133,295,139,286,150,279,163,273,170,275,187,283,215,280,239,326,187,325,174,323,165,323,156,326,151,324,148,320,144,319,141,313,137,311,132,305]]},"chief_hurt":{"grip":[319,261],"front":[242,277],"remove":[[0,296,203,258,215,265,220,273,226,280,225,293,213,297,186,312,159,332,111,369,0,380]],"hands":[[218,266,220,256,228,246,236,233,269,242,264,260,249,264,237,266,241,273,239,278,234,280,226,276,220,272],[225,294,227,278,234,280,240,275,241,268,247,265,251,267,254,265,258,266,263,267,266,275,267,283,263,289,256,291,252,294,246,295,240,297,235,295,230,298],[301,242,311,234,324,214,354,212,365,237,346,254,343,263,338,268,332,269,328,274,320,274,315,277,307,275,303,276,298,273,298,262,300,252,294,253,292,251]]}};
 // Same point on the leather wrap in all poses, including idle after a hit.
 const bodyLength=1.12, cap=496, center=49, socket=399;
 for(const q of Object.values(rig))q.socket=socket;
 function mask(polygons){
   const path=new Path2D();
   for(const row of polygons){
     path.moveTo(row[0],row[1]);
     for(let i=2;i<row.length;i+=2)path.lineTo(row[i],row[i+1]);
     path.closePath()
   }
   return path
 }
 function body(id,src){
   const q=rig[id];if(!q)return src;
   const surface=make(src.width,src.height),g=surface.getContext('2d');
   g.drawImage(src,0,0);
   if(id==='chief_guard'){
     // Remove the old pommel over the knee before attaching the new club.
     // These folds come from the same leg, just left of the painted handle.
     g.save();
     g.clip(mask([[158,329,165,321,179,324,188,328,200,352,212,365,212,382,199,387,181,386,178,374,172,358]]));
     g.drawImage(src,128,337,37,49,157,321,57,66);
     g.restore()
   }
   if(id==='chief_hurt'){
     // A leather strap crosses the trousers only in this pose. Continue
     // the adjacent cloth under the actual, gravity-aligned wrist loop.
     g.save();
     g.clip(mask([[359,261,373,261,380,287,379,320,361,318,359,312,349,308,350,289,359,273]]));
     g.drawImage(src,381,281,32,39,349,259,32,62);
     g.restore()
   }
   g.globalCompositeOperation='destination-out';
   for(const poly of q.remove)g.fill(mask([poly]));
   // Individual subpaths can overlap at the thumb. All are winding-normalized.
   q.clip??=mask(q.hands);
   return surface
 }
 function bind(o,b){
   const q=rig[o.key];
   if(!q||o.type!=='chief')return;
   const [x,y]=q.grip,[x2,y2]=q.front;
   const unit=b.hh/b.im.height,dx=x2-x,dy=y2-y,n=Math.hypot(dx,dy);
   const k=o.h*bodyLength/cap;
   const axis=Math.atan2(dy,dx)+PI*.5;
   // Calibrated to the centres of both closed palms. The overhead cel
   // has overlapping hands. Give the rim enough room for the stroke down.
   let theta=o.key==='chief_guard'&&o.clubAim?-.285:
             o.key==='chief_wind'&&o.clubAim?1.586:axis;
   const rearX=x*unit-b.ww*b.u,rearY=y*unit+b.top-o.y+o.lift;
   const pivot=n*unit*.5;
   if(o.key==='chief_strike'&&o.clubAim){
     // Choose the line of impact once for this cel. The shaft stays inside
     // the palms, even for a high critical blow or a crouching target.
     const relX=rearX+pivot*Math.sin(axis),relY=rearY-pivot*Math.cos(axis);
     const angle=Math.atan2(o.clubAim.y+relY,Math.max(.38*o.h,o.clubAim.x+relX));
     theta=-PI*.5+clamp(angle,-.08,.256)
   }
   const ox=rearX+pivot*(Math.sin(axis)-Math.sin(theta)),
         oy=rearY-pivot*(Math.cos(axis)-Math.cos(theta));
   const ex=ox+Math.sin(theta)*k*socket,ey=oy-Math.cos(theta)*k*socket;
   b.club={q,k,unit,ox,oy,theta};
   b.tip=turnSpot(o,[o.x+ex*o.flip,o.y-o.lift+ey])
 }
 function draw(o,b){
   const im=art.faceted_club;
   if(!b.club||!im)return;
   const {q,k,unit,ox,oy,theta}=b.club;
   c.save();
   c.translate(ox,oy);c.rotate(theta);c.scale(k,k);
   c.translate(0,cap-q.socket);
   c.save();c.rotate(-theta-.41);
   c.drawImage(im,0,499,im.width,im.height-499,-45,-4,im.width,im.height-499);
   c.restore();
   c.drawImage(im,0,0,im.width,cap,-center,-cap,im.width,cap);
   c.restore();
   c.save();c.translate(-b.ww*b.u,b.top-o.y+o.lift);
   c.scale(unit,unit);c.clip(q.clip);c.drawImage(b.im,0,0);c.restore()
 }
 // Composite the fingers, shaft and body at full opacity BEFORE fading
 // a spectator. Otherwise those three overlapping layers brighten in pulses.
 // Keep only one transparent surface, shared by all eight chief poses.
 let group=null,prior=null;
 function fade(o,b){
   const {ox,oy,k,theta}=b.club,rx=ox+k*socket*Math.sin(theta),ry=oy-k*socket*Math.cos(theta);
   const left=-b.ww*b.u,top=b.top-o.y+o.lift,margin=k*186;
   const x=Math.floor(Math.min(left,ox-margin,rx-50*k)-2);
   const y=Math.floor(Math.min(top,oy-margin,ry-50*k)-2);
   const w=Math.ceil(Math.max(left+b.ww,ox+margin,rx+50*k)-x+2);
   const h=Math.ceil(Math.max(top+b.hh,oy+margin,ry+50*k)-y+2);
   const clean=!o.falling&&!o.coal&&!o.brand&&!o.scorched&&!o.arcCuts?.length&&!o.status.fire&&!o.status.ice;
   const scale=low?1:1.5;
   const ww=Math.ceil(w*scale),hh=Math.ceil(h*scale);
   if(!group||group.width<ww||group.height<hh){
     group=make(Math.max(ww,group?.width||0),Math.max(hh,group?.height||0));
     prior=null
   }
   const key=clean?[o.key,o.h,o.scale,ox,oy,theta,b.u,ww,hh,scale].join(':'):null;
   if(!key||key!==prior){
     const main=c;
     try{
       c=group.getContext('2d');c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,ww,hh);
       c.scale(ww/w,hh/h);c.translate(-x,-y);
       paintFigure(o,b);draw(o,b);prior=key
     }finally{c=main}
   }
   c.drawImage(group,0,0,ww,hh,x,y,w,h)
 }
 return {body,bind,draw,fade}
})();
// Per-cel registration of the leading boot relative to the standing pose.
// Board coordinates, shadow, size and contact slots stay unchanged.
const attackFoot={chief_wind:.103,chief_guard:-.034,chief_strike:.084,chief_follow:.057,
                  bandit_wind:.049,bandit_guard:-.005,bandit_strike:.159,bandit_follow:-.004};
function coords(o){
 const im=art[o.key],m=sk[o.key];
 if(!im||!m)throw Error('Нет позы '+o.key);
 const {hh,ww,down}=figureMetrics(o,im,m),top=o.y-o.lift+down-hh;
 const anchor=m[0]-(o.bootOffset||0)*o.h/ww;
 const spot=(u,v)=>[o.x+(u-anchor)*ww*o.flip,top+hh*v];
 const box={im,hh,ww,u:anchor,top,spot,tip:spot(m[2],m[3]),eye:spot(m[5]??.58,m[6]??.093),chest:spot(m[0]+(o.bad?-.026:.04),.365)};
 if(o.type==='rogue')box.chest=spot(.581,.369);
 if(o.onFloor)box.chest=spot(.263,.533);
 if(o.type==='chief')chiefClub.bind(o,box);
 if(o.bad){
  const target=poseMarks(o.key);
  box.chest=spot(...target.chest)
 }
 return box
}
function travel(v,t){return lerp(v[0],v[1],t)}
function point(S,k,t){
 const a=S.before[k],b=S.after[k],main=k===S.i,other=k===S.j,dx=b.x-a.x,dy=b.y-a.y;
 let u=0,span=Math.hypot(dx,dy);
 if(S.pass&&other&&S.follow){
   const stop=S.follow.before[k];let progress=passingTrack(S,t);
   return {x:lerp(a.x,stop.x,progress),y:lerp(a.y,stop.y,progress),u:progress,moving:progress>0&&progress<1,span:Math.hypot(a.x-stop.x,a.y-stop.y)}
 }
 if(S.shadow&&other&&span>.001){
  const p=sat(shadowOffset(S,t),-26,-9);
  return {x:a.x+dx*p,y:a.y+dy*p,u:p,moving:false,span}
 }
 if(S.spin&&!main&&S.group.includes(k)&&S.zoom){
  const p=range(t,-5,14,S.n-25,S.n-5);
  return {x:a.x,y:a.y+spinApproach(S,a)*p,u:0,moving:false,span:0}
 }
 if(span<.001)return {x:a.x,y:a.y,u,moving:false,span};
 if(S.pass&&other){
   u=passingTrack(S,t)
 }else if(S.shadow&&main)u=sat(shadowOffset(S,t),-18,-12);
 else if(S.id==='retreat')u=sat(t,S.hit-10,S.hit+12);
 else if(S.melee&&main){
  const early=S.charge&&(S.foe||S.r==='rogue')?S.charge.extra:0;
  const plant=S.id==='punch'&&(a.type==='chief'||a.type==='bandit');
  u=sat(t,a.bad?0:5,Math.max(11,S.hit-early-(plant?14:a.bad?12:8)))
 }
 if(!main&&!other&&span>0){
    if(S.pass&&S.evade&&S.follow)return {x:a.x,y:a.y,u:0,span:0,moving:false};
    const p=sat(t,0,Math.max(10,S.hit-6));
    return {x:a.x+dx*p,y:a.y+dy*p,u:p,moving:false,span}
 }
 const running=u>0&&u<1&&span>30;
 return {x:a.x+dx*u,y:a.y+dy*u,u,moving:running,span}
}
function breathe(o,k,clock,gain){
 if(low||!gain||o.status.ice)return;
 const beat=clock*(.075+(k.charCodeAt(k.length-1)%6)*.002)+rand(ids.indexOf(k)*32+5)*6.28;
 o.lean+=Math.sin(beat)*.006*gain;
 if(o.type!=='chief')o.scale*=1+.0041*Math.sin(beat+.4)*gain
}
function warriorCell(a,key){
 if(heroes[a.id]==='warriorM1')return key;
 const i=({warBrace:5,warShield:5,warPartial:5,warReel:8,warKnee:9,warFlinch:8,warDuck:5,warRoar:8,blade00:0,blade01:1,blade02:1,blade03:1})[key]??0;
 return i?heroes[a.id]+'_'+i:heroes[a.id]
}
// Local sockets for the painted cels. Anchor, height, contact point, eye, ribcage.
// The two standing wolves share a nominal height, rank scales it exactly once.
const animalCels={
 direwolf_idle:[0.448,1,0.072,0.59,0.113,0.468,0.377,0.455],
 direwolf_coil:[0.47,0.79,0.125,0.828,0.168,0.676,0.367,0.56],
 direwolf_run1:[0.45,0.8,0.052,0.5,0.105,0.399,0.366,0.477],
 direwolf_run2:[0.45,0.67,0.086,0.49,0.113,0.383,0.34,0.413],
 direwolf_strike:[0.445,0.77,0.079,0.45,0.127,0.264,0.36,0.4],
 direwolf_down:[0.45,0.49,0.041,0.9,0.11,0.65,0.38,0.58],
 direwolf_alert:[0.443,1.01,0.057,0.29,0.107,0.187,0.343,0.395],
 direwolf_brake:[0.472,0.71,0.182,0.89,0.226,0.756,0.39,0.6],
 direwolf_breath:[0.454,1.07,0.042,0.107,0.125,0.061,0.298,0.373],
 direwolf_clamp:[0.459,0.87,0.087,0.532,0.111,0.427,0.365,0.489],
 direwolf_dive:[0.455,1.05,0.155,0.748,0.159,0.595,0.37,0.491],
 direwolf_fall:[0.458,0.822,0.053,0.435,0.082,0.334,0.336,0.53],
 direwolf_follow:[0.433,0.89,0.058,0.56,0.126,0.446,0.329,0.433],
 direwolf_howl:[0.427,1.215,0.056,0.112,0.173,0.103,0.309,0.505],
 direwolf_hurt:[0.467,0.964,0.273,0.117,0.338,0.093,0.412,0.361],
 direwolf_leap:[0.438,1.038,0.153,0.174,0.206,0.127,0.394,0.356],
 direwolf_maul:[0.452,0.888,0.208,0.961,0.203,0.813,0.4,0.541],
 direwolf_pin:[0.464,0.95,0.211,0.773,0.223,0.617,0.424,0.431],
 direwolf_run3:[0.468,0.853,0.08,0.34,0.124,0.25,0.356,0.358],
 direwolf_run4:[0.437,0.849,0.055,0.472,0.094,0.369,0.394,0.397],
 direwolf_snap:[0.45,0.862,0.097,0.555,0.101,0.402,0.34,0.468],
 direwolf_wind:[0.449,0.992,0.077,0.219,0.143,0.104,0.356,0.424],
 wolf_idle:[0.435,1,0.061,0.598,0.107,0.474,0.378,0.428],
 wolf_coil:[0.428,0.825,0.131,0.85,0.178,0.715,0.369,0.496],
 wolf_run1:[0.435,0.77,0.064,0.475,0.11,0.354,0.373,0.4],
 wolf_run2:[0.427,0.7,0.12,0.475,0.136,0.383,0.351,0.399],
 wolf_strike:[0.43,0.76,0.05,0.344,0.12,0.215,0.369,0.408],
 wolf_down:[0.45,0.56,0.052,0.9,0.11,0.65,0.38,0.58],
 wolf_alert:[0.438,0.993,0.062,0.307,0.119,0.224,0.355,0.398],
 wolf_brake:[0.478,0.793,0.194,0.916,0.245,0.821,0.39,0.626],
 wolf_clamp:[0.456,0.889,0.102,0.712,0.139,0.583,0.365,0.536],
 wolf_fall:[0.452,0.81,0.056,0.324,0.102,0.238,0.329,0.53],
 wolf_follow:[0.433,0.988,0.108,0.393,0.17,0.299,0.338,0.404],
 wolf_hurt:[0.462,1.013,0.145,0.128,0.209,0.071,0.382,0.382],
 wolf_run3:[0.469,0.88,0.073,0.293,0.128,0.212,0.352,0.355],
 wolf_run4:[0.439,0.892,0.055,0.46,0.095,0.362,0.38,0.4],
 wolf_snap:[0.45,0.858,0.087,0.532,0.1,0.409,0.333,0.483],
 wolf_wind:[0.446,0.989,0.092,0.203,0.143,0.092,0.35,0.432],
 rat_idle:[0.4654,1,0.173,0.6351,0.2353,0.4708,0.4187,0.585],
 rat_alert:[0.424,1.04,0.1227,0.2835,0.1883,0.1759,0.3333,0.4383],
 rat_coil:[0.4742,1.165,0.1667,0.4066,0.2163,0.3056,0.4286,0.4242],
 rat_wind:[0.475,1.1,0.1429,0.2702,0.2482,0.1843,0.3482,0.5025],
 rat_strike:[0.4377,0.927,0.1393,0.5644,0.182,0.3564,0.3459,0.4785],
 rat_follow:[0.4845,1.085,0.1653,0.766,0.18,0.6649,0.4157,0.5984],
 rat_brake:[0.5146,1.091,0.2159,0.8922,0.2468,0.7763,0.474,0.6927],
 rat_hurt:[0.3803,1.155,0.3417,0.2285,0.4344,0.1613,0.3784,0.3763],
 rat_run1:[0.3923,1.012,0.1536,0.5745,0.187,0.4316,0.2821,0.4985],
 rat_run2:[0.4,0.805,0.117,0.3765,0.1605,0.2549,0.3116,0.4392],
 rat_run3:[0.4098,0.934,0.1171,0.6913,0.1503,0.5738,0.3339,0.5302],
 rat_run4:[0.4092,1.098,0.1327,0.5859,0.176,0.4949,0.317,0.5808],
 rat_fall:[0.4095,1.043,0.1605,0.3675,0.1129,0.3491,0.283,0.6378],
 rat_down:[0.4559,0.659,0.1176,0.8462,0.1544,0.6652,0.3456,0.6018],
 ratKing_idle:[0.483,1,0.0204,0.6763,0.2024,0.2335,0.3776,0.3977],
 ratKing_alert:[0.482,1.028,0.0558,0.6988,0.25,0.1523,0.3921,0.4027],
 ratKing_brake:[0.4859,0.762,0.0466,0.8733,0.1148,0.3416,0.3378,0.4027],
 ratKing_run1:[0.5401,0.884,0.0017,0.4246,0.1388,0.2548,0.2793,0.4073],
 ratKing_run2:[0.4529,0.872,0.0066,0.438,0.1289,0.2372,0.2678,0.4343],
 ratKing_run3:[0.5019,0.91,0.0763,0.3665,0.1164,0.2284,0.2557,0.4015],
 ratKing_run4:[0.458,0.842,0.0494,0.4657,0.1796,0.2601,0.2965,0.4415],
 ratKing_wind:[0.4586,0.975,0.0338,0.3553,0.2256,0.2284,0.4154,0.3672],
 ratKing_coil:[0.5016,1.04,0.5434,0.0561,0.328,0.1964,0.5322,0.3284],
 ratKing_strike:[0.5395,0.87,0.0113,0.3934,0.3156,0.2059,0.4831,0.3566],
 ratKing_follow:[0.5798,0.791,0.0212,0.748,0.2459,0.2422,0.4153,0.3633],
 ratKing_hurt:[0.4483,0.969,0.0121,0.285,0.6483,0.0939,0.481,0.2952],
 ratKing_fall:[0.5139,0.727,0.0196,0.9212,0.2062,0.3514,0.3879,0.4527],
 ratKing_down:[0.4902,0.426,0.0481,0.8347,0.1203,0.6532,0.3353,0.3871]
};
const beastAspect={"direwolf_idle":1.454545,"direwolf_coil":1.793651,"direwolf_run1":1.762215,"direwolf_run2":2.678715,"direwolf_strike":2.101399,"direwolf_down":3.459893,"direwolf_alert":1.511173,"direwolf_brake":2.25,"direwolf_breath":1.512397,"direwolf_clamp":1.697143,"direwolf_dive":1.371638,"direwolf_fall":1.732258,"direwolf_follow":1.628834,"direwolf_howl":1.1477,"direwolf_hurt":1.584615,"direwolf_leap":1.510256,"direwolf_maul":1.60929,"direwolf_pin":1.638122,"direwolf_run3":1.815152,"direwolf_run4":1.679758,"direwolf_snap":1.728614,"direwolf_wind":1.621538,"wolf_idle":1.38961,"wolf_coil":1.851964,"wolf_run1":1.823322,"wolf_run2":2.470175,"wolf_strike":1.917219,"wolf_down":2.901786,"wolf_alert":1.520216,"wolf_brake":1.825485,"wolf_clamp":1.602632,"wolf_fall":1.804878,"wolf_follow":1.401442,"wolf_hurt":1.353247,"wolf_run3":1.658402,"wolf_run4":1.647541,"wolf_snap":1.661202,"wolf_wind":1.419355,"rat_idle":1.609551,"rat_alert":1.882022,"rat_coil":1.272472,"rat_wind":1.412921,"rat_strike":2.013201,"rat_follow":1.626404,"rat_brake":1.660112,"rat_hurt":1.393258,"rat_run1":1.820669,"rat_run2":2.882353,"rat_run3":2.120805,"rat_run4":1.808989,"rat_fall":1.929775,"rat_down":3.076923,"ratKing_idle":0.947552,"ratKing_alert":0.940559,"ratKing_brake":1.359729,"ratKing_run1":1.036713,"ratKing_run2":1.104015,"ratKing_run3":0.965009,"ratKing_run4":1.22379,"ratKing_wind":0.90035,"ratKing_coil":1.026224,"ratKing_strike":1.141544,"ratKing_follow":1.199219,"ratKing_hurt":0.98951,"ratKing_fall":1.376126,"ratKing_down":2.681452};
for(const [key,[anchor,z,tx,ty,ex,ey,cx,cy]] of Object.entries(animalCels)){
 sk[key]=[anchor,z,tx,ty,0,ex,ey];
 marksByPose[key]=[[cx,cy],[cx-.027,Math.min(.855,cy+.227)]];
}
for (const key of Object.keys(D.cast)){
 const name='floor_'+key;
 sk[name]=[.5,.34,.22,.47,0,.165,.235]
}
function floorKey(id){return 'floor_'+heroes[id]}
function animalPose(a,key){
 const gesture=key==='guard'?'wind':key==='dodge'?'brake':key==='run'?'run1':key;
 const cel=a.type+'_'+gesture;
 return animalCels[cel]?cel:idle(a)
}
// One phase represents a stride, with different suspensions for each gait.
// Placement is independent of render rate. A scrub or a low fps TV sees
// the same feet at the same point of the trajectory.
function gallop(o,a,u,span){
 const king=a.type==='ratKing',rat=a.type==='rat';
 const laps=Math.max(1,Math.min(2,Math.round(span/(a.h*(king?1.67:2.34)))));
 const v=(u*laps)%1;
 let cell=king?sample([[0,1],[.23,2],[.49,3],[.72,4]],v)
    :rat?sample([[0,1],[.20,2],[.51,3],[.79,4]],v)
    :sample([[0,1],[.24,3],[.43,2],[.701,4]],v);
 o.key=a.type+'_run'+cell;
 o.lift=a.h*(king?.07*range(v,.62,.803,.85,1)+.024*range(v,.03,.25,.29,.48):
  rat?.134*range(v,.113,.334,.38,.585)+.035*range(v,.65,.86,.88,1):
      .152*range(v,.279,.544,.59,.75)+.038*range(v,0,.077,.13,.26));
 o.lean=o.dir*(king?.014:.028)*Math.sin((v-.42)*PI*2)
}
// All the hit points come from the outline of the individual frame. The
// bandit and the King have different arm lengths even at identical height.
function jawOffset(key,h){
 const [axis,z,tx,ty]=animalCels[key];
 return [h*z*beastAspect[key]*(axis-tx),h*z*(1-ty)]
}
function beastContact(a,q,outcome){
 const king=a.type==='ratKing',rat=a.type==='rat',low=q.type==='rogue';
 const side=Math.abs(q.x-a.x)<q.h*.22;
 const level=(king?(low?.49:.61):rat?(low?.276:.302):low?.37:.502);
 const gap=outcome==='miss'?.345:list(outcome,'partial block')&&q.type==='warrior'?.174:rat?.049:.022;
 return {x:q.x-a.dir*gap*q.h,y:q.y-level*q.h,side}
}
function biteAndRecoil(o,a,b,S,t,d,p){
 const q=S.after[S.j],dir=b.dir,h=a.h,king=a.type==='ratKing',rat=a.type==='rat';
 const hit=S.charge?chargeTrack(S,t)-S.hit+S.charge.extra:d;
 if(hit< -13){
   if(p.moving)gallop(o,a,p.u*.65+.35*clamp(t/Math.max(10,S.hit-12-(S.charge?.extra||0))),p.span);
   else if(t>1&&hit< -17&&!a.status.ice)o.key=a.type+'_alert';
   return
 }
 const pose=king?sample([[-13,'brake'],[-10,'wind'],[-7,'coil'],[-1,'strike'],[5,'follow'],[10,'brake'],[14,'wind'],[18,'idle']],hit):
    rat?sample([[-13,'brake'],[-10,'coil'],[-5,'wind'],[-2,'strike'],[4,'follow'],[8,'brake'],[12,'alert'],[17,'idle']],hit):
    sample([[-13,'brake'],[-10,'coil'],[-6,'wind'],[-3,'strike'],[1.5,'snap'],[3.5,'clamp'],[6.5,'follow'],[10,'brake'],[14,'alert'],[19,'idle']],hit);
 o.key=a.type+'_'+pose;
 const draw=range(hit,-13,-7,-5,-1),rush=range(hit,king?-5:-6,.17,king?3:4,king?14:12);
 const band=beastContact(b,q,S.outcome),closing=pose==='snap'||pose==='clamp';
 const [reach,rise]=jawOffset(a.type+'_strike',h);
 let goal=band.side?b.x:band.x-dir*reach;
 const push=dir*(king?.097:rat?.148:.127)*h;
 // First plant the feet before committing. Avoid gliding backwards if
 // the target is already in the reach of the extended jaw or fist.
 const catchUp=clamp((goal-b.x)*dir,-.33*h,.1*h)*dir;
 const ready=p.x-push*draw+catchUp*range(hit,-13,-9,-6,0);
 o.x=lerp(ready,goal,rush);
 const aim=clamp(b.y-band.y-rise,king?-.035*h:-.06*h,king?.102*h:.53*q.h);
 const landing=range(hit,3.2,6.2,6.3,10);
 o.lift=king?0:
      aim*range(hit,-5,-.5,3.85,10)+(.043*h)*Math.sin(rush*PI);
 if(closing){
  const [cx,cy]=jawOffset(o.key,h);
  o.x+=dir*(reach-cx)*.70;
  o.lift+=(rise-cy)*.58
 }
 if(!king)o.lift+=landing*h*.021;
 o.lean=dir*((king?-.048:-.038)*draw+.014*rush+(king?.049:.043)*landing);
 if(S.crit&&S.charge&&t>=S.charge.start&&t<S.charge.release)
    o.x+=Math.sin(t*2.3)*h*.006
}
// Lock the forepaws around the prone adventurer. The neck moves down
// without displacing either the logical contact or the victim's nameplate.
function standOver(o,b,q,press,load,clock,shake){
 const dir=b.dir,h=b.h;
 o.flip=-dir;o.dir=dir;o.pinTop=true;
 const biting=press>.47;
 o.key=biting?'direwolf_maul':'direwolf_pin';
 const [reach,rise]=jawOffset(o.key,h);
 const biteX=q.x+dir*q.h*.251;
 o.x=biteX-dir*reach+dir*h*(-.103+.096*press-.044*load+.011*shake);
 o.y=q.y;
 o.lift=h*(.01+.007*Math.sin(clock*.24)+load*.05);
 if(biting)o.lift+=clamp(.099*q.h-rise,0,.099*h)*press;
 o.lean=dir*(-.012-.038*load+.036*press+.014*shake+.008*Math.sin(clock*.25))
}
function diveAt(o,a,b,S,t,d,clock){
 const q=S.after[S.j],attached=b.pin===q.id,dir=b.dir,h=b.h;
 if(t<7&&a.pin){standOver(o,a,S.before[a.pin],0,0,clock,0);return}
 const fly=clamp((t-23)/(S.hit-23));
 // Fast push-off, read the airborne silhouette at the apex, accelerate down.
 const v=fly+.38*Math.sin(fly*2*PI)/(2*PI),rise=4*fly*(1-fly);
 const prep=range(t,4,16,19,26),miss=S.outcome==='miss';
 const contact=jawOffset('direwolf_snap',h);
 const end=q.x-dir*(contact[0]+q.h*(attached?.032:miss?.335:.211));
 const catchHeight=Math.max(0,q.h*(q.type==='rogue'?.348:.533)-contact[1]);
 const launch=a.pin?a.x+a.dir*h*.128:a.x;
 o.dir=t<6?a.dir:dir;o.flip=-o.dir;
 o.x=lerp(launch,end,v)-dir*h*.125*prep;
 o.y=lerp(a.y,q.y,v);
 const arc=clamp(Math.min(a.y,q.y)-1.04*h-101,.36*q.h,.94*q.h);
 o.lift=rise*arc+.026*h*range(t,15,19,21,25)+catchHeight*smooth(fly,.63,1);
 o.lean=dir*(.047*prep-.039*range(t,23,31,36,41)+.049*range(d,-12,-4,-2,3));
 o.key='direwolf_'+sample([[0,'idle'],[5,'alert'],[10,'brake'],[14,'coil'],[21,'run3'],[24,'leap'],[36,'run2'],[43,'strike'],[50,'dive'],[61,'snap']],t);
 if(d<.8)return;
 if(d<3.4&&attached){
   const catchU=sat(d,0,3.4);
   o.key='direwolf_dive';
   o.x=lerp(end,q.x-dir*.139*q.h,catchU);
   o.lift=(1-catchU)*(catchHeight+.07*h);
   o.lean=dir*.028;
   return
 }
 if(attached){
   standOver(o,b,q,range(d,3,6,9,14),range(d,0,1.5,2,4),clock,range(d,5,7,8,13)*Math.sin(d*1.6));
   o.x=lerp(q.x-dir*.139*q.h,o.x,sat(d,3.4,7));o.lift+=.027*h*range(d,3,4,4,6)
 }else{
   o.x=lerp(end,b.x,smooth(d,1,17));o.y=lerp(q.y,b.y,smooth(d,1,17));
   o.key='direwolf_'+sample([[0,'snap'],[2,'follow'],[4,'brake'],[8,'coil'],[12,'alert'],[17,'idle']],d);
   o.lift=catchHeight*(1-sat(d,0,4))+range(d,6,9,9,13)*h*.057;
   o.lean=-dir*.064*range(d,0,4,6,14)
 }
}
function beastBeat(o,a,S,t,clock){
 const d=S?t-S.hit:-999,b=S?.after[a.id]||a,act=S?.i===a.id,victim=S?.j===a.id;
 const impact=S?.id==='leap'&&victim,after=d>=0;
 if(!a.bad){
  const release=a.pinnedBy&&!b.pinnedBy;
  const freed=release&&(S.id==='leap'?t>21:d>6);
  if(a.pinnedBy&&!freed||b.pinnedBy&&impact&&d>=2){
    const wolf=(a.pinnedBy&&!b.pinnedBy?S.before:S?.after||board).chief;
    const left=wolf.x>=a.x,shake=impact?range(d,1,4,5,10):S?.id==='maul'&&victim?(range(d,0,1,1,6)+range(d,10,11,12,16)):0;
    o.key=floorKey(a.id);o.onFloor=true;o.lean=(left?1:-1)*shake*.053;o.flip=left?1:-1;
    o.y=a.y;o.x=a.x+(left?-1:1)*a.h*(.023+.009*shake);o.lift=shake*6+Math.sin(clock*.28)*1.1;o.scale=a.h;
  }else if(impact&&b.pinnedBy&&after){
    if(a.type==='warrior')o.key=warriorCell(a,'warKnee');
    o.lean=(S.after.chief.dir||-1)*(.068+.19*sat(d,0,2));
  }else if(freed){
    const u=S.id==='leap'?t-21:d-6;
    if(a.type==='warrior'&&u<6)o.key=warriorCell(a,'warKnee');
    o.lean=-.151*(1-smooth(u,0,10));o.lift=0
  }
  return
 }
 if(!beastType(a.type))return;
 if(a.type==='direwolf')o.hotEyes=after?b.hunt:a.hunt;
 if(o.dead||o.collapsed||o.falling)return;
 if(S?.fled?.includes(a.id)&&d>=1){
   o.fleeing=true;
   const u=smooth(d,1,S.n-S.hit-2);
   o.dir=1;o.flip=-1;o.x=lerp(a.x,1900,u);gallop(o,a,u,1900-a.x);o.opacity*=1-smooth(u,.7,.95);return
 }
 // The call passes through the pack. The three wolves raise their heads
 // in order of distance from the source. Frozen and dazed actors stay put.
 if(S?.id==='howl'&&a.type==='wolf'&&!locked(a)&&!a.status.ice){
   const age=t-14-Math.hypot(a.x-S.before.chief.x,a.y-S.before.chief.y)*.019;
   if(age>0&&age<27){
      o.key='wolf_alert';
      o.lean-=a.dir*.026*range(age,0,7,20,27);
      o.x+=a.dir*a.h*.043*range(age,0,9,19,27)
   }
   return
 }
 if(act&&S.id==='howl'){
   o.key='direwolf_'+sample([[0,'idle'],[3,'coil'],[8,'breath'],[13,'howl'],[48,'breath'],[54,'alert'],[60,'idle']],t);
   const intensity=range(t,8,17,42,54);
   o.lean=-o.dir*(.036*intensity+.009*Math.sin(t*1.45)*intensity);
   o.x-=o.dir*(.048*intensity+.019*range(t,3,6,7,9))*a.h;
   return
 }
 if(act&&S.id==='leap'&&t>=0){diveAt(o,a,b,S,t,d,clock);return}
 if(a.type==='direwolf'&&(after?b.pin:a.pin)){
   const tear=act&&S.id==='maul',owner=after?b:a;
   const press=tear?range(d,-4,0,3,7)+range(d,7,10,14,19):0;
   const load=tear?range(d,-17,-8,-6,-3)+.4*range(d,4,6,7,8):0;
   standOver(o,owner,(after?S.after:S?.before||board)[owner.pin],press,load,clock,press*Math.sin(d*1.82));
   return
 }
 if(S&&a.pin&&!b.pin&&S.id!=='leap'&&!b.dead&&after&&d<11){
   o.x=lerp(a.x+a.dir*a.h*.173,b.x,sat(d,0,10));o.y=lerp(a.y,b.y,sat(d,0,10));
 }
 // Dazed creatures keep their own neutral cel. Clear recoil on the hit
 // frame, retaining only the release path if the alpha just freed its prey.
 if(o.status.dazed){
   o.key=idle(a);o.lean=o.lift=0;o.scale=a.h;
   if(!(S&&a.pin&&!b.pin&&after&&d<11)){
     const pose=after?b:a;
     o.x=pose.x;o.y=pose.y
   }
   return
 }
 if(!S)return;
 if(act&&S.id==='punch'&&t>=0)biteAndRecoil(o,a,b,S,t,d,point(S,a.id,t));
 else if(S.pass&&victim&&d<0){
   const p=point(S,a.id,t);if(p.moving)gallop(o,a,p.u,p.span)
 }
 if(S.group.includes(a.id)&&!act&&!S.aid){
   const age=t-(S.id==='double'&&t>=S.hits[1]?S.hits[1]:hitFor(S,a.id));
   if(age>=0&&age<(S.crit?22:16)&&S.outcomeBy[a.id]==='hit'){
     const hard=S.crit||S.lethal,torque=range(age,0,3,5,hard?18:12);
     o.key=animalPose(a,age<(hard?10:6)?'hurt':age<(hard?17:12)?'brake':'idle');
     o.lean-=o.dir*.039*torque;o.lift+=a.h*(hard?.073:.047)*range(age,0,3,3,hard?11:8)
   }
 }
}
function wolfEyes(o,a){
 if(o.type!=='direwolf'||o.collapsed||o.falling||!o.box||o.dead)return;
 const [x,y]=turnSpot(o,o.box.eye),r=o.h*(.032+.003*Math.sin(o.clock*.44));
 const hot=o.hotEyes,ink=hot?'#ff2b15':'#2aaeff',ice=hot?'#ff8c54':'#76efff';
 c.save();c.globalAlpha*=a*o.opacity;
 c.translate(x,y);c.scale(-o.dir,1);
 dab(0,0,r*1.4,r*.9,ink);c.globalCompositeOperation='lighter';
 dab(0,0,3.7*r,3.5*r,ink+'a2');dab(0,0,r*.9,r*.54,ice);
 c.lineCap='round';
 for(let j=0;j<(low?1:2);j++){
   const f=o.clock*.21+j*5;
   c.beginPath();c.moveTo(0,0);
   c.bezierCurveTo(.7*r,-1.2*r,1.9*r,-.61*r,2.2*r,(-.94+.38*Math.cos(f))*r);
   c.bezierCurveTo(3.2*r,(-1.8+.6*Math.sin(f))*r,2.7*r,-2.4*r,(4+.63*Math.sin(f))*r,-3*r);
   const g=c.createLinearGradient(0,0,3*r,-3*r);g.addColorStop(0,ice);g.addColorStop(.57,ink+'ad');g.addColorStop(1,ink+'00');
   c.lineWidth=Math.max(1,r*(j?.2:.33));c.strokeStyle=g;c.stroke()
 }
 c.rotate(-.43);c.fillStyle=hot?'#ffad85':'#edffff';c.beginPath();c.ellipse(0,0,r*.52,r*.24,0,0,PI*2);c.fill();c.restore()
}

// At full extension show a single rush of air, then two paw marks and the
// pressure of the jaw. The pair shares the same time source as seeking.
function beastEffects(S,units,t){
 const boss=units.chief,m=S.id,d=t-S.hit;
 if(S.huntStart&&boss&&d>=0&&d<28){
  const [x,y]=turnSpot(boss,boss.box.eye);
  c.save();c.globalAlpha=range(d,0,4,11,26);c.globalCompositeOperation='lighter';
  dab(x,y,164,72,'#ed13054f');dab(x,y,210,4,'#ff280bce');c.restore()
 }
 const a=units[S.i],b=units[S.j];
 if(!beastType(a.type)||t<0)return false;
 if(m==='howl'){
   const [x,y]=turnSpot(a,a.box.tip);
   c.save();c.translate(x,y);c.scale(-a.dir,1);c.globalCompositeOperation='lighter';
   for(let i=0;i<6;i++){
     const u=(t-13-i*5)/30;if(u<0||u>=1)continue;
     c.globalAlpha=Math.sin(Math.PI*u)*.78;
     c.beginPath();c.ellipse(0,0,12+u*457,10+u*283,0,Math.PI*.78,Math.PI*1.66);
     c.strokeStyle='#53bff388';c.lineWidth=7*(1-u)+1;c.stroke();
     c.strokeStyle='#cffaff';c.lineWidth=2*(1-u)+.5;c.stroke()
   }
   c.restore();
   for(const id of friends){
     const q=units[id],v=range(t-17-Math.abs(q.x-a.x)*.011,0,4,11,22);
     if(!v||q.dead)continue;
     c.save();c.globalAlpha=.72*v;
     ellipse(q.x,q.y-2,q.h*.36,q.h*.071,'#9adeff',1.6);
     dab(q.x,q.y-.57*q.h,.29*q.h,.57*q.h,'#449cfa52');c.restore()
   }
   return true
 }
 if(m==='leap'){
   if(t>20&&t<40)dust(S.before.chief.x,S.before.chief.y,t-20,-a.dir,1.1);
   if(d<0&&t>20){
     c.save();c.globalAlpha=range(t,21,31,S.hit-10,S.hit)*.63;c.globalCompositeOperation='lighter';
     const rot=Math.atan2(S.after.chief.y-S.before.chief.y+(.5+d/41)*a.h*5,S.after.chief.x-S.before.chief.x)+PI;
     for(let i=0;i<(low?5:11);i++){
       const h=a.h*(-.19+.8*rand(i+21));
       ray(a.x-a.dir*a.h*(.07+.29*rand(i+12)),a.y-a.lift-.36*a.h-h,rot,a.h*(.52+.86*rand(i+4)),.8+2.5*rand(i+3),i%3?'#ff492d94':'#ffe1ad',.27)
     }c.restore()
   }
   if(d>=2&&d<23){dust(b.x,b.y,d-2,1,1.13);dust(b.x,b.y,d-2,-1,1.16)}
 }
 if(list(m,'maul leap punch')){
  if(list(S.outcome,'miss block partial')){impact(S,b,t,S.hit,0);return true}
  if(m==='punch'&&d>-7&&d<14)dust(a.x-a.dir*a.h*.31,a.y,d+7,-a.dir,a.type==='ratKing'?.69:.36);
  const marks=m==='maul'?[0,10]:m==='leap'&&S.after.chief.pin?[0,7]:[0];
  for(const t0 of marks){
    let g=d-t0;if(g<0||g>12)continue;
    const at=beastContact(S.after[S.i],S.after[S.j],S.outcome);
    let [x,y]=m==='punch'&&!at.side?[at.x,at.y]:b.onFloor?b.box.spot(.26,.474):b.box.chest;
    if(m==='punch'&&a.type==='ratKing'&&!at.side)y=S.after[S.i].y-jawOffset('ratKing_strike',a.h)[1];
    if(m==='leap'&&t0===0){
     if(g>4)continue;
     x=at.x;y=at.y
    }
    if(b.onFloor&&(m==='maul'||t0>0)){x=b.box.spot(.26,.5)[0];y=b.box.spot(.26,.5)[1]}
    c.save();c.translate(x,y);c.scale(a.dir,1);c.globalAlpha=1-sat(g,1,m==='leap'&&t0===0?4:9);
    c.globalCompositeOperation='lighter';
    dab(0,0,65,42,'#ff732839');
    for(let i=0;i<8;i++)ray(0,0,(i-4)*.74,7+(g+3)*rand(i+31)*9,1.7,'#ffd990',.32);
    if(a.type==='ratKing'){
      gleam(0,0,.96,1.45,-.94);
      c.scale(.41,1);c.beginPath();c.arc(0,0,25+g*7,-PI*.62,PI*.66);
      c.strokeStyle='#ffdd984d';c.lineWidth=Math.max(.5,9-g);c.stroke()
    }
    else for(let s of [-1,1]){
      c.beginPath();c.moveTo(-31,s*34);c.quadraticCurveTo(1,s*31,14,s*3);c.quadraticCurveTo(8,s*15,-31,s*34);
      c.fillStyle='#ffdcb8';c.fill()
    }
    c.restore()
  }
  return true
 }
 return false
}
function animalAudio(S,E){
 const {id,hit,cast}=S,who=S.before[S.i].type,moment=cast+hit;
 if(S.huntStart)E.push([moment+3,'growl',.54]);
 if(!beastType(who))return false;
 const hitSound=list(S.outcome,'miss block partial')?S.outcome==='miss'?'miss':'block':'heavy';
 if(id==='howl'){E.push([cast+11,'howl',.69]);return true}
 if(id==='leap')E.push([cast+1,'growl',.52],[cast+21,'rush',.91],[moment+4,'snap',.62]);
 if(id==='maul')E.push([moment-12,'growl',.39],[moment+10,'snap',.68]);
 if(id==='punch'&&!S.link)E.push([cast+3,'step',.6]);
 if(who==='ratKing')E.push([moment-15,'rat_king',.4]);
 else E.push([moment-3,who==='rat'?'rat':'wolf_bite',who==='rat'?.43:.86]);
 E.push([moment,hitSound,who==='rat'?.39:.63]);return true
}

function enemyPose(a,key){if(!a.bad)return idle(a);return beastType(a.type)?animalPose(a,key):a.type+'_'+key}
function unitAt(state,k,S,t,clock,preflight=false){
 const a=state[k],x0=a.x,y0=a.y;
 let o={...a,clock,scale:a.h,flip:a.dir*(a.bad?-1:1),key:a.guard?protectedPose(a):idle(a),lift:0,opacity:a.smoke?.59:1,lean:0};
 if(S)legacyStep(o,S,t);
 if(a.dead){o.opacity=0;if(preflight)return o.key;o.box=coords(o);return o}
 if(!S&&!preflight&&window.floor44?.walker===k)return floor44.runningUnit(o,a);
 if(!S&&window.floor44?.rainPose(o,a))return o;
 if(!S){if(a.status.dazed)continueDancing(o,a,clock);else breathe(o,k,clock,1);if(packKind!=='bandits')beastBeat(o,a,null,0,clock);o.box=coords(o);if(casterGear[k])gearBeat(o,null,0);return o}
 const m=S.id,b=S.after[k],p=point(S,k,t),active=k===S.i,victim=S.group.includes(k)&&!S.aid,dt=t-hitFor(S,k),h=S.hit;
 o.x=p.x;o.y=p.y;
 if(t>=0||p.moving)o.dir=b.dir;
 if(S.pass&&k===S.j)o.dir=S.input?.placed44?b.dir:t<h+9?-1:b.dir;
 if(S.pass&&active)o.dir=t<h-17?a.dir:S.follow?-1:b.dir;
 if(S.shadow&&active&&shadowOffset(S,t)< -17)o.dir=a.dir;
 o.flip=o.dir*(o.bad?-1:1);
 if(p.moving){
   const phase=p.u*Math.max(1,Math.round(p.span/188));
   o.lift=6*Math.sin(phase*PI)**2;
   if(a.bad&&a.type!=='bowman'){
    o.key=enemyPose(a,a.type==='chief'?'run':'run'+(1+Math.floor(phase*2)%4));
    if(a.type==='bandit')o.lift+=6*Math.sin(phase*PI*2)**2
   }else if(a.type==='warrior')o.key=warriorCell(a,p.u<.23?'blade00':p.u<.61?'blade01':'blade00');
   else if(a.type==='rogue')o.key=heroes[a.id]+'_'+(p.u<.58?4:5);
   else if(a.type==='archer')o.key=heroes[a.id]+'_7';
   else o.lean=.045*o.dir*Math.sin(phase*PI)
 }
 if(active&&t>=0&&!isPotion(m)){
  if(!a.bad){
   let cell=track(S,t),l=heroes[k];
   if(!cell){
     o.key=idle(a);
     if(S.input?.gbReceipt&&!tracks[heroes[k]]?.[S.what]){
       const wind=range(t,h-14,h-9,h-7,h-3),thrust=range(t,h-5,h,h+2,h+11);
       o.lean+=o.dir*(.085*thrust-.04*wind);o.x+=o.dir*a.h*(.09*thrust-.023*wind)
     }else o.opacity=0
   }
   else{
    const [,key,cx,cy,h0]=cell;o.key=key;
    if(a.type==='warrior'){
     if(m==='spin'){o.lift=0;o.key=gbSpinPose(S,l,o.key,t);o.gbSpinPaint=S.gbSpinFrames?.get(o.key)}
     else if(S.melee){
      if(!S.link&&!S.pass)o.lift+=Math.max(0,(798-cy)*.42);
      o.lean-=o.dir*.024*range(t,h-18,h-10,h-8,h-3)
     }
    }else if(a.type==='rogue'){
     o.scale=a.h*h0/525;
     if(S.shadow){
      const sd=shadowOffset(S,t);o.opacity=clamp(1-sat(sd,-23,-17)+sat(sd,-11,-4)-(b.smoke?.41:0)*sat(t,h+6,h+17)-(a.smoke?.41:0)*(1-sat(t,0,8)));
      if(sd< -19){o.x=x0+o.dir*clamp((cx-390)*.26,-14,24)*range(sd,-h,-24,-23,-19);o.y=y0;o.lift=clamp((808-cy)*.33,0,41)}
      else if(sd>=-12){o.x=b.x;o.y=p.y}
     }else if(m==='silence')o.opacity=1-.5*sat(t,h-2,h+7)
    }else if(m==='retreat')o.lift=(808-cy)*.5;
   }
  }else{
   let d=S.charge?chargeTrack(S,t)-h+S.charge.extra:t-h,key='';
   if(m==='brace')key=t>6?'guard':'idle';
   if(m==='shout')key=sample([[0,'idle'],[5,'wind'],[17,'yell'],[46,'guard'],[53,'idle']],t);
   if(m==='shoot')key=sample([[0,'idle'],[4,'ready'],[10,'draw'],[15,'aim'],[h-6,'release'],[h+5,'ready'],[h+11,'idle']],t);
   if(m==='punch'&&a.type==='chief'){
     // The high guard bridges the lift and downswing. After the blow
     // recover from the low pose directly, without a second raised club.
     if(d>=-13)key=sample([[-13,'wind'],[-4.1,'guard'],[-2,'strike'],[5,'follow'],[17,'idle']],d);
     else if(S.link&&d>=-17)key='guard';
     else if(!S.link&&p.span>30&&d>=-17)key='run';
     const target=S.after[S.j];
     const level=S.outcome==='miss'?.92:S.outcome==='block'?.555:S.crit?.815:.68;
     o.clubAim={x:Math.abs(b.x-target.x),y:target.h*(target.type==='rogue'?level*.75:level)+clamp(b.y-target.y,-.065*a.h,.065*a.h)}
   }else if(m==='punch'&&d>=-13)key=sample([[-13,'wind'],[-2,'strike'],[5,'follow'],[12,'guard'],[18,'idle']],d);
   if(key)o.key=enemyPose(a,key);
   if(m==='punch'&&d>=-17){
    if(a.type==='chief'||a.type==='bandit')o.bootOffset=attackFoot[o.key]||0;
    else if(d>=-13)o.x+=o.dir*(-6*range(d,-13,-6,3,13)-16*range(d,-13,-8,-6,-1))
   }
  }
  if(m==='retreat'&&p.span<60)o.x+=Math.sin(sat(t,h-12,h+15)*PI)*-56;
 }
 if(active&&!a.bad&&!isPotion(m)&&t>=0)heroBeat(o,a,S,t);
 if(!active&&!victim)breathe(o,k,clock,1);
 if(active&&t<0)breathe(o,k,clock,1-sat(t,-14,0));
 if(victim){
   let d=dt;if(m==='double'&&t>=S.hits[1]-3)d=t-S.hits[1];
   const result=gbArrowCode(S,t>=S.hits[1]-3?1:0,S.outcomeBy[k]),dir=S.after[S.i].x>b.x?-1:1,weak=result==='partial',miss=result==='miss',block=result==='block';
   if(d>=-8&&d<29){
    if(miss){
     o.x+=dir*range(d,-8,-1,4,14)*Math.min(42,.14*a.h);
     o.lean=dir*range(d,-6,0,3,11)*.13;
     if(d>=-4&&d<10)o.key=a.bad?enemyPose(a,a.type==='chief'?'guard':'dodge'):a.type==='warrior'?warriorCell(a,'warDuck'):a.type==='archer'?heroes[k]+'_7':o.key
    }else if(weak||block){
     if(d>=-6&&d<13)o.key=weak&&a.type==='warrior'?warriorCell(a,'warPartial'):protectedPose(a);
     o.x+=dir*(weak?20:8)*range(d,0,4,6,15);
     o.lean=dir*(weak?.069:.026)*range(d,0,3,6,12)
    }else if(d>=0){
     // With the longer two-handed spacing, let the sword meet the planted
     // boss for two frames before his recoil drawing pulls him away.
     if(d<13&&a.bad&&!holdChiefContact(a,S,d))o.key=enemyPose(a,'hurt');
     if(a.type==='warrior'&&d<(S.crit?26:7))o.key=warriorCell(a,S.crit?sample([[0,'warFlinch'],[3,'warReel'],[6,'warKnee'],[23,'warReel']],d):'warFlinch');
     o.x+=dir*(S.crit?38:17)*range(d,0,4,7,18);o.lean=dir*(S.crit?.083:.051)*range(d,0,4,7,16)
    }
   }
   danceUnit(o,a,dt,S,t)
 }
 if(k===S.who&&S.react&&t>=0){
   const row=track(S,t);if(row&&(dt>=-6||S.react==='partial'))o.key=row[1]
 }
 if(t>=hitFor(S,k)&&(victim||active||S.aid))Object.assign(o,{status:b.status,burnKind:b.burnKind,scar:b.scar,arrow:b.arrow,target:b.target,guard:b.guard});
 if(t>h+5&&b.smoke)o.smoke=true;
 if(victim&&a.guard&&!b.guard&&dt>13&&o.key===protectedPose(a))o.key=idle(a);
 if(active&&t>h&&a.smoke&&!b.smoke){o.smoke=false;o.opacity=1}
 if(list(m,'shout aggro riff anthem taunt mark')&&t>=h){o.target=b.target;o.status=b.status}
 if(active&&t>0&&a.guard&&!b.guard)o.guard=0;
 if(active&&t>h+10&&!b.smoke)o.smoke=false;
 if(S.evade&&!S.input?.placed44&&k===S.j&&dt>=-8&&dt<=12)o.dir=-1;
 if(victim)o.x=clamp(o.x,74,1526)
 applyImpactPose(o,a,S,t);
 if(a.type==='priest'&&casterGear[k].weapon==='none')o.key=prayerBarePose(o.key);
 if(a.status.dazed&&(!victim||dt< -7||dt>15&&b.status.dazed))continueDancing(o,a,clock);
 if(packKind!=='bandits')beastBeat(o,a,S,t,clock);
 if(preflight)return o.key;
 if(!art[o.key])throw Error('Поза '+o.key+' / '+m);
 o.box=coords(o);if(casterGear[k])gearBeat(o,S,t);return o
}
function lacksForward(k){return list(k,'blade12 blade10 blade16')}
const contour42=new WeakMap();
function outline42(o,b){
 let raster=contour42.get(b.im);
 const w=Math.round(310*b.im.width/b.im.height),h=310;
 if(!raster){
  raster=make(w+18,h+18);
  const g=raster.getContext('2d');
  for(let i=0;i<8;i++){
   const t=i*PI/4;
   g.drawImage(b.im,9+Math.cos(t)*2.8,9+Math.sin(t)*2.8,w,h)
  }
  g.globalCompositeOperation='source-in';
  const ink=g.createLinearGradient(0,9,0,h+9);
  ink.addColorStop(0,'#ffdb9be6');ink.addColorStop(.35,'#ffa758a1');ink.addColorStop(.8,'#371826aa');
  g.fillStyle=ink;g.fillRect(0,0,w+18,h+18);
  contour42.set(b.im,raster)
 }
 c.drawImage(raster,-b.ww*(b.u+9/w),b.top-o.y+o.lift-9*b.hh/h,b.ww*(1+18/w),b.hh*(1+18/h))
}
function drawMan(o,alpha){
 let b=o.box;
 const veil=o.smoke&&!o.onFloor&&!o.falling?clamp((1-o.opacity)/.41)*sat(o.opacity,.1,.48):0;
 const pulse=veil*(.048*Math.sin(o.clock*.067)+.022*Math.sin(o.clock*.114));
 if(veil)smoke(o.x,o.y,o.h,o.clock,alpha*veil*.79,-1);
 c.save();c.globalAlpha=clamp((o.opacity+pulse)*alpha);
 c.translate(o.x,o.y-o.lift);c.rotate(o.lean);c.scale(o.flip,1);
 if(o.edge42)outline42(o,b);
 if(b.club&&c.globalAlpha<1)chiefClub.fade(o,b);
 else{
   if(o.gbSpinPaint){
     c.save();c.translate(-b.ww*b.u,b.top-o.y+o.lift);c.scale(b.ww/b.im.width,b.hh/b.im.height);
     o.gbSpinPaint(c);c.restore()
   }else if(o.onFloor||!casterGear[o.id]||!paintGear(o,b))paintFigure(o,b);
   if(b.club)chiefClub.draw(o,b)
 }
 c.restore();
 if(veil)smoke(o.x,o.y,o.h,o.clock,alpha*veil*.57,1)
}
function ellipse(x,y,a,b,color,line=2){
 c.beginPath();c.ellipse(x,y,a,b,0,0,PI*2);c.strokeStyle=color;c.lineWidth=line;c.stroke()
}
function ground(o,active,goal,alpha){
 if(o.dead||o.opacity<=.001)return;alpha*=o.fallAlpha??1;
 c.save();c.globalAlpha=alpha;
 const x=o.x,y=o.y,w=o.h*(o.type==='rogue'?.37:o.type==='warrior'?.36:o.id==='chief'?.43:.31);
 if(beastType(o.type)){
   const up=clamp(o.lift/o.h),wide=o.type==='ratKing'?1.05:o.type==='direwolf'?1.21:1.55;
   lightFloor(x,y,w*wide*(1-.18*up),.86-.59*up)
 }else lightFloor(x,y,w,.83);
 if(active||goal){
  const hue=active?'#ffce82':'#f07459';
  dab(x,y,w*1.37,w*.28,hue+'54');
  ellipse(x,y,w*1.15,w*.185,hue+'ee',2.4);
  ellipse(x,y,w*1.21,w*.209,hue+'88',1.05);
  for(let d of [-1,1]){let z=x+w*1.182*d;path([[z-8,y],[z,y-5],[z+8,y],[z,y+5]],hue)}
 }
 c.restore()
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
// All texture coordinates use frame time, so replay and frame stepping are exact.
let texture;
function turbulence(x,y){
 if(!texture){
  texture=new Float32Array(16384);
  for(let i=0;i<texture.length;i++)texture[i]=rand(4199+73*i)
 }
 const X=Math.floor(x),Y=Math.floor(y),a=X&127,b=X+1&127,k=(Y&127)<<7,l=(Y+1&127)<<7;
 const dx=x-X,dy=y-Y,u=dx*dx*(3-2*dx),v=dy*dy*(3-2*dy);
 const p=texture[k+a],q=texture[l+a];
 return (p+(texture[k+b]-p)*u)*(1-v)+(q+(texture[l+b]-q)*u)*v;
}
// Two reusable layers of drifting mist. Their contours come from the same
// noise as the rogue's title, sampled only once, with no per-frame filters.
let hazeSheet;
function mistSheet(){
 const w=low?128:200,h=low?96:150;
 if(hazeSheet?.width===w)return hazeSheet;
 const cloud=make(w,h),g=cloud.getContext('2d'),map=g.createImageData(w,h),dst=map.data;
 for(let j=0,k=0;j<h;j++){
  const y=j/h;
  for(let i=0;i<w;i++,k+=4){
   const x=i/w-.5;
   const ripple=turbulence(x*3.7+10,y*4.2+17)-.5;
   const curl=turbulence(x*6.2+26+ripple*1.2,y*8+41+ripple)-.5;
   const u=x+ripple*.1+curl*.038,v=y+ripple*.09+curl*.06-x*.12;
   const fold=turbulence(u*7+51,v*16+20+curl)-.5;
   const wisp=turbulence(u*15+16+curl,v*36+27+fold*1.2)-.5;
   const edge=turbulence(u*28+14+fold,v*70+43+wisp)-.5;
   const billow=.65*ripple+.38*curl+.7*fold+.39*wisp+.13*edge;
   const skirt=.9-.5*Math.abs(x);
   const width=.46-.16*sat(.75-y,0,.51);
   const fall=(1-sat(Math.abs(u),.12,width))*sat(y,0,.32)*(1-sat(y,.855,.988));
   const alpha=fall*clamp(.22+.94*billow+.19*y+.15*sat(y,.47,skirt));
   const a=clamp(.37+.99*fold+.69*wisp+.34*edge+.28*curl);
   dst[k]=30+149*a;dst[k+1]=19+126*a;dst[k+2]=51+183*a;dst[k+3]=255*alpha
  }
 }
 g.putImageData(map,0,0);
 return hazeSheet=cloud
}
function smoke(x,y,s,t,weight=.85,layer=0){
 if(weight<=0)return;
 const img=mistSheet(),back=layer<0,burst=layer===0;
 const wave=Math.sin(t*(back?.036:.051)+(back?2.1:0)),drift=Math.sin(t*(back?.024:.031)+(back?.94:0));
 const w=s*(burst?1.29:back?1.31:1.25),h=s*(burst?1.13:back?.975:.74);
 c.save();c.globalAlpha*=weight*(.93+.07*wave);
 c.translate(x+s*(.091*drift+.024*wave),y-s*(.017*wave));
 if(back)c.scale(-1,1);
 c.transform(1,0,.064*wave,1,0,0);
 c.drawImage(img,-.5*w,-.9*h,w,h);
 if(burst){
  c.translate(-s*drift*.16,-s*(.03+.06*wave));
  c.transform(-1,0,.22,1,0,0);
  c.drawImage(img,-.55*w,-.73*h,w*1.04,h*.82)
 }
 c.restore()
}
function arrow(x,y,angle,size=1,trail=false,buried=0){
 c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size);
 if(buried){c.beginPath();c.rect(-150,-12,150,24);c.clip();c.translate(buried,0)}
 if(trail){c.globalCompositeOperation='lighter';ray(-24,0,PI,237,4,'#fbd48992',.04);ray(-4,0,PI,175,1.6,'#fff1ba',.1)}
 c.fillStyle='#451e0c';c.fillRect(-141,-3,129,6);c.fillStyle='#f5c683';c.fillRect(-141,-2,128,2);
 path([[-144,-8],[-123,-6],[-113,0],[-123,6],[-144,8],[-136,0]],'#b4512f');
 path([[0,0],[-22,-6],[-18,0],[-22,6]],'#f4e4bc');c.restore()
}
function ringFire(x,y,s,t){
 c.save();c.globalCompositeOperation='lighter';dab(x,y,s*.64,s*.5,'#ed400786');
 const img=art['fire_'+['a','b','c'][Math.floor(t/3+1002)%3]];
 if(img)c.drawImage(img,x-s*.87,y-s*.74,s*1.74,s*1.07);
 for(let i=1;i<11;i++)ray(x+s*(rand(i)-.5),y-s*((rand(i+11)+t*.036+18)%1)*.87,-1.39,3.9,1.8,'#ffae4d');
 c.restore()
}
function extras(o,t,alpha){
 if(alpha<.4||o.opacity<=.15)return;
 let [x,y]=o.box.chest,h=o.h,m=o.status;
 c.save();c.globalAlpha=alpha;
 if(!o.bad){
 if(o.scar&&!o.guard)wound(x,y,.64,38,o.scar===2,.42);
 if(m.bleed){for(let i=0;i<3;i++)ray(x+i*5-4,y+11,1.64,9+13*rand(i+4),2.1,'#95101b',.6);
 const z=(t*.04+22)%1;ray(x+1,y+28+z*z*37,1.5,7,3,'#d22622')}
 if(o.arrow){
   const r=o.bowEntry,d=o.pinAge??90;
   const sign=r?r.side*o.flip:Math.sign(o.arrow),a=r?.tilt??.12;
   const ang=(sign>0?a:PI-a)+o.lean+.036*Math.sin(d*1.8)*Math.exp(-d*.26);
   const [ax,ay]=heroEntry(o),size=(r?.length||o.h*.41)/144;
   const depth=lerp(23,r?.crit?94:54,sat(d,0,3.9));
   arrow(ax,ay,ang,size,false,depth);
   if(Math.abs(o.arrow)>1)arrow(ax,ay+21,ang-.18,size*.9,false,depth)
 }
 }else legacyWounds(o,t,alpha);

 prayerExtras(o,t,alpha);
 if(m.rageup||m.taunted||m.faith||m.luck||m.music||m.chorus)aura(x,y,h*.31,m.rageup?'#fb7425':m.taunted?'#ad75fa':m.chorus?'#51cea8':m.faith?'#99ecad':'#ffbd51',t);
 if(m.dazed&&!beastType(o.type)){
  c.fillStyle='#f4b4ff';c.font='bold 29px Georgia';c.fillText('♫',x-9,o.box.top-9+5*Math.sin(t*.27))
 }
 if(o.guard){const sx=x+o.dir*h*.16;ellipse(sx,y+18,h*.19,h*.36,'#f3d19b8a',3);dab(sx,y,h*.31,h*.5,'#ffe29b40')}
 if(m.mark||m.stunned||o.target){
   const xx=o.x,yy=Math.max(19,o.box.top-8);
   if(m.mark&&!o.bad){ellipse(x,y,37,37,'#ff7144',2.9);ellipse(x,y,28,28,'#ffbb67',1.8);gleam(x,y,.59,.56,.01)}
   if(o.target&&(!visibleHud||o.target!=='warrior'))emblem(xx+(visibleHud?70:0),yy,t,.62);
   if(m.stunned)for(let i=0;i<3;i++)gleam(xx+39*Math.cos(t*.21+2.094*i),yy+10*Math.sin(t*.21+2.094*i),.82,.28,.55)
 }
 c.restore()
}
function impact(S,q,t,k,index){
 const d=t-k;if(d< -3||d>24)return;
 const result=gbArrowCode(S,index,S.outcomeBy[q.id]),block=list(result,'block partial'),miss=result==='miss',minor=minorEnemy(S);
 const opponent=S.after[S.i],dir=q.x<opponent.x?-1:1;
 const [a,b]=q.box.chest;
 let x=a-(block?q.h*.15:0)*dir,y=S.id==='hamstring'?q.y-37:b;
 if(miss){
   c.save();c.globalAlpha=range(d,-3,0,5,15);
   for(let n=0;n<5;n++)ray(x-78*dir,y+n*13-23,-.31,61+n*9,1.7,'#f8eacc',.65);
   c.restore();return
 }
 if(block){
   if(d<0)return;
   let z=1-sat(d,5,18);c.save();c.globalAlpha=z;
   ellipse(x,y,49+2*d,81+2*d,'#ffe6a0',4);ellipse(x,y,58+3*d,92+3*d,'#efbc67c7',1.5);
   if(S.react==='passive'){path([[x-45,y-50],[x,y-63],[x+45,y-50],[x+39,y+18],[x,y+55],[x-39,y+18]],'#f7ce648a');gleam(x,y,z,1.6,.21)}
   sparks(x,y,d,.45,.83,25);gleam(x,y,z,.81,-.58);c.restore();return
 }
 if(S.melee&&!S.spin){
  const a=dir*(S.crit?.89:S.shadow?.16:.55),u=range(d,-3,0,2,10);
  if(u>0){
   c.save();c.translate(x,y);c.scale(dir,1);c.rotate(a*dir);c.globalAlpha=u;
   if(minor){c.scale(.71,.73);c.globalAlpha*=.68}
   const L=S.crit?267:194,dy=S.shadow?8:48;
   c.globalCompositeOperation='lighter';
   for(let [w,hue] of [[22,'#fa633d6d'],[9,S.shadow?'#b281fa':'#ffbe62'],[3,'#ffffd2']]){
    c.beginPath();c.moveTo(-L,-dy*1.3);c.quadraticCurveTo(6,dy-w,L*.53,dy*.89);c.quadraticCurveTo(-4,dy+w,-L,-dy*1.3);c.fillStyle=hue;c.fill()
   }
   c.restore()
  }
 }
 if(d<0)return;
 const z=1-sat(d,2,10);
 if(list(S.id,magicBall+' embers')){
  let ice=S.id==='icebolt';
  c.save();c.globalCompositeOperation='lighter';c.globalAlpha=1-sat(d,1,16);
  dab(x,y,180,184,ice?'#87dfff':'#ff5518');
  for(let i=0;i<10;i++)ray(x,y,i*2.4,(S.crit?175:95)*rand(i+6)+d*4,7,ice?'#b1edff':'#ffb43c');
  c.restore()
 }
 if(minor){
   gleam(x,y,z*.78,S.crit?.8:.48,S.melee?.57:-.22);
   sparks(x,y,d,.58,S.crit?.54:.36,low?5:10)
 }else{
   gleam(x,y,z,S.crit?1.29:.81,S.melee?.57:-.22);sparks(x,y,d,.58,S.crit?.84:.51,low?12:27)
 }
}
function lineFX(x1,y1,x2,y2,color,w){
 c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.strokeStyle=color;c.lineWidth=w;c.stroke()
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
function effects(S,units,t){
 if(packKind!=='bandits'&&beastEffects(S,units,t))return;
 const a=units[S.i],b=units[S.j],m=S.id,d=t-S.hit;
 if(t<0)return;
 if(isPotion(m)){
   if(S.input?.secondWind){if(d>-12&&d<30)aura(a.x,a.y-a.h*.4,a.h*.57,'#ffc65a',t);return}
   stockPotion(a,m,t);return
 }
 if(m==='spark'){archiveBolt(S,units,t);return}
 oldPrayer(S,units,t,t);
 if(S.outcome==='miss'&&S.aid)return;
 if(S.spin)vortex(a,t,range(d,-14,-5,19,39),true);
 if(S.shadow||m==='silence'){
  const h=S.before[S.i],q=S.after[S.i];
  const sd=shadowOffset(S,t);smoke(h.x,h.y,h.h,t,range(sd,-32,-20,-14,-6));smoke(q.x,q.y,q.h,t,(.89-.54*sat(sd,-10,-3))*range(sd,-19,-10,-6,13))
 }
 if(legacyPhysical(S,units,t,t))return;
 if(list(m,'aggro shout')){
   const [x,y]=a.box.eye;
   c.save();c.translate(x,y+21);c.scale(a.dir,1);
   for(let i=0;i<4;i++){
    const q=(d-i*4)/26;if(q<0||q>1)continue;
    c.globalAlpha=Math.sin(q*PI)*.9;c.beginPath();c.ellipse(5,0,42+q*435,32+q*221,0,-.8,.8);
    c.strokeStyle='#ffbc64';c.lineWidth=6-5*q;c.stroke()
   }
   c.restore();return
 }
 if(S.melee&&d<16&&d> -3)dust(a.x,a.y,d+3,-a.dir,.4);
 if(m==='guard'||m==='brace'){gleam(a.x+a.dir*50,a.y-144,range(d,-12,0,2,17),1.25,-.8);return}
 if(S.react==='second'&&d>10)aura(b.x,b.y-115,145,'#ffc65a',t);
 if(list(m,magicBall+' embers')){pyroAction(S,units,t);return}
 if(S.r==='bard'){
  const [x,y]=a.box.tip;
  const color=m==='anthem'?'#8efdda':'#ffce7d';
  for(let k of S.hits){
   let d=t-k+10;if(d<0||d>30)continue;
   let u=d/30;c.save();c.globalAlpha=Math.sin(PI*u);
   ellipse(x,y,32+175*u,23+135*u,color,3);
   for(let i=0;i<7;i++){
    let v=clamp((d-i*2)/14),goal=m==='riff'||m==='anthem'?units[friends[i%friends.length]]:b;
    if(S.flex&&beastType(goal.type)&&v>.78)continue;
    let xx=lerp(x,goal.x,v),yy=lerp(y,goal.y-goal.h*.69,v)-71*Math.sin(v*PI);
    c.fillStyle=color;c.font='bold 33px Georgia';c.fillText(i%2?'♪':'♫',xx,yy)
   }
   c.restore()
  }
 }
 if(S.aid)return;
 for(let [p,k] of S.hits.entries()){
  if((S.react==='second'||S.id==='faith')&&p>0)continue;
  let q=units[S.group[p]||S.j],d=t-k;
  if(S.shot&&d>=-6&&d<0){
   const x=a.x+a.dir*a.h*.47,y=a.y-a.h*.746,[bx,by]=heroEntry(q);
   const end=S.outcome==='miss'?[bx+164*a.dir,by-97]:[bx,by];
   let u=clamp(1+d/6);arrow(lerp(x,end[0],u),lerp(y,end[1],u)-Math.sin(u*PI)*18,Math.atan2(end[1]-y-56*Math.cos(u*PI),end[0]-x),a.h*.411/144,true)
  }
  impact(S,q,t,k,p)
 }
}


// 24 fps. Camera and actors keep running below these two graphic planes.
const ribbonFaces={"warriorM1": [212, 52, media45.src_inner429_0], "warriorF1": [212, 52, media45.src_inner429_1], "warriorF2": [212, 52, media45.src_inner429_2]};
function ribbonPortrait(key){
 const pack=ribbonFaces[key];
 if(!pack)return null;
 if(!pack.im){pack.im=new Image();pack.im.src=pack[2]}
 return pack.im.complete&&pack.im.naturalWidth?pack:null
}
function ribbonTint(id){
 if(list(id,'icebolt wisdom meditate arcana'))return ['#93d9ff','#f0fdff','#328ad6'];
 if(list(id,'heal revive royal'))return ['#90fadc','#e3ffe8','#23958e'];
 if(list(id,'silence shadowcrit'))return ['#dfabff','#fff1ff','#9d5cd3'];
 if(list(id,'riven hamstring armor shout'))return ['#ff8f62','#ffdaad','#ca3535'];
 return ['#ffc66d','#fff1c3','#eb642d']
}
// The tip of each sweep is solid ink. The long tail breaks into thinner strokes.
function ribbonPlane(t,start,arrive,depart,stop,dir,mx,my,w,h,tone,draw){
 if(t<=start||t>=stop)return;
 const p=clamp((t-start)/(arrive-start)),q=clamp((t-depart)/(stop-depart));
 const travel=dir*((q*q*q)*1660-(1-p)**3*1660);
 const v=(1-p)**2+q*q;
 const drift=clamp((t-arrive)/(depart-arrive)),half=w*.5,r=h*.5;
 const [gold,white,ochre]=tone;
 const eye=h<330,skew=eye?-.053:-.033;
 c.save();c.translate(mx+travel,my);c.transform(1,skew,0,1,0,0);
 const blade=(x,y,d,s,tint,dy=0)=>{
  c.beginPath();c.moveTo(x,y);c.lineTo(x+d*.24,y+s+dy*.24);c.lineTo(x+d,y+dy);
  c.lineTo(x+d*.31,y-s*.62+dy*.31);c.closePath();c.fillStyle=tint;c.fill()
 };
 const tip=eye?72:89;
 const box=[[-half+tip,-r],[half,-r],[half-tip,r],[-half,r]];
 c.save();c.scale(dir,1);
 // A low underpaint catches the speed trails before the leading edge arrives.
 for(let i=0;i<(low?12:28);i++){
    const k=rand(i+4),z=rand(i+85),edge=k>.5?1:-1;
    const x=half-tip*(1-2*Math.abs(.5-k))*.5-20;
    blade(x,h*(k-.5),150*v+z*120*v,1.8+6*v,i%2?gold+'a5':white+'c7',-edge*z*9);
    blade(-x+48,h*(k-.5),-(112+z*390)*v,1.3+6*v,i%4?ochre+'bb':'#140c17da',-edge*z*5)
 }
 c.restore();
 c.beginPath();box.forEach(pt=>c.lineTo(...pt));c.closePath();
 c.lineJoin='bevel';c.lineWidth=19;c.strokeStyle='#160e16b8';c.stroke();
 c.lineWidth=11;c.strokeStyle='#100910';c.stroke();c.lineWidth=2.8;c.strokeStyle=gold;c.stroke();
 c.save();c.clip();draw(drift,v);
 const shade=c.createLinearGradient(0,-r,0,r);
 shade.addColorStop(0,'#10081690');shade.addColorStop(.22,'#120b1600');
 shade.addColorStop(.79,'#120b1600');shade.addColorStop(1,'#11051290');
 c.fillStyle=shade;c.fillRect(-half,-r,w,h);
 c.scale(dir,1);
 // The speed lines lie over the plate at its edges only.
 for(let i=0;i<(low?15:35);i++){
  const z=rand(i+49),k=rand(i+315),a=(t*.028+rand(i+953))%1;
  let y=(i%2?1:-1)*r*(1-(.07+.37*v)*k);
  blade(a*(w+370)-half,y,-(85+260*z)*(1+v),.4+z*(1+6*v),i%4?white+'6a':ochre+'a4',y*.024)
 }
 c.restore();
 for(let i=0;i<(low?9:20);i++){
   const side=i%2?1:-1,seed=rand(i+817),z=rand(i+512);
   const x=(i%4<2?1:-1)*half*.94;
   const y=(r+2+seed*9)*side,d=-Math.sign(x)*(105+z*(i%3?262:495));
   blade(x,y,d,1+seed*5.2,i%3===1?'#0e0910e6':'#180e15ac',side*(seed-.78)*22);
   if(i%3)blade(x,y+side*3,d*.89,.55+z*1.1,i%4?gold+'e7':white,side*(seed-.72)*21)
 }
 for(let s of [-1,1]){
  const y=s*r,x=dir*(w*((t-start)*.041+(s>0?.72:.23))%w-half);
  blade(x,y,-dir*(230+v*400),1.4,white);
  gleam(x,y,.42,.51,0)
 }
 if(v>.05){
   c.globalCompositeOperation='lighter';c.globalAlpha=clamp(v*.74);
   dab(dir*(half-70),0,128,r*1.5,ochre+'c0');
 }
 c.restore()
}
function eyes(S,f){
 const left=S.before[S.i],right=S.before[S.j];
 if(f<64)ribbonPortrait(idle(left));
 if(f<=8||f>=64)return;
 c.save();c.globalAlpha=range(f,8,15,55,64);c.fillStyle='#130c1964';c.fillRect(0,0,W,H);c.restore();
 function strip(o,dir,start,depart){
  const hero=dir===1,key=idle(o),im=art[key],m=sk[key];
  const tone=hero?['#ffce7a','#fff9d3','#ed802d']:['#fe9569','#ffeaba','#d84227'];
  const [gold,white,ochre]=tone;
  ribbonPlane(f,start,start+9,depart,depart+8,dir,hero?699:901,hero?300:591,1472,248,tone,(d,v)=>{
    const x=dir*(-9+24*d),y=hero?-4:1;
    c.fillStyle=hero?'#291a24':'#30131c';c.fillRect(-740,-150,1480,300);
    dab(x+dir*175,0,650,402,hero?'#ffb53d':'#fb5a28');
    const rush=()=>{c.save();c.scale(dir,1);
      for(let i=0;i<(low?28:62);i++){
       const z=rand(i+432),k=rand(i+271),a=rand(i+135);
       const px=((f*.025+rand(i+349))*2010)%2010-820;
       const py=(z-.5)*297;
       const l=95+341*k,b=.7+4*a*a;
       c.globalAlpha=.18+k*.5;
       ray(px,py,Math.PI+.00031*py,l,b,i%4?gold:white,.035)
      }
      c.restore()
    };
    rush();
    if((key==='warriorM1'||key==='bandit_idle')&&art.gaze){
     const close=key==='warriorM1',pic=art.gaze;
     const z=(close?2.29:2.22)+.134*d;
     c.save();c.translate(x,y);c.transform(1,.053,0,1,0,0);
     const sx=close?837:0,sy=close?0:471;
     const eyeX=close?570:384,eyeY=close?197:126;
     c.drawImage(pic,sx,sy,835,468,-eyeX*z,-eyeY*z,835*z,468*z);
     c.restore()
    }else{
    const pack=hero?ribbonPortrait(key):null;
    const src=pack?pack.im:im;
    const eyex=pack?pack[0]:m[5]*im.width,eyey=pack?pack[1]:m[6]*im.height;
    const mag=pack?4.17:hero?9.42:o.type==='chief'?7.15:7.48;
    const scale=mag*(.985+.036*d);
    c.save();c.translate(x,y);c.transform(1,.053,0,1,0,0);
    c.imageSmoothingQuality='medium';
    c.drawImage(src,-eyex*scale,-eyey*scale,src.width*scale,src.height*scale);
    c.restore();}
    c.save();c.scale(dir,1);
    const grad=c.createLinearGradient(-750,0,750,0);
    grad.addColorStop(0,'#100711fd');grad.addColorStop(.31,'#10071103');
    grad.addColorStop(.66,'#15081000');grad.addColorStop(1,'#190812c2');
    c.fillStyle=grad;c.fillRect(-750,-129,1500,258);
    c.globalCompositeOperation='lighter';
    dab(130,23,151,238,hero?'#ffc0444d':'#f34c1b40');
    for(let i=0;i<(low?8:18);i++){
     const z=rand(i+135),a=(rand(i+832)+f*.017)%1;
     const ax=a*1670-810,ay=(z-.5)*244;
     if(Math.abs(ax)<180)continue;
     ray(ax,ay,-.04,4+52*rand(i+24),.6+rand(i+849)*1.6,i%2?gold+'c5':white+'b2',.01)
    }
    c.restore();
    const flash=range(f,start+2,start+7,start+8,start+14);
    gleam(x,y,.27+flash*.68,.76+flash*.76,-.023);
    c.save();c.globalCompositeOperation='lighter';
    ray(x,y,.022,58+flash*129,1.12,white,.72);
    dab(x,y,16,10,hero?'#ffb131b8':'#ff641cab');c.restore()
  })
 }
 strip(left,1,8,54);strip(right,-1,21,56)
}

// Colour is selected by the resolved ability, then by its caster.
// Offscreen buffers belong to this one caption, not to each character / turn.
const writtenName=(()=>{
const toneById={
 fireball:'fire',firebolt:'fire',firecrit:'fire',embers:'fire',icebolt:'frost',
 heal:'heal',royal:'heal',revive:'heal',armor:'strength',wisdom:'mana',
 mana:'mana',meditate:'mana',potionmp:'mana',potionhp:'heal'
};
const artTone={
 fire:['#fffddf','#ffd76f','#ff8521','#ce2510','#611001','#ff4308'],
 frost:['#ffffff','#cffaff','#8de3fa','#3076ae','#072849','#6fc9ff'],
 strength:['#fff7df','#ffaca4','#ff5454','#ae0d32','#3b061b','#fa1536'],
 mana:['#f5ffff','#abedff','#55adff','#1a57c6','#051644','#3277ff'],
 heal:['#fffffd','#fffbd3','#ffe68a','#d69933','#452e0e','#ffd56a'],
 warrior:['#fff5ce','#ff9271','#db3923','#791124','#390910','#dc192e'],
 archer:['#f1ffbf','#b4f689','#53c873','#218058','#0b3325','#56ca74'],
 priest:['#fffffa','#fffce6','#ffedaf','#e9b856','#42250f','#ffce6b'],
 mage:['#e8fcff','#a5e6ff','#51aaff','#4269cf','#09174a','#2c7afa'],
 rogue:['#f3eefa','#e2c4fb','#ae86cd','#7a56a7','#261331','#9063bb'],
 bard:['#ffeacb','#ffc5a1','#fe879f','#ce4976','#4c102f','#fc579d']
};
function scriptParticle(role,f,half,front){
 const colors=artTone[role];
 const N=({warrior:42,archer:18,mage:30,priest:23,bard:12})[role]||14;
 c.save();
 for(let i=front?0:1;i<N;i+=2){
  let s=i*107+47,a=rand(s),b=rand(s+1),j=rand(s+3),g=rand(s+6),
  u=(f-3-j*6)/(20+17*g),sg=(i%4<2)?-1:1;
  if(u<=0||u>=1)continue;
  const v=Math.sin(u*PI),fast=out(u);
  let x=(2*a-1)*half*1.14, y=sg*(42+v*53*b);
  c.save();c.globalAlpha*=v;
  if(role==='warrior'){
    const side=a>.5?1:-1;
    x=side*(half*(.26+g*.65)+fast*(74+91*b));y=sg*(36+fast*(10+b*68))+40*u*u;
    c.translate(x,y);c.rotate(side*sg*(.13+.73*g));
    c.scale(side,1);
    const r=1.6+7*j*j,L=5+(1-fast)*115*b+10*j;
    c.fillStyle=i%3?'#ae1425':'#fb4832';c.beginPath();c.moveTo(-L,0);c.quadraticCurveTo(r*2,-r*2,r,0);c.quadraticCurveTo(r*.6,r*1.5,-L,0);c.fill();
    c.fillStyle='#ff978d';c.beginPath();c.ellipse(0,-r*.38,r*.69,r*.21,0,0,7);c.fill()
  }else if(role==='archer'){
    x+=156-319*u; y+=11*Math.sin(u*6+j*6)+36*u;
    c.translate(x,y);c.rotate(j*5+u*3.1);c.scale(.66+1.1*b,.44+.83*Math.abs(Math.cos(5*u+8*a)));
    c.beginPath();c.moveTo(-17,0);c.quadraticCurveTo(-2,-16,20,-4);c.quadraticCurveTo(7,12,-17,0);c.fillStyle=g>.5?'#65ae48':'#3d8c57';c.fill();
    c.beginPath();c.moveTo(-17,0);c.quadraticCurveTo(-2,-16,20,-4);c.quadraticCurveTo(0,-3,-17,0);c.fillStyle=b>.38?'#b4df57':'#82bb4f';c.fill();
    c.beginPath();c.moveTo(-23,3);c.quadraticCurveTo(-8,-2,17,-4);c.strokeStyle='#dbed93';c.lineWidth=1.25;c.stroke()
  }else if(role==='bard'){
    x+=82-140*u;y=sg*81-72*u+Math.sin(5*u+j*4)*23;
    c.translate(x,y);c.rotate(.12*Math.sin(f*.18+i)+sg*.21);c.scale(.66+b*.7,.66+b*.7);
    dab(0,0,60,50,'#fc609997');c.fillStyle=i%3?'#ffb19e':'#fff0ac';c.strokeStyle='#381327';c.lineWidth=3;c.stroke(flexSigns[i%2]);c.fill(flexSigns[i%2])
  }else{
    x+=Math.sin(g*4+u*4)*34; y+=21-74*u;
    c.globalCompositeOperation='lighter';dab(x,y,16+10*j,21+19*j,colors[5]+'bd');
    ray(x,y,-1.47,6+18*j,1.7,colors[1],.72);
    ray(x,y,.08,3+10*b,1.1,colors[0],1);
  }
  c.restore()
 }
 c.restore()
}

function plate(w,h){
 const img=make(w,h),p=img.getContext('2d'),map=p.createImageData(w,h);
 return {img,p,map}
}
function tri(p,color,x,y,u,v,r,s){
 p.fillStyle=color;p.beginPath();p.moveTo(x,y);p.lineTo(u,v);p.lineTo(r,s);p.closePath();p.fill()
}
// Sample once per inscription. Flames ignite on ascenders, icicles stay attached to the actual letters.
function edges(path,w){
 const n=Math.ceil(w/3),p=make(n,62).getContext('2d',{willReadFrequently:true});
 p.setTransform(1/3,0,0,1/3,0,31);
 p.fill(path,'evenodd');
 const px=p.getImageData(0,0,n,62).data,up=new Int8Array(n),down=new Int8Array(n);
 for(let i=0;i<n;i++){
  let hi=31,lo=31;
  for(let j=0;j<62;j++)if(px[4*(i+j*n)+3]>71){hi=Math.min(hi,j);lo=Math.max(lo,j)}
  up[i]=(hi-31)*3;down[i]=(lo-30)*3;
 }
 return {up,down}
}
function crystal(p,glyph,w,rims){
 p.save();p.clip(glyph,'evenodd');
 // Individual light and dark faces cut through the bevel.
 for(let i=0;i<w/9;i++){
  const x=rand(50+i)*w,y=rand(200+i)*125-58;
  const dx=16+rand(300+i)*55;
  tri(p,i%4?'#f2ffff68':'#19528c5d',x-13,y+11,x+dx*.48,y+28,x+dx,y-31)
 }
 p.restore();
 for(let i=2;i<rims.up.length-2;i++){
  const x=i*3,top=rims.up[i],base=rims.down[i],m=rand(3001+i*3);
  if(top<-31&&m>.41){
   tri(p,'#a2f5ffcf',x-4,top-3,x+6,top-1,x+8*m-4,top-4-6*m*m);
   tri(p,'#ffffffcc',x-5,top-1,x+5,top,x+1,top-10*m)
  }
  if(base>39&&m<.24){
   const len=6+32*rand(140+i)**2,dx=1.8+4*rand(400+i),tip=x-1;
   tri(p,'#75c5ed',x-dx,base,x+dx,base-2,tip,base+len);
   tri(p,'#e8ffff',x-dx,base,x-1,base+2,tip,base+len);
   tri(p,'#3183b0cc',x+dx,base-2,x+1,base+8,tip,base+len);
  }
 }
}
let current=null;
function matrix(glyph,w,h,kind){
 const z=h*(low?.72:1.17),wide=Math.ceil((w+110)*z),high=Math.ceil(232*z);
 if(current&&current.glyph===glyph&&current.kind===kind&&current.z===z)return current;
 const img=make(wide,high),p=img.getContext('2d'),tone=artTone[kind];
 const [top,mid,ink,base,rim,glow]=tone;
 const rims=kind==='frost'||kind==='fire'?edges(glyph,w):null;
 p.setTransform(z,0,0,z,(wide-w*z)/2,high/2);
 p.lineJoin='round';p.lineCap='round';
 if(!list(kind,'warrior archer rogue bard')){
   p.save();p.shadowBlur=16*z;p.shadowColor=glow;p.strokeStyle=glow;p.lineWidth=9;p.stroke(glyph);p.restore();
 }
 p.save();p.translate(2,5);p.strokeStyle='#100911';p.lineWidth=10;p.stroke(glyph);p.restore();
 p.lineWidth=9;p.strokeStyle='#120912';p.stroke(glyph);
 p.lineWidth=6.5;p.strokeStyle=mid;p.stroke(glyph);p.lineWidth=4.5;p.strokeStyle=rim;p.stroke(glyph);
 const tint=p.createLinearGradient(0,-62,0,65);
 for(const [f,color] of [[0,mid],[.28,top],[.5,mid],[.56,ink],[.9,base],[1,mid]])tint.addColorStop(f,color);
 p.fillStyle=tint;p.fill(glyph,'evenodd');
 if(kind==='frost')crystal(p,glyph,w,rims);
 const work=make(wide,high),ctx=work.getContext('2d');
 current={kind,glyph,w,h,z,rims,img,ctx,work,wide,high};
 return current
}
function impression(print,shine,fog){
 const {img,work,wide,high,ctx:p,z,w}=print;
 let frame=img;
 if(shine>0&&shine<1||fog){
  p.globalCompositeOperation='copy';p.drawImage(img,0,0);
  if(shine>0&&shine<1){
   const x=(wide-w*z)/2+lerp(-125,w+125,shine)*z;
   p.globalCompositeOperation='source-atop';
   const light=p.createLinearGradient(x-127*z,high*.33,x+130*z,high*.66);
   light.addColorStop(0,'#fffde500');light.addColorStop(.54,'#fffde572');light.addColorStop(1,'#fffde500');
   p.fillStyle=light;p.fillRect(x-169*z,0,338*z,high)
  }
  if(fog){
   p.globalCompositeOperation='destination-in';
   p.drawImage(fog,-(w+414)*z/2+wide/2,high/2-166*z,(w+414)*z,332*z)
  }
  p.globalCompositeOperation='source-over';frame=work;
 }
 c.drawImage(frame,-wide/z/2,-high/z/2,wide/z,high/z)
}
let smolder;
function blaze(print,f){
 const {w,rims}=print;
 if(!smolder||smolder.low!==low)smolder={low,...plate(low?198:326,low?29:49)};
 const {p,img,map}=smolder,px=map.data,n=img.width,m=img.height;
 const max=rims.up.length-1,dy=143/m;
 // Reuse the 24 fps heat map across display refreshes. Sparks keep subframe timing.
 const ff=Math.round(f);
 if(print.fireFrame!==ff){
  print.fireFrame=ff;
  for(let j=0,k=0;j<m;j++){
   const py=dy*j-165,y=py*.021+ff*.145;
   for(let i=0;i<n;i++,k+=4){
    const x=(i/n)*(w+90)-45;
    const wind=turbulence(x*.023+y*.77,y*.85)-.5,warp=turbulence(x*.051+wind*1.3,y*1.58+79)-.5;
    const v=x+34*wind+12*warp+(py+50)*.23,u=v*.051;
    const ix=Math.floor(v/3);
    const summit=rims.up[clamp(ix,0,max)];
    const ambient=(py-3)/89;
    const level=summit<-21&&ix>=0&&ix<=max?(py*.91-summit*.92)/84:ambient;
    const heat=.49+level*.89+.91*(turbulence(u*.94,y*.63+wind*.5)-.5)+.68*warp+.34*(turbulence(u*2.1+wind,y*2.8+warp*.61)-.5);
    const a=clamp(heat*6)*sat(j,0,7)*(1-sat(j,m-8,m))*sat(x,-45,-13)*(1-sat(x,w+12,w+45));
    px[k]=184+356*heat;px[k+1]=6+heat*376;px[k+2]=Math.max(0,heat-.49)*478;px[k+3]=248*a;
   }
  }
  p.putImageData(map,0,0);
 }
 dab(0,-38,w*.68,139,'#ff330662');
 c.drawImage(img,-w/2-45,-165,w+90,143);
 // Hand-shaped tips split off, drift and die as each plume rises.
 for(let i=0;i<w/23;i++){
  const x=ixTip(i),y=rims.up[Math.floor(x/3)];
  if(!y||y>-27)continue;
  const b=rand(223+i),u=(rand(333+i)+f*(.063+b*.019))%1;
  const L=12+u*(46+32*b),r=(10+9*b)*(1-u*.53),k=(Math.sin(9*u*.63+i*4)*.65+.83)*r;
  c.save();c.globalAlpha*=Math.sin(PI*u);c.translate(x-w*.5,y+6);
  c.beginPath();c.moveTo(-r,0);c.bezierCurveTo(-r*1.3,-L*.33,k*1.16,-L*.53,k*.92,-L);
  c.bezierCurveTo(k*2.33,-L*.48,-r*.37,-L*.52,r,0);
  c.fillStyle=i%2?'#ff7b0a':'#ffb111';c.fill();
  c.beginPath();c.moveTo(-r*.73,0);c.quadraticCurveTo(-r*.53,-L*.42,k,-L*.67);
  c.quadraticCurveTo(k*.61,-L*.34,r*.6,0);c.fillStyle='#fff284';c.fill();
  c.restore()
 }
 function ixTip(i){return i*23+12*rand(225+i)}
 c.save();c.globalCompositeOperation='lighter';
 for(let i=0;i<(low?26:43);i++){
  const a=rand(80+i),u=(rand(10+i)+f*(.028+.018*a))%1;
  const x=(rand(141+i)-.50)*w*1.12+Math.sin(u*3+i)*29+32*u;
  const y=(i%5?-24:57)-125*u;
  c.save();c.globalAlpha*=Math.sin(PI*u);
  if(i%3===0)dab(x,y,19,13,'#ff6005af');
  ray(x,y,-1.31+.39*Math.sin(i+f*.17),3+10*a,.8+1.5*a,i%3?'#ffa51f':'#ffdc58',.42);c.restore()
 }
 c.restore()
}
function coldAir(print,f){
 const {w}=print;
 c.save();c.globalCompositeOperation='lighter';
 for(let i=0;i<7;i++){
  const x=(i/6-.5)*w+23*Math.sin(f*.09+i);
  dab(x,48+Math.sin(i+f*.059)*31,w*.25,44+41*rand(i+50),'#1786a244',-.12*Math.sin(i+f*.1))
 }
 c.restore();
 for(let i=0;i<(low?24:41);i++){
  const a=rand(313+i),u=(rand(17+i)+f*(.018+.024*a))%1;
  const x=(rand(523+i)-.5)*w*1.21-116*u+48;
  const y=i%3?-106+u*77:47+u*87;
  c.save();c.globalAlpha*=Math.sin(u*PI);c.translate(x,y);c.rotate(.4-f*.038+i+u);
  if(i%4===0){
   const k=.43+.88*a;c.scale(k,k);
   tri(c,'#56aedb',0,-18,8,1,0,20);
   tri(c,'#aff6ff',-5,3,0,-18,0,20);
   tri(c,'#fff',-5,3,0,-18,2,1);
   tri(c,'#88d5e7',0,1,0,-18,8,1)
  }else{
   if(i%5===1)dab(0,0,21,21,'#85ffffcc');
   ray(0,0,-1.26,7*a+4,1.55,'#fff',.78);
   ray(0,0,.32,3*a+3,1.35,'#b7faff',.97)
  }
  c.restore()
 }
}

let mist;
function inShadow(print,f,duration){
 const {w}=print;
 if(!mist||mist.low!==low){
  const ww=low?132:220,hh=low?33:54;
  mist={low,plume:plate(ww,hh),stencil:plate(ww,hh)}
 }
 f=Math.round(f);
 const stamp=f+':'+w+':'+duration;
 if(mist.stamp===stamp){
  c.drawImage(mist.plume.img,-(w+414)/2,-166,w+414,332);
  return mist.veil
 }
 mist.stamp=stamp;
 const {plume,stencil}=mist,dst=plume.map.data,mask=stencil.map.data;
 const n=plume.img.width,m=plume.img.height;
 const entry=sat(f,1,12),exit=sat(f,duration-12,duration-2),strength=entry*(1-exit);
 const whole=entry===1&&!exit,drift=f*.109;
 for(let j=0,k=0;j<m;j++){
  const dy=j/m-.5,y=dy*6+drift*.53;
  for(let i=0;i<n;i++,k+=4){
   const dx=i/n-.5,x=dx*(w+414)*.018-drift;
   const wall=turbulence(x*.58-y*.17,y*.72+24)-.5,warp=turbulence(x*.98+y*.27,y-wall*2.1+83)-.5;
   const u=x+wall*1.47,v=y+warp*.91;
   const fold=turbulence(u*1.7-drift*1.09,v*2.1+wall*1.75)-.5;
   const fringe=turbulence(u*3+fold*1.3,v*5+wall-warp)-.5;
   const chisel=wall*.49+warp*.42+fold*.32+fringe*.16;
   const softness=.35+chisel*.8-Math.abs(dy+.16*wall)*.89;
   const alpha=clamp(softness*4.2)*(1-sat(Math.abs(dx),.33,.5))*(1-sat(Math.abs(dy),.35,.5));
   const light=clamp(.25+chisel*.78-(dy+.07)*.51+.54*fold+.36*fringe);
   dst[k]=22+light*148;dst[k+1]=12+light*136;dst[k+2]=42+light*149;dst[k+3]=alpha*(234-strength*58);
   if(!whole){
    const h=.5+dx*.75+chisel*.75;
    mask[k+3]=255*sat(entry*1.65-.32-h,0,.22)*(1-sat(exit*1.65-.27-h,0,.22));
   }
  }
 }
 plume.p.putImageData(plume.map,0,0);
 c.drawImage(plume.img,-(w+414)/2,-166,w+414,332);
 if(!whole)stencil.p.putImageData(stencil.map,0,0);
 mist.veil=whole?null:stencil.img;return mist.veil
}
function traces(w,t,N){
 const pulse=1-sat(t,2,12)+sat(t,N-13,N-4);
 c.save();
 for(let i=0;i<(low?9:19);i++){
  const x=(rand(12+i)-.5)*w*1.17+t*(rand(122+i)-.5)*9,y=(i%2?-1:1)*(30+rand(i+65)*41)-.91*t+13;
  const k=rand(i+90);
  c.save();c.globalAlpha*=.22+pulse*.74;c.translate(x,y);c.rotate(.18*Math.sin(t*.13+i));
  dab(0,0,109+k*145,32+k*42,i%3?'#bd94cfba':'#2c203af5');
  c.beginPath();c.moveTo(-120,0);
  c.bezierCurveTo(-41,-21+37*Math.sin(t*.11+i),21,31,86,-7);
  c.bezierCurveTo(109,-19,105,-10,89,-6);
  c.bezierCurveTo(17,24,-47,-17+29*Math.sin(t*.11+i),-120,0);
  c.fillStyle='#b69eccb4';c.fill();
  c.restore()
 }
 c.restore()
}
// Protective, healing and mana prayers share their gold filigree, but the light travelling through it changes.
function prayer(kind,w,t,front){
 const heal=kind==='heal',strength=kind==='strength';
 const hues=heal?['#25ef83','#12fa90','#8affab','#f4ffd5']:strength?['#f70d32','#ff3a41','#ff7b6a','#ffebb9']:['#1f62ff','#3ebfff','#8fddff','#dbf7ff'];
 const base=(front?65:-58),span=w*.57;
 c.save();c.globalCompositeOperation='lighter';
 if(!front)for(let j=0;j<6;j++){
  const x=(j/5-.5)*w-16+28*Math.sin(t*.11+j);
  dab(x,Math.cos(j+t*.051)*33,w*.17,106,hues[0]+'5e')
 }
 if(heal)c.globalCompositeOperation='source-over';
 for(let j=0;j<2;j++){
  const y=base+j*6,sg=(front?-1:1)*(j?-1:1),z=t*.14+sg+j*.45;
  const band=c.createLinearGradient(-span,0,span,0);
  for(const [at,a] of [[0,'00'],[.33,'c2'],[.54,'38'],[.78,'c5'],[1,'00']])band.addColorStop(at,hues[j+1]+a);
  c.fillStyle=band;
  const u=Math.sin(z+1)*56,v=Math.cos(z)*43;
  c.beginPath();c.moveTo(-span,y);
  c.bezierCurveTo(-span*.32,y+u,span*.38,y+v,span,y-4);
  c.bezierCurveTo(span*.38,y+v+sg*3,-span*.32,y+u+sg*9,-span,y);c.fill()
 }
 const n=low?25:40;
 for(let i=front?0:1;i<n;i+=2){
  const q=rand(i*65+3),a=rand(i*65+13),b=rand(i*65+11);
  const d=(a+t*(.02+.013*b))%1;
  const x=(q-.5)*w*1.17+13*Math.sin(t*.1+i),y=133-d*258;
  c.save();c.globalAlpha*=Math.sin(d*PI)*(front&&Math.abs(y)<37?.30:1);
  c.translate(x,y);
  if(i%2||heal)dab(0,0,45*b+12,36*b+12,hues[0]+'af');
  if(strength){
   const u=37+55*b,v=5+6*b;
   tri(c,'#f727365e',-v,6,v,6,0,-u);
   tri(c,'#ff676baf',-v*.61,4,0,0,0,-u*.77);
   tri(c,'#ffa471bc',0,0,v*.52,6,0,-u*.41);
  }else if(heal&&i%3===1){
   c.rotate(.28-d*2.35+i);
   const h=8+14*b;
   c.fillStyle='#26e67bdc';c.beginPath();c.moveTo(-h,0);c.quadraticCurveTo(3,-h*.73,h,-3);c.quadraticCurveTo(1,h*.8,-h,0);c.fill();
   ray(0,0,-.09,h,1.55,'#f0ffb1',.95)
  }else{
   c.rotate(.07+Math.sin(t*.12+i)*.12);
   ray(0,0,-PI*.5,7+20*b,2.5+b,hues[2],.93);
   ray(0,0,0,3+9*b,1.9,hues[3],1);
  }
  c.restore()
 }
 c.restore()
}
return function writtenName(S,t,title,y,maxWidth=1390){
 const role=S.foe?'warrior':S.r,kind=toneById[S.id]||role;
 const N=S.pass?31:S.banner;
 if(t<=0||t>=N)return;
 const b=S.before[S.i],my=b.y-b.h*.53;
 const [glyph,w]=title;
 const inset=y===0;
 // Short captions can grow vertically as well. Keep both the first
 // capital and the last swash inside the plate throughout the landing.
 const h=Math.min(inset?1.17:S.pass?1.95:2.02,maxWidth/w);
 const stretch=inset?1:clamp(maxWidth/(w*h),1,1.22),half=h*stretch*w*.5;
 const Y=y??(S.pass?447:my<370?648:my<570?Math.min(711,865-88*h):visibleHud?Math.max(311,161+84*h):268);
 const rogue=kind==='rogue',praying=list(kind,'heal mana strength');
 const p=clamp(t/8),q=clamp((t-N+6)/6),shine=clamp((t-(rogue?9:6))/(rogue?13:17));
 const print=matrix(glyph,w,h,kind);
 c.save();
 c.translate(800+(rogue?0:(S.pass?-1:1)*(1510*(1-p)**3-26*Math.sin(p*PI)-1570*q**3)),Y);
 c.globalAlpha*=sat(t,0,4)*(1-sat(t,N-6,N));
 c.rotate(S.pass?-.053:-.043);c.transform(1,0,-.06,1,0,0);
 const classic=list(kind,'archer warrior bard priest mage');
 if(classic)scriptParticle(kind,t,half,false);
 c.save();c.scale(h*stretch,h);
 let veil=null;
 if(rogue)veil=inShadow(print,t,N);
 else if(kind==='fire')blaze(print,t);
 else if(kind==='frost')coldAir(print,t);
 else if(praying)prayer(kind,w,t,false);
 else if(kind==='mage')for(let j=0;j<3;j++){
  c.strokeStyle='#77cdfbcc';c.lineWidth=1.8;
  c.beginPath();c.ellipse(w*(-.32+.31*j),0,44+10*j,83,-.52,t*.15+j,t*.15+j+PI*1.47);c.stroke()
 }
 impression(print,shine,veil);
 if(rogue)traces(w,t,N);
 if(praying)prayer(kind,w,t,true);
 c.restore();
 if(classic)scriptParticle(kind,t,half,true);
 if(!rogue&&(!classic||kind==='mage'||kind==='priest')&&p>=.8&&q<.1)gleam(lerp(-half,half,shine),-41*h,.7,.64,-.15);
 c.restore()
}
})();

// Artwork, paths, 24fps timings and sound use the supplied Guard Title / Bogatyr HTMLs.
// The masked drow layer was exported from the original sprite() canvas, at its native size.
const [preloadTitle,titleAssets,titleCard,procCaption]=(()=>{
const PI=Math.PI,TAU=PI*2,cl=t=>Math.max(0,Math.min(t,1)),ease=t=>cl(t)**2*(3-2*cl(t)),mix=(x,y,p)=>x+p*(y-x);
let seed=23541;const R=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),rand=(a,b)=>mix(a,b,R());
function poly(g,c,pts){g.fillStyle=c;g.beginPath();g.moveTo(pts[0],pts[1]);for(let i=2;i<pts.length;i+=2)g.lineTo(pts[i],pts[i+1]);g.closePath();g.fill()}
function glow(g,x,y,w,h,c,z){if(w<=0||h<=0||z<=0)return;g.save();g.translate(x,y);g.scale(w,h);let s=g.createRadialGradient(0,0,0,0,0,1);s.addColorStop(0,c);s.addColorStop(1,c.slice(0,7)+'00');g.globalAlpha*=cl(z);g.fillStyle=s;g.fillRect(-1,-1,2,2);g.restore()}
function metal(g,a,b,c,d,colors){let z=g.createLinearGradient(a,b,c,d);for(let [n,v] of colors)z.addColorStop(n,v);return z}
const guard=(()=>{
const mode=0;
// Keep the particle seed that followed the archived floor drawing.
for(let i=0;i<2050*5;i++)R();
const air=Array.from({length:57},(_,i)=>[rand(322,675)*(i%2?1:-1),rand(-1,1),rand(120,560),rand(1,6),rand(.12,.7)]);
const dirt=Array.from({length:77},(_,i)=>{
 let s=i%2?1:-1,k=i<16,r=k?rand(11,34):rand(2,10),v=rand(220,1020),h=rand(270,1100);
 return {s,r,v,h,ang:rand(0,6),delay:rand(0,.085),spin:rand(-10,10),z:rand(-28,82),u:rand(.58,1.33)}});
const dust=Array.from({length:64},(_,i)=>[i%2?1:-1,rand(130,800),rand(35,180),rand(24,110),rand(.0,.12),rand(.3,.78)]);
const cracks=Array.from({length:16},(_,i)=>{let a=(i+R())/16*TAU,l=rand(212,645);return Array.from({length:8},(_,j)=>{let n=j*l/7;return [Math.cos(a)*n+rand(-17,17),Math.sin(a)*n*.207+rand(-7,7)]})});
function chunk(g,x,y,r,a,f){
 g.save();g.translate(x,y);g.rotate(a);g.scale(r,r*f);
 poly(g,'#1b1318',[-1.13,0,-.62,-.77,.4,-.91,1.1,-.22,.55,.86,-.65,.56]);
 poly(g,'#79513b',[-1.08,0,-.61,-.74,.37,-.88,.83,-.44,.3,-.04,-.55,.17]);
 poly(g,'#b8845b',[-1.08,0,-.61,-.74,.37,-.88,-.45,-.49]);
 poly(g,'#402a25',[.3,-.04,.83,-.44,1,-.2,.55,.8]);g.restore()
}
function drawBase(g,sprite,t,w,h,transparent=false){
 g.save();g.imageSmoothingQuality=low?'low':'medium';g.scale(w/1920,h/1080);
 let a=t-.5,p=cl((t-.095)/.405),fade=1-ease((a-1.175)/.44),hit=a>=0?Math.exp(-a*15):0;
 g.translate(960+hit*9*Math.sin(a*155),932+hit*25*Math.sin(a*109));

 if(t<.045||a>1.97){g.restore();return}
 let y=a<0?-1090*(1-.14*p-.86*p*p):Math.min(24,a*716);
 glow(g,0,4,430,38,'#090307',cl(1+y/570)*fade);
 if(a>=0){
 g.save();g.globalAlpha=1-ease((a-1.18)/.71);
 glow(g,0,0,690,152,'#ffc594',.65*Math.exp(-a*4));
 for(let line of cracks){for(let i=1;i<8&&i<=1+a*57;i++){let [x,y]=line[i-1],[u,v]=line[i],d=(8-i)*1.54;poly(g,'#b5815966',[x,y-d,u,v-d*.2,u,v+1,x,y]);poly(g,'#110e12',[x,y-d*.48,u,v-d*.22,u,v+d*.24,x,y+d*.53])}}
 g.restore()}
 let wind=ease((t-.055)*5)*(1-ease((a+.01)/.30));
 if(wind>0){
 g.save();glow(g,0,y-447,756,921,'#cf9769',wind*.39);
 for(let [x,k,l,d,o] of air){let q=((k+2+t*1.42)%1),j=(a<0?y*.85:1200*a)-q*1040;
 g.globalAlpha=wind*o*(1-(Math.abs(x)-322)/366);
 poly(g,k>.38?'#ffe0b4':'#c1c3ce',[x*1.07,j-l,x-d,j-l*.4,x,j,x+d*.35,j-l*.4])}
 g.restore()}
 if(fade>0){
 g.save();g.globalAlpha=fade;
 if(a<0&&p>.36)for(let i=3;i>0;i--){g.globalAlpha=.065;g.drawImage(sprite,-303,y-891-i*33,610,920)}
 g.globalAlpha=fade;g.drawImage(sprite,-303,y-891,610,920);g.restore()}
 if(a>=0){
 g.save();g.globalAlpha=1-ease((a-1.23)/.64);
 glow(g,0,-6,436,194,'#ffb873',.99*Math.exp(-a*8));
 for(let s of [-1,1]){g.save();g.scale(s,1);
 for(let i=0;i<11;i++){
 const q=i/10,D=cl(a*6.5),x=35+D*(124+q*467),z=-D*(2+Math.abs(Math.sin(i*55))*192)*(1-q*.72);
 g.save();g.globalAlpha*=1-ease((a-.048)/.21);
 poly(g,i%2?'#c48355':'#ffdda3',[22,0,x*.56,z*.68-16,x,z,x*.38,z*.24]);g.restore()}
 g.restore()}
 for(let [s,v,h,r,delay,o] of dust){
 let u=a-delay;if(u<0)continue;let k=1-Math.exp(-u*3.5),x=s*(21+v*k),z=-h*k+r*.31-29*u,b=r*(.16+k*1.13);
 glow(g,x,z,b*1.88,b*.83,'#c79366',o*Math.exp(-u*2.4));glow(g,x,z+18,b*1.58,b*.59,'#6c4a3a',.7*Math.exp(-u*1.75))}
 for(let i=0;i<dirt.length;i++){
 let {s,r,v,h,ang,delay,spin,z,u}=dirt[i],b=a-delay;if(b<0)continue;
 let T=h/1500,l=Math.min(T,b),j=Math.min(h/5400,Math.max(0,b-T)),x=s*(22+v*(l+.46*j)),Y=-(h*l-1500*l*l)-(.278*h*j-1500*j*j)+z*(l/T);
 glow(g,x,z*l/T,r*1.9,r*.28,'#100b0d',cl(1+(Y-z)/290)*.87);
 chunk(g,x,Y,r,ang+spin*(l+j),u)}
 for(let j=0;j<18;j++){let x=(j%2?1:-1)*(9+Math.floor(j/2)*20);chunk(g,x,17+Math.sin(j*7)*10,(23-j*.86)*ease(a*19),j*17,.57)}
 g.restore()}
 g.restore()
}

const word0=[new Path2D("M0.0 -59.5H70.21L73.78 -26.18L51.17 -47.6H29.75V51.17L38.08 60.69H0.0L5.95 51.17V-49.98L0.0 -59.5ZM82.78 51.0 112.78 -39.0 108.78 -46.0 126.78 -56.0 156.78 51.0H123.78L129.78 44.0L114.78 -17.0L97.78 43.0L102.78 51.0H82.78ZM166.78 -50.0H200.78L195.78 -42.0L210.78 -2.0L224.78 -42.0L219.78 -50.0H239.78L210.78 29.0Q200.78 54.0 178.78 54.0L168.78 33.0L188.78 38.0L199.78 25.0L166.78 -50.0ZM247.78 -50.0H280.78L276.78 -43.0L290.78 -14.0L306.78 -42.0L302.78 -50.0H322.78L296.78 -3.0L322.78 51.0H288.78L293.78 44.0L278.78 12.0L260.78 44.0L265.78 51.0H245.78L272.78 1.0L247.78 -50.0ZM331.78 51.0 361.78 -39.0 357.78 -46.0 375.78 -56.0 405.78 51.0H372.78L378.78 44.0L373.78 24.0H351.78L345.78 45.0L350.78 51.0H331.78ZM354.78 13.0H370.78L363.78 -17.0L354.78 13.0ZM484.78 -50.0 479.78 -42.0V43.0L484.78 51.0H454.78L459.78 43.0V9.0H453.78L435.78 51.0H410.78L434.78 5.0Q416.78 -2.0 416.78 -24.0Q416.78 -50.0 446.78 -50.0H484.78ZM459.78 -40.0H452.78Q436.78 -40.0 436.78 -23.0Q436.78 -2.0 452.78 -2.0H459.78V-40.0ZM579.81 -63.07Q622.65 -63.07 622.65 0.0Q622.65 64.26 579.81 64.26Q536.97 64.26 536.97 0.0Q536.97 -63.07 579.81 -63.07ZM579.81 -51.17Q561.96 -51.17 561.96 0.0Q561.96 52.36 579.81 52.36Q597.66 52.36 597.66 0.0Q597.66 -51.17 579.81 -51.17ZM634.03 -50.0H695.03L697.03 -26.0L679.03 -40.0H659.03V-14.0H671.03Q700.03 -14.0 700.03 18.0Q700.03 51.0 670.03 51.0H634.03L639.03 43.0V-42.0L634.03 -50.0ZM659.03 -4.0V41.0H665.03Q679.03 41.0 679.03 18.0Q679.03 -4.0 665.03 -4.0H659.03ZM748.03 -53.0Q784.03 -53.0 784.03 0.0Q784.03 54.0 748.03 54.0Q712.03 54.0 712.03 0.0Q712.03 -53.0 748.03 -53.0ZM748.03 -43.0Q733.03 -43.0 733.03 0.0Q733.03 44.0 748.03 44.0Q763.03 44.0 763.03 0.0Q763.03 -43.0 748.03 -43.0ZM795.03 -50.0H835.03Q860.03 -50.0 860.03 -22.0Q860.03 -1.0 843.03 9.0L820.03 20.0V43.0L827.03 51.0H795.03L800.03 44.0V-43.0L795.03 -50.0ZM820.03 8.0 830.03 3.0Q840.03 -3.0 840.03 -24.0Q840.03 -41.0 825.03 -41.0H820.03V8.0ZM906.03 -53.0Q942.03 -53.0 942.03 0.0Q942.03 54.0 906.03 54.0Q870.03 54.0 870.03 0.0Q870.03 -53.0 906.03 -53.0ZM906.03 -43.0Q891.03 -43.0 891.03 0.0Q891.03 44.0 906.03 44.0Q921.03 44.0 921.03 0.0Q921.03 -43.0 906.03 -43.0ZM953.03 -50.0H983.03L978.03 -42.0V-7.0H1004.03V-42.0L999.03 -50.0H1029.03L1024.03 -42.0V43.0L1029.03 51.0H999.03L1004.03 43.0V4.0H978.03V43.0L983.03 51.0H953.03L958.03 43.0V-42.0L953.03 -50.0ZM1038.03 51.0 1068.03 -39.0 1064.03 -46.0 1082.03 -56.0 1112.03 51.0H1079.03L1085.03 44.0L1080.03 24.0H1058.03L1052.03 45.0L1057.03 51.0H1038.03ZM1061.03 13.0H1077.03L1070.03 -17.0L1061.03 13.0Z"),1112.03];
function lettering(g,t,id){
 const [word,w]=word0
 let e=cl((t-.25)/.23),land=t-.48,thump=land<0?0:Math.exp(-land*19),size=1+.029*thump
 let xx=(1-e)**2*1760-21*Math.sin(e*PI)
 g.save();g.translate(xx,0);g.scale(1660/w*size,1.83*size);g.translate(-w*.5,0)
 g.lineJoin='round';g.lineWidth=11;g.strokeStyle='#120810';g.stroke(word);g.save();g.translate(0,5);g.lineWidth=6;g.strokeStyle='#41000a';g.stroke(word);g.fillStyle='#45010b';g.fill(word,'evenodd');g.restore()
 g.lineWidth=2.2;g.strokeStyle='#8a3211';g.stroke(word)
 g.fillStyle=metal(g,0,-66,0,69,[[0,'#ffe19c'],[.33,'#fff7ce'],[.67,'#ffe6a0'],[.95,'#f9b756'],[1,'#fff5b6']]);g.fill(word,'evenodd')
 let shine=cl((t-.49)/.57)
 if(shine>0&&shine<1){
 let sx=mix(-260,w+260,shine)
 g.clip(word,'evenodd');g.fillStyle=metal(g,sx-135,0,sx+135,92,[[0,'#ffffee00'],[.51,'#ffffff'],[1,'#ffffee00']]);g.fillRect(-50,-100,w+100,200)}
 g.restore()
}
function draw(g,s,t,w,h,overlay=false){
 drawBase(g,s,t,w,h,overlay);
 const u=t-(mode?1.36:.718),k=ease(u/.19)*(1-ease((t-(mode?2.37:1.76))/.36));
 if(k<=0)return;
 g.save();g.scale(w/1920,h/1080);g.translate(960,mode?786:733);g.globalAlpha=k;
 glow(g,0,3,893,232,'#10020a',.98);
 glow(g,0,15,787,131,'#2a0104',.91);
 glow(g,0,0,847,65,'#ff3f0e',.39*Math.exp(-Math.abs(u-.23)*9));
 lettering(g,u+.25,mode);
 g.restore()
}

return draw;
})();
const normal=(()=>{seed=23541;
const letters={
 "Г": [
  "M0 -50H59L62 -22L43 -40H25V43L32 51H0L5 43V-42L0 -50Z",
  62
 ],
 "Л": [
  "M0 51 30 -39 26 -46 44 -56 74 51H41L47 44L32 -17L15 43L20 51H0Z",
  74
 ],
 "У": [
  "M0 -50H34L29 -42L44 -2L58 -42L53 -50H73L44 29Q34 54 12 54L2 33L22 38L33 25L0 -50Z",
  73
 ],
 "Х": [
  "M2 -50H35L31 -43L45 -14L61 -42L57 -50H77L51 -3L77 51H43L48 44L33 12L15 44L20 51H0L27 1L2 -50Z",
  77
 ],
 "А": [
  "M0 51 30 -39 26 -46 44 -56 74 51H41L47 44L42 24H20L14 45L19 51H0ZM23 13H39L32 -17L23 13Z",
  74
 ],
 "Я": [
  "M74 -50 69 -42V43L74 51H44L49 43V9H43L25 51H0L24 5Q6 -2 6 -24Q6 -50 36 -50H74ZM49 -40H42Q26 -40 26 -23Q26 -2 42 -2H49V-40Z",
  74
 ],
 "О": [
  "M36 -53Q72 -53 72 0Q72 54 36 54Q0 54 0 0Q0 -53 36 -53ZM36 -43Q21 -43 21 0Q21 44 36 44Q51 44 51 0Q51 -43 36 -43Z",
  72
 ],
 "Б": [
  "M0 -50H61L63 -26L45 -40H25V-14H37Q66 -14 66 18Q66 51 36 51H0L5 43V-42L0 -50ZM25 -4V41H31Q45 41 45 18Q45 -4 31 -4H25Z",
  66
 ],
 "Р": [
  "M0 -50H40Q65 -50 65 -22Q65 -1 48 9L25 20V43L32 51H0L5 44V-43L0 -50ZM25 8 35 3Q45 -3 45 -24Q45 -41 30 -41H25V8Z",
  65
 ],
 "Н": [
  "M0 -50H30L25 -42V-7H51V-42L46 -50H76L71 -42V43L76 51H46L51 43V4H25V43L30 51H0L5 43V-42L0 -50Z",
  76
 ],
 "П": [
  "M0 -50H76L71 -42V43L76 51H46L51 43V-39H25V43L30 51H0L5 43V-42L0 -50Z",
  76
 ],
 "В": [
  "M0 -50H41Q65 -50 65 -27Q65 -12 49 -4Q69 1 69 22Q69 51 39 51H0L5 43V-42L0 -50ZM25 -40V-7Q45 -8 45 -26Q45 -41 25 -40ZM25 3V41Q48 44 48 22Q48 1 25 3Z",
  69
 ],
 "К": [
  "M0 -50H30L25 -42V-5L53 -42L49 -50H76L43 -9L77 51H43L47 44L28 9L25 13V43L30 51H0L5 43V-42L0 -50Z",
  77
 ],
 "Ц": [
  "M0 -50H30L25 -42V40H51V-42L46 -50H76L71 -42V40H81L79 69L65 51H0L5 43V-42L0 -50Z",
  81
 ],
 "И": [
  "M0 -50H30L25 -42V16L51 -33V-42L46 -50H76L71 -42V43L76 51H46L51 43V-15L25 34V43L30 51H0L5 43V-42L0 -50Z",
  76
 ],
 "Д": [
  "M1 39H8L32 -40L27 -47L47 -56L71 39H78L77 67L63 51H14L0 67L1 39ZM20 39H49L35 -13L20 39Z",
  78
 ],
 "С": [
  "M61 -45 59 -17 41 -41Q23 -40 23 -1Q23 39 42 42L62 19L60 46Q53 53 35 53Q0 53 0 2Q0 -52 41 -52Q52 -52 61 -45Z",
  62
 ],
 "З": [
  "M5 -46Q20 -52 33 -52Q61 -52 61 -28Q61 -13 44 -4Q64 1 64 22Q64 55 23 53L3 48L0 23L21 42Q42 42 42 22Q42 3 27 3L13 5L23 -8Q40 -9 40 -28Q40 -43 24 -41L6 -21L5 -46Z",
  64
 ],
 "М": [
  "M0 51 6 42V-41L1 -50H26L51 8L73 -50H97L92 -42V43L97 51H67L72 43V-16L46 49L17 -16V41L23 51H0Z",
  97
 ],
 "Ш": [
  "M0 -50H31L26 -42V40H43V-42L38 -50H68L63 -42V40H80V-42L75 -50H106L101 -42V42L106 51H0L5 42V-42L0 -50Z",
  106
 ],
 "Т": [
  "M2 -50H72L74 -22L56 -40H47V42L54 51H20L27 42V-40H18L0 -22L2 -50Z",
  74
 ],
 "Ы": [
  "M0 -50H31L25 -42V-14H36Q64 -14 64 19Q64 51 35 51H0L5 44V-43L0 -50ZM25 -4V41H31Q44 41 44 18Q44 -4 31 -4H25ZM66 -50H96L91 -42V43L96 51H66L71 43V-42L66 -50Z",
  96
 ],
 "Й": [
  "M0 -50H30L25 -42V16L51 -33V-42L46 -50H76L71 -42V43L76 51H46L51 43V-15L25 34V43L30 51H0L5 43V-42L0 -50ZM14 -77 38 -69 62 -77 57 -64 38 -59 19 -64 14 -77Z",
  76
 ],
 "Ь": [
  "M0 -50H31L25 -42V-14H36Q64 -14 64 19Q64 51 35 51H0L5 44V-43L0 -50ZM25 -4V41H31Q44 41 44 18Q44 -4 31 -4H25Z",
  64
 ],
 "Е": [
  "M0 -50H61L64 -26L45 -40H25V-8H42L51 -19V13L42 3H25V40H45L64 21L61 51H0L5 43V-42L0 -50Z",
  64
 ],
 "Э": [
  "M2 -45Q13 -52 26 -52Q66 -52 66 0Q66 53 26 53Q10 53 1 47L0 18L22 42Q42 42 43 4H17L8 15V-18L17 -7H43Q40 -43 23 -42L3 -17L2 -45Z",
  66
 ],
 "Ч": [
  "M0 -50H30L25 -42V-14Q25 -1 36 -1H48V-42L43 -50H73L68 -42V43L73 51H43L48 43V10H32Q5 10 5 -14V-42L0 -50Z",
  73
 ],
 "Ж": [
  "M0 -50H28L24 -43L43 -9V-42L38 -50H68L63 -42V-9L84 -43L79 -50H105L77 -10L107 51H77L81 44L63 8V43L68 51H38L43 43V8L26 44L30 51H0L30 -10L0 -50Z",
  107
 ],
 "Ф": [
  "M29 -54H59L54 -47V-40Q88 -37 88 -2Q88 32 54 37V47L59 54H29L34 47V37Q0 32 0 -2Q0 -37 34 -40V-47L29 -54ZM34 -30Q20 -28 20 -2Q20 22 34 26V-30ZM54 26Q68 23 68 -2Q68 -28 54 -30V26Z",
  88
 ],
 "Ю": [
  "M0 -50H30L25 -42V-7H40Q42 -53 75 -53Q111 -53 111 0Q111 54 75 54Q40 54 40 4H25V43L30 51H0L5 43V-42L0 -50ZM75 -43Q60 -43 60 0Q60 44 75 44Q90 44 90 0Q90 -43 75 -43Z",
  111
 ],
 "Ъ": [
  "M0 -50H48L43 -42V-14H53Q82 -14 82 19Q82 51 53 51H18L23 43V-40H16L0 -24V-50ZM43 -4V41H50Q63 41 63 18Q63 -4 50 -4H43Z",
  82
 ],
 "·": [
  "M0 1 11 -10 22 1 11 12 0 1Z",
  22
 ],
 "-": [
  "M0 -5H41V7H0V-5Z",
  41
 ],
 "Ё": [
  "M0 -50H61L64 -26L45 -40H25V-8H42L51 -19V13L42 3H25V40H45L64 21L61 51H0L5 43V-42L0 -50ZM10 -66 18 -75 26 -66 18 -58 10 -66ZM35 -66 43 -75 51 -66 43 -58 35 -66Z",
  64
 ],
 "Щ": [
  "M0 -50H31L26 -42V40H43V-42L38 -50H68L63 -42V40H80V-42L75 -50H106L101 -42V42L106 51H0L5 42V-42L0 -50ZM93 40H113L111 70L96 51H92L93 40Z",
  113
 ]
},titles=new Map();

function prepare(){
 for(const [k,[p,w]] of Object.entries(letters))if(typeof p==='string')letters[k][0]=new Path2D(p);
}
function caption(text){
 if(titles.has(text))return titles.get(text);
 const path=new Path2D(),normal=text.toUpperCase();
 let advance=0;
 for(let i=0;i<normal.length;i++){
  const code=normal[i],glyph=letters[code];
  if(!glyph){advance+=42;continue}
  const scale=i===0||normal[i-1]===' '&&normal[i+1]!==' '&&i<normal.length-1?1.19:1;
  path.addPath(glyph[0],{a:scale,d:scale,e:advance});
  advance+=glyph[1]*scale+10;
 }
 const pair=[path,advance-10];
 titles.set(text,pair);
 return pair
}
return [prepare,caption]
})();

// Source image 2048 x 682. Keep its wolf, pole and blade unobscured.
// Reuse the same lettering paths as every other move. Rasterise only once.
let whirlStamp;
function goldWhirl(){
 if(whirlStamp)return whirlStamp;
 const [path,len]=normal[1]('Вихрь');
 const img=make(920,320),g=img.getContext('2d');
 g.translate(img.width/2,img.height/2);g.scale(754/len,1.88);g.translate(-len/2,0);
 g.lineJoin='round';g.lineCap='round';
 const edge=(n,s)=>{g.lineWidth=n;g.strokeStyle=s;g.stroke(path)};
 g.save();g.translate(.75,4);
 g.shadowColor='#240209';g.shadowBlur=17;g.shadowOffsetY=8;
 edge(10,'#240509');g.restore();
 edge(11,'#34070a');
 edge(7.9,metal(g,0,-54,0,51,[[0,'#fff0b8'],[.34,'#d06928'],[.64,'#9a3f1f'],[1,'#edb663']]));
 edge(5.6,'#491507');
 g.fillStyle=metal(g,0,-60,0,57,[[0,'#f5bd69'],[.18,'#fffde4'],[.49,'#ffe7aa'],[.53,'#ffcf79'],[.86,'#efae54'],[1,'#fff3c2']]);
 g.fill(path,'evenodd');
 g.save();g.clip(path,'evenodd');g.translate(.5,1.6);
 edge(2.7,'#fff7d6');g.restore();
 whirlStamp=img;return img
}
function wolfBanner(S,f){
 const bg=art.card_spin;
 if(!bg)return;
 const dock=8, gap=24*.20, age=f-dock-gap;
 const t=cl(f/dock),exit=cl((f-S.banner+7)/7);
 const x=(1-t)**3*1940-exit**3*1940;
 const opacity=ease(f/3)*(1-ease((exit-.4)/.6));
 const zoom=1576/2048;
 c.save();
 c.globalAlpha*=range(f,0,7,S.banner-7,S.banner);
 c.fillStyle='#12050e61';c.fillRect(0,0,W,H);c.restore();
 c.save();c.translate(.5*W+x,465);
 c.scale(zoom,zoom);c.translate(-1024,-341);
 c.globalAlpha*=opacity;
 c.drawImage(bg,0,0,2048,682);
 // Reflect a single narrow flash in the wolf's eye as the banner docks.
 const spark=range(f,dock-2,dock+1,dock+3,dock+8);
 if(spark>0){
   c.save();c.globalCompositeOperation='lighter';c.globalAlpha*=spark;
   glow(c,342,250,81,45,'#ff5608',.78);
   gleam(342,250,.96*opacity*spark,1.08,.17);c.restore()
 }
 if(age>0){
   const u=cl(age/4.75),sweep=cl((age-4.75)/14);
   c.save();
   c.translate(1066+320*(1-u)**3,294);c.scale(1.63,1.48);
   c.rotate(-.067);c.transform(1,0,-.075,1,0,0);
   c.globalAlpha*=ease(age/2.55);
   c.drawImage(goldWhirl(),-460,-160);
   if(sweep>0&&sweep<1){
    const p=mix(-524,524,sweep);
    c.save();c.globalCompositeOperation='lighter';
    const [letters,len]=normal[1]('Вихрь');
    c.scale(754/len,1.88);c.translate(-len/2,0);c.clip(letters,'evenodd');
    c.translate(len/2,0);c.scale(len/754,1/1.88);
    c.fillStyle=metal(c,p-120,-18,p+120,18,[[0,'#fff3b900'],[.5,'#ffe9b050'],[1,'#ffe9b000']]);
    c.fillRect(p-165,-125,330,250);c.restore()
   }
   c.restore();
   if(!low&&sweep>0&&sweep<1){
     // The reflected streak runs along the top of the exposed silver blade.
     const t=sweep,angle=Math.atan2(-277+278*t+411*t*t,348+576*t-570*t*t);
     const x=1550+348*t+288*t*t-190*t*t*t,y=249-277*t+139*t*t+137*t*t*t;
     gleam(x,y,.82*opacity*Math.sin(PI*t),1.09,angle)
   }
 }
 c.restore()
}

function skillPanel(S,f){
 const id=S.skillArt,img=art['card_'+id];if(!img)return;
 const purple=['#d9afff','#f7eaff','#9645da'],green=['#b9ed9d','#fff6c4','#5ec085'];
 const w=1584,h=516,cy=444;
 const tone=id==='hamstring'||id==='riven'?purple:id==='double'?green:ribbonTint(id);
 const end=S.banner;
 c.save();c.fillStyle='#0b061456';c.globalAlpha=range(f,0,8,end-10,end);c.fillRect(0,0,W,H);c.restore();
 ribbonPlane(f,0,10,end-10,end,1,800,cy,w,h,tone,(d,v)=>{
  const z=w*(1.025+.062*d),height=z*img.height/img.width;
  const focus=({hamstring:.50,revive:.51,mark:.54,double:.505,riven:.535})[id];
  const x=-z*.5,y=-height*focus-15+12*d;
  c.drawImage(img,x,y,z,height);
  // Effect details stay registered to the art throughout the slow push.
  c.save();c.translate(x,y);c.scale(z/w,z/w);c.globalCompositeOperation='lighter';
  const point=(u,v)=>[u*w,v*w*img.height/img.width];
  if(id==='double'){
   for(const [i,startY] of [.364,.548].entries()){
    const p=clamp((f-10-5*i)/16),m=Math.sin(PI*p);
    if(m>0){
     let [xx,yy]=point(.446+.49*p,startY-.029*p);
     ray(xx,yy,-.058,25,2.6*m,'#fff1b6',6);
     gleam(xx,yy,.94*m,.44,-.07)
    }
   }
  }else if(id==='hamstring'||id==='riven'){
    const p=clamp((f-8)/22),m=Math.sin(p*PI);
    if(m>0){
     const [xx,yy]=id==='hamstring'?point(.025+.395*p,.797-.347*p):point(.25+.52*p,.76-.49*p);
     ray(xx,yy,-.45,52,3*m,'#fbdcff',6);gleam(xx,yy,.94*m,.68,-.45)
    }
  }else if(id==='mark'){
   const [xx,yy]=point(.703,.515),p=clamp((f-7)/24);
   c.translate(xx,yy);c.rotate(.39);c.strokeStyle='#ffd99f';c.globalAlpha=Math.sin(p*PI)*.91;c.lineWidth=3;
   c.beginPath();c.ellipse(0,0,48+130*(1-p),99+158*(1-p),0,0,2*PI);c.stroke()
  }else if(id==='revive'){
   const [xx,yy]=point(.5,.512);
   gleam(xx,yy,.6+.25*Math.sin(f*.26),1.14,0);
   for(let i=0;i<28;i++){let p=(f/37+rand(i+8))%1;ray(xx+(rand(i+55)-.5)*970,yy+144-p*390,-1.56,12+31*rand(i),1.4,'#fff7af')}
  }
  c.restore()
 });
 const label=({double:'Двойной выстрел'})[S.id]||S.meta.title;
 writtenName({...S,banner:end-10},f-10,normal[1](label),cy+h*.327,1370)
}
function titleAssets(set,S){
 if(S.skillArt)set.add('card_'+S.skillArt);
 if(S.id==='guard')set.add('guard_drow');
 if(S.pass)set.add('gaze');
 if(S.bardArt)set.add('card_chord')
}
function titleCard(S,f){
 if(!S.card||f<0||f>=S.banner)return;
 const t=f/24;
 if(S.id==='guard'){
  c.save();c.fillStyle='rgba(9,5,11,'+.38*ease(t/.38)*(1-ease((t-1.78)/.48))+')';c.fillRect(0,0,W,H);c.restore();
  if(art.guard_drow)guard(c,art.guard_drow,t,W,H,true)
 }else if(S.pass){
  eyes(S,f);writtenName(S,f-32,normal[1]('Перехват'),447,1340)
 }else if(S.spin){wolfBanner(S,f)
 }else if(S.skillArt){skillPanel(S,f)
 }else if(S.bardArt){
  ribbonPlane(f,3,12,35,44,1,800,456,1584,520,['#ffd381','#fffade','#c54465'],(d,v)=>{
    const sz=1584+66*d;c.drawImage(art.card_chord,-sz*.5,-sz*.297,sz,sz*.5625);
    for(let i=0;i<4;i++)gleam(-405+(((f*.046+i*.29)%1)*990),165-i*76,.55+.21*Math.sin(f*.7+i),.54,-.32)
  });
  writtenName({...S,banner:S.banner-10},f-10,normal[1](S.meta.title),622,1370)
 }else writtenName(S,f,normal[1](S.id==='aggro'?'Провокация':S.meta.title))
}
return [normal[0],titleAssets,titleCard,normal[1]]
})();

let queueBoxes=[];
function hudName(q,short=false){
 if(short&&q.gbName)return q.gbName;
 if(!short&&q.gbLabel)return q.gbLabel;
 if(short&&beastType(q.type)){
  if(q.id==='chief')return q.type==='direwolf'?'Лютый':'Царь';
  return (q.type==='wolf'?'Волк ':'Пац. ')+q.id.slice(1)
 }
 if(short&&q.bad&&q.id!=='chief')return (q.type==='bowman'?'Стр. ':'Банд. ')+q.id.slice(1);
 return names[q.id]
}
function resourceFor(a){
 switch(a.type){
  case 'warrior':return ['Ярость',a.rage,a.maxRage||10,'#cf182f','#ff8880'];
  case 'priest':return ['Вера',a.power,100,'#eeb538','#fffaad'];
  case 'mage':return ['Аркана',a.power,100,'#21bbed','#b1faff'];
  case 'bard':return ['Настроение',a.power,a.maxMood||15,'#3b4bfc','#8096ff'];
  default:return [a.mainName,mainValue(a),a.mainCap,'#2ab680','#a7f7a0']
 }
}
function extraValue(a){
 if(!list(a.type,'mage priest warrior bard'))return '';
 const [key,n,max]=resourceFor(a);return key+' '+n+'/'+max
}
let huntImage=null;
function huntPortrait(face,hot){
 const base=art[face];
 if(!hot||face!=='face_direwolf'||!base)return base;
 if(huntImage)return huntImage;
 const v=make(base.width,base.height),g=v.getContext('2d');
 g.drawImage(base,0,0);
 const im=g.getImageData(0,0,v.width,v.height),p=im.data;
 for(let i=0;i<p.length;i+=4){
  const r=p[i],y=p[i+1],b=p[i+2];
  if(b<=r+28||b+18<y||y<r)continue;
  const k=clamp((b-r-28)/42);
  p[i]=r+(b-r)*k;p[i+1]=y+(.78*r+.22*y-y)*k;p[i+2]=b+(r-b)*k
 }
 g.putImageData(im,0,0);huntImage=v;return v
}
const hudPortrait=q=>'face_'+(q.bad?q.type:heroes[q.id]);
function hudAssets(set,state){
 for(const q of Object.values(state))set.add(hudPortrait(q));
 for(let k of Object.keys(effectNames).concat(['guard','aggro','surrounded','stealth','intercept']))if(media45['b_status_'+k])set.add('status_'+k)
}
function statuses(a,state){
 if(a.gbID)return (a.gbEffects||[]).map(e=>[e.iconKey,e.n,e]);
 const rows=Object.entries(a.status).filter(([k,n])=>n>0);
 if(a.guard)rows.unshift(['guard',a.guard]);
 if(a.smoke||a.quiet)rows.push(['stealth',0]);
 if(a.stopped||a.attempt)rows.push(['intercept',0]);

 if(!a.bad&&contacts(state,a.id).length===4&&!a.status.chorus)rows.push(['surrounded',0]);
 return rows
}
// Retain the portrait strip until initiative, roster, focus, or health changes.
let portraitCache=null;
const fieldQueue=(()=>{
const foil=new Image();foil.src=media45.src_inner429_3;
const CLASS={
 warrior:['#e11937','#ff765c','#6c0615','Воин'],
 archer:['#6fa548','#d5ee8a','#193316','Лучница'],
 rogue:['#aa64f3','#e9bafa','#441875','Разбойник'],
 mage:['#27beff','#aeffff','#0b4787','Маг'],
 priest:['#ffdb7e','#fffad7','#8f6424','Жрица'],
 bard:['#5d81ee','#f3d59c','#1d296e','Бард'],
 bandit:['#87323a','#cd7848','#390e13','Бандит'],
 chief:['#aa3740','#e8935c','#451110','Главарь'],
 bow:['#853439','#d67a48','#3d1216','Стрелок']
};
const lean=.38,pi=Math.PI;let quality=1;
let seed=1;
function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const choose=(a,b)=>a+(b-a)*rnd();
function stops(g,colors){colors.forEach(([a,b])=>g.addColorStop(a,b));return g}
function grad(g,a,b,c,d,colors){return stops(g.createLinearGradient(a,b,c,d),colors)}
function glow(g,x,y,w,h,c,a=1,angle=0){
 g.save();g.translate(x,y);g.rotate(angle);g.scale(w,h);g.globalAlpha*=a;
 g.fillStyle=stops(g.createRadialGradient(0,0,0,0,0,1),[[0,c],[.34,c+'97'],[1,c+'00']]);g.fillRect(-1,-1,2,2);g.restore()
}
function poly(g,pts,col,a=1){
 g.save();g.globalAlpha*=a;g.fillStyle=col;g.beginPath();
 for(const v of pts)g.lineTo(v[0],v[1]);g.closePath();g.fill();g.restore()
}
function line(g,pts,col,w=1,a=1){
 g.save();g.globalAlpha*=a;g.strokeStyle=col;g.lineWidth=w;g.beginPath();
 for(const v of pts)g.lineTo(v[0],v[1]);g.stroke();g.restore()
}
function star(g,x,y,r,c='#fffada',a=1,angle=.12){
 g.save();g.translate(x,y);g.rotate(angle);g.globalAlpha*=a;glow(g,0,0,r*1.55,r*1.55,c,.48);
 poly(g,[[-r,0],[-r*.15,-r*.12],[0,-r*1.5],[r*.13,-r*.14],[r,.02],[r*.14,r*.1],[0,r*1.5],[-r*.14,r*.11]],c);
 glow(g,0,0,r*.43,r*.43,'#ffffff',.9);g.restore()
}
// A brush is a group of long, tapered, broken bristles. It is rasterized once.
function slash(g,x1,y1,x2,y2,w,col,hot,amount=1,arc=0){
 const len=Math.hypot(x2-x1,y2-y1);g.save();g.translate(x1,y1);g.rotate(Math.atan2(y2-y1,x2-x1));g.globalAlpha*=amount;
 const at=(t,v)=>[t*len,v+arc*4*t*(1-t)];
 function stroke(s,e,y,h,tilt,c,a){
  const f=t=>at(s+t*(e-s),y+tilt*(t-.5)+(rnd()-.5)*.8);
  const pts=[f(0)];for(const t of [.12,.27,.42,.58,.77,.9]){let p=f(t);p[1]-=Math.sin(pi*t)*h*choose(.36,.75);pts.push(p)}
  pts.push(f(1));for(const t of [.91,.72,.55,.39,.18]){let p=f(t);p[1]+=Math.sin(pi*t)*h*choose(.35,.65);pts.push(p)}
  poly(g,pts,c,a)
 }
 stroke(.04,.95,0,w*.82,0,col,.86);
 for(let i=0;i<19;i++){
   const s=choose(-.07,.56),e=choose(Math.max(.58,s+.2),1.08);
   stroke(s,e,choose(-.44,.44)*w,w*choose(.13,.42),w*choose(-.62,.62),i%4===0?hot:col,choose(.42,.96))
 }
 for(let i=0;i<24;i++){
   const s=choose(-.12,.89);
   stroke(s,Math.min(1.13,s+choose(.04,.47)),choose(-.84,.84)*w,choose(.4,1.65),w*choose(-.51,.51),i%3?col:hot,choose(.28,.9))
 }
 g.restore()
}
function framePath(g,w,h,extra=0){
 const b=w/2+extra,s=h*lean;g.beginPath();g.moveTo(-b+s,-h);g.lineTo(b+s,-h);g.lineTo(b-s,h);g.lineTo(-b-s,h);g.closePath()
}
function layer(parent,x,y,w,h,cls,paint,delay=0){
 const c=document.createElement('canvas'),s=quality*(cls&&cls.includes('fx')?.88:1);
 c.width=Math.ceil(w*s);c.height=Math.ceil(h*s);c.setAttribute('aria-hidden','true');
 if(cls)c.className=cls;
 const g=c.getContext('2d');g.setTransform(c.width/w,0,0,c.height/h,0,0);
 if(delay)c.style.animationDelay=delay+'s';
 c.box=[x,y,w,h];paint(g);parent.appendChild(c);return c
}
// Art and chrome are independent. The same face can keep its slot when the
// outfit changes. For another race, pass an art.face_* key via hudPortrait.
const faceTuning={
 face_archerF1:[.565,.415,1.10],face_archerM1:[.51,.38,1.07],
 face_bandit:[.48,.45,1.03],face_bowman:[.44,.35,1],face_chief:[.51,.435,1],
 face_bardM2:[.518,.416,1.06],face_bardM1:[.52,.385,1.07],face_bardF1:[.53,.4,1.08],
 face_mageF1:[.57,.435,1.08],face_mageF2:[.46,.442,1.08],face_mageM1:[.5,.42,1.04],
 face_priestF1:[.47,.39,1.07],face_priestF2:[.515,.4,1.03],face_priestM1:[.5,.415,1.03],
 face_rogueF1:[.55,.49,1.11],face_rogueM1:[.48,.456,1.06],
 face_warriorF1:[.51,.4,1.06],face_warriorF2:[.54,.4,1.07],face_warriorM1:[.515,.40,1.05]
};
function portrait(g,a,on,w,h){
 const im=a.image;
 const [cx,cy,scale]=faceTuning[a.face]||[.5,.43,1];
 const [rim,,dark]=CLASS[a.role];
 g.save();g.imageSmoothingQuality='high';
 const unit=h*2*scale;
 const left=-cx*unit,top=-(cy-.058)*unit;
 g.fillStyle='#100a0c';g.fillRect(-400,-h,800,h*2);
 if(im&&im.width){
  g.drawImage(im,left,top,unit,unit);
  for(const sign of [-1,1]){
    const x=sign>0?left+unit:left,fade=on?50:45;
    g.fillStyle=grad(g,x-sign*fade,0,x,0,[[0,'#100a0c00'],[.5,'#100a0c66'],[1,'#100a0c']]);
    g.fillRect(Math.min(x,x-sign*fade)-1,-h,fade+2,h*2);
    const y=-sign*(h-24);
    glow(g,x+5*sign,y,95,102,dark,.71,-.13);
    for(let j=0;j<6;j++){
     const xx=x+sign*choose(11,92),yy=y-sign*choose(-8,78);
     poly(g,[[xx,yy],[xx-sign*74,yy+sign*56],[xx-sign*38,yy+sign*24]],rim,choose(.027,.09));
    }
  }
 }
 g.restore();
 const head=-h+(on?76:64);
 g.fillStyle=grad(g,0,head-18,0,head+54,[[0,'#080507'],[.25,'#080508ed'],[.60,'#09040788'],[1,'#170d0e00']]);
 g.fillRect(-380,-h,760,h+head+55);
 g.fillStyle=grad(g,0,h-83,0,h,[[0,'#12090d00'],[.64,'#0f080934'],[1,'#090408cd']]);
 g.fillRect(-380,h-84,760,84);
 for(let j=0;j<29;j++){
   const x=choose(-w*.55,w*.58)-head*lean,v=head+choose(-5,11);
   poly(g,[[x,v],[x+choose(18,55),v+choose(6,13)],[x+7,v+choose(1,11)]],'#090609',choose(.18,.64))
 }
}
function script(g,s,x,y,sz,max,bright=false){
 g.save();g.font='700 '+sz+'px Book, Georgia, serif';g.textAlign='center';g.textBaseline='alphabetic';
 const base=y+sz*.305;
 g.shadowColor='#070305';g.shadowBlur=7;g.shadowOffsetY=2;g.strokeStyle='#0c0606';g.lineJoin='round';g.lineWidth=3.7;g.strokeText(s,x,base,max);
 g.shadowColor='transparent';g.fillStyle=grad(g,x,y-sz*.36,x,y+sz*.38,[[0,'#fffee9'],[.65,bright?'#fff5d3':'#fff1cf'],[1,bright?'#f8d28e':'#edcf9f']]);
 g.strokeStyle=g.fillStyle;g.lineWidth=bright?1.1:.9;g.strokeText(s,x,base,max);g.fillText(s,x,base,max);g.restore()
}
function bolt(g,x,y,s){
 g.save();g.translate(x,y);g.scale(s,s);
 glow(g,0,1,21,29,'#ffb222',.27);
 poly(g,[[-15,4],[16,-24],[4,-5],[17,-5],[-16,25],[-3,4]],grad(g,-9,-13,6,22,[[0,'#fff6bb'],[.32,'#ffc85e'],[.56,'#ce8122'],[1,'#ffdc83']]));
 poly(g,[[-15,4],[16,-24],[-5,1],[-3,4]],'#ffed9d',.75);poly(g,[[0,0],[17,-5],[-16,25],[4,1]],'#ffdc73',.67);g.restore()
}
function label(g,a,on,w,h){
 const y=-h+(on?48:43),cx=-y*lean+(on?7:0),numberSize=on?78:72;
 const str=String(a.roll),gap=on?34:29,bs=on?1.02:.94,icon=32*bs;
 if(!a.roll){
  script(g,a.name,cx,y,on?82:70,w-(on?64:32),on);
  if(a.bonus)script(g,'+1',-lean*(h-44),h-40,61,84,true);
  return;
 }
 const width=w-(on?60:23);
 g.font='700 '+numberSize+'px Book, Georgia, serif';
 const rollWidth=Math.min(g.measureText(str).width,on?82:65);
 const nameSize=on?82:70;
 g.font='700 '+nameSize+'px Book, Georgia, serif';
 const title=Array.from(a.name);
 const space=Math.max(53,width-rollWidth-gap-icon-12);
 let name=a.name;
 if(g.measureText(name).width>space*1.55){
  while(title.length>3&&g.measureText(title.join('')+'…').width>space*1.55)title.pop();
  name=title.join('')+'…';
 }
 const nameWidth=Math.min(g.measureText(name).width,space);
 const group=nameWidth+gap+icon+rollWidth+12;
 const left=cx-group/2;
 script(g,name,left+nameWidth/2,y,nameSize,nameWidth,on);
 const bx=left+nameWidth+gap+icon*.5;
 bolt(g,bx,y+1,bs);
 script(g,str,bx+icon/2+12+rollWidth*.5,y,numberSize,rollWidth,true);
 if(a.bonus)script(g,'+1',-lean*(h-44),h-40,61,84,true);
}
function skin(g,a,on,w,h){
 const [base,high,low]=CLASS[a.role],enemy=['chief','bandit','bow'].includes(a.role),b=w/2;

 // Upper and lower swashes are detached from the art in the middle.
 g.save();framePath(g,w,h,.9);g.clip();
 for(const sign of [-1,1]){
  const y=h*sign;
  g.fillStyle=grad(g,0,y,0,y*(sign>0?.72:.5),[[0,low+'96'],[.4,low+'35'],[1,low+'00']]);
  g.fillRect(-322,sign>0?y*.47:y,644,h*.53+1);
  glow(g,-y*lean-sign*.22*w,y-10*sign,b*1.7,h*.45,base,enemy?.10:.15,-.18);
  const xx=-y*lean;
  slash(g,xx-b*1.06,y+17,xx+b*1.16,y-15,22,low,base,.62,-3);
  slash(g,xx-b*1.2,y+17,xx+b*.98,y-21,10,base,high,enemy?.26:.43,2)
 }
 for(let side of [-1,1]){
  g.save();g.transform(1,0,-lean,1,0,0);let x=b*side;
  g.fillStyle=grad(g,x,0,x-33*side,0,[[0,low+'b5'],[.18,base+'38'],[1,low+'00']]);
  g.fillRect(x-(side>0?33:0),-h,33,2*h);g.restore()
 }
 if(a.role==='mage'||a.role==='priest'){
  g.save();g.globalCompositeOperation='screen';
  for(const side of [-1,1]){
   const y=side*(-.49*h),x=side*b-y*lean;
   glow(g,x,y,42,113,base,.36,.37);
   for(let i=0;i<34;i++){
    let y=choose(-h+9,h-9),x=side*(b-rnd()**2*32)-y*lean;
    glow(g,x,y,1.8,2.3,high,choose(.3,.95))
   }
   if(a.role==='priest'){
    for(let i=1;i<=9;i++){const x=side*(b-i*2);
     line(g,[[x+lean*h*.8,-h*.8],[x-lean*h*.8-side*13,h*.8]],high,1.25,(10-i)*.022)}
   }
  }g.restore()
 }
 g.restore();
 for(let side of [-1,1]){
   const y=h*side,x=-y*lean;
   slash(g,x-b*.95,y+7,x+b*.96,y-12,10,base,high,enemy?.42:.77,side*3);
   
   const v=b*side;
   const metal=grad(g,0,-h,0,h,[[0,base+'00'],[.18,high+'aa'],[.39,'#fff9e7fb'],[.53,'#eadbbc'],[.75,high+'b5'],[1,base+'00']]);
   line(g,[[v+h*lean,-h],[v-h*lean,h]],metal,on?3:1.75)
 }
 
}
// Treat the supplied painted strokes as a sprite. Key out the dark ground
// once on load. The character, title and initiative remain separate.
let brushTop,brushFoot;
function prepareBrush(){
 function segment(sx,sy,w,h,keep){
  const sheet=document.createElement('canvas');sheet.width=w;sheet.height=h;
  const g=sheet.getContext('2d',{willReadFrequently:true});
  g.drawImage(foil,sx,sy,w,h,0,0,w,h);
  const src=g.getImageData(0,0,w,h),p=src.data;
  for(let i=0;i<p.length;i+=4){
   const u=(i/4)%w,v=Math.floor(i/4/w),x=u+sx,y=v+sy,r=p[i],green=p[i+1],b=p[i+2];
   let a=keep(x,y)?Math.min(1,Math.max(0,(r-49)/137))*Math.min(1,Math.max(0,(green-23)/51))*Math.min(1,Math.max(0,(r-b-9)/39)):0;
   a*=Math.min(1,u/17,(w-u)/24,v/7,(h-v)/16);
   p[i]=Math.min(255,r*1.07+10);p[i+1]=Math.min(249,green*1.04+3);p[i+2]=Math.min(190,b*1.02);p[i+3]=Math.round(255*a)
  }
  g.putImageData(src,0,0);return sheet
 }
 brushTop=segment(0,53,411,215,(x,y)=>(x>54||y>192-x*1.14)&&(y<136||(x<103&&y<254-x*.99)));
 brushFoot=segment(0,447,357,176,(x,y)=>y>529||x>282-(y-448)*.77||y>559-x*.14)
}
const rims=new Map();
function goldTexture(w,h){
 if(rims.has(w))return rims.get(w);
 const bw=w+310,bh=582;
 const leaf=document.createElement('canvas');leaf.width=bw;leaf.height=bh;
 const g=leaf.getContext('2d');g.translate(bw/2,bh/2);
 const b=w*.5,k=h*lean;
 const amber='#ff9a1f',honey='#ffd14d',shine='#fff2a2';
 seed=27611;
 for(const side of [1,-1]){
  g.save();g.scale(side,side);
  const x=b,top=b+k,bot=b-k;
  glow(g,b-13,34,13,206,amber,.24,.363);
  const gold=grad(g,top,-h-32,bot,h+17,[[0,'#eb811000'],[.13,'#f29936b0'],[.41,'#fff6b3'],[.72,'#ffd564'],[.88,'#f2a123'],[1,'#fea82f00']]);
  line(g,[[top+12,-h-32],[bot-7,h+18]],gold,3);
  slash(g,b-lean*126,126,b+lean*155,-155,3.2,honey,shine,.94,1);
  slash(g,b+lean*42,-42,b+lean*206,-206,1.3,amber,honey,.86,3);
  g.restore()
 }
 const topL=-b+k,botR=b-k;
 // The tips run beyond the frame. There is no hinge or moving ornament.
 glow(g,topL+w*.26,-h-9,w*.54,42,amber,.13,-.13);
 glow(g,botR-w*.29,h+12,w*.53,47,amber,.14,-.14);
 glow(g,topL-33,-h+55,36,105,amber,.21,.58);
 glow(g,botR+32,h-40,32,105,amber,.23,.73);
 const topW=w*1.17;
 g.drawImage(brushTop,topL-topW*.21,-h-76,topW,215);
 g.drawImage(brushFoot,botR-w*.805,h-98,w*1.12,176);
 slash(g,topL-.38*142,-h+142,topL+2,-h-4,8,honey,shine,.83,-4);
 slash(g,topL-.38*98,-h+98,topL+18,-h-5,6,amber,shine,.91,-7);
 slash(g,-b-k-12,h+31,botR-w*.39,h+9,9,honey,shine,.87,3);
 slash(g,botR-29,h+15,botR+77,h-82,5,honey,shine,.84,-3);
 // Taper the paint into a fine, continuous edge so the glint reaches the far corner.
 for(const dir of [1,-1]){
  g.save();g.scale(dir,dir);
  const x=b+k;
  slash(g,topL-2,-h+5,x+17,-h-9,6.5,'#f8b339','#fff3ae',.84,-.6);
  slash(g,topL+w*.45,-h,x+26,-h-14,3.7,'#e9972d',shine,.93,1);
  slash(g,x-lean*93,-h+93,x+7,-h-21,3.4,'#e99a31',shine,.81,-1.55);
  g.restore()
 }
 const url='url('+leaf.toDataURL('image/png')+')';
 const result={leaf,bw,bh,url};rims.set(w,result);return result
}
function livingGold(p,w,h){
 const {leaf,bw,bh,url}=goldTexture(w,h);
 layer(p,-bw/2,-bh/2,bw,bh,'goldBase',g=>{g.globalAlpha=.81;g.drawImage(leaf,0,0)});
 layer(p,-bw/2,-bh/2,bw,bh,'goldPulse',g=>{
  g.shadowColor='#ff9714';g.shadowBlur=12;
  g.drawImage(leaf,0,0);
  g.shadowBlur=4;g.globalCompositeOperation='lighter';g.globalAlpha=.085;g.drawImage(leaf,0,0)
 });
 const mask=document.createElement('div');mask.box=[-bw/2,-bh/2,bw,bh];mask.className='glintMask';
 mask.style.webkitMaskImage=url;mask.style.maskImage=url;
 const sweep=document.createElement('i');sweep.className='glide';mask.appendChild(sweep);p.appendChild(mask)
}
function fog(g,w,h,flip){
 g.translate(w/2+66,h*.83);if(flip)g.scale(-1,-1);
 g.globalCompositeOperation='lighter';
 const b=w/2,r=h*.72;
 for(let j=0;j<4;j++){
   const a=14*j+2;
   const col=j%2===1?'#8947ea':'#b171e9';
   for(let i=0;i<24;i++){
    const d=choose(-1,1),v=d*24,p=a+d*14;
    g.beginPath();g.moveTo(-b+r*lean+p,-r);
    g.bezierCurveTo(-b+32+v*2,-r*.57,-b-35+p,5,-b-10+p*.44,43);
    g.bezierCurveTo(-b-51+p*.38,136+v,-b*.75,117+v,-49,r+v*.48);
    g.quadraticCurveTo(b*.36-35,r+17+v*.32,b*.53-29,80+p*.5);
    g.strokeStyle=grad(g,0,-r,0,r,[[0,col+'00'],[.38,col+'96'],[.71,col+'ff'],[.94,col+'ba'],[1,col+'00']]);
    g.globalAlpha=choose(.016,.049);
    g.lineWidth=choose(.55,i<14?2.4:9);g.stroke()
   }
 }
 g.globalAlpha=1;
 for(let k=0;k<47;k++){
  const t=rnd(),x=-b+23+choose(-21,23)-lean*(t-.5)*163,
    y=(t-.5)*172;
  glow(g,x,y,choose(7,24),choose(8,29),'#994ded',.069,.38)
 }
 g.globalCompositeOperation='destination-in';
 g.fillStyle=grad(g,-b,0,b,0,[[0,'#fff'],[.35,'#fffffff2'],[.82,'#ffffff85'],[1,'#ffffff00']]);g.fillRect(-b-67,-h,w+134,h*2)
}
function tinyNote(g,x,y,s,pair,angle){
 g.save();g.translate(x,y);g.rotate(angle);g.scale(s,s);
 const cream='#fff4ce';
 glow(g,0,-10,24,26,'#446afc',.8);
 function head(x,y){
  g.save();g.translate(x,y);g.rotate(-.44);
  g.beginPath();g.ellipse(0,0,5.6,3.9,0,0,pi*2);g.lineWidth=2.6;
  g.strokeStyle='#1e234b';g.stroke();g.fillStyle=cream;g.fill();g.restore()
 }
 const pts=pair?[[4,0],[4,-21],[18,-25],[18,-5]]:[[4,0],[4,-22]];
 line(g,pts,'#171735',4);line(g,pts,cream,2.4);head(0,0);
 if(pair){
  line(g,[[3,-20],[19,-24]],cream,4);head(14,-4)
 }else{
  g.beginPath();g.moveTo(3,-23);g.quadraticCurveTo(16,-16,10,-9);g.quadraticCurveTo(9,-14,4,-15);g.closePath();g.fillStyle=cream;g.fill()
 }
 g.restore()
}
function bardRim(p,w,h,on){
 // The same straight edge as the class colour. Note heads sit on the stave.
 for(const q of [-1,1]){
  const span=w*.94,cx=-q*h*lean,y=q*h;
  layer(p,cx-span/2-12,y-39,span+24,78,'score',g=>{
    g.translate(12,39);const baseline=t=>(.5-t)*18-2;
    const color=grad(g,0,0,span,0,[[0,'#bddfff00'],[.22,'#b3ceffdf'],[.78,'#b3cefff5'],[1,'#bddfff00']]);
    for(let j=-2;j<=2;j++){
     line(g,[[0,baseline(0)+j*3.4],[span,baseline(1)+j*3.4]],color,1,.94)
    }
    const arr=q>0?[.14,.41,.72]:[.21,.51,.78];
    arr.forEach((t,i)=>{
     const n=t*span,dy=baseline(t);
     g.save();g.translate(n,dy+(q===1?-3.4:3.4));if(q===1)g.rotate(pi);
     tinyNote(g,0,0,on?1.19:1.08,i===1,.04);g.restore()
    })
  })
 }
}
function leaf(g,x,y,r,a,v){
 g.save();g.translate(x,y);g.rotate(a);
 glow(g,0,0,r*1.15,r*.73,'#78af2d',.27);
 g.scale(r/17,r/17);
 g.fillStyle=grad(g,-14,-5,16,3,[[0,'#253e19'],[.36,v?'#5ca634':'#8ebf39'],[1,v?'#bed860':'#e5da74']]);
 g.beginPath();g.moveTo(-14,1);g.quadraticCurveTo(-9,-9,1,-6);g.quadraticCurveTo(11,-4,18,-8);
 g.quadraticCurveTo(6,10,-4,7);g.quadraticCurveTo(-10,6,-14,1);g.fill();
 g.fillStyle='#214d22a0';g.beginPath();g.moveTo(-14,1);g.quadraticCurveTo(3,2,18,-8);g.quadraticCurveTo(4,12,-7,6);g.fill();
 g.strokeStyle='#cfe596';g.lineWidth=1.06;g.beginPath();g.moveTo(-19,1);g.quadraticCurveTo(0,3,14,-6);g.stroke();g.restore()
}
function leafRim(p,w,h,on){
 for(const side of [-1,1]){
  const x=-side*h*lean, y=side*(h+(on?19:5));
  const span=w*.92;
  layer(p,x-span/2,y-43,span,86,'fx branch',g=>{
    for(let i=0;i<5;i++){
     const t=.11+i*.194;
     leaf(g,span*t,43-19*(t-.5)+side*choose(-8,6),choose(12,19),choose(-.88,.56)+(i%2?pi:0),i%2)
    }
  },side<0?-1:-3.2);
  const Y=side*h*.36,X=(w*.5-8)*side-Y*lean;
  layer(p,X-27,Y-60,54,120,'fx gust',g=>{
    leaf(g,34,32,14,1.86,0);leaf(g,20,88,11,.95,1);
    star(g,32,50,3.2,'#fffcb7',.88)
  },side<0?-3.2:-.45)
 }
}
function fairyDust(p,w,h,holy){
 const tint=holy?'#ffd66d':'#34bfff',lit=holy?'#fff9cf':'#d9faff';
 for(const side of [-1,1]){
  const x=side*(w*.5-10);
  layer(p,x-92,-h*.78,184,h*1.66,'fx dust',g=>{
   g.translate(92,h*.78);
   glow(g,0,0,30,h*.8,tint,.38,.36);
   for(let j=0;j<38;j++){
    const y=choose(-h*.6,h*.8),t=choose(-15,17),r=choose(.9,3.3);
    glow(g,-lean*y+t,y,r,r*1.04,j%3?lit:tint,choose(.64,.99))
   }
   for(let j=0;j<7;j++){
    const y=h*(-.55+.212*j)+choose(-7,7),t=choose(-12,10);
    const r=j%3===0?9.1:5.7;
    glow(g,-lean*y+t,y,r*2.25,r*2.25,tint,.75);
    star(g,-lean*y+t,y,r,lit,.98,.24)
   }
  },side<0?-2.3:-.66);
  const y=side*(h-7);
  layer(p,-y*lean-w*.5,y-25,w,50,'fx twinkle',g=>{
   for(let j=0;j<22;j++){
    const t=choose(.06,.94),v=29-19*(t-.5)+choose(-8,5);
    glow(g,t*w,v,3.4,3.4,lit,.86);
    if(j%4===0)star(g,t*w,v,choose(3.8,8.1),lit,.98,.31)
   }
  },side<0?-.85:-2.37)
 }
}
function accents(p,a,on,w,h){
 const role=a.role, [ink,shine]=CLASS[role],b=w*.5;
 if(role==='warrior'){
  layer(p,-b-h*lean-14,-h-22,w+2*h*lean+28,2*h+44,'fx beat',g=>{
   g.translate(b+h*lean+14,h+22);
   if(on)g.globalAlpha=.35;
   for(let q of [-1,1]){
    const y=h*q;
    glow(g,-y*lean,y-12*q,b*.93,39,'#f51325',.5,-.08);
    glow(g,(b-6)*q,0,24,h,'#ff1c36',.57,.36);
    line(g,[[q*(b-4)+h*lean,-h],[q*(b-4)-h*lean,h]],'#ff5147',2.5,.83);
    slash(g,-y*lean-b+14,y+5,-y*lean+b-14,y-12,9,'#ff2030','#ff8c71',.9)
   }
  },-.7)
 }else if(role==='rogue'){
  for(let q of [-1,1]){
   const ww=w+132;
   layer(p,-ww*.5,-h*.83,ww,h*1.66,q<0?'fx wisp':'fx silk',g=>fog(g,w,h,q>0),q<0?-2.6:-1.7);
   
  }
 }else if(role==='priest'||role==='mage')fairyDust(p,w,h,role==='priest');
 else if(role==='bard')bardRim(p,w,h,on);
 else if(role==='archer')leafRim(p,w,h,on)
}
// The portrait is a separate payload, never baked into the class/race template.
// Keep one set of decorative plates for the current field size. At runtime each
// ordinary ticket is one canvas with its own turn identity and replaceable art.
const plates=new Map(),appearances=new Map(),raceFrames=new Map();
let artRevision=0;
async function queueBitmap(input){
 if(!input)return null;
 if(input instanceof HTMLImageElement){await input.decode();return input}
 if(input instanceof HTMLCanvasElement)return input;
 if(typeof input!=='string'||!input.startsWith('data:image/'))throw Error('Ожидается изображение или data:image');
 const im=new Image();im.src=input;await im.decode();return im
}
function invalidate(){artRevision++;plates.clear();portraitCache=null;dirty=true}
async function appearance(id,data){
 if(!Object.prototype.hasOwnProperty.call(names,id))throw Error('Нет такого участника');
 if(beastType(packOf(id)))id=packOf(id)+'#'+id;
 if(data==null)appearances.delete(id);
 else appearances.set(id,{race:data.race||null,image:await queueBitmap(data.portrait)});
 invalidate()
}
async function raceFrame(race,source){
 if(!race)throw Error('Укажи расу');
 if(!source)raceFrames.delete(race);else raceFrames.set(race,await queueBitmap(source));
 invalidate()
}
let paletteKey='',halo=null,haloKey='';
function frameFor(a,on,w,h,x,y){
 const address=[a.race,a.role,on,w,h,quality].join('|');
 if(plates.has(address))return plates.get(address);
 const frag=document.createDocumentFragment();
 seed=239173+a.id*227;
 layer(frag,-x,-y,2*x,2*y,'',g=>{g.translate(x,y);skin(g,a,on,w,h)});
 accents(frag,a,on,w,h);
 const back=frag.firstChild,pen=back.getContext('2d'),over=[];
 for(const tile of Array.from(frag.children).slice(1)){
  if(on&&tile.matches('.score,.branch'))over.push(tile);
  else pen.drawImage(tile,...tile.box);
 }
 const custom=raceFrames.get(a.race);
 if(custom){
   pen.save();pen.transform(1,0,-lean,1,0,0);
   pen.drawImage(custom,-w*.5,-h,w,h*2);pen.restore()
 }
 const plate={back,over};
 // A full set of ordinary cards is reusable. Only the active frame is unique.
 if(!on)plates.set(address,plate);
 return plate
}
function renderSlot(el,a,on,w,h){
 const frame=document.createDocumentFragment();
 const x=Math.ceil(w/2+h*lean+38),y=on?284:234;
 const {back,over}=frameFor(a,on,w,h,x,y);
 seed=239173+a.id*227;
 layer(frame,-x,-y,2*x,2*y,'portraitTile',g=>{
   g.translate(x,y);g.save();framePath(g,w,h,.9);g.clip();portrait(g,a,on,w,h);g.restore();
   g.drawImage(back,...back.box);
   label(g,a,on,w,h)
 });
 if(on){
  const key=w+'|'+quality;
  if(haloKey!==key){
   const gilt=document.createDocumentFragment();
   livingGold(gilt,w,h);
   halo=Array.from(gilt.children);haloKey=key;
  }
  frame.append(...halo,...over);
 }
 for(const child of frame.children){
  const [u,v,ww,hh]=child.box;
  Object.assign(child.style,{left:toPct(.5+u/w),top:toPct(.5+v/(2*h)),width:toPct(ww/w),height:toPct(hh/(2*h))})
 }
 el.replaceChildren(frame)
}
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const rail=$('fieldLine'),slots=new Map();
const ready=(foil.decode?foil.decode():new Promise((ok,fail)=>{foil.onload=ok;foil.onerror=fail})).then(prepareBrush);
const toPct=n=>100*n+'%';
let key='',lastHover='',alpha=-1;
const artScale=.246,centerY=64.08;
function move(el,frames,duration,delay=0){
 if(motion.matches||!el.animate)return;
 if(el.transition)el.transition.cancel();
 el.transition=el.animate(frames,{duration,delay,easing:'cubic-bezier(.18,.72,.20,1)',fill:'backwards'});
 return el.transition
}
function update(rows,round,roster){
 // Slot identity is separate from actor identity. A bonus action may have the same face.
 const keep=new Set(rows.map(row=>row.key)),emptyBefore=slots.size===0;
 for(const [k,el] of slots)if(!keep.has(k)){
  slots.delete(k);
  el.className='ticket out';
  el.dataset.active='false';el.setAttribute('aria-hidden','true');
  el.removeAttribute('data-turn');el.removeAttribute('aria-current');rail.appendChild(el);
  const exit=move(el,[{opacity:1,transform:'none'},{opacity:0,transform:'translate(-66%,-19%) scale(.82)'}],275);
  if(exit)exit.onfinish=()=>el.remove();else el.remove()
 }
 const count=Math.max(roster,rows.length,1);
 const normal=Math.min(414,Math.floor((1404/artScale-108)/count));
 const active=normal+108;
 const total=rows.length?((rows.length-1)*normal+active)*artScale:0;
 let x=800-total*.5;
 quality=low?.45:.71;
 if(paletteKey!==normal+'|'+quality){plates.clear();paletteKey=normal+'|'+quality}
 queueBoxes=[];
 for(const [i,row] of rows.entries()){
  const on=i===0,w=on?active:normal,h=on?218:187;
  const ww=w*artScale,hh=2*h*artScale,cx=x+ww*.5;
  let el=slots.get(row.key),fresh=!el;
  if(fresh){
   el=document.createElement('div');
   el.className='ticket';el.setAttribute('role','listitem');
   slots.set(row.key,el);rail.appendChild(el)
  }
  if(rail.children[i]!==el)rail.insertBefore(el,rail.children[i]||null);
  const old=el.position;
  const address=row.skin+'|'+w+'|'+quality+'|'+on;
  if(address!==el.address){
   renderSlot(el,row,on,w,h);el.address=address;
   el.dataset.race=row.race;el.dataset.role=row.role;el.dataset.actor=row.actor;el.dataset.turn=row.turn;
   el.dataset.active=String(on);el.dataset.face=row.face;
   el.setAttribute('aria-label',row.name+' · инициатива '+row.roll+(row.bonus?' · дополнительное действие':''));
   el.setAttribute('aria-current',String(on))
  }
  el.setAttribute('aria-posinset',i+1);el.setAttribute('aria-setsize',rows.length);
  Object.assign(el.style,{left:toPct(x/W),marginTop:toPct(-hh*.5/W),width:toPct(ww/W),height:toPct(hh/H)});
  if(old&&(old.cx!==cx||old.w!==ww||old.h!==hh)){
   const dx=(old.cx-cx)/ww*100;
   move(el,[{transform:'translateX('+dx+'%) scale('+old.w/ww+','+old.h/hh+')'},{transform:'none'}],on?470:410,40)
  }else if(fresh&&rail.dataset.initialized){
   move(el,[{opacity:0,transform:'translateX(62%) scale(.94)'},{opacity:1,transform:'none'}],350,emptyBefore?Math.min(i,14)*17:45)
  }
  el.position={cx,w:ww,h:hh};
  queueBoxes.push({x,y:centerY-hh*.5,w:ww,h:hh,id:row.actor,centerY,lean});
  x+=ww
 }
 rail.dataset.initialized='1';rail.dataset.size=rows.length;rail.dataset.round=round;
}
function draw(S,t,opacity){
 if(rail.hidden)rail.hidden=false;
 const state=S?.before||board,round=roundNo(state);
 // The host may mutate state in place when postponing, renaming or changing gear.
 const rows=pendingInScene(S).filter(q=>!q.dead&&!q.acted&&!(S?.lethal&&q.id===S.j&&t>S.lastHit+12)).map(q=>{
  const face=hudPortrait(q),name=hudName(q,true),role=beastType(q.type)?(q.id==='chief'?'chief':'bandit'):q.type==='bowman'?'bow':q.type;
  const roll=(q.die||0)+(q.init||0),id=Object.keys(CLASS).indexOf(role),turn=q.turnId??q.id;
  const edited=appearances.get(beastType(q.type)?q.type+'#'+q.id:q.id),race=edited?.race||q.race||D.cast[heroes[q.id]]?.race||(q.bad?'human':'drow');
  const rage=q.type==='direwolf'&&!edited?.image&&(S&&t>=S.hit?S.after.chief.hunt:state.chief.hunt);
  return {race,key:round+'#'+q.id+'#'+turn,actor:q.id,turn,face,image:edited?.image||huntPortrait(face,rage),name,roll,id,role,bonus:!!q.bonusAttack,
   skin:[artRevision,face,race,role,roll,name,!!rage,!!q.bonusAttack,!!art[face]].join('~')}
 });
 const next=[low,ids.length,round,rows.map(r=>r.key+'='+r.skin).join(';')].join('|');
 const change=key!==next||!portraitCache;
 if(change){
  update(rows,round,ids.length);
  key=next;portraitCache={key}
 }
 if(alpha!==opacity){rail.style.opacity=opacity;alpha=opacity}
 const hot=S?'':hover;
 if(change||lastHover!==hot){
  lastHover=hot;
  for(const el of slots.values())el.classList.toggle('is-hot',el.dataset.actor===hot)
 }
}
return {draw,ready,appearance,raceFrame,clear(){rail.replaceChildren();slots.clear();key='';delete rail.dataset.initialized;},hide(){rail.hidden=true}}

})();
function drawQueue(S,t,a){fieldQueue.draw(S,t,a)}
function hudGradient(x,y,xx,yy,stops){
 const g=c.createLinearGradient(x,y,xx,yy);for(const [pos,col] of stops)g.addColorStop(pos,col);return g
}
// Cache the small, outlined name labels independently of HP, MP and movement.
const fieldLetters=new Map();
function calligraphy(text,x,y,sz,max,col,bright=false){
 const key=[text,sz,Math.floor(max),col,bright].join('|');
 let stamp=fieldLetters.get(key);
 if(!stamp){
   const w=Math.ceil(max+10),h=Math.ceil(sz*1.6+7),base=Math.ceil(sz*1.12+2);
   const img=make(w*2,h*2),pen=img.getContext('2d');
   pen.scale(2,2);pen.textAlign='left';pen.textBaseline='alphabetic';pen.lineJoin='round';
   const book=sz+'px Book,Georgia,serif',figures='bold '+Math.round(sz*.88)+'px Text,Georgia,serif';
   const parts=text.split(/([0-9]+)/).filter(Boolean).map(s=>{
    const font=/^\d+$/.test(s)?figures:book;pen.font=font;
    return {s,font,step:pen.measureText(s).width}
   });
   const advance=parts.reduce((a,b)=>a+b.step,0),k=Math.min(1,max/Math.max(advance,1));
   pen.translate((w-advance*k)*.5,base);pen.scale(k,1);
   pen.lineWidth=4.3;pen.strokeStyle='#130910ea';pen.fillStyle=col;
   for(let pass=0;pass<(bright?3:2);pass++){
    if(pass===2){pen.globalAlpha=.55;pen.fillStyle='#fff5c6'}
    let left=0;
    for(let {s,font,step} of parts){
      pen.font=font;
      if(pass===0)pen.strokeText(s,left,0);
      else pen.fillText(s,left+(pass===2?.4:0),0);
      left+=step
    }
   }
   stamp={img,w,h,base};if(fieldLetters.size>130)fieldLetters.clear();
   fieldLetters.set(key,stamp)
 }
 c.drawImage(stamp.img,Math.round(x-stamp.w/2),Math.round(y-stamp.base),stamp.w,stamp.h)
}

const gbStill=matchMedia('(prefers-reduced-motion: reduce)');
function gbMovingLight(a,b,u,w,clock,power){
 if(gbStill.matches)return;
 const phase=clock*.091+(a.id.charCodeAt(0)%7);
 function fill(key,cap,bonus,y,h,light){
  const v=lerp(a[key]||0,b[key]||0,u),pool=lerp(a[bonus]||0,b[bonus]||0,u);
  const end=1+Math.round((w-2)*clamp(v/Math.max(1,a[cap]+pool)));
  if(end<15)return;
  const t=phase*(y===1?1:-.72);
  c.save();c.beginPath();c.rect(13,y,end-13,h);c.clip();
  for(let i=0;i<2;i++){
   c.beginPath();c.moveTo(11,y+h);
   for(let x=11;x<end+6;x+=4)c.lineTo(x,y+h*(.42+.20*Math.sin(x*.13+t+i*.9)+.15*Math.cos(x*.26-t*.7+i*2)));
   c.lineTo(end+6,y+h);c.closePath();c.fillStyle=i?'rgba(22,4,36,.21)':light;c.fill();
  }
  c.globalAlpha*=.46;
  c.fillStyle=light;c.fillRect(13,y,end-13,1);c.restore()
 }
 fill('hp','maxHP','tempHP',1,6,'rgba(255,176,151,.54)');
 if(a.bad)return;
 fill('mp','maxMP','tempMP',9,5,'rgba(139,238,255,.58)');
 if(power<16)return;
 c.save();c.beginPath();c.rect(13,16,power-12,6);c.clip();
 const center=13+((phase*.25)%1)*(power+20)-15;
 const beam=c.createLinearGradient(center-14,0,center+14,0);
 beam.addColorStop(0,'#ffffeb00');beam.addColorStop(.55,'#fffbce96');beam.addColorStop(1,'#fff9de00');
 c.fillStyle=beam;c.fillRect(center-14,16,28,6);
 for(let i=0;i<3;i++){
  const t=phase*(.68+i*.17)+2*i,alpha=.5+.5*Math.sin(t),x=15+(power-16)*(.5+.44*Math.cos(2*i+t*.34));
  const y=19+Math.sin(t*1.2);c.fillStyle='#fffbe8';c.globalAlpha=alpha*.95;
  c.fillRect(x-2*alpha,y,4*alpha,.92);c.fillRect(x,y-alpha*2,.95,4*alpha)
 }
 c.restore();
}

function vitalBars(a,b,unit,cam,u,opacity,occupied,clock,items,rollMask,S,t){
 const id=unit.id,pack=setup==='pack'||!!window.floor44?.crowded,k=unit.bad?1:silhouette(heroes[id]);
 const w=pack?87:101,h=a.bad?8:23;
 let x=(unit.x+(unit.type==='rogue'?.148:0)*unit.h*unit.dir)*cam.z+cam.x;
 let y=(unit.y-unit.lift-a.h*k)*cam.z+cam.y-h-5;
 if(!unit.bad&&packKind!=='bandits'&&(pack||setup==='ring')){
  const above=enemyFront.some(k=>{
    const foe=board[k];
    return foe?.link===id&&!foe.dead&&foe.y<a.y-a.h*.45&&Math.abs(foe.x-a.x)<a.h*.32
  });
  if(above){
    x=unit.x*cam.z+cam.x-(.24*a.h*cam.z+w*.52);
    y+=a.h*cam.z*.20;
  }
 }
 if(unit.onFloor){
   x-=a.h*.38*unit.flip*cam.z;y=(unit.y-a.h*.455)*cam.z+cam.y-h-5
 }else if(beastType(unit.type)){
   y=Math.min(y,unit.box.top*cam.z+cam.y-h-5);
   if(unit.status.dazed){
     const icon=dazeSlot(unit,cam);
     // Reserve space immediately over the ears before shifting any nameplate.
     if(Math.abs(x-icon.x0)<(w+icon.w)*.5+8)y=Math.min(y,icon.y0-icon.h*.5-h-3)
   }
   if(unit.key==='direwolf_pin'||unit.key==='direwolf_maul')x+=unit.flip*.18*a.h*cam.z
 }
 if(unit.bad&&unit.type==='bowman')x-=unit.id==='e2'?4:23;
 if(!unit.bad&&list(unit.type,'mage bard'))x+=21;
 if(!S&&window.floor44?.crowded&&!unit.bad&&a.link&&unit.type!=='rogue'){x+=29;y-=12}
 if(unit.avoidGrip!=null){
   const cx=unit.avoidGrip*cam.z+cam.x;
   const space=a.h*cam.z*.66+67;
   x=cx+(cx-space>80&&x<cx+35||cx+space>W-80?-1:1)*space
 }
 if(x<-22||x>W+22||y>H||y+h<92||opacity<.025)return;
 const text=hudName(a),size=pack?17:20;
 const target=a.bad&&a.gbTargetName||'';
 const nameW=hudMeasures(text,size,pack?101:135);
 const targetW=target?hudMeasures(target,size-1,pack?76:105):0;
 const textWidth=nameW+(target?targetW+25:0);
 const n=items.length,r=pack?12:14,pitch=r*2+5,count=Math.min(n,4);
 const band=Math.ceil(n/4)*pitch,under=a.bad?band:0;
 const span=Math.max(w,textWidth,count*pitch)+8,height=h+(pack?24:28)+band;
 // Reserve a whole band below the enemy meter or above the hero name.
 // 'y' is the top of the meter; occupied rectangles include both bands.
 const Y0=149+height-h-under;
 x=clamp(x,span/2+4,W-span/2-4);y=clamp(y-under,Y0,H-h-4-under);
 // Keep upper-row stats readable while players consider the next action.
 // Dock a covered plate just beside the head or beyond the strip's edge.
 const idleRoll=!S&&rollMask>0;
 const overlapsRoll=(X,Y)=>X+span*.5>425&&X-span*.5<1175&&Y+h+under>=146&&Y+h+under-height<235;
 if(idleRoll&&overlapsRoll(x,y)){
   const sign=x<W*.5?1:-1;
   const edge=sign===1?421-span*.5:1179+span*.5;
   if(Math.abs(edge-x)<80)x=edge;
   else{
     y=240+height-h-under;
     x+=sign*(span*.5+a.h*cam.z*.19)
   }
 }
 function collision(X,Y){return idleRoll&&overlapsRoll(X,Y)||occupied.some(p=>(p.guard!==id||Y+h+under>p.eye)&&Math.abs(p.x-X)<(p.span+span)*.5&&Y+h+under+2>p.y-p.height+p.h&&Y+h+under-height-2<p.y+p.h)}
 if(collision(x,y)){
   // Seek the nearest free edge before displacing an entire nameplate.
   // This matters for active states on neighbouring back-row units.
   let X=x,Y=y,cost=Infinity;
   for(const dst of [y,y-17,y+17,y-height-4,y+height+4,y-height-30,y+height+30]){
     if(dst<Y0||dst>H-h-under-4)continue;
     const options=[x];
     for(const p of occupied){
       if(dst+h+under+2<=p.y-p.height+p.h||dst+h+under-height-2>=p.y+p.h)continue;
       const radius=(p.span+span)*.5+1;
       options.push(p.x-radius,p.x+radius)
     }
     for(const pos of options){
       const score=Math.abs(pos-x)+(dst<y?1.52:1.95)*Math.abs(dst-y);
       if(score>=cost||pos<span/2+3||pos>W-span/2-3||collision(pos,dst))continue;
       X=pos;Y=dst;cost=score
     }
   }
   x=X;y=Y
 }
 if(rollMask>0&&overlapsRoll(x,y))opacity*=1-.93*rollMask;
 occupied.push({id,x,y,h:h+under,height,span});
 opacity*=hpFX.plateAlpha(S,t,id,y+h+under-height);
 const left=Math.round(x-w*.5),top=Math.round(y);
 c.save();c.globalAlpha*=opacity;
 if(!S&&Math.abs(x-(unit.x*cam.z+cam.x))>69){
  const xx=unit.box.eye[0]*cam.z+cam.x,yy=unit.box.eye[1]*cam.z+cam.y;

  const x1=clamp(xx,x-w*.5+2,x+w*.5-2),y1=clamp(yy,y-h*0.3,y+h);
  const d=Math.hypot(xx-x1,yy-y1);
  if(d>33){
   c.save();c.lineCap='round';c.beginPath();c.moveTo(x1,y1);
   c.lineTo(lerp(xx,x1,22/d),lerp(yy,y1,22/d));
   c.lineWidth=3.2;c.strokeStyle='#180d12b0';c.stroke();
   c.lineWidth=1.4;c.strokeStyle=unit.bad?'#ffb387b8':'#ffe4a3ce';c.stroke();c.restore()
  }
 }
 const baseline=top-(pack?6:8),nameX=x-textWidth*.5+nameW*.5;
 calligraphy(text,nameX,baseline,size,nameW,a.bad?'#ffcfaa':'#ffefcd');
 if(target){
   const leftX=nameX+nameW/2+5,yy=baseline-size*.32;
   c.save();c.lineJoin='round';c.lineCap='round';
   c.beginPath();c.moveTo(leftX,yy);c.lineTo(leftX+14,yy);
   c.moveTo(leftX+9,yy-4);c.lineTo(leftX+14,yy);c.lineTo(leftX+9,yy+4);
   c.lineWidth=4.6;c.strokeStyle='#170a10';c.stroke();c.lineWidth=2;
   c.strokeStyle=a.gbIntent?'#ff8848':'#fad28b';c.stroke();c.restore();
   calligraphy(target,leftX+20+targetW/2,baseline,size-1,targetW,a.gbIntent?'#ffa97d':'#fff2c9');
 }
 for(let i=0;i<n;i++){
   const [key,number,meta]=items[i],offset=Math.floor(i/count),col=i%count;
   const rowSize=Math.min(count,n-offset*count),X=x+(col-(rowSize-1)/2)*pitch;
   const Y=a.bad?top+h+4+r+offset*pitch:top-(pack?25:29)-r-offset*pitch;
   fieldMedal(a,key,number,X,Y,r,opacity,clock,meta)
 }
 c.translate(left,top);
 const {img,len,digits}=gaugeImage(a,b,u,w,h);
 c.drawImage(img,-3,-3,w+6,h+6);
 if(digits){
   c.save();c.resetTransform();
   c.drawImage(digits,Math.round(left*stage.width/W),Math.round((top+h*.5)*stage.height/H-digits.height*.5));
   c.restore();
 }
 gbMovingLight(a,b,u,w,clock,len);
 if(!a.gbID&&(id==='mage'||id==='priest')&&len>15){
   const start=Math.min(len-1,((u>.5?b.power:a.power)>=100?20:15)*Math.max(1,1240/stage.width)),limit=len-start,num=limit<9?1:Math.max(2,Math.ceil(limit/14)),gold=id==='priest';
   for(let i=0;i<num;i++){
     const t=(clock*.019+i*.381+.19)%1,X=start+(i+t)*limit/num,Y=19+Math.sin(4*i+t*6.28)*.85;
     const p=.30+.70*Math.sin(t*PI);
     ray(X,Y,0,3.8*p,.92,gold?'#fff6b3':'#d4ffff',1);
     ray(X,Y,PI*.5,3.7*p,.98,'#ffffff',1)
   }
 }
 c.restore()
}

// Original status sprites and current values belong to the character on the
// mat. The initiative strip is deliberately independent of this hit map.
const fieldPins=[],hudPlateCache=new Map(),hudNameWidths=new Map();
function fieldHarm(key,a){
 return list(key,'grip fear deepWound infection sickness bleed fire ice mark cripple stunned dazed taunted presence surrounded aggro')||key==='intercept'&&a.bad
}
function effectInfo(key,n,a){
 const title=({aggro:'Провокация',mark:'Метка охотника',guard:a.bad?'Оборона':'Глухая оборона',intercept:'Перехват',surrounded:'Окружение',stealth:'Скрытность',ice:'Приморозка'})[key]||effectNames[key]||key;
 const beastLabel={king:'+1 к броску атаки до гибели короля',fear:'−1 к броску атаки до гибели вожака',grip:'Пропуск хода до освобождения',sickness:'−10% к максимуму HP на три игровых дня'}[key];
 if(beastLabel)return {title,duration:beastLabel};
 const forms=inRounds.includes(key)?['раунд','раунда','раундов']:list(key,'luck guard')?['заряд','заряда','зарядов']:['ход','хода','ходов'];
 const form=n%100>=11&&n%100<=14?2:n%10===1?0:n%10>=2&&n%10<=4?1:2;
 const duration=n?((list(key,'deepWound infection')?'−1 HP в начале хода · ':'')+n+' '+forms[form]):({surrounded:'Четыре противника в контакте',aggro:'Цель — '+(names.warrior||'воин'),intercept:'До конца раунда',stealth:'Пока герой скрыт'})[key]||'Действует';
 return {title,duration}
}
const fieldTips=(()=>{
 const root=$('stage'),box=document.createElement('div'),face=document.createElement('canvas'),label=document.createElement('div'),actor=document.createElement('div');
 box.id='effectDetail';box.setAttribute('role','tooltip');box.hidden=true;
 box.style.cssText='position:absolute;z-index:20;box-sizing:border-box;pointer-events:none;background:linear-gradient(110deg,#21151afd,#100b10fc);border:1px solid #a27c4f;border-radius:3px;color:#fff2cf;max-width:96%;padding:9px 14px 10px 52px;box-shadow:0 5px 18px #0009;line-height:1.22;text-align:left';
 face.width=face.height=54;face.style.cssText='position:absolute;left:11px;top:50%;transform:translateY(-50%);border-radius:50%;width:31px;height:31px';
 label.style.cssText='font:700 17px Book,Georgia,serif';
 actor.style.cssText='font:13px Text,Arial,sans-serif;color:#edd6b5;margin-top:3px';
 box.append(face,label,actor);root.appendChild(box);
 let current=null,locked=false;
 function close(){
   current=null;locked=false;box.hidden=true;if(stage.style.cursor==='help')stage.style.cursor='default'
 }
 function hit(e){
   if(!visibleHud||playing)return null;
   const b=stage.getBoundingClientRect(),x=(e.clientX-b.left)*W/b.width,y=(e.clientY-b.top)*H/b.height;
   let found=null,best=Infinity;
   for(const pin of fieldPins){
    const d=(x-pin.x)**2+(y-pin.y)**2;
    if(d<Math.max(pin.r+5,Math.min(39,16*W/b.width))**2&&d<best){found=pin;best=d}
   }
   return found
 }
 function display(pin){
   if(current?.rule===pin.rule&&current.x===pin.x&&current.y===pin.y)return;
   if(current?.rule!==pin.rule){
     const {title,duration}=pin.meta?{title:pin.meta.title,duration:pin.meta.tip}:effectInfo(pin.key,pin.n,pin.a),color=pin.harm?'#ff9982':'#aaf3cf';
     label.textContent=title;label.style.color=color;const short=duration.startsWith(title+':')?duration.slice(title.length+1).trim():duration;
     actor.textContent=hudName(pin.a)+(short&&short!==title?' · '+short:'');
     const ctx=face.getContext('2d');ctx.clearRect(0,0,54,54);if(pin.icon)ctx.drawImage(pin.icon,1,12,52,30);else if(art['status_'+pin.key])ctx.drawImage(art['status_'+pin.key],0,0,54,54);
     else{ctx.font='bold 34px Georgia';ctx.fillStyle=color;ctx.fillText(title.charAt(0).toUpperCase(),14,39)}
     face.style.boxShadow='0 0 0 1px '+color;
   }
   current=pin;box.hidden=false;
   const x=pin.x/W*root.clientWidth,y=pin.y/H*root.clientHeight,offset=pin.r/H*root.clientHeight+9;
   box.style.left=clamp(x-box.offsetWidth*.5,4,root.clientWidth-box.offsetWidth-4)+'px';
   box.style.top=(y>box.offsetHeight+offset+6?y-box.offsetHeight-offset:y+offset)+'px'
 }
 stage.addEventListener('pointermove',e=>{
   if(e.pointerType==='touch')return;
   const pin=hit(e);
   if(pin){
     e.stopImmediatePropagation();stage.style.cursor='help';
     if(hover){hover='';dirty=true}
     if(!locked)display(pin)
   }else if(current&&!locked){close();stage.style.cursor='default'}
 },true);
 stage.addEventListener('pointerleave',()=>{if(!locked&&current){close();stage.style.cursor='default'}});
 stage.addEventListener('click',e=>{
   const pin=hit(e);if(!pin)return;
   e.stopImmediatePropagation();e.preventDefault();
   if(locked&&current?.rule===pin.rule){close();return}
   display(pin);locked=true
 },true);
 document.addEventListener('pointerdown',e=>{if(current&&(e.target!==stage||!hit(e)))close()},true);
 document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
 addEventListener('resize',close);addEventListener('blur',close);
 return {get active(){return !!current},sync(S){
    if(S&&playing){close();return}
    const pin=fieldPins.find(item=>item.rule===current?.rule);
    if(!pin)close();else display(pin)
 }}
})();
function hudMeasures(str,size,limit){
 const key=str+'|'+size;
 let w=hudNameWidths.get(key);
 if(!w){
   c.save();w=0;
   for(const token of str.split(/([0-9]+)/).filter(Boolean)){
    c.font=/^\d+$/.test(token)?'bold '+Math.round(size*.88)+'px Text,Georgia,serif':size+'px Book,Georgia,serif';
    w+=c.measureText(token).width
   }
   c.restore();if(hudNameWidths.size>80)hudNameWidths.clear();hudNameWidths.set(key,w)
 }
 return Math.min(limit,Math.ceil(w+2))
}
function fieldMedal(a,key,n,x,y,r,opacity,clock,meta){
 const image=art['status_'+key];
 if(!image&&!meta)return;
 x=Math.round(x);y=Math.round(y);
 const harm=meta?.harm??fieldHarm(key,a),mark=key==='mark',edge=harm?'#ff755c':'#7eebbf';
 c.save();c.translate(x,y);c.beginPath();c.arc(0,0,r,0,PI*2);c.fillStyle='#160e13';c.fill();
 c.strokeStyle='#150b10';c.lineWidth=4.8;c.stroke();
 c.save();c.clip();c.imageSmoothingQuality='high';
 if(image)c.drawImage(image,-r,-r,2*r,2*r);
 else{c.font='bold '+(r+1)+'px Georgia';c.fillStyle=edge;c.textBaseline='middle';c.textAlign='center';c.fillText(meta.title.charAt(0).toUpperCase(),0,1)}
 c.restore();
 c.strokeStyle=mark?'#ffb861':edge;c.lineWidth=1.65;c.stroke();
 if(mark){
   const k=.5+.5*Math.cos(clock*.16),radius=r+1.2+1.1*k;
   c.lineWidth=1.35;c.strokeStyle='#ff8c49';
   for(let i=0;i<4;i++){
     c.rotate(PI*.5);c.beginPath();c.arc(0,0,radius,.23,1.28);c.stroke();ray(0,-r-4,PI*.5,5,1.8,'#ffd795')
   }
 }
 c.restore();
 if(opacity>.4)fieldPins.push({x,y,r,key,n,a,harm,meta,rule:[a.id,key,n,meta?.owner,meta?.tip].join('|')})
}
const gaugeNumerals=[
   '75557','26227','71747','71717','55711','74717','74757','71111','75757','75717'
 ];
 function gaugeImage(a,b,u,w,h){
 const [,v,max,color,tip]=resourceFor(a),[,next,cap]=resourceFor(b);
 const hp=lerp(a.hp,b.hp,u),mp=lerp(a.mp,b.mp,u),power=lerp(v,next,u);
 const guard=lerp(a.tempHP||0,b.tempHP||0,u),mana=lerp(a.tempMP||0,b.tempMP||0,u);
 const lines=[[hp,a.maxHP,guard,a.bad?'#be3d2c':'#ce384f',a.bad?'#ff986e':'#ff8293']];
 if(!a.bad)lines.push([mp,a.maxMP,mana,'#295eb3','#74bbff'],[power,lerp(max,cap,u),0,color,tip]);
 const key=[a.type,w,h,stage.width,...lines.map(row=>row.slice(0,3).map(Math.round).join('/')),a.hp>b.hp&&u<1?a.hp:0].join('|');
 let plate=hudPlateCache.get(key);
 if(!plate){
   const img=make((w+6)*2,(h+6)*2),p=img.getContext('2d');
   p.scale(2,2);p.translate(3,3);
   p.fillStyle='#160d17';p.fillRect(-1,-1,w+2,h+2);
   p.strokeStyle=a.bad?'#d39267':'#d4a875';p.lineWidth=.95;p.strokeRect(.5,.5,w-1,h-1);
   const g=p.createLinearGradient(0,0,0,h);g.addColorStop(0,'#100e18');g.addColorStop(1,'#2b202a');
   p.fillStyle=g;p.fillRect(1,1,w-2,h-2);
   let len=0;
   const digits=stage.width<1500?make(24,lines.length*6+1):null;
   const ink=digits?.getContext('2d');
   for(let i=0;i<lines.length;i++){
    const [base,capacity,extra,mid,light]=lines[i];
    const top=i===0?1:i===1?9:16,row=i===1?5:6,avail=w-2,total=Math.round(base+extra),scale=avail/Math.max(1,capacity+extra);
    const back=p.createLinearGradient(0,top,0,top+row);back.addColorStop(0,'#513e44');back.addColorStop(1,'#261820');
    p.fillStyle=back;p.fillRect(1,top,avail,row);
    if(!i&&a.hp>b.hp&&u<1){p.fillStyle='#fac090';p.fillRect(1,top,Math.min(avail,a.hp*scale),row)}
    len=Math.min(avail,Math.max(0,Math.round(base*scale)));
    if(len>0){
     const fill=p.createLinearGradient(0,top,0,top+row);
     fill.addColorStop(0,light);fill.addColorStop(.25,mid);fill.addColorStop(.60,mid);fill.addColorStop(1,mid+'90');
     p.fillStyle=fill;p.fillRect(1,top,len,row);
     p.fillStyle='#ffefd753';p.fillRect(1,top,len,1);
    }
    if(extra>.1){
     const thickness=Math.min(avail-len,Math.max(1,Math.round(extra*scale)));
     p.fillStyle='#fff7bf';p.fillRect(1+len,top,thickness,row);
     p.fillStyle=i?'#99d0ed':'#e6ae75';p.fillRect(1+len,top+row*.45,thickness,row*.55)
    }
    const shade=p.createLinearGradient(1,0,22,0);shade.addColorStop(0,'#100911da');shade.addColorStop(.54,'#100911b0');shade.addColorStop(1,'#10091100');
    p.fillStyle=shade;p.fillRect(1,top,21,row);
    p.textAlign='left';p.textBaseline='alphabetic';p.font='bold 8.75px Text,Arial,sans-serif';
    p.strokeStyle='#130c12';p.lineWidth=1.2;p.lineJoin='round';p.fillStyle='#fffaed';
    const ty=top+row*.5+3.24;
    if(!ink){p.strokeText(total,3,ty,23);p.fillText(total,3,ty,23)}
    else{
      const value=String(Math.max(0,total||0));
      ink.fillStyle='#120c15dc';ink.fillRect(0,6*i,value.length*4+3,7);
      ink.fillStyle='#fff6de';
      for(let k=0;k<value.length;k++){
        const glyph=gaugeNumerals[value[k]];
        for(let row=0;row<5;row++)for(let col=0;col<3;col++){
          if(glyph[row]&(4>>col))ink.fillRect(2+4*k+col,1+6*i+row,1,1)
        }
      }
    }
   }
   plate={img,len,h,digits};
   if(hudPlateCache.size>=128)hudPlateCache.clear();
   hudPlateCache.set(key,plate)
 }
 return plate
}

// A single static emblem uses the beast's eye socket. Its position is in field
// pixels, so the swirl stays legible for a rat and does not grow with a boss.
let dazeArt;
function dazeEmblem(){
 if(dazeArt)return dazeArt;
 const art=make(192,108),g=art.getContext('2d');
 g.translate(96,54);g.scale(3,3);g.lineJoin=g.lineCap='round';
 const curl=new Path2D('M-14 8 C-3 17 27 7 25 -1 C23 -12 -27 -8 -25 2 C-22 10 13 7 13 1 C13 -2 0 -2 -3 1');
 g.strokeStyle='#200f24';g.lineWidth=5;g.stroke(curl);
 g.strokeStyle='#ffc267';g.lineWidth=2.1;g.stroke(curl);
 const star=new Path2D();
 for(let i=0;i<10;i++){
   const r=i%2?.48:1,t=i*Math.PI/5;
   star.lineTo(r*Math.sin(t),-r*Math.cos(t))
 }
 star.closePath();
 for(const [x,y,r,t] of [[-23,2,7,-.4],[2,-8,8,.24],[23,3,6,.37]]){
   g.save();g.translate(x,y);g.rotate(t);g.scale(r,r);
   g.strokeStyle='#291222';g.lineWidth=.62;g.stroke(star);
   g.strokeStyle='#ff9e30';g.lineWidth=.2;g.stroke(star);
   g.fillStyle='#ffef96';g.fill(star);g.restore()
 }
 return dazeArt=art
}
function dazeSlot(a,cam){
   const [ex,ey]=turnSpot(a,a.box.eye);
   const w=setup==='pack'?46:54,h=w*9/16;
   // The crown of the Rat King reaches higher than the ears of either wolf.
   const x0=ex*cam.z+cam.x;
   const rise=a.box.hh*(a.type==='ratKing'?.244:a.type==='rat'?.288:.324);
   const y0=(ey-rise)*cam.z+cam.y-h/2;
   return {x0,y0,w,h}
}
function drawBeastDaze(units,cam,plates=[]){
 if(packKind==='bandits')return;
 for(const id of enemyFront){
   const a=units[id];
   if(!a?.status.dazed||!beastType(a.type)||a.dead||a.collapsed||a.falling||a.opacity<.1||a.fleeing)continue;
   const {x0,y0,w,h}=dazeSlot(a,cam);
   const top=(visibleHud?134:1)+h/2;
   if(x0<-w||x0>W+w||y0>H||y0<top-a.box.hh*cam.z*.42)continue;
   const X=clamp(x0,w/2+3,W-w/2-3),Y=clamp(y0,top,H-h/2-2);
   let x=X,y=Y,best=Infinity;
   const fits=(x,y)=>!plates.some(p=>Math.abs(x-p.x)<(p.span+w)/2+1&&y+h/2>p.y-p.height+p.h-1&&y-h/2<p.y+p.h+1);
   if(!fits(x,y)){
     for(const p of plates){
       const space=(w+p.span)/2+2;
       for(const [u,v] of [[X,p.y+p.h-p.height-h/2-2],[p.x-space,Y],[p.x+space,Y]]){
         const score=Math.abs(u-X)+1.15*Math.abs(v-Y);
         if(v>Y||v<top||u<w/2||u>W-w/2||score>best||!fits(u,v))continue;
         x=u;y=v;best=score
       }
     }
   }
   const icon=dazeEmblem();
   c.save();c.globalAlpha*=a.opacity*(a.dazeOpacity??1);c.drawImage(icon,x-w/2,y-h/2,w,h);c.restore();
   if(visibleHud&&!a.gbID)fieldPins.push({x,y,r:h*.62,key:'dazed',n:a.status.dazed,a,harm:true,icon,rule:[a.id,'dazed',a.status.dazed].join('|')})
 }
}

function drawHud(S,f,t,units,cam,clock,rollMask){
 const occupied=[]; fieldPins.length=0;
 // Screen-space exclusion zones. A neighbouring health plate must never be
 // laid over a face, even when the two footprints are exactly in one column.
 if(window.floor44&&cam.focus<.2){
  for(const z of Object.values(units)){
   if(z.dead||z.collapsed||z.falling||z.opacity<.1||!z.box||z.onFloor)continue;
   const [fx,fy]=z.box.eye,sz=z.h*cam.z;
   const w=sz*(z.type==='chief'?.176:beastType(z.type)?.24:.147);
   const x=cam.x+cam.z*fx,ey=cam.y+cam.z*fy;
   occupied.push({guard:z.id,eye:ey-6,x:Math.round(x),span:Math.round(1.72*w),y:Math.round(ey+sz*.125),h:0,height:Math.round(sz*.24)});
   if(z.link&&!S){
    const t=units[z.link];if(!t||t.dead)continue;
    const by=cam.y+(z.y+t.y)*.5*cam.z,bx=cam.x+(z.x+t.x)*.5*cam.z;
    occupied.push({guard:'contact',x:bx,span:62,y:by+17,h:0,height:34})
   }
  }
 }
 const nReserved=occupied.length;
 const intro=0;
 const veil=S?.card?range(f-S.bannerAt,1,7,S.banner-5,S.banner):0;
 const opacity=1-.81*Math.max(intro,veil);
 const order42=(!S&&window.floor44)?[...ids].sort((a,b)=>units[a].y-units[b].y):ids;
 for(let k of order42){
   const a=S?S.before[k]:board[k],unit=units[k],b=S?.after[k]||a;
   if(!unit||a.dead||unit.collapsed||unit.falling||unit.opacity<.1)continue;
   if(units.chief?.type==='direwolf'&&(units.chief.pinTop||S?.id==='leap'&&t>=S.hit&&S.after.chief.pin)&&!unit.onFloor&&k!=='chief'){
     const wolf=units.chief,delta=(unit.y-unit.h-wolf.y)*cam.z;
     if(delta<58&&delta>-.60*wolf.h*cam.z&&Math.abs(unit.x-wolf.x)<1.12*wolf.h)unit.avoidGrip=wolf.x
   }
   const [barStart,barEnd,u]=S?gbArrowBars(S,k,a,b,t):[a,b,0];
   const featured=S&&(k===S.i||S.group.includes(k));
   const v=opacity*(window.floor44?.hud(k,S)??1)*(featured ? .99*inFocus(S,cam,k)*(1-cam.focus*(cam.local?.92:.23)) : 1-.96*cam.focus);
   const state=u<.25?(S?.before||board):(S?.after||board);
   let items=statuses(u<.25?a:b,state);
   if(beastType(unit.type)){
     unit.dazeOpacity=v;
     if(!a.gbID&&(unit.status.dazed||a.status.dazed||b.status.dazed))items=items.filter(([key])=>key!=='dazed')
   }
   vitalBars(barStart,barEnd,unit,cam,u,v,occupied,clock,items,rollMask,S,t)
 }
 occupied.splice(0,nReserved);
 drawBeastDaze(units,cam,occupied);
 drawQueue(S,t,(1-.55*Math.max(intro,veil))*(1-.59*cam.focus));
 return occupied;
}
function hoverInfo(o,cam){
 const base=board[o.id],a=turnOrder(board).find(q=>q.id===o.id)||base,ext=extraValue(a);
 const rows=[names[o.id]+'   ·   Инициатива '+a.die+(a.init?(a.init>0?' + ':' − ')+Math.abs(a.init):'')+' = '+(a.die+a.init),'HP '+a.hp+'/'+a.maxHP+(a.bad?'':'     MP '+a.mp+'/'+a.maxMP)+'     '+a.mainName+' '+mainValue(a)];
 if(ext)rows.push(ext);
 const tag=Object.assign({aggro:'Агр',guard:'Оборона',intercept:'Перехват',surrounded:'Окружение',stealth:'Скрытность'},effectNames);
 const items=statuses(a,board);
 for(let n=0;n<items.length;n+=2)rows.push(items.slice(n,n+2).map(([k,v])=>tag[k]+(v?' ×'+v:'')).join('   ·   '));
 const w=464,h=rows.length*30+19,x=clamp(o.x*cam.z+cam.x+(a.bad?-1:1)*361,w*.5+8,W-w*.5-8),y=clamp((o.y-.69*o.h)*cam.z+cam.y,160,890-h);
 c.save();c.fillStyle='#130d13f2';c.fillRect(x-w/2,y,w,h);c.lineWidth=1;c.strokeStyle='#b8905d';c.strokeRect(x-w/2,y,w,h);
 rows.forEach((r,i)=>measureLine(r,x,y+26+i*30,i?21:23,i?'Text':'Book',i?'#e5d5c4':'#fed698',w-26));c.restore()
}

// Camera rig loaded from camera.js.
let clickable=[],frozenTime=0;
function paint(S,f,ms,clean=false){
 if(S?.follow&&f>=S.followAt)return paint(S.follow,f-S.followAt,ms,clean);
 const cam=view(S,f),clock=ms*.024;
 // Only the camera can run before the first or beyond the last pose.
 if(S)f=clamp(f,0,S.total-1);
 const t=S?animeTime(S,f-S.cast):0;
 const map=S?S.before:board,units={};
 for(const k of ids)units[k]=unitAt(map,k,S,t,clock);
 closeContact(S,t,units);
 c.setTransform(stage.width/W,0,0,stage.height/H,0,0);
 c.imageSmoothingEnabled=true;c.imageSmoothingQuality='low';c.globalAlpha=1;c.globalCompositeOperation='source-over';
 c.save();c.translate(cam.x,cam.y);c.scale(cam.z,cam.z);
 const terrain=terrainKey(map);
 terrainFrame(art[terrain],cam);
 c.save();c.scale(1/cam.z,1/cam.z);c.translate(-cam.x,-cam.y);
 const v=c.createRadialGradient(800,417,339,800,469,997);
 v.addColorStop(0,'#190d1600');v.addColorStop(1,'#0e0617aa');c.fillStyle=v;c.fillRect(0,0,W,H);c.restore();
 let ordered=Object.values(units).sort((a,b)=>a.y-b.y);
 const alpha=k=>inFocus(S,cam,k)*(window.floor44?.alpha(k,S)??1);
 const picked=false;
 drawRemains(S,t,units,ordered);
 window.floor44?.under(S,units);
 for(let a of ordered)ground(a,picked&&a.id===selected,picked&&!list(focusId,selfList)&&a.id===(list(focusId,healList)?ally:chosen),alpha(a.id));
 window.floor44?.rims(S,units,cam);
 if(S?.id==='punch'&&beastType(S.before[S.i].type)&&!S.link&&t>=0){
   const m=S.before[S.i],end=S.hit-(S.charge?.extra||0)-12;
   for(const f of (low?[end-1]:[2,Math.floor(end*.5),end-1])){
     if(t<f||t>f+11)continue;
     const p=point(S,S.i,f);if(p.span<65)continue;
     const speed=m.type==='rat'?.18:m.type==='ratKing'?.49:.31;
     c.save();c.globalAlpha*=.53*(1-sat(t-f,6,11));dust(p.x,p.y,t-f,-units[S.i].dir,speed);c.restore()
   }
 }
 if(S?.spin)vortex(units[S.i],t,range(t-S.hit,-14,-5,19,39),false);
 clickable=[];
 if(window.floor44)ordered=window.floor44.layer(ordered,S);
 const draw=o=>{
   if(o.prop44){window.floor44.rock(o);return}
   if(o.opacity<.01||o.dead||o.collapsed)return;
   const z=alpha(o.id);
   if(!S&&!o.bad&&!o.smoke&&!o.onFloor&&!o.falling&&o.link&&!casterGear[o.id]&&!window.floor44?.walker)o.edge42=true;
   drawMan(o,z);if(o.type==='direwolf')wolfEyes(o,z);if(!o.falling&&!o.onFloor)extras(o,clock,z);
   const b=o.box,x=o.x-(o.flip<0?1-b.u:b.u)*b.ww;
   clickable.push({id:o.id,x:x*cam.z+cam.x,y:b.top*cam.z+cam.y,w:b.ww*cam.z,h:b.hh*cam.z,cx:o.x*cam.z+cam.x})
 };
 if(S&&(cam.fade>.07||t>=0&&t<S.n-7)){ordered=ordered.filter(a=>a.id!==S.i&&!S.group.includes(a.id)).concat(ordered.filter(a=>a.id===S.i||S.group.includes(a.id)))}
 if(S&&hotBall(S.id))pyroAction(S,units,t,true);if(units.chief?.type==='direwolf'&&(units.chief.pinTop||S?.id==='leap'))ordered=ordered.filter(q=>q.id!=='chief').concat(units.chief);
 if(S&&cam.focus>.001){
   const featured=o=>o.id===S.i||S.group.includes(o.id);
   for(const o of ordered)if(!featured(o))draw(o);
   fieldLight(S,cam);
   for(const o of ordered)if(featured(o))draw(o)
 }else ordered.forEach(draw);
 if(S){chargeFlash(S,t,units);effects(S,units,t);finishFX(S,units,t);danceFX(S,units,t)}
 if(!low)moteLayer(clock,.40,cam.x*.08);
 c.restore();
 if(!visibleHud)fieldQueue.hide();
 let hpPlates;
 if(visibleHud)hpPlates=drawHud(S,f,t,units,cam,clock,S||!clean?rollOpacity(S,f):0);else fieldPins.length=0;
 if(!visibleHud)drawBeastDaze(units,cam);
 if(fieldTips.active)fieldTips.sync(S);
 if((S?.zoom||S?.spin)&&S.card&&f>=S.bannerAt&&f<S.bannerAt+S.banner)titleCard(S,f-S.bannerAt);
 drawProc(S,f,units,cam);
 if(S?.evade&&t>=S.hit&&t<S.hit+16){
   const o=units[S.j],d=t-S.hit;
   c.save();c.globalAlpha=range(d,0,2,11,16);
   measureLine('Промах',clamp(o.x*cam.z+cam.x,130,W-130),clamp(o.box.top*cam.z+cam.y-29-d*2.3,135,H-46),45,'Book','#ffdda8',310);c.restore()
 }
 rollDisplay(S,f);gbDrawEyes();
 hpFX.draw(S,f,units,cam,hpPlates);
 window.floor44?.overlay(S,units,cam,f);
 if(!S&&!clean&&hover&&units[hover]&&!units[hover].dead)hoverInfo(units[hover],cam);
 return units
}
function pendingInScene(S){
 if(S&&scene?.done)return turnOrder(board);
 const state=S?.before||board;
 const order=turnOrder(state);
 if(!S||S.pass||S.id==='embers'||state[S.i]?.agenda||S.id==='bonus')return order;
 const index=order.findIndex(a=>a.id===S.i);
 if(index>0)order.unshift(order.splice(index,1)[0]);
 return order
}
let pending=new Map(),lru=new Set(),pinned=new Set(),cacheSize=0,audioctx=null,bank={},voices=new Set(),srcNodes={},deferred=0;
const bytes=im=>im.width*im.height*4;
function fetchArt(k){
 lru.delete(k);lru.add(k);
 if(art[k])return Promise.resolve();
 if(pending.has(k))return pending.get(k);
 const done=async()=>{
  const asset=media45['b_'+k];if(!asset)throw Error('Нет файла '+k);
  const im=new Image();
  im.src=asset;
  if(im.decode)await im.decode();else await new Promise((r,j)=>{im.onload=r;im.onerror=j});
  art[k]=chiefClub.body(k,im);cacheSize+=bytes(im);pending.delete(k)
 };let req=done().catch(e=>{pending.delete(k);throw e});pending.set(k,req);return req
}
// Use the actor snapshot as the source of truth while switching stages.
function terrainKey(state){
 const type=state?.chief?.type;
 if(type==='direwolf')return 'forest';
 if(type==='ratKing')return 'sewer';
 if(type)return 'hall';
 return packKind==='wolves'?'forest':packKind==='rats'?'sewer':'hall'
}
function baseKeys(state=board){
 let set=new Set([terrainKey(state)]);if(state.chief?.type==='chief')set.add('faceted_club');gearAssets(set);hudAssets(set,state);
 for(let a of Object.values(state)){
  if(a.status.ice)set.add('ice_crust');
  if(a.pinnedBy||a.dead&&!a.bad)set.add(floorKey(a.id));
  if(a.type==='direwolf'&&a.pin)set.add('direwolf_pin');
  if(a.status.dazed)for(const cel of flexKeys(a))set.add(cel);
  set.add(idle(a));if(a.coal||a.scorched)set.add('coal_body');if(a.guard)set.add(protectedPose(a));
  if(a.dead&&a.bad)set.add(a.type+'_down');
 }
 return set
}
function needed(S){
 let set=new Set([...baseKeys(S.before),...baseKeys(S.after)]);
 if(isPotion(S.id))set.add(S.id==='potionhp'?'potion_hp':'potion_mp');
 if(S.spin&&S.input?.gbReceipt){
  const {main,off}=gbSpinKit(S);
  for(const it of [main,off])if(it&&it!=='rusty_double_hands_axe')set.add(it);
  set.add(heroes[S.i]==='warriorM1'?'gear_fistM':'gear_fistF')
 }
 if(list(S.id,staffKeys))set.add('sac_staff');
 if(list(S.id,'magwand magwandcrit'))set.add('sac_wand');
 if(S.lethal&&spellDamage(S.id))set.add('coal_edge');
 if(S.lethal&&S.id==='icebolt')set.add('ice_crust');
 
 if(S.card)titleAssets(set,S);
 if(S.procKey)for(const pk of procKeys(S.procKey))set.add(pk);

 if(S.follow)for(const k of needed(S.follow))set.add(k);
 if(S.lethal){let type=S.after[S.j].type;set.add(type+'_fall');set.add(type+'_down')}
 for(const k in S.gbFalls){set.add(S.after[k].type+'_fall');set.add(S.after[k].type+'_down')}
 if(list(S.id,'icebolt firebolt'))set.add(S.id==='icebolt'?'ice_arrow':'fire_arrow');
 // Keep exactly the cells that may appear in this take, including evasion and secondary targets.
 if(flexActive(S))for(const key of flexKeys(S.before[S.j]))set.add(key);
 
 let ks=new Set([S.i,S.j,...S.group]);
 if(S.id==='howl')set.add('wolf_alert');
 if(S.fled?.length)for(const id of S.fled){ks.add(id);for(let n=1;n<=4;n++)set.add('wolf_run'+n)}
 if(S.released)ks.add(S.released);
 if(S.before.chief?.type==='direwolf'&&S.before.chief.pin)ks.add(S.before.chief.pin);
 for(let k of ks){
  const a=S.before[k],b=S.after[k];
  if(beastType(a.type)&&(S.id==='punch'&&S.i===k||S.pass&&S.j===k))
    for(let n=1;n<=4;n++)set.add(a.type+'_run'+n);
  if(a.type==='bandit'&&(a.x!==b.x||a.y!==b.y))for(let n=1;n<=4;n++)set.add('bandit_run'+n);
  for(let t=-S.cast;t<S.n;t+=.5)set.add(unitAt(S.before,k,S,t,0,true))
 }
 return set
}
function evict(){
 // Each decoded board costs about 6 MiB. Keep only the currently pinned one.
 for(const k of ['hall','forest','sewer']){
  if(art[k]&&!pinned.has(k)){cacheSize-=bytes(art[k]);delete art[k];lru.delete(k)}
 }
 const max=(low?20:43)*1048576;
 for(let k of lru){
   if(cacheSize<max)break;
   if(!pinned.has(k)&&art[k]){cacheSize-=bytes(art[k]);delete art[k];lru.delete(k)}
 }
}
async function prime(S=null){
 let keys=S?needed(S):baseKeys();
 for(let k of window.floor44?.activeKeys||[])if(media45['b_'+k])keys.add(k);
 if(packKind==='wolves')for(const k of friends)keys.add(floorKey(k));
 pinned=keys;
 await Promise.all([...keys].map(fetchArt));
 gbSpinFrames(S,keys);
 if(S?.pass&&S.zoom){const h=idle(S.before[S.i]);ribbonPortrait(h);await ribbonFaces[h]?.im?.decode()}
 evict();
 if(S&&S.after[S.j]?.status.fire&&S.after[S.j].burnKind==='whole'){
   flameStock();for(const k of keys)if(k.endsWith('_idle')||k.endsWith('_hurt'))heatSites(k)
 }
 if(S?.id==='icebolt')frostSheet()
 if(S?.shadow||S?.id==='silence')mistSheet()
 if(S?.lethal){floorFrame(S.after[S.j],false);floorFrame(S.after[S.j],true)}
}
function enableSound(){
 if(mute)return;
 try{if(!audioctx)audioctx=new (window.AudioContext||window.webkitAudioContext)();if(audioctx.state==='suspended')audioctx.resume().catch(()=>{})}catch(e){}
}
async function prepareSound(S){
 if(!audioctx||mute)return;
 return Promise.all([...new Set(S.events.map(e=>e[1]))].map(async k=>{
  if(bank[k])return;
  const url=media45['m_'+k];if(!url)return;
  const data=await fetch(url).then(r=>r.ok?r.arrayBuffer():null).catch(()=>null);if(!data)return;
  try{bank[k]=await audioctx.decodeAudioData(data)}catch(e){}
 }))
}
function note(k,gain,when=0){
 if(!audioctx||mute||!bank[k])return;
 const source=audioctx.createBufferSource(),level=audioctx.createGain();
 source.buffer=bank[k];source.playbackRate.value=rate;level.gain.value=.79*gain*gbVolume;source.connect(level);if((k==='wind'||k==='breath')&&audioctx.createStereoPanner){
  const pan=audioctx.createStereoPanner(),dir=scene?.pass&&when===scene.bannerAt+8?1:-1;
  pan.pan.setValueAtTime(-dir*.65,audioctx.currentTime);pan.pan.linearRampToValueAtTime(dir*.65,audioctx.currentTime+.4/rate);level.connect(pan);pan.connect(audioctx.destination)
 }else level.connect(audioctx.destination);
 source.onended=()=>voices.delete(source);voices.add(source);source.start()
}
function hush(){for(let v of voices){try{v.stop()}catch{}}voices.clear()}
function prepare(S){
 settledRoll=null;
 scene=S;scene.phase=performance.now()+clockOffset;if(S.flex&&!beastType(S.after[S.j].type))S.after[S.j].grooveAt=scene.phase*.024+S.cast+S.hit;frame=0;finished=false;nextAudio=0;playing=false;
 frame=-cameraPlan(S).lead;
}
let clockOffset=0;
let tape=[],loop=false,nowTick=0,dirty=true,token=0,lastIdle=0;
function finish(keep=true){
 if(!scene)return;
 // The full pullback and the settled field share the exact same caption.
 const last=scene.follow||scene;
 settledRoll=last.result?captionFor(last):null;
 if(scene.calibration)scene.done=true;
 if(!scene.done){tape.push(scene.before);if(tape.length>36)tape.shift();serial++;board=settled(scene);scene.done=true;releaseScene(scene,true)}
 frame=scene.total-1+cameraPlan(scene).tail;clockOffset=scene.phase+frame*1000/24-performance.now();playing=false;finished=true;dirty=true;
}
function tick(now){
 const limit=low?1000/30:1000/60;
 if(playing&&scene&&now-nowTick>=limit-1.2){
   gbAdvance(now);stamp=now;nowTick=now-Math.max(0,(now-nowTick+1.2)%limit-1.2);
   while(nextAudio<scene.events.length&&scene.events[nextAudio][0]<=frame){
    let [when,key,gain]=scene.events[nextAudio++];note(key,gain,when)
   }
   if(frame>=scene.total+cameraPlan(scene).tail){
    finish(false);
   }
   dirty=true
 }
 if(!busy&&!playing&&!document.hidden&&(!scene||finished)){
   const dancing=low&&packKind==='bandits'&&enemies.some(k=>board[k].status.dazed);
   if(now-lastIdle>(low?(dancing?52:126):43)&&(!low||dancing||ids.some(k=>board[k].status.fire||board[k].status.ice||board[k].status.bleed))){
     dirty=true;lastIdle=now
   }
 }
 if(hpFX.active()&&!playing&&(!scene||finished)&&now-lastIdle>=(low?33:16)){dirty=true;lastIdle=now}
 if(dirty&&!busy){
   if(playing||scene&&!finished)paint(scene,frame,scene.phase+frame*1000/24);
   else paint(null,0,now+clockOffset);
   gbPaintExtras();dirty=false
 }
}

const defaults={rat:'punch',wolf:'punch',ratKing:'punch',direwolf:'punch',warrior:'power',rogue:'riven',archer:'double',priest:'armor',mage:'firecrit',bard:'riff',chief:'punch',bandit:'punch',bowman:'shoot'};
async function typography(){
  if(!window.FontFace)return;
  await Promise.allSettled([new FontFace('Book',`url("${media45.src_inner429_4}")`,{weight:'700'}),new FontFace('Text',`url("${media45.src_inner429_5}")`,{weight:'400'})].map(async font=>{await font.load();document.fonts.add(font)}))
}



// HF43. Projection of the existing room. No roll, cost, turn or damage decision lives here.
const gbSlots=new Map(),gbKinds=new Map(),gbDefaultHero=Object.freeze({...heroes});
let gbBattle=null,gbLayout='',gbCluster='';
const gbStatus={
 hunterMark:'mark',frostbite:'ice',stun:'stunned',disorientation:'dazed',hamstring:'cripple',controlReady:'alert',
 burn:'fire',fury:'rageup',spookPresence:'presence',presence:'presence',wolf_grip:'grip',infected_wound:'infection',
 sickness:'sickness',deep_wound:'deepWound',riven_wound_bleed:'bleed',inspiring_riff:'chorus',fortune:'luck',
 god_protection:'bless',god_wisdom:'wisdom',fear:'fear',wolf_fear:'fear',howl:'fear',wolf_howl:'fear'
};
function gbHeroDown(o){
 const im=art[floorKey(o.id)],ww=o.h*1.05,hh=ww*im.height/im.width;
 c.save();c.translate(clamp(o.x,ww*.5,W-ww*.5),o.y);c.scale(o.dir||1,1);
 dab(0,-o.h*.012,ww*.57,hh*.27,'#160d17cc');
 c.drawImage(im,-ww/2,-hh,ww,hh);c.restore();
}
function gbIdentify(u){
 if(u.enemy){
  if(['rat','ratKing','direwolf','wolf','bandit','chief','bowman'].includes(u.model))return u.model;
  const v=u.record?.key;
  return ({rat_king:'ratKing',rat:'rat',fat_rat:'rat',wolf:'wolf',wild_wolf:'wolf',direwolf:'direwolf',bandit_boss:'chief',bandit_leader:'chief',bandit_archer:'bowman'})[v]||(u.role==='back'?'bowman':'bandit');
 }
 return D.cast[u.model]?.role||(allHeroes.includes(u.cls)?u.cls:'warrior');
}
function gbAssign(units){
 // Reserve existing IDs first so sorting by initiative or a reconnect cannot exchange two warriors.
 const used=new Set(),keep=new Map();
 for(const u of units){
  const k=gbSlots.get(u.id);
  if(k&&gbKinds.get(k)===gbIdentify(u)){used.add(k);keep.set(u.id,k)}
 }
 gbSlots.clear();gbKinds.clear();
 for(const u of units){
  const type=gbIdentify(u);
  let k=keep.get(u.id);
  if(!k){
   if(!u.enemy){k=type;for(let i=2;used.has(k);i++)k=type+'_'+i}
   else if(['chief','direwolf','ratKing'].includes(type)&&!used.has('chief'))k='chief';
   else{let prefix=type==='bowman'?'e':'b',i=1;while(used.has(prefix+i))i++;k=prefix+i}
  }
  gbSlots.set(u.id,k);gbKinds.set(k,type);used.add(k);
  const rec=u.record||{},label=String(u.name||rec.name||roles[type]||type).replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/gu,'').trim().slice(0,72);
  names[k]=label;
  if(u.enemy){enemyNames[k]=label||type;continue}
  const gender=rec.gender==='female'?'F':'M',choice=type+gender+((rec.portrait===2||type==='priest'&&rec.portrait===4)?2:1);
  heroes[k]=D.cast[u.model]?.role===type?u.model:D.cast[choice]?choice:D.cast[type+gender+'1']?type+gender+'1':gbDefaultHero[type];
  if(type==='mage'||type==='priest'){
   const equipment=rec.slots||rec;
   const hands=String(equipment.mainhand||'')+' '+String(equipment.offhand||'');
   casterGear[k]={weapon:/staff|posoh|посох/i.test(hands)?'staff':/wand|stick|rod|палоч|жезл/iu.test(hands)?'wand':'none',frog:/frog|лягуш/iu.test(hands)};
  }
 }
}
let gbRoundToken='',gbRoundMotion=null;
function gbRoundHide(){
 gbRoundMotion?.cancel();gbRoundMotion=null;gbRoundToken='';
 const el=$('gbRound');if(el)el.hidden=true;
}
function gbRoundStamp(s,fresh){
 let el=$('gbRound');
 if(!s.open&&s.open!==undefined||!ids.length){gbRoundHide();return}
 if(!el){
   el=document.createElement('div');el.id='gbRound';el.setAttribute('role','status');
   $('stage').appendChild(el);
 }
 const number=Math.max(1,+s.round||1),stamp=gbBattle+'|'+number;
 const title=s.lang==='en'?'Round':'Раунд';
 if(gbRoundToken===stamp&&el.dataset.title===title)return;
 const changed=gbRoundToken!==stamp;
 gbRoundToken=stamp;el.dataset.title=title;el.hidden=false;
 el.innerHTML='<span aria-hidden="true">◆</span><svg aria-hidden="true" viewBox="0 0 34 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M2 6l5 12h20l5-12-9 6-6-10-6 10Z" fill="#a36d2b66"/><path d="M7 21h20M9 15h16M17 8l2 3-2 3-2-3Z"/></svg>'+title+'<b>'+number+'</b><span aria-hidden="true">◆</span>';
 gbRoundMotion?.cancel();
 if(!changed||!el.animate||matchMedia('(prefers-reduced-motion: reduce)').matches||(!s.queue?.length&&fresh))return;
 gbRoundMotion=el.animate([
  {opacity:0,easing:'cubic-bezier(.16,.72,.23,1)',transform:'translate(-50%, 44cqw) scale(4.4)',filter:'brightness(2.5) blur(1px)'},
  {offset:.18,opacity:1,transform:'translate(-50%, 26cqw) scale(3.25)',filter:'brightness(1.3)'},
  {offset:.59,easing:'cubic-bezier(.62,.05,.25,1)',opacity:1,transform:'translate(-50%, 26cqw) scale(3.02)',filter:'brightness(1)'},
  {offset:.93,opacity:1,transform:'translate(-50%, .6cqw) scale(1.04)'},
  {opacity:1,transform:'translate(-50%,0) scale(1)'}
 ],{duration:1570,easing:'linear'});
}

function gbSync(snapshot){
 if(!snapshot||playing)return false;
 const raw=snapshot.units;
 const all=Array.isArray(raw)?raw.map(u=>Array.isArray(u)?u[1]:u):Array.from(raw?.values?.()||Object.values(raw||{}));
 const chapter=String(snapshot.fieldKey??snapshot.battleNo??0);
 const fresh=gbBattle!==chapter;
 const previous=fresh?{}:board;
 if(fresh){
  gbBattle=chapter;gbLayout='';gbCluster='';gbKinds.clear();gbSlots.clear();
  settledRoll=null;fieldQueue.clear();floorCels.clear();portraitCache=null;serial=0;tape=[];
 }
 gbAssign(all);
 const mapped=new Map(all.map(u=>[gbSlots.get(u.id),u]));
 const pp=all.filter(u=>!u.enemy),ee=all.filter(u=>u.enemy);
 packKind=ee.some(u=>['rat','ratKing'].includes(gbIdentify(u)))?'rats':ee.some(u=>['wolf','direwolf'].includes(gbIdentify(u)))?'wolves':'bandits';
 const roomRank=new Map([...mapped.keys()].map((k,i)=>[k,i]));
 const key=u=>gbSlots.get(u.id);
 const priorRank=k=>ids.includes(k)&&!fresh?ids.indexOf(k):500+roomRank.get(k);
 const order=(a,b)=>priorRank(a)-priorRank(b);
 const rowRank=(k,row)=>{const n=row.indexOf(gbKinds.get(k));return n<0?row.length:n};
 const isBack=u=>u.role?u.role==='back':allBack.includes(gbIdentify(u));
 front=pp.filter(u=>!isBack(u)).map(key).sort((a,b)=>rowRank(a,allFront)-rowRank(b,allFront)||order(a,b));
 backs=pp.filter(isBack).map(key).sort((a,b)=>rowRank(a,allBack)-rowRank(b,allBack)||order(a,b));
 friends=[...front,...backs];
 enemyFront=ee.filter(u=>gbIdentify(u)!=='bowman').map(key).sort((a,b)=>(a==='chief'?1:a==='b1'?0:2)-(b==='chief'?1:b==='b1'?0:2)||order(a,b));
 enemyRear=ee.filter(u=>gbIdentify(u)==='bowman').map(key).sort(order);
 enemies=[...enemyFront,...enemyRear];ids=[...friends,...enemies];
 const graph=new Map(friends.map(k=>[k,[]]));
 for(const k of enemyFront){
  const u=mapped.get(k),owner=gbSlots.get(u.contact);
  if(graph.has(owner)&&u.hp>0&&mapped.get(owner).hp>0&&graph.get(owner).length<4)graph.get(owner).push(k)
 }
 const rings=[...graph].filter(([,linked])=>linked.length===4);
 // Preserve the exact three-centre and one-centre compositions from v17 when the room has these contacts.
 const kind=rings.length===3&&friends.length===6&&enemyFront.length===12?'pack':
   rings.length===1&&enemyFront.length===4&&friends.length<=6?'ring':'line';
 const cluster=kind==='line'?'':JSON.stringify(rings);
 const geometry=JSON.stringify([friends,front.length,enemyFront,enemyRear,packKind]);
 const layoutChanged=geometry!==gbLayout;
 const rebuild=cluster!==gbCluster&&!!cluster;
 gbCluster=cluster;gbLayout=geometry;setup=kind;
 const n=friends.length;
 let scale=kind==='pack'?224:kind==='ring'?(n<5?258:245):[0,365,365,365,323,282,277][n]||226;
 if(kind==='line'){
  if(enemyFront.length>4)scale=Math.min(scale,enemyFront.length<=6?266:218);
  if(enemyRear.length>3||n>6)scale=Math.min(scale,215);
  if(enemyFront.length===4||enemyRear.length===3)scale=Math.min(scale,277)
 }
 scale*=clamp(Number(snapshot.size)||100,60,130)/100;
 formation={};
 function put(k,x,y){
  const u=mapped.get(k),model=u.enemy?gbKinds.get(k)+'_idle':heroes[k];
  const height=scale*(HEIGHT[model]||110)/110;
  formation[k]=[x,Math.max(y,height*silhouette(model)+(u.enemy?72:106)),height]
 }
 function column(keys,x,bump=0){
  const n=keys.length;
  keys.forEach((k,i)=>put(k,x+(n===3&&i===1?bump:0),n===1?629:n===2?[439,823][i]:n===3?[333,598,854][i]:295+i*565/(n-1)))
 }
 function side(keys,x1,x2){
  const count=Math.max(1,Math.ceil(keys.length/3));
  for(let j=0;j<count;j++){
   const col=keys.slice(Math.round(j*keys.length/count),Math.round((j+1)*keys.length/count));
   column(col,x1+(x2-x1)*(count===1?0:j/(count-1)),(j%2?1:-1)*19)
  }
 }
 if(kind==='pack'){
  const bases=[[344,493],[800,672],[1256,479]];
  for(const [i,[hero,linked]] of rings.entries()){
   const [x,y]=bases[i];put(hero,x,y);
   const offsets=[[i===2?13:6,-(i===2?178:201)],[i===1?185:179,3],[i===2?16:i===0?-19:-6,203],[-(i===1?179:181),-2]];
   linked.forEach((k,j)=>put(k,x+offsets[j][0],y+offsets[j][1]))
  }
  friends.filter(k=>!formation[k]).forEach((k,j)=>put(k,66-(j===1?39:0),[305,581,861][j]));
  column(enemyRear,1510,30)
 }else if(kind==='ring'){
  const [center,linked]=rings[0],rest=friends.filter(k=>k!==center);
  column(rest.slice(0,3),134,10);column(rest.slice(3),338);put(center,795,580);
  [[801,580-(n<5?237:223)],[1036,580],[792,580+(n<5?237:223)],[555,580]].forEach(([x,y],i)=>put(linked[i],x,y));
  column(enemyRear,1443,-29)
 }else{
  if(front.length>3||backs.length>3)side(friends,464,157);
  else{
   if(front.length===3)front.forEach((k,i)=>put(k,...[[395,374],[494,615],[356,852]][i]));
   else if(front.length===2){
    const [a,b]=[...front].sort((a,b)=>Number(gbKinds.get(b)==='warrior')-Number(gbKinds.get(a)==='warrior'));
    put(a,...(n<=3?[490,536]:[504,483]));put(b,...(n<=3?[414,849]:[401,832]))
   }else if(front.length)put(front[0],531,654);
   column(backs,front.length?162:362,front.length?6:115);
   if(n===3&&front.length===2&&backs.length)put(backs[0],141,702);
   if(n<=3&&front.length&&backs.length===2){put(backs[0],233,470);put(backs[1],104,822)}
   if(backs.length===3)backs.forEach((k,i)=>formation[k][0]=[183,72,167][i])
  }
  const positions=[null,[[1064,654]],[[1102,403],[1057,837]],[[1217,389],[1045,614],[1184,848]],[[1178,326],[946,501],[1212,655],[978,858]]];
  if(enemyFront.length>4)side(enemyFront,935,enemyRear.length?1245:1430);
  else enemyFront.forEach((k,i)=>put(k,...positions[enemyFront.length][i]));
  if(enemyRear.length>3)side(enemyRear,1300,1490);
  else if(enemyRear.length===3)enemyRear.forEach((k,i)=>put(k,[1410,1510,1410][i],[333,598,854][i]));
  else column(enemyRear,n===3?1411:1450,-5)
 }
 const next={};
 for(const k of ids){
  const u=mapped.get(k),r=u.record||{},bad=!!u.enemy,type=gbKinds.get(k),dead=Number(u.hp)<=0;
  const former=previous[k],old=former?.gbID===u.id&&former.type===type?former:null;
  let [x,y,h]=formation[k];
  if(old&&(dead||!rebuild&&(!layoutChanged||old.link||old.nextTo))){x=old.x;y=old.y;if(dead)h=old.h;else y=Math.max(y,h+(bad?72:106))}
  const base={mainName:u.mainName||r.mainName||'',mainCap:u.mainCap||r.mainCap||0,acted:0},status={};
  const q={...base,id:k,gbID:u.id,gbRecord:{slots:r.slots||{}},x,y,h,bad,type,dir:old?.dir||(bad?-1:1),link:'',target:gbSlots.get(u.target)||'',status,guard:0,dead,round:Number(snapshot.round)||1,rage:0,power:0,init:Number(u.init)||0,die:old?.die||0};
  const number=u.number??r.number;
  if(number!==null&&number!==undefined&&number!==''&&['rat','wolf','bowman','bandit'].includes(type)){
   const label={rat:'Пац. ',wolf:'Волк ',bowman:'Стр. ',bandit:'Банд. '}[type];
   q.gbName=label+number;
   const plain=names[k].replace(/\s*№?\s*\d+$/,'').trim();
   if(/^(Нажористый Пацюк|Пацюк|Дикий Волк|Волк|Лучник Бандитов|Бандит)$/iu.test(plain))
    q.gbLabel={rat:'Пацюк',wolf:'Волк',bowman:'Стрелок',bandit:'Бандит'}[type]+' №'+number;
   if(!/\d/.test(names[k]))names[k]+=' №'+number
  }
  q.gbEffects=[];
  q.gbTargetName=bad&&q.target&&Number(mapped.get(q.target)?.hp)>0?names[q.target]:'';
  q.gbIntent=bad&&!!r.retargetIntent?.targetId&&u.target==='player:'+r.retargetIntent.targetId;
  if(type==='direwolf')q.hunt=Boolean(r.wolfHunt?.enraged||r.wolfHunt?.phase==='pinned'||r.wolfHunt?.phase==='leap'||r.enraged||u.hp*2<=u.maxHP);
  const stat={archer:'agi',rogue:'agi',warrior:'str',mage:'int',priest:'int',bard:'cha'}[type];
  q.main=Number(bad?u.attack??r.atk??r.attack:u.stats?.[stat]??r.stats?.[stat]??r[stat])||0;
  sampleHostValues(q,{hp:+u.hp||0,maxHP:+u.maxHP||1,mp:+u.mp||0,maxMP:+u.maxMP||0,power:+r.power||0,resource:+r.resource||0,maxResource:Number(u.resourceMax),resourcePools:r.resourcePools});
  if(bad)q.guard=r.defending||r.isDefending?1:0;
  for(const effect of u.effects||[]){
   const e=effect.id,n=Math.max(1,Number(effect.counter)||1);
   const iconKey=({shield:'guard',shieldWall:'guard',intercepted:'intercept',taunt:'taunted',song:effect.kind==='debuff'?'taunted':'music'})[e]||gbStatus[e]||e;
   const tip=String(effect.tip||effect.tooltip||effect.name||e||'Эффект');
   const title=String(effect.name||tip.split(/[:\n]/)[0]||e).slice(0,64);
   q.gbEffects.push({id:e,n:Number(effect.counter)||0,iconKey,title,tip,harm:effect.kind==='debuff',owner:effect.ownerId||''});
   if(e==='king')q.status.king=n;
   if(e==='shield')q.guard=n;
   else if(e==='stealth')q.smoke=true;
   else if(e==='intercepted')q.attempt=true;
   else if(e==='song')q.status[effect.kind==='debuff'?'taunted':'music']=n;
   else if(Object.hasOwn(gbStatus,e))q.status[gbStatus[e]]=n
  }
  if(old&&(dead||!old.dead)){
   for(const name of ['scar','arcCuts','arrow','bowEntry','scorched','coal','grooveAt','burnKind','lastShadow','nextTo'])if(old[name]!=null)q[name]=old[name];
   if(!bad&&q.hp>old.hp){q.scar=0;delete q.bowEntry;delete q.arrow}
  }
  if(dead){
   q.status={};q.guard=0;
   if(bad)q.remains=old?.remains||{x,y,flip:old?.dir||-1,damage:'steel',crit:false}
  }
  next[k]=q
 }
 for(const [player,linked] of graph){
  const p=next[player];
  for(const k of linked){
   const q=next[k],u=mapped.get(k),prior=previous[k];
   if(!inFight(q)||!inFight(p))continue;
   if(u.phase==='pinned'&&q.type==='direwolf'&&k==='chief'){
    q.pin=player;q.link=player;q.target=player;p.pinnedBy=k;p.link=k;p.status.grip=1;
    const side=q.x<p.x?-1:1;q.x=p.x+side*p.h*.21;q.y=p.y;q.dir=-side;
   }else if(kind!=='line'||prior?.gbID===u.id&&prior.link===player||Math.hypot(q.x-p.x,q.y-p.y)<(q.h+p.h)*.56){
    q.link=player;p.link=p.link||k;face(q,p)
   }
  }
 }
 board=next;
 // Look toward the GM's chosen target. Physical contact remains at the old position until movement.
 for(const k of enemies){
  const fighter=board[k],victim=board[fighter?.target];
  if(!inFight(fighter)||fighter.pin||!inFight(victim))continue;
  if(Math.abs(victim.x-fighter.x)>2)fighter.dir=victim.x<fighter.x?-1:1;
 }
 gbRoundStamp(snapshot,fresh);
 const rows=[],seen=new Set();
 const turns=snapshot.queue?Object.values(snapshot.queue):snapshot.order||[];
 for(const [idx,v] of turns.entries()){
  if(!v)continue;
  const r=typeof v==='string'?{id:v}:v;
  const k=gbSlots.get(r.type?r.type+':'+r.id:r.id),q=board[k];
  if(!inFight(q))continue;
  const init=Number(r.init??q.init)||0;
  const roll=r.total!=null&&Number.isFinite(Number(r.total))?Number(r.total)-init:Number(r.roll??r.die??q.die)||0;
  let turnId=String(r.turnId??k+'-'+idx);
  while(seen.has(turnId))turnId+='-'+idx;
  seen.add(turnId);rows.push({id:k,turnId,ownTurnId:r.ownTurnId,bonusAttack:!!r.bonusAttack,init,roll});
  q.die=roll;q.init=init
 }
 assignQueue(board,rows);
 selected=rows[0]?.id||friends.find(k=>inFight(board[k]))||friends[0]||enemies[0]||'';
 if(!selected){settledRoll=null;hover=ally=chosen='';dirty=true;return true}
 const cur=board[selected];ally=cur.bad?friends[0]:selected;
 chosen=cur.target||cur.link||'';
 focusId=defaults[cur.type];hover='';dirty=true;
 return true
}

// HF43 • spectator adapter. A receipt, never a simulated turn, is the source of
// the cast, die values, contacts and outcome. This scope has no room writes.
function gbNumber(n) {
 return n!=null && n!=='' && typeof n!=='boolean' && Number.isFinite(Number(n)) ? Number(n) : undefined;
}
function gbTyped(id,type) {
 if(id==null||id==='')return '';
 return /^(player|enemy):/.test(String(id))?String(id):(type==='enemy'?'enemy:':'player:')+id;
}
function gbOutcome(code) {
 if(['miss','evade','avoided'].includes(code))return 'miss';
 if(['guard','block','full_block'].includes(code))return 'block';
 if(['graze','partial','half','dodge','parry'].includes(code))return 'partial';
 return 'hit';
}

// Each spin keeps its own frame cache so two warriors never share equipment.
function gbSpinKit(S){
 const a=S.before[S.i],slots=S.input?.gbWeapon||a.gbRecord?.slots||{};
 const main=['rusty_sword','rusty_axe','rusty_double_hands_axe','faceted_club','torch'].includes(slots.mainhand)?slots.mainhand:'';
 const off=S.grip==='two'?'':['torch','hunting_knife','rusty_sword','rusty_axe','wooden_shield'].includes(slots.offhand)?slots.offhand:'';
 return {main,off};
}
function gbSpinPose(S,base,key,t){
 if(!S.input?.gbReceipt)return key;
 if(S.grip==='two')return key===base?base+'Two':key;
 if(key===base+'Two')return base;
 if(window.GBViewer?.warriorFrame)return key;
 // Compatibility with the earlier outer page: never flash a two-handed axe
 // for a sword. Use the existing one-handed attack cels around both impacts.
 const slot=t<29?0:t<36?1:t<40?2:t<45?3:t<50?0:t<54?1:t<61?2:3;
 return base==='warriorM1'?['blade06','blade08','blade09','blade10'][slot]:base+'_'+[2,11,3,4][slot]
}
function gbSpinFrames(S,keys){
 if(!S?.spin||!S.input?.gbReceipt||!window.GBViewer?.warriorFrame)return;
 const frames=S.gbSpinFrames=new Map(),{main,off}=gbSpinKit(S);
 for(const k of keys){
  if(k!==heroes[S.i]&&!/^whirl[1-8]$|^warriorF[12]_(?:6|7|10)$|^warrior[MF][12]Two$/.test(k))continue;
  const paint=window.GBViewer.warriorFrame(k,art[k],main,off,art);
  if(paint)frames.set(k,paint);
 }
}
function gbActorStyle(record) {
 const main=String(record?.slots?.mainhand||record?.mainhand||'');
 const off=String(record?.slots?.offhand||record?.offhand||'');
 return /double.hand|two.hand|faceted_club/i.test(main)?'two':
   /sword|dagger|knife|axe/i.test(off)?'dual':/axe/i.test(main)?'axe':'one';
}
function gbAbility(ev,p,actor,rows,critical,record) {
 const a=board[actor],role=a.type;
 const special=ev.ability||p.ability||ev.effectId||ev.skill||'';
 const fx=p.fx||ev.fx||ev.effectId||'';
 const gear=String(record?.slots?.mainhand||record?.mainhand||'');
 if(ev.wolfVisual||fx==='wolfLeap'||fx==='wolfMaul'){
   if(fx==='wolfMaul'||ev.wolfMove?.action==='maul'||/терзани|maul/i.test([ev.summaryTitle,ev.outcome].join(' ')))return 'maul';
   return 'leap'
 }
 if(fx==='death')return 'death';
 if(fx==='potion')return 'potionhp';
 if(fx==='mana')return 'potionmp';
 if(fx==='guard')return a.bad?'brace':'guard';
 if(a.bad){
   if(fx==='howl')return 'howl';
   if(fx==='roar'||fx==='shout')return 'shout';
   if(fx==='howlHeal'||fx==='heal')return 'potionhp';
   if(fx==='arrow'||role==='bowman')return 'shoot';
   if(['claw','strike','punch',''].includes(fx))return 'punch';
   return null
 }
 if(special==='second'||special==='second_wind'||fx==='heal'&&role==='warrior'&&actor===rows[0].target)return 'potionhp';
 if(fx==='manaCloud')return role==='priest'?'mana':'meditate';
 if(fx==='double')return rows.length===1?'arrow':rows[0].target===rows[1].target?'double':'split';
 if(fx==='sweep'||ev.type==='sweep')return 'spin';
 const technique={power_strike:'power',hunter_mark:'mark',mass_aggro:'aggro',ice_arrow:'icebolt',fire_arrow:'firebolt',
   god_wisdom:'wisdom',god_strength:'armor',royal_heal:'royal',resurrection:'revive',hell_flex:'dance',riven_wound:'riven'};
 if(Object.hasOwn(technique,special))return technique[special];
 if(special==='intercept')return role==='warrior'?'intercept':role==='rogue'?'exposed':'normal';
 if(['power','stun','hamstring','silence','retreat','mark','arcana','bonus','faith','dance','riven'].includes(special))return special;
 if(fx==='fireball')return ev.empowered>0?'arcana':critical?'firecrit':'fireball';
 if(fx==='arrow')return critical?'bullseye':'arrow';
 if(fx==='bard')return critical?'chord':'song';
 if(fx==='shadow'||fx==='strike'&&role==='rogue'){
   if(ev.rollId&&record?.hamstringRollId===ev.rollId)return 'hamstring';
   return p.actorHidden===false&&!ev.sneaky?'exposed':critical?'shadowcrit':'shadow';
 }
 if(fx==='pbolt'||fx==='bolt'&&role==='priest')
   return /staff/i.test(gear)?critical?'priestcrit':'prieststaff':critical?'lightcrit':'light';
 if(fx==='bolt')return /wand/i.test(gear)?critical?'magwandcrit':'magwand':critical?'boltcrit':'bolt';
 const byFx={cry:'aggro',fire:'firebolt',ice:'icebolt',lightning:'spark',bardRiff:'riff',bardInspire:'anthem',bardTaunt:'taunt',
   bardFortune:'fortune',prayerStrength:'armor',prayerWisdom:'wisdom',royalHeal:'royal',heal:'heal',revive:'revive',silence:'silence'};
 if(Object.hasOwn(byFx,fx))return byFx[fx];
 if(fx==='strike'||!fx)return critical&&role==='warrior'?'crit':'normal';
 return Object.hasOwn(specs,fx)&&!list(fx,attacksIn)?fx:null;
}
function gbTranslate(ev,snapshot){
 if(!ev||ev.restored)return null;
 let p=ev.presentation||ev.actionPresentation;
 const interceptMiss=ev.stage==='miss'&&!ev.playerMove&&ev.enemyId&&ev.interceptorId;
 if(interceptMiss){
   p={actor:gbTyped(ev.interceptorId,'player'),fx:'strike',outcome:'miss',
      targets:[{id:gbTyped(ev.enemyId,'enemy'),damage:0,outcome:'miss'}]};
   ev={...ev,ability:'intercept',who:ev.byName,targetName:ev.enemyName,verdict:'Промах'}
 }
 if(!p)return null;
 const actorID=gbTyped(p.actor||ev.actorId,p.actorType||ev.actorType);
 const actor=gbSlots.get(actorID);
 if(!actor||!board[actor])return null;
 const unit=snapshot?.units?.get?.(actorID)||snapshot?.units?.[actorID];
 const record={...(unit?.record||board[actor].gbRecord||{}),...(p.actorRecord||{})};
 const targets=Object.values(p.targets||{}), details=interceptMiss?[]:Object.values(ev.rows||{});
 if(!targets.length)return null;
 const rows=[];
 for(const [sourceIndex,t] of targets.entries()){
   if(!t||!t.id)return null;
   const id=gbTyped(t.id,t.type||ev.targetType|| (board[actor].bad?'player':'enemy'));
   const target=gbSlots.get(id);
   if(!target||!board[target])return null;
   const d=details[sourceIndex]||{};
   const single=targets.length===1;
   // A neutral guard receipt ("none") is also issued on misses. It never overrides the target.
   const guard=[single&&ev.defenseOutcome,single&&ev.guardOutcome,d.defenseOutcome,d.guardOutcome].find(v=>v&&gbOutcome(v)!=='hit');
   const code=guard||t.outcome||d.outcome||p.outcome||ev.visualOutcome;
   const outcome=gbOutcome(code);
   const critical=!!(t.critical||d.isCrit||d.critical||[t.outcome,d.outcome,code].includes('crit')||
     (single||p.fx==='sweep'||!d.outcome&&!t.outcome)&&(p.critical||ev.isCrit));
   const damage=gbNumber(t.damage??d.damage??(single?ev.damage:0))??0;
   const hpBefore=gbNumber(t.hpBefore??d.hpBefore??d.hpWas);
   const hpAfter=gbNumber(t.hpAfter??d.hpAfter??d.left??(single?ev.hpAfter:null));
   const killed=hpAfter!=null?hpAfter<=0&&damage>0:!!(t.killed||d.dead);
   rows.push({...t,id,target,sourceIndex,outcome,critical,damage,hpBefore,hpAfter,killed,
     value:gbNumber(t.value??d.value??(single?ev.value:null))??0,
     mpBefore:gbNumber(t.mpBefore??d.mpBefore),mpAfter:gbNumber(t.mpAfter??d.mpAfter),
     raw:gbNumber(d.raw),total:gbNumber(d.total),label:d.label||''})
 }
 const r=rows[0],critical=!!(ev.isCrit||p.critical||rows.some(t=>t.critical));
 const ability=gbAbility(ev,p,actor,rows,critical,record);
 if(!ability)return null;
 const same=actor===r.target;
 const resultOnly=ability==='death'||ability==='leap'&&ev.leapShown===true;
 // Individual rows (including two on the same fighter) remain separate for HP.
 const action={gbReceipt:true,resultOnly,actor,ability,target:list(ability,selfList)?actor:r.target,critical,rows,
    outcome:r.outcome,outcomeBy:Object.fromEntries(rows.map(q=>[q.target,q.outcome])),
    damage:r.damage,hpAfter:r.hpAfter,mpAfter:r.mpAfter,hpBefore:r.hpBefore,mpBefore:r.mpBefore,
    raw:gbNumber(ev.raw),total:gbNumber(ev.total),tags:ev.tags||[],who:ev.who||board[actor].name||names[actor],
    targetName:ev.targetName||(same?'':rows.length>1&&ability!=='double'?'Цели ×'+rows.length:board[r.target].name||names[r.target]),
    verdict:ev.verdict||ev.outcome||'',defenseOutcome:ev.defenseOutcome||'',proc:ev.proc||false,
    empower:ev.empowered,style:gbActorStyle(record),gbWeapon:{mainhand:record.slots?.mainhand||record.mainhand||'',offhand:record.slots?.offhand||record.offhand||''},healing:!!p.healing,
    enemy:!!board[actor].bad,leapPreview:ev.type==='wolf'&&ev.stage==='leap',
    secondWind:ev.ability==='second'||ev.ability==='second_wind'||ability==='potionhp'&&board[actor].type==='warrior'&&p.fx==='heal'};
 if(ability==='double'){
   // The demo wants one overall outcome as well as the individual arrow cues.
   const landed=rows.find(q=>q.outcome==='hit')||rows.find(q=>q.outcome==='partial');
   if(landed){action.outcome=landed.outcome;action.damage=rows.reduce((n,q)=>n+q.damage,0)}
   action.hpAfter=rows.at(-1).hpAfter
 }
 if(ability==='split')action.secondaryTarget=rows[1].target;
 if(ability==='intercept'){
   const prior=gbRecentEyes.get(actorID+'|'+r.id);
   const match=prior&&prior.battleNo===snapshot?.battleNo&&(!ev.movementId||ev.movementId===prior.movementId);
   if(match){action.passTarget=gbSlots.get(prior.destination);action.eyesSeen=true;gbRecentEyes.delete(actorID+'|'+r.id)}
   if(interceptMiss&&ev.targetId)action.passTarget=gbSlots.get(gbTyped(ev.targetId,'player'));
   if(!action.passTarget||!board[action.passTarget]||action.passTarget===actor)action.ability='normal';
 }
 if(board[actor].type==='warrior')strikeStyle=action.style;
 if(ev.placed44)action.placed44=ev.placed44;return action;
}

// The original V17 canvas is kept intact. No invented d20 on silent events.
// For split shots use the two original values, in arrow order.
function gbRoll(ev) {
 let raw=ev.raw,total=ev.total,gain=0,detail='';
 if(!Number.isFinite(raw)){
   const withRoll=ev.rows.filter(q=>Number.isFinite(q.raw));
   if(!withRoll.length)return null;
   raw=withRoll.map(q=>q.raw).join(' / ');
   total=withRoll.map(q=>q.total??q.raw).join(' / ');
   detail=withRoll.map(q=>q.label||({hit:'Попадание',partial:'Урон снижен',block:'Блок',miss:'Промах'})[q.outcome]).join(' / ');
 }else{
   total=Number.isFinite(total)?total:raw;
   gain=total-raw
 }
 const seal=ev.enemy&&!!ev.defenseOutcome&&!['none','miss'].includes(ev.defenseOutcome);
 const damage=ev.rows.reduce((n,r)=>n+r.damage,0);
 const delta=ev.healing?ev.rows.reduce((n,r)=>n+(Number.isFinite(r.hpAfter)&&Number.isFinite(r.hpBefore)?
   Math.max(0,r.hpAfter-r.hpBefore):['heal','royal','revive'].includes(ev.ability)?Math.max(0,r.value):0),0):-damage;
 const verdict=ev.verdict||({hit:ev.healing?'Успех':seal?'Полный урон':ev.critical?'Крит':'Попадание',miss:'Промах',partial:'Урон снижен',block:'Полный блок'})[ev.outcome];
 const tags=Object.values(ev.tags||{}).filter(Boolean).map(t=>t.text||t.label||(typeof t==='string'?t:'')).filter(Boolean);
 const note=detail||(ev.ability==='double'?ev.rows.map(r=>r.label||'').filter(Boolean).join(' / '):'')||tags.join(' · ');
 return {raw,total,gain,name:ev.who,target:ev.targetName,seal,delta,verdict,note}
}
function gbResultOnly(ev) {
 const result=gbRoll(ev);
 settledRoll=result?makeRollCaption({result,input:ev}):null
}

const gbRecentEyes=new Map();
let gbEyesShot=null;
function gbEyes(ev,snapshot){
 if(!ev){gbEyesShot=null;gbRecentEyes.clear();return}
 if(ev.stage!=='attempt')return;
 const leftID=gbTyped(ev.playerMove?ev.runnerId:ev.interceptorId,'player');
 const rightID=gbTyped(ev.playerMove?ev.guardId:ev.enemyId,'enemy');
 const i=gbSlots.get(leftID),j=gbSlots.get(rightID);
 if(!i||!j||!board[i]||!board[j])return;
 if(!ev.playerMove){
   gbRecentEyes.set(leftID+'|'+rightID,{movementId:ev.movementId,battleNo:snapshot?.battleNo,destination:gbTyped(ev.targetId,'player')});
   if(gbRecentEyes.size>32)gbRecentEyes.delete(gbRecentEyes.keys().next().value)
 }
 const a=board[i],b=board[j],k=idle(a),l=idle(b);
 if(!k||!l)return;
 const pendingShot=gbEyesShot={i,j,created:floor44.time,before:{[i]:a,[j]:b},r:a.type,id:'intercept',pass:true,card:true,banner:64,started:playing?null:floor44.time};
 settledRoll=null;
 ribbonPortrait(k);
 Promise.all([fetchArt(k),fetchArt(l),fetchArt('gaze')]).catch(()=>{if(gbEyesShot===pendingShot&&(!art[k]||!art[l]))gbEyesShot=null});
}
// Keep the 20-frame overlap used by V17. If the result arrives late, the
// already visible portion of the title never repeats or delays a later turn.
function gbEyesLead(S){
 if(!gbEyesBusy())return 0;
 const e=gbEyesShot;
 if(!((e.i===S.i&&e.j===S.j)||(e.j===S.i&&e.i===S.j))){gbEyesShot=null;return 0}
 e.started??=floor44.time;
 return Math.max(0,44-Math.floor((floor44.time-e.started)*.024))
}
function gbEyesBusy(){
 if(gbEyesShot){
   const now=floor44.time,a=gbEyesShot;
   if(a.started==null&&!playing)a.started=now;
   if(a.started==null?now-a.created>9000:now-a.started>=64000/24)gbEyesShot=null
 }
 return !!gbEyesShot
}
function gbDrawEyes(){
 if(!gbEyesBusy()||gbEyesShot.started==null)return;
 const s=gbEyesShot,k=idle(s.before[s.i]),l=idle(s.before[s.j]);
 if(art[k]&&art[l]&&sk[k]&&sk[l])titleCard(s,(floor44.time-s.started)*.024)
}

// Two arrows share one slot but each owns its own defense, damage and timing.
// Preserve the original animation/hit frames, swapping only the receipt lookup.
function gbArrowCode(S,idx,fallback){
 return S.id==='double'&&S.input?.gbReceipt?S.input.rows[idx]?.outcome||fallback:fallback
}
function gbArrowCues(S){
 const ev=S.input;
 if(!ev?.gbReceipt||!['split','double'].includes(S.id))return;
 if(S.id==='split'){
   for(const cue of S.healthCues)if(cue.reason==='damage')cue.critical=!!ev.rows.find(r=>r.target===cue.id)?.critical;
   return
 }
 if(ev.rows.length!==2||S.hits.length!==2)return;
 const a=S.before[S.j],b=S.after[S.j];
 const initial=Number(ev.rows[0].hpBefore??(a.hp+(a.tempHP||0)));
 const mid=Number(ev.rows[0].hpAfter??ev.rows[1].hpBefore??Math.max(0,initial-ev.rows[0].damage));
 const end=Number(ev.rows[1].hpAfter??(b.hp+(b.tempHP||0)));
 if(![initial,mid,end].every(Number.isFinite))return;
 const tempHP=Math.max(0,Math.min(mid,(a.tempHP||0)+mid-initial));
 S.gbMiddle={...a,hp:mid-tempHP,tempHP};
 S.healthCues=S.healthCues.filter(q=>q.id!==S.j||q.reason!=='damage');
 for(const [i,delta] of [mid-initial,end-mid].entries()){
   if(delta>=0||list(ev.rows[i].outcome,'block miss'))continue;
   S.healthCues.push({id:S.j,delta,critical:ev.rows[i].critical,reason:'damage',at:S.hits[i]})
 }
}
function gbArrowBars(S,k,a,b,t){
 if(!S.gbMiddle||k!==S.j)return hpFX.bars(S,k,a,b,t);
 const [x,y]=S.hits;
 return t<y?[a,S.gbMiddle,sat(t,x,Math.min(x+7,y))]:[S.gbMiddle,b,sat(t,y,y+7)]
}

// Room-driven viewer. Only the parent owns the transport and acknowledges actions.
// board, before and after are disposable, local copies of the presentation.
let gbJob=null,gbVolume=1,gbGeneration=0,gbLive=false,gbRaf=0,gbBound=false,gbWantsSync=null;
let gbFault=null,gbExtras=[],gbFieldKey='',gbAdaptive=false,gbSlowFrames=0,gbHold=0;
const gbMeter=(u,key,total)=>{
 if(!u||!Number.isFinite(total))return;
 const extra=key==='hp'?'tempHP':'tempMP',max=key==='hp'?'maxHP':'maxMP';
 total=Math.max(0,total);
 const temp=clamp(Math.max(total-(u[max]||total),Math.min(total,u[extra]||0)),0,total);
 u[key]=total-temp;u[extra]=temp;
 if(key==='hp'&&total>0&&u.dead){u.dead=false;delete u.remains}
};
function gbConfirmed(m,ev){
 for(const r of ev.rows||[]){
  const k=r.target,b=m.after[k],a=m.before[k];
  if(!a||!b)continue;
  const before=b.hp+(b.tempHP||0);
  const total=Number.isFinite(r.hpAfter)?r.hpAfter:r.killed?0:null;
  if(total!=null){
   if(total<before&&b.tempHP!=null)b.tempHP=Math.max(0,b.tempHP+total-before);
   gbMeter(b,'hp',total);
  }
  gbMeter(b,'mp',r.mpAfter);
 }
 if(m.lethal){
  const v=m.after[m.j];
  if(v.hp+(v.tempHP||0)>0){m.lethal=m.bladeFinish=false;m.finisher='';v.dead=false;delete v.remains}
  else{v.dead=true;if(!v.remains)v.remains=restPose(v,m)}
 }
 // A leap can have a separate defense receipt. The actual grip comes from wolfHunt.
 if(m.id==='leap'&&m.before[m.i].pin)m.released=m.before[m.i].pin;
 if(m.id==='maul'||m.id==='leap'&&ev.gbPinned){
  const a=m.after[m.i],g=m.after[m.j];if(g.hp>0)beastGrip(m.after,a,g,m)
 }
}
// Retain the impact pose on a slow TV, but pay back the skipped time on
// the next frame. Browser throttling must not stretch attacks indefinitely.
function gbAdvance(now){
 const reaction=gbJob?.move?.input?.placed44?.glance?gbJob.move:null;
 const pace=reaction?clamp(reaction.total/(reaction.gbFalls&&Object.keys(reaction.gbFalls).length?45:34),1,2.8):1;
 const elapsed=clamp(now-stamp,0,1100)*rate*.024*pace+gbHold;
 let next=frame+elapsed;gbHold=0;
 const mark=gbJob?.marks.find(h=>!h.done&&h.at>frame&&h.at+1.5<next);
 const floor=gbJob?.poses?.find(at=>at>frame&&at+1.5<next);
 if(floor!=null&&(!mark||floor<mark.at)){gbHold=next-floor;next=floor}
 else if(mark){gbHold=next-mark.at;next=mark.at}
 frame=next;gbFire(gbJob,frame)
}
function gbFire(job,f){
 if(!job||job!==gbJob||!job.move)return;
 for(const mark of job.marks){
  if(!mark.done&&mark.at<=f){
   mark.done=true;job.impact(mark.idx)
  }
 }
}
function gbComplete(job,ok){
 if(!job||job!==gbJob)return;
 clearTimeout(job.watch);
 if(ok)gbFire(job,Infinity);
 gbJob=null;job.resolve(ok);
 if(gbWantsSync&&gbLive)queueMicrotask(gbFlush)
}
function gbCancel(clear){
 gbGeneration++;gbWantsSync=null;busy=playing=false;gbExtras.length=0;
 if(gbJob)gbComplete(gbJob,true);
 hush();scene=null;finished=false;dirty=true;
 if(clear){gbRoundHide();gbBattle=null;settledRoll=null;gbFieldKey='';gbHold=0;gbBound=false}
 if(typeof gbEyes==='function')gbEyes(null)
}
function gbSound(cfg){
 mute=!!cfg.muted;gbVolume=clamp(+cfg.volume||0);
 if(mute&&voices.size)hush();
 const small=gbAdaptive||cfg.tv||innerWidth<660||(navigator.deviceMemory||8)<4;
 if(low!==!!small){low=!!small;stage.width=low?960:1600;stage.height=low?540:900;dirty=true}
}
function gbWake(){
 /* The outer page drives the clock, also while streaming. */
}
function gbTick(now){
 gbRaf=0;if(!gbLive)return;
 try{
  if(!gbBound||document.hidden)return;
  if(gbExtras.length||typeof gbEyesBusy==='function'&&gbEyesBusy())dirty=true;
  if(playing&&stamp&&now-stamp>105&&!low&&++gbSlowFrames>=6){
   gbAdaptive=low=true;stage.width=960;stage.height=540;dirty=true
  }
  tick(now)
 }catch(e){gbBroken(e)}
 finally{gbWake()}
}
function gbBroken(e){
 console.warn('V17 · показ',e);gbLive=false;
 gbCancel(true);gbFault?.(String(e?.message||e))
}
function gbText(id,value,kind,crit){
 const k=gbSlots.get(id);if(!k||!value||gbExtras.length>=28)return;
 gbExtras.push({k,label:(typeof value==='number'&&value>0?'+':'')+value,kind,crit,start:performance.now()});dirty=true
}
function gbPaintExtras(){
 if(!gbExtras.length)return;
 const now=performance.now();gbExtras=gbExtras.filter(o=>now-o.start<1230);
 const g=screenPen;g.save();g.setTransform(stage.width/W,0,0,stage.height/H,0,0);
 for(const o of gbExtras){
  const u=board[o.k];if(!u)continue;
  const t=clamp((now-o.start)/1230);
  g.globalAlpha=1-sat(t,.56,1);g.font='bold '+(o.crit?52:39)+'px Book,Georgia,serif';g.textAlign='center';
  g.fillStyle=o.kind==='mana'?'#a3dcff':o.label[0]==='-'?'#ff9081':'#a7edb1';g.lineWidth=5;g.strokeStyle='#23151e';
  const y=Math.max(75,u.y-u.h*.73-t*90);g.strokeText(o.label,u.x,y);g.fillText(o.label,u.x,y)
 }
 g.restore()
}
async function gbFlush(){
 if(!gbWantsSync||!gbLive||gbJob||busy)return;
 const snap=gbWantsSync,key=gbGeneration;gbWantsSync=null;busy=true;
 try{
  if(!gbSync(snap)){gbBound=false;return}
  await prime();if(gbGeneration!==key)return;
  gbBound=true;gbWake();dirty=true
 }catch(e){if(gbGeneration===key)gbBroken(e)}
 finally{if(key===gbGeneration){busy=false;if(gbWantsSync)gbFlush()}}
}
function gbUpdate(snap,cfg){
 gbSound(cfg);
 if(snap.fieldKey!==gbFieldKey){gbCancel(true);gbFieldKey=snap.fieldKey}
 gbLive=true;gbWantsSync=snap;gbFlush();gbWake()
}
function gbBefore(x){
 const b=copy(board),seen=new Set();
 for(const r of x.rows||[]){
  if(seen.has(r.target))continue;
  seen.add(r.target);
  const v=b[r.target];if(!v)continue;
  const prior=r.hpBefore??(v.dead&&r.damage>0&&(r.killed||r.hpAfter===0)?Math.min(v.maxHP||r.damage,r.damage):undefined);
  gbMeter(v,'hp',prior);gbMeter(v,'mp',r.mpBefore);
 }
 const a=b[x.actor];
 if(a){
  a.attempt=false;
  if(x.ability==='leap'||x.ability==='maul')a.hunt=true;
  if(x.ability==='maul'&&b[x.target]){a.pin=x.target;b[x.target].pinnedBy=x.actor}
 }
 return b
}
function gbDescribe(x){
 const source=gbBefore(x),actor=source[x.actor],v=source[x.target];
 if(!actor||!v||!specs[x.ability])return null;
 const hp=(x.rows||[]).filter(r=>r.target===x.target).at(-1);
 const lethal=(hp?.hpAfter===0||hp?.killed)&&v.bad&&!actor.bad&&!list(x.outcome,'miss block');
 const choice=lethal?(x.critical?'killcrit':'kill'):x.critical&&x.outcome==='hit'?'crit':x.outcome||'hit';
 const move=(ability)=>describeMove(x.actor,ability,x.target,choice,source,window.floor44?.camera!==false,x);
 let m=move(x.ability);
 // Missing rear slot or a stale contact must never block the real turn.
 if(m.reason&&x.ability==='intercept')m=move(actor.bad?'punch':'normal');
 if(m.reason){console.warn('V17 · '+x.ability,m.reason);return null}
 return m
}
async function gbAnimate(ev,snap,impact,job){
 if(gbRoundMotion?.playState==='running')gbRoundMotion.finish();
 const seq=gbGeneration;
 try{
  const x=gbTranslate(ev,snap);
  if(!x)return gbComplete(job,false);
  if(x.resultOnly){gbResultOnly(x);for(const r of x.rows)job.impact(r.sourceIndex);dirty=true;return gbComplete(job,true)}
  x.gbPinned=ev.gbPinned||snap.units?.get?.(ev.presentation?.actor)?.phase==='pinned';
  const m=gbDescribe(x);
  if(!m)return gbComplete(job,false);
  if(ev.placed44?.glance)m.zoom=false;
  job.move=m;
  job.poses=Object.values(m.gbFalls||{}).flatMap(t=>[m.cast+t+18,m.cast+t+25]).sort((a,b)=>a-b);
  job.marks=(x.rows||[]).map((r,i)=>({
   idx:r.sourceIndex??i,at:m.cast+(m.id==='double'?(m.hits[i]??m.hit):hitFor(m,r.target))
  })).sort((a,b)=>a.at-b.at);
  busy=true;enableSound();
  await Promise.all([prime(m),prepareSound(m)]);
  if(job!==gbJob||seq!==gbGeneration)return;
  busy=false;prepare(m);playing=true;dirty=true;stamp=performance.now();nextAudio=0;
  rate=window.floor44?.speed||1;gbHold=0;
  if(ev.type==='wolf'&&ev.durationMs>0){
   const extent=m.total+cameraPlan(m).lead+cameraPlan(m).tail;
   rate=clamp((m.cast+m.hit+cameraPlan(m).lead)*1000/(24*ev.durationMs),.6,3.2);
   frame=Math.min(extent-1,frame+(ev.elapsedMs||0)*.024*rate)
  }
  m.doneSignal=ok=>gbComplete(job,ok);
  gbWake()
 }catch(e){if(job===gbJob){busy=false;console.warn('V17 · действие',e);gbComplete(job,!!scene?.input&&scene===job.move)}}
}
function gbPerform(ev,snap,impact){
 if(!gbLive||!gbBound||gbJob)return Promise.resolve(false);
 return new Promise(resolve=>{
  const job=gbJob={resolve,impact,move:null,marks:[]};
  job.watch=0;
  gbAnimate(ev,snap,impact,job)
 })
}
async function gbBoot(){
 await Promise.all([fieldQueue.ready,typography()]);enrichTracks();
 await preloadTitle();
 window.GBViewer={
  sync:gbUpdate,play:gbPerform,flush:gbCancel,
  stop(){gbCancel(true);gbLive=false;if(gbRaf)cancelAnimationFrame(gbRaf);gbRaf=0},
  sound:gbSound,extra:gbText,onError(fn){gbFault=fn},
  eyes(e,snap){if(gbBound&&gbLive){gbEyes(e,snap);dirty=true}},
  get ready(){return gbBound&&!busy},get active(){return !!gbJob},
  get info(){return {scene:scene?.id,frame,packKind,units:ids.length,slots:Array.from(gbSlots),round:gbFieldKey,low}}
 };
 window.ready=true
}
