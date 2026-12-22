// Pass a URL ending in /<enemy>/motion.json. motion(key) accepts a move folder or its legacy key.
export function expandMotion(meta,clip) {
  const {frames:changes,...info}=clip;
  const frames=[];
  let row=0;
  for(let t=0;t<clip.length;t++){
    if(changes[row+1]?.[0]===t)row++;
    const [at,pose,x,h,angle,phase,fx]=changes[row];
    frames.push({pose,x,h,angle,phase:meta.phases[phase],fx:t===at?fx:''});
  }
  return {...info,frames};
}

export async function openEnemy(manifestURL,readJSON=async url=>{
  const response=await fetch(url);
  if(!response.ok)throw new Error(response.status+' '+url);
  return response.json();
}) {
  const url=new URL(manifestURL,globalThis.location?.href);
  const meta=await readJSON(url);
  return {
    meta,
    async motion(key) {
      const legacy=Object.hasOwn(meta.moves,key)?meta.moves[key]:key;
      if(!Object.hasOwn(meta.clips,legacy))throw new RangeError('Unknown move '+key);
      const clip=await readJSON(new URL(meta.clips[legacy],url));
      return expandMotion(meta,clip);
    },
    texture(pose,tier=512) {
      const file=meta.poses[pose]?.[tier];
      if(!file)throw new RangeError('Unknown pose or tier '+pose+'/'+tier);
      return new URL(file,url).href;
    }
  };
}
