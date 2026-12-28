// Data only. Importing this file never starts a battle or loads media.

async function fetchJSON(url) {
  const response=await fetch(url);
  if (!response.ok) throw Error(response.status+' '+url);
  return response.json();
}
function lookup(table,key) {
  if (!Object.hasOwn(table,key)) throw new RangeError('Unknown combat key '+key);
  return table[key];
}
const urls=(items,base)=>Object.fromEntries(
  Object.entries(items||{}).map(([k,v])=>[k,new URL(v,base).href])
);

export async function resources(read=fetchJSON,root=new URL('.',import.meta.url)) {
  const cache=new Map();
  const data=url=>{
    if (!cache.has(url.href)) cache.set(url.href,Promise.resolve(read(url)).catch(error=>{
      cache.delete(url.href);
      throw error;
    }));
    return cache.get(url.href);
  };
  const catalog=await data(new URL('manifest.json',root));
  const heroModels=new URL(catalog.heroModels,root);
  const enemyModels=new URL(catalog.enemyModels,root);

  async function hero(seat,action,{byTrack=false}={}) {
    const model=lookup((await data(heroModels)).models,seat);
    const indexURL=new URL(lookup(catalog.heroes.drow,model.role),root);
    const index=await data(indexURL);
    const link=byTrack?lookup(index.tracks,action):lookup(index.actions,action).motion;
    const actionURL=new URL(link,indexURL);
    const route=await data(actionURL);
    const clipURL=route.base?new URL(route.base,actionURL):actionURL;
    const clip=await data(clipURL);
    const textures=urls(clip.textures,clipURL);
    const modelURL=new URL(model.file,heroModels).href;
    const actor=clip.tracks?.[model.variant]?model.variant:model.trackActor;
    const frames=clip.tracks?lookup(clip.tracks,actor):null;
    if (model.variant!==actor || !textures[model.pose]) textures[model.pose]=modelURL;
    return {model,modelURL,action,actor,route,clip,clipURL,frames,textures};
  }

  // Keep the catalog usable for hero data without loading enemy code or images.
  async function enemy(name,action,{tier=globalThis.GB46EnemyTextureSize??768,byMove=false}={}) {
    const route=lookup(catalog.enemies,name);
    const model=lookup((await data(enemyModels)).models,name);
    const type=model.actor;
    const quality=Number(tier)===512?512:768;
    const modelURL=new URL(model.file,enemyModels).href;
    const clipURL=new URL(lookup(route.packs,quality),root);
    const baseURL=new URL('../../../',root).href;
    if (!globalThis.GB46Atlas) await import(new URL(catalog.enemyAtlas,root).href);
    const pack=globalThis.GB46Atlas;
    if (pack.version!=='Enemy Motion v9' || type!==route.actor ||
        new URL(pack.paths[quality][type],baseURL).href!==clipURL.href)
      throw new Error('Enemy catalog and renderer versions differ');
    if (!await pack.prepare([type],{quality,baseURL})) throw new Error('Enemy quality changed while loading');
    const {motions}=pack.atlas[type];
    const aliases={
      attack:'bite', attack_critical:'boost', critical:'boost', attack_miss:'empty',
      idle:'rest', stride:'run', retreat:'run', climb:'run', descend:'run', pass:'rest',
      intercept:'bite', reply:'bite', hit_critical:'crit', heavy_hit:'crit',
      miss:byMove?'empty':'miss', dodge:'miss', dodge_hit:'miss', partial_block:'partial',
      parry:'partial', guard_hit:'block', burn:'hit', trap:'hit', bleed:'hit', freeze:'rest',
      stun:motions.stun?'stun':'flex', roar:'shout', alert:motions.look?'look':'rest',
      answer_howl:'answer', jump:'leap', maul:'tear', drop_ball:'drop', leap_miss:'leapMiss'
    };
    const key=Object.hasOwn(aliases,action)?aliases[action]:action;
    const clip=lookup(motions,key);
    const poses=new Set(clip.frames.map(frame=>frame.pose));
    if (type==='direwolf') poses.add('props');
    const textures=Object.fromEntries([...poses].map(p=>[p,pack.image(type,p).src]));
    return {model,modelURL,action,actor:type,route,clip,clipURL,textures,pack,quality};
  }

  // The original renderer expands the data in place. Each instance needs a fresh copy.
  async function hf45() {
    const media=await data(new URL(catalog.media,root));
    const source=await data(new URL(catalog.sourceData,root));
    return {HF45Media:urls(media,root),HF45Source:structuredClone(source)};
  }
  return {catalog,hero,enemy,hf45};
}
