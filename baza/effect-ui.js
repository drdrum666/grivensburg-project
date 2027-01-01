/* Общий показ эффектов. Правила и длительности приходят из CombatRules. */
(function (root) {
    'use strict';
    const escape = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const explanations = {
        stealth: 'Скрытность: враги не выбирают разбойника обычной сменой цели, пока его никто не держит в ближнем бою. Повторное попадание по цели с его Присутствием раскрывает разбойника. Он перехватывает только врагов без Присутствия.',
        presence: 'Присутствие разбойника: повторное попадание владельца по этой цели раскрывает его перед всеми врагами с его Присутствием. После собственного хода врага и попадания другого героя уходит по одному стаку. «Без палева» не меняет эти стаки. Скрытый разбойник не перехватывает цель с Присутствием.',
        intercepted: 'На пути к этой цели уже был бросок перехвата. Каждый участник может перехватывать один раз за раунд.',
        hangover: 'Бадун: штрафы к атаке и защите до начала следующего боя или опохмеления.'
    };
    // Locked previews live only in the card. They never enter the effect ledger or roll breakdown.
    function cardBuffs(player,buffs) {
        const rules=root.CombatRules;
        if(!player||player.mercenary||!rules)return buffs.filter(x=>!x.passive);
        const active=rules.classPassive(player),other=buffs.filter(x=>!x.passive);
        return active?[active,...other]:other;
    }
    // Card-only projection. Never feed the projected modifiers into combat calculations.
    // Enemy marks, control and several timers exist only in the confirmed HF46 snapshot.
    let lastSnap46=null, battle46=null;
    const managed46=new Set(['presence','stealth','song','inspiring_riff','fortune','god_protection','god_wisdom',
        'shield','fury','fear','hunterMark','wolf_grip','riven_wound_bleed','burn','frostbite','trap','hamstring','disorientation','taunt','intercepted']);
    function cardEffects(id,base,world,enemy=false) {
        const room=root.GB46Room, t=room?.current;
        if(!room?.active() || !t?.snap || !world?.battleOpen || t.no!==Number(world.battleNo) ||
           !root.GB46UI?.effectsFor || !root.GB46Core?.state) return base;
        if(lastSnap46!==t.snap){battle46=root.GB46Core.state(t);lastSnap46=t.snap;}
        const a=battle46.u?.[id];
        if(!a || a.bad!==enemy)return base;
        const active=root.GB46UI.effectsFor(a,battle46);
        const liveIds=new Set(active.map(e=>e.id));
        const key=e=>e.id==='spookPresence'?'presence':e.id;
        const keep=e=>!managed46.has(key(e))&&!liveIds.has(key(e));
        const out={buffs:base.buffs.filter(keep),debuffs:base.debuffs.filter(keep)};
        const old=[...base.buffs,...base.debuffs];
        const C=root.CombatRules,icons=C.EFFECT_ICONS;
        const art={
            trap:'assets/icons/trap_icon.png',hamstring:icons.hamstring,
            song:C.SONGS[a.song<0?'funeral_march':'groovy_riff'].icon,
            fortune:'assets/interface/lady_luck_store.webp',inspiring_riff:C.SONGS.inspiring_riff.icon,
            intercepted:icons.intercept,taunt:'assets/gear/spells/aggro.webp',wolf_grip:icons.deep_wound,
            riven_wound_bleed:icons.deep_wound,empowered:icons.god_wisdom,enraged:'assets/fx/wolf-rage.webp'
        };
        for(const e of active){
            const prev=old.find(row=>key(row)===e.id);
            const amount=e.id==='song'?a.song:e.id==='fury'?a.fury:e.id==='fear'?-1:0;
            out[e.kind+'s'].push({...e,hf46Tip:e.tip,icon:art[e.id]||prev?.icon||icons[e.id],
                modifiers:amount?{atk:amount,def:amount}:prev?.modifiers});
        }
        return out;
    }
    function remaining(e, round) {
        if (Number(e.counter) > 0) return Number(e.counter);
        if (e.duration === 'turns') return Math.max(0,Number(e.turnsLeft) || 0);
        return Number(e.duration) > 0 ? Math.max(0,(Number(e.setRound) || 0) + Number(e.duration) - (Number(round) || 1)) : 0;
    }
    function text(e, round) {
        if(e.hf46Tip)return e.hf46Tip;
        let out = explanations[e.id] || e.tooltip || e.name || e.id || 'Эффект';
        if(e.id==='presence' || e.id==='spookPresence')out=e.name+'\n'+explanations.presence;
        const mods = e.modifiers || {};
        const labels = {atk:'к броску атаки',def:'к броску защиты',dmg:'к урону',critChance:'к шансу крита',critPower:'к силе крита'};
        const values = Object.keys(labels).filter(k => Number(mods[k])).map(k => (mods[k] > 0 ? '+' : '') + mods[k] + ' ' + labels[k]);
        const normalized=s=>String(s).replace(/[−–—]/g,'-').replace(/\s+/g,' ').toLowerCase();
        const summary=normalized(out);
        const shown=new Set();
        // Both "−1 к атаке и защите" and "+2 к броскам атаки и защиты" already give both values.
        for(const m of summary.matchAll(/([+-]\s*\d+)\s*(?:к\s+)?(?:броск(?:у|ам)\s+)?(атак[еи]|защит[еы])(?:\s+и\s+(?:к\s+)?(?:броск(?:у|ам)\s+)?(атак[еи]|защит[еы]))?/g)){
            for(const label of [m[2],m[3]])if(label)shown.add((label.startsWith('атак')?'atk':'def')+':'+Number(m[1].replace(/\s/g,'')));
        }
        const missing=values.filter(v=>{
            if(summary.includes(normalized(v)))return false;
            const key=Object.keys(labels).find(k=>v.endsWith(' '+labels[k]));
            return !shown.has(key+':'+Number(mods[key]));
        });
        if(missing.length)out+='\n'+missing.join(', ');
        const left = remaining(e,round);
        const hasCount=/(?:остал(?:ось|ся|ись)|[0-9]+\s*(?:из\s*\d+|заряд|стак)|(?:раундов|ходов|зарядов)\s*[:·]?\s*[0-9])/i.test(summary);
        if (left&&!hasCount) out += '\n' + (e.duration === 'days' ? 'Игровых дней осталось: ' : ['fortune','shield'].includes(e.id) ? 'Зарядов осталось: ' : ['presence','spookPresence'].includes(e.id) ? 'Стаков осталось: ' : ['frostbite','stun','hamstring','disorientation','controlReady','burn','fury'].includes(e.id) || e.duration === 'turns' ? 'Собственных ходов осталось: ' : 'Раундов осталось: ') + left;
        if (e.duration === 'permanent'&&!/постоянн|бессрочн/.test(summary)) out += '\nПостоянный эффект.';
        if (e.suppressed) out += '\nСейчас подавлен.';
        return out;
    }
    function icon(e, kind, url, round, classes = '') {
        if(e.passive&&e.unlocked===false)classes+=' passive-preview';
        const label = text(e, round), mod = e.id === 'drunk' && e.stage ? -e.stage : Number((e.modifiers || {}).atk) || 0;
        const counter = remaining(e,round);
        if(e.hf46Tip&&mod&&counter>0)classes+=' live-pair';
        return '<span class="effect-icon ' + escape(kind + ' ' + classes) + '" tabindex="0" role="button" data-effect-title="' + escape(e.name||'') + '" data-effect-tip="' + escape(label) + '" aria-label="' + escape(label) + '">'
            + '<span class="effect-letter">' + escape(e.id === 'hell_flex' ? '♫' : String(e.name || e.tooltip || e.id || '?')[0]) + '</span>'
            + (url ? '<img src="' + escape(url) + '" alt="" onerror="this.remove()">' : '')
            + (mod ? '<b class="effect-mod">' + (mod > 0 ? '+' : '') + mod + '</b>' : '')
            + (counter > 0 ? '<b class="effect-count">' + counter + '</b>' : '') + '</span>';
    }
    function spellText(it, resource = 'маны') {
        const bits = [], rules = root.CombatRules;
        if (it.subtype === 'revive') return 'Поднять павшего союзника с ' + rules.REVIVE_LEVELS.join('/') + '% максимального HP за столько же Веры. Главное действие, без броска, раз в игровой день.';
        if (Number(it.spellDamage)||it.spellIntPercent!=null) bits.push('Урон до результата броска: ' + rules.spellDamageLabel(it) + '.');
        if (Number(it.healPct)) bits.push('Лечение: ' + it.healPct + '% максимального HP цели до результата броска.');
        if (it.freezes) bits.push('Обморожение: запрещает движение до конца ближайшего собственного хода цели; огонь снимает эффект. Атаки с места по соседу и стрельба доступны.');
        if (it.burns) bits.push('При попадании — горение: в начале ' + (Number(it.burnTurns)||rules.BURN_TURNS) + ' следующих собственных ходов цели по ' + rules.BURN_RATE*100 + '% итогового урона попадания, с округлением вверх.');
        if (!bits.length && it.desc) bits.push(it.desc);
        bits.push('Главное действие, бросок кубика. Цена: ' + (Number(it.manaCost) || 0) + ' ' + resource + '.');
        return bits.join(' ');
    }
    let skillResolver = null, dismiss = () => {};
    function skillInfo(el) { if(el.dataset.help)return {title:el.dataset.helpTitle||el.getAttribute('aria-label')||'Описание',text:el.dataset.help,why:el.dataset.skillWhy||''};if(el.dataset.skillTip)return {title:el.dataset.skillTitle||'Описание',text:el.dataset.skillTip,why:el.dataset.skillWhy||''};if(el.dataset.resourceTip)return {title:el.dataset.resourceTitle || 'Ресурс',text:el.dataset.resourceTip};return skillResolver ? skillResolver(el._skillSource || el) : null; }
    function refreshSkills(host = root.document) {
        if (!skillResolver || !host?.querySelectorAll) return;
        host.querySelectorAll('button:disabled[data-act]').forEach(button => {
            if (button.parentElement?.classList.contains('skill-hint') || !skillInfo(button)) return;
            const wrapper = button.ownerDocument.createElement('span');
            wrapper.className = 'skill-hint'; wrapper.tabIndex = 0; wrapper._skillSource = button;
            wrapper.setAttribute('aria-label',skillInfo(button).title + ' — описание недоступного навыка');
            button.replaceWith(wrapper); wrapper.appendChild(button);
        });
    }
    function configureSkills(resolver) { skillResolver = resolver; refreshSkills(); }
    function install(doc) {
        if (!doc || doc.getElementById('effect-tooltip-style')) return;
        const style = doc.createElement('style'); style.id = 'effect-tooltip-style';
        style.textContent = `.effect-icon{--effect-color:#2ecc71;position:relative;display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;flex-shrink:0;box-sizing:border-box;border:1px solid var(--effect-color);border-radius:50%;background:#17120d;color:#eee;cursor:help;vertical-align:middle;font-size:12px;font-weight:800}
        .effect-icon.debuff{--effect-color:#e8746a}.effect-icon img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:50%}
        .effect-icon .effect-count,.effect-icon .effect-mod{position:absolute;z-index:3;right:-1px;bottom:-2px;min-width:16px;padding:1px 3px;box-sizing:border-box;border:1px solid var(--effect-color);border-radius:9px;background:#18120e;color:#fff;font:800 11px/1.2 'Segoe UI',sans-serif;text-align:center}
        .effect-icon .effect-mod{right:auto;left:-2px;color:var(--effect-color)}.effect-icon:focus-visible{outline:2px solid #f2d99c;outline-offset:2px}
        .effect-icon.live-pair .effect-mod{bottom:auto;top:-2px}
        :is(.buff-row,.debuff-row,.fx-marks,.marks,.gm-phone .enemy-eff-row) .effect-icon.live-pair :is(.effect-count,.effect-mod){font-size:10px;line-height:1;padding-block:0}
        .effect-icon.passive{box-shadow:0 0 7px #da913d;border-color:#eab961;color:#ffd78e}
        .skill-hint{display:inline-flex;max-width:100%;align-items:center;justify-content:center}.vit-skills .skill-hint{align-self:flex-start}.skill-hint:focus-visible{outline:2px solid #f2d99c;outline-offset:2px;border-radius:6px}.skill-hint>button:disabled{pointer-events:none}.list .skill-hint{display:flex;width:100%}\n        #effect-tooltip{position:fixed;z-index:2147483647;max-width:min(320px,calc(100vw - 20px));box-sizing:border-box;padding:10px 12px;border:1px solid #ba975b;border-radius:7px;background:#211b15;color:#f3eadb;box-shadow:0 5px 24px #000b;font:14px/1.4 'Segoe UI',sans-serif;white-space:pre-line;pointer-events:none}\n        #effect-tooltip.interactive{pointer-events:auto;max-height:calc(100vh - 20px);overflow:auto}#effect-tooltip .tip-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:10px}#effect-tooltip button{font:inherit;padding:6px 12px;border:1px solid #b89965;border-radius:5px;background:#443525;color:#ffedc9;cursor:pointer}`;
        style.textContent += `
        #effect-tooltip{max-width:min(410px,calc(100vw - 20px));max-height:calc(100dvh - 20px);line-height:1.42;overflow-wrap:anywhere;text-align:left}
        #effect-tooltip .ability46{display:flex;align-items:center;gap:12px}
        #effect-tooltip .ability46 img{flex:0 0 auto;width:clamp(52px,17vw,84px);height:clamp(52px,17vw,84px);object-fit:contain;object-position:center;filter:drop-shadow(0 2px 4px #000b)}
        #effect-tooltip .ability46 img.round46{border-radius:50%;box-shadow:0 0 0 1px #b08b52}
        #effect-tooltip .ability46 b{display:block;color:#f1cb8a;margin-bottom:3px;font:700 17px/1.22 Georgia,serif}
        #effect-tooltip .ability46 small{display:block;margin-top:3px;font-size:13px;color:#e9b093}
        @media(max-width:400px){#effect-tooltip .ability46{gap:8px}#effect-tooltip{font-size:13px}}
        `;
        doc.head.appendChild(style);
        /* Фильтр .dead-state на body меняет опору position:fixed. Подсказка
           вне body остаётся в пределах экрана и у павшего героя. */
        const tip = doc.createElement('div'); tip.id = 'effect-tooltip'; tip.hidden = true; tip.setAttribute('role','tooltip'); doc.documentElement.appendChild(tip);
        let owner = null, interactive = false, press = null, suppressClick = null, touchAt = 0, originalTitle = null;
        function hide() {
            tip.hidden = true;
            if(tip.parentElement!==doc.documentElement)doc.documentElement.appendChild(tip);
            if (owner) { owner.removeAttribute('aria-describedby'); if (originalTitle !== null) (owner._skillSource || owner).setAttribute('title',originalTitle); }
            owner = null; originalTitle = null; interactive = false;
        }
        dismiss = hide;
        function show(el, touch = false) {
            const info = el.dataset.effectTip ? null : skillInfo(el);
            if (!el.dataset.effectTip && !info) return;
            hide(); owner = el; interactive = touch && !!info; tip.replaceChildren();
            const source = el._skillSource || el;
            originalTitle = source.getAttribute('title'); if (originalTitle !== null) source.removeAttribute('title');
            const containing=source.getRootNode()?.host?.closest('dialog[open]')||source.closest?.('dialog[open]');
            if(containing)containing.appendChild(tip);
            const content = doc.createElement('div');
            content.className='ability46';
            const textBox=doc.createElement('div'),title=doc.createElement('b');
            let heading=info?.title||source.dataset.effectTitle||'';
            let text=info?.text||el.dataset.effectTip||'';
            if(heading&&text===heading)text='';
            if(heading&&text.startsWith(heading+'\n'))text=text.slice(heading.length+1);
            if(heading){title.textContent=heading;textBox.append(title)}
            textBox.append(doc.createTextNode(text));
            if(info?.why){
                const reason=doc.createElement('small');
                reason.textContent=(info.passive||source.dataset.command==='hf46-secondWind'?'':'Сейчас недоступно · ')+info.why;
                textBox.append(reason);
            }
            const image=source.querySelector('img');
            let url=source.dataset.helpIcon||image?.currentSrc||image?.src||'';
            if(!url&&source.matches('button,.circ,.effect-icon,[data-act]')){
                const match=root.getComputedStyle(source).backgroundImage.match(/url\(["']?([^"')]+)["']?\)/);
                if(match)url=match[1];
            }
            if(url){
                const art=doc.createElement('img');art.alt='';art.onerror=()=>art.remove();
                if(source.matches('.effect-icon,.circ'))art.className='round46';
                art.src=url.startsWith('assets/')&&root.assetUrl?root.assetUrl(url):url;
                content.append(art);
            }
            content.append(textBox);
            tip.appendChild(content); tip.hidden = false; tip.classList.toggle('interactive',interactive); el.setAttribute('aria-describedby',tip.id);
            if (interactive) {
                const actions = doc.createElement('div'); actions.className = 'tip-actions';
                const close = doc.createElement('button'); close.type = 'button'; close.textContent = 'ОК'; close.onclick = hide; actions.appendChild(close);
                tip.appendChild(actions);
            }
            const r = el.getBoundingClientRect(), t = tip.getBoundingClientRect();
            tip.style.left = Math.max(10,Math.min(r.left + r.width / 2 - t.width / 2, root.innerWidth - t.width - 10)) + 'px';
            tip.style.top = Math.max(10,r.top > t.height + 16 ? r.top - t.height - 8 : Math.min(root.innerHeight - t.height - 10,r.bottom + 8)) + 'px';
        }
        const target = e => (e.composedPath?.()[0]||e.target).closest?.('[data-effect-tip],[data-resource-tip],[data-skill-tip],[data-help],.skill-hint,[data-act]');
        root.EffectUI.bindShadow46=shadow=>{
            const enter=e=>{
                const el=target(e);
                if(!interactive&&Date.now()-touchAt>1200&&el!==owner){
                    hide();
                    if(el?.dataset.help)show(el);
                }
            };
            shadow.addEventListener('mouseover',enter);
            shadow.addEventListener('focusin',enter);
            shadow.addEventListener('focusout',()=>{if(!interactive)hide()});
            shadow.addEventListener('mouseout',e=>{if(!interactive&&owner&&!owner.contains(e.relatedTarget))hide()});
            shadow.addEventListener('scroll',()=>{cancelPress();hide()},true);
            shadow.host.closest('dialog')?.addEventListener('close',()=>{if(owner?.getRootNode()===shadow)hide()},{once:true});
        };
        function cancelPress() { if (press) clearTimeout(press.timer); press = null; }
        function sameTarget(a,b) { return a===b || a?.contains?.(b) || b?.contains?.(a); }
        doc.addEventListener('pointerdown',e => {
            cancelPress();
            suppressClick=null;
            if (e.pointerType!=='touch' && e.pointerType!=='pen') return;
            touchAt=Date.now();
            if (tip.contains(e.target)) return;
            const el=target(e);
            if (!el || (!el.dataset.effectTip && !skillInfo(el))) return;
            const held={el,id:e.pointerId,x:e.clientX,y:e.clientY,shown:false}; press=held;
            held.timer=setTimeout(()=>{
                if(press!==held || !el.isConnected)return;
                held.shown=true; suppressClick={el,at:Date.now()}; show(el,true);
            },500);
        },true);
        doc.addEventListener('pointermove',e=>{
            if(press && e.pointerId===press.id && Math.hypot(e.clientX-press.x,e.clientY-press.y)>10)cancelPress();
        },true);
        doc.addEventListener('pointerup',e=>{
            if(!press || e.pointerId!==press.id)return;
            if(press.shown)suppressClick={el:press.el,at:Date.now()};
            cancelPress();
        },true);
        doc.addEventListener('pointercancel',cancelPress,true);
        doc.addEventListener('contextmenu',e=>{
            if(press || suppressClick && Date.now()-suppressClick.at<1500 && sameTarget(suppressClick.el,target(e)))e.preventDefault();
        },true);
        doc.addEventListener('mouseover',e => { const el = target(e); if (!interactive && Date.now()-touchAt>1200 && el && el !== owner) show(el); });
        doc.addEventListener('mouseout',e => { if (!interactive && owner && !owner.contains(e.relatedTarget)) hide(); });
        doc.addEventListener('focusin',e => { const el = target(e); if (!interactive && Date.now()-touchAt>1200 && el) show(el); });
        doc.addEventListener('focusout',() => { if (!interactive) hide(); });
        doc.addEventListener('click',e => {
            if (tip.contains(e.target)) return;
            const el=target(e);
            if(suppressClick && Date.now()-suppressClick.at<1500 && sameTarget(suppressClick.el,el)) {
                suppressClick=null;e.preventDefault();e.stopImmediatePropagation();return;
            }
            suppressClick=null;
            if (el?.dataset.effectTip || el?._skillSource?.disabled) {
                e.preventDefault(); e.stopPropagation(); show(el,!!el._skillSource); return;
            }
            /* Доступная кнопка всегда идёт в обычный обработчик действия. */
            hide();
        },true);
        doc.addEventListener('keydown',e => {
            if (e.key === 'Escape') { hide(); return; }
            const el = target(e);
            if (el && ['Enter',' '].includes(e.key) && (el.dataset.effectTip || el._skillSource)) {
                e.preventDefault(); e.stopPropagation(); show(el,!!el._skillSource);
            }
        },true);
        doc.addEventListener('scroll',e => { cancelPress(); if (!tip.contains(e.target)) hide(); },true); root.addEventListener('resize',()=>{cancelPress();hide();});

    }
    root.EffectUI = {text,icon,remaining,spellText,cardBuffs,cardEffects,install,configureSkills,refreshSkills,hide:() => dismiss()};
    if (root.document?.head) {
        const badgeStyle=root.document.createElement('style');
        badgeStyle.textContent='.effect-icon.passive.passive-preview{filter:saturate(.55);border-style:dashed;box-shadow:none}';
        root.document.head.append(badgeStyle);
        if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded',() => install(root.document),{once:true});
        else install(root.document);
    }
})(typeof window !== 'undefined' ? window : globalThis);
