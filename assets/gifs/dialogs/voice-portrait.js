// VoicePortrait · Grivensburg. Runs in the browser, with no third-party dependencies.
(function () {
  'use strict';

  const step = 0.02;
  const trackCache = new Map();
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

  function canvasOf(width, height) {
    const result = document.createElement('canvas');
    result.width = width;
    result.height = height;
    return result;
  }

  async function bytesOf(source) {
    if (source instanceof Blob) return source.arrayBuffer();
    if (source instanceof ArrayBuffer) return source;
    if (ArrayBuffer.isView(source)) return source.buffer.slice(source.byteOffset, source.byteOffset + source.byteLength);
    const response = await fetch(source);
    if (!response.ok) throw new Error('Не удалось загрузить файл (' + response.status + ').');
    return response.arrayBuffer();
  }

  function readGif(buffer,performanceOnly=false) {
    const data = new Uint8Array(buffer);
    const stringAt = (p, n) => String.fromCharCode(...data.subarray(p, p + n));
    const u16 = p => data[p] | (data[p + 1] << 8);
    const width = u16(6), height = u16(8);
    if (!/^GIF8[79]a$/.test(stringAt(0, 6)) || !width || !height || width * height > 4096000) {
      throw new Error('Нужен GIF-портрет с позами рта.');
    }
    let p = 13 + ((data[10] & 128) ? 3 * (2 << (data[10] & 7)) : 0);
    const header = data.slice(0, p);
    const frames = [];
    let meta, atlasBytes, control = { disposal: 0, transparent: false, index: 0 };
    function skipBlocks(collect) {
      const parts = [];
      while (p < data.length) {
        const size = data[p++];
        if (!size) return parts;
        if (p + size > data.length) break;
        if (collect) parts.push(collect==='bytes'?data.subarray(p,p+size):stringAt(p,size));
        p += size;
      }
      throw new Error('Файл GIF обрывается внутри кадра.');
    }
    while (p < data.length) {
      const kind = data[p++];
      if (kind === 0x3b) break;
      if (kind === 0x21) {
        const tag = data[p++];
        if (tag === 0xf9) {
          if (data[p] !== 4 || data[p + 5] !== 0) throw new Error('Повреждён заголовок кадра GIF.');
          control = { duration:u16(p+2)*10, disposal: (data[p + 1] >> 2) & 7, transparent: !!(data[p + 1] & 1), index: data[p + 4] };
          p += 6;
        } else if (tag === 0xff) {
          const len = data[p++], name = stringAt(p, len);
          p += len;
          const parts = skipBlocks(name==='GRVMOUTH001'?'bytes':name==='GRVVOICE001');
          if(name==='GRVMOUTH001')atlasBytes=new Blob(parts,{type:'image/webp'});
          if (name === 'GRVVOICE001') meta = JSON.parse(parts.join(''));
        } else {
          skipBlocks(false);
        }
      } else if (kind === 0x2c) {
        const left = u16(p), top = u16(p + 2), w = u16(p + 4), h = u16(p + 6), flags = data[p + 8];
        if (!w || !h || left + w > width || top + h > height) throw new Error('Кадр выходит за границы портрета.');
        const tailStart = p + 9;
        p = tailStart + ((flags & 128) ? 3 * (2 << (flags & 7)) : 0) + 1;
        skipBlocks(false);
        const smallHeader = header.slice();
        smallHeader.set([w & 255, w >> 8, h & 255, h >> 8], 6);
        const gce = new Uint8Array([0x21,0xf9,4,control.transparent ? 5 : 4,0,0,control.index,0]);
        const descriptor = new Uint8Array([0x2c,0,0,0,0,w & 255,w >> 8,h & 255,h >> 8,flags]);
        const blob = new Blob([smallHeader,gce,descriptor,data.subarray(tailStart,p),new Uint8Array([0x3b])], {type:'image/gif'});
        frames.push({left,top,w,h,disposal:control.disposal,duration:control.duration||40,blob});
        if (frames.length > (performanceOnly?1500:500)) throw new Error('Слишком много кадров для портрета.');
        control = { disposal: 0, transparent: false, index: 0 };
      } else {
        throw new Error('Не удалось прочитать GIF-портрет.');
      }
    }
    if(performanceOnly && frames.length)return {width,height,frames};
    if (!frames.length || !meta || meta.format !== 1 || !meta.layers || !meta.layers.mouth) {
      throw new Error('В этом GIF нет разметки поз рта.');
    }
    for (const [name, layer] of Object.entries(meta.layers)) {
      const count = {mouth: 6, eyes: 3, hand: 4}[name];
      if (!count || !Array.isArray(layer.box) || layer.box.length !== 4 ||
          !Array.isArray(layer.frames) || layer.frames.length !== count ||
          layer.frames.some(id => !Number.isInteger(id) || id < 0 || id >= frames.length)) throw new Error('Неверная разметка поз.');
      const [x,y,w,h] = layer.box;
      if (layer.box.some(v => !Number.isInteger(v)) || x < 0 || y < 0 || w < 1 || h < 1 || x+w > width || y+h > height) {
        throw new Error('Неверная область анимации.');
      }
    }
    const rig=meta.articulation;
    let standard=null;
    if(rig){
      if(rig.levels!==5 || rig.shapes!==5 || !Array.isArray(rig.frames) || rig.frames.length!==26 ||
         rig.frames[0]!==0 || rig.frames.some(i=>!Number.isInteger(i)||i<0||i>=frames.length)) {
        throw new Error('Неверная последовательность артикуляции.');
      }
      standard=meta.layers.mouth.frames.map(i=>rig.frames.indexOf(i));
      if(standard.includes(-1)) throw new Error('Отсутствует основная поза рта.');
      meta.layers.mouth={box:meta.layers.mouth.box, frames:rig.frames};
    }
    const curve=meta.speechCurve, baseFrame=meta.baseFrame || 0;
    if(!Number.isInteger(baseFrame)||baseFrame<0||baseFrame>=frames.length)throw Error('Неверный кадр покоя.');
    if(curve){
      if(rig || curve.divisions!==4 || !Array.isArray(curve.frames) || curve.frames.length!==51 ||
         curve.frames.some(i=>!Number.isInteger(i)||i<0||i>=frames.length) ||
         curve.frames.slice(0,6).some((v,i)=>v!==meta.layers.mouth.frames[i]))throw Error('Повреждены переходы рта.');
      meta.layers.mouth={box:meta.layers.mouth.box,frames:curve.frames};
    }
    const atlas=meta.speechAtlas;
    if(atlas && (rig||curve||!atlasBytes||atlas.count!==51||atlas.divisions!==4||!Number.isInteger(atlas.columns)||atlas.columns<1||atlas.columns>16))throw Error('Неверный лист мимики.');
    return {width,height,frames,layers:meta.layers,standard,curve:!!(curve||atlas),actor:meta.actor,baseFrame,atlas,atlasBytes,composite:!!rig||!!curve||!!atlas||meta.layerCompositing==='delta'};
  }

  async function nativeBitmap(blob) {
    if (typeof createImageBitmap === 'function') {
      try { return await createImageBitmap(blob); } catch (_) { /* Use the browser’s image element decoder. */ }
    }
    const url = URL.createObjectURL(blob);
    try {
      return await new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('Браузер не смог прочитать кадр GIF.'));
        image.src = url;
      });
    } finally { URL.revokeObjectURL(url); }
  }

  // The studio takes use the original animation clock. Each WebP frame is decoded as a still
  // so play, pause and seeking work on file:// and in browsers without WebCodecs.
  const performanceAssets=new Map();
  const actorLibraries=new Map();
  const driverURL=document.currentScript && document.currentScript.src;
  function recordedLibrary(actor){
    const libraries=window.GrivensburgRecorded || {};
    if(libraries[actor])return Promise.resolve(libraries[actor]);
    if(!driverURL || !['magamed','julian','barman'].includes(actor))return Promise.resolve(null);
    if(actorLibraries.has(actor))return actorLibraries.get(actor);
    const job=new Promise(resolve=>{
      const script=document.createElement('script');
      script.src=new URL('performances/'+actor+'.js',driverURL).href;
      script.onload=()=>{script.remove();resolve((window.GrivensburgRecorded || {})[actor] || null);};
      script.onerror=()=>{script.remove();actorLibraries.delete(actor);resolve(null);};
      document.head.append(script);
    });
    actorLibraries.set(actor,job);
    return job;
  }
  function u24(bytes,pos){return bytes[pos] | (bytes[pos+1]<<8) | (bytes[pos+2]<<16);}
  function putWord(bytes,pos,value){
    bytes[pos]=value&255;bytes[pos+1]=(value>>>8)&255;bytes[pos+2]=(value>>>16)&255;bytes[pos+3]=value>>>24;
  }
  function stillFrame(payload,width,height){
    // Animated WebP stores ALPH, VP8 and VP8L image chunks inside each ANMF.
    const header=new Uint8Array(30);
    header.set([82,73,70,70,0,0,0,0,87,69,66,80,86,80,56,88,10,0,0,0,16,0,0,0]);
    putWord(header,4,header.length+payload.byteLength-8);
    header[24]=(width-1)&255;header[25]=(width-1)>>8;header[26]=(width-1)>>16;
    header[27]=(height-1)&255;header[28]=(height-1)>>8;header[29]=(height-1)>>16;
    return new Blob([header,payload],{type:'image/webp'});
  }
  function paintTakeFrame(ctx,frames,index){
    const previous=frames[index-1],f=frames[index];
    if(previous && previous.dispose)ctx.clearRect(previous.x,previous.y,previous.w,previous.h);
    if(!f.blend)ctx.clearRect(f.x,f.y,f.w,f.h);
    ctx.drawImage(f.image,f.x,f.y);
  }
  async function decodeTake(b64){
    const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
    const view=new DataView(bytes.buffer);
    const tag=p=>String.fromCharCode(...bytes.subarray(p,p+4));
    if(tag(0)!=='RIFF'||tag(8)!=='WEBP')throw Error('Повреждена запись движения.');
    const frames=[];let w=0,h=0,endTime=0;
    for(let p=12;p+8<=bytes.length;){
      const size=view.getUint32(p+4,true),start=p+8,end=start+size;
      if(end>bytes.length)throw Error('Данные движения обрываются.');
      const type=tag(p);
      if(type==='VP8X'&&size>=10){w=u24(bytes,start+4)+1;h=u24(bytes,start+7)+1;}
      if(type==='ANMF'&&size>=16){
        const x=2*u24(bytes,start),y=2*u24(bytes,start+3),fw=u24(bytes,start+6)+1,fh=u24(bytes,start+9)+1;
        const ms=u24(bytes,start+12),flags=bytes[start+15];
        if(!w||!h||x+fw>w||y+fh>h||frames.length>=1500)throw Error('Неверный кадр движения.');
        endTime+=ms;
        frames.push({x,y,w:fw,h:fh,endTime,blend:!(flags&2),dispose:!!(flags&1),blob:stillFrame(bytes.subarray(start+16,end),fw,fh)});
      }
      p=end+(size&1);
    }
    if(!frames.length||!endTime||w*h>2000000)throw Error('Нет кадров движения.');
    let next=0;
    await Promise.all(Array.from({length:4},async()=>{
      while(next<frames.length){const f=frames[next++];f.image=await nativeBitmap(f.blob);delete f.blob;}
    }));
    return checkpointTake(frames,w,h,endTime);
  }
  function checkpointTake(frames,w,h,endTime){
    const stride=48,checkpoints=new Map(),surface=canvasOf(w,h),ctx=surface.getContext('2d');
    for(let i=0;i<frames.length;i++){
      paintTakeFrame(ctx,frames,i);
      if(i%stride===stride-1 && i+1<frames.length){
        const copy=canvasOf(w,h);copy.getContext('2d').drawImage(surface,0,0);checkpoints.set(i,copy);
      }
    }
    return {w,h,frames,endTime,stride,checkpoints};
  }
  async function loadTake(actor,name){
    if(!['magamed','barman','julian'].includes(actor)||typeof name!=='string'||!name.startsWith(actor+'_')||!/^[a-z_]+$/.test(name))return null;
    const key=name;
    if(performanceAssets.has(key))return performanceAssets.get(key);
    const pending=(async()=>{
      const library=await recordedLibrary(actor);
      return library&&Object.prototype.hasOwnProperty.call(library,name)?decodeTake(library[name]):null;
    })();
    performanceAssets.set(key,pending);
    if(performanceAssets.size>2)performanceAssets.delete(performanceAssets.keys().next().value);
    try{const take=await pending;if(!take)performanceAssets.delete(key);return take;}catch(error){performanceAssets.delete(key);throw error;}
  }
  function takePlayer(take){
    const surface=canvasOf(take.w,take.h),ctx=surface.getContext('2d');
    let index=-1;
    return (time,target,w,h,force)=>{
      const ms=Math.min(take.endTime-1,Math.max(0,time*1000)),frames=take.frames;
      let low=0,high=frames.length-1;
      while(low<high){const middle=(low+high)>>1;if(ms<frames[middle].endTime)high=middle;else low=middle+1;}
      if(low===index&&!force)return;
      if(low<index||low-index>take.stride){
        const previous=Math.floor(low/take.stride)*take.stride-1;
        ctx.clearRect(0,0,take.w,take.h);
        if(previous>=0)ctx.drawImage(take.checkpoints.get(previous),0,0);
        index=previous;
      }
      while(index<low)paintTakeFrame(ctx,frames,++index);
      target.clearRect(0,0,w,h);target.drawImage(surface,0,0,w,h);
    };
  }

  const speechCurves=new WeakMap();
  function transitionPose(a,b,t){
    if(a===b||t<=0)return a;
    if(t>=1)return b;
    if(a>b)return transitionPose(b,a,1-t);
    const phase=Math.round(4*t*t*(3-2*t));
    if(!phase)return a;if(phase===4)return b;
    return 6+3*(a*(11-a)/2+b-a-1)+phase-1;
  }
  function speechCurve(track){
    if(speechCurves.has(track))return speechCurves.get(track);
    const source=track.visemes || track.mouth,out=new Uint8Array(source.length);
    let first=0;
    while(first<source.length){
      while(first<source.length && !source[first])first++;
      let end=first;
      while(end<source.length && source[end])end++;
      if(first===end)break;
      const ms=track.step*1000;
      // One held drawing at a syllable peak. Each transition takes at most about a tenth of a second.
      const anchors=[{time:first-.5,pose:0}];
      for(let start=first;start<end;){
        let stop=start+1;
        while(stop<end&&source[stop]===source[start])stop++;
        let pose=source[start];
        if(end-first<.075/track.step && pose===3)pose=2;
        const mid=(start+stop-1)/2;
        if((stop-start)*ms>=90){
          const inset=Math.min(52/ms,(stop-start-1)/2);
          anchors.push({time:start+inset,pose},{time:stop-1-inset,pose});
        }else anchors.push({time:mid,pose});
        start=stop;
      }
      anchors.push({time:end-.5,pose:0});
      let anchor=0;
      for(let i=first;i<end;i++){
        while(anchor+2<anchors.length && anchors[anchor+1].time<=i)anchor++;
        const a=anchors[anchor],b=anchors[anchor+1];
        const t=Math.max(0,Math.min(1,(i-a.time)/Math.max(.01,b.time-a.time)));
        out[i]=transitionPose(a.pose,b.pose,t);
      }
      first=end;
    }
    speechCurves.set(track,out);return out;
  }

  async function readPoses(source) {
    const gif = readGif(await bytesOf(source));
    const screen = canvasOf(gif.width, gif.height);
    const ctx = screen.getContext('2d', {willReadFrequently: true});
    const base = canvasOf(gif.width, gif.height);
    const layers = {};
    for (const [name, layer] of Object.entries(gif.layers)) layers[name] = { box: layer.box, images: [] };
    const last = Math.max(gif.baseFrame,...Object.values(gif.layers).flatMap(layer => layer.frames));
    for (let i = 0; i <= last; i++) {
      const f = gif.frames[i];
      const saved = f.disposal === 3 ? ctx.getImageData(f.left,f.top,f.w,f.h) : null;
      const bitmap = await nativeBitmap(f.blob);
      ctx.drawImage(bitmap, f.left, f.top);
      if (bitmap.close) bitmap.close();
      if (i===gif.baseFrame) base.getContext('2d').drawImage(screen, 0, 0);
      for (const [name, layer] of Object.entries(gif.layers)) {
        const [x,y,w,h] = layer.box;
        layer.frames.forEach((frame, pose) => {
          if (frame !== i) return;
          const patch = canvasOf(w,h);
          patch.getContext('2d').drawImage(screen,x,y,w,h,0,0,w,h);
          layers[name].images[pose] = patch;
        });
      }
      if (f.disposal === 2) ctx.clearRect(f.left,f.top,f.w,f.h);
      if (saved) ctx.putImageData(saved,f.left,f.top);
    }
    if(gif.atlas){
      const sheet=await nativeBitmap(gif.atlasBytes),mouth=layers.mouth,[,,w,h]=mouth.box;
      const cols=gif.atlas.columns,count=gif.atlas.count;
      if(sheet.width!==cols*w||sheet.height!==Math.ceil(count/cols)*h)throw Error('Размер листа мимики не совпадает.');
      mouth.images=Array.from({length:count},(_,i)=>{
        const tile=canvasOf(w,h);
        tile.getContext('2d').drawImage(sheet,(i%cols)*w,Math.floor(i/cols)*h,w,h,0,0,w,h);
        return tile;
      });
      if(sheet.close)sheet.close();
    }
    if(gif.composite){
      for(const layer of Object.values(layers)){
        const [, ,w,h]=layer.box;
        const neutral=layer.images[0].getContext('2d').getImageData(0,0,w,h).data;
        layer.overlays=layer.images.map((image,index)=>{
          if(!index)return null;
          const pix=image.getContext('2d').getImageData(0,0,w,h);
          const erase=canvasOf(w,h),etc=erase.getContext('2d'),cut=etc.createImageData(w,h);
          let hasCut=false;
          for(let p=0;p<pix.data.length;p+=4){
            if(pix.data[p+3]===0 && neutral[p+3]!==0){cut.data[p+3]=255;hasCut=true;continue;}
            if(pix.data[p]===neutral[p] && pix.data[p+1]===neutral[p+1] &&
               pix.data[p+2]===neutral[p+2] && pix.data[p+3]===neutral[p+3])pix.data[p+3]=0;
          }
          const paint=canvasOf(w,h);paint.getContext('2d').putImageData(pix,0,0);
          if(hasCut)etc.putImageData(cut,0,0);
          return {paint,erase:hasCut?erase:null};
        });
      }
    }
    return {base,layers,standard:gif.standard,composite:gif.composite,curve:gif.curve,actor:gif.actor};
  }

  function motionFromTargets(mouth,targets,colors,interval) {
    const detail=new Uint8Array(mouth.length);
    let jaw=0, color=.5;
    const attack=1-Math.exp(-interval/.037),release=1-Math.exp(-interval/.040);
    const turn=1-Math.exp(-interval/.046);
    for(let j=0;j<mouth.length;j++){
      if(!mouth[j]){jaw=0;color=.5;continue;}
      const next=(j+1<mouth.length&&mouth[j+1]) ? targets[j+1] : 0;
      const target=.72*targets[j]+.28*next;
      jaw+=clamp((target-jaw)*(target>jaw?attack:release),-12*interval,10.5*interval);
      color+=clamp((colors[j]-color)*turn,-9*interval,9*interval);
      detail[j]=Math.max(1,Math.round(15*jaw)) | (Math.round(15*clamp(color,0,1))<<4);
    }
    return detail;
  }

  function legacyMotion(track) {
    const heights=[0,.16,.49,.91,.53,.26],colors=[.5,.5,.5,.5,.94,.06];
    return motionFromTargets(track.mouth,Float32Array.from(track.mouth,p=>heights[p]||0),
                             Float32Array.from(track.mouth,p=>colors[p]??.5),track.step);
  }

  // Select an in-between with its own painted shading. The rest pose is exact in every speech pause.
  function mouthAt(track,motion,time) {
    const tick=time/track.step,index=Math.floor(tick);
    if(!track.mouth[index]) return 0;
    const part=tick-index,here=motion[index],next=(motion[index+1]||0);
    const jaw=((here&15)*(1-part)+(next&15)*part)/15;
    const toColor=track.mouth[index+1] ? next>>4 : here>>4;
    const color=((here>>4)*(1-part)+toColor*part)/15;
    const level=clamp(Math.round(5*jaw),1,5);
    return 1+(level-1)*5+clamp(Math.round(4*color),0,4);
  }

  // Broad mouth shapes use the envelope and the balance of low, mid, and high bands in the voice stem.
  function analyse(buffer) {
    const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
    const hop = Math.max(1, Math.round(buffer.sampleRate * step));
    const length = Math.ceil(buffer.length / hop);
    const mouth = new Uint8Array(length), hand = new Uint8Array(length);
    const db = new Float32Array(length), lowShare = new Float32Array(length), hiss = new Float32Array(length);
    const lower = new Float64Array(channels.length), upper = new Float64Array(channels.length);
    const lowAlpha = 1 - Math.exp(-2*Math.PI*460/buffer.sampleRate);
    const highAlpha = 1 - Math.exp(-2*Math.PI*2200/buffer.sampleRate);
    for (let j = 0; j < length; j++) {
      const first = j*hop, end = Math.min(first+hop,buffer.length);
      let power = 0, lowPower = 0, highPower = 0;
      for (let ch=0; ch<channels.length; ch++) {
        const signal = channels[ch];
        let lo = lower[ch], hi = upper[ch];
        for (let k=first; k<end; k++) {
          const sample = signal[k];
          lo += lowAlpha*(sample-lo);
          hi += highAlpha*(sample-hi);
          power += sample*sample;
          lowPower += lo*lo;
          highPower += (sample-hi)*(sample-hi);
        }
        lower[ch] = lo;
        upper[ch] = hi;
      }
      db[j] = 10*Math.log10(1e-12 + power/Math.max(1,(end-first)*channels.length));
      lowShare[j] = lowPower/(power+1e-12);
      hiss[j] = highPower/(power+1e-12);
    }
    const track = {step: hop / buffer.sampleRate, mouth, hand, detail:new Uint8Array(length)};
    const sorted = Float32Array.from(db).sort();
    if (!length || sorted[length-1] < -74) return track;
    const at = q => sorted[Math.floor(q*(length-1))];
    const loud = Math.max(at(.94), at(1)-10);
    const open = Math.max(-67, Math.min(loud-15, Math.max(loud-37, at(.08)+8)));
    const close = open-3;
    let speaking = false, quiet = 0, pose = 0, held = 0, level = 0;
    for (let j=0; j<length; j++) {
      if (db[j] >= open) { speaking = true; quiet = 0; }
      else if (db[j] < close) { if (++quiet >= 2) speaking = false; }
      else quiet = 0;
      if (!speaking) { pose = 0; held = 0; level = 0; continue; }
      const raw = clamp((db[j]-open)/(loud-open),0,1);
      level += (raw>level ? .72 : .48)*(raw-level);
      let target;
      if (hiss[j] > .12 && level < .82) target = 5;
      else if (lowShare[j] > .69 && level > .37 && level < .82) target = 4;
      else if (level > .72) target = 3;
      else if (level > .34) target = 2;
      else target = 1;
      if (!pose || (target !== pose && held >= 3)) { pose=target; held=0; }
      mouth[j]=pose;
      held++;
    }

    // Jaw and lip rounding have separate curves. Consonants can approach closure within a spoken phrase.
    const jawTargets=new Float32Array(length),colors=new Float32Array(length);
    const soft=Math.max(open+2,loud-29);
    for(let j=0;j<length;j++){
      if(!mouth[j])continue;
      const strength=clamp((db[j]-soft)/(loud-soft),0,1);
      const consonant=clamp((hiss[j]-.08)/.24,0,1);
      const measuredColor=clamp(.48+(lowShare[j]-.53)*1.40-hiss[j]*1.80,0,1);
      colors[j]=measuredColor*(1-consonant)+.065*consonant;
      const stress=clamp((strength-.68)/.32,0,1);
      colors[j]+=(.5-colors[j])*stress*.34;
      jawTargets[j]=(.075+.925*Math.pow(strength,1.38))*(1-.64*consonant);
    }
    track.detail=motionFromTargets(mouth,jawTargets,colors,track.step);

    // Cue the familiar small hand gesture at an accented syllable, with time to settle before a long pause.
    let next = Math.round(.45/track.step);
    for (let j=next; j+35<length; j++) {
      if (j<next || mouth[j] !== 3) continue;
      let voiced=0;
      for (let n=0;n<30;n++) if (mouth[j+n]) voiced++;
      if (voiced<19) continue;
      const levels=[1,1,1,1,2,2,2,2,3,3,3,3,3,3,3,3,3,2,2,2,2,1,1,1,1];
      hand.set(levels,j);
      next=j+Math.round(4.1/track.step);
    }
    return track;
  }

  let decoder;
  async function fromSource(source) {
    const bytes = await bytesOf(source);
    if (!decoder) {
      const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      if (!Offline) throw new Error('В этом браузере недоступен анализ звука.');
      decoder = new Offline(1,1,22050);
    }
    const buffer = await new Promise((resolve,reject) => decoder.decodeAudioData(bytes.slice(0),resolve,reject));
    return analyse(buffer);
  }

  function prepareAudio(source) {
    if (typeof source !== 'string' || source.startsWith('data:')) return fromSource(source);
    if (trackCache.has(source)) return trackCache.get(source);
    const promise = fromSource(source);
    trackCache.set(source,promise);
    if (trackCache.size > 32) trackCache.delete(trackCache.keys().next().value);
    promise.catch(() => { if (trackCache.get(source)===promise) trackCache.delete(source); });
    return promise;
  }

  class VoicePortrait {
    constructor(canvas, sprite) {
      this.canvas=canvas;
      this.sprite=sprite;
      canvas.width=sprite.base.width;
      canvas.height=sprite.base.height;
      this.ctx=canvas.getContext('2d');
      this.ctx.drawImage(sprite.base,0,0);
      this.poses={mouth:0,eyes:0,hand:0};
      this.unfollow=null;
    }
    static async load(canvas,source) {
      return new VoicePortrait(canvas,await readPoses(source));
    }
    prime(track) {return loadTake(this.sprite.actor,track.performance);}
    draw(mouth=0,eyes=0,hand=0) {
      this.render(this.sprite.standard ? this.sprite.standard[mouth] || 0 : mouth, eyes, hand);
    }
    render(mouth=0,eyes=0,hand=0) {
      if(this.recordedActive){
        this.ctx.clearRect(0,0,this.canvas.width,this.canvas.height);
        this.ctx.drawImage(this.sprite.base,0,0);
        this.recordedActive=false;
        this.poses={mouth:0,eyes:0,hand:0};
      }
      const requested={mouth,eyes,hand};
      if(this.sprite.composite){
        const layers=Object.entries(this.sprite.layers);
        const changed=layers.filter(([key])=>this.poses[key]!==requested[key]);
        if(!changed.length)return;
        const ctx=this.ctx;
        ctx.save();
        ctx.beginPath();
        for(const [,layer] of changed)ctx.rect(...layer.box);
        ctx.clip();
        ctx.clearRect(0,0,this.canvas.width,this.canvas.height);
        ctx.drawImage(this.sprite.base,0,0);
        for(const [key,layer] of layers){
          const id=requested[key]||0;
          this.poses[key]=id;
          const entry=layer.overlays[id];
          if(!entry)continue;
          const [x,y]=layer.box;
          if(entry.erase){
            ctx.globalCompositeOperation='destination-out';
            ctx.drawImage(entry.erase,x,y);
            ctx.globalCompositeOperation='source-over';
          }
          ctx.drawImage(entry.paint,x,y);
        }
        ctx.restore();
        return;
      }
      for (const [key,layer] of Object.entries(this.sprite.layers)) {
        const id=requested[key] || 0;
        if (this.poses[key]===id) continue;
        const patch=layer.images[id] || layer.images[0];
        const [x,y,w,h]=layer.box;
        this.ctx.clearRect(x,y,w,h);
        this.ctx.drawImage(patch,x,y);
        this.poses[key]=id;
      }
    }
    follow(audio,options={}) {
      if (this.unfollow) this.unfollow();
      let track=null, motion=null, curve=null, playTake=null, key=null, revision=0, raf=0, running=false, disposed=false;
      const currentKey=() => audio.currentSrc || audio.src || '';
      const stop=() => {
        running=false;
        cancelAnimationFrame(raf);
        raf=0;
        this.speechPose=0;this.draw();
      };
      const prepare=() => {
        const url=currentKey();
        if (url===key) return;
        const id=++revision;
        key=url;
        track=null;playTake=null;curve=null;
        this.draw();
        if (!url) return;
        Promise.resolve().then(() => options.getTimeline ? options.getTimeline(url,audio) : VoicePortrait.useTimings(window.GrivensburgVoiceTimings || {})(url))
          .then(value => {
            if (disposed || id!==revision) return;
            if (!value || !(value.step>0) || !value.mouth) throw new Error('Нет данных для этой реплики.');
            motion=this.sprite.standard ? value.detail || legacyMotion(value) : null;
            curve=this.sprite.curve?speechCurve(value):null;
            track=value;
            if(value.performance)this.prime(value).then(take=>{
              if(take&&!disposed&&id===revision)playTake=takePlayer(take);
            }).catch(error=>{if(!disposed&&id===revision&&options.onError)options.onError(error);});
          }).catch(error => {
            if (!disposed && id===revision && options.onError) options.onError(error);
          });
      };
      const tick=() => {
        raf=0;
        if (disposed || !running || audio.paused || audio.ended || audio.seeking || audio.readyState<2) {stop();return;}
        prepare();
        if (track && !audio.muted && audio.volume>0) {
          const t=audio.currentTime, index=Math.floor(t/track.step);
          const blink=(t+1.33)%3.79;
          const eyes=blink<.055 ? 1 : blink<.13 ? 2 : blink<.195 ? 1 : 0;
          const logical=track.mouth[index]||0;
          this.speechPose=logical;
          if(playTake){
            playTake(t,this.ctx,this.canvas.width,this.canvas.height,!this.recordedActive);
            this.recordedActive=true;
            this.poses={mouth:logical,eyes,hand:track.hand ? track.hand[index]||0 : 0};
          }else{
            const pose=curve ? curve[index]||0 : motion ? mouthAt(track,motion,t) : logical;
            this.render(pose,eyes,track.hand ? track.hand[index] || 0 : 0);
          }
        } else this.draw();
        raf=requestAnimationFrame(tick);
      };
      const start=() => {
        if (disposed || audio.paused || audio.seeking || audio.ended) return;
        prepare();
        if (running) return;
        running=true;
        tick();
      };
      const seeked=() => { if (!audio.paused && audio.readyState>=3) start(); };
      const volume=() => { if (audio.muted || audio.volume===0){this.speechPose=0;this.draw();} };
      const emptied=() => { revision++;key=null;track=null;stop(); };
      const events={loadstart:prepare,loadedmetadata:prepare,playing:start,seeked,
                    pause:stop,ended:stop,waiting:stop,seeking:stop,error:emptied,emptied,volumechange:volume};
      for (const [event,listener] of Object.entries(events)) audio.addEventListener(event,listener);
      prepare();
      if (!audio.paused && audio.readyState>=3) start();
      this.unfollow=() => {
        if (disposed) return;
        disposed=true;
        revision++;
        stop();
        for (const [event,listener] of Object.entries(events)) audio.removeEventListener(event,listener);
        this.unfollow=null;
      };
      return this.unfollow;
    }
    destroy() { if (this.unfollow) this.unfollow(); }
  }

  // Compact (run length, mouth + hand) pairs for builds opened from a local HTML file.
  function packTiming(track) {
    const bytes=[];
    for (let i=0;i<track.mouth.length;) {
      const pose=track.mouth[i] | ((track.hand ? track.hand[i] : 0)<<3);
      let count=1;
      while (count<255 && i+count<track.mouth.length &&
             (track.mouth[i+count] | ((track.hand ? track.hand[i+count] : 0)<<3))===pose) count++;
      bytes.push(count,pose);
      i+=count;
    }
    const chunks=[];
    for (let i=0;i<bytes.length;i+=8192) chunks.push(String.fromCharCode(...bytes.slice(i,i+8192)));
    const record={step:track.step,runs:btoa(chunks.join(''))};
    if(track.detail){
      const parts=[];
      for(let p=0;p<track.detail.length;p+=8192)parts.push(String.fromCharCode(...track.detail.subarray(p,p+8192)));
      record.detail=btoa(parts.join(''));
    }
    return record;
  }

  function unpackTiming(record) {
    const bytes=atob(record.runs);
    if (bytes.length%2 || !(record.step>0)) throw new Error('Повреждена разметка реплики.');
    let length=0;
    for (let i=0;i<bytes.length;i+=2) length+=bytes.charCodeAt(i);
    const mouth=new Uint8Array(length), hand=new Uint8Array(length);
    let pos=0;
    for (let i=0;i<bytes.length;i+=2) {
      const end=pos+bytes.charCodeAt(i), pose=bytes.charCodeAt(i+1);
      mouth.fill(pose&7,pos,end);
      hand.fill(pose>>3,pos,end);
      pos=end;
    }
    const track={step:record.step,mouth,hand};
    if(typeof record.performance==='string')track.performance=record.performance;
    if(record.visemes){
      const runs=atob(record.visemes),visemes=new Uint8Array(length);
      let pos=0;
      if(runs.length%2)throw Error('Повреждена разметка губ.');
      for(let i=0;i<runs.length;i+=2){
        const count=runs.charCodeAt(i),shape=runs.charCodeAt(i+1);
        if(!count||shape>5||pos+count>length)throw Error('Неверная поза губ.');
        visemes.fill(shape,pos,pos+count);pos+=count;
      }
      if(pos!==length)throw Error('Разметка губ обрывается.');
      track.visemes=visemes;
    }
    if(record.detail){
      const values=atob(record.detail);
      if(values.length!==length)throw new Error('Длина таймингов артикуляции не совпадает с репликой.');
      track.detail=Uint8Array.from(values,c=>c.charCodeAt(0));
    }
    return track;
  }

  VoicePortrait.packTiming=packTiming;
  VoicePortrait.unpackTiming=unpackTiming;
  VoicePortrait.useTimings=table => url => {
    const path=new URL(url,document.baseURI).pathname;
    const name=decodeURIComponent(path.slice(path.lastIndexOf('/')+1));
    return Object.prototype.hasOwnProperty.call(table,name) ? unpackTiming(table[name]) : prepareAudio(url);
  };
  VoicePortrait.prepareAudio=prepareAudio;
  VoicePortrait.analyse=analyse;
  window.VoicePortrait=VoicePortrait;
}());
