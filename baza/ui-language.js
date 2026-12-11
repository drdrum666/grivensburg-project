/* UI translation is view-local. Game-state keys, player input and saved room events keep their original values. */
(function () {
 'use strict';
 const rows=window.GrivensburgEnglish||{},entries=new Map(),starts=new Map();
 const norm=s=>s.trim().replace(/\s+/g,' ').toLocaleLowerCase('ru');
 for(const [key,value] of Object.entries(rows))entries.set(norm(key),value);
 const word=/[\p{L}\p{N}_]/u;
 for(const [key,value] of entries){const first=key[0];if(!starts.has(first))starts.set(first,[]);starts.get(first).push([key,value]);}
 for(const list of starts.values())list.sort((a,b)=>b[0].length-a[0].length);
 const ownNames=new Set(),attributes=['title','aria-label','aria-valuetext','placeholder','alt'];
 const textHistory=new WeakMap(),attrHistory=new WeakMap();
 const excluded='script,style,noscript,textarea,[contenteditable=true],[translate=no],[data-player-name],.player-name,.hero-name,#pname,#room-tag,.room-tag,.chapter-words';
 const param=new URLSearchParams(location.search).get('lang');
 const role=location.pathname.split('/').pop()||'server.html';
 const roomLanguageKey='gb-ui-lang/'+role;
 let lang=param==='en'?'en':'ru',explicit=!!param;
 if(!param){try{const v=localStorage.getItem(roomLanguageKey);if(v){explicit=true;lang=v==='en'?'en':'ru';}}catch{}}
 function translatePart(raw){
  if(!/[А-Яа-яЁё]/.test(raw)||ownNames.has(raw.trim()))return raw;
  const whole=entries.get(norm(raw));
  if(whole)return raw.replace(/\S[\s\S]*\S|\S/,whole);
  const source=raw.toLocaleLowerCase('ru');let out='',i=0;
  while(i<raw.length){
   const list=starts.get(source[i]);let hit;
   if(list&&!(i&&word.test(source[i-1])))hit=list.find(([k])=>source.startsWith(k,i)&&!word.test(source[i+k.length]||' '));
   if(hit){out+=hit[1];i+=hit[0].length;}else{out+=raw[i];i++;}
  }
  return out;
 }
 function text(s){if(lang!=='en'||typeof s!=='string')return s;
  let chunks=[s];for(const name of ownNames){if(!s.includes(name))continue;chunks=chunks.flatMap(v=>typeof v!=='string'?v:v.split(name).flatMap((c,i)=>i?[{name},c]:[c]));}
  return chunks.map(c=>typeof c==='string'?translatePart(c):c.name).join('');
 }
 function localText(node){
  if(!node.parentElement||node.parentElement.closest(excluded))return;
  const raw=node.nodeValue,old=textHistory.get(node),src=old&&old.out===raw?old.src:raw,to=text(src);
  if(raw!==to){textHistory.set(node,{src,out:to});node.nodeValue=to;}
 }
 function localAttrs(el){
  if(el.matches(excluded))return;
  let prev=attrHistory.get(el);
  for(const attr of attributes){const raw=el.getAttribute(attr);if(!raw)continue;
   const last=prev?.[attr],src=last?.out===raw?last.src:raw,out=text(src);if(out===raw)continue;
   if(!prev){prev={};attrHistory.set(el,prev);}prev[attr]={src,out};el.setAttribute(attr,out);}
 }
 function render(root){
  if(!root)return;if(root.nodeType===3){localText(root);return;}
  if(root.nodeType===1){if(root.closest(excluded))return;localAttrs(root);}
  const walk=document.createTreeWalker(root,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT,{acceptNode(node){return node.nodeType===1&&node.matches(excluded)?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT;}});
  let n;while(n=walk.nextNode()){if(n.nodeType===3)localText(n);else localAttrs(n);}
 }
 function sync(){document.documentElement.lang=lang;
  document.querySelectorAll('[data-gb-lang]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.gbLang===lang)));
 }
 function select(value,persist=true){if(!['en','ru'].includes(value))return;
  if(persist){explicit=true;try{localStorage.setItem(roomLanguageKey,value);}catch{}}
  lang=value;sync();render(document.body);window.dispatchEvent(new Event('gb-language'));}
 window.GBLocale={text,render,select,get language(){return lang;},get explicit(){return explicit;},protect(names){ownNames.clear();for(const n of names||[])if(typeof n==='string'&&n.trim())ownNames.add(n.trim());}};
 document.documentElement.lang=lang;
 document.addEventListener('click',e=>{const b=e.target.closest?.('[data-gb-lang]');if(b)select(b.dataset.gbLang);});
 for(const k of ['alert','confirm','prompt']){const native=window[k].bind(window);window[k]=(s,...args)=>native(text(s),...args);}
 function init(){
  sync();if(lang==='en')render(document.body);
  new MutationObserver(records=>{
   if(lang!=='en')return;
   const roots=new Set();for(const r of records){
    if(r.type==='attributes'){localAttrs(r.target);continue;}
    if(r.type==='characterData'){if(textHistory.get(r.target)?.out!==r.target.nodeValue)localText(r.target);continue;}
    for(const node of r.addedNodes)if(node.nodeType===1||node.nodeType===3)roots.add(node);
   }
   for(const node of roots){if(node.isConnected&&!roots.has(node.parentNode))render(node);}
  }).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attributes});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
