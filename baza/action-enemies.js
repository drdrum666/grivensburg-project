/* Гривенсбург · Action XI. Позы противников из общего атласа Enemy Motion v9. */
(function (host) {
  'use strict';
  const heights = {rat:42.9, ratKing:121, wolf:60, direwolf:75, bandit:110, bowman:110, chief:121};
  const byKey = new Map(Object.entries({
    fat_rat:'rat', rat:'rat', rat_king:'ratKing', ratking:'ratKing', king_rat:'ratKing',
    wild_wolf:'wolf', wolf:'wolf', direwolf:'direwolf', dire_wolf:'direwolf',
    alfa_wolf:'direwolf', alfawolf:'direwolf', alpha_wolf:'direwolf',
    bandit:'bandit', bandit_leader:'chief', bandit_boss:'chief', bossbandit:'chief', chief:'chief',
    bandit_archer:'bowman', archer_bandit:'bowman', bowman:'bowman'
  }));
  function model(record) {
    if (typeof record === 'string') record = {key:record};
    if (!record) return '';
    for (const item of [record.key,record.enemyKey,record.baseKey,record.model,record.type,
                        record.id,record.img,record.icon]) {
      if (typeof item !== 'string') continue;
      const name = item.split('?')[0].split('/').pop().toLowerCase()
        .replace(/^enemy:/, '').replace(/\.(?:webp|png|jpe?g)$/,'')
        .replace(/[ -]/g,'_').replace(/(?:_icon)?(?:[#:._]?\d+)?$/,'');
      if (byKey.has(name)) return byKey.get(name);
    }
    return '';
  }
  const scale = id => (Number(heights[id]) || 110) / 110;

  let redraw = () => {};
  const pending = new Map();
  const quality = () => host.GB46EnemyTextureSize === 512 ? 512 : 768;
  function init(base, requestRedraw) {
    redraw = typeof requestRedraw === 'function' ? requestRedraw : () => {};
  }
  function prepare(unit, action='idle') {
    const type=unit.model, api=host.GB46Atlas, q=quality();
    if (!api || !Object.hasOwn(heights,type)) return Promise.resolve(false);
    if (api.quality===q && api.atlas[type]) return Promise.resolve(true);
    const cached=pending.get(type);
    if (cached?.q===q && (!cached.retry || cached.retry>Date.now())) return cached.ready;
    const entry={q};
    pending.set(type,entry);
    entry.ready=Promise.resolve().then(() => api.prepare([type],{quality:q,baseURL:'.'}))
      .then(ok => {
        if (pending.get(type)===entry) pending.delete(type);
        if (ok && quality()===q) redraw();
        return !!ok;
      }, error => {
        entry.retry=Date.now()+5000;
        console.warn('Enemy Motion v9',type,error);
        return false;
      });
    return entry.ready;
  }
  const aliases={
    idle:'rest', attack:'bite', punch:'bite', normal:'bite', enemy:'bite', shoot:'bite', arrow:'bite',
    hard:'boost', crit:'boost', fury:'shout', fear_howl:'howl', wolf_leap:'leap',
    wolf_maul:'tear', maul:'tear', pin:'hold', alert:'answer',
    guard:'block', dodge:'miss', hurt:'hit', flinch:'hit', damage:'hit',
    dead:'death', fall:'death', die:'death', floor:'death', down:'death',
    flee:'run', retreat:'run', walk:'run', dance:'flex', dazed:'flex', disorientation:'flex',
    hell_flex:'flex', potionhp:'brace', potionmp:'brace', potion:'brace'
  };
  function actionOf(unit, value, motions) {
    const name=String(value||'idle'), prefix=unit.model+'_';
    const key=name.startsWith(prefix)?name.slice(prefix.length):name;
    let action=aliases[key]||key;
    const rec=unit.record||{};
    if (action==='rest' && (host.CombatRules?.isDisoriented?.(rec) ?? rec.disorientation)) action='flex';
    if (action==='leap' && unit.missed) action='leapMiss';
    return Object.hasOwn(motions,action)?action:'rest';
  }

  // Режиссёр задаёт длительность и положение на поле. Совмещаем такты
  // контакта атласа с его событиями удара, выстрела и защитной реакции.
  function frameFor(m,action,value,progress,time) {
    const p=Math.max(0,Math.min(1,progress||0));
    const n=m.frames.length, last=n-1;
    if (action==='death' && /(^|_)(dead|down|floor)$/.test(value)) return last;
    if (m.loop) return action==='run' ? Math.floor(p*32)%n : Math.floor(time*24)%n;
    const at=kind=>m.events.find(e=>e.kind===kind)?.at;
    const sync=(beat,tick) => p<=beat ? tick*p/beat : tick+(last-tick)*(p-beat)/(1-beat);
    let f=p*last;
    switch(action) {
      case 'bite': case 'boost': case 'empty':
        if (m.shot) {
          const a=26/55, b=32/55;
          f=p<=a ? p*m.shot.from/a : p<=b ? m.shot.from+(p-a)*(m.shot.to-m.shot.from)/(b-a) :
            m.shot.to+(p-b)*(last-m.shot.to)/(1-b);
        } else f=sync(30/57,m.events[0].at);
        break;
      case 'leap': case 'leapMiss': {
        const start=23/94,end=64/94,launch=at('launch'),strike=at('catch')??at('whiff');
        f=p<=start?launch*p/start:p<=end?launch+(strike-launch)*(p-start)/(end-start):
          strike+(last-strike)*(p-end)/(1-end);
        break;
      }
      case 'howl': f=sync(26/66,at('howl')); break;
      case 'shout': f=sync(24/63,at('shout')); break;
      case 'tear': f=sync(28/58,at('tear')); break;
      case 'hit': case 'death': {
        const contact=m.events[0].at;
        f=contact+p*(last-contact);
        break;
      }
      case 'miss': case 'partial': case 'block': f=sync(7/23,m.events[0].at); break;
    }
    return Math.max(0,Math.min(last,Math.round(f)));
  }

  // Используем ось опоры и контактную точку самого клипа v9. Координата x
  // из демонстрации нужна только для пересчёта точки в локальные координаты.
  function tip(unit, action=unit.action||'idle', progress=unit.progress||0, time=0) {
    const type=unit.model, data=host.GB46Atlas?.atlas[type], dir=unit.dir===1?1:-1;
    const h=unit.h, k=h/(data?.scale[type]||1200);
    let dx=h*.39, dy=h*.73;
    if (data) {
      const key=actionOf(unit,action,data.motions), m=data.motions[key];
      const anchor=m.shot?.tip||m.impact;
      if (anchor) {
        const tick=m.shot?.from??m.events[0].at;
        dx=(m.frames[tick].x-anchor[0])*k;
        dy=-anchor[1]*k;
      } else if (key==='shout' && data.voice) {
        dx=-data.voice[0]*k; dy=data.voice[1]*k;
      } else if (key==='howl') {
        dx=h*.4; dy=h*1.18;
      } else if (type==='wolf'||type==='direwolf') {
        dx=(m.frames[m.events.find(e=>e.kind==='hit')?.at]?.x||.69*h/k)*k;
        dy=h*.53;
      }
    }
    return {x:unit.x+dir*dx,y:unit.y-dy};
  }
  function draw(ctx,unit,action='idle',progress=0,time=0) {
    const type=unit.model, api=host.GB46Atlas;
    if (!api || !Object.hasOwn(heights,type) || !(unit.h>0)) return false;
    const data=api.atlas[type];
    if (!data || api.quality!==quality()) prepare(unit,action);
    if (!data) return false;
    const key=actionOf(unit,action,data.motions);
    const frame=frameFor(data.motions[key],key,action,progress,time);
    const record=unit.record||{}, hp=unit.hp??record.currentHP, max=unit.maxHP??record.maxHP;
    const hunt=record.wolfHunt && (unit.battleNo==null || Number(record.wolfHunt.battleNo)===Number(unit.battleNo));
    const rage=type==='direwolf' && !!(hunt || (max>0 && hp>0 && hp*2<=max));
    ctx.save();
    try {
      ctx.translate(unit.x,unit.y);
      ctx.scale(unit.dir===1?-1:1,1);
      return api.draw(ctx,{type,id:unit.id,height:unit.h,action:key,frame,rage,ball:!!unit.ball});
    } finally {ctx.restore()}
  }
  host.GBEnemyActors=Object.freeze({init,model,scale,prepare,draw,tip});
})(window);
