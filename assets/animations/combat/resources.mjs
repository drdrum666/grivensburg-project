// Data only. Importing this file never starts a battle or loads media.
import {openEnemy} from './enemies/enemy-motion.mjs';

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

  async function enemy(name,action,{tier=512,battle46=false,byMove=false}={}) {
    const model=lookup((await data(enemyModels)).models,name);
    const modelURL=new URL(model.file,enemyModels).href;
    const indexURL=new URL(lookup(catalog.enemies,name),root);
    const index=await data(indexURL);
    const route=lookup(byMove?index.moves:index.actions,action);
    if (route.preferred && (!battle46||!route.battle46)) {
      const metaURL=new URL(index.motion,indexURL);
      const pack=await openEnemy(metaURL,data);
      const clipURL=new URL(route.preferred,indexURL);
      const raw=await data(clipURL);
      const clip=await pack.motion(raw.move);
      const textures=Object.fromEntries(raw.poses.map(p=>[p,pack.texture(p,tier)]));
      return {model,modelURL,action,route,clip,clipURL,textures,pack};
    }
    if (!route.battle46) throw new RangeError('No clip for '+name+'/'+action);
    const clipURL=new URL(route.battle46,indexURL);
    const clip=await data(clipURL);
    return {model,modelURL,action,route,clip,clipURL,textures:urls(clip.textures,clipURL)};
  }

  // The original renderer expands the data in place. Each instance needs a fresh copy.
  async function hf45() {
    const media=await data(new URL(catalog.media,root));
    const source=await data(new URL(catalog.sourceData,root));
    return {HF45Media:urls(media,root),HF45Source:structuredClone(source)};
  }
  return {catalog,hero,enemy,hf45};
}
