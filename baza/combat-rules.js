/* ============================================================================
   ГРИВЕНСБУРГ — БОЕВОЙ ДВИЖОК  (версия — в VERSION ниже)
   ----------------------------------------------------------------------------
   ОБЩИЙ ФАЙЛ ДЛЯ client.html, server.html И streamer.html (и редактора
   баланса). Копий больше нет — правится здесь.
   После любой правки прогнать проверки движка (tools/run.js — он гоняет
   tools/tests.js) и убедиться, что всё зелёное.
   Живёт в baza/combat-rules.js и подключается ОБЫЧНЫМ тегом <script src>, а не
   модулем — только так файл открывается с диска двойным кликом.

   ЖЕЛЕЗНЫЕ ПРАВИЛА ЭТОГО БЛОКА:
     1. Ноль обращений к document / window / localStorage.
     2. Ноль обращений к Firebase.
     3. Ноль Math.random напрямую — генератор всегда приходит аргументом rng.
        Иначе бой невозможно протестировать.
     4. Ничего не мутирует. Каждая функция возвращает НОВЫЙ объект.
     5. Состояния не хранятся, а ВЫЧИСЛЯЮТСЯ из фактов (см. deriveEffects).
   ============================================================================ */
(function (global) {
'use strict';

/* ==========================================================================
   1. КОНСТАНТЫ ПРАВИЛ  (раздел 3 ТЗ)
   ========================================================================== */

var BUILD = 'FIX33.1-R16.4-A1-HF46.23-TEST'; /* R16.4-A1-INT1: локальный перехват GAME45; совместимость с Клиентом/Стримером A1 сохранена. */
var VERSION = 'engine-1.13.0-fix33'; /* Общие боевые правила, временные ресурсы и мирные перезарядки. */

/* Пороги броска. Численно одинаковы для 2d10 и d20 (раздел 3). */
var T = { crit: 19, hit: 11, graze: 7 };
var MULT = { crit: 1.5, hit: 1.0, graze: 0.5, miss: 0 };

/* Защита: 3 порога, сила снятия урона зависит от сложности комнаты. */
/* Пороги обкатаны на живой игре, не сдвигать: <=12 пробитие, 13-18 блок, >=19 парирование. */
var DEF_THRESHOLD = { parry: 19, block: 14 };
var DEF_POWER = { easy:{block:0.5,parry:0.85}, normal:{block:0.5,parry:0.85}, hard:{block:0.5,parry:0.85} };

var INTERCEPT_CHANCE = 1; // Совместимость API: каждый подходящий участник пытается перехватить.
/* Устаревшие экспорты прежней серии оставлены для внешних инструментов.
   Живой движок их не использует. Месть: отдельные счётчики попаданий,
   шаг 15 п.п. (разумному боссу 10), условный бонус 25 п.п. */
var REVENGE_STREAK=3, REVENGE_STREAK_BOSS=5;
var REVENGE_LOW_HP=30; // ниже 30%: +25 п.п., не автоматическая смена цели

/* Давление на линию = врагов на фронте / бойцов фронта. Чем плотнее
   насели, тем легче прорваться в тыл.
   СЕЙЧАС НЕ УЧАСТВУЕТ: порог Злости постоянный (см. выше). Оставлено на
   случай, если автор вернётся к зависимости от строя. */
var LINE_PRESSURE = [
    { upTo: 1.5, streak: 3 },   /* линия держит — надо долбить трижды */
    { upTo: 3,   streak: 2 },   /* обычно */
    { upTo: Infinity, streak: 1 } /* линия трещит — хватит одного попадания */
];

function linePressure(meleeEnemies, frontHeroes) {
    var front = Math.max(1, num(frontHeroes));
    return num(meleeEnemies) / front;
}

function revengeStreakNeeded(p) {
    /* Строй больше не влияет (решение автора 26.09.2026): 3, боссу 5. */
    return (p && p.isBoss) ? REVENGE_STREAK_BOSS : REVENGE_STREAK;
}
var PRESENCE_STACKS    = 4;     /* раздел 7: удар вешает сразу 4 стака,
                                   спадают по одному за ХОД САМОГО ВРАГА,
                                   а не за раунд */
var RAGE_BASE          = 10;    /* шкала Ярости воина: база */
var RAGE_PER_STEP      = 2;     /* +2 за каждую ступень силы: каждые 5 очков с 10 */
/* Стартовая ярость и правила её роста живут ниже, в разделе 12
   (rageOnBattleStart, rageAfter). Здесь только размер шкалы. */
var MOOD_BASE          = 15;    /* стартовая шкала Настроения барда */
/* Шкала растёт за каждую ступень харизмы. Ступень — это КАЖДЫЕ ПЯТЬ ОЧКОВ
   начиная с десяти: 10, 15, 20, 25 и дальше без потолка (см. statSteps,
   STAT_FLOOR = 10, STAT_STEP = 5).

   Здесь было перечисление «пороги 10, 15, 20», и читалось это как «дальше
   не растёт». Числа не перечисляем, чтобы список не разошёлся с формулой. */
var MOOD_PER_STEP      = 2;     /* +2 к шкале за ступень харизмы */
var MOOD_PER_ATTACK    = 1;     /* одна атака барда стоит 1 Настроения */
var MOOD_ALLY_SHARE    = 0.5;   /* выпил союзник — барду половина, вверх */
var MOOD_PER_ENEMY_DEATH = 2;   /* враг пал — барду +2 */
var MOOD_PER_ALLY_CRIT   = 1;   /* кто-то в партии кританул — барду +1 */
var MOOD_LOST_WHEN_HIT   = 1;   /* по барду попали — −1 */

/* Ключевые слова в id предмета -> роль (раздел 4). */
var WEAPON_KEYS = {
    frontal: ['shield', 'sword', 'axe', 'mace', 'club'],
    stealth: ['dagger', 'knife'],
    ranged:  ['bow', 'crossbow'],
    caster:  ['staff', 'wand']
};

/* Классы. Базовые статы + главный стат + вид ресурса.
   Мана считается у ВСЕХ классов, включая воина и барда — движок её не теряет,
   просто клиент воину и барду её не показывает (раздел 7). */
var CLASS_TABLE = {
    warrior: { name: 'Воин',   main: 'str', resource: 'rage', base: { str: 5, agi: 3, int: 2, cha: 0 } },
    /* Интеллект 2, как у всех. Стояла тройка — из-за неё у лучника всю
       игру было больше маны, чем у воина и барда, без всякой причины. */
    archer:  { name: 'Лучник', main: 'agi', resource: 'mana', base: { str: 2, agi: 5, int: 2, cha: 0 } },
    mage:    { name: 'Маг',    main: 'int', resource: 'mana', base: { str: 2, agi: 2, int: 5, cha: 0 } },
    priest:  { name: 'Жрец',   main: 'int', resource: 'mana', base: { str: 2, agi: 2, int: 5, cha: 0 } },
    /* Бард сложён как маг: сила и ловкость по 2. Интеллект как у воина.
       Харизма 5 — столько же, сколько главный стат у остальных классов. */
    bard:    { name: 'Бард',   main: 'cha', resource: 'mood', base: { str: 2, agi: 2, int: 2, cha: 5 } }
};

/* Из какой папки предметов класс может носить снаряжение.
   Первый подходящий тег засчитывается. */
var GEAR_FOLDERS = {
    warrior: ['warrior'],
    archer:  ['archer'],
    mage:    ['mage'],
    /* У ЖРЕЦА ДВЕ МЕТКИ, А НЕ ОДНА.

       Одежда у него общая с магом — тряпьё лежит в папке `mage`, оттуда и
       бралась. Но список работает ещё и меткой класса на предмете, и метка
       `priest` у жреца НЕ СРАБАТЫВАЛА: в списке её не было.

       Заметно это стало ровно на одном предмете — деревянном щите. В базе
       он прописан воину и жрецу, а на деле его брал только воин: у щита
       метки `mage` нет, и правило до жреца не доходило. Щит тяжёлый, носят
       его двое — так и задумано, просто второй его не получал.

       Прочие вещи с меткой `priest` несут рядом и `mage`, поэтому работали
       и раньше; книги идут по своему правилу, по назначению заклинания. */
    priest:  ['mage', 'priest'],
    bard:    ['bard']
};

var STATS = ['str', 'agi', 'int', 'cha'];

/* ==========================================================================
   2. МЕЛОЧЬ
   ========================================================================== */

/* ЧИСЛО ИЗ ЧЕГО УГОДНО, ноль вместо мусора.

   ДРОБИ БОЛЬШЕ НЕ ТЕРЯЮТСЯ. Здесь стоял `parseInt`, и любая дробь в движке
   молча становилась нулём. Тихо ломалось всё, что дробное:

     - сила крита от опьянения: на 60% прибавка 0.75 превращалась в 0, и
       пьяный крит бил ×1.5 вместо ×2.25 — то есть пьянство не давало
       НИЧЕГО из обещанного;
     - амулет «Синяя Слеза» с `critPower: 0.15` не давал ничего;
     - шанс задеть своего (0.02 … 0.15) обнулялся везде, где проходил
       через num.

   Хуже того, обнулялось ДО проверки: `if (num(m.critPower))` никогда не
   срабатывало, и прибавка даже не пыталась сложиться.

   Почему не поймали проверки: в tests.js свой `num` на `Number`. Проверка
   собирала ожидаемое число своей функцией и зеленела на сломанном расчёте.
   Правило должно жить в одном месте — здесь оно жило в двух.

   Берём `parseFloat`, а не `Number`: он, как и прежний `parseInt`, читает
   число с начала строки и не давится хвостом. Где нужно целое — округляем
   явно, а не надеемся на побочный эффект разбора. */
function num(v) { var n = parseFloat(v); return isNaN(n) ? 0 : n; }
/* Математическое округление вверх без ложного +1 от 14.000000000000002.
   Очень малый положительный эффект остаётся положительным (ceil → 1). */
function ceilGame(value) {
    var v=num(value), nearest=Math.round(v);
    return nearest!==0 && Math.abs(v-nearest)<=Number.EPSILON*Math.max(1,Math.abs(v))*4
        ? nearest : Math.ceil(v);
}
function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

function keysOf(mainhand, offhand) {
    return [mainhand, offhand]
        .filter(function (k) { return !!k; })
        .map(function (k) { return String(k).toLowerCase(); });
}
function hasKeyword(ids, list) {
    return ids.some(function (id) {
        return list.some(function (w) { return id.indexOf(w) !== -1; });
    });
}

/* Бросок кубика. mode: 'd10' (2d10 => 2..20) | 'd20' (1..20). */
function rollDice(mode, rng) {
    var r = rng || Math.random;
    if (mode === 'd20') return { total: 1 + Math.floor(r() * 20), dice: null };
    var a = 1 + Math.floor(r() * 10), b = 1 + Math.floor(r() * 10);
    return { total: a + b, dice: [a, b] };
}
function diceMin(mode) { return mode === 'd20' ? 1 : 2; }

/* РАЗБОР ВВОДА БРОСКА — один на клиент и дашборд (ТЗ кубиков, пункт 19).

   D20 — одно целое от 1 до 20. 2D10 — ДВА целых через пробел, каждое от 1 до
   10: «8 9», «1 10». Одну общую сумму вроде «17» не принимаем: из неё не
   восстановить настоящую пару, а анимации и проверке честности нужны именно
   грани. Для попадания считается сумма — rawTotal.

   Возвращает { faces, rawTotal } или null. Сам по себе ничего не меняет: где
   его звать и как показывать отказ, решает экран. */
function parseRollInput(raw, mode) {
    if (mode === 'd20') {
        var t = String(raw === undefined || raw === null ? '' : raw).trim();
        if (!/^\d+$/.test(t)) return null;
        var n = Number(t);
        return (n >= 1 && n <= 20) ? { faces: [n], rawTotal: n } : null;
    }
    var части = String(raw === undefined || raw === null ? '' : raw).trim().split(/\s+/);
    if (части.length !== 2) return null;
    for (var i = 0; i < 2; i++) {
        if (!/^\d+$/.test(части[i])) return null;
        var v = Number(части[i]);
        if (v < 1 || v > 10) return null;
    }
    var a = Number(части[0]), b = Number(части[1]);
    return { faces: [a, b], rawTotal: a + b };
}

/* ==========================================================================
   3. РОЛЬ  (раздел 4)
   ЕДИНСТВЕННАЯ реализация на весь проект. Иконка роли берётся отсюда же,
   чтобы иконка и правило не могли разойтись (болячка №3).
   ========================================================================== */

function getRole(who, world) {
    who = Object.assign({},who,who.slots || {});
    var cls = who.cls;
    if (cls==='priest' && who.id && world && meleeAttackersOn(who.id,world.enemies)>0)return 'front';
    if (cls === 'priest' && (who.position === 'front' || who.position === 'back')) return who.position;
    var ids = keysOf(who.mainhand, who.offhand);
    if (cls === 'warrior') return 'front';                       // воин — всегда фронт
    if (cls === 'archer') {
        var style = archerStyle(who);
        if (style === 'rogue') return who.id && world && !rogueHidden(who,world) ? 'front' : 'stealth';
        return style === 'bow' ? 'back' : 'front';
    }
    if (hasKeyword(ids, WEAPON_KEYS.frontal)) return 'front';    // щит/меч/топор/булава
    if (hasKeyword(ids, WEAPON_KEYS.stealth)) return 'stealth';  // кинжал/нож у прочих носителей
    return 'back';                                               // лук/посох/жезл/пусто
}

function roleIcon(role) {
    if (role === 'front') return '🛡️';
    if (role === 'stealth') return '🗡️';
    return '🏹';
}

/* Класс и базовая характеристика остаются прежними при смене оружия.
   Активный набор зависит только от предметов в руках. */
function archerStyle(who) {
    if (!who || who.cls !== 'archer') return '';
    var hands = { mainhand: equippedHand(who,'mainhand'), offhand: equippedHand(who,'offhand') };
    if (hasDualDaggers(hands)) return 'rogue';
    return hasKeyword(keysOf(hands.mainhand), WEAPON_KEYS.ranged) ? 'bow' : 'melee';
}
function isRogue(who) { return archerStyle(who) === 'rogue'; }

function hasDualDaggers(who) {
    var mh = String(who.mainhand || '').toLowerCase();
    var oh = String(who.offhand || '').toLowerCase();
    var dagger = function (id) { return /dagger/.test(id); };
    var huntingKnife = function (id) { return /hunting_knife/.test(id); };
    /* Разбойник: два кинжала ИЛИ кинжал + охотничий нож.
       Два охотничьих ножа сами по себе пару кинжалов не образуют. */
    return !!mh && !!oh &&
        ((dagger(mh) && (dagger(oh) || huntingKnife(oh))) ||
         (dagger(oh) && huntingKnife(mh)));
}

/* ==========================================================================
   4. ФИЛЬТР ПРЕДМЕТОВ  (болячка №6 — одна функция на весь проект)
   Используется И при надевании, И в магазине. Второй копии быть не должно.
   ========================================================================== */

/* Явный тип рук; fallback поддерживает старые каталоги комнат. */
function equipmentKind(item) {
    if (!item) return '';
    if (item.equipmentKind) return item.equipmentKind;
    var s=String(item.icon || '').toLowerCase();
    if (/hunt_knife/.test(s)) return 'tool_knife';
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
        /* Кинжал и охотничий нож больше не привязаны к конкретной руке.
           Слот самого предмета остаётся историческим/каталожным значением. */
        var flexibleHand=handSlot && (kind==='dagger'||kind==='tool_knife');
        if(item.slot!==type && !(slot==='offhand' && item.slot==='mainhand' && !item.isTwoHanded) && !flexibleHand)return false;
    }

    /* ДОСТУПНО ВСЕМ ТОЛЬКО ТО, ЧТО НЕ БРОНЯ: расходники, квестовое,
       бижутерия и реликвии. */
    if (item.type === 'consumable' || item.type === 'quest') return true;
    if (item.slot === 'ring' || item.slot === 'amulet' || item.slot === 'relic') return true;

    if (item.slot==='mainhand' || item.slot==='offhand') {
        var kinds={warrior:['weapon','shield'],archer:['dagger','bow','tool_knife'],
            mage:['staff','wand','focus'],priest:['weapon','staff','wand','shield','focus'],bard:['instrument']};
        /* Охотничий нож остаётся предметом для свежевания: его можно
           носить в сумке любому классу, но надевать — только лучнику,
           который собирает разбойничью пару. */
        if (kind==='tool_knife') return !slot || (cls==='archer' && handSlot);
        if (kind==='tool') return !slot || slot==='offhand' || (cls==='archer' && slot==='mainhand');
        /* Магический посох доступен жрецу; двуручное оружие воина — нет. */
        if (cls==='priest' && item.isTwoHanded && kind!=='staff') return false;
        if (kind && (kinds[cls] || []).indexOf(kind)<0) return false;
        if (slot==='offhand' && cls==='priest' && ['shield','focus'].indexOf(kind)<0)return false;
        if (slot==='offhand' && item.slot==='mainhand' && !((cls==='archer' && kind==='dagger') || (cls==='warrior' && kind==='weapon')))return false;
        if (kind) return true;
    }

    /* Магия — по назначению заклинания. */
    if (item.slot === 'magic') {
        if (item.subtype === 'utility') return cls === 'warrior';   // агро
        if (item.subtype === 'heal')    return cls === 'priest';
        if (item.subtype === 'buff' || item.subtype === 'debuff') return cls === 'bard';
        return cls === 'mage' || cls === 'priest';                  // атакующая
    }

    /* Снаряжение — по папке класса. Тег 'all' означает «доступно всем». */
    var folders = GEAR_FOLDERS[cls] || [];
    if (!item.classes) return false;
    if (item.classes.indexOf('all') !== -1) return true;
    if (cls==='priest' && ['head','chest','belt','gloves','feet'].includes(item.slot)
        && item.classes.includes('warrior')) return true;
    return folders.some(function (f) { return item.classes.indexOf(f) !== -1; });
}

// The bag includes equipped items. Count copies, not distinct IDs.
function pairedHandItem(item, cls) {
    if (!item || item.isTwoHanded || !canEquip(item,cls,'mainhand')) return false;
    const kind=equipmentKind(item);
    return cls==='warrior' ? kind==='weapon' : (cls==='archer'||cls==='rogue') && (kind==='dagger'||kind==='tool_knife');
}
function handAvailable(item,cls,slot,bag,items) {
    if(slot!=='offhand'||!pairedHandItem(item,cls)||!Array.isArray(bag))return true;
    let count=0;
    for(const key of bag)if(pairedHandItem(items?.[key],cls)&&++count>=2)return true;
    return false;
}
/* Не удаляет вещи из инвентаря: снимает только недопустимое снаряжение. */
function legalHeroSlots(player, items) {
    var p=player || {}, out=Object.assign({},p.slots || {});
    Object.keys(out).forEach(function(slot){
        if(out[slot] && !canEquip((items || {})[out[slot]],p.cls,slot))out[slot]='';
    });
    if(out.offhand&&!handAvailable(items?.[out.offhand],p.cls,'offhand',p.inv,items)){
        if(!out.mainhand)out.mainhand=out.offhand;
        out.offhand='';
    }
    if(out.mainhand && out.mainhand===out.offhand && Array.isArray(p.inv) && p.inv.filter(k=>k===out.mainhand).length<2)out.offhand='';
    if(((items || {})[out.mainhand] || {}).isTwoHanded)out.offhand='';
    return out;
}
function heroEquipmentVitals(player,items,world){return vitalsWithPrayer(player,world || {},heroStats(player,items).total);}
function equipmentVitalsFacts(player, items, world) {
    var p=player || {}, v=heroEquipmentVitals(p,items,world);
    return {hp:clampToMax(p.hp,v.maxHP),mp:clampToMax(p.mp,v.maxMP),
        maxHP:v.maxHP,maxMP:v.maxMP,resource:clampToMax(p.resource,v.maxResource)};
}
/* Смена снаряжения сохраняет потраченные HP/MP: прибавка максимума
   пополняет ресурс, уменьшение снимает ту же величину. Если снять уже
   потраченный бонус у нижней границы, остаток запоминается: повторное
   надевание не создаёт лечение из воздуха. Полное восстановление снимает
   этот остаток. Снятие вещи не убивает, надевание не воскрешает. */
function sameEquipmentSlots(a, b) {
    a=a || {}; b=b || {};
    return Object.keys(Object.assign({},a,b)).every(function(k){return (a[k] || '')===(b[k] || '');});
}
function changeEquipmentFacts(player, slots, items, world) {
    var p=player || {}, before=heroEquipmentVitals(p,items,world);
    var after=heroEquipmentVitals(Object.assign({},p,{slots:slots}),items,world);
    var debt=Object.assign({hp:0,mp:0},p.equipmentDebt || {}), facts={};
    ['hp','mp'].forEach(function(k){
        var maxKey=k==='hp'?'maxHP':'maxMP', oldMax=before['ordinary'+maxKey[0].toUpperCase()+maxKey.slice(1)], max=after['ordinary'+maxKey[0].toUpperCase()+maxKey.slice(1)];
        var view=resourceView(p,before)[k], current=view.current, floor=k==='hp' && current>0 ? Math.min(1,max) : 0;
        var rest=Math.max(0,num(debt[k]));
        if(current>=oldMax && oldMax>0)rest=0;
        if(k==='hp' && view.total<=0){facts.hp=0;debt.hp=0;return;}
        var delta=max-oldMax;
        if(delta>0){var used=Math.min(rest,delta);rest-=used;current+=delta-used;}
        else if(delta<0){current+=delta;if(current<floor){rest+=floor-current;current=floor;}}
        facts[k]=Math.max(floor,Math.min(max,current))+view.temporary;debt[k]=rest;
    });
    return Object.assign(facts,{maxHP:after.maxHP,maxMP:after.maxMP,
        resource:clampToMax(p.resource,after.maxResource),equipmentDebt:debt,
        relicUsedDay:relicCooldowns(p)});
}

/* ==========================================================================
   5. ХАРАКТЕРИСТИКИ  (раздел 8)
   ========================================================================== */

/* Рост статов. Числа расписаны внутри функции, у самого цикла — здесь их
   намеренно НЕТ, чтобы не было второго места, которое надо не забыть
   поправить. Тут стояло «главный +1 за уровень, остальные +1 каждые три»:
   правило отменено, а подпись пережила его и врала читающему. */
function computeStats(p) {
    var cls = CLASS_TABLE[p.cls] ? p.cls : 'warrior';
    var tbl = CLASS_TABLE[cls];
    var race = p.raceBonus || RACE_BONUSES[p.race] || {};
    var gear = p.gearStats || {};
    var lvl = Math.max(1, num(p.level));

    /* РОСТ СТАТОВ. Главный +2 за уровень, каждый побочный +1 за уровень.
       Было: главный +1, побочные +1 каждые три уровня — побочные почти не
       росли, и половина партии всю игру сидела с нулевой инициативой.

       ЖРЕЦ РАЗМЕНИВАЕТ интеллект на силу: чётный уровень +2 и +2,
       нечётный +1 и +1. Поэтому он крепче мага, но беднее маной — ровно
       посередине между ним и воином. */
    var base = {}, total = {};
    var grown = {};
    STATS.forEach(function (s) { grown[s] = num(tbl.base[s]); });

    for (var lv = 2; lv <= lvl; lv++) {
        if (cls === 'priest') {
            var big = (lv % 2 === 0);
            grown.int += big ? 2 : 1;
            grown.str += big ? 2 : 1;
            grown.agi += 1;
            grown.cha += 1;
        } else {
            STATS.forEach(function (s) {
                grown[s] += (tbl.main === s) ? 2 : 1;
            });
        }
    }

    STATS.forEach(function (s) {
        base[s] = grown[s] + num(race[s]);
        total[s] = base[s] + num(gear[s]);
    });
    return { base: base, gear: gear, total: total, mainStat: tbl.main };
}

/* Общая версия максимума/миграция: расчёт с нуля, запись — у вызывающего.
   Расовые бонусы пока нулевые, но все экраны используют одну таблицу. */
var HP_FORMULA_VERSION = 2;
var RACE_BONUSES = { human:{str:0,agi:0,int:0,cha:0}, orc:{str:0,agi:0,int:0,cha:0},
    drow:{str:0,agi:0,int:0,cha:0}, elf:{str:0,agi:0,int:0,cha:0} };
var HERO_XP = [0,1000,2500,5200,9200,14700,21700,30200,40200,52200,66200,82200,
    100200,121200,145200,172200,202200,237200,277200,322200];
function heroLevel(player) {
    var p=player || {}, level=1;
    if (p.xp == null) return Math.max(1,num(p.level) || 1);
    HERO_XP.forEach(function(x,i){if(num(p.xp)>=x)level=i+1;});
    return level;
}
function heroStats(player, items) {
    var p=player || {}, gear={str:0,agi:0,int:0,cha:0};
    Object.keys(p.slots || {}).filter(function(slot){return slot.indexOf('magic')!==0;}).forEach(function(slot){
        var it=(items || {})[p.slots[slot]] || {}, st=it.stats || {};
        STATS.forEach(function(k){gear[k]+=num(st[k]);});
    });
    return computeStats({cls:p.cls,level:heroLevel(p),race:p.race,raceBonus:p.raceBonus,gearStats:gear});
}
// Own attributes are calculated with empty equipment. Never modify agility, hit, crit or gear.
function spookIntrinsic(player) {
    if (!player || !player.mercenary || player.companionKey!=='spook') return {hpLoss:0, damageLoss:0};
    var own=computeStats({cls:player.cls,level:heroLevel(player),race:player.race,raceBonus:player.raceBonus});
    return {hpLoss:ceilGame((10+3*own.base.str)*.35),damageLoss:ceilGame(own.base[own.mainStat]*.45)};
}
function strengthMaxHP(strength, player, world, legacy) {
    var base=ceilGame(10+num(strength)*(legacy ? 2 : 3));
    var pro=activePrayer(player || {},world || {},'god_protection');
    // Историческая формула нужна только для определения полного старого HP.
    // Нельзя проверять сохранение эпохи 2 HP за силу по сегодняшней молитве.
    var bonus=!pro?0:legacy ? ceilGame(base*.15*(pro.self===false?1:2))
        :3*ceilGame(num(strength)*(pro.self===false?.10:.15));
    var normal=base+bonus-(legacy?0:spookIntrinsic(player).hpLoss);
    return sicknessMaxHP(normal,player || {},world || {});
}
function upgradeHeroState(player, items, world) {
    var p=player || {}, facts={};
    if(p.relicUsedDay && JSON.stringify(p.relicUsedDay)!==JSON.stringify(relicCooldowns(p)))
        facts.relicUsedDay=relicCooldowns(p);
    if (num(p.hpFormulaVersion)<HP_FORMULA_VERSION) {
        var strength=heroStats(p,items).total.str;
        var oldMax=strengthMaxHP(strength,p,world,true), nextMax=strengthMaxHP(strength,p,world,false);
        var hp=num(p.hp);
        facts.hp=p.hp == null ? nextMax : hp>0 && hp===oldMax ? nextMax : Math.max(0,Math.min(hp,nextMax));
        facts.maxHP=nextMax; facts.hpFormulaVersion=HP_FORMULA_VERSION;
    }
    if(p.cls==='priest' && p.position!=='front' && p.position!=='back')
        facts.position=getRole({cls:p.cls,mainhand:(p.slots || {}).mainhand,offhand:(p.slots || {}).offhand});
    /* FIX33.1 / Блок 1. Миграция и вход в комнату НЕ снимают вещи.
       Раньше при временно пустом/неполном каталоге legalHeroSlots()
       превращал все неизвестные слоты в пустые и upgradeHeroTree()
       записывал это обратно в Firebase. Следующий кадр боя получал уже
       раздетого героя. Миграция данных здоровья не является действием
       смены экипировки. Легальность по-прежнему проверяется при явном
       надевании/смене предмета, а legalHeroSlots остаётся для расчётов. */
    return facts;
}
/* Полные снимки героя в квитанциях тоже мигрируют: отмена старой операции
   не должна вернуть старую версию формулы и повторно заполнить HP. */
function upgradeHeroTree(value, items, world) {
    if(!value || typeof value!=='object')return value;
    var out=Array.isArray(value) ? [] : {};
    Object.keys(value).forEach(function(k){out[k]=upgradeHeroTree(value[k],items,world);});
    if(CLASS_TABLE[out.cls] && ('hp' in out) && ('slots' in out || 'xp' in out))
        Object.assign(out,upgradeHeroState(out,items,world));
    return out;
}

/* HP: 10 + сила×3 у ВСЕХ классов, жрецу прибавки за интеллект нет.
   Мана: интеллект×2 у всех. Очко в очко, без процентов (см. computeVitals). */
/* ══════════════════════════════════════════════════════════════════════
   СТУПЕНИ СТАТОВ: первая на 10, дальше каждые 5 (10, 15, 20, 25…).

   Считаем от ИТОГОВОГО стата — значит ступень можно добрать снаряжением, а
   не только уровнем.

   HP и ману ступени НЕ трогают. От ступеней растут:
      сила       шкала Ярости воина: 10 + 2 за ступень
      харизма    шкала Настроения барда: 15 + 2 за ступень
      интеллект  Аркана мага за каст: +2 за ступень (за фокус +1)
   Инициатива и порог крита считаются от ловкости напрямую, без ступеней
   (см. computeCombatValues).

   Было: проценты за каждые полные 10 пунктов (+10% HP за силу, +10% маны
   за интеллект и т.д.). Отменены — шкалы считаются очко в очко. */
var STAT_STEP = 5;
var STAT_FLOOR = 10;
/* Ресурсные ступени начинаются на 10, затем 15, 20, 25 и далее. */
function statSteps(v) {
    var n = num(v);
    return n < STAT_FLOOR ? 0 : Math.floor((n - STAT_FLOOR) / STAT_STEP) + 1;
}

function computeVitals(p) {
    var cls = CLASS_TABLE[p.cls] ? p.cls : 'warrior';
    var t = p.total || { str: 0, agi: 0, int: 0, cha: 0 };

    /* ШКАЛЫ СЧИТАЮТСЯ ОЧКО В ОЧКО, без процентов и множителей.

       Было: проценты за ступени статов и множитель маны у мага и жреца.
       Проценты почти ничего не давали тем, у кого стат побочный — бард и
       лучник получали +1 HP за всю игру, — зато разгоняли разрыв у тех,
       кто его качает. Множители делали то же самое с маной.

       Классы теперь различаются РОСТОМ СТАТОВ, а не коэффициентами:
       у жреца свой размен интеллекта на силу, и этого достаточно. */
    var maxHP = ceilGame(10 + num(t.str) * 3);
    var maxMP = ceilGame(num(t.int) * 2);

    /* Шкалы ресурсов растут от своего стата одинаково: +2 за ступень.
       Ярость — от силы, Настроение — от харизмы. Раньше ярость была
       жёсткой константой с пометкой «формула не согласована». */
    var kind = CLASS_TABLE[cls].resource;
    var maxResource = kind === 'rage' ? (RAGE_BASE + statSteps(t.str) * RAGE_PER_STEP)
                    /* Настроение: 15 + 2 за СТУПЕНЬ харизмы, как ярость от
                       силы (решение автора 27.09.2026, «как в гайде»). Было
                       +1 за каждое очко: бард с 10 харизмы начинал с 25, а
                       к 15 уровню шкала раздувалась до 48 против 25. */
                    : kind === 'mood' ? (MOOD_BASE + statSteps(t.cha) * MOOD_PER_STEP)
                    : maxMP;
    /* hpBonus и mpBonus остаются нулями: пороговых прибавок больше нет, а
       поля читает интерфейс — выбрасывать их значит ломать его молча. */
    return { maxHP: maxHP, maxMP: maxMP, resourceKind: kind, maxResource: maxResource,
             hpBonus: 0, mpBonus: 0 };
}

/* Стойкость (steadfast): постоянная классовая защита от итогового стата.
   Воин — сила, жрец — интеллект; +1 на 15, 25, 35 и далее. */
function steadfastDefense(cls, total) {
    var t = total || {};
    var stat = cls === 'warrior' ? t.str : cls === 'priest' ? t.int : 0;
    return Math.max(0, Math.floor((num(stat) - 5) / 10));
}

/* Производные боевые числа. Порог крита снижается шансом крита. */
function computeCombatValues(p) {
    var cls = CLASS_TABLE[p.cls] ? p.cls : 'warrior';
    var t = p.total || {};
    var gear = p.gear || {};

    var rogue = !!p.isRogue;
    /* Разбойник — это лучник С ДВУМЯ КИНЖАЛАМИ, отдельного класса нет. */
    var dualRogue = rogue && !!p.dualDaggers;

    /* История порога крита: сначала он рос за уровень персонажа (не зависел
       ни от вещей, ни от кинжалов), потом — по −1 за каждые 10 ловкости и
       только у разбойника. Оба правила отменены; действует то, что ниже. */
    /* ПОРОГ КРИТА: −1 за каждые полные 15 ловкости, у ВСЕХ классов.
       Разбойнику дополнительно −1 сразу за второй кинжал — это его размен
       за потерянную классовую инициативу лучника. */
    var critChance = num(gear.critChance)
        + Math.floor(num(t.agi) / 15)
        + (dualRogue ? 1 : 0);

    /* Лучник получает +1 к инициативе с первого уровня — это его классовый
       бонус. Взял два кинжала: бонус УХОДИТ, взамен −1 к порогу крита.
       В этом и размен: стрелок ходит раньше, разбойник бьёт больнее. */
    /* Первая пятёрка ловкости инициативы не даёт. Классовая единица
       лучника отдельная: два кинжала меняют её на снижение порога крита. */
    var init = Math.max(0, Math.floor(num(t.agi) / 5) - 1) + num(gear.init)
        + (cls === 'archer' && !dualRogue ? 1 : 0);

    var lightBonus = (p.isDark && p.hasLight) ? 2 : 0;

    return {
        atk: num(gear.atk) + lightBonus,
        def: num(gear.def) + steadfastDefense(cls, t),
        init: init,
        luck: num(gear.luck),
        critChance: critChance,
        critPower: num(gear.critPower),
        critThreshold: T.crit - critChance,
        lightBonus: lightBonus
    };
}

/* ==========================================================================
   6. СЛОИСТЫЙ РАСЧЁТ БРОСКА  (раздел 2 — ГЛАВНОЕ ТРЕБОВАНИЕ)

   БРОСОК -> [БАЗОВЫЙ] -> [РОЛЬ] -> [КЛАСС] -> [ЭФФЕКТЫ] -> finalize()

   Слои НЕ определяют исход. Они только накапливают поправки в аккумуляторе.
   Исход считает finalize() ОДИН раз, из финальных чисел. Поэтому «забыть
   сбросить» нечего: каждый вызов начинается с чистого аккумулятора.
   ========================================================================== */

function newAcc(raw) {
    return {
        raw: raw,           // что реально выкинул игрок
        total: raw,         // бросок + все поправки
        critThreshold: T.crit,
        critPower: 0,
        damageBonus: 0,
        baseDamage: 0,
        flags: [],
        parts: []           // разложение для карточки броска
    };
}
function part(acc, layer, label, value) {
    acc.parts.push({ layer: layer, label: label, value: (value === undefined ? null : value) });
    return acc;
}
function flag(acc, name) { if (acc.flags.indexOf(name) === -1) acc.flags.push(name); return acc; }

/* The direct spell value stays fractional until the common final damage rounding. */
function spellBaseDamage(spell, intelligence) {
    var p=spell || {};
    return p.spellIntPercent!=null && Number.isFinite(Number(p.spellIntPercent))
        ? num(intelligence)*(1+Number(p.spellIntPercent)/100)
        : (num(p.spellDamage)||6)+num(intelligence);
}
function spellDamageLabel(spell) {
    var p=spell || {};
    return p.spellIntPercent!=null && Number.isFinite(Number(p.spellIntPercent))
        ? 'ИНТ + '+Number(p.spellIntPercent)+'% ИНТ' : (num(p.spellDamage)||6)+' + интеллект';
}
/* --- Слой 1: БАЗОВЫЙ ---------------------------------------------------- */
function layerBase(acc, ctx) {
    var a = ctx.attacker;
    part(acc, 'base', 'Бросок', acc.raw);
    if (num(a.combat.atk)) { acc.total += num(a.combat.atk); part(acc, 'base', 'Атака', num(a.combat.atk)); }
    if (num(a.combat.luck)) { acc.total += num(a.combat.luck); part(acc, 'base', 'Удача', num(a.combat.luck)); }
    if (num(a.combat.critChance)) {
        acc.critThreshold -= num(a.combat.critChance);
        part(acc, 'base', 'Шанс крита', -num(a.combat.critChance));
    }
    acc.critPower += num(a.combat.critPower);

    /* Базовый урон: физика — главный стат, магия — урон заклинания
       (spellDamage, запасной 6) + интеллект. */
    if (ctx.action === 'spell') {
        acc.baseDamage = spellBaseDamage(ctx.spell,a.total.int);
        part(acc, 'base', 'Урон магии (' + spellDamageLabel(ctx.spell) + ')', acc.baseDamage);
        // A shield or utility offhand cannot replace a casting weapon in the main hand.
        // Omitted equipment belongs to legacy calculation callers; explicit empty hands are authoritative.
        if (['mage','priest'].indexOf(a.cls)>=0 && (ctx.spell || {}).subtype!=='heal' && ('mainhand' in a || 'slots' in a)
            && !String(a.mainhand || (a.slots || {}).mainhand || '')) {
            flag(acc,'unarmed_half');
            part(acc,'base','Каст без оружия: половина итогового урона',null);
        }
    } else {
        /* ЧЕМ БЬЁТ. Правило боя без оружия жило только здесь, в движке, и
           его не звал никто: бард без лютни бил всей харизмой, воин без
           меча — всей силой. Теперь решает единый расчёт удара — по рукам,
           которые передал зовущий. Рук не передали — считаем, что оружие
           есть, как было: читающая сторона переживает отсутствие полей. */
        var руки = armedState(a);
        if (руки === 'none') {
            acc.baseDamage = 0;
            flag(acc, 'no_attack');
            part(acc, 'base', 'Без инструмента не дерётся', 0);
        } else if (руки === 'bare') {
            acc.baseDamage = num(a.total[a.mainStat || UNARMED_STAT[a.cls] || 'str']);
            flag(acc,'unarmed_half');
            part(acc, 'base', 'Урон без оружия: половина обычного урона', acc.baseDamage / 2);
        } else {
            acc.baseDamage = num(a.total[a.mainStat]);
            part(acc, 'base', 'Урон (главный стат)', acc.baseDamage);
        }
        var loss=spookIntrinsic(a).damageLoss;
        if(loss && acc.baseDamage>0){acc.baseDamage=Math.max(0,acc.baseDamage-loss);part(acc,'base','Собственный урон Спука',-loss);}
    }
    return acc;
}

/* --- Слой 2: РОЛЬ ------------------------------------------------------- */
function layerRole(acc, ctx) {
    var role = ctx.attacker.role;
    var tgt = ctx.target || {};
    if (role === 'front' && tgt.role === 'back') {
        flag(acc, 'intercept_check');           // раздел 6, случай А
        part(acc, 'role', 'Прорыв к дальнему — возможен перехват');
    }
    if (role === 'stealth') {
        flag(acc, 'applies_presence');          // раздел 7
        part(acc, 'role', 'Скрытная атака');
    }
    /* «АТАКА С ДИСТАНЦИИ» УБРАНА ИЗ ОКНА. Строка не несла числа и ничего не
       добавляла: то, что герой бьёт из задней линии, игрок и так видит по
       своей роли. Вместе со строкой ниже про силу музыки она давала барду
       две подписи подряд об одном и том же. Правило не менялось — исчезла
       только подпись. */
    return acc;
}

/* --- Слой 3: КЛАСС ------------------------------------------------------ */
function layerClass(acc, ctx) {
    var a = ctx.attacker;
    /* ФЛАГ ОСТАЁТСЯ, ПОДПИСЬ УХОДИТ. «Сила музыки (дальняя)» тоже была без
       числа и повторяла то же, что и убранная «Атака с дистанции»: бард
       бьёт издалека. Сам флаг `ranged_music` не трогаем — он часть правила,
       а не оформления. */
    if (a.cls === 'bard') flag(acc, 'ranged_music');

    /* БАРД НА ПУСТОМ НАСТРОЕНИИ ВСЁ РАВНО БЬЁТ.

       Раньше на нуле он не мог вообще ничего, кроме защиты, — то есть
       выбывал из боя, пока кто-нибудь не нальёт. Игрок сидел и смотрел.

       Теперь бьёт, но с −1 к броску. Крит снимается ОТДЕЛЬНЫМ правилом
       (флаг no_crit ниже): одной единицы в итоге не хватает, чтобы до
       порога не достать.

       На ПЕСНИ это не распространяется: у них своя цена в Настроении, её
       стережёт canSing. Здесь речь только про удар. */
    if (a.cls === 'bard' && ctx.action !== 'spell' && num(a.resource) <= 0) {
        acc.total += BARD_EMPTY_MOOD;
        part(acc, 'class', 'Пустое Настроение', BARD_EMPTY_MOOD);
        /* КРИТА НА ПУСТОЙ ШКАЛЕ НЕТ.

           Замысел был такой: поправка идёт в итог, а крит считается от
           итога — значит двадцатка станет девятнадцатью и до порога не
           достанет. Одной единицы для этого НЕ ХВАТАЕТ: порог крита 19, а
           не 20, и девятнадцать его как раз берут. У пьяного или разбойника
           порог ещё ниже.

           Поэтому крит снимаем прямо: на пустом Настроении его нет. */
        flag(acc, 'no_crit');
    }

    if (ctx.action === 'spell' && ctx.spell && num(ctx.spell.power)) {
        acc.damageBonus += num(ctx.spell.power);
        part(acc, 'class', 'Сила заклинания', num(ctx.spell.power));
    }
    return acc;
}

/* --- Слой 4: ЭФФЕКТЫ ---------------------------------------------------- */
function layerEffects(acc, ctx) {
    /* Опьянение и Бадун не лежат в effects — они вычисляются из ступени и
       номера боя, поэтому подмешиваются здесь и залипнуть не могут.

       Дубли по id отбрасываются. Вызывающий может передать те же эффекты
       готовым списком (так делают клиент и дашборд: у них список приходит из
       derivePlayerEffects). Без этой защиты штраф применился бы ДВАЖДЫ, и
       заметить это было бы почти невозможно — бросок просто оказался бы
       ниже, чем показывает карточка. */
    var seen = {};
    var list = (ctx.attacker.effects || []).filter(function(e) {
        if (!e || e.id && seen[e.id]) return false;
        if (e.id) seen[e.id]=true;
        return true;
    });
    deriveDrunkEffects(ctx.attacker, ctx.world).forEach(function (e) {
        if (!seen[e.id]) list.push(e);
    });
    list.forEach(function (e) {
        var m = e.modifiers || {};
        if (num(m.atk)) { acc.total += num(m.atk); part(acc, 'effect', e.id==='giant'?'Гигант · к атаке':(e.tooltip || e.id), num(m.atk)); }
        if (num(m.dmg)) { acc.damageBonus += num(m.dmg); part(acc, 'effect', (e.tooltip || e.id) + ' (урон)', num(m.dmg)); }
        if (num(m.critChance)) { acc.critThreshold -= num(m.critChance); part(acc, 'effect', (e.tooltip || e.id) + ' (крит)', -num(m.critChance)); }
        if (num(m.critPower)) acc.critPower += num(m.critPower);
        (e.flags || []).forEach(function (f) { flag(acc, f); });
    });
    if (ctx.action === 'phys' && ctx.target && ctx.target.kind === 'enemy'
        && isBowArcher(ctx.attacker) && partyHunterMarkActive(ctx.world, ctx.target.id, ctx.attacker)) {
        acc.total += HUNTER_MARK_BONUS;
        part(acc, 'effect', 'Метка охотника', HUNTER_MARK_BONUS);
    }
    return acc;
}

var LAYERS = [layerBase, layerRole, layerClass, layerEffects];

/* --- Итог --------------------------------------------------------------- */
// Прямой урон. Исправляем только погрешность вблизи точной половины.
// Для последующих множителей всегда сохраняем дробное damageExact.
function roundDirectDamage(value) {
    var n=Math.max(0,num(value)), half=Math.floor(n)+0.5;
    return Math.abs(n-half)<=Number.EPSILON*Math.max(1,n)*4 ? Math.ceil(half) : Math.round(n);
}
function finalize(acc) {
    var outcome, mult;
    /* Флаг `no_crit` ставит тот, кто по правилу крит запрещает — сейчас это
       бард на пустом Настроении. Проверяем ЗДЕСЬ, в одном месте, где исход
       и решается: иначе каждое такое правило лезло бы в пороги по-своему. */
    var критМожно = acc.flags.indexOf('no_crit') === -1;
    /* `no_attack` — бить нечем вовсе (бард без инструмента): удар не
       состоялся, что бы ни выпало. Промах, а не попадание на ноль — иначе
       «попал — не пустил» при разрыве боя сработало бы от пустых рук. */
    if (acc.flags.indexOf('no_attack') !== -1)                    { outcome = 'miss';  mult = MULT.miss; }
    else if (критМожно && acc.total >= acc.critThreshold) { outcome = 'crit';  mult = MULT.crit + acc.critPower; }
    else if (acc.total >= T.hit)        { outcome = 'hit';   mult = MULT.hit; }
    else if (acc.total >= T.graze)      { outcome = 'graze'; mult = MULT.graze; }
    else                                { outcome = 'miss';  mult = MULT.miss; }

    var exact=Math.max(0,(acc.baseDamage + acc.damageBonus) * mult * (acc.flags.indexOf('unarmed_half')>=0?.5:1)), dmg=roundDirectDamage(exact);
    return {
        raw: acc.raw,
        total: acc.total,
        critThreshold: acc.critThreshold,
        outcome: outcome,
        mult: mult,
        damage: Math.max(0, dmg), damageExact:exact,
        hit: outcome !== 'miss',
        flags: acc.flags,
        parts: acc.parts
    };
}

/* Единственная точка расчёта атаки. */
function exactDamage(result) { return num(result.damageExact == null ? result.damage : result.damageExact); }
function scaleDamage(result, mult) {
    result.damageExact=Math.max(0,exactDamage(result)*num(mult));
    result.damage=roundDirectDamage(result.damageExact);
    return result;
}
function applyEmpowerResult(result,plan){
    var before=exactDamage(result),rounded=result.damage;
    scaleDamage(result,plan.multiplier);
    result.empowered=plan.spent;
    var delta=Number((result.damageExact-before).toFixed(4));
    result.parts.push({layer:'class',source:'arcana',label:'Аркана '+plan.spent+' (+'+plan.spent+'%) · +'+String(delta).replace('.',',')+' до округления · прибавка HP',value:result.damage-rounded});
    return result;
}
function resourceCost(value) { return Math.max(0,ceilGame(value)); }
function resolveRoll(ctx) {
    var acc = newAcc(num(ctx.roll));
    for (var i = 0; i < LAYERS.length; i++) acc = LAYERS[i](acc, ctx);
    return finalize(acc);
}

/* ==========================================================================
   7. ЗАЩИТА  (раздел 3)
   ========================================================================== */

/* Одинаковая шкала при любой сложности. Снаряжение определяет исход 19+. */
function defenseKind(who) {
    var p=who || {}, slots=p.slots || p;
    var ids=keysOf(slots.mainhand,slots.offhand);
    if(hasKeyword(ids,['shield']))return 'block';
    if(hasKeyword(ids,['sword','axe','mace','dagger','knife','spear','hammer']))return 'parry';
    // Штатные вооружённые бандиты из старых сохранений без поля slots.
    if(p.human===true && !p.cls && isMeleeEnemy(p) && !Object.prototype.hasOwnProperty.call(p,'mainhand') && !p.slots)return 'parry';
    return 'dodge';
}
var DEFENSE_TAKEN = {none:100, fumble:100, weak:90, half:50, block:0, parry:15, dodge:30};
function defenseLabel(outcome,rescuedBy) {
    var labels={
        none:'Без броска защиты', fumble:'Провал защиты · 100% урона', weak:'Слабая защита · 90% урона',
        half:'Частичная защита · 50% урона', block:'Полный блок', parry:'Парирование · 15% урона',
        dodge:'Уклонился · 30% урона', fail:'Полный урон'
    };
    if (outcome==='weak' && rescuedBy)
        return 'Провал → Слабая защита · '+(rescuedBy==='shield'?'Щит':'Божья защита')+' · 90% урона';
    return labels[outcome] || '';
}
function defenseAllowed(target,world,allowAnimalDefense) {
    return (target.human!==false || allowAnimalDefense===true) && !target.pinned && target.stun!==true && canDefend(target,world);
}
function resolveDefense(p) {
    var def=p.defender || p.who || {}, world=p.world || {};
    // Урон атаки фиксируется до защиты. damageExact нужен только атакующим приёмам.
    var attackHP=p.hit===false?0:roundDirectDamage(p.damage==null?p.damageExact:p.damage);
    var outcome='none', rescuedBy=null;
    if (p.hit!==false && p.roll!=null && p.roll!=='' && p.canDefend!==false
            && defenseAllowed(def,world,p.allowAnimalDefense)) {
        var roll=num(p.roll)+num(p.defMod);
        if (roll>=19) {
            var kind=p.defenseKind || defenseKind(def);
            outcome=kind==='block'||kind==='parry'?kind:'dodge';
        } else if (roll>=14) outcome='half';
        else if (roll>2) outcome='weak';
        else {
            if (def.cls==='warrior' && defenseKind(def)==='block') rescuedBy='shield';
            else if (def.cls && activePrayer(def,world,'god_protection')) rescuedBy='god_protection';
            outcome=rescuedBy?'weak':'fumble';
        }
    }
    var percentTaken=DEFENSE_TAKEN[outcome];
    var taken=Math.floor((attackHP*percentTaken+50)/100);
    return {outcome:outcome,label:defenseLabel(outcome,rescuedBy),rescuedBy:rescuedBy,
        attackHP:attackHP,percentTaken:percentTaken,cutPercent:100-percentTaken,
        reduced:attackHP-taken,damageTaken:taken};
}


/* ==========================================================================
   8. ЭФФЕКТЫ — ВЫЧИСЛЯЮТСЯ, А НЕ ХРАНЯТСЯ  (разделы 6, 9; болячка №1)

   В базе лежат только ФАКТЫ:
       enemy.presence = { by, count, setRound }
       enemy.interceptAttemptedForTarget = <id цели, на которой была попытка>
   Активность считается сравнением с текущим раундом / текущим таргетом.
   Сменился раунд или цель — эффект перестал быть активным САМ.
   Снимать нечего, значит нечего и забыть снять.
   ========================================================================== */

var EFFECT_ICONS = {
    presence:  'assets/gear/spells/near.webp',
    intercept: 'assets/gear/spells/already_catch.webp',
    stealth:   'assets/gear/spells/shadowpng.webp',
    frostbite: 'assets/gear/spells/icebolt.webp',
    stun: 'assets/gear/spells/stun.webp',
    disorientation: 'assets/gear/spells/devils_groove.webp',
    ready:     'assets/gear/spells/ready.webp',
    hamstring: 'assets/gear/spells/immobilized.webp',
    hunterMark: 'assets/gear/spells/target.webp',
    burn:      'assets/gear/spells/burn.webp',
    deep_wound: 'assets/gear/spells/deep_wound.webp',
    infected_wound: 'assets/gear/spells/infected_wound.webp',
    sickness: 'assets/gear/spells/sickness.webp',
    hangover:  'assets/gear/spells/hangover .webp',
    fury:      'assets/gear/spells/banditos_fury.webp',
    howl:      'assets/gear/spells/wolf_howl.webp',
    king:      'assets/icons/rat_king_icon.png',
    giant:     'assets/icons/bossbandit_icon.png',
    fear:      'assets/gear/spells/wolf_howl.webp',
    surrounded: 'assets/gear/spells/surrounded.webp',
    shield:     'assets/gear/spells/total_defense.webp',
    drunk:      'assets/gear/spells/drunked.webp',
    /* Молитвы жреца — картинки автора. */
    god_protection: 'assets/gear/spells/holly_deff.webp',
    god_wisdom:     'assets/gear/spells/holly_arcane.webp'
};

/* ══════════════════════════════════════════════════════════════════════
   ПОСТОЯННЫЕ БАФЫ БОССОВ

   Король и Гигант действуют весь бой. Устрашение включается отдельным
   воем на втором собственном ходу Лютоволка и связано с его источником.

   Король (Царский Пацюк)  +1 к своему броску атаки
   Гигант (Главарь)        +1 к своей защите
   Аура устрашения (Лютоволк) −1 к броскам атаки и защиты героев, +1 к броску атаки обычных волков после воя

   Первые два висят на самом враге и идут через enemyRollModifier вместе с
   яростью и маршем. Третий устроен иначе: он бьёт по чужой стороне, поэтому
   живёт отдельной функцией fieldAuras() — её результат подмешивается в
   effects игрока, как это делают опьянение и песни барда.
   ══════════════════════════════════════════════════════════════════════ */

var BOSS_AURAS = {
    rat_king: { id:'king',name:'Король',icon:EFFECT_ICONS.king,
                tooltip:'Король: +1 к броску атаки',modifiers:{atk:1} }
};

/* Ключ врага, чья аура давит на игроков, и сама аура. */
var ENEMY_ABILITY_DEFAULTS={direwolf:['fear_howl'],bandit_leader:['fury']};
function enemyHasPassive(e,id,defaults){
    // Old encounter profiles can still contain the retired passive.
    if(id==='deep_wound' && e?.key==='wild_wolf')return false;
    return Array.isArray(e?.ai?.passives)?e.ai.passives.includes(id):defaults.includes(e?.key);
}
function enemyAbilityIds(enemy) {
    var e=enemy || {};
    return Array.isArray((e.ai || {}).skills) ? e.ai.skills.slice() : (ENEMY_ABILITY_DEFAULTS[e.key] || []).slice();
}
function enemyHasAbility(enemy, id) { return enemyAbilityIds(enemy).indexOf(id)>=0; }
function enemyTargetPool(p) {
    var e=p.enemy || {},w=p.world || {},melee=isMeleeEnemy(e);
    var free=(p.candidates || []).filter(function(c){return c.alive && !c.stealth && !wolfHolding(w.players?.[c.id],w)
        && (!melee || canEngageMelee(c.id,p.enemies || w.enemies || {},p.enemyId || e.id));});
    var priority=presencePriorityTarget(Object.assign({},p,{candidates:free}));
    if(priority)return [priority];
    var front=free.filter(function(c){return c.role==='front';});
    if(melee && !isOrdinaryAnimal(e)) {
        var open=front.filter(function(c){return !targetShielded(c,w);});
        if(open.length)return open;
    }
    return front.length ? front : free;
}
function targetShielded(candidate,world) {
    if(candidate?.shielded===true)return true;
    var h=((world || {}).players || {})[(candidate || {}).id] || candidate || {};
    return h.cls==='warrior' && shieldActive(Object.assign({},h,{battleNo:(world || {}).battleNo,round:(world || {}).round}));
}
function planInterceptChoice(p) {
    var o=p || {},hero=o.actor || {},w=o.world || {},id=String(o.movementId || '');
    if(!id)throw new Error('planInterceptChoice requires a stable movementId');
    var old=hero.interceptChoices,choices=old && num(old.battleNo)===num(w.battleNo) && num(old.round)===num(w.round)
        ? Object.assign({},old.decisions) : {};
    if(Object.prototype.hasOwnProperty.call(choices,id))return {replay:true,attempt:false,receipt:choices[id],facts:{}};
    var why=whyCantIntercept(hero,w,{targetId:o.targetId,allowShieldChoice:true});
    if(why)return {attempt:false,reason:why,facts:{}};
    var shield=hero.cls==='warrior' && shieldActive(Object.assign({},hero,{battleNo:w.battleNo,round:w.round}));
    if(shield && typeof o.accept!=='boolean')return {needsChoice:true,attempt:false,
        reason:'Прервать Глухую оборону ради перехвата?',facts:{}};
    var accepted=!shield || o.accept===true;
    choices[id]={accepted:accepted,brokeShield:shield && accepted};
    var facts={interceptChoices:{battleNo:num(w.battleNo),round:num(w.round),decisions:choices}};
    if(accepted){Object.assign(facts,interceptFacts(w));if(shield)Object.assign(facts,planShieldAttack(hero,w));}
    return {attempt:accepted,brokeShield:shield && accepted,declined:!accepted,facts:facts};
}

var FEAR_SOURCE = 'direwolf';
var FEAR_AURA = { id: 'fear', kind: 'debuff', duration:'while', name: 'Аура устрашения',
                  icon: EFFECT_ICONS.fear, tooltip: 'Аура устрашения: −1 к броскам атаки и защиты',
                  modifiers: { atk: -1, def: -1 } };

/* Источник хранит факт воя. Стан/дезориентация подавляют ауру, но не
   стирают её; обморожение не мешает сознанию. Несколько источников не
   складывают прежний штраф -1. Мёртвый источник не заменяется живым,
   который ещё не выл. */
function activePackHowl(list, world) {
    if (world && world.battleOpen === false) return null;
    var sources=list.filter(function (e) {
        return e && enemyHasAbility(e,'fear_howl') && enemyAlive(e) && e.fearHowl
            && (!world || world.battleNo == null || num(e.fearHowl.battleNo) === num(world.battleNo));
    });
    if (sources.length) {
        var awake = sources.filter(function (e) { return !isEnemyDisabled(e); });
        var ranked=(awake.length?awake:sources).slice().sort(function(a,b){return num(b.ai?.params?.fearPenalty??1)-num(a.ai?.params?.fearPenalty??1);});
        var source=ranked[0], penalty=Math.max(0,num(source.ai?.params?.fearPenalty??1));
        var effect = Object.assign({}, FEAR_AURA, { tooltip:'Аура устрашения: −'+penalty+' к броскам атаки и защиты', modifiers:{atk:-penalty,def:-penalty}, sourceId: source.fearHowl.sourceId,
            sourceIds: sources.map(function (e) { return e.fearHowl.sourceId; }) });
        if (!awake.length) Object.assign(effect, { suppressed: true, modifiers: {},
            tooltip: effect.tooltip + ' · Подавлено: источник оглушён или дезориентирован' });
        return effect;
    }
    return null;
}
function fieldAuras(enemies, world) {
    if (world && world.battleOpen === false) return [];
    var list=enemies||[],out=[];
    var howl=activePackHowl(list,world);
    if(howl)out.push(suppressInspiringEffect(howl,world));
    /* Гигант главаря — не его баф. Пока главарь жив, всех героев
       пробирает дрожь: −1 к атаке и −1 к защите. */
    var giants=list.filter(function(e){return e&&e.key==='bandit_leader'&&enemyAlive(e);});
    if(giants.length)out.push(suppressInspiringEffect({id:'giant',kind:'debuff',duration:'while',
        name:'Гигант',icon:EFFECT_ICONS.giant,
        tooltip:'Дрожь берёт при виде такого гиганта: −1 к атаке и защите',
        sourceId:giants[0].id||'bandit_leader',sourceIds:giants.map(function(e){return e.id||'bandit_leader';}),
        modifiers:{atk:-1,def:-1}},world));
    return out;
}

/* ══════════════════════════════════════════════════════════════════════
   СПОСОБНОСТИ ВРАГОВ И СРОКИ В ХОДАХ ВРАГА

   Все сроки на враге меряются ЕГО СОБСТВЕННЫМИ ходами, а не раундами.
   Отсюда само собой выходит правило стола: повесили ДО его хода — он
   сходит в этом же раунде и срок сократится сразу; повесили ПОСЛЕ —
   до конца раунда висит полностью.

   Считается из фактов: врагу пишется счётчик его ходов (turnNo), эффект
   помнит, на каком ходу поставлен. Разница — сколько прошло. Снимать
   нечего, значит нечего и забыть снять.
   ══════════════════════════════════════════════════════════════════════ */

var FROST_TURNS  = 1;      /* обездвиживание до конца ближайшего своего хода */
var BURN_TURNS   = 2;
var BURN_RATE    = 0.10;
var FURY_TURNS   = 2;      /* ярость бандитов: два хода */
var FURY_BONUS   = 2;      /* +2 к броску атаки И защиты */
var FURY_ROUND   = 5;      /* на каком раунде кричит главарь */
var FEAR_HOWL_TURN = 2;   /* собственный ход; контроль откладывает применение */
var REVIVE_HP    = 0.25;   /* меньший уровень воскрешения — четверть HP */
/* ВОСКРЕШЕНИЕ ЗА ВЕРУ (решение автора 29.09.2026): жрец выбирает, с каким
   здоровьем поднять — 25, 50, 75 или 100%, и платит столько же Веры. Маны
   не стоит, по-прежнему раз в день. Кешбэка Веры не даёт. */
var REVIVE_LEVELS = [25, 50, 75, 100];

/* Общий счёт срока по ходам врага. */
function turnsLeft(enemy, mark, total) {
    if (!mark) return 0;
    var passed = num((enemy || {}).turnNo) - num(mark.setTurn);
    if (passed < 0) passed = 0;
    var left = num(total) - passed;
    return left > 0 ? left : 0;
}

/* Контроль живёт до КОНЦА собственного хода. turnNo растёт в начале,
   turnActive остаётся в базе, пока не закончены все броски защиты. */
var CONTROL_KEYS = ['frostbite', 'stun', 'hamstring', 'disorientation'];
function completedEnemyTurns(enemy) {
    return num((enemy || {}).turnNo) - ((enemy || {}).turnActive ? 1 : 0);
}
function controlUntil(mark) {
    return mark && mark.untilTurn !== undefined ? num(mark.untilTurn) : num((mark || {}).setTurn) + FROST_TURNS;
}
function controlLeft(enemy, key) {
    var mark = (enemy || {})[key];
    return mark ? Math.min(controlUntil(mark) - num(mark.setTurn),
        Math.max(0, controlUntil(mark) - completedEnemyTurns(enemy))) : 0;
}
function frostLeft(enemy) { return controlLeft(enemy, 'frostbite'); }
function isFrozen(enemy)  { return frostLeft(enemy) > 0; }
function isStunned(enemy) { return controlLeft(enemy, 'stun') > 0; }
function isDisoriented(enemy) { return controlLeft(enemy, 'disorientation') > 0; }
function isEnemyDisabled(enemy) { return isStunned(enemy) || isDisoriented(enemy); }
function isRooted(enemy) { return isFrozen(enemy) || controlLeft(enemy, 'hamstring') > 0; }
function controlReadyLeft(enemy) {
    var e = enemy || {};
    return e.human === true && e.controlReady
        ? Math.min(2, Math.max(0, num(e.controlReady.untilTurn) - completedEnemyTurns(e))) : 0;
}
function readyAfterControl(enemy) {
    if ((enemy || {}).human !== true || !enemyAlive(enemy)) return {};
    return { controlReady: { untilTurn: Math.max(num(enemy.turnNo) + 2,
        num((enemy.controlReady || {}).untilTurn)) } };
}
// The boss owns the grip. The hero's receipt identifies that exact capture;
// an old save, a dead boss or a released grip cannot lock a hero's next turn.
function wolfHolding(player, world) {
    var w=world || {}, record=w.players?.[player?.id] || player, receipt=record?.wolfGrip;
    if (!receipt || w.battleOpen === false || num(record.hp) <= 0 ||
        num(w.battleNo) !== num(receipt.battleNo)) return false;
    var wolf = w.enemies?.[receipt.enemyId], hunt = wolf?.wolfHunt;
    return !!hunt && enemyAlive(wolf) && hunt.phase === 'pinned' &&
        !isEnemyDisabled(wolf) && !isFrozen(wolf) &&
        num(hunt.battleNo) === num(receipt.battleNo) && (!player?.id || player.id === receipt.targetId) &&
        hunt.gripId === receipt.gripId && hunt.targetId === receipt.targetId;
}
function wolfEnraged(e, battleNo) {
    return e?.key === 'direwolf' && enemyAlive(e) &&
        ((e.wolfHunt && num(e.wolfHunt.battleNo) === num(battleNo)) ||
        (num(e.maxHP) > 0 && 2 * enemyHP(e) <= num(e.maxHP)));
}
var WOLF_RAGE_DAMAGE = 8;
var WOLF_FLIGHT = Object.freeze({ launchMs:2200, transferMs:600, approachMs:860 });
function enemyAttackPower(e, battleNo) {
    return wolfEnraged(e,battleNo ?? e?.wolfHunt?.battleNo) ? WOLF_RAGE_DAMAGE : num(e?.atk);
}
function wolfRelease(e, reason) {
    var h = e?.wolfHunt;
    if (!h) return {};
    if (!['leap','pinned'].includes(h.phase)) return {};
    // A controlled wolf releases its victim but stays close. A guard stop
    // overrides this contact. A downed participant no longer blocks.
    var close = (h.phase==='pinned'||h.revealed) && ['frostbite','stun','disorientation','defended','miss'].includes(reason);
    var adjacent = close ? h.targetId : null;
    return {lastWolfRelease:{gripId:h.gripId,targetId:h.targetId,pinned:h.phase==='pinned',inFlight:!!h.impactAt,reason:reason},
        wolfHunt:{battleNo:h.battleNo,phase:'idle',turnId:h.turnId,gripId:h.gripId,
        previousTarget:h.targetId,reason:reason},
        meleeContactId:adjacent,hasEngagedTarget:!!adjacent,aggroTargetId:adjacent,aggroReason:null,retargetIntent:null};
}
// A ranged fighter next to this boss has to aim an ordinary attack at
// an enemy in actual contact. Spells and withdrawals work as before.
function wolfContactBlocks(id,who,world,targetId) {
    var w=world||{}, enemies=w.enemies||{};
    if (!id || w.battleOpen===false || !who || !targetId || getRole({...who,id:id},w)!=='back')return false;
    if (heroInMeleeWith(enemies[targetId],id))return false;
    return Object.values(enemies).some(function(e) {
        return e.key==='direwolf' && wolfEnraged(e,w.battleNo) && heroInMeleeWith(e,id);
    });
}
function wolfPlan(e, id, world, turnId, choice, roll) {
    if (!turnId || !wolfEnraged(e,world.battleNo)) return null;
    var h = e.wolfHunt || {};
    if (num(h.battleNo) !== num(world.battleNo)) h = {};
    if (h.turnId === turnId) return h;
    if (isFrozen(e) || isEnemyDisabled(e)) return null;
    var held = h.phase === 'pinned' && wolfHolding(world.players?.[h.targetId],world);
    var pool = Object.keys(world.players || {}).filter(function(pid) {
        var p = world.players[pid];
        return num(p.hp) > 0 && isTargetable({...p,id:pid},world) && canEngageMelee(pid,world.enemies,id);
    }).sort();
    // A pinned hero stays down while the party attacks. Transfer only at the start of the boss's turn.
    var next = h.lastHitter || h.nextTargetId;
    if (held && (!pool.includes(next) || !canEnemyMove(e))) return {...h,turnId:turnId,action:'maul',roll:roll};
    if (!canEnemyMove(e)) return null;
    var target = pool.includes(next) ? next : pool[Math.floor(choice * pool.length)];
    if (!target) return {battleNo:world.battleNo,phase:'idle',turnId:turnId,reason:'no-target'};
    return {battleNo:world.battleNo,phase:'leap',action:'leap',gripId:turnId,turnId:turnId,targetId:target,roll:roll,
        ...(held ? {fromTargetId:h.targetId,fromGripId:h.gripId || h.turnId || turnId} : {})};
}
function wolfActionCurrent(e, move) {
    var h = e?.wolfHunt;
    return !!h && !!move && ['leap','maul'].includes(move.action) && h.action === move.action && num(h.battleNo)===num(move.battleNo) && enemyAlive(e) && h.turnId === move.turnId && h.gripId === move.gripId &&
        h.targetId === move.targetId && h.phase === (move.action === 'leap' ? 'leap' : 'pinned') &&
        !isEnemyDisabled(e) && !isFrozen(e);
}
function wolfImpact(e, move, hero, enemyId, damage, outcome) {
    if (!wolfActionCurrent(e,move)) return null;
    // Landing pins a living victim independently of bite damage.
    if (num(hero.hp)<=0) return {enemy:wolfRelease(e,'down'),hero:{wolfGrip:null}};
    var h = {...e.wolfHunt,phase:'pinned',beat:move.turnId,action:'resolved'};
    return {enemy:{wolfHunt:h,aggroTargetId:move.targetId,meleeContactId:move.targetId,hasEngagedTarget:true},
        hero:{wolfGrip:{enemyId:enemyId,gripId:h.gripId,battleNo:h.battleNo,targetId:h.targetId}}};
}
function applyEnemyControl(enemy, key, duration, bypassReady) {
    var e = enemy || {}, turns = Math.floor(num(duration));
    if (CONTROL_KEYS.indexOf(key) < 0 || turns < 1) return null;
    if (e.human === true && !bypassReady && (controlReadyLeft(e) > 0 ||
        CONTROL_KEYS.some(function (k) { return controlLeft(e, k) > 0; }))) return null;
    var facts = {};
    if (['frostbite','stun','disorientation'].includes(key)) Object.assign(facts,wolfRelease(e,key));
    facts[key] = { setTurn: num(e.turnNo), untilTurn: num(e.turnNo) + turns };
    return facts;
}

function applyFrostbite(enemy, hit) {
    return hit ? applyEnemyControl(enemy, 'frostbite', FROST_TURNS, false) : null;
}
/* Длительность передаёт источник оглушения. Урон его не снимает. */
function applyStun(enemy, duration, hit) {
    return hit ? applyEnemyControl(enemy, 'stun', duration, false) : null;
}
/* Адский флекс: случайное число получает разрешающий удар экран ОДИН РАЗ.
   Проверка и урон сохраняются одной транзакцией врага. Квитанции живут
   вместе с врагом текущего боя, включая неудачные и заблокированные попытки. */
var HELL_FLEX_CHANCE = 0.10;
function hellFlexEligible(who, hit, spell) {
    var w = who || {};
    return !!hit && !spell && w.cls === 'bard' && heroLevel(w) >= 2 && !!bardInstrument(w) && isMusicalWeapon(w);
}
function hellFlexReceipt(enemy, id) {
    return ((enemy || {}).hellFlexChecks || {})[encodeURIComponent(String(id)).replace(/\./g, '%2E')] || null;
}
function planHellFlex(enemy, id, roll) {
    if (!id || !enemyAlive(enemy) || hellFlexReceipt(enemy, id)
        || typeof roll !== 'number' || !(roll >= 0 && roll < 1)) return null;
    var proc = roll < HELL_FLEX_CHANCE;
    var control = proc ? applyEnemyControl(enemy, 'disorientation', 1, false) : null;
    var checks = Object.assign({}, enemy.hellFlexChecks || {});
    checks[encodeURIComponent(String(id)).replace(/\./g, '%2E')] = { roll: roll, proc: proc, applied: !!control };
    return Object.assign({ hellFlexChecks: checks }, control || {});
}
function finishEnemyTurn(enemy) {
    var e = enemy || {}, facts = { turnActive: null }, ended = false;
    CONTROL_KEYS.forEach(function (key) {
        if (e[key] && controlUntil(e[key]) <= num(e.turnNo)) {
            facts[key] = null; ended = true;
        }
    });
    if (ended) Object.assign(facts, readyAfterControl(e));
    else if (e.controlReady && num(e.controlReady.untilTurn) <= num(e.turnNo)) facts.controlReady = null;
    return facts;
}
/* Только фактически потерянные HP снимают дезориентацию; стан сохраняется. Новый контроль
   накладывается вызывающей стороной ПОСЛЕ применения этих фактов. */
function bladeFracture(who, spell) {
    var p=who || {},hand=p.mainhand || p.slots?.mainhand || '';
    return !spell && !!hand && hasKeyword(keysOf(hand),['sword','axe']);
}
function damageEnemy(enemy, damage, damageType, presentation) {
    var e = enemy || {}, hp = hpAfterDamage(enemyHP(e), Math.max(0, num(damage)));
    var facts = { currentHP: hp }, ended = false;
    if (hp < enemyHP(e)) {
        const rescuer = presentation?.sourceId;
        const battle = presentation?.battleNo;
        if (battle != null && e.key === 'direwolf' && hp > 0 && hp * 2 <= num(e.maxHP)
            && (!e.wolfHunt || num(e.wolfHunt.battleNo) !== num(battle))) {
            facts.wolfHunt = {battleNo:battle,phase:'idle'};
        }
        if (hp === 0) Object.assign(facts,wolfRelease(e,'dead'));
        else if (!facts.wolfHunt && e.wolfHunt?.phase === 'pinned' && rescuer && rescuer !== e.wolfHunt.targetId && !presentation.periodic) {
            facts.wolfHunt = {...e.wolfHunt,lastHitter:rescuer};
        }
        if (isDisoriented(e)) { facts.disorientation = null; ended = true; }
        if (damageType === 'fire' && isFrozen(e)) { facts.frostbite = null; ended = true; }
    }
    if (ended && hp > 0) Object.assign(facts, readyAfterControl(e));
    // Cosmetic, deterministic metadata travels with the committed hit and save.
    // No extra damage, random gameplay roll or stacking on a second critical hit.
    if (!e.cardFracture && presentation?.critical && presentation.blade===true && hp < enemyHP(e) && hp > 0 && num(e.maxHP)>0 && hp*10 < num(e.maxHP)*3) {
        var receipt=String(presentation.id || ''), seed=2166136261;
        for (var n=0;n<receipt.length;n++) seed=Math.imul(seed^receipt.charCodeAt(n),16777619)>>>0;
        facts.cardFracture={style:'blade',kind:(seed&1)?'corner':'crack',seed:seed,receiptId:receipt,hpAfter:hp};
    }
    return facts;
}
function canEnemyMove(enemy) { return !isEnemyDisabled(enemy) && !isRooted(enemy); }
function enemyInMeleeContact(enemy, targetId) {
    return !!targetId && (enemy || {}).meleeContactId === targetId;
}
function heroInMeleeWith(enemy, heroId) {
    var e=enemy || {};
    return enemyAlive(e) && isMeleeEnemy(e) && (enemyInMeleeContact(e,heroId)
        || e.meleeContactId === undefined && e.hasEngagedTarget === true && e.aggroTargetId === heroId);
}
function canEnemyAttackTarget(enemy, targetId) {
    return !isEnemyDisabled(enemy) && (!isMeleeEnemy(enemy) || !isRooted(enemy) || heroInMeleeWith(enemy, targetId));
}
/* Агро и контакт — разные факты. Удар подошедшего героя меняет цель
   обездвиженного ближнего; выстрел не заставляет его идти к стрелку. */
function enemyHitTargetFacts(enemy, facts, attackerId, melee, hit, hidden) {
    var out = Object.assign({}, facts || {});
    if (wolfEnraged(enemy,enemy?.wolfHunt?.battleNo)) {
        var hunt=out.wolfHunt || enemy.wolfHunt, held=hunt?.phase==='pinned';
        var close=held ? hunt.targetId : (hunt?.phase==='idle' ? enemy.meleeContactId || null : null);
        return {...out,aggroTargetId:close,meleeContactId:close,
            hasEngagedTarget:!!close,aggroReason:null,retargetIntent:null};
    }
    // Удар из скрытности не создаёт контакт сам по себе. Раскрывающий
    // удар приносит aggroTargetId, и уже тогда герой вступает во фронт.
    var engage=melee && hit && (!hidden || out.aggroTargetId===attackerId);
    if (engage) out.meleeContactId = attackerId;
    if (isMeleeEnemy(enemy) && isRooted(enemy)) {
        delete out.aggroTargetId; delete out.aggroReason;
        if (engage) Object.assign(out, { aggroTargetId: attackerId,
            aggroReason: 'Ближний удар по обездвиженному', retargetIntent: null });
    }
    return out;
}

/* Горение хранит округлённые вверх 10% итогового попадания после
   крита/касания/усиления. Повторное попадание обновляет эффект.
   Тик вызывается ДО увеличения turnNo. */
/* Общая арифметика HP врага: после дробного урона обычный удар
   не должен оставлять в карточке 0.2999999999999998 HP. */
function hpAfterDamage(hp, damage) {
    return Math.max(0, Math.round((num(hp) - num(damage)) * 1000) / 1000);
}
function burnLeft(enemy) { return turnsLeft(enemy, (enemy || {}).burn, Math.max(1,num(enemy?.burn?.turns)||BURN_TURNS)); }
function applyBurn(enemy, damage, hit, sourceId, turns) {
    if (!hit || num(damage) <= 0 || num((enemy || {}).currentHP) <= 0) return null;
    return { burn: { setTurn: num(enemy.turnNo),
        damage: ceilGame(num(damage) * BURN_RATE), turns:Math.max(1,num(turns)||BURN_TURNS),
        sourceId: sourceId || '' } };
}
function planBurnTick(enemy, battleNo) {
    if (!enemy || burnLeft(enemy) <= 0 || num(enemy.currentHP) <= 0) return null;
    var damage = Math.min(num(enemy.currentHP), Math.max(0, Math.ceil(num(enemy.burn.damage))));
    if (!damage) return null;
    var hp = hpAfterDamage(enemy.currentHP, damage);
    var facts = damageEnemy(enemy, damage, 'fire',{sourceId:enemy.burn.sourceId,periodic:true,battleNo:battleNo});
    if (hp === 0 || burnLeft(enemy) === 1) facts.burn = null;
    return { damage: damage, damageType: 'fire', sourceId: enemy.burn.sourceId || '', facts: facts };
}

/* --- Ярость бандитов: главарь кричит на 5-м раунде --------------------- */
function furyLeft(enemy) { return turnsLeft(enemy, (enemy || {}).fury, FURY_TURNS); }

/* Пора ли кричать. Кричит именно ГЛАВАРЬ; мёртв — крика не будет вовсе. */
function shouldRoarFury(p) {
    var e = p.enemy || {};
    if (!enemyHasAbility(e,'fury')) return false;
    if (num(e.currentHP) <= 0) return false;
    if (e.furyUsed) return false;                  /* один раз за бой */
    return num(p.round)-Math.max(0,num(e.spawnedRound)-1) >= FURY_ROUND;
}

/* Кому достаётся: всем живым СВОИМ, включая самого главаря. */
function planFury(p) {
    var mark = { setTurn: 0 };
    return (p.enemies || [])
        .filter(function (e) { return num(e.currentHP) > 0; })
        .map(function (e) {
            return { id: e.id, facts: { fury: { setTurn: num(e.turnNo) } } };
        });
}

/* Устрашение: второй собственный ход; контроль откладывает, а не отменяет.
   Метка также отмечает потраченный ход для продолжения после перезагрузки. */
function planFearHowl(enemy, sourceId, battleNo) {
    var e = enemy || {};
    if (!enemyHasAbility(e,'fear_howl') || !sourceId || !enemyAlive(e) || isEnemyDisabled(e)
        || (!e.fearWarning || num(e.turnNo) < Math.max(FEAR_HOWL_TURN,num(e.fearWarning.turnNo)+1))
        || (e.fearHowl && num(e.fearHowl.battleNo) === num(battleNo))) return null;
    return { fearHowl: { sourceId: sourceId, battleNo: num(battleNo), turnNo: num(e.turnNo) } };
}

/* Предупреждение не расходует действие и записывается один раз. */
function planFearWarning(enemy,battleNo) {
    var e=enemy || {};
    if(!enemyHasAbility(e,'fear_howl') || !enemyAlive(e) || isEnemyDisabled(e) || num(e.turnNo)<1
        || e.fearWarning && num(e.fearWarning.battleNo)===num(battleNo))return null;
    return {fearWarning:{battleNo:num(battleNo),turnNo:num(e.turnNo)}};
}


/* --- Зелье врага (решения автора 29.09.2026) ---------------------------
   СКОЛЬКО ЗЕЛИЙ — из состава боя: автор жмёт «+зелье» на враге в бою этой
   сложности, сколько нажал — столько хилок (поле potions у сложности сцены
   в data-chapters.js: { rat_king: 2 }).

   КОМУ — по одному на врага этого вида, по кругу (решение автора 30.09):
   три крысы и два зелья — по одному у первой и второй; одинокий босс и
   два зелья — оба у него.

   СКОЛЬКО ЛЕЧИТ — число у вида врага (potionHeal в data-enemies.js),
   у каждого своё; выше максимума не переливается.

   КОГДА — здоровье НИЖЕ четверти максимума. Пьёт и бьёт тем же ходом,
   как доп действие у игрока; за ход — одно зелье. */
var ENEMY_POTION_BELOW = 0.25;

/* list — ключи врагов на поле по порядку (planSpawn().list),
   potions — { ключ: сколько }. Ответ — сколько зелий у каждого по порядку. */
function distributeEnemyPotions(list, potions) {
    var total = {}, seen = {};
    (list || []).forEach(function (k) { total[k] = (total[k] || 0) + 1; });
    return (list || []).map(function (k) {
        var p = Math.max(0, Math.floor(num((potions || {})[k])));
        var i = seen[k] || 0;
        seen[k] = i + 1;
        return Math.floor(p / total[k]) + (i < p % total[k] ? 1 : 0);
    });
}

function shouldEnemyDrink(enemy) {
    var e = enemy || {};
    var hp = num(e.currentHP), max = num(e.maxHP);
    if (hp <= 0 || max <= 0 || isEnemyDisabled(e)) return false;
    if (e.enemyPotionTurnNo != null && num(e.enemyPotionTurnNo) === num(e.turnNo)) return false;
    if (num(e.potions) <= 0 || num(e.potionHeal) <= 0) return false;
    return hp < max * ENEMY_POTION_BELOW;
}

/* Пьёт — факты для записи; не пьёт — null. */
function planEnemyPotion(enemy) {
    if (!shouldEnemyDrink(enemy)) return null;
    var hp = Math.min(num(enemy.maxHP), hpAfterDamage(enemy.currentHP, -ceilGame(num(enemy.potionHeal))));
    return { heal: hpAfterDamage(hp, enemy.currentHP),
             facts: { currentHP: hp, potions: num(enemy.potions) - 1, enemyPotionTurnNo: num(enemy.turnNo) } };
}

/* --- Воскрешение жреца ------------------------------------------------- */
/* Врождённое, раз в игровой день, стоит ВЕРЫ (25/50/75/100 — столько же
   процентов здоровья), маны не стоит. Держится на факте: игроку пишется
   день последнего использования. */

/* ══════════════════════════════════════════════════════════════════════
   СПОСОБНОСТИ «РАЗ В ДЕНЬ» — ОДНА ФУНКЦИЯ НА ВСЕХ

   БОЛЯЧКА, ради которой она заведена. Проверки писались как
       num(who.xxxDay) !== num(world.day)
   и на нулевом дне ломались все разом: поля «когда использовал» ещё нет,
   num(undefined) даёт НОЛЬ, а мир стартует с day: 0. Ноль равен нулю —
   значит движок считал способность уже потраченной.

   На деле это значило, что в первых двух боях главы (канализация, до
   первой ночёвки) не работало НИЧЕГО: воин не мог встать Вторым дыханием,
   лучник выстрелить дважды, жрец воскресить, маг помедитировать. Ровно
   там, где это нужнее всего.

   Теперь «никогда не использовал» и «использовал в нулевой день» — разные
   вещи: отсутствие поля проверяется отдельно от его значения.
   ══════════════════════════════════════════════════════════════════════ */
function usedToday(who, field, world) {
    var v = (who || {})[field];
    if (v === undefined || v === null) return false;   /* ни разу не использовал */
    return num(v) === num((world || {}).day);
}

/* То же самое, но НА БОЙ, а не на день. Отметка хранит номер боя, в котором
   способность потратили, и сгорает, как только начался следующий. Так же
   живёт Бадун (hasHangover) — образец один, чтобы «раз в бой» везде
   означало одно и то же. */
function usedThisBattle(who, field, world) {
    var v = (who || {})[field];
    if (v === undefined || v === null) return false;
    return num(v) === num((world || {}).battleNo);
}

/* ══════════════════════════════════════════════════════════════════════
   УРОВЕНЬ НАЁМНИКА

   Считается СРЕДНИЙ по партии на момент призыва — по всем, включая лежащих
   без сознания: наёмник приходит к отряду, а не к тем, кто устоял.

   Раньше уровень брался только с ползунка мастера. Ползунок остался ручным
   перебивом: мало ли нужно, чтобы Спук затащил, или наоборот мастер не
   захочет помогать партии. Но по умолчанию считает движок.

   Наёмники в счёт не идут — иначе призванный вторым равнялся бы на первого,
   и уровень поплыл бы сам собой.
   ══════════════════════════════════════════════════════════════════════ */
/* Есть ли у героя предмет — в СУМКЕ или НАДЕТЫЙ.
   Раньше свежевание искало нож только в инвентаре. Пока нож был квестовым,
   этого хватало. Теперь его можно надеть в левую руку ради сборки
   разбойника — и надетый уходил из сумки в слот. Получалось обидное:
   надел нож, чтобы стать разбойником, и потерял возможность снять трофей. */
function hasItem(player, key) {
    var p = player || {};
    var inv = Array.isArray(p.inv) ? p.inv : [];
    if (inv.indexOf(key) !== -1) return true;
    var slots = p.slots || {};
    for (var s in slots) if (slots[s] === key) return true;
    return false;
}

function mercLevel(players) {
    var list = (players || []).filter(function (p) {
        return p && !p.mercenary && num(p.level) > 0;
    });
    if (!list.length) return 1;
    var sum = list.reduce(function (s, p) { return s + num(p.level); }, 0);
    return Math.max(1, Math.round(sum / list.length));
}

/* Может ли жрец воскресить. level — уровень здоровья в процентах; без него
   спрашиваем «хоть какой-нибудь»: хватает ли Веры на меньший. */
function canRevive(priest, world, level) {
    if (!priest || priest.cls !== 'priest') return false;
    if (usedToday(priest, 'reviveUsedDay', world)) return false;
    var lv = level === undefined ? REVIVE_LEVELS[0] : num(level);
    if (REVIVE_LEVELS.indexOf(lv) < 0) return false;
    return num(priest.power) >= lv;
}
function whyCantRevive(priest, world, level) {
    if (!priest || priest.cls !== 'priest') return 'Воскрешает только жрец';
    if (usedToday(priest, 'reviveUsedDay', world)) return 'Сегодня уже воскрешали';
    var lv = level === undefined ? REVIVE_LEVELS[0] : num(level);
    if (num(priest.power) < lv) return 'Веры не хватает: нужно ' + lv;
    return '';
}
/* Уровни, на которые хватает Веры сейчас, — для кнопок. */
function reviveLevels(priest, world) {
    return REVIVE_LEVELS.filter(function (lv) { return canRevive(priest, world, lv); });
}
function planRevive(target, priest, world, level) {
    var lv = level === undefined ? REVIVE_LEVELS[0] : num(level);
    var hp = Math.max(1, ceilGame(num(target.maxHP) * lv / 100));
    return {
        target: { hp: hp },
        priest: { power: clamp(num((priest || {}).power) - lv, 0, POWER_MAX),
                  reviveUsedDay: num((world || {}).day) },
        level: lv, cost: lv
    };
}

/* Активен ли произвольный эффект из списка фактов. */
function isEffectActive(e, round) {
    if (!e) return false;
    if (e.duration === 'battle' || e.duration === 'while' || e.duration === 'permanent') return true;
    if (e.duration === 'turns') return num(e.turnsLeft)>0;
    if (e.duration === 0) return false;
    var dur = num(e.duration) || 1;
    return num(e.setRound) + dur - 1 >= num(round);
}

/* Число значков в строке ограничивает интерфейс, не список действующих эффектов. */

function deriveEnemyEffects(enemy, world) {
    var round = num(world.round) || 1;
    var buffs = [], debuffs = [];


    /* Присутствие разбойника: у каждой цели свой счёт, и он в ХОДАХ САМОГО
       ВРАГА. Показываем остаток стаков — он же и есть срок. */
    /* Песня барда против врагов (Колкая подъёбочка, бывший Похоронный
       марш) висит и на враге. */
    var esong = songAffects(enemy) ? songEffect(enemy, round, num(world.battleNo)) : null;
    if (esong) (esong.modifiers.atk >= 0 ? buffs : debuffs).push(esong);

    var markedBy = [], markLeft = 0;
    Object.keys(world.players || {}).forEach(function (id) {
        var owner = world.players[id];
        if (!enemyAlive(enemy) || !hunterMarkActive(owner, world, enemy.id)) return;
        markedBy.push(owner.name || id);
        markLeft = Math.max(markLeft, hunterMarkEnd(owner) - round + 1);
    });
    if (markedBy.length) debuffs.push({ id: 'hunterMark', icon: EFFECT_ICONS.hunterMark, counter: markLeft,
        tooltip: 'Метка охотника: ' + markedBy.join(', ') + '. Лучникам отряда +2 к броску атаки из лука по этой цели.' });

    var fl = frostLeft(enemy);
    if (fl > 0) {
        debuffs.push({ id: 'frostbite', icon: EFFECT_ICONS.frostbite, counter: fl,
                       tooltip: 'Обморожение: не двигается до конца своего хода. Может бить рядом или стрелять. Огонь снимает эффект.' });
    }
    var sl = controlLeft(enemy, 'stun'), hl = controlLeft(enemy, 'hamstring'), rl = controlReadyLeft(enemy);
    if (sl > 0) debuffs.push({ id: 'stun', name:'Оглушён', icon:EFFECT_ICONS.stun, counter: sl,
        tooltip: 'Оглушён: пропускает следующий собственный ход и не бросает защиту. Урон не снимает эффект.' });
    if (isDisoriented(enemy)) debuffs.push({ id: 'disorientation', icon:EFFECT_ICONS.disorientation, counter: controlLeft(enemy, 'disorientation'),
        tooltip: 'Дезориентация: пропустит следующий свой ход. Любой последующий полученный урон снимает эффект.' });
    if (hl > 0) debuffs.push({ id: 'hamstring', icon: EFFECT_ICONS.hamstring, counter: hl,
        tooltip: 'Подкошен — Далеко не уйдёшь! Не двигается до конца своего хода. Урон не снимает эффект.' });
    if (enemyAlive(enemy) && rl > 0) buffs.push({ id: 'controlReady', icon: EFFECT_ICONS.ready, counter: rl,
        tooltip: 'Повышенная готовность — Больше не попадусь! Защита от повторного контроля: ' + rl + ' своих хода.' });
    var bl = burnLeft(enemy);
    if (bl > 0 && num(enemy.currentHP) > 0) {
        debuffs.push({ id: 'burn', icon: EFFECT_ICONS.burn, counter: bl,
            tooltip: 'Горение: ' + Math.ceil(num(enemy.burn.damage)) + ' урона в начале своего хода' });
    }
    var fu = furyLeft(enemy);
    if (fu > 0) {
        buffs.push({ id: 'fury', icon: EFFECT_ICONS.fury, counter: fu,
                     tooltip: 'Ярость бандитов: +' + FURY_BONUS + ' к атаке и защите',
                     modifiers: { atk: FURY_BONUS, def: FURY_BONUS } });
    }

    presenceMarks(enemy).forEach(function(mark){
        var left=presenceLeftForMark(enemy,mark), owner=(world.players || {})[mark.by] || {};
        if (!left || !enemyAlive(enemy)) return;
        var spook=owner.companionKey==='spook';
        debuffs.push({id:spook?'spookPresence':'presence',counter:left,ownerId:mark.by,
            icon:spook?'assets/gear/relic/relic_spook.webp':EFFECT_ICONS.presence,
            name:'Присутствие · '+(owner.name || (spook?'Мистер Спук':'Разбойник'))});
    });

    /* «Уже перехвачен» — активен, только пока цель врага та же, на которой
       была попытка. Смена таргета гасит его без единой записи в базу. */
    if (enemyAlive(enemy) && enemy.interceptAttemptRound != null && num(enemy.interceptAttemptRound) === round && enemy.interceptAttemptBattle != null && num(enemy.interceptAttemptBattle) === num(world.battleNo) && enemy.interceptAttemptedForTarget &&
        enemy.interceptAttemptedForTarget === enemy.aggroTargetId) {
        debuffs.push({ id: 'intercepted', icon: EFFECT_ICONS.intercept, tooltip: 'Уже перехвачен' });
    }

    /* Постоянный баф босса — без срока, пока он жив. */
    if(enemy.key==='wild_wolf' && enemyAlive(enemy)){
        var howl=activePackHowl(Object.values(world.enemies||{}),world);
        if(howl&&!howl.suppressed)buffs.push({id:'packHowl',name:'Аура устрашения',kind:'buff',duration:'while',
            icon:EFFECT_ICONS.fear,tooltip:'Аура устрашения: +1 к броску атаки',
            sourceId:howl.sourceId,sourceIds:howl.sourceIds,modifiers:{atk:1}});
    }
    var aura = BOSS_AURAS[enemy.key];
    if(enemyHasPassive(enemy,'king',['rat_king'])) {
        var bonus=Math.max(0,num(enemy.ai?.params?.kingAttackBonus ?? 1));
        aura=Object.assign({},BOSS_AURAS.rat_king,{tooltip:'Король: +'+bonus+' к броску атаки',modifiers:{atk:bonus}});
    } else if(enemy.key==='rat_king') aura=null;
    if (aura) buffs.push(aura);

    (enemy.effects || []).forEach(function (e) {
        if (!isEffectActive(e, round)) return;
        (e.kind === 'buff' ? buffs : debuffs).push(e);
    });

    var bleedEffect=rivenEffect(enemy,world);if(bleedEffect)debuffs.push(bleedEffect);
    return { buffs: buffs, debuffs: debuffs };
}

/* ==========================================================================
   ПОПРАВКА К БРОСКАМ ВРАГА

   Складывает `modifiers` со ВСЕХ его активных эффектов. Сегодня это Клич
   главаря (+2 к атаке и защите), песня барда против врагов — Колкая
   подъёбочка, бывший Похоронный марш (-2 к атаке и защите), и постоянные ауры
   боссов (Король +1 к атаке, Гигант +1 к защите); завтра будет что-то
   ещё, и переписывать вызовы не придётся.

   Почему складывание живёт здесь, а не в дашборде. Раньше deriveEnemyEffects
   честно выдавал modifiers, и их не читал НИКТО: слово modifiers не
   встречалось в дашборде ни разу. Клич главаря ставил факт, рисовал иконку и
   не менял ни одного числа; марш барда - половина классового навыка - не
   менял тоже. Проверка на ярость при этом была зелёной, потому что звала
   движок напрямую, минуя дашборд.

   Значение в единицах БРОСКА: прибавляется к кубику, как и всё прочее.
   Возвращает { atk, def }, врага не мутирует.
   ========================================================================== */

function enemyRollModifier(enemy, world) {
    var eff = deriveEnemyEffects(enemy || {}, world || {});
    var out = { atk: 0, def: 0 };
    eff.buffs.concat(eff.debuffs).forEach(function (e) {
        var m = (e && e.modifiers) || {};
        out.atk += num(m.atk);
        out.def += num(m.def);
    });
    return out;
}

function derivePlayerEffects(player, world) {
    var round = num(world.round) || 1;
    var buffs = [], debuffs = [];
    if (wolfHolding(player,world)) debuffs.push({id:'wolf_grip',kind:'debuff',category:'control',name:'Прижат лютоволком',
        icon:EFFECT_ICONS.deep_wound,duration:'while',tooltip:'Герой прижат. Обычное попадание союзника заманивает волка на следующий прыжок. Приморозка, оглушение и танец освобождают героя сразу.',modifiers:{}});
    if (infectionActive(player,world)) debuffs.push({id:'infected_wound',kind:'debuff',category:'infection',
        name:'Гнойная рана',icon:EFFECT_ICONS.infected_wound,duration:'turns',counter:num(player.infectedWound.left),
        tooltip:'Гнойная рана: −1 HP в начале собственного хода. Рану снимают Исцеляющий луч и Царский подхил. Если рану не вылечить, после её окончания или в конце боя будет одна проверка болезни.',modifiers:{}});
    if (sicknessActive(player,world)) {
        var penalty = ceilGame(num(player.normalMaxHP) * 0.1), days = num(player.sickness.untilDay)-num(world.day);
        debuffs.push({id:'sickness',kind:'debuff',category:'disease',name:'Болезнь',icon:EFFECT_ICONS.sickness,duration:'days',counter:days,
            tooltip:'Болезнь: максимум HP −10%' + (penalty ? ' (−'+penalty+' HP)' : '')
                + '. Лечение ограничено сниженным максимумом. Сон и обычное лечение не снимают болезнь.',modifiers:{}});
    }
    if (deepWoundActive(player, world)) debuffs.push({ id:'deep_wound', kind:'debuff', category:'physical',
        name:'Глубокая рана', icon:EFFECT_ICONS.deep_wound, duration:'turns', counter:num(player.deepWound.left),
        tooltip:'Глубокая рана: −1 HP в начале собственного хода. Снимается успешным магическим лечением HP или лечебным зельем; Второе дыхание её не снимает.', modifiers:{} });

    /* Песня барда. Своим она в бафы, врагам в дебафы — знак поправки уже
       заложен в самой песне, разбираться тут не нужно. Гаснет сама по
       номеру раунда: снимать нечего, значит нечего и забыть снять. */
    var passive=classPassive(player);
    if(passive)buffs.push(passive);
    var bleedEffect=rivenEffect(player,world);if(bleedEffect)debuffs.push(bleedEffect);
    var background=inspiringProtection(world);
    if(background.active){
        buffs.push({id:'inspiring_riff',kind:'buff',name:'Бодрящий фон',icon:SONGS.inspiring_riff.icon,counter:background.counter,
            tooltip:'Бодрящий фон: защита от контроля '+background.chance+'%; бессрочные дебаффы подавлены',modifiers:{}});
    }
    debuffs=debuffs.concat(fieldAuras(Object.values(world.enemies||{}),world));
    var fortuneCount = fortuneCharges(player, world).length;
    if (fortuneCount) buffs.push({ id: 'fortune', name: 'Госпожа Удача', kind: 'buff', counter: fortuneCount,
        tooltip: 'Госпожа Удача: ' + fortuneCount + ' заряд(а). Следующую выбранную атаку или лечение с броском можно перебросить один раз; второй результат обязателен. Ответные удары и защита заряд сохраняют.', modifiers:{} });
    var song = songEffect(player, round, num(world.battleNo));
    if (song) (song.modifiers.atk >= 0 ? buffs : debuffs).push(song);

    /* МОЛИТВА — ЗНАЧКОМ. Раньше она работала, но не показывалась вовсе:
       игрок и Ведущий видели лишь выросшие числа, не понимая откуда. Цифра на
       значке — сколько раундов ещё держится. Числа прибавки берём из того же
       правила, что считает её в бою. */
    Object.values(activePrayers(player,world)).forEach(function(мол){
        var пр=PRAYERS[мол.id],pct=мол.self===false?10:15;
        buffs.push({id:мол.id,kind:'buff',icon:EFFECT_ICONS[мол.id],counter:мол.left,
            tooltip:пр.name+': +'+pct+'% '+(мол.id==='god_protection'?'силы; +'+(мол.self===false?1:2)+' к защите':'интеллекта')+' · ещё '+мол.left+' р. Временный запас снимается при окончании.',modifiers:{}});
    });

    /* Один значок обороны для всех экранов; counter — оставшиеся срабатывания. */
    if (shieldActive({ shieldRound: num(player.shieldRound),
                       shieldUsedRound: num(player.shieldUsedRound), shieldCharges: player.shieldCharges,
                       shieldBattleNo: player.shieldBattleNo, battleNo: world.battleNo,
                       round: round })) {
        buffs.push({
            id: 'shield', kind: 'buff', duration: 'battle', counter: shieldChargesLeft(player),
            name: 'Глухая оборона', icon: EFFECT_ICONS.shield,
            tooltip: 'Глухая оборона: +' + shieldDefBonus(player) + ' к броску защиты · осталось ' + shieldChargesLeft(player) + ' из 4 защит. Атака завершает стойку и запускает откат; дополнительные действия доступны.',
            modifiers: { def: shieldDefBonus(player) }
        });
    }

    /* Видимость, роль и анимация используют одни и те же живые цели/контакты. */
    if (rogueHidden(player,world)) buffs.push({ id:'stealth', icon:EFFECT_ICONS.stealth, tooltip:'Скрытность' });

    /* Окружение: четверо БЛИЖНИХ и больше — минус к броску ЗАЩИТЫ (решение
       автора 26.09.2026: бьют со всех сторон). Дальние в счёт не идут — они
       стоят в стороне. Сам минус кладёт defenseModifier: защита считается
       там, а не слоями броска; здесь — иконка и подпись. */
    if (isSurrounded(player.id, world.enemies)) {
        debuffs.push({
            id: 'surrounded', kind: 'debuff', duration: 'while',
            icon: EFFECT_ICONS.surrounded, tooltip: 'Окружён: −1 к защите',
            modifiers: { def: SURROUND_DEF }
        });
    }

    /* «Уже перехвачен» — зеркало врагового (раздел 6, случай А). Игрок прорвался
       к дальнему врагу, повторно его на этом пути не перехватывают. Активен, пока
       цель та же: сменил цель — дебаф погас сам, снимать нечего. */
    if (player.interceptAttemptedForTarget &&
        player.interceptAttemptedForTarget === player.targetId) {
        debuffs.push({ id: 'intercepted', icon: EFFECT_ICONS.intercept, tooltip: 'Уже перехвачен' });
    }

    (player.effects || []).concat(deriveDrunkEffects(player, world)).forEach(function (e) {
        // Class passives are derived from current level and equipment, including for imported saves.
        if (e && Object.prototype.hasOwnProperty.call(CLASS_PASSIVES,e.id)) return;
        if (!isEffectActive(e, round)) return;
        (e.kind === 'buff' ? buffs : debuffs).push(e);
    });

    debuffs=debuffs.map(function(e){return suppressInspiringEffect(e,world);});
    CONTROL_KEYS.forEach(function(k){var left=controlLeft(player,k);if(left>0)debuffs.push({id:k,kind:'debuff',icon:EFFECT_ICONS[k]||'',counter:left,tooltip:({stun:'Оглушён: пропускает следующий собственный ход, не бросает защиту. Урон не снимает эффект.',frostbite:'Обморожение: не может перемещаться; огонь снимает эффект.',hamstring:'Подкошен: не может перемещаться; урон не снимает эффект.',disorientation:'Дезориентация: пропустит свой ход; последующий урон снимает эффект.'})[k]||k});});
    return { buffs: buffs, debuffs: debuffs };
}

/* ══════════════════════════════════════════════════════════════════════
   ДОПОЛНИТЕЛЬНОЕ ДЕЙСТВИЕ

   Одно на раунд, и оно ОБЩЕЕ: зелье, передача вещи, переодевание в бою —
   всё делит один слот. Выпил — передать уже нельзя, передал — выпить
   нельзя. Алкоголь по-прежнему бесплатный: его пьют по ходу дела.

   ПРОПУСКА УДАРА ПОСЛЕ ДОП ДЕЙСТВИЯ БОЛЬШЕ НЕТ (решение автора 28.09.2026:
   «нигде такого нет, не будем выдумывать»). Раньше первый удар после хода
   героя, потратившего доп действие, проходил без защиты. Теперь доп
   действие стоит только слота на раунд, защищается герой всегда.

   ВСЁ СЧИТАЕТСЯ ОТ НОМЕРА РАУНДА, а не флагами. Со сменой раунда слот
   освобождается сам: номер просто перестаёт совпадать.
   ══════════════════════════════════════════════════════════════════════ */

var SKIPS_AFTER_EXTRA = 0;         /* пропуска удара нет — решение автора 28.09.2026 */

/* Доступно ли доп действие прямо сейчас. Это же читает жёлтая точка на
   карточке героя — в клиенте и на стриме. */
/* An explicit peaceful world has no action slots. Unknown worlds retain the
   combat semantics used by simulation adapters and old saves. */
function inCombat(world) { return (world || {}).battleOpen !== false || !!((world || {}).queue || []).length; }
function cooldownNow(world) { return Number.isFinite(world?.now) ? world.now : Date.now(); }
function cooldownFacts(before,next,world,at) {
    next=next || {};world=world || {};at=Number.isFinite(at)?at:cooldownNow(world);
    var old=before || {},out=Object.assign({},next),clocks=Object.assign({},next.cooldowns),combat=inCombat(world);
    var specs={doubleShot:DOUBLE_SHOT_COOLDOWN,hunterMark:HUNTER_MARK_COOLDOWN,sneakHit:SNEAK_HIT_COOLDOWN,hamstring:HAMSTRING_COOLDOWN,shield:SHIELD_COOLDOWN+1};
    Object.keys(specs).forEach(function(key){
        var field=key==='shield'?'shieldUsedRound':key+'Round',battleField=key==='shield'?'shieldBattleNo':key+'Battle';
        var changed=num(next[field])!==num(old[field]) || num(next[battleField])!==num(old[battleField]) || num(next[key+'UseAt'])!==num(old[key+'UseAt']);
        if(changed && num(next[field])>0)clocks[key]={battle:num(world.battleNo),round:num(next[field]),duration:specs[key],mode:combat?'battle':'peace',until:combat?0:at+specs[key]*1000};
        else if(changed && !num(next[field]))delete clocks[key];
        else if(!combat && num(next[field])>0 && (!clocks[key] || clocks[key].mode==='battle')){
            var left=num(next[battleField])===num(world.battleNo)?Math.max(0,num(next[field])+specs[key]-(num(world.round)||1)):0;
            clocks[key]={battle:num(world.battleNo),round:num(next[field]),duration:specs[key],mode:'peace',until:at+left*1000};
        }
    });
    if(Object.keys(clocks).length || next.cooldowns)out.cooldowns=clocks;
    return out;
}
function hasExtraAction(player, world) {
    if(!inCombat(world))return true;
    return num((player || {}).extraActionRound) !== (num((world || {}).round) || 1);
}

/* Почему нельзя. Молчит, когда можно. */
function whyNoExtraAction(player, world) {
    return hasExtraAction(player, world)
        ? '' : 'Дополнительное действие в этом раунде уже потрачено';
}

/* Факты для записи: доп действие потрачено в этом раунде. `defAfterExtra`
   остался от снятого правила пропуска удара — пишется нулём, ни на что не
   влияет. */
function planExtraAction(world) {
    return { extraActionRound: inCombat(world) ? num((world || {}).round) || 1 : 0, defAfterExtra: 0 };
}

/* Дополнительное действие не отнимает защиту. Оглушение не позволяет
   бросать защиту; бросок самой атаки по такой цели остаётся обычным. */
function canDefend(player, world) {
    var p=player || {},w=world || {};
    return !wolfHolding(p,w) && !isStunned(p) && !(p.effects || []).some(function(e){return e.id==='stun'
        && isEffectActive(e,num(w.round)) && !suppressInspiringEffect(e,w).suppressed;});
}
/* Побочные эффекты именно этого удара. Уклонение и парирование сохраняют
   возможность раны/яда, но предотвращают ударное оглушение. */
function attackEffectAllowed(defense,kind,hit,source) {
    var d=defense || {};
    if(hit!==false && d.passiveBlock && source==='magic')return !d.blockedBeforePassive;
    if(hit===false || num(d.damageTaken)<=0 || d.outcome==='block')return false;
    return kind!=='stun' || ['parry','dodge'].indexOf(d.outcome)<0;
}
var HEAD_STUN_CHANCE=.10;
function weaponStunFacts(actor, enemy, defense, spell, hitId, targetId, roll, equipped) {
    var weapon = equipped || globalItems()[passiveHands(actor).mainhand];
    if (!weapon || !weapon.stunChance || spell || !hitId || !enemyAlive(enemy)
        || !attackEffectAllowed(defense, 'stun', true)) return null;
    // The same hit on the same target keeps its roll through database retries.
    var chanceRoll = roll == null ? passiveRoll('weapon-stun:' + hitId + ':' + targetId) : roll;
    if (!(chanceRoll >= 0 && chanceRoll < weapon.stunChance / 100)) return null;
    return applyStun(enemy, 1, true);
}
function planHeadStun(p) {
    var o=p || {},e=o.enemy || {},d=o.defense || {},hero=o.player || {};
    if(!enemyHasPassive(e,'head_stun',['bandit_leader']) || !o.hit || !o.eventId || num(hero.hp)<=0
        || !(o.roll>=0 && o.roll<1) || o.roll>=HEAD_STUN_CHANCE)return null;
    var reason=({block:'Оглушение заблокировано',parry:'Оглушение парировано',dodge:'Оглушение предотвращено уклонением'})[d.outcome];
    if(reason)return {applied:false,reason:reason,facts:{}};
    if(!attackEffectAllowed(d,'stun',true))return null;
    var control=planHeroControl(hero,o.world || {},'stun',1,o.eventId,o.protectionRoll);
    if(!control)return null;
    // Перехват может оглушить во время уже идущего хода жертвы. Его
    // завершение не должно съесть оглушение следующего собственного хода.
    var head=((o.world || {}).queue || [])[0];
    if(!control.blocked && head?.type==='player' && head.id===(o.playerId || hero.id)){
        control.facts.stun.setTurn++;control.facts.stun.untilTurn++;
    }
    return {applied:!control.blocked,reason:control.blocked?'Оглушение предотвращено: Бодрящий фон':'Оглушён — следующий собственный ход будет пропущен',facts:control.facts};
}
function heroDamageControlFacts(player,damage,damageType) {
    var p=player || {},facts={};
    if(num(damage)>0){
        if(isDisoriented(p))facts.disorientation=null;
        if(damageType==='fire' && isFrozen(p))facts.frostbite=null;
    }
    return facts;
}

/* Сколько ударов будет пропущено без защиты — ни одного. */
function skipsLeft(player, world) {
    return 0;
}

/* Виден ли игрок как цель для врагов (скрытный разбойник вне таргетов — нет). */
function rogueHidden(player, world) {
    var p=player || {},w=world || {};
    // Полный узел героя проверяем по оружию; вычисленные адаптеры без слотов
    // могут передать isRogue, но сохранённый флаг не перебивает реальные руки.
    var equipped=p.slots || p.mainhand!==undefined || p.offhand!==undefined;
    if (!(equipped ? isRogue(p) : p.isRogue===true)) return false;
    return !Object.values(w.enemies || {}).some(function(e){
        return enemyAlive(e) && (e.aggroTargetId===p.id || heroInMeleeWith(e,p.id));
    });
}
function isTargetable(player, world) { return !wolfHolding(player,world) && !rogueHidden(player,world); }

/* ==========================================================================
   8.5 ПЬЯНСТВО И БАДУН  (mechanics-planned, п.3)

   Ступень хранится ФАКТОМ: player.drunk = 0..5 (0/20/40/60/80/100%).
   Сам эффект не хранится — считается из ступени, поэтому «залипнуть» не может.

   Бадун — отдельный дебаф, не остаточное опьянение. Ставится, если лёг спать
   на 60% и выше (бард — на 80% и выше, см. hangoverThreshold). Не
   стакается: он один. Висит на ПЕРВЫЙ бой нового дня и снимается его
   концом — или раньше, первой выпитой бутылкой (drinkClearsHangover).

   Держится тоже на факте: игроку пишется номер боя, на котором Бадун
   поставлен (hangoverAfterBattle), а в мире растёт счётчик world.battleNo.
   Совпали — Бадун активен. Бой кончился, счётчик вырос — погас сам.
   Снимать нечего, значит нечего и забыть снять.
   ========================================================================== */

var DRUNK_MAX = 5;
/* С КАКОЙ СТУПЕНИ УТРОМ БАДУН. У всех — с 60%, у барда — с 80%: он пьёт по
   ремеслу и держится крепче. Решение автора. */
var HANGOVER_FROM_STEP      = 3;     /* лёг на 60%+ — утром Бадун */
var HANGOVER_FROM_STEP_BARD = 4;     /* бард — с 80% */
function hangoverThreshold(player) {
    return (player || {}).cls === 'bard' ? HANGOVER_FROM_STEP_BARD : HANGOVER_FROM_STEP;
}

/* Ступени: штраф к броску (атака И защита), насколько ниже порог крита,
   прибавка к силе крита, шанс попасть в союзника. Таблица из гайда. */
/* ПЕРВАЯ ступень порог крита НЕ двигает — она даёт только силу удара.
   Крит начинает приближаться с 40%: 19 → 18 → 16 → 14 → 12. */
var DRUNK_STEPS = [
    { pct: 0,   atk: 0,  critChance: 0, critPower: 0,    ally: 0    },
    { pct: 20,  atk: 0,  critChance: 0, critPower: 0.10, ally: 0    },
    { pct: 40,  atk: 0,  critChance: 1, critPower: 0.20, ally: 0    },
    { pct: 60,  atk: -1, critChance: 3, critPower: 0.75, ally: 0.02 },
    { pct: 80,  atk: -2, critChance: 5, critPower: 1.25, ally: 0.05 },
    { pct: 100, atk: -3, critChance: 7, critPower: 2.00, ally: 0.15 }
];

function drunkStep(player) {
    var s = Math.floor(num((player || {}).drunk));
    return s < 0 ? 0 : (s > DRUNK_MAX ? DRUNK_MAX : s);
}
function drunkPercent(player) { return DRUNK_STEPS[drunkStep(player)].pct; }

/* Бадун активен, пока номер боя не сменился. */
function hasHangover(player, world) {
    var mark = (player || {}).hangoverAfterBattle;
    if (mark === null || mark === undefined) return false;
    return num(mark) === num((world || {}).battleNo);
}

/* Готовые эффекты в том же виде, что и записанные в player.effects:
   их складывает слой 4, отдельных формул нигде не появляется. */
function deriveDrunkEffects(player, world) {
    var out = [];
    var st = drunkStep(player);
    if (st > 0) {
        var d = DRUNK_STEPS[st];
        out.push({
            id: 'drunk', kind: 'debuff', duration: 'battle', hidden: false,
            name: 'Опьянение', icon: EFFECT_ICONS.drunk, stage: st,
            tooltip: 'Опьянение ' + d.pct + '%',
            modifiers: { atk: d.atk, def: d.atk, critChance: d.critChance, critPower: d.critPower }
        });
    }
    if (player && player.haulFatigue) {
        out.push({id:'haulFatigue',kind:'debuff',duration:'sleep',name:'Усталость',icon:EFFECT_ICONS.hangover,
            tooltip:'После подъёма из колодца. −1 к атаке и защите до сна.',modifiers:{atk:-1,def:-1}});
    }
    if (hasHangover(player, world)) {
        out.push({
            id: 'hangover', kind: 'debuff', duration: 'battle',
            name: 'Бадун', icon: EFFECT_ICONS.hangover,
            tooltip: 'Бадун',
            modifiers: { atk: -1, def: -1 }
        });
    }
    return out;
}

/* Поправка к броску ЗАЩИТЫ. Отдельной функцией, потому что защита считается
   не через слои, а порогами — передавать надо готовым числом. */
function defenseParts(player, world) {
    var p=player||{}, w=world||{}, out=[];
    function add(label,value) { if(num(value))out.push({label:label,value:num(value)}); }
    add('Снаряжение и Стойкость',p.def);
    deriveDrunkEffects(p,w).forEach(function(e){add(e.name||e.tooltip||e.id,(e.modifiers||{}).def);});
    fieldAuras(Object.values(w.enemies||{}),w).forEach(function(e){add(e.name||e.tooltip||e.id,(e.modifiers||{}).def);});
    add('Божья защита',prayerBonus(p,w,0,0).def);
    var song=songEffect(p,num(w.round)||1,num(w.battleNo));
    if(song)add('Песня',song.modifiers.def);
    if(p.id && isSurrounded(p.id,w.enemies) && !inspiringProtection(w).active)add('Окружение',SURROUND_DEF);
    if(shieldActive(Object.assign({},p,{battleNo:w.battleNo})))add('Глухая оборона',shieldDefBonus(p));
    return out;
}
function defenseModifier(player, world) {
    return defenseParts(player,world).reduce(function(sum,p){return sum+p.value;},0);
}

/* Шанс попасть в своего.

   БАРД ЧИТАЕТ ЛЕСТНИЦУ СО СДВИГОМ НА СТУПЕНЬ, а не имеет своей таблицы.
   Он привычный: пьёт по работе, и пьяным машет аккуратнее прочих.

   Раньше здесь стоял только обнулённый низ: до 80% бард не задевал никого,
   а на 80% и 100% брал ОБЩИЕ числа — 5% и 15%. Автор назвал для него 2% и
   5%, и это ровно общая лестница ступенью ниже: на 60% там 2%, на 80% — 5%.

   Поэтому таблицы у барда нет — есть сдвиг. Своя таблица разошлась бы с
   общей при первой же правке: поправят 15% у всех, а у барда останется
   старое, и заметить это можно будет только за столом. */
function allyHitChance(player) {
    var st = drunkStep(player);
    if ((player || {}).cls === 'bard') st = Math.max(0, st - 1);
    return DRUNK_STEPS[st].ally;
}
function rollsIntoAlly(player, rng) {
    var c = allyHitChance(player);
    return c > 0 && rng() < c;
}

/* Переходы. Возвращают ФАКТЫ для записи, ничего не мутируют. */
function drunkAfterBattle(player) {
    return { drunk: Math.max(0, drunkStep(player) - 1) };
}
function drunkAfterSleep(player, world) {
    var st = drunkStep(player);
    return {
        drunk: 0,
        hangoverAfterBattle: st >= hangoverThreshold(player) ? num((world || {}).battleNo) : null
    };
}
/* ══════════════════════════════════════════════════════════════════════
   КАЖДЫЙ БОЙ НАЧИНАЕТСЯ С НУЛЯ — правило автора.

   Все бафы и дебафы обнуляются. Исключение ОДНО — Бадун: он висит на первый
   бой нового дня и снимается его концом (или первой выпитой бутылкой).

   Раньше каждый путь конца боя чистил своё, и чистил не всё: песня, щит и
   молитва оживали в следующей драке, потому что держались на номере раунда,
   а раунды в каждом бою идут с единицы.

   Список живёт ЗДЕСЬ, одним местом. Значения — нейтральные, а не null: база
   не хранит null, и стёртое поле телефон прочитал бы как «не пришло» и
   оставил бы у себя старое.

   НЕ ТРОГАЕМ: здоровье, ману, золото, опыт, сумку, снаряжение, Веру и
   Аркану, Настроение барда, опьянение (на ступень его роняет начало боя —
   drunkAfterBattle, до нуля снимает сон), дневные отметки навыков и сам
   Бадун. Ярость на старте боя считает своё правило. */
var BATTLE_RESET = {
    song: false, prayer: false, prayers:false, effects: false,
    deepWound:false, woundHitReceipt:false, woundTickReceipt:false,
    rivenWound:null,rivenTickReceipt:null,passiveChecks:null,tactical:null,
    infectedWound:false, infectionUsedBattle:-1, infectionHitReceipt:false, infectionEndReceipt:false,
    wolfGrip:false,inspiringSong:false,inspiringUsedBattle:-1,stun:false,frostbite:false,hamstring:false,disorientation:false,
    fortuneCharges: false, fortuneGrant: false, pendingFortuneAttack: false,
    shieldRound: 0, shieldUsedRound: 0, shieldBattleNo: 0, shieldCharges: 0,
    extraActionRound: 0, defAfterExtra: 0, mainActionRound: 0,
    shotsLeft: 0, sneakNextHit: false,
    doubleShotBattle: -1, doubleShotRound: 0, pendingDoubleShot: false, pendingRollReceipt:false,
    hunterMark: false, hunterMarkBattle: -1, hunterMarkRound: 0,
    safeRetreatBattle: -1, pendingRetreat: false,
    sneakHitBattle: -1, sneakHitRound: 0,
    hamstringBattle: -1, hamstringRound: 0, hamstringRollId: '',
    targetId: '', interceptAttemptedForTarget: '',
    pendingDefense: false, pendingIntercept: false,
    pendingBreakawayAttack: false, breakawayResult: false
};
function battleResetFacts() {
    var o = {};
    Object.keys(BATTLE_RESET).forEach(function (k) { o[k] = BATTLE_RESET[k]; });
    return o;
}

/* Между боями: доля НЕДОСТАЮЩИХ ресурсов, округление вверх.
   Нулевые HP не поднимаем. Потолки передаются без закончившихся бафов. */
function battleRecoveryRate(completed) {
    return num(completed) === 1 ? 0.5 : num(completed) === 2 ? 0.25 : 0;
}
function planBattleRecovery(player, vitals, rate) {
    var p = player || {}, v = vitals || {};
    var hp = Math.max(0, Math.min(num(p.hp), num(v.maxHP)));
    var mp = Math.max(0, Math.min(num(p.mp), num(v.maxMP)));
    var share = rate === 0.5 || rate === 0.25 ? rate : 0;
    return { hp: hp > 0 ? hp + ceilGame((num(v.maxHP) - hp) * share) : 0,
             mp: hp > 0 ? mp + ceilGame((num(v.maxMP) - mp) * share) : mp };
}
function planGroupEscape(player) {
    var p = player || {}, hp = Math.max(0, num(p.hp)), facts = {};
    if (hp <= 0) return facts;
    facts.hp = Math.max(1, hp - ceilGame(hp * 0.2));
    if (p.cls === 'bard') facts.resource = num(p.resource) > 0 ? Math.max(1, num(p.resource) - 10) : 0;
    return facts;
}

/* Снять Бадун досрочно. ПЕРВАЯ ВЫПИТАЯ БУТЫЛКА снимает его у любого героя —
   в бою, до боя и вне боя (решение автора 29.09.2026). */
function clearHangover() { return { hangoverAfterBattle: null }; }
function drinkClearsHangover(player, world, item) {
    return !!(item && item.effect === 'booze' && hasHangover(player, world));
}

/* ==========================================================================
   8.7 ОБЩАК И БАНК

   Общак — касса партии. Личные кошельки остаются: скидываются в общак
   добровольно, тратит из него только мастер.

   Банк: 14% в НЕДЕЛЮ (решение автора 26.09.2026, было 7%) на КАЖДЫЙ счёт —
   общий и личные. Начисляются ЦЕЛЫМИ неделями — неполная не считается
   вовсе. Положил в понедельник, снял в субботу — получил ноль. Считается из фактов —
   сколько лежит и с какого дня, — а не хранится «сколько накапало»:
   иначе число пришлось бы кому-то не забыть обновить.

   НЕДЕЛЯ СЧИТАЕТСЯ С НАЧАЛА (решение автора 26.09.2026). Процент за неделю
   — с того, что лежало на её начало (weekBase). Доложил посреди недели —
   докладка приносит со следующей: положил 10, на пятый день ещё 10 — за
   эту неделю процент с 10, за следующую с 20. Доложил в первый день
   недели — это и есть начало, работает сразу. Снял — неделя начинается
   заново с остатка, со дня снятия.
   ========================================================================== */

var BANK_RATE_PER_WEEK = 0.14;
var BANK_WEEK_DAYS     = 7;

/* Сколько целых недель пролежало. Неполная неделя не считается. */
function bankWeeksPassed(sinceDay, today) {
    var d = num(today) - num(sinceDay);
    if (d < 0) d = 0;
    return Math.floor(d / BANK_WEEK_DAYS);
}

/* Сколько лежало на начало недели. У старых счетов поля нет — у них
   работают все деньги, как было. Больше, чем на счёте, не бывает. */
function bankWeekBase(acc) {
    var a = acc || {};
    var b = (a.weekBase === undefined || a.weekBase === null) ? num(a.bank) : num(a.weekBase);
    return Math.max(0, Math.min(b, num(a.bank)));
}

/* Сколько процентов накапало на вклад к этому дню. Округление ВНИЗ:
   банк не выдаёт долей монеты. base — сколько лежало на начало первой
   недели; не задан — работает всё. Со второй недели работает всё. */
function bankEarnings(amount, sinceDay, today, base) {
    const weeks = bankWeeksPassed(sinceDay,today);
    let total = num(amount), last = null;
    let eligible = base == null ? total : Math.max(0,Math.min(num(base),total));
    for (let week=1; week<=weeks && total>0; week++) {
        const interest = ceilGame(eligible * BANK_RATE_PER_WEEK);
        if (interest>0) last = {day:num(sinceDay)+week*BANK_WEEK_DAYS, amount:interest};
        total += interest;
        eligible = total;
    }
    return {gain:total-num(amount),last};
}
function bankInterest(amount, sinceDay, today, base) {
    return bankEarnings(amount,sinceDay,today,base).gain;
}

/* Счёт на сегодня: проценты за целые недели, метка на начало текущей
   недели, и сколько лежит на её начало. Всегда отдаёт состояние — нужно
   перед вкладом и снятием, иначе докладка попала бы в прошлые недели. */
function bankRoll(acc, today) {
    var a = acc || {};
    var weeks = bankWeeksPassed(a.bankDay, today);
    var base = bankWeekBase(a);
    var result = bankEarnings(a.bank,a.bankDay,today,base);
    var gain = result.gain, bank = num(a.bank)+gain;
    // Credits are at least one week apart, even when a withdrawal resets bankDay.
    var posted = result.last || a.lastInterest;
    var facts = {};
    if (a.openingBalance != null) facts.openingBalance = num(a.openingBalance);
    else if (a.bank == null && !num(a.earned)) facts.openingBalance = 0;
    if (posted) facts.lastInterest = posted;
    facts.statsSince = a.statsSince == null ? num(today) : num(a.statsSince);
    return {
        ...facts, bank: bank,
        earned: num(a.earned) + gain,
        /* Двигаем метку на целые недели, остаток дня не теряется. */
        bankDay: num(a.bankDay) + weeks * BANK_WEEK_DAYS,
        weekBase: weeks >= 1 ? bank : base
    };
}

/* Факты для записи после начисления. Вернёт null, если писать нечего:
   неделя не прошла, счёт пуст, или не накапало и на начало новой недели
   лежит то же самое. */
function bankAccrue(vault, today) {
    vault = vault || {};
    if (bankWeeksPassed(vault.bankDay, today) < 1 || num(vault.bank) <= 0) return null;
    var f = bankRoll(vault, today);
    if (f.bank === num(vault.bank) && f.weekBase === bankWeekBase(vault)) return null;
    return f;
}

/* ВКЛАД И СНЯТИЕ — решение автора 26.09.2026.

   Счета два вида: ОБЩИЙ (лежит при общаке: vault.bank) и ЛИЧНЫЕ у каждого
   героя. Счёт — { bank, bankDay, earned }, одна форма на оба, поэтому и
   правило одно. Сначала начисляются проценты за целые недели, потом
   операция. Пустой счёт начинает отсчёт недель с сегодняшнего дня.

   Класть и снимать — только пока у Ведущего открыт банк (whyCantBank).
   Кто что может, решает экран: на общий игрок кладёт только своё, а
   общак ↔ банк двигает только банкир — Ведущий. */
function bankDeposit(acc, amount, today) {
    var x = Math.floor(num(amount));
    if (x <= 0) return null;
    var f = bankRoll(acc, today);
    /* Пустой счёт: неделя начинается со вклада, и работает весь вклад. */
    if (f.bank <= 0) return { ...f, bank: x, earned: f.earned, bankDay: num(today), weekBase: x };
    /* Неделя началась сегодня — докладка тоже «на начало». Иначе ждёт
       следующей недели. */
    return { ...f, bank: f.bank + x, earned: f.earned, bankDay: f.bankDay,
             weekBase: f.weekBase + (f.bankDay === num(today) ? x : 0) };
}
function bankWithdraw(acc, amount, today) {
    var x = Math.floor(num(amount));
    if (x <= 0) return null;
    var f = bankRoll(acc, today);
    if (x > f.bank) return null;
    /* Снял — неделя начинается заново, с остатка и со дня снятия. */
    return { ...f, bank: f.bank - x, earned: f.earned, bankDay: num(today), weekBase: f.bank - x };
}
function bankStatement(a, today) {
    if (!a) return null;
    var last = a.lastInterest;
    var age = last ? num(today) - num(last.day) : null;
    var known = !num(a.earned) || (a.bankDay != null && num(today)-num(a.bankDay)>=BANK_WEEK_DAYS)
        || (a.statsSince != null && num(today)-num(a.statsSince)>=BANK_WEEK_DAYS);
    return {opening:a.openingBalance == null ? null : num(a.openingBalance),
        earned:num(a.earned), week:last && age>=0 ? (age<BANK_WEEK_DAYS ? num(last.amount) : 0) : (known ? 0 : null)};
}
/* A loan belongs to a player id, independent of the optional deposit account.
   No wall clock or network effects here. A retry computes the same state. */
function loanTerms(record,today){
    const a=record||{},principal=num(a.principal),start=num(a.start),limit=[10,20,40].includes(a.limit)?a.limit:10;
    const early=start+BANK_WEEK_DAYS,due=start+2*BANK_WEEK_DAYS;
    const price=days=> (principal||limit)+bankInterest(principal||limit,0,days);
    return {principal,limit,early,due,first:price(BANK_WEEK_DAYS),last:price(2*BANK_WEEK_DAYS),
        payable:!!principal&&today>=early&&today<due&&a.balance==null,
        remaining:a.balance!=null?num(a.balance):today>=due?price(2*BANK_WEEK_DAYS):price(BANK_WEEK_DAYS)};
}
function loanAction(room,id,op){
    const p=room?.players?.[id],w=room?.world,v=w?.vault||{},a=v.loans?.[id]||{};
    const day=num(w?.day),t=loanTerms(a,day),take=op.kind==='take',amount=take?t.limit:t.first;
    if(!p||p.mercenary||!w)return {why:'Герой не найден'};
    if(a.receipt===op.id)return {why:'Операция уже проведена'};
    if(whyCantBank(room.battle?.bank)||room.battle.bank.visitId!==op.visit)return {why:'Банк закрыт'};
    if(p.moneyTransfer||p.nightLock||p.itemTransfer||v.accounts?.[id]?.gmTransfer)return {why:'Завершите текущую операцию'};
    if(day!==op.day||amount!==op.amount||(!take&&op.kind!=='pay'))return {why:'Условия изменились. Откройте банк ещё раз.'};
    if(take&&t.principal)return {why:'Сначала погасите прежний кредит'};
    if(!take&&!t.payable)return {why:'Досрочное погашение доступно с седьмого дня'};
    if(!take&&num(p.gold)<amount)return {why:'В кошельке не хватает золота'};
    const next=take?{limit:t.limit,principal:amount,start:day,receipt:op.id,name:p.name||id}:
        {limit:Math.min(40,t.limit*2),receipt:op.id,closed:day};
    const wallet=num(p.gold)+(take?amount:-amount);
    if(!Number.isSafeInteger(wallet)||wallet<0)return {why:'Некорректная сумма'};
    const vault={...v,loans:{...v.loans,[id]:next},moneyRevision:op.id};
    return {room:{...room,world:{...w,vault},players:{...room.players,[id]:{...p,gold:wallet,battleVitalsId:op.id,goldTransferId:op.id}}}};
}
function collectLoans(room,revision,at){
    const w=room?.world,source=w?.vault;
    if(!source?.loans)return;
    const day=num(w.day),players={...room.players};
    const v={...source,accounts:{...source.accounts},loans:{...source.loans}};
    const bills=[],cashPeople=Object.keys(players).filter(id=>players[id]&&!players[id].mercenary).sort();
    if(cashPeople.some(id=>players[id].moneyTransfer||players[id].nightLock||v.accounts[id]?.gmTransfer))return;
    for(const id of Object.keys(v.loans).sort((x,y)=>num(v.loans[x].start)-num(v.loans[y].start)||x.localeCompare(y))){
        const a=v.loans[id],t=loanTerms(a,day);
        if(!t.principal||(day<t.due&&a.balance==null))continue;
        let left=t.remaining;
        function debitBank(account){
            if(!account||!left)return;
            const n=Math.min(left,bankRoll(account,day).bank);if(n<=0)return;
            Object.assign(account,bankWithdraw(account,n,day));left-=n;
        }
        if(v.accounts[id]){v.accounts[id]={...v.accounts[id]};debitBank(v.accounts[id]);}
        debitBank(v);
        const bankPaid=t.remaining-left;
        function wallet(pid,max){
            const p=players[pid],n=Math.min(max,Math.max(0,num(p?.gold)));
            if(!n)return;
            players[pid]={...p,gold:num(p.gold)-n,battleVitalsId:revision,goldTransferId:revision};left-=n;
        }
        wallet(id,left);
        const cash=Math.min(left,Math.max(0,num(v.gold)));
        if(cash){v.gold=num(v.gold)-cash;left-=cash;}
        // Deal one coin per wallet per pass. Debt is capped at 53.
        const others=cashPeople.filter(k=>k!==id);
        while(left){
            const before=left;
            for(const k of others)if(left)wallet(k,1);
            if(left===before)break;
        }
        if(left===t.remaining&&a.balance!=null)continue;
        const collectorPaid=t.remaining-left-bankPaid;
        if(collectorPaid>0)v.collectionPending=revision;
        v.loans[id]=left?{...a,balance:left}:{limit:t.limit,receipt:revision,closed:day,automatic:true};
        bills.push({id,name:players[id]?.name||a.name||id,bankPaid,collectorPaid,left});
    }
    if(!bills.length)return;
    v.moneyRevision=revision;
    const actionLog={...room.battle?.actionLog};
    bills.forEach((b,i)=>{
        const text=b.name+' · Рубас Банк · со счетов '+b.bankPaid+(b.collectorPaid?' · коллекторы Мага Амеда взыскали '+b.collectorPaid:'')+(b.left?' · осталось '+b.left:' · кредит закрыт');
        actionLog[revision+'_'+i]={text,type:'info',timestamp:at};
    });
    if(bills.some(b=>b.collectorPaid))v.collectionNotice={id:revision,at,rows:bills.filter(b=>b.collectorPaid)};
    return {...room,battle:{...room.battle,actionLog},world:{...w,vault:v},players};
}
function bankArrival(v,visit,at,prior,bag,pick,lang,audio){
    v=v||{};const door=v.reception||{};
    if(door.visit===visit)return;
    const seen=[...new Set([...Object.values(door.seen||[]),...Object.values(prior||[])])].filter(id=>bag.pool.includes(id));
    const available=bag.pool.filter(id=>!seen.includes(id)),debit=v.collectionPending;
    const clip=debit?bag.afterCollection.clip:!seen.length?bag.firstVisitClip:available[Math.floor(pick*available.length)]||'';
    if(clip&&!debit)seen.push(clip);
    return {...v,reception:{visit,at,visited:true,lang,audio,clip,seen,debit:debit||''}};
}
function confirmBankCaption(v,visit){
    if(!v?.collectionPending||v.reception?.visit!==visit||v.reception.debit!==v.collectionPending)return;
    const r={...v};delete r.collectionPending;return r;
}

function whyCantBank(bank) {
    return (bank && bank.open) ? ''
        : 'Банк закрыт — класть и снимать можно, когда Ведущий откроет банк';
}

/* ══════════════════════════════════════════════════════════════════════
   БОЙ БЕЗ ОРУЖИЯ

   Кулаком бьют все, но по-разному:
     воин            — от СИЛЫ, он к этому и приспособлен
     лучник, разбойник — от ЛОВКОСТИ
     маг и жрец — от своего главного стата, интеллекта.
       Для всех итоговый урон без оружия уменьшен вдвое.

   БАРД — единственное исключение: без инструмента он не воюет вовсе.
   Петь нечем, а кулаками он не умеет. Отсюда и цена лютни мёртвого барда
   в пять монет: это не оружие, а пропуск к своему классу.
   ══════════════════════════════════════════════════════════════════════ */

var UNARMED_STAT = { warrior: 'str', archer: 'agi', rogue: 'agi',
                     mage: 'int', priest: 'int', bard: 'cha' };

function equippedHand(who,slot) {
    var p=who || {},slots=p.slots;
    // Explicitly empty canonical slots override obsolete flattened hand fields.
    return String(slots && Object.prototype.hasOwnProperty.call(slots,slot) ? slots[slot] || '' : p[slot] || '');
}
function isUnarmed(who) {
    var w=who || {},main=equippedHand(w,'mainhand'),off=equippedHand(w,'offhand');
    return ['mage','priest'].includes(w.cls) ? !main : !main && !off;
}

/* Барду без инструмента драться нечем — ни ударить, ни спеть. */
function canFightUnarmed(who) {
    return (who || {}).cls !== 'bard';
}

/* Урон голыми руками: половина от стата, минимум 1. */
function unarmedDamage(who, total) {
    if (!canFightUnarmed(who)) return 0;
    var key = UNARMED_STAT[(who || {}).cls] || 'str';
    return Math.max(1, ceilGame(num((total || {})[key]) / 2));
}

/* ЧЕМ ГЕРОЙ БЬЁТ: 'armed' — оружием, 'bare' — кулаком, 'none' — никак.

   Бард воюет ИНСТРУМЕНТОМ, а инструмент — в правой руке: нет его там —
   не воюет вовсе, что бы ни лежало в левой. Остальные без оружия бьют
   кулаком, когда пусты ОБЕ руки (isUnarmed). Маг и жрец без оружия в
   правой руке также безоружны: щит или служебный офхенд оружие не заменяет.

   Рук в описании нет вовсе — 'armed': старые зовущие рук не передают, и
   поведение для них не меняется. */
function armedState(who) {
    var w = who || {};
    if (w.cls === 'bard') return bardInstrument(w) ? 'armed' : 'none';
    if (!w.slots && !('mainhand' in w) && !('offhand' in w)) return 'armed';
    if (isUnarmed(w)) return canFightUnarmed(w) ? 'bare' : 'none';
    return 'armed';
}

/* Почему удар невозможен — для интерфейса. Молчит, когда можно. Текст тот
   же, что у песни: у барда без инструмента одна беда на оба случая. */
var NO_INSTRUMENT = 'Вы видели мои руки? Они созданы для музыки и любви, а не для мордобоя';
function whyCantAttack(who, allowApproach) {
    if (!allowApproach && who && who.cls==='priest' && getRole(who)==='back' && isMeleeAttack(who))
        return 'Сначала вступите в ближний бой';
    return armedState(who) === 'none' ? NO_INSTRUMENT : '';
}

/* ══════════════════════════════════════════════════════════════════════
   МОЛИТВЫ ЖРЕЦА

   Жрец молится В БОЮ и превращает себя (или союзника) в танка или в мага.
   Молитва перед боем до драки не доживает: начало боя её сбрасывает
   (BATTLE_RESET), а срок меряется раундами. Платит Верой — той же шкалой,
   что копится отдельно от лечения.

   ОДНА ЗА РАЗ. Держать обе нельзя: выбор и есть смысл механики. На десятом
   уровне автор обещал классовый подарок — две молитвы разом; пока этого
   правила нет, и придумывать его здесь нечего.

   ПРОЦЕНТЫ СЧИТАЮТСЯ ОТ МАКСИМУМА, а не от текущего: от полной банки со
   всем снаряжением. Округление вниз — как везде в движке.

   ЧТО БЫВАЕТ, КОГДА МОЛИТВА СПАДАЕТ. Потолок возвращается, а НАБРАННОЕ
   остаётся: было 15 из 20, под молитвой стало 15 из 23, вылечился до 18 —
   после спада будет 18 из 20. Это поблажка жрецу, маленькое лечение за
   деньги, и она нарочная.

   Единственный случай, который автор не назвал: если под молитвой набрал
   ВЫШЕ прежнего потолка. Тогда прижимаем к нему — иначе здоровье окажется
   больше максимума, а такого в игре быть не должно. */

/* ЛЕЧЕНИЕ ДОЛЕЙ, А НЕ ЧИСЛОМ.

   «Прикосновение лекаря» лечило на 6 плюс интеллект — то есть к десятому
   уровню поднимало меньше десятой части здоровья и переставало что-либо
   значить. Теперь лечит долю от ПОЛНОЙ банки цели: и на первом уровне, и на
   двадцатом одинаково весомо.

   Доля лежит в самом заклинании (`healPct`), а не здесь: заведёте вторую
   лечащую книгу — у неё будет своя. Округление вниз, как везде. */
function spellHeal(spell, targetMaxHP, fallback) {
    var pct = num((spell || {}).healPct);
    if (pct > 0) return Math.max(1, ceilGame(num(targetMaxHP) * pct / 100));
    return num(fallback);
}

/* Врождённое лечение жреца: не предмет, не занимает слот магии.
   Иконку и анимацию автор добавит отдельно; effectId уже различает лечения. */
var PRIEST_HEALING_RAY = {
    key:'priest_healing_ray', name:'Исцеляющий луч', subtype:'heal', innate:true,
    manaCost:8, healPct:30, holy:true, effectId:'healing_ray'
};
function planSpellHeal(spell, target, maxHP, hit, fallback) {
    var hp = num((target || {}).hp);
    var amount = hit && hp > 0 ? Math.max(0, Math.min(num(maxHP) - hp,
        spellHeal(spell, (target || {}).resourcePools?.hpBaseMax ?? (target || {}).ordinaryMaxHP ?? maxHP, fallback))) : 0;
    return { hp:hp + amount, amount:amount };
}

/* Физическая рана — отдельная категория, не контроль и не заражение.
   Случайная величина бросается вызывающим один раз, вне callback транзакции. */
function deepWoundActive(player, world) {
    var wound = (player || {}).deepWound;
    return !!wound && num(wound.left) > 0 && num(wound.battleNo) === num((world || {}).battleNo);
}
function planDeepWoundHit(player, enemy, damage, world, ownTurnId, chance) {
    if (!enemy || !enemyHasPassive(enemy,'deep_wound',['direwolf']) || num(damage) <= 0 || !(chance < 0.1)) return null;
    return { deepWound:{ left:3, battleNo:num(world.battleNo), skipTurn:ownTurnId || '' },
        repeated:deepWoundActive(player, world) };
}
function planDeepWoundTick(player, world, ownTurnId) {
    if (!ownTurnId || num((player || {}).hp) <= 0 || !deepWoundActive(player, world)
        || player.deepWound.skipTurn === ownTurnId || (player.woundTickReceipt || {}).id === ownTurnId) return null;
    var left = Math.max(0, num(player.deepWound.left) - 1);
    return { hp:Math.max(0, num(player.hp) - 1),
        deepWound:left ? Object.assign({}, player.deepWound, {left:left}) : false };
}
function woundTurnPending(player, world) {
    var head = ((world || {}).queue || [])[0], receipt = (player || {}).woundTickReceipt;
    if (!head || head.type !== 'player' || head.bonusAttack) return false;
    var id = head.ownTurnId || head.turnId;
    return !!planWoundTick(player, world, id) || !!(id && receipt && receipt.id === id && receipt.phase === 'pending');
}
function physicalHealFacts(player) {
    return (player || {}).deepWound ? {deepWound:false} : {};
}

function sicknessActive(player,world) {
    return !!(player || {}).sickness && num(player.sickness.untilDay)>num((world || {}).day);
}
function sicknessMaxHP(normalMaxHP,player,world) {
    var max=Math.max(0,num(normalMaxHP));
    return sicknessActive(player,world) ? Math.max(0,max-ceilGame(max*0.1)) : max;
}
function sicknessVitals(vitals,player,world) {
    var normal=num(vitals.maxHP), max=sicknessMaxHP(normal,player,world);
    return Object.assign({},vitals,{normalMaxHP:normal,maxHP:max,sicknessPenalty:normal-max});
}
/* Скрытая постоянная особенность воина «Иммунитет» влияет только на этот шанс. */
function infectionDiseaseChance(player) { return (player || {}).cls==='warrior' ? 0.25 : 0.5; }
function infectionActive(player,world) {
    var wound=(player || {}).infectedWound;
    return !!wound && num(wound.left)>0 && num(wound.battleNo)===num((world || {}).battleNo);
}
function planInfectionHit(player,enemy,damage,world,ownTurnId,chance,id) {
    var p=player || {};
    if (!enemy || !enemyHasPassive(enemy,'infected_wound',['rat_king']) || num(damage)<=0 || !(chance<0.15)
        || num(p.infectionUsedBattle)===num(world.battleNo) && p.infectionUsedBattle!=null
        || p.infectedWound || sicknessActive(p,world)) return null;
    return {infectedWound:{id:id,left:5,battleNo:num(world.battleNo),skipTurn:ownTurnId || ''},infectionUsedBattle:num(world.battleNo)};
}
function planInfectionEnd(player,world,chance) {
    if (!infectionActive(player,world)) return null;
    var diseased=sicknessActive(player,world) || chance<infectionDiseaseChance(player);
    var facts={infectedWound:false};
    if (diseased && !sicknessActive(player,world)) facts.sickness={id:player.infectedWound.id,untilDay:num(world.day)+3};
    return {facts:facts,diseased:diseased,id:player.infectedWound.id};
}
/* Оба урона одного начала хода записываются вместе; квитанция общая. */
function planWoundTick(player,world,ownTurnId) {
    var p=player || {}, deep=planDeepWoundTick(p,world,ownTurnId);
    var infection=!!ownTurnId && num(p.hp)>0 && infectionActive(p,world)
        && p.infectedWound.skipTurn!==ownTurnId && (p.woundTickReceipt || {}).id!==ownTurnId;
    if(tacticalTurn(world))return null;
    var riven=planRivenTick(p,world,ownTurnId,p.maxHP || heroEquipmentVitals(p,globalItems(),world).maxHP);
    if (!deep && !infection && !riven) return null;
    var damage=(deep ? 1 : 0)+(infection ? 1 : 0)+(riven?riven.damage:0), facts={hp:Math.max(0,num(p.hp)-damage)};
    if(riven)Object.assign(facts,riven.facts);
    if (deep) facts.deepWound=deep.deepWound;
    var left=infection ? Math.max(0,num(p.infectedWound.left)-1) : 0;
    if (infection) facts.infectedWound=left ? Object.assign({},p.infectedWound,{left:left}) : false;
    return {facts:facts,damage:damage,deepTick:!!deep,infectedTick:infection,infectedLeft:left,infectionEnded:infection && !left,rivenTick:!!riven,rivenDamage:riven?.damage || 0,rivenLeft:riven?.facts.rivenWound?.left || 0};
}
/* Только наложенные эффекты. Дневные/боевые лимиты и откаты не сбрасываются. */
function resurrectionCleanse() {
    return {effects:[],prayer:false,prayers:false,song:false,inspiringSong:false,fortuneCharges:false,
        deepWound:false,rivenWound:false,rivenTickReceipt:false,infectedWound:false,sickness:false,woundHitReceipt:false,woundTickReceipt:false,
        infectionHitReceipt:false,infectionEndReceipt:false,sicknessEndReceipt:false,
        wolfGrip:false,burn:false,stun:false,frostbite:false,hamstring:false,disorientation:false,controlReady:false,
        shieldCharges:0,hunterMark:false,sneakNextHit:false,drunk:0,hangoverAfterBattle:null};
}

var PRAYER_COST   = 25;   /* Веры за молитву */
var PRAYER_ROUNDS = 5;    /* сколько держится */


var PRAYER_SELF_MULT=1.5;
var PRAYERS={
    god_protection:{name:'Божья защита',strPct:10,intPct:0,def:1},
    god_wisdom:{name:'Божья мудрость',strPct:0,intPct:10,def:0}
};
function prayerMap(player){
    var p=player || {},out=Object.assign({},p.prayers || {});
    if(p.prayer && PRAYERS[p.prayer.id] && !out[p.prayer.id])out[p.prayer.id]=p.prayer;
    return out;
}
function activePrayers(player,world){
    var w=world || {},map=prayerMap(player),out={};
    Object.keys(map).forEach(function(id){
        var f=map[id],passed=(num(w.round)||1)-num(f.round);
        if(!PRAYERS[id] || passed<0 || passed>=PRAYER_ROUNDS || f.battleNo!=null && w.battleNo!=null && num(f.battleNo)!==num(w.battleNo))return;
        out[id]=Object.assign({},f,{id:id,left:PRAYER_ROUNDS-passed});
    });return out;
}
function activePrayer(player,world,id){
    var all=activePrayers(player,world);return id?all[id] || null:all.god_protection || all.god_wisdom || null;
}
function canPray(player,world){return !!player && player.cls==='priest' && num(player.power)>=PRAYER_COST;}
function whyCantPray(player,world){
    if(!player || player.cls!=='priest')return 'Молитвы читает только жрец';
    return num(player.power)<PRAYER_COST?'Веры не хватает: нужно '+PRAYER_COST:'';
}
function planPrayer(id,player,world,self){
    if(!PRAYERS[id])return null;
    return {prayer:{id:id,round:num((world || {}).round)||1,battleNo:num((world || {}).battleNo),self:self!==false},
        power:clamp(num((player || {}).power)-PRAYER_COST,0,POWER_MAX)};
}
function prayerBonus(player,world,maxHP,totalInt){
    var all=activePrayers(player,world),pro=all.god_protection,wis=all.god_wisdom;
    var str=pro?ceilGame(Math.max(0,(num(maxHP)-10)/3)*(pro.self===false?.10:.15)):0;
    var intel=wis?ceilGame(num(totalInt)*(wis.self===false?.10:.15)):0;
    return {str:str,hp:str*3,int:intel,def:pro?(pro.self===false?1:2):0};
}
function prayerStats(total,player,world){
    var t=total || {},b=prayerBonus(player,world,computeVitals({cls:player?.cls,total:t}).maxHP,t.int);
    return Object.assign({},t,{str:num(t.str)+b.str,int:num(t.int)+b.int});
}
function vitalsWithPrayer(player,world,total){
    var p=player || {},t=total || {},base=computeVitals({cls:p.cls,total:t});
    var boosted=computeVitals({cls:p.cls,total:prayerStats(t,p,world)});
    var hpLoss=spookIntrinsic(p).hpLoss;
    base.maxHP-=hpLoss;boosted.maxHP-=hpLoss;
    var ordinary=sicknessVitals(base,p,world),v=sicknessVitals(boosted,p,world);
    return Object.assign(v,{ordinaryMaxHP:ordinary.maxHP,ordinaryMaxMP:ordinary.maxMP,
        temporaryMaxHP:Math.max(0,v.maxHP-ordinary.maxHP),temporaryMaxMP:Math.max(0,v.maxMP-ordinary.maxMP)});
}
function planPrayerTarget(prayer,target,world){
    if(!prayer || activePrayer(target,world,prayer.id))return {};
    return {prayer:null,prayers:Object.assign({},prayerMap(target),{[prayer.id]:prayer})};
}
/* hp/mp remain combined totals for save and network compatibility. The temporary
   portion is stored separately, so using or expiring it cannot heal normal HP.
   This pure reconciler runs inside each player/room transaction, never in render. */
function resourceView(player,vitals){
    var p=player || {},v=vitals || {},pool=p.resourcePools || {},out={};
    ['hp','mp'].forEach(function(k){
        var suffix=k==='hp'?'HP':'MP',max=num(v['ordinaryMax'+suffix] ?? v['max'+suffix] ?? p['max'+suffix]);
        var cap=num(v['temporaryMax'+suffix] ?? pool[k+'Cap']);
        var oldCap=num(pool[k+'Cap']),total=Math.max(0,num(p[k]));
        var temp=pool.version===1?Math.min(total,Math.max(0,num(pool[k]))):Math.max(0,total-max);
        var normal=Math.max(0,total-temp);temp=Math.min(temp,cap);
        out[k]={current:Math.min(normal,max),max:max,temporary:temp,capacity:cap,total:Math.min(normal,max)+temp,totalMax:max+cap};
    });return out;
}
function normalizePlayerResources(before,next,world,items,playerId){
    if(!next || !CLASS_TABLE[next.cls])return next;
    var old=before || next,w=world || {},v=heroEquipmentVitals(next,items,w),oldV=heroEquipmentVitals(old,items,w);
    var stored=old.resourcePools || {},versioned=stored.version===1,pool={version:1},out=Object.assign({},next);
    var beforePrayers=prayerMap(old),afterPrayers=activePrayers(next,w);
    var explicit=next.resourcePools?.version===1 && JSON.stringify(next.resourcePools)!==JSON.stringify(old.resourcePools);
    var equipmentChanged=!sameEquipmentSlots(old.slots,next.slots);
    ['hp','mp'].forEach(function(k){
        var suffix=k==='hp'?'HP':'MP',baseMax=num(v['ordinaryMax'+suffix]),cap=num(v['temporaryMax'+suffix]);
        var oldTotal=Math.max(0,num(old[k])),oldBase=versioned?num(stored[k+'BaseMax']):num(oldV['ordinaryMax'+suffix]);
        var temp=versioned?Math.min(oldTotal,Math.max(0,num(stored[k]))):Math.max(0,oldTotal-oldBase);
        var normal=Math.max(0,oldTotal-temp),delta=num(next[k])-oldTotal;
        var prayerId=k==='hp'?'god_protection':'god_wisdom',pr=afterPrayers[prayerId],previous=beforePrayers[prayerId];
        var newlyCast=!!before && !!pr && (!previous || num(previous.round)!==num(pr.round) || num(previous.battleNo)!==num(pr.battleNo));
        if(explicit){temp=Math.min(num(next.resourcePools[k]),Math.max(0,num(next[k])));normal=Math.max(0,num(next[k])-temp);}
        else if(equipmentChanged){normal=Math.max(k==='hp'?Math.min(normal,1):0,normal+delta);}
        else if(delta<0){var loss=-delta,absorbed=Math.min(temp,loss);temp-=absorbed;normal=Math.max(0,normal-(loss-absorbed));}
        else if(delta>0){var healNormal=Math.min(delta,Math.max(0,baseMax-normal));normal+=healNormal;temp+=Math.min(delta-healNormal,Math.max(0,cap-temp));}
        normal=Math.min(baseMax,normal);temp=Math.min(cap,temp);
        if(newlyCast && num(old.hp)>0 && !explicit)temp=cap;
        if(k==='hp' && num(next.hp)<=0){normal=0;temp=0;}
        pool[k]=Math.max(0,temp);pool[k+'Cap']=cap;pool[k+'BaseMax']=baseMax;
        out[k]=Math.max(0,normal+temp);out['max'+suffix]=baseMax+cap;
    });
    out.resourcePools=pool;
    if(out.prayer || out.prayers){out.prayers=Object.fromEntries(Object.entries(afterPrayers).map(function(pair){var f=Object.assign({},pair[1]);delete f.left;return [pair[0],f];}));out.prayer=null;}
    Object.assign(out,waitEffectFacts(old,out,w,playerId));
    return out;
}
function resourceMutation(player,facts,world,items,playerId){return normalizePlayerResources(player,Object.assign({},player,facts),world,items,playerId);}

/* Ограничение обычных величин. Временные запасы молитв снимаются отдельно
   в normalizePlayerResources, а не этим ограничением. */
function clampToMax(cur, max) { return Math.min(num(cur), num(max)); }

/* ══════════════════════════════════════════════════════════════════════
   ЗВАНИЯ ПО УРОВНЯМ

   Пока это ТОЛЬКО НАДПИСЬ: ничего не даёт и ни на что не влияет. Автор
   назвал четыре рубежа — 5, 10, 15 и 20. Ниже пятого звания нет вовсе, и
   пустая строка честнее, чем выдуманное «новичок».

   Живёт в движке, а не в трёх местах разметки: звание показывают клиент,
   дашборд и стример, и разойтись они не должны. Появится за звание хоть
   одна прибавка — она ляжет сюда же, к своему рубежу.
   ══════════════════════════════════════════════════════════════════════ */

var TITLES = [
    { from: 20, name: 'Машина для убийства' },
    { from: 15, name: 'Опытный воин' },
    { from: 10, name: 'Бродяга' },
    { from:  5, name: 'Храбрый малый' }
];

/* Звание на этом уровне. Ниже пятого — пусто. */
function titleFor(level) {
    var lvl = num(level);
    for (var i = 0; i < TITLES.length; i++) {
        if (lvl >= TITLES[i].from) return TITLES[i].name;
    }
    return '';
}

/* Сколько уровней до следующего звания и как оно называется. Нужно, чтобы
   подсказка говорила «до Бродяги ещё три», а не молчала. */
function nextTitle(level) {
    var lvl = num(level);
    var best = null;
    for (var i = 0; i < TITLES.length; i++) {
        if (TITLES[i].from > lvl && (!best || TITLES[i].from < best.from)) best = TITLES[i];
    }
    return best ? { name: best.name, inLevels: best.from - lvl } : null;
}

/* ══════════════════════════════════════════════════════════════════════
   ДВОЙНОЙ ВЫСТРЕЛ ЛУЧНИКА

   Одна цель: один общий бросок на две стрелы. Две цели: два броска.
   Цели фиксируются до первого броска; вся связка — одно основное действие.
   Откат пять раундов. pendingDoubleShot хранит стадию и принятые броски;
   shotsLeft остаётся совместимым счётчиком для старых сохранений.

   ══════════════════════════════════════════════════════════════════════
   БЕЗ ПАЛЕВА — РАЗБОЙНИК

   Удар, который НЕ трогает Присутствие: не вешает стак на чистую цель и
   не раскрывает разбойника при повторном ударе по помеченной.

   Обычно второй удар по той же цели выдаёт его с головой (см. раздел
   Присутствия). Здесь этого не происходит — стаки остаются как были.
   ══════════════════════════════════════════════════════════════════════ */

var DOUBLE_SHOT_SHOTS = 2;    /* сколько выстрелов даёт навык */

/* Откат считается по раунду и номеру боя: 1 → 6 → 11; новый бой сбрасывает. */
var DOUBLE_SHOT_COOLDOWN = 5, HUNTER_MARK_COOLDOWN = 4, HUNTER_MARK_ROUNDS = 3, HUNTER_MARK_BONUS = 2;
function isBowArcher(who) { return archerStyle(who) === 'bow'; }
function canDoubleShot(who, world) { return !whyCantDoubleShot(who, world); }

function whyCantDoubleShot(who, world) {
    if(tacticalTurn(world))return 'Сейчас доступен только дополнительный обычный выстрел';
    if (!who || who.cls !== 'archer') return 'Двойной выстрел есть только у лучника';
    if (isRogue(who)) return 'Разбойнику для стрельбы нужен лук';
    if (!isBowArcher(who)) return 'Нужен лук';
    if (heroActionControlled(who,world || {})) return 'Контроль не позволяет выстрелить';
    if (doubleShotPending(who.pendingDoubleShot) || shotsLeft(who)) return 'Сначала завершите подготовленный двойной выстрел';
    var left = skillCooldownLeft(who, world, 'doubleShot', DOUBLE_SHOT_COOLDOWN);
    if (left) return 'Двойной выстрел: осталось раундов до готовности — ' + left;
    return '';
}

/* Факты: номер боя и сколько выстрелов осталось. Первый тратится сразу. */
function planDoubleShot(world) {
    return Object.assign(skillCooldownFacts(world, 'doubleShot'), { shotsLeft: DOUBLE_SHOT_SHOTS });
}

/* Одна связка — один id. Разные броски имеют разные rollId; общий бросок
   повторно не считается даже при изменении бафов между стрелами. */
function doubleShotPending(op) { return !!op && op.phase !== 'done'; }
function doubleShotRollIndex(op) { return op.targets.length === 1 ? 0 : num(op.arrow); }
function doubleShotTarget(op) { return op.targets[Math.min(num(op.arrow), op.targets.length - 1)]; }
function doubleShotRollId(op) { return op.id + '-roll-' + doubleShotRollIndex(op)
    + (op.fortune && op.fortune.rerolled && op.fortune.mode === 'virtual' ? '-reroll' : ''); }
function doubleShotFortuneEligible(op) {
    return doubleShotPending(op) && !op.fortuneUsed && (num(op.arrow) === 0
        || (num(op.arrow) === 1 && op.targets.length === 2));
}
function planDoubleShotSequence(world, turn, targets, id) {
    if (!id || !Array.isArray(targets) || targets.length < 1 || targets.length > 2
        || targets.some(function (t) { return !t; })
        || (targets.length === 2 && targets[0] === targets[1])) return null;
    return { id:id, targets:targets.slice(), battleNo:num(world.battleNo),
        round:num(world.round) || 1, turnId:turn.turnId || null,
        ownTurnId:turn.ownTurnId || turn.turnId || null,
        diceMode:world.diceMode === 'd20' ? 'd20' : 'd10',
        phase:'rolling', arrow:0, seq:0, rolls:{}, spent:false, fortuneUsed:false };
}
function nextDoubleShotArrow(op) {
    var arrow = num(op.arrow) + 1;
    return Object.assign({}, op, { arrow:arrow, defense:null, preview:null,
        /* У второй отдельной стрелы свой выбор. Общая пара сохраняет один результат. */
        fortune:op.targets.length === 1 ? op.fortune || null : null,
        previewShown:op.targets.length === 1 ? op.previewShown || null : null,
        phase:arrow >= DOUBLE_SHOT_SHOTS ? 'finishing' : op.targets.length === 1 ? 'resolving' : 'rolling' });
}

/* Метка хранится у владельца: одна цель, цена и откат записываются одной
   транзакцией игрока. Другой лучник имеет собственную независимую метку. */
function hunterMarkEnd(who) {
    var until=num(who.hunterMark?.until), start=num(who.hunterMarkRound);
    return start>0 ? Math.min(until,start+HUNTER_MARK_ROUNDS-1) : until;
}
function hunterMarkActive(who, world, targetId) {
    var mark = (who || {}).hunterMark; world = world || {};
    if (world.enemies && (!world.enemies[targetId] || !enemyAlive(world.enemies[targetId]))) return false;
    return !!mark && !!targetId && mark.targetId === targetId
        && num(mark.battleNo) === num(world.battleNo)
        && hunterMarkEnd(who) >= (num(world.round) || 1);
}
function partyHunterMarkActive(world,targetId,owner) {
    return hunterMarkActive(owner,world,targetId) || Object.keys((world || {}).players || {}).some(function(id){return hunterMarkActive(world.players[id],world,targetId);});
}
function whyCantHunterMark(who, world) {
    if(tacticalTurn(world))return 'Сейчас доступен только дополнительный обычный выстрел';
    who = who || {}; world = world || {};
    if (!isBowArcher(who)) return 'Метка охотника доступна лучнику с луком';
    if (num(who.hp) <= 0) return 'Вы без сознания';
    if (!hasExtraAction(who,world)) return 'Дополнительное действие уже потрачено';
    var left = skillCooldownLeft(who, world, 'hunterMark', HUNTER_MARK_COOLDOWN);
    return left ? 'Метка охотника: осталось раундов до готовности — ' + left : '';
}
function canHunterMark(who, world) { return !whyCantHunterMark(who, world); }
function planHunterMark(world, targetId) {
    world = world || {};
    return Object.assign(skillCooldownFacts(world, 'hunterMark'), {
        hunterMark: { targetId: targetId, battleNo: num(world.battleNo),
            until: (num(world.round) || 1) + HUNTER_MARK_ROUNDS - 1 },
        extraActionRound: num(world.round) || 1
    });
}

/* Остались ли выстрелы. По нему интерфейс решает, открывать ли окно
   броска ещё раз. */
function shotsLeft(who) { return Math.max(0, num((who || {}).shotsLeft)); }

/* Выстрел сделан — списываем один. */
function afterShot(who) {
    var left = Math.max(0, shotsLeft(who) - 1);
    return { shotsLeft: left };
}

/* --- Без палева ------------------------------------------------------- */

var SNEAK_HIT_COOLDOWN = 5, HAMSTRING_COOLDOWN = 3;
function skillCooldownLeft(who, world, key, duration) {
    who = who || {}; world = world || {};
    var clock=who.cooldowns?.[key];
    if(!inCombat(world) && clock?.mode==='peace')return Math.max(0,Math.ceil((num(clock.until)-cooldownNow(world))/1000));
    if (who[key + 'Battle'] == null || num(who[key + 'Battle']) !== num(world.battleNo)
        || num(who[key + 'Round']) <= 0) return 0;
    return Math.max(0, num(who[key + 'Round']) + duration - (num(world.round) || 1));
}
function skillCooldownFacts(world, key) {
    var out = {}; world = world || {};
    out[key + 'Battle'] = num(world.battleNo);
    out[key + 'Round'] = num(world.round) || 1;
    if(!inCombat(world))out[key+'UseAt']=cooldownNow(world);
    return out;
}
function canSneakHit(who, world) {
    if (!who || !isRogue(who)) return false;
    return !who.sneakNextHit && !skillCooldownLeft(who, world, 'sneakHit', SNEAK_HIT_COOLDOWN);
}

function whyCantSneakHit(who, world) {
    if (!who || who.cls !== 'archer') return 'Это умение разбойника';
    if (!isRogue(who)) return 'Нужны два кинжала или кинжал и охотничий нож';
    if (who.sneakNextHit) return 'Следующий обычный удар уже подготовлен';
    var left = skillCooldownLeft(who, world, 'sneakHit', SNEAK_HIT_COOLDOWN);
    if (left) return 'Без палева: осталось раундов до готовности — ' + left;
    return '';
}

function planSneakHit(world) {
    return Object.assign(skillCooldownFacts(world, 'sneakHit'), { sneakNextHit: true });
}

/* Проверяем общую невидимость, а не видимость для отдельной цели. */
function whyCantHamstring(who, world) {
    if(tacticalTurn(world))return 'Сейчас доступен только дополнительный обычный выстрел';
    who = who || {}; world = world || {};
    if (!isRogue(who)) return 'Нужны два кинжала';
    if (num(who.hp) <= 0) return 'Вы без сознания';
    if (inCombat(world) && num(who.mainActionRound) === (num(world.round) || 1)) return 'Главное действие уже потрачено';
    var left = skillCooldownLeft(who, world, 'hamstring', HAMSTRING_COOLDOWN);
    if (left) return 'Подрезать сухожилие: осталось раундов до готовности — ' + left;
    if (!derivePlayerEffects(Object.assign({}, who, { isRogue: true }), world).buffs
        .some(function (b) { return b.id === 'stealth'; })) return 'Нужна невидимость';
    return '';
}
function canHamstring(who, world) { return !whyCantHamstring(who, world); }
function planHamstring(world, rollId) {
    return Object.assign(skillCooldownFacts(world, 'hamstring'), { hamstringRollId: rollId || '' });
}
function hamstringAttackRecorded(who, request) {
    return !!(who && request && request.hamstring && request.rollId
        && who.hamstringRollId === request.rollId
        && num(who.hamstringBattle) === num(request.battleNo)
        && num(who.hamstringRound) === num(request.round));
}
function applyHamstring(enemy, hit, damage) {
    if (!hit || !(num(damage) > 0) || !enemyAlive(enemy)) return null;
    return applyEnemyControl(enemy, 'hamstring', 1, true);
}

/* Идёт ли сейчас удар без палева. */
function isSneakHit(who) { return !!(who || {}).sneakNextHit; }

/* Присутствие после удара БЕЗ ПАЛЕВА: не меняется вовсе. Ни новых стаков
   на чистой цели, ни раскрытия на помеченной. */
/* Подпись та же, что у resolvePresence — их вызывают в одном месте, и
   разной формой ответа легко ошибиться. */
function resolvePresenceSneaky(p) {
    return { changed: false, revealed: false, facts: {}, sneaky: true };
}

/* ══════════════════════════════════════════════════════════════════════
   ВТОРОЕ ДЫХАНИЕ ВОИНА

   Раз в игровой день воин поднимается САМ с четвертью HP за 5 ярости.

   Отличие от воскрешения жреца: жрец поднимает ДРУГОГО и живым, а воин
   себя и уже павшим. Значит проверять надо в момент, когда он упал, а не
   когда жмёт кнопку: у мёртвого хода нет.

   Ярость при этом должна была накопиться ДО падения — после смерти она
   не растёт. Отсюда и цена: пять очков, которые воин уже заработал в этом
   бою, а не отложил заранее. */

/* ======================================================================
   ОКРУЖЕНИЕ И УСИЛЕННЫЙ УДАР ВОИНА
   Считаются ТОЛЬКО ближние враги. Лучник, взявший воина в таргет, стоит
   в стороне: он не мешает воину замахнуться и не попадает под вихрь.
   ====================================================================== */

/* Здоровье врага. В дашборде поле currentHP, в симуляторе hp — читаем оба
   одним местом, чтобы правило не зависело от того, кто его позвал. */
function enemyHP(enemy) {
    var e = enemy || {};
    return num(e.currentHP !== undefined ? e.currentHP : e.hp);
}
function enemyAlive(enemy) { return enemyHP(enemy) > 0; }

/* Ближний ли враг. Одно определение на весь движок — им же пользуется
   выбор цели, чтобы «ближний» не начал означать разное в разных местах. */
function isMeleeEnemy(enemy) {
    var e = enemy || {};
    return !(e.role === 'back' || e.isRanged);
}

/* Число мест — фактический контакт, а не желание/агро. */
function meleeAttackerIds(heroId, enemies) {
    return Object.keys(enemies || {}).filter(function(id){return heroInMeleeWith(enemies[id],heroId);});
}
function meleeAttackersOn(heroId, enemies) { return meleeAttackerIds(heroId,enemies).length; }
function priestContactFacts(heroId, player, enemies) {
    return player && player.cls==='priest' && num(player.hp)>0 && meleeAttackersOn(heroId,enemies)>0
        ? {position:'front',role:'front'} : {};
}
function contactPlayerPositions(players, enemies) {
    var out=Object.assign({},players || {});
    Object.keys(out).forEach(function(id){var facts=priestContactFacts(id,out[id],enemies);
        if(facts.position && (out[id].position!=='front' || out[id].role!=='front'))out[id]=Object.assign({},out[id],facts);
    });
    return out;
}
function canEngageMelee(heroId, enemies, enemyId) {
    return meleeAttackerIds(heroId,enemies).filter(function(id){return id!==enemyId;}).length<SURROUND_CAP;
}
function whyCantMeleeTarget(heroId,targetId,enemies) {
    var contacts=meleeAttackerIds(heroId,enemies);
    return contacts.length>=SURROUND_CAP && contacts.indexOf(targetId)<0
        ? 'Вас окружают четыре противника. Ближней атакой можно бить только их — сначала освободите место.' : '';
}
function contactFacts(enemyId, targetId, enemies) {
    var enemy=(enemies || {})[enemyId];
    if(!enemy || !enemyAlive(enemy))return null;
    if(!isMeleeEnemy(enemy))return {meleeContactId:null,hasEngagedTarget:true,meleeWaitingFor:null};
    if(!targetId || !canEngageMelee(targetId,enemies,enemyId))return null;
    return {meleeContactId:targetId,hasEngagedTarget:true,meleeWaitingFor:null};
}
/* Последний предохранитель для любых записей агро/мести/раскрытия. */
function cappedEnemyFacts(enemyId, facts, enemies) {
    var out=Object.assign({},facts || {}), e=(enemies || {})[enemyId];
    if(!e)return out;
    if(Object.prototype.hasOwnProperty.call(out,'aggroTargetId') && out.aggroTargetId!==e.aggroTargetId) {out.revengeCounts=null;out.rangedHitStreak=null;out.retargetIntent=null;}
    if(out.meleeContactId && isMeleeEnemy(Object.assign({},e,out)) &&
        !canEngageMelee(out.meleeContactId,enemies,enemyId)) {
        out.meleeWaitingFor=out.meleeContactId;
        out.meleeContactId=e.meleeContactId || null;
        out.hasEngagedTarget=!!out.meleeContactId;
    }
    return out;
}
/* Старые записи могли уже содержать переполнение. Стабильно оставить
   первые четыре контакта, остальных перевести в ожидание без смены агро. */
function normalizeMeleeContacts(enemies) {
    var out={}, counts={};
    Object.keys(enemies || {}).sort().forEach(function(id){
        var e=Object.assign({},enemies[id]), target=e.meleeContactId ||
            (e.meleeContactId===undefined && e.hasEngagedTarget===true ? e.aggroTargetId : null);
        if(!enemyAlive(e) || !isMeleeEnemy(e))target=null;
        if(target && (counts[target] || 0)>=SURROUND_CAP) {
            e.meleeWaitingFor=e.aggroTargetId || target;target=null;
        }
        if(target || e.meleeContactId || e.hasEngagedTarget || e.meleeWaitingFor){e.meleeContactId=target || null;e.hasEngagedTarget=!!target;}
        if(target)counts[target]=(counts[target] || 0)+1;
        out[id]=e;
    });
    return out;
}

function isSurrounded(heroId, enemies) {
    return meleeAttackersOn(heroId, enemies) >= SURROUND_CAP;
}

/* Усиленный удар. Возвращает ПЛАН: по кому бить, с каким множителем и что
   написать. Ничего не мутирует и ярость не тратит — это дело зовущего.

   ОДНОРУЧНОМУ ТОЖЕ ЕСТЬ СМЫСЛ ОКАПЫВАТЬСЯ. Раньше он бил только по одной
   цели, и стоять в окружении было незачем: чем больше врагов вокруг, тем
   хуже, и никакой награды.

   Правило простое, без выделенной цели в размахе:
     одноручное, один враг   ×1.35 в цель
     одноручное, окружили    ×1   по ВСЕМ, кто держит
     двуручное, один враг    ×1.70 в цель
     двуручное, окружили     ×1.35 по ВСЕМ, кто держит

   ВЫБИРАЕТ ИГРОК, А НЕ ДВИЖОК. Раньше вид удара решался сам, по числу
   врагов: окружили двое — значит размах, и мнения воина никто не спрашивал.
   А смысл выбирать есть: добить раненого в цель бывает важнее, чем задеть
   всех по разу.

   Поле `mode` — 'single' или 'sweep'. Не передали — считаем по-старому, от
   числа врагов: так живут симулятор и дашборд, которые за игрока не решают.

   Размах ПО ОДНОМУ врагу смысла не имеет: бить всё равно некого, кроме
   него. Просьбу исполняем как удар в цель, а не отдаём пустой список. */
function planPowerStrike(p) {
    var who = p.who || {};
    var ids = meleeAttackerIds(p.heroId, p.enemies);
    /* Цель по умолчанию — та, по которой воин и так бил. */
    var single = p.targetId || ids[0] || null;

    /* Чего хочет игрок. Без просьбы — прежнее правило по числу врагов. */
    var хочет = p.mode === 'single' || p.mode === 'sweep' ? p.mode
              : (ids.length >= 2 ? 'sweep' : 'single');
    /* Размахнуться не по кому — бьём в цель. */
    if (хочет === 'sweep' && ids.length < 2) хочет = 'single';

    if (!p.twoHanded) {
        if (хочет === 'sweep') {
            /* По ВСЕМ одинаково, без выделенной цели: он бьёт с размаху. */
            return { kind: 'sweep', mult: POWER_ONE_SWEEP, targetIds: ids,
                     label: 'Круговой удар', cost: POWER_STRIKE_COST };
        }
        return { kind: 'single', mult: POWER_ONE_HAND, targetIds: single ? [single] : [],
                 label: 'Мощный удар', cost: POWER_STRIKE_COST };
    }
    if (хочет === 'sweep') {
        return { kind: 'sweep', mult: POWER_TWO_SWEEP, targetIds: ids,
                 label: 'Размашистый удар', cost: POWER_STRIKE_COST };
    }
    return { kind: 'single', mult: POWER_TWO_SINGLE, targetIds: single ? [single] : [],
             label: 'Мощный удар', cost: POWER_STRIKE_COST };
}

/* Что игроку вообще предлагать. Интерфейс не должен сам догадываться, когда
   размах доступен: правило одно и живёт здесь.

   `sweep` — только когда держат двое и больше. `cost` одинаков для обоих:
   платят за замах, а не за число целей. */
function powerStrikeOptions(p) {
    var ids = meleeAttackerIds(p.heroId, p.enemies);
    var two = !!p.twoHanded;
    return {
        canSweep: ids.length >= 2,
        held: ids.length,
        single: { mult: two ? POWER_TWO_SINGLE : POWER_ONE_HAND, label: 'В цель' },
        sweep:  { mult: two ? POWER_TWO_SWEEP  : POWER_ONE_SWEEP, label: 'С размаха' },
        cost: POWER_STRIKE_COST
    };
}

/* Применение усиленного удара к УЖЕ посчитанному итогу — как усиление
   Арканой: удваивается результат, а не база. Возвращает факты, ничего
   не мутирует. Ярость списывает зовущий по полю spend. */
function applyPowerStrike(damage, mult) {
    /* Множитель идёт через Number, мимо num(). Когда num() был parseInt,
       num(1.5) давал единицу, и полуторный удар молча превращался в
       обычный. Теперь num() — parseFloat и дробь не режет, но множитель
       по-прежнему читается отдельно: мусор и ноль здесь значат «×1», а не
       «×0». Урон — целый, его через num можно. */
    var k = Number(mult);
    if (!isFinite(k) || k <= 0) k = 1;
    return roundDirectDamage(num(damage) * k);
}
/* Множитель для ОДНОЙ цели: одноручным 135%, двуручным 170%.
   Размашистый удар считает planPowerStrike — у него свой множитель. */
function powerStrikeMult(twoHanded) {
    return twoHanded ? POWER_TWO_SINGLE : POWER_ONE_HAND;
}

/* РАЗМАШИСТЫЙ УДАР по нескольким целям.
   Одна атака воина — один бросок атаки, он уже посчитан зовущим и приходит
   готовым уроном. А защиту каждый враг кидает СВОЮ: один и тот же замах
   один парирует, другой ловит критом. Ведущий жмёт один раз, а разбирается
   движок — иначе на четырёх врагов вышло бы четыре окна защиты.

   Возвращает строку на каждого — из неё интерфейс рисует одну карточку.
   Ничего не мутирует: HP пишет зовущий по полю left. */
function resolveSweep(p) {
    var rng = p.rng || Math.random;
    var mode = p.mode || 'd20';
    var dmg = roundDirectDamage(p.damage==null?p.damageExact:p.damage);
    return (p.targets || []).map(function (tg) {
        /* rollDice возвращает ОБЪЕКТ {total, dice} — в порог идёт total,
           а сами кубики показываем на карточке. */
        var target = tg.defender || tg;
        var cast = p.hit===false || p.canDefend===false || tg.canDefend===false || !defenseAllowed(target,p.world || {},p.allowAnimalDefense) ? {total:null,dice:[]} : rollDice(mode, rng);
        var roll = cast.total;
        var def = resolveDefense({
            roll: roll, defMod: num(tg.defMod), damage: dmg,
            world:p.world, hit:p.hit, canDefend:roll!=null, defender:target, allowAnimalDefense:p.allowAnimalDefense
        });
        var was = enemyHP(tg);
        var left = hpAfterDamage(was, def.damageTaken);
        return {
            id: tg.id, name: tg.name,
            roll: roll, dice: cast.dice, outcome: def.outcome, label: def.label,
            damage: was-left, reduced: def.reduced, defense:def,
            hpWas: was, left: left, dead: left <= 0
        };
    });
}

/* Короткая сводка для подписи под карточкой. */
function sweepSummary(rows) {
    var list = rows || [];
    return {
        targets: list.length,
        total: list.reduce(function (s, r) { return s + num(r.damage); }, 0),
        killed: list.filter(function (r) { return r.dead; }).length,
        parried: list.filter(function (r) { return r.outcome === 'parry'; }).length
    };
}

function canPowerStrike(who) {
    if ((who || {}).cls !== 'warrior') return false;
    return num((who || {}).resource) >= POWER_STRIKE_COST;
}
function whyCantPowerStrike(who) {
    if ((who || {}).cls !== 'warrior') return 'Усиленный удар только у воина';
    if (num((who || {}).resource) < POWER_STRIKE_COST) return 'Не хватает Ярости';
    return null;
}

var SURROUND_CAP     = 4;      /* больше четырёх БЛИЖНИХ на одного не лезет */
/* ОКРУЖЁН — МИНУС К ЗАЩИТЕ (решение автора 26.09.2026): бьют со всех
   сторон, и защита страдает. Раньше был минус к атаке. */
var SURROUND_DEF     = -1;     /* дебаф «Окружён»: поправка к броску защиты */
var POWER_STRIKE_COST = 5;     /* ярости за усиленный удар */
var POWER_ONE_HAND = 1.35;
var POWER_ONE_SWEEP = 1;
var POWER_TWO_SINGLE = 1.70;
var POWER_TWO_SWEEP = 1.35;

var SECOND_WIND_HP   = 0.25;   /* доля от МАКСИМАЛЬНОГО HP */
var SECOND_WIND_COST = 5;      /* ярости */

function canSecondWind(who, world) {
    if (!who || who.cls !== 'warrior') return false;
    if (num(who.hp) > 0) return false;                 /* пока жив — незачем */
    if (num(who.resource) < SECOND_WIND_COST) return false;
    return !usedToday(who, 'secondWindDay', world);
}

function whyCantSecondWind(who, world) {
    if (!who || who.cls !== 'warrior') return 'Второе дыхание есть только у воина';
    if (num(who.hp) > 0) return 'Пока вы на ногах, оно не нужно';
    if (usedToday(who, 'secondWindDay', world))
        return 'Сегодня уже вставали';
    if (num(who.resource) < SECOND_WIND_COST)
        return 'Не хватает ярости — её надо было накопить до падения';
    return '';
}

/* Факты подъёма: сколько HP, сколько ярости осталось, какой сегодня день. */
function planSecondWind(who, world) {
    var hp = Math.max(1, ceilGame(num(who.resourcePools?.hpBaseMax ?? who.ordinaryMaxHP ?? who.maxHP) * SECOND_WIND_HP));
    return {
        hp: hp,
        resource: Math.max(0, num(who.resource) - SECOND_WIND_COST),
        secondWindDay: num((world || {}).day)
    };
}

/* ══════════════════════════════════════════════════════════════════════
   МЕДИТАЦИЯ МАГА

   Пропускает ход и возвращает ПОЛОВИНУ маны. Раз в игровой день.

   Плата ходом — это и есть цена: маг стоит целый раунд без атаки, а
   партия дерётся вчетвером. Поэтому и ограничение днём, а не боем.

   Держится на факте `meditateUsedDay`, как воскрешение жреца: снимать
   нечего, само истечёт с новым днём. */

var MEDITATE_SHARE = 0.5;     /* доля от МАКСИМУМА маны */

function canMeditate(who, world) {
    if (!who || who.cls !== 'mage') return false;
    if (usedToday(who, 'meditateUsedDay', world)) return false;
    /* Полная шкала — медитировать незачем, только ход потеряешь. */
    return num(who.mp) < num(who.maxMP);
}

function whyCantMeditate(who, world) {
    if (!who || who.cls !== 'mage') return 'Медитировать умеет только маг';
    if (usedToday(who, 'meditateUsedDay', world))
        return 'Медитация доступна в игровой день ' + (num((world || {}).day)+1) + ' · осталось 1 игровой день';
    if (num(who.mp) >= num(who.maxMP)) return 'Мана и так полна';
    return '';
}

/* Факты медитации: сколько маны стало и какой сегодня день.
   Выше максимума не переливается. */
function planMeditate(who, world) {
    var gain = ceilGame(num(who.maxMP) * MEDITATE_SHARE);
    return {
        mp: Math.min(num(who.maxMP), num(who.mp) + gain),
        meditateUsedDay: num((world || {}).day),
        skipsTurn: true                       /* ход потрачен целиком */
    };
}

/* ══════════════════════════════════════════════════════════════════════
   ПЕСНИ БАРДА

   Два умения с самого начала, обе стоят Настроения, поются ДОП ДЕЙСТВИЕМ
   (спел — и бей) и держатся ДВА раунда (SONG_ROUNDS):

     Качевый риф       — всем своим +2 к броску атаки
     Колкая подъёбочка — всем врагам −2 к броску атаки
                         (ключ funeral_march, бывший Похоронный марш)

   Срок меряем раундами, а не ходами врага: песня звучит на весь раунд, а
   не догоняет каждого по очереди. Это отличает её от Присутствия и
   обморожения, где срок висит на конкретном враге.

   Барду нужен ИНСТРУМЕНТ: без него он не поёт, как и не дерётся.
   ══════════════════════════════════════════════════════════════════════ */

var SONG_COST   = 5;      /* Настроения за песню */
var SONG_ROUNDS = 2;      /* держится ДВА раунда. Два поставили, когда песня
                             ещё стоила целого хода: за один раунд она его
                             не окупала — бард пел вместо того, чтобы бить,
                             и партия с ним побеждала РЕЖЕ. Теперь песня —
                             доп действие (спел — и бей), срок остался. */
var SONG_BONUS  = 2;      /* своим +2 к броску */
var SONG_MALUS  = 2;      /* врагам −2 к броску */

var SONGS = {
    inspiring_riff: {name:'Бодрящий фон',target:'allies',icon:'assets/gear/spells/inspiring_riff_buff.webp'},
    groovy_riff:  { name: 'Качевый риф',      target: 'allies',
                    atk:  SONG_BONUS, def: SONG_BONUS, icon: 'assets/gear/spells/groovy_riff.webp' },
    funeral_march:{ name: 'Колкая подъёбочка', target: 'enemies',
                    atk: -SONG_MALUS, def: -SONG_MALUS, icon: 'assets/gear/spells/diss_track.webp' }
};

/* ══════════════════════════════════════════════════════════════════════
   ИСПОЛНЕНИЕ ПЕСНИ — БРОСОК, А НЕ АВТОМАТ

   Раньше песня всегда ложилась целиком: нажал — получил. Ни промаха, ни
   крита, в отличие от обычной атаки. Теперь бард КИДАЕТ, и от броска
   зависит, сколько от песни достанется:

     мимо нот              промах, песня не ложится вовсе
     криво сыграл          половина, но мелодия узнаваема
     отличное исполнение   полная величина
     виртуозное            крит: столько же сверху, сколько даёт крит

   Порог крита тот же, что у обычного броска героя; пороги промаха и
   половины — свои, ниже боевых (см. SONG_MISS и SONG_HALF). Крит
   считается ОТ ТОЙ ЖЕ силы крита, что и в бою.
   ══════════════════════════════════════════════════════════════════════ */

/* Пороги исполнения. У бафов и дебафов они СВОИ, ниже боевых, и намеренно:
   провалить баф обиднее, чем промахнуться мечом. Мечом махнёшь ещё раз в
   следующем раунде, а песня стоит действия и пяти Настроения — терять
   всё это на кубике было слишком дорого.

   Было 8 и 13, стало 4 и 8: промах теперь редкость, а не рутина. (Боевые
   пороги — 7 и 11, T.graze и T.hit.)
   Эти же пороги возьмут будущие заклинания-бафы, когда появятся. */
var SONG_MISS = 4;      /* ниже — мимо нот */
var SONG_HALF = 8;      /* ниже — криво, но узнаваемо */

/* Фортуна: заряды привязаны к бою и выдающему барду. Использованные
   квитанции храним до конца боя: повтор доставки не возвращает заряд. */
function fortuneCharges(who, world) {
    var all = (who || {}).fortuneCharges || {};
    return Object.keys(all).filter(function (id) {
        return all[id] && !all[id].spent && num(all[id].battleNo) === num((world || {}).battleNo);
    }).sort();
}
function fortunePending(op) { return !!op && op.phase !== 'done'; }
/* Только выбранная игроком атака/лечение с броском. Защита, песни,
   перехваты, удары вслед и способности без броска заряд сохраняют. */
function fortuneActionEligible(kind, targetType, spell) {
    return kind === 'attack' && (targetType === 'enemy' && (!spell || spell.subtype === 'attack')
        || targetType === 'player' && !!spell && spell.subtype === 'heal');
}

var PAID_BARD_SONGS={inspiring_riff:10,fortune:15};
function learnedBardSongs(player){
    return Array.from(new Set(Object.values((player || {}).learnedSongs || {}).filter(id=>Object.prototype.hasOwnProperty.call(PAID_BARD_SONGS,id))));
}
function knowsBardSong(player,id){return ['groovy_riff','funeral_march'].includes(id) || learnedBardSongs(player).includes(id);}
function planLearnSong(player,id){
    var price=PAID_BARD_SONGS[id],p=player || {};
    if(p.cls!=='bard' || !price || knowsBardSong(p,id) || num(p.gold)<price)return null;
    return {gold:num(p.gold)-price,learnedSongs:learnedBardSongs(p).concat(id)};
}

function whyCantFortune(who, world) {
    if(!knowsBardSong(who,'fortune'))return 'Сначала купите песню «Госпожа Удача» в разделе «Магия»';
    if(tacticalTurn(world))return 'Сейчас доступен только дополнительный обычный выстрел';
    var w = who || {}, env = world || {};
    if (w.cls !== 'bard') return 'Петь умеет только бард';
    if (!bardInstrument(w)) return 'Нужен музыкальный инструмент';
    if (num(w.hp) <= 0 || heroActionControlled(w,env)) return 'Нельзя действовать под контролем или после смерти';
    if (num(w.resource) < 1) return 'Нужно хотя бы 1 настроение';
    if (usedToday(w, 'fortuneUsedDay', env)) return 'Уже исполнено сегодня';
    if (inCombat(env) && num(w.mainActionRound) === (num(env.round) || 1)) return 'Основное действие потрачено';
    if (fortunePending(w.pendingFortuneAttack) || doubleShotPending(w.pendingDoubleShot)
        || retreatPending(w.pendingRetreat) || w.pendingApproach) return 'Сначала завершите начатое действие';
    return '';
}
function planFortuneGrant(who, world, targetId, id, turn) {
    if (whyCantFortune(who, world) || !targetId || !id) return null;
    return { mainActionRound:num(world.round) || 1, fortuneUsedDay:num(world.day),
        fortuneGrant:Object.assign({}, turn || {}, { id:id, targetId:targetId, phase:'pending',
            battleNo:num(world.battleNo), day:num(world.day) }) };
}
function startFortuneChoice(who, world, input, virtual) {
    var charge = fortuneCharges(who, world)[0];
    if (!charge) return null;
    return { chargeId:charge, mode:virtual ? 'virtual' : 'manual', stage:'choice',
        first:input, current:input, rerolled:false };
}
function rerollFortune(choice, input) {
    if (!choice || choice.stage !== 'choice' || choice.mode !== 'virtual' || choice.rerolled) return null;
    return Object.assign({}, choice, { current:input, rerolled:true });
}
function acceptFortune(who, world, choice, manualReroll, keepUnused) {
    if (!choice || choice.stage !== 'choice' || fortuneCharges(who, world).indexOf(choice.chargeId) < 0) return null;
    var charges = Object.assign({}, who.fortuneCharges);
    var rerolled = choice.mode === 'manual' ? !!manualReroll : !!choice.rerolled;
    /* Двойной выстрел: принятие без переброса оставляет заряд для второй
       стрелы или следующего действия. Остальные умения сохраняют своё правило. */
    if (!keepUnused || rerolled) charges[choice.chargeId] = Object.assign({}, charges[choice.chargeId], { spent:true });
    return { fortuneCharges:charges, choice:Object.assign({}, choice, { stage:'accepted',
        rerolled:rerolled }) };
}
function fortuneRollId(op) {
    return op.fortune && op.fortune.rerolled && op.fortune.mode === 'virtual' ? op.id + '-reroll' : op.id;
}
/* Один расчёт предварительного и окончательного результата. Снимок attack
   сохраняется ДО показа числа: цель, оружие и усиления между попытками те же. */
function fortuneAttackPlan(attack, raw, who, world) {
    var a = attack, p = who || {}, c = a.choice || {}, sp = a.spell;
    if(heroActionControlled(p,world || {}))return null;
    var hands=Object.assign({},p,p.slots || {});
    if(!sp && a.input.target.kind==='enemy' && wolfContactBlocks(a.playerId,p,world,a.targetId))return null;
    var lockedTarget=interceptedTarget(p,world);
    if(!sp && lockedTarget && (a.targetId!==lockedTarget || c.power==='sweep'))return null;
    if(!sp && whyCantAttack(hands,!!a.moveRequestId && interceptReplyReady(p,world,a.targetId,a.moveRequestId)))return null;
    if(!sp && !(a.moveRequestId && interceptReplyReady(p,world,a.targetId,a.moveRequestId)) && a.input.target.kind==='enemy' && isMeleeAttack(hands) &&
        isMeleeEnemy((world.enemies || {})[a.targetId]) &&
        !canEngageMelee(a.playerId,world.enemies || {},a.targetId))return null;
    var bonus=tacticalTurn(world,a.playerId);
    if(bonus && (!tacticalReady(p,world,a.playerId) || a.bonusId!==bonus.bonusId || sp || c.skill || c.power || c.empower || a.input.target.kind!=='enemy'))return null;
    var result = resolveRoll(Object.assign({}, a.input, { roll:raw, world:a.world }));
    var facts = { mainActionRound:num(world.round) || 1 };
    if(a.moveRequestId) {
        if(sp || !movementAttackReady(p,world,a.targetId,a.moveRequestId))return null;
        if(interceptReplyReady(p,world,a.targetId,a.moveRequestId))facts.interceptReply=Object.assign({},p.interceptReply,{consumed:true});
        else facts.pendingRetreat=Object.assign({},p.pendingRetreat,{attackConsumed:true});
    }
    if (a.input.target.kind === 'enemy' && shieldActive(Object.assign({},p,{battleNo:world.battleNo}))) {
        if (!a.endShieldConfirmed) return null;
        Object.assign(facts,planShieldAttack(p,world));
    }
    if (!sp || !lockedTarget && !(sp.subtype === 'heal' && a.input.target.kind === 'player')) facts.targetId = a.targetId;
    var resource = num(p.resource), power = num(p.power);
    if (sp && resourceCost(sp.manaCost)) {
        var key = a.resourceKind === 'mana' ? 'mp' : 'resource';
        if (num(p[key]) < resourceCost(sp.manaCost)) return null;
        facts[key] = num(p[key]) - resourceCost(sp.manaCost);
        if (key === 'resource') resource = facts[key];
    }
    if (a.resourceKind === 'mood') facts.resource = moodAfterAttack(resource);
    if (c.skill === 'hamstring') {
        if (!canHamstring(Object.assign({},hands,{id:a.playerId}),world)) return null;
        result.hamstring = true;
        Object.assign(facts, planHamstring(world, a.id));
    }
    result.sneaky = !sp && !result.hamstring && a.input.attacker.isRogue && !!a.sneaky;
    if (result.sneaky) facts.sneakNextHit = false;
    if (c.power) {
        if (!canPowerStrike({ cls:a.input.attacker.cls, resource:resource })) return null;
        var ps = a.powerPlan || planPowerStrike({ who:{ cls:a.input.attacker.cls }, twoHanded:a.twoHanded,
            mode:c.power, heroId:a.playerId, enemies:a.enemies, targetId:a.targetId });
        scaleDamage(result, ps.mult);
        result.powerKind = ps.kind;
        facts.resource = resource - POWER_STRIKE_COST;
    }
    if (c.empower) {
        if (!canUseEmpower(a.input.attacker.cls) || !canEmpower(power, c.empower)) return null;
        var ep = planEmpower(a.powerBefore, c.empower);
        if (power < ep.spent) return null;
        applyEmpowerResult(result, ep);
        power -= ep.spent;
    }
    if (a.input.attacker.cls === 'mage') facts.power = powerAfterCast(power, sp && sp.manaCost,
        a.input.attacker.total.int, !!(sp && sp.cantrip));
    else if (a.input.attacker.cls === 'priest') facts.power = faithAfterCast(power, sp);
    if(bonus)delete facts.mainActionRound;
    return { result:result, facts:facts };
}

function songOutcome(total, critThreshold) {
    var t = num(total);
    if (t >= num(critThreshold || 20)) return 'virtuoso';
    if (t >= SONG_HALF) return 'clean';
    if (t >= SONG_MISS) return 'sloppy';
    return 'miss';
}

var SONG_LABEL = {
    miss:     'Мимо нот',
    sloppy:   'Криво сыграл, но мелодия узнаваема',
    clean:    'Отличное исполнение',
    virtuoso: 'Виртуозное исполнение'
};

/* Во сколько раз ложится песня. Крит добавляет столько же, сколько в бою. */
function songPower(outcome, critPower) {
    if (outcome === 'miss') return 0;
    if (outcome === 'sloppy') return 0.5;
    if (outcome === 'virtuoso') return 1 + (num(critPower) || 0.5);
    return 1;
}

/* Итоговая поправка песни: базовая величина, умноженная на исполнение.
   Округляем ОТ НУЛЯ, чтобы половина от -2 осталась -1, а не нулём. */
function songEffectSize(base, outcome, critPower) {
    var k = songPower(outcome, critPower);
    var v = num(base) * k;
    return v > 0 ? ceilGame(v) : -ceilGame(-v);
}

/* Может ли бард спеть: класс, инструмент, Настроение. */
/* Бодрящий фон хранится на исполнителе, отдельно от короткого риффа. */
var INSPIRING_COST = 10, INSPIRING_ROUNDS = 3;
function heroControlStamps(p, world) {
    var out=[];
    CONTROL_KEYS.forEach(function(k){if(controlLeft(p,k)>0)out.push(k+':'+(p[k].instanceId||p[k].setTurn||0));});
    (p.effects||[]).forEach(function(e){
        if(!['while','permanent'].includes(e.duration) && (e.control===true || e.preventsActions===true || CONTROL_KEYS.indexOf(e.id)>=0) && isEffectActive(e,num(world.round)))
            out.push(e.id+':'+(e.instanceId||e.setTurn||e.setRound||0));
    });
    return out;
}
function heroActionControlled(p, world) {
    return wolfHolding(p,world) || isStunned(p) || isDisoriented(p) || controlLeft(p,'cryostasis')>0 || (p.effects||[]).some(function(e){
        return (e.preventsActions===true || ['stun','cryostasis','disorientation'].indexOf(e.id)>=0) && isEffectActive(e,num(world.round)) && !suppressInspiringEffect(e,world).suppressed;
    });
}
var WAIT_EFFECT_MESSAGE='На вас подействовал эффект, изменивший HP или ману. Перенести ход нельзя';
var WAIT_CONTROL_MESSAGE='Перенести ход нельзя: персонаж находится под контролем. Можно только закончить ход';
function ownTurnKey(world){var h=((world || {}).queue || [])[0] || {};return h.ownTurnId || h.turnId || '';}
function whyCantWait(player,world,playerId){
    var p=player || {},w=world || {},head=(w.queue || [])[0],round=num(w.round)||1;
    if(!head || head.type!=='player' || head.id!==(playerId || p.id))return 'Сейчас не ваш ход';
    if(p.cls==='warrior'&&shieldActive({...p,battleNo:w.battleNo}))return 'Вы сейчас активно обороняетесь и не можете отложить ход';
    if(head.bonusAttack)return 'Дополнительный выстрел нельзя откладывать';
    if(heroActionControlled(p,w))return WAIT_CONTROL_MESSAGE;
    if(num(p.hp)<=0)return 'Персонаж без сознания';
    if(p.waitEffectTurn && p.waitEffectTurn===ownTurnKey(w))return WAIT_EFFECT_MESSAGE;
    if(num(p.waitRound)===round && num(p.waitBattle)===num(w.battleNo))return 'В этом раунде вы уже откладывали ход';
    if(num(p.mainActionRound)===round || num(p.extraActionRound)===round
        || num(p.sneakHitBattle)===num(w.battleNo) && num(p.sneakHitRound)===round)return 'Вы уже совершили действие. Перенести ход нельзя';
    if(woundTurnPending(p,w) || p.pendingDefense || p.pendingIntercept || p.pendingBreakawayAttack || p.pendingApproach
        || retreatPending(p.pendingRetreat) || doubleShotPending(p.pendingDoubleShot) || fortunePending(p.pendingFortuneAttack)
        || p.selfSkillReceipt?.phase==='pending' || p.fortuneGrant?.phase==='pending' || p.faithManaReceipt?.phase==='pending')return 'Сначала дождитесь завершения текущего действия';
    return '';
}
function waitEffectFacts(before,after,world,playerId){
    var w=world || {},head=(w.queue || [])[0],p=before || {},n=after || {};
    if(!head || head.type!=='player' || head.id!==playerId || !ownTurnKey(w))return {};
    return num(p.hp)!==num(n.hp) || num(p.mp)!==num(n.mp) ? {waitEffectTurn:ownTurnKey(w)} : {};
}
function planWait(player,world,playerId){
    var why=whyCantWait(player,world,playerId);if(why)return {ok:false,why:why};
    var q=world.queue.map(function(x){return Object.assign({},x);}),head=q.shift();
    head.ownTurnId=head.ownTurnId || head.turnId; var bonus=q.findIndex(function(x){return x.bonusAttack;});q.splice(bonus<0?q.length:bonus,0,head);
    return {ok:true,queue:q,facts:{waitRound:num(world.round)||1,waitBattle:num(world.battleNo)}};
}
var songClockOffset=0;
function setSongClockOffset(ms){songClockOffset=Number.isFinite(ms)?ms:0;}
function songNow(w){return Number.isFinite(w?.songClockMs)?w.songClockMs:Date.now()+songClockOffset;}
function inspiringActive(p, world) {
    var s=p&&p.inspiringSong,w=world||{};
    if(!s || num(p.hp)<=0 || num(s.battleNo)!==num(w.battleNo) || (s.endsAt!=null ? !(num(s.endsAt)>songNow(w)) : num(s.until)<num(w.round)))return false;
    var original=s.controlStamps||[];
    return !heroControlStamps(p,w).some(function(x){return original.indexOf(x)<0;});
}
function inspiringProtection(world) {
    var w=world||{},sources=[],chance=0,seconds=0,rounds=0;
    Object.keys(w.players||{}).forEach(function(id){
        var p=w.players[id];if(!inspiringActive(p,w))return;
        sources.push(id);chance=Math.max(chance,num(p.inspiringSong.chance));
        if(p.inspiringSong.endsAt!=null)seconds=Math.max(seconds,Math.ceil((p.inspiringSong.endsAt-songNow(w))/1000));
        else rounds=Math.max(rounds,num(p.inspiringSong.until)-num(w.round)+1);
    });
    const counter=[seconds?seconds+' с':'',rounds?rounds+' р.':''].filter(Boolean).join(' / ');
    return {active:sources.length>0,sources:sources,chance:chance,left:Math.max(seconds,rounds),counter};
}
function whyCantInspiring(p,world) {
    if(tacticalTurn(world))return 'Сейчас доступен только дополнительный обычный выстрел';
    if(!p || p.cls!=='bard')return 'Петь умеет только бард';
    if(num(p.hp)<=0 || heroActionControlled(p,world))return 'Контроль или потеря сознания не позволяют исполнить песню';
    if(p.nightLock)return 'Сначала завершите ночёвку';
    if(!bardInstrument(p))return 'Нужен музыкальный инструмент';
    if(num(p.resource)<INSPIRING_COST)return 'Нужно 10 Настроения';
    return '';
}
/* Бодрящий фон — обычное побочное действие. Без лимита на бой:
   каждый запуск стоит 10 Настроения и занимает общий слот доп. действия.
   Если игрок согласился оплатить его основным, фиксируем mainActionRound. */
function planInspiring(p,world,total,critThreshold,id,cue,via) {
    if(whyCantInspiring(p,world))return null;
    var outcome=songOutcome(total,critThreshold),chance=outcome==='virtuoso'?75:outcome==='clean'?50:outcome==='sloppy'?25:0;
    var actionFacts=inCombat(world)?(via==='main'?{mainActionRound:num(world.round)||1}:planExtraAction(world)):{};
    return {outcome:outcome,chance:chance,relief:chance===75?2:chance?1:0,
        facts:Object.assign({resource:num(p.resource)-INSPIRING_COST},actionFacts,
            {inspiringSong:chance?{id:id,chance:chance,
                 ...(cue?{trackIndex:cue.trackIndex,startedAt:cue.startedAt,endsAt:cue.endsAt,performanceId:cue.performanceId||id}:{until:num(world.round)+INSPIRING_ROUNDS-1}),battleNo:num(world.battleNo)}:null})};
}
function shortenHeroControl(p,world,amount) {
    var facts={};
    CONTROL_KEYS.forEach(function(k){
        if(controlLeft(p,k)<=0)return;
        var end=controlUntil(p[k])-amount;
        facts[k]=end<=completedEnemyTurns(p)?null:Object.assign({},p[k],{untilTurn:end});
    });
    if(p.effects)facts.effects=p.effects.map(function(e){
        if(!(e.control===true || CONTROL_KEYS.indexOf(e.id)>=0) || !isEffectActive(e,num(world.round)))return e;
        if(e.duration==='turns')return Object.assign({},e,{turnsLeft:Math.max(0,num(e.turnsLeft)-amount)});
        if(typeof e.duration==='number')return Object.assign({},e,{duration:Math.max(0,num(e.duration)-amount)});
        return e;
    }).filter(function(e){return e.duration==='turns'?num(e.turnsLeft)>0:e.duration!==0;});
    return facts;
}
function suppressInspiringEffect(e,world) {
    if(!e || e.kind!=='debuff' || !['while','permanent'].includes(e.duration) || !inspiringProtection(world).active)return e;
    return Object.assign({},e,{suppressed:true,modifiers:{},tooltip:(e.tooltip||e.name||e.id)+' · Подавлено: Бодрящий фон'});
}
function planHeroControl(p,world,key,turns,eventId,roll) {
    if(!p || num(p.hp)<=0 || CONTROL_KEYS.indexOf(key)<0 || !eventId || !(num(turns)>0))return null;
    if((p.controlChecks||{})[eventId])return null;
    var protection=inspiringProtection(world),blocked=num(roll)<protection.chance;
    var facts={controlChecks:Object.assign({},p.controlChecks)};
    facts.controlChecks[eventId]={blocked:blocked,roll:num(roll),chance:protection.chance,key:key,interrupted:!blocked && inspiringActive(p,world)};
    if(!blocked){facts[key]={setTurn:num(p.turnNo),untilTurn:num(p.turnNo)+num(turns),instanceId:eventId};facts.inspiringSong=null;}
    return {facts:facts,blocked:blocked};
}
function bardInstrument(who,items) {
    var key=equippedHand(who,'mainhand');if(!key)return '';
    var item=(items || globalItems())[key];
    return item ? (equipmentKind(item)==='instrument' ? key : '')
        : (hasKeyword([key],['lute','instrument','harp','flute','drum']) ? key : '');
}
function canSing(who, song) {
    if (!who || who.cls !== 'bard') return false;
    if (!SONGS[song]) return false;
    if (!bardInstrument(who)) return false;      /* нечем играть */
    return num(who.resource) >= (song==='inspiring_riff'?INSPIRING_COST:SONG_COST);
}

/* Почему нельзя — коротким текстом для интерфейса. */
function whyCantSing(who, song) {
    if (!who || who.cls !== 'bard') return 'Петь умеет только бард';
    if (!SONGS[song]) return 'Такой песни нет';
    if (!bardInstrument(who))
        return 'Вы видели мои руки? Они созданы для музыки и любви, а не для мордобоя';
    if (num(who.resource) < (song==='inspiring_riff'?INSPIRING_COST:SONG_COST)) return 'Не хватает Настроения';
    return '';
}

/* Факты песни: кому и до какого раунда. Пишутся тем, на кого она легла. */
/* Факт спетой песни. ВЕЛИЧИНА КЛАДЁТСЯ СЮДА: она зависит от броска на
   исполнение, а не от самой песни. Без неё крит и кривая игра ничего не
   меняли — songModifier брал базовое значение, и виртуоз давал столько же,
   сколько промах.

   Ноль величины — песня не легла: факт не ставим вовсе. */
function planSong(song, round, size, battleNo) {
    var s = SONGS[song];
    if (!s) return null;
    var v = (size === undefined) ? num(s.atk) : num(size);
    if (!v) return { target: s.target, facts: null };
    return { target: s.target,
             /* until — ПОСЛЕДНИЙ раунд, когда песня ещё звучит, поэтому
                минус один: раунд исполнения уже входит в SONG_ROUNDS.
                Без этого песня жила на раунд дольше правила — счётчик
                показывал 3 при SONG_ROUNDS = 2. */
             /* Номер боя пишем рядом: без него песня переживала конец
                драки и оживала в первом раунде следующей. */
             facts: { song: { id: song, until: num(round) + SONG_ROUNDS - 1,
                              size: v, battleNo: num(battleNo) } } };
}

/* ЗВЕРЬ НЕ ПОНИМАЕТ РЕЧИ.

   Демотивирующая песня — это насмешка словами. Волк, крыса и прочая
   нечисть слов не разбирают, значит и обидеться не могут: песня звучит,
   действие и Настроение тратятся, а эффекта нет.

   На своих это не распространяется: подбадривающая песня действует на всю
   партию, там речь понимают все.

   Правило живёт ЗДЕСЬ, а не в клиенте: его должны одинаково понимать и
   телефон, и дашборд, и симулятор. */
function songAffects(enemy) {
    return !!(enemy && enemy.human !== false);
}
function songDeafTargets(enemies) {
    var out = [];
    for (var id in (enemies || {})) {
        if (!songAffects(enemies[id])) out.push(id);
    }
    return out;
}

/* Действует ли песня прямо сейчас.

   ПЕСНЯ ПРИВЯЗАНА И К БОЮ, а не только к раунду. Раунды в каждом бою
   начинаются заново, и песня, спетая в третьем раунде прошлой драки,
   оживала в первом раунде следующей: значок висел, прибавка работала.

   Номер боя пишется вместе с песней. У старых записей поля нет — их
   считаем действующими по-прежнему, только по раунду: читающая сторона
   обязана переживать отсутствие новых полей. */
function songActive(who, round, battleNo) {
    var sg = (who || {}).song;
    if (!sg || !SONGS[sg.id]) return false;
    if (sg.battleNo !== undefined && battleNo !== undefined
        && num(sg.battleNo) !== num(battleNo)) return false;
    return num(sg.until) >= num(round);
}

/* Поправка к броску от песни. Плюс своим, минус врагам — знак уже
   заложен в самой песне, отдельного правила не нужно. */
/* Поправка от песни — СЫГРАННАЯ, а не базовая. У старых записей поля size
   нет, для них берём базовую: правило совместимости, читающая сторона
   обязана переживать отсутствие новых полей. */
function songModifier(who, round, battleNo) {
    if (!songActive(who, round, battleNo)) return 0;
    var f = who.song;
    return f.size !== undefined ? num(f.size) : num(SONGS[f.id].atk);
}

/* Эффект для показа: иконка, подпись, сколько осталось. */
/* Значок песни в строке эффектов. Показываем СЫГРАННУЮ величину и сколько
   раундов осталось: раньше подпись врала — при кривом исполнении она всё
   равно обещала полную прибавку. */
function songEffect(who, round, battleNo) {
    if (!songActive(who, round, battleNo)) return null;
    var s = SONGS[who.song.id], left = num(who.song.until) - num(round) + 1;
    var size = songModifier(who, round, battleNo);
    return { id: 'song', kind: size > 0 ? 'buff' : 'debuff',
             name: s.name, icon: s.icon, counter: left,
             tooltip: s.name + ': ' + (size > 0 ? '+' : '') + size
                      + ' к броскам атаки и защиты, осталось раундов ' + left,
             modifiers: { atk: size, def: size } };
}

/* ==========================================================================
   9. МЕСТЬ  (раздел 5)
   Возвращает ТОЛЬКО факты для записи во врага. Никаких «сбросить чужой флаг».
   ========================================================================== */

/* ══════════════════════════════════════════════════════════════════════
   РАЗРЫВ БЛИЖНЕГО БОЯ

   Бросить противника, с которым уже дерёшься, теперь стоит удара вслед.

   ОТДЕЛЬНОГО БРОСКА «СРАБОТАЛ ЛИ ПЕРЕХВАТ» НЕТ. Уходящего бьют обычной
   атакой, и она сама решает: ПОПАЛ — ЗНАЧИТ НЕ ПУСТИЛ. Так правило не
   заводит второй расчёт рядом с уже существующим.

   ЖЕЛАНИЕ И ЦЕЛЬ — РАЗНЫЕ ВЕЩИ. Раньше Месть сразу переписывала
   `aggroTargetId`, и враг оказывался на тыловике ещё до того, как его
   попытались удержать. Теперь желание живёт отдельным полем
   `retargetIntent`, а фактическая цель меняется ТОЛЬКО после промаха
   удерживающей атаки.

   ЩИТ НЕ СОЗДАЁТ ПОВОДА УЙТИ. Сначала нужна обычная причина сорваться в
   тыл — мало HP у дальнего или Месть за серию. Глухая оборона лишь делает
   уход вероятнее: бить в поднятый щит (+6 к защите воина) никому не
   хочется.
   ══════════════════════════════════════════════════════════════════════ */


/* Проверка мести совершается на попадании. В начале хода исполняется
   сохранённое намерение без второй вероятности 50/75. */
var RETARGET_CHANCE=.15, RETARGET_CHANCE_SHIELDED=.25;
function revengeStep(enemy) {var e=enemy || {};return e.human!==false && (e.isUnique || e.isBoss) ? 10 : 15;}
function retargetChance(p) {
    p=p || {};
    var count=Math.max(0,num(p.count)), low=p.attackerHpPercent!=null && num(p.attackerHpPercent)<30;
    return Math.min(100,count*revengeStep(p.enemy)+(p.currentTargetShielded || low ? 25 : 0))/100;
}
function decideRetarget(p) {
    p=p || {};
    var chance=retargetChance(p), r=p.randomValue==null ? (p.rng || Math.random)() : p.randomValue;
    return {chance:chance,leave:r<chance,roll:Math.floor(r*100)+1};
}
function planRevengeRetarget(p) {return resolveRevenge(p);}

/* ЕСТЬ ЛИ ОТ КОГО ОТРЫВАТЬСЯ.

   Одно правило на обе стороны: и когда уходит враг, и когда уходит игрок.
   Решение уходить принимается по-разному — враг исполняет намерение,
   а игрок выбирает движение сам, — но ДАЛЬШЕ всё одинаково: прежний противник получает
   попытку удержать, и его бросок решает.

   Разрыва НЕТ, когда:
     уходит дальний — он ни с кем не связан, он и так в тылу (роль, не класс);
     уход заклинанием — маг не подходил вплотную;
     прежней цели нет или она мертва — держать некому, переход бесплатный;
     цель не меняется;
     цель сменили НЕ решением уходящего.

   Последнее — про принудительный перевод: массовое агро воина, Присутствие
   разбойника, старый перехват на подходе. Там боец не выбирал, и наказывать
   его не за что. Отличаем по ПРИЧИНЕ: она и так пишется рядом с целью, а
   отдельный флаг «ушёл сам» однажды забыли бы поставить. */

var FORCED_AGGRO_MARKS = ['Присутствие', 'МАСС АГР', 'Перехвачен', 'Удержан'];

function isForcedChange(reason) {
    var r = String(reason || '');
    if (!r) return false;
    for (var i = 0; i < FORCED_AGGRO_MARKS.length; i++) {
        if (r.indexOf(FORCED_AGGRO_MARKS[i]) !== -1) return true;
    }
    return false;
}

/* Отход в тыл — отдельное действие, не смена цели перед атакой. Агро
   недостаточно: удар вслед получает только враг с фактическим контактом. */
function hasRetreatSkill(who) {
    who = who || {};
    return isBowArcher(who) || who.cls === 'mage'
        || who.cls === 'priest';
}
function retreatHolders(enemies, playerId) {
    return (enemies || []).filter(function (e) {
        return heroInMeleeWith(e,playerId);
    });
}
/* Применять только после всех промахов. Чужие цели/контакты не меняются. */
function releaseHeroContacts(enemies,playerId,holders) {
    var next=Object.assign({},enemies || {});
    (holders || Object.keys(next)).forEach(function(id){
        var e=next[id];if(!e || !heroInMeleeWith(e,playerId))return;
        next[id]=Object.assign({},e,{meleeContactId:null,hasEngagedTarget:false},
            e.aggroTargetId===playerId?{aggroTargetId:null,aggroReason:null}:{},
            e.retargetIntent && e.retargetIntent.targetId===playerId?{retargetIntent:null}:{});
    });
    return next;
}
function canRetreatReaction(enemy, playerId) {
    return retreatHolders([enemy], playerId).length > 0 && canEnemyAttackTarget(enemy, playerId);
}
function safeRetreatAvailable(who, world) {
    return isBowArcher(who) && (who.safeRetreatBattle == null
        || Number(who.safeRetreatBattle) !== num((world || {}).battleNo));
}
function retreatPending(op) {
    return !!op && ['queued', 'active', 'finishing'].indexOf(op.phase) >= 0;
}
function whyCantRetreat(who, world, via) {
    who = who || {}; world = world || {};
    if (!hasRetreatSkill(who)) return 'Отступление доступно лучнику с луком, магу и жрецу';
    if (num(who.hp) <= 0) return 'Вы без сознания';
    if (wolfHolding(who,world) || isStunned(who) || isRooted(who)) return 'Контроль не позволяет отступить';
    var head = (world.queue || [])[0];
    if (!head || head.type !== 'player' || head.id !== who.id) return 'Сейчас не ваш ход';
    if (retreatPending(who.pendingRetreat)) return 'Дождитесь завершения отступления';
    if (who.cls==='priest' && via!=='extra') {
        if (num(who.mainActionRound)===(num(world.round)||1)) return 'Главное действие уже потрачено';
    } else if (!hasExtraAction(who, world)) return whyNoExtraAction(who, world);
    if (!retreatHolders(Object.keys(world.enemies || {}).map(function (id) {
        return Object.assign({}, world.enemies[id], { id: id });
    }), who.id).length && !(who.cls==='priest' && getRole(who)==='front')) return 'Вас никто не держит в ближнем бою';
    return '';
}
/* Жрец выбирает цену простого движения: главное либо дополнительное.
   Сближение с ударом резервирует главное; стоимость удара повторно не платится.
   Удержание/успешный перехват завершает ход, как при подходе для атаки. */
function whyCantAdvance(who, world, targetId, via) {
    var p=who || {}, w=world || {}, e=(w.enemies || {})[targetId];
    if(p.cls!=='priest')return 'Выбор позиции доступен жрецу';
    if(num(p.hp)<=0)return 'Вы без сознания';
    if(wolfHolding(p,w)||isStunned(p)||isRooted(p))return 'Контроль не позволяет двигаться';
    var head=(w.queue || [])[0];
    if(!head || head.type!=='player' || head.id!==p.id)return 'Сейчас не ваш ход';
    if(via==='extra') { if(!hasExtraAction(p,w))return whyNoExtraAction(p,w); }
    else if(num(p.mainActionRound)===(num(w.round)||1))return 'Главное действие уже потрачено';
    if(retreatPending(p.pendingRetreat))return 'Дождитесь завершения движения';
    if(!e || !enemyAlive(e))return 'Выберите живого противника';
    if(whyCantMeleeTarget(p.id,targetId,w.enemies))
        return 'Рядом с вами уже четыре противника';
    return '';
}
function isMeleeAttack(who, spell) {
    if(spell)return false;
    if(who && who.cls==='archer')return !isBowArcher(who);
    var p=who || {}, mh=p.mainhand || (p.slots || {}).mainhand || '';
    return hasKeyword(keysOf(mh),WEAPON_KEYS.frontal.concat(WEAPON_KEYS.stealth))
        || (!mh && canFightUnarmed(p));
}
function planRetreat(who, world, via) {
    var facts = who.cls==='priest' && via!=='extra' ? {mainActionRound:num((world || {}).round)||1,shotsLeft:0} : planExtraAction(world);
    if (safeRetreatAvailable(who, world)) facts.safeRetreatBattle = num((world || {}).battleNo);
    return facts;
}
/* Сближение с ударом резервирует главное действие. Продолжить можно только
   этот удар по этой цели в том же ходу; повторная загрузка не даёт второй. */
/* A stopped move does not buy an extra action. This receipt only permits the
   mover's still available ordinary attack against the participant who stopped it. */
function interceptedTarget(who,world) {
    var p=who||{},w=world||{},r=p.interceptReply;
    return r && num(r.battleNo)===num(w.battleNo) && p.targetId===r.targetId
        && enemyAlive((w.enemies||{})[r.targetId]) ? r.targetId : '';
}
function interceptReplyReady(who,world,targetId,requestId) {
    var p=who||{},w=world||{},r=p.interceptReply,head=(w.queue||[])[0];
    return !!r && !r.consumed && num(p.hp)>0 && !heroActionControlled(p,w)
        && r.targetId===targetId && (!requestId || r.reqId===requestId)
        && head?.type==='player' && head.id===r.playerId && (head.turnId||null)===(r.turnId||null)
        && num(w.battleNo)===num(r.battleNo) && (num(w.round)||1)===num(r.round)
        && (num(p.mainActionRound)!==(num(w.round)||1) || r.reservedMain===true)
        && enemyAlive((w.enemies||{})[targetId]);
}
function movementAttackReady(who, world, targetId, requestId) {
    if(interceptReplyReady(who,world,targetId,requestId))return true;
    var p=who || {},w=world || {},op=p.pendingRetreat,head=(w.queue || [])[0];
    return !!op && op.mode==='attack' && op.phase==='done' && !op.held && !op.rejected
        && op.positionApplied && !op.attackConsumed && op.targetId===targetId
        && (!requestId || requestId===op.reqId) && num(p.hp)>0 && p.cls==='priest'
        && head && head.type==='player' && (head.turnId || null)===(op.turnId || null)
        && num(op.battleNo)===num(w.battleNo) && num(op.round)===(num(w.round)||1);
}
function canBreakaway(p) {
    var o = p || {};
    if (o.action === 'spell' || o.newTargetInContact) return false; /* смена цели рядом — не отход */
    if (o.moverRole === 'back') return false;        /* дальний ни от кого не уходит */
    if (!o.oldTargetId) return false;                /* не с кем было драться */
    if (!o.oldTargetAlive) return false;             /* переход бесплатный */
    if (!o.newTargetId || o.newTargetId === o.oldTargetId) return false;
    if (isForcedChange(o.reason)) return false;      /* увели силой, а не сам */
    return true;
}

/* Почему разрыва нет. Нужно подсказке Ведущему: «переход бесплатный, потому
   что старая цель мертва» понятнее, чем молчание. */
function whyNoBreakaway(p) {
    var o = p || {};
    if (o.action === 'spell') return 'Заклинание бой не разрывает';
    if (o.newTargetInContact) return 'Новая цель уже рядом';
    if (o.moverRole === 'back') return 'Дальний ни с кем не связан';
    if (!o.oldTargetId) return 'Прежнего противника не было';
    if (!o.oldTargetAlive) return 'Прежняя цель мертва — переход бесплатный';
    if (!o.newTargetId || o.newTargetId === o.oldTargetId) return 'Цель та же';
    if (isForcedChange(o.reason)) return 'Внимание перевели силой, а не сам';
    return '';
}

/* Удерживающая атака состоялась. Факты по её исходу.

   ПОПАЛ — ЗНАЧИТ НЕ ПУСТИЛ, и graze тоже попадание. Удержание решается ДО
   броска защиты врага: спарировал он урон или нет, побег всё равно сорван. */
function resolveBreakaway(p) {
    var hit = !!(p || {}).hit;
    if (hit) {
        return { held: true, facts: { retargetIntent: null,
                                      aggroReason: '⚔️ Удержан в ближнем бою' } };
    }
    var intent = (p || {}).intent || {};
    return { held: false, facts: { retargetIntent: null,
                                   aggroTargetId: intent.targetId || null,
                                   aggroReason: intent.reason || '💢 Вырвался' } };
}

/* Животное решает в начале своего хода. Последнее попадание хранится
   отдельно от контакта; одна сохранённая проверка на собственный ход. */
function isOrdinaryAnimal(e){return !!e && e.human===false && !(e.isUnique || e.isBoss);}
function planAnimalRetarget(p) {
    var o=p || {},e=o.enemy || {},last=e.animalLastRangedHit;
    if(!isOrdinaryAnimal(e) || !enemyAlive(e) || isEnemyDisabled(e) || !last?.attackerId
        || num(e.animalRetargetCheck?.turnNo)===num(e.turnNo)
        || !(o.roll>=0 && o.roll<1))return null;
    var target=(o.candidates || []).find(function(x){return x.id===last.attackerId && x.alive && !x.stealth;});
    if(!target || target.id===e.aggroTargetId)return {animalRetargetCheck:{turnNo:num(e.turnNo),skipped:true},retargetIntent:null};
    var success=o.roll<.5,check={attackerId:target.id,chance:50,roll:Math.floor(o.roll*100)+1,
        success:success,animal:true,automatic:false,count:1,turnNo:num(e.turnNo),round:num(o.round),
        eventId:'animal-'+num(o.battleNo)+'-'+num(e.turnNo)};
    return {animalRetargetCheck:check,revengeCheck:check,retargetIntent:success
        ?{targetId:target.id,kind:'animal',reason:'Животное переключается на последнего попавшего',setRound:num(o.round),check:check}:null};
}

/* Разумный ближний противник может искать обход обороны. Успешная
   месть уже выбрана раньше и имеет приоритет. Одна проверка на свой ход. */
function planShieldRetarget(p) {
    var o=p || {},e=o.enemy || {},w=o.world || {};
    if(isOrdinaryAnimal(e) || !enemyAlive(e) || isEnemyDisabled(e))return null;
    var key=String(num(w.battleNo))+':'+String(o.enemyId || e.id)+':'+String(num(e.turnNo));
    if(e.shieldRetargetCheck?.eventId===key)return null;
    var check={eventId:key,turnNo:num(e.turnNo),round:num(w.round),skipped:true};
    var facts={shieldRetargetCheck:check};
    if(e.retargetIntent?.targetId){check.reason='Сначала ранее выбранная месть';return facts;}
    var current=(o.candidates || []).find(function(c){return c.id===e.aggroTargetId && c.alive && !c.stealth;});
    if(!isMeleeEnemy(e) || !canEnemyMove(e) || !current || !heroInMeleeWith(e,current.id) || !targetShielded(current,w)){
        check.reason='Нет подвижного ближнего контакта с воином под обороной';return facts;
    }
    var targets=(o.candidates || []).filter(function(c){return c.id!==current.id && c.alive && !c.stealth && !targetShielded(c,w) && canEngageMelee(c.id,w.enemies || {},o.enemyId || e.id);});
    if(!targets.length){check.reason='Нет доступной другой цели';return facts;}
    var rng=typeof o.rng==='function'?o.rng:(function(){var values=[o.roll,o.choiceRoll];return function(){var v=values.shift();if(!(v>=0 && v<1))throw new Error('Missing shield-retarget roll');return v;};})();
    var roll=rng(),success=roll<.25;
    Object.assign(check,{skipped:false,chance:25,roll:Math.floor(roll*100)+1,success:success});
    if(success){
        var target=targets[Math.floor(rng()*targets.length)];check.targetId=target.id;
        facts.retargetIntent={targetId:target.id,kind:'shield',reason:'Пытается обойти Глухую оборону',setRound:num(w.round),check:check};
    }
    return facts;
}

function resolveRevenge(p) {
    p=p || {};var e=p.enemy || {}, attacker=String(p.attackerId || '');
    if(!p.hit || !attacker || p.isDot || wolfEnraged(e,p.battleNo ?? e.wolfHunt?.battleNo))return {changed:false,instant:false,facts:{}};
    if(p.eventId && e.revengeLastHitId===p.eventId)return {changed:false,instant:false,facts:{}};
    var facts=p.eventId ? {revengeLastHitId:p.eventId} : {};
    // Only actual melee contact may force a target change immediately. A spell
    // cast from the front row is still a ranged hit.
    if(p.melee===true) {
        Object.assign(facts,{aggroTargetId:attacker,aggroReason:'Месть за ближний удар',retargetIntent:null,animalLastRangedHit:null});
        if(e.aggroTargetId!==attacker){facts.revengeCounts=null;facts.rangedHitStreak=null;}
        return {changed:true,instant:true,reason:facts.aggroReason,facts:facts};
    }
    if(isOrdinaryAnimal(e) && !p.isBoss) {
        Object.assign(facts,{animalLastRangedHit:{attackerId:attacker,eventId:p.eventId || '',round:num(p.round)},
            retargetIntent:null,revengeCounts:null,rangedHitStreak:null,revengeCheck:null});
        return {changed:true,instant:false,intent:false,announce:false,facts:facts};
    }
    var counts=Object.assign({},e.revengeCounts || {}), count=num(counts[attacker])+1;
    counts[attacker]=count;facts.revengeCounts=counts;facts.rangedHitStreak=null;
    var animal=false;
    var decision=decideRetarget(Object.assign({},p,{count:count}));
    var check={attackerId:attacker,count:count,step:animal?0:revengeStep(e),chance:Math.round(decision.chance*100),
        roll:decision.roll,success:decision.leave,automatic:animal,round:num(p.round),eventId:p.eventId || null};
    facts.revengeCheck=check;
    if(decision.leave && attacker!==e.aggroTargetId) {
        facts.retargetIntent={targetId:attacker,reason:animal?'Месть животного':'Месть за попадание',kind:'revenge',setRound:num(p.round),check:check};
    } else if(decision.leave && attacker===e.aggroTargetId) {
        // The current opponent angered it last: cancel an older decision to leave.
        facts.retargetIntent=null;
    }
    // A failed challenger deliberately does not write retargetIntent.
    return {changed:true,instant:false,intent:decision.leave,announce:false,check:check,
        reason:decision.leave?'Месть за попадание':null,facts:facts};
}


/* СТРОКА ДЛЯ ЭКРАНОВ, когда враг сорвался в тыл. Одна на телефон и дашборд,
   чтобы зритель читал одно и то же, откуда бы ни пришёл удар. Злость —
   слова автора: «враг такой-то зол и решает атаковать такого-то». */
function revengeNotice(plan,enemyName,heroName) {
    return plan && plan.announce ? '💢 '+enemyName+' решил отомстить игроку '+heroName : '';
}


/* ==========================================================================
   10. ПРИСУТСТВИЕ РАЗБОЙНИКА  (раздел 7)
   ========================================================================== */

/* Сколько стаков ещё висит. Считается, не хранится: врагу пишется счётчик
   ЕГО СОБСТВЕННЫХ ходов (turnNo), Присутствие помнит, на каком ходу его
   повесили. Разница — сколько прошло.

   Отсюда само собой получается нужное поведение: повесили ДО хода врага —
   он сходит в этом же раунде и потеряет стак сразу; повесили ПОСЛЕ его хода —
   до конца раунда висят все три. Никаких флагов и никакого «не забыть снять».

   attackerId необязателен: без него отвечаем «сколько висит вообще»,
   с ним — «сколько висит от ЭТОГО разбойника». */
function presenceMarks(enemy) {
    var first = enemy && enemy.presence;
    if (!first || !first.by) return [];
    return [first].concat(Object.values(first.others || {})).map(function(mark){
        return {by:mark.by, stacks:mark.stacks || PRESENCE_STACKS, setTurn:num(mark.setTurn)};
    });
}
function presenceLeftForMark(enemy,mark) {
    return Math.max(0,PRESENCE_STACKS - Math.max(0,num(enemy.turnNo)-num(mark.setTurn)));
}
function packPresence(marks) {
    if (!marks.length) return null;
    var first=Object.assign({}, marks[0]);
    if (marks.length>1) first.others=Object.fromEntries(marks.slice(1).map(function(m){return [m.by,m];}));
    return first;
}
function withoutPresence(enemy,id) {
    return packPresence(presenceMarks(enemy).filter(function(m){return m.by!==id && presenceLeftForMark(enemy,m)>0;}));
}
function presenceStacks(enemy, attackerId) {
    return presenceMarks(enemy).reduce(function(left,m){
        return !attackerId || m.by===attackerId ? Math.max(left,presenceLeftForMark(enemy,m)) : left;
    },0);
}

/* Кого раскрытие ставит на разбойника: ВСЕ враги, на ком висит его
   Присутствие, а не только тот, кого он ударил вторым. */
function presenceRevealTargets(enemies, attackerId) {
    return (enemies || [])
        .filter(function (e) { return presenceStacks(e, attackerId) > 0; })
        .map(function (e) { return e.id; });
}

function resolvePresence(p) {
    if (!p.hit) return { changed: false, revealed: false, facts: {} };
    var enemy = p.enemy || {};
    var others = presenceMarks(enemy).filter(function(m){return m.by!==p.attackerId;});
    others.forEach(function(m){m.setTurn--;});
    others=others.filter(function(m){return presenceLeftForMark(enemy,m)>0;});
    var mark = { by: p.attackerId, stacks: PRESENCE_STACKS, setTurn: num(enemy.turnNo) };

    /* Первый удар вешает сразу четыре стака и не раскрывает. */
    if (presenceStacks(enemy, p.attackerId) <= 0) {
        return { changed: true, revealed: false, facts: { presence: packPresence([mark].concat(others)) } };
    }

    /* Второй удар по ТОЙ ЖЕ цели, пока стаки висят, — разбойник обнаружен.
       Присутствие при этом снимается: прятаться больше не за чем, а
       оставленная метка означала бы «он всё ещё скрыт». */
    return {
        changed: true, revealed: true,
        facts: {
            presence: packPresence(others),
            aggroTargetId: p.attackerId,
            aggroReason: '👻 Присутствие раскрыто!',
            retargetIntent: null            /* увели силой — прежнее намерение гаснет */
        }
    };
}

/* Удар ДРУГОГО игрока сбивает ОДИН стак, а не всё Присутствие сразу.
   Снимать всё было бы слишком щедро к разбойнику: любой союзник обнулял бы
   ему счётчик. Теперь стаки надо пережидать.

   Стак снимается сдвигом метки: остаток = 3 − (ходы врага − setTurn),
   значит setTurn на единицу назад — это минус один стак. Никакого второго
   счётчика заводить не надо. Дошло до нуля — метка убирается совсем. */
function presenceOnOtherHit(enemy, attackerId) {
    var marks=presenceMarks(enemy);
    if (!marks.some(function(m){return m.by!==attackerId;})) return {};
    marks.forEach(function(m){if(m.by!==attackerId)m.setTurn--;});
    return {presence:packPresence(marks.filter(function(m){return presenceLeftForMark(enemy,m)>0;}))};
}

/* Старое имя оставлено: его зовёт дашборд, и ломать вызов незачем. */
function clearPresenceIfOther(enemy, attackerId) {
    return presenceOnOtherHit(enemy, attackerId);
}

/* ==========================================================================
   11. ПЕРЕХВАТ  (раздел 6)
   ========================================================================== */

/* Каждый подходящий участник получает одну попытку за раунд.
   Промах тоже расходует попытку; выход из Глухой обороны требует согласия. */

function interceptUsed(who,world) {
    return num((who || {}).interceptRound)>0 && num((who || {}).interceptRound)===num((world || {}).round) && num((who || {}).interceptBattle)===num((world || {}).battleNo);
}
function interceptFacts(world) {return {interceptRound:num((world || {}).round),interceptBattle:num((world || {}).battleNo)};}
function shadowInterceptBlocked(actor,mover,world) {
    return !!mover && presenceStacks(mover)>0 && rogueHidden(actor,world);
}
function whyCantIntercept(who,world,options) {
    var p=who || {},w=world || {},o=options || {},hero=!!p.cls;
    if((hero?num(p.hp):enemyHP(p))<=0)return 'Без сознания';
    if(!hero && ['pinned','leap'].includes(p.wolfHunt?.phase))return 'Лютоволк занят прыжком или захватом';
    if(hero ? heroActionControlled(p,w) || isRooted(p) : !canEnemyMove(p))return 'Контроль не позволяет перехватить';
    if(interceptUsed(p,w))return 'Уже использовал перехват в этом раунде';
    if(hero && interceptNeedsShieldChoice(p,w) && !o.allowShieldChoice)return 'Глухая оборона: для перехвата нужно согласиться прервать её';
    if(hero && (!isMeleeAttack(Object.assign({},p,p.slots)) || getRole(Object.assign({},p,p.slots),w)==='back'))return 'Не в ближнем бою';
    if(!hero && !isMeleeEnemy(p))return 'Дальний противник';
    if(hero && meleeAttackersOn(p.id,w.enemies)>=SURROUND_CAP)return 'Рядом уже четыре противника';
    if(!hero && o.targetId && !canEngageMelee(o.targetId,w.enemies,p.id))return 'Рядом с целью нет свободного места';
    return '';
}
function interceptNeedsShieldChoice(p,w) {
    return !!p && p.cls==='warrior' && shieldActive(Object.assign({},p,{battleNo:(w || {}).battleNo,round:(w || {}).round}));
}
function planInterceptReaction(p,w,acceptShieldBreak) {
    var why=whyCantIntercept(p,w,{allowShieldChoice:true});
    if(why)return {ok:false,why:why,facts:{}};
    var shield=interceptNeedsShieldChoice(p,w);
    if(shield && acceptShieldBreak!==true)return {ok:true,declined:true,facts:{}};
    return {ok:true,declined:false,facts:Object.assign({},shield?planShieldAttack(p,w):{},interceptFacts(w))};
}
function pickInterceptors(p) {
    var w=p.world || {round:p.round,battleNo:p.battleNo,enemies:p.contacts || {}},q=w.queue || [];
    return (p.enemies || []).filter(function(e){return !whyCantIntercept(e,w,{targetId:p.targetId,allowShieldChoice:true});}).slice().sort(function(a,b){
        var rank=function(x){return x.cls==='warrior'?0:x.cls==='priest'?1:2;};
        var qa=q.findIndex(function(x){return x.id===a.id;}),qb=q.findIndex(function(x){return x.id===b.id;});
        return rank(a)-rank(b) || (qa<0?999:qa)-(qb<0?999:qb) || String(a.id).localeCompare(String(b.id));
    });
}
function rollIntercepts(p) {return {succeeded:(p.candidates || []).slice(),failed:[]};}

/* Право конкретного участника проверяется по отметке раунда. */
function shouldCheckIntercept() {return true;}

/* Факт попытки: пишем, ПО КОМУ она была, а не «был перехвачен: да». */
function markInterceptAttempt(targetId) {
    return { interceptAttemptedForTarget: targetId };
}

/* БЕЖИТ ЛИ КТО-ТО МИМО СТРОЯ. Бежит только БЛИЖНИЙ и только к ДАЛЬНЕЙ
   цели: стрелку бежать некуда, он бьёт с места. Заклинание — тоже не бег,
   как и при разрыве боя. Одно правило на обе стороны: и для нашего фронта,
   идущего к вражескому стрелку, и для врага, идущего к нашему тылу.

   После разрыва контакта остаются реакции тех, кто ещё не перехватывал
   в этом раунде. Отметка участника не даёт ударить дважды в одной цепочке. */
function interceptApplies(p) {
    var o = p || {};
    if (o.action === 'spell') return false;
    /* Previously used interceptors are excluded by their per-round receipt. */
    return o.moverRole === 'front' && o.targetRole === 'back';
}

/* ИТОГ ПЕРЕХВАТА — решение автора 26.09.2026.

   Кто успел наперерез, бьёт бегущего ОБЫЧНОЙ атакой — каждый, по очереди.
   От каждого попадания бегущий защищается как обычно. Отдельного броска
   «удержал ли» нет: ПОПАЛ — ЗНАЧИТ ОСТАНОВИЛ, и задевший удар тоже
   попадание; урон — какой выпал. Прежняя проверка «11+» без урона убрана.

   Первое попадание завершает цепочку: оставшиеся реакции не тратятся.
   Попал хоть один — движение остановлено, прежняя цель сохранена; доступную
   обычную атаку можно направить в перехватчика. Никто не попал — добежал
   и бьёт свою цель как обычно. Удар перехватчика — реакция: его ход не тратится.

   strikes: [{ id, hit }] в том порядке, в каком били. facts — для
   врага-бегущего: прежняя цель остаётся, желание сорваться гаснет. */
var INTERCEPT_REASON = '⚡ Перехвачен на подходе';
function resolveIntercept(p) {
    var by = '';
    ((p && p.strikes) || []).forEach(function (s) {
        if (!by && s && s.hit && !s.passesThrough && s.id) by = String(s.id);
    });
    if (!by) return { stopped: false, byId: '', facts: {} };
    return { stopped: true, byId: by,
             facts: { retargetIntent: null } };
}

/* ==========================================================================
   11.5 КОГО БЬЁТ ВРАГ  (раздел 4)
   Правило живёт здесь, а не в дашборде: иначе телефон и дашборд снова начнут
   по-разному понимать, кто доступен для удара.
   ========================================================================== */

/* candidates: [{ id, alive, role, stealth }]. stealth — разбойник, которого
   никто не держит в таргете; в пул целей он не попадает. */
/* Скрытая метка сама по себе не раскрывает героя. Уже видимый её хозяин
   имеет приоритет, с обычными ограничениями контакта и обездвиживания. */
function presencePriorityTarget(p) {
    var e=p.enemy || {},w=p.world || {};
    for (var mark of presenceMarks(e)) {
        var id=mark.by;
        if(!presenceLeftForMark(e,mark))continue;
        var c=(p.candidates || []).find(function(x){return x.id===id && x.alive && !x.stealth;});
        if(!c)continue;
        var hero=(w.players || {})[id];
        if(hero && (!isRogue(hero) || !isTargetable(Object.assign({},hero,{id:id}),w)))continue;
        if(isMeleeEnemy(e) && (!canEngageMelee(id,p.enemies || w.enemies || {},p.enemyId || e.id)
            || isRooted(e) && !heroInMeleeWith(e,id)))continue;
        return c;
    }
    return null;
}
function pickEnemyTarget(p) {
    var e=p.enemy || {},w=p.world || {},enemies=p.enemies || w.enemies || {},rng=p.rng || Math.random;
    if(isEnemyDisabled(e))return null;
    var pool=(p.candidates || []).filter(function(c){return c.alive && !c.stealth && !wolfHolding(w.players?.[c.id],w);});
    var kept=pool.find(function(c){return c.id===e.aggroTargetId;});
    var legal=kept && (!isMeleeEnemy(e) || canEngageMelee(kept.id,enemies,p.enemyId || e.id));
    if(isMeleeEnemy(e) && isRooted(e))return legal && heroInMeleeWith(e,kept.id) ? {id:kept.id,reason:'ближняя цель рядом'} : null;
    var priority=presencePriorityTarget(p);
    if(priority)return {id:priority.id,reason:'👻 Приоритет Присутствия'};
    var list=enemyTargetPool(p);
    // Do not replace actual contact, ordinary-animal behavior or accepted revenge.
    var preferOpen=isMeleeEnemy(e) && !isOrdinaryAnimal(e) && !e.retargetIntent
        && !heroInMeleeWith(e,e.aggroTargetId) && list.some(function(c){return c.role==='front' && !targetShielded(c,w);});
    if(legal && (!preferOpen || list.some(function(c){return c.id===kept.id;})))return {id:kept.id,reason:'держит цель'};
    if(!list.length)return null;
    var pick=list[Math.floor(rng()*list.length)];
    return {id:pick.id,reason:preferOpen?'доступный фронтовик без Глухой обороны':pick.role==='front'?'ближний бой':'прорыв в тыл'};
}

/* Атака врага считается теми же порогами, что и у игроков. Базовый урон —
   поле atk из бестиария. */
function resolveEnemyAttack(p) {
    /* ОБОРОНА БОЛЬШЕ НЕ РОНЯЕТ БРОСОК ВРАГА. Она прибавляется к броску
       ЗАЩИТЫ того, кто окопался, — там её видно на карточке и там её ждёт
       игрок. Здесь не трогаем ничего: враг бьёт как бьёт. */
    var roll = num(p.roll);
    var atk = enemyAttackPower(p.enemy,p.battleNo);
    var outcome, mult;
    if (roll >= T.crit) { outcome = 'crit'; mult = MULT.crit; }
    else if (roll >= T.hit) { outcome = 'hit'; mult = MULT.hit; }
    else if (roll >= T.graze) { outcome = 'graze'; mult = MULT.graze; }
    else { outcome = 'miss'; mult = MULT.miss; }
    return { roll: roll, outcome: outcome, mult: mult, hit: outcome !== 'miss',
             damage: roundDirectDamage(atk * mult), damageExact:Math.max(0,atk*mult),
             halfDamage: roundDirectDamage(atk * MULT.graze),
             /* R14: потенциальный ПОЛНЫЙ урон для чуда, не реальный урон при промахе. */
             fullDamage: roundDirectDamage(atk * MULT.hit) };
}

/* Порядок хода: больше инициативы — раньше. Равные — как пришли. */
/* ОЧЕРЕДЬ БОЯ.

   Раньше здесь была одна сортировка по поправке инициативы — и БРОСКА НЕ
   БЫЛО ВОВСЕ. У четырёх одинаковых волков поправка одинаковая, поэтому они
   каждый раунд шли подряд, в одном и том же порядке, а «перебросить
   инициативу» ничего не меняло: сортировка устойчивая, вход тот же — выход
   тот же.

   Теперь каждый участник КИДАЕТ: d20 плюс своя поправка. Бросок приходит
   снаружи (rng), чтобы прогон повторялся с тем же зерном.

   Равные суммы разводит поправка, а совсем равные — сам бросок: две
   одинаковые крысы всё равно встанут в разном порядке, и это правильно. */
/* Две волны одного боя: новая волна начинает новый раунд без восстановления. */
function wolfPhaseCardVisible(enemy,phase,battleNo){
    if(phase?.status!=='active' || num(phase.battleNo)!==num(battleNo) || enemyAlive(enemy))return true;
    // Keep first-wave corpses in the room for skinning and rewards.
    return Math.max(1,num(enemy.spawnedRound))>=num(phase.startedRound);
}
function planWolfPhaseChoice(room,id,xpAmount){
    var r=room || {},b=r.battle || {},w=r.world || {};
    if(!w.battleOpen || b.scenarioId!=='sc3_wolves' || b.wolfPhase?.status==='choice'
        || Object.values(r.enemies || {}).some(enemyAlive))return null;
    var paid=!!w.wolfFirstXPGranted,players=Object.assign({},r.players || {});
    if(!paid)Object.keys(players).forEach(function(pid){if(!players[pid].mercenary)players[pid]=Object.assign({},players[pid],{xp:num(players[pid].xp)+num(xpAmount)});});
    return Object.assign({},r,{players:players,world:Object.assign({},w,{wolfFirstXPGranted:true}),battle:Object.assign({},b,{
        wolfPhase:{id:id,status:'choice',battleNo:num(w.battleNo),xp:paid?0:num(xpAmount)},rewardXP:0})});
}
function planWolfPhaseTransition(room,id,enemies,nextQueue,scene,at){
    var r=room || {},b=r.battle || {},phase=b.wolfPhase,w=r.world || {};
    if(!w.battleOpen || phase?.id!==id || phase.status!=='choice' || num(phase.battleNo)!==num(w.battleNo)
        || Object.values(r.enemies || {}).some(enemyAlive))return null;
    var round=num(b.round || w.round)+1,all=Object.assign({},r.enemies || {},enemies),players=Object.assign({},r.players || {});
    var queue=(nextQueue || []).filter(function(q){return q.type==='player'?num(players[q.id]?.hp)>0:enemyAlive(all[q.id]);})
        .map(function(q){var item=Object.assign({},q);delete item.turnId;delete item.ownTurnId;delete item.turnRound;delete item.turnBattleNo;return item;});
    if(!queue.some(function(q){return q.type==='player';}) || !queue.some(function(q){return q.type==='enemy';}))return null;
    Object.keys(enemies).forEach(function(key){all[key]=Object.assign({},all[key],{spawnedRound:round,turnNo:0,turnActive:null});});
    var old=Object.values(b.queue || {})[0],own=old && (old.ownTurnId || old.turnId),hero=old?.type==='player' && players[old.id];
    if(hero && own && hero.controlEndedTurnId!==own && heroControlStamps(hero,Object.assign({},w,b)).length){
        hero=Object.assign({},hero,{turnNo:num(hero.turnNo)+1,controlEndedTurnId:own});
        Object.assign(hero,finishEnemyTurn(hero));
        if(hero.effects)hero.effects=hero.effects.map(function(e){return e.duration==='turns'?Object.assign({},e,{turnsLeft:Math.max(0,num(e.turnsLeft)-1)}):e;}).filter(function(e){return e.duration!=='turns'||e.turnsLeft>0;});
        players[old.id]=hero;
    }
    queue[0].turnId=id+'-phase2';queue[0].turnRound=round;queue[0].turnBattleNo=num(w.battleNo);
    if(queue[0].type==='player')queue[0].ownTurnId=queue[0].turnId;
    var eventId='reinforcement-'+id,events=Object.assign({},r.stream?.events || {});
    events[eventId]={eventId:eventId,type:'reinforcement',name:'ПРИБЫЛО ПОДКРЕПЛЕНИЕ',
        line:'Вожак стаи Лютоволк узнал, что на стаю напали.',icon:EFFECT_ICONS.fear,
        timestamp:num(at),battleNo:num(w.battleNo),round:round};
    return Object.assign({},r,{players:players,enemies:all,stream:Object.assign({},r.stream,{events:events}),battle:Object.assign({},b,scene,{round:round,queue:queue,enemyCount:Object.keys(all).length,
        wolfPhase:Object.assign({},phase,{status:'active',startedRound:round}),rewardState:null,victorySeenFor:null})});
}

function buildQueue(entries, rng) {
    var roll = typeof rng === 'function' ? rng : Math.random;
    return (entries || []).slice()
        .map(function (e) {
            var d20 = 1 + Math.floor(roll() * 20);
            var out = {};
            for (var k in e) out[k] = e[k];
            out.roll = d20;
            out.total = d20 + num(e.init);
            return out;
        })
        .sort(function (a, b) {
            if (b.total !== a.total) return b.total - a.total;
            if (num(b.init) !== num(a.init)) return num(b.init) - num(a.init);
            return b.roll - a.roll;
        });
}

/* ==========================================================================
   11.7 ПОСЛЕДНИЙ ВРАГ И СТАЯ  (раздел 13)
   ========================================================================== */

var PACK = { leader: 'direwolf', member: 'wild_wolf' };

function isPackMember(e) {
    return (e && e.key) === PACK.member || /дикий волк/i.test((e && e.name) || '');
}
function isPackLeader(e) {
    return (e && e.key) === PACK.leader || /лютоволк/i.test((e && e.name) || '');
}

/* Что делает враг, оставшись один. Боссы дерутся до конца. */
function evaluateLastStand(p) {
    var enemy = p.enemy || {};
    var others = (p.aliveEnemies || []).filter(function (e) { return e.id !== p.enemyId; });
    if (enemy.isUnique) return { action: 'fight' };
    if (others.length) return { action: 'fight' };
    if (isPackMember(enemy)) {
        return (p.rng || Math.random)() < 0.5
            ? { action: 'flee', reason: enemy.name + ' остался один и удирает в лес' }
            : { action: 'fight' };
    }
    var rng = p.rng || Math.random;
    return rng() < 0.5
        ? { action: 'confused', reason: enemy.name + ' остался один и растерялся — теряет ход' }
        : { action: 'fight' };
}

/* План без мутации: на живом столе факты и выход из очереди сохраняются
   атомарно. В симуляторе применяется тот же план. При повторном вызове
   в том же раунде RNG не вызывается: переброс инициативы не даёт попытку. */
function planWolfMorale(p) {
    p = p || {};
    var enemies = p.enemies || [], battleNo = num(p.battleNo), round = Math.max(1, num(p.round));
    var hp = function(e) { return num(e.currentHP == null ? e.hp : e.currentHP); };
    var alive = enemies.filter(function(e) { return hp(e) > 0 && e.alive !== false; });
    var leaderDead = isPackLeader(p.deadEnemy) || enemies.some(function(e) { return isPackLeader(e) && hp(e) <= 0; });
    var updates = [], checks = [], runaways = [];
    alive.forEach(function(e) {
        if (!isPackMember(e) || e.isUnique) return;
        var fallen = leaderDead || e.packLeaderFallenBattle != null && num(e.packLeaderFallenBattle) === battleNo;
        var facts = {};
        if (fallen && (e.packLeaderFallenBattle == null || num(e.packLeaderFallenBattle) !== battleNo)) facts.packLeaderFallenBattle = battleNo;
        var stamp = e.wolfMorale;
        if ((fallen || alive.length === 1) && canEnemyMove(e)
            && !(stamp && num(stamp.battleNo) === battleNo && num(stamp.round) >= round)) {
            var roll = (p.rng || Math.random)(e.id);
            facts.wolfMorale = { battleNo:battleNo, round:round, roll:roll, flee:roll < 0.5 };
            checks.push({id:e.id,name:e.name || 'Дикий Волк',flee:roll < 0.5,reason:fallen ? 'вожак погиб' : 'остался один'});
            if (roll < 0.5) runaways.push(e.id);
        }
        if (Object.keys(facts).length) updates.push({id:e.id,facts:facts});
    });
    return {updates:updates,checks:checks,runaways:runaways};
}

/* Совместимость с внешними инструментами: тоже 50%, не гарантированный побег. */
function packScatter(p) {
    if (!isPackLeader(p.deadEnemy)) return [];
    var enemies = (p.aliveEnemies || []).map(function(e) { return Object.assign({currentHP:1},e); });
    var ids = planWolfMorale(Object.assign({},p,{enemies:enemies})).runaways;
    return (p.aliveEnemies || []).filter(function(e) { return ids.indexOf(e.id) >= 0; });
}

/* ==========================================================================
   11.8 УМНЫЙ СПАВН  (масштабирование сцены под размер партии)
   Боссы всегда по одному. Миньоны добираются по кругу до нужного числа.
   Сверх потолка не выпускаем — вместо этого усиливаем оставшихся.
   ========================================================================== */

/* ПОТОЛОК НА ПОЛЕ — СКОЛЬКО ВРАГОВ НА ОДНОГО ИГРОКА.
   Не правило баланса, а читаемость боя: очередь из двенадцати — это
   двенадцать ожиданий чужого хода за раунд.

   Плоский потолок (было 7, дальше 12) давал ровно семерых с ТРЁХ до ШЕСТИ
   игроков: разница между тройкой и пятёркой не появлялась на поле вовсе,
   она уходила в невидимую прибавку к статам. А на седьмом игроке был обрыв
   сразу с 7 до 12.

   Теперь потолок считается от числа игроков, и доля падает с ростом стола:
       до 4 игроков — вдвое   (2->4, 3->6, 4->8)
       5 -> ×1.8 = 9    6 -> ×1.7 = 10    7 -> ×1.6 = 11    8 -> ×1.5 = 12
   Растёт плавно от 4 до 12, без ступеньки и без обрыва.

   ОБЩАЯ МАССА ВРАГОВ ОТ ЭТОГО НЕ МЕНЯЕТСЯ: всё, что не поместилось,
   сворачивается в прибавку к статам оставшимся (buffRatio). Меньше тел —
   каждое живучее. Урон от количества игроков не увеличивается. Поэтому потолок правит читаемость, а не сложность.

   Сцена может выставить и меньше: это ПОТОЛОК, а не цель. Двенадцать
   бандитов в комнате у графа — не бой, а митинг, и такие сцены пишутся
   руками по смыслу. */
var SPAWN_PER_PLAYER_CAP = { 5: 1.8, 6: 1.7, 7: 1.6, 8: 1.5 };
var SPAWN_PER_PLAYER_MAX = 2;      /* до четырёх игроков включительно — вдвое */
var SPAWN_PER_PLAYER_MIN = 1.5;    /* за восемью столами дальше не режем */

function spawnCapRatio(playerCount) {
    var n = Math.max(1, num(playerCount));
    if (SPAWN_PER_PLAYER_CAP[n]) return SPAWN_PER_PLAYER_CAP[n];
    return n < 5 ? SPAWN_PER_PLAYER_MAX : SPAWN_PER_PLAYER_MIN;
}

/* Верхняя граница количества, не округление HP/урона. */
function spawnCap(playerCount) {
    var n = Math.max(1, num(playerCount));
    return Math.max(1, Math.floor(n * spawnCapRatio(n)));
}

/* СКОЛЬКО ВРАГОВ ЗА СТОЛ. Раньше стояли ступени 1.0 / 1.5 / 2.0, и внутри
   ступени разницы не было вовсе: трое и пятеро получали поровну.

   Теперь прямая: каждые ДВА лишних игрока добавляют полмножителя.
       2 -> 1.0    4 -> 1.5    6 -> 2.0    8 -> 2.5
   Важное свойство: у четвёрки и шестёрки множитель НЕ изменился (1.5 и 2.0),
   поэтому все замеры баланса, снятые на партии из четверых, остались в силе.
   Ниже 1 игрока не считаем — пусть будет как за одного. */
var SPAWN_BASE = 0.5;
var SPAWN_PER_PLAYER = 0.25;

function spawnMultiplier(playerCount) {
    var n = Math.max(1, num(playerCount));
    return SPAWN_BASE + SPAWN_PER_PLAYER * n;
}

/* p: { base: ['fat_rat', ...], isUnique: { fat_rat: false, ... }, playerCount } */
function planSpawn(p) {
    var base = (p.base || []).slice();
    var uniq = p.isUnique || {};
    var mult = spawnMultiplier(p.playerCount);
    var bosses = base.filter(function (k) { return !!uniq[k]; });
    var minions = base.filter(function (k) { return !uniq[k]; });

    var target = Math.ceil(base.length * mult);
    var list = bosses.slice();
    var slots = target - list.length;
    if (minions.length && slots > 0) {
        for (var i = 0; i < slots; i++) list.push(minions[i % minions.length]);
    }

    var ratio = 1.0, elite = false;
    var cap = spawnCap(p.playerCount);
    if (list.length > cap) {
        ratio = list.length / cap;
        list = list.slice(0, cap);
        elite = true;
    }
    return { list: list, buffRatio: ratio, elite: elite, multiplier: mult };
}

/* Усиление статов при срабатывании капа. */
function buffEnemy(base, ratio) {
    if (!(ratio > 1)) return base;
    var hp = ceilGame(num(base.maxHP || base.hp) * ratio);
    return Object.assign({}, base, { hp: hp, maxHP: hp }); // Размер партии усиливает только HP.
}

/* ==========================================================================
   11.9 СВЕЖЕВАНИЕ И ЛУТ  (раздел 13)
   ========================================================================== */

var SKIN_THRESHOLD = { perfect: 10, ok: 5 };

/* Бросок + ловкость/5. Три исхода: идеальный трофей, обычный, порез. */
function resolveSkinning(p) {
    var roll = num(p.roll);
    var bonus = Math.floor(num(p.agi) / 5);
    var total = roll + bonus;
    var outcome = total >= SKIN_THRESHOLD.perfect ? 'perfect'
                : (total >= SKIN_THRESHOLD.ok ? 'ok' : 'injury');
    return {
        roll: roll, bonus: bonus, total: total, outcome: outcome,
        label: outcome === 'perfect' ? 'ОТРЕЗАЛ РОВНО' : (outcome === 'ok' ? 'ОТРЕЗАЛ ПЛОХО' : 'ПОРАНИЛСЯ'),
        injury: outcome === 'injury' ? 1 : 0
    };
}

/* Трофей определяется ВИДОМ зверя, а не номером сцены: одна крыса даёт хвост
   в любой главе, и новые сцены не требуют правки кода. */
/* ТРОФЕИ — ТОЛЬКО С БОССОВ. Правило автора: хвост и ухо режут с Короля
   крыс и Вожака, а не с каждого пацюка. Здесь стояли и обычный Нажористый
   Пацюк, и Дикий волк — и после любой крысиной драки игра предлагала
   свежевать тушу, с которой трофея нет. Старая сборка свежевание давала
   тоже лишь в сценах с боссами. */
var TROPHY_BY_KIND = {
    rat_king:  { ok: 'rat_tail',  perfect: 'rat_tail_perfect' },
    direwolf:  { ok: 'wolf_ear',  perfect: 'wolf_ear_perfect' }
};
function trophyFor(enemyKey, outcome) {
    var row = TROPHY_BY_KIND[enemyKey];
    if (!row || outcome === 'injury') return null;
    return row[outcome] || null;
}
function isSkinnable(enemy) {
    return !!TROPHY_BY_KIND[(enemy && enemy.key) || ''];
}

/* Лут масштабируется размером партии, как и спавн. */
/* ЛУТ идёт по ТОМУ ЖЕ множителю, что и враги. Раньше у него были свои
   пороги (1 / 2 / 3 на 3 / 4-6 / 7+), и они не совпадали со спавном:
   вчетвером враги росли в полтора раза, а добыча вдвое — играть вчетвером
   было просто выгоднее. Теперь причина одна и множитель один. */
function lootMultiplier(playerCount) {
    return spawnMultiplier(playerCount);
}
/* ЗОЛОТО С ДОБЫЧИ: «столько-то на рыло», умноженное на сложность.
   База своя у каждого боя (Король 2, Альфа 3, Граф 4), коэффициент свой у
   каждой сложности (лёгкая 1, средняя 1.5, тяжёлая 2). Раньше здесь стояла
   вшитая двойка на всё: с крыс и с главаря падало поровну, а сложность на
   деньги не влияла вовсе.

   goldMult идёт через Number, а не через num. Когда num() был parseInt,
   коэффициент 1.5 превращался в единицу молча, без единой красной
   проверки. Сейчас num() — parseFloat и дробь не режет, но отдельное
   чтение оставлено: мусор и ноль здесь значат «×1», а не «×0».

   ЧИСЛО ИГРОКОВ СЧИТАЕТ ВЫЗЫВАЮЩИЙ, и наёмников в нём быть не должно:
   иначе призванный Спук и сумму раздувает, и вещей добавляет. */
function planLoot(p) {
    var base = p.base || { gear: 1, jewel: 0, potion: 1 };
    var mult = lootMultiplier(p.playerCount);
    var perHead = p.goldPerHead === undefined ? 2 : num(p.goldPerHead);
    var gm = Number(p.goldMult);
    if (!isFinite(gm) || gm <= 0) gm = 1;
    return {
        gear: Math.ceil(num(base.gear) * mult),
        jewelry: Math.ceil(num(base.jewel) * mult),
        consumable: Math.ceil(num(base.potion) * mult),
        gold: ceilGame(perHead * num(p.playerCount) * gm),
        multiplier: mult
    };
}

/* ==========================================================================
   11.5 ОПЫТ ЗА БОЙ

   Награда НЕ ДЕЛИТСЯ. `reward` — это сколько получит КАЖДЫЙ, независимо от
   того, двое за столом или восьмеро. Раньше дашборд делил пул на число
   доживших, и партия из шестерых росла втрое медленнее партии из двоих —
   при том, что боёв в главе одинаково.

   Отключка опыта не лишает. Это настолка: герой не погибает, а теряет
   сознание, и вечер он всё равно отыграл. Отсюда и церковь (она уже есть,
   см. planChurchRevive): поднимать павшего за деньги имеет смысл только
   если он не отстаёт по уровню от остальных.

   Наёмник в списке не участвует: его уровень ставит мастер ползунком.

   Правило живёт здесь, а не в дашборде, ровно по той причине, по которой
   разъехались когда-то пороги перехвата 0.5 и 0.3.
   ========================================================================== */

/* ══════════════════════════════════════════════════════════════════════
   ИМЕННАЯ ДОБЫЧА

   У вещи может быть хозяин: поле `dropsFrom` с ключом врага. Такая вещь
   НЕ участвует в случайном розыгрыше и падает только с него.

   Зачем правило. Папочкина Старая Лютня помечена isLoot и проходила в общий
   пул снаряжения: двадцать позиций, пять процентов с каждого выпавшего
   предмета. Сюжетная вещь, которую «отобрали разбойники и она возвращается
   с главаря», могла найтись в первой крысиной норе.

   Что решает движок: КОМУ положено выпасть. Что лежит в данных: с кого.
   Разделение намеренное — заведёте новую сюжетную вещь, кода не тронете.
   ══════════════════════════════════════════════════════════════════════ */

/* Вещи, которые обязаны выпасть с этих поверженных. Без повторов. */
function namedDrops(p) {
    p = p || {};
    var slain = {};
    (p.slainKeys || []).forEach(function (k) { if (k) slain[k] = true; });
    var items = p.items || {};
    var out = [];
    Object.keys(items).forEach(function (key) {
        var from = (items[key] || {}).dropsFrom;
        if (from && slain[from] && out.indexOf(key) < 0) out.push(key);
    });
    return out;
}

/* Годится ли вещь для СЛУЧАЙНОГО розыгрыша. У кого есть хозяин — нет. */
function isRandomLoot(item) {
    return !!(item && item.isLoot && !item.dropsFrom);
}

/* ══════════════════════════════════════════════════════════════════════
   ЗАКАЛКА ВРАГОВ ПО СЛОЖНОСТИ

   Здоровье врага одно на все сложности — оно лежит в data-enemies.js. А
   различать лёгкую и тяжёлую одним лишь числом врагов не выходит: тяжёлая
   получалась всего в полтора раза злее лёгкой, и обе проходились на 100%.

   Поэтому у сцены появились МНОЖИТЕЛИ ЗАКАЛКИ: во сколько раз крепче и злее
   враги ИМЕННО на этой сложности.

       hpMult   — здоровье. Покупает сложность ВРЕМЕНЕМ: толще враг —
                  дольше ковырять. Замер: у Короля ×1.25 роняет победы
                  с 88% до 53%, но растягивает бой с 14 до 19 раундов.
       atkMult  — атака. Покупает сложность РИСКОМ: бой не длиннее, а
                  опаснее. Замер: у Альфы та же сложность выходит за
                  11 раундов вместо 16.7.

   Крутить надо оба: одно здоровье растягивает вечер, одна атака бьёт
   слишком резко (у крыс ×1.25 роняет победы с 93% сразу до 18%).

   Отличие от buffEnemy: тот усиливает HP за БОЛЬШУЮ ПАРТИЮ, не меняя урон. Здесь другая причина и раздельные ручки.

   ДОБАВИТЬ НОВЫЙ МНОЖИТЕЛЬ — одна строка в SCENE_MULTS и одна в applyMults.
   Нет поля — множитель 1, и всё работает как раньше: старые главы и старые
   коды мастера ничего не замечают.
   ══════════════════════════════════════════════════════════════════════ */

/* Какие множители закалки понимает сцена. Ключ в данных -> что он трогает. */
var SCENE_MULTS = { hpMult: 'hp', atkMult: 'atk' };

/* Читает один множитель. Мусор, ноль и минус означают «не задан» = 1. */
function sceneMult(cfg, key) {
    var m = Number((cfg || {})[key]);
    return (m > 0 && isFinite(m)) ? m : 1;
}
function sceneHPMult(cfg)  { return sceneMult(cfg, 'hpMult'); }
function sceneAtkMult(cfg) { return sceneMult(cfg, 'atkMult'); }

/* Все множители сцены одним объектом — его удобно передавать дальше. */
function sceneMults(cfg) {
    var out = {};
    for (var key in SCENE_MULTS) out[SCENE_MULTS[key]] = sceneMult(cfg, key);
    return out;
}

/* Возвращает НОВОГО врага, исходный не трогает.
   Второй аргумент принимает и число (тогда это старый hpMult — так зовут
   прежние вызовы), и объект { hp, atk } из sceneMults(). */
function toughenEnemy(enemy, mult) {
    var e = enemy || {};
    var k = (mult && typeof mult === 'object')
        ? { hp: sceneMult({ hpMult: mult.hp }, 'hpMult'),
            atk: sceneMult({ atkMult: mult.atk }, 'atkMult') }
        : { hp: sceneMult({ hpMult: mult }, 'hpMult'), atk: 1 };

    var hp = Math.max(1, ceilGame(num(e.hp) * k.hp));
    var maxHP = Math.max(1, ceilGame(num(e.maxHP != null ? e.maxHP : e.hp) * k.hp));
    var out = {};
    for (var key in e) out[key] = e[key];
    out.hp = hp;
    out.maxHP = maxHP;
    if (e.currentHP !== undefined) out.currentHP = hp;
    /* Атака: ноль остаётся нулём — безоружного закалка не вооружает. */
    if (num(e.atk) > 0) out.atk = Math.max(1, ceilGame(num(e.atk) * k.atk));
    return out;
}

/* ══════════════════════════════════════════════════════════════════════
   АРКАНА МАГА И ВЕРА ЖРЕЦА

   Шкала у обоих одна и та же — 0..100 (POWER_MAX), одно поле power.
   Разница в том, откуда она берётся и на что идёт: Арканой маг усиливает
   заклинания, Вера жреца идёт на молитвы и воскрешение (подробно ниже).

   АРКАНА копится сама, как кешбэк (решение автора 29.09.2026): за
   заклинание 10 и ещё 2 за каждую ступень интеллекта, за ФОКУС (книга
   фокусов мага) — 5 и 1 за ступень. Только с ПЛАТНОГО по мане каста:
   бесплатное действие ничего не даёт — иначе шкала набивалась бы ударами
   палкой. Не сбрасывается никогда: ни между боями, ни между днями.

   ВЕРА жреца копится отдельно; лечение, боевые и святые заклинания
   её не возвращают (faithAfterCast). Тратится
   Вера на молитвы, воскрешение и обмен на ману — заклинания жрец ею НЕ усиливает:
   усиление — фишка мага (решение автора 29.09.2026).

   ТРАТА — ВЫБОР ИГРОКА, а не автомат. Три кнопки: снять 50 и усилить в
   полтора раза, снять сотню и удвоить, или «Текущая» — снять всё, что
   есть, и усилить ровно на столько (15 → +15%, 73 → +73%).

   ЧТО ИМЕННО УСИЛЯЕТСЯ: ИТОГ. Не базовый урон, а то число, что получилось
   ПОСЛЕ всех бонусов, крита и прочего. Поэтому усиление применяется
   последним и ничего не знает про слои до себя.
   ══════════════════════════════════════════════════════════════════════ */

var POWER_MAX        = 100;   /* полная шкала */
var POWER_PER_CAST   = 10;    /* Аркана за заклинание, база (было 20) */
var POWER_PER_STEP   = 2;     /* +2 за ступень ИНТЕЛЛЕКТА мага */
var CANTRIP_PER_CAST = 5;     /* Аркана за фокус, база */
var CANTRIP_PER_STEP = 1;     /* +1 за ступень интеллекта */
var POWER_STEPS      = [50, 100];   /* кнопки «50%» и «100%» */
var EMPOWER_CURRENT  = 'current';   /* кнопка «Текущая» — всё, что есть */
var EMPOWER_CLASSES  = ['mage'];    /* усиливает заклинания только маг */

/* Кешбэк за каст. Растёт от интеллекта: умный маг копит усиление быстрее.
   cantrip — это фокус: у него своя, меньшая ставка. */
function powerCashback(int, cantrip) {
    return cantrip ? CANTRIP_PER_CAST + statSteps(int) * CANTRIP_PER_STEP
                   : POWER_PER_CAST + statSteps(int) * POWER_PER_STEP;
}

/* Шкала после каста. Растёт ТОЛЬКО с платного по мане, выше сотни не идёт. */
function powerAfterCast(current, manaCost, int, cantrip) {
    if (num(manaCost) <= 0) return clamp(num(current), 0, POWER_MAX);
    return clamp(num(current) + powerCashback(int, cantrip), 0, POWER_MAX);
}

/* Кто вообще усиливает заклинания Арканой. */
function canUseEmpower(cls) { return EMPOWER_CLASSES.indexOf(cls) >= 0; }

/* Можно ли снять столько. Ступени — 50 и 100, и ещё «Текущая»: она берёт
   всё, что есть на шкале, лишь бы там было больше нуля. */
function canEmpower(current, step) {
    if (step === EMPOWER_CURRENT) return num(current) > 0;
    if (POWER_STEPS.indexOf(num(step)) < 0) return false;
    return num(current) >= num(step);
}

/* Во сколько раз вырастет ИТОГ и сколько останется на шкале.
   50 -> в полтора раза, 100 -> вдвое, «Текущая» 15 -> в 1,15 раза. */
function planEmpower(current, step) {
    if (!canEmpower(current, step)) return null;
    var spent = step === EMPOWER_CURRENT ? clamp(num(current), 0, POWER_MAX) : num(step);
    return {
        multiplier: 1 + spent / 100,
        left: clamp(num(current) - spent, 0, POWER_MAX),
        spent: spent
    };
}

/* Усиление ИТОГА. Зовётся ПОСЛЕДНИМ, поверх всего посчитанного. Для
   «Текущей» нужна сама шкала (current): от неё зависит множитель. */
function applyEmpower(value, step, current) {
    var plan = planEmpower(step === EMPOWER_CURRENT ? current : POWER_MAX, step);
    if (!plan) return num(value);
    return ceilGame(num(value) * plan.multiplier);
}

/* Лечение и святые заклинания больше не возвращают Веру (03.10.2026).
   Совместимый вход оставлен для обычного каста, Фортуны и симулятора. */
var HOLY_FAITH_CASHBACK = 0;
function faithAfterCast(current, spell) {
    return clamp(num(current), 0, POWER_MAX);
}

/* Начисление и квитанция сохраняются вместе в узле жреца. Повторы
   доставки не дают Веру снова, даже после её расходования. */
function planFaithAward(player, event) {
    var p = player || {}, e = event || {}, claims = p.faithAwards || {};
    var amount = e.kind === 'kill' ? 10 : (e.kind === 'morning' || e.kind === 'miracle') ? 25 : 0;
    if (p.cls !== 'priest' || !e.id || !amount || Object.prototype.hasOwnProperty.call(claims, e.id)) return null;
    if (e.kind === 'morning' && (num(e.day) <= 0 || num(e.day) <= num(p.faithMorningDay))) return null;
    var old = clamp(num(p.power), 0, POWER_MAX), power = clamp(old + amount, 0, POWER_MAX);
    var receipt = { gain:power - old, total:power };
    var facts = { power:power, faithAwards:Object.assign({}, claims) };
    facts.faithAwards[e.id] = receipt;
    if (e.kind === 'morning') facts.faithMorningDay = num(e.day);
    return { facts:facts, gain:receipt.gain };
}
function faithKillFacts(enemy, after, actor, id) {
    if (!enemy || !after || after.currentHP == null || num(enemy.currentHP) <= 0 || num(after.currentHP) > 0
        || !actor || actor.cls !== 'priest' || !actor.id || !id || enemy.faithKill) return {};
    return { faithKill:{ id:id, kind:'kill', targets:[actor.id] } };
}
function faithMiracleEligible(attack, hp) {
    /* Чудесное избавление: промах, который при ПОЛНОМ обычном попадании был бы смертельным.
       Частичный урон, критический множитель и реальный HP не меняем. */
    return !!attack && attack.outcome === 'miss' && num(hp) > 0
        && num(attack.fullDamage) >= num(hp);
}

/* Вера → мана: целые MP, одно округление цены для всей порции. */
/* floor здесь ограничивает покупку доступной Верой: ceil дал бы отрицательную Веру. */
function faithManaOptions(who) {
    var p = who || {}, maxMP = Math.max(0, Math.floor(num(p.maxMP)));
    var missing = Math.max(0, Math.floor(maxMP - num(p.mp)));
    var power = clamp(Math.floor(num(p.power)), 0, POWER_MAX);
    return { maxMP:maxMP, missing:missing, power:power,
        maxMana:Math.min(missing, Math.floor(maxMP * power / POWER_MAX)) };
}
function faithManaCost(mana, maxMP) {
    return num(maxMP) > 0 ? ceilGame(POWER_MAX * num(mana) / num(maxMP)) : 0;
}
function whyCantFaithMana(who, world, via) {
    if(tacticalTurn(world))return 'Сейчас доступен только дополнительный обычный выстрел';
    var p = who || {}, env = world || {}, o = faithManaOptions(p);
    if (p.cls !== 'priest') return 'Обмен Веры доступен только жрецу';
    if (num(p.hp) <= 0 || heroActionControlled(p,env)) return 'Нельзя действовать после смерти или под контролем';
    if (fortunePending(p.pendingFortuneAttack) || p.fortuneGrant && p.fortuneGrant.phase === 'pending'
        || doubleShotPending(p.pendingDoubleShot) || retreatPending(p.pendingRetreat) || p.pendingApproach
        || p.pendingDefense || p.pendingIntercept || p.pendingBreakawayAttack
        || p.faithManaReceipt && p.faithManaReceipt.phase === 'pending') return 'Сначала завершите начатое действие';
    if (!o.maxMP) return 'Максимальная мана равна нулю';
    if (!o.missing) return 'Мана уже полная';
    if (!o.maxMana) return 'Веры не хватает даже на 1 ману';
    if (via !== 'preview' && (env.battleOpen || (env.queue || []).length)) {
        if (via === 'main') {
            if (num(p.mainActionRound) === (num(env.round) || 1)) return 'Основное действие уже потрачено';
        } else if (!hasExtraAction(p, env)) return whyNoExtraAction(p, env);
    }
    return '';
}
function planFaithMana(who, world, mana, via) {
    if (via !== 'extra' && via !== 'main') return null;
    if (whyCantFaithMana(who, world, via)) return null;
    var o = faithManaOptions(who), amount = Number(mana);
    if (!Number.isInteger(amount) || amount <= 0 || amount > o.maxMana) return null;
    var cost = faithManaCost(amount, o.maxMP);
    var facts = { mp:num(who.mp) + amount, power:o.power - cost };
    if ((world || {}).battleOpen || ((world || {}).queue || []).length)
        Object.assign(facts, via === 'main' ? { mainActionRound:num(world.round) || 1 } : planExtraAction(world));
    return { mana:amount, cost:cost, facts:facts };
}

/* Ступени, доступные при такой шкале — для кнопок в интерфейсе. */
function empowerSteps(current) {
    return POWER_STEPS.filter(function (st) { return canEmpower(current, st); });
}

/* ══════════════════════════════════════════════════════════════════════
   ЦЕРКОВЬ

   Поднимает павшего за деньги ОБЩАКА (всегда) и возвращает ПОЛНОЕ
   здоровье — этим она и отличается от воскрешения жреца, которое даёт
   25–100% за Веру и работает в бою. Цена приходит снаружи: в каждом
   городе своя церковь со своей.
   ══════════════════════════════════════════════════════════════════════ */

/* ПОЖЕРТВОВАНИЕ. Два вида: скромное и щедрое. Сколько стоит и сколько
   даёт — приходит СНАРУЖИ, из описания церкви: в каждом городе свой храм со
   своими ценами. Движок отвечает только на «хватает ли» и «что станет».

   КТО ПЛАТИТ — решает зовущий: по умолчанию карман жреца, галочкой —
   общак. Аргумент `vault` здесь — просто кошелёк { gold }, чей угодно.
   Текст отказа whyCantDonate не называет кошелёк — чей он, дописывает
   дашборд: «(в общаке)» или «(у жреца)».

   Вера выше сотни не растёт: пожертвовал при полной шкале — деньги ушли бы
   впустую, поэтому такой платёж не проходит вовсе. */
/* ══════════════════════════════════════════════════════════════════════
   ТАВЕРНА

   Устроена как церковь: цены лежат в baza/data-taverns.js, у каждого города
   свои, а движок отвечает только на «хватает ли» и «что станет».

   КТО ПЛАТИТ. Здесь платит либо сам герой, либо общак — решает кнопка в
   окне, и у игрока, и у Ведущего. В церкви так же устроено пожертвование
   (карман жреца или общак галочкой), а воскрешение там всегда за общак:
   поднять павшего дело партии. Поэтому кошелёк приходит числом, а не
   объектом: правилу всё равно, чей он.
   ══════════════════════════════════════════════════════════════════════ */

/* Хватает ли на покупку. Одна проверка на напитки и припасы: разница между
   ними только в цене и в том, что кладётся в сумку. */
function canBuyAtTavern(purse, price) {
    return num(price) > 0 && num(purse) >= num(price);
}
function whyCantBuyAtTavern(purse, price, fromVault) {
    if (num(price) <= 0) return 'Этого здесь не наливают';
    if (num(purse) < num(price)) {
        return (fromVault ? 'В общаке не хватает: нужно ' : 'Не хватает золота: нужно ')
             + num(price);
    }
    return '';
}

/* КОМНАТА. Спят ВСЕГДА ВСЕ: поодиночке ночевать в таверне незачем, а кто в
   поле — тот на припасах. Поэтому считаем на всю партию сразу.

   Цена идёт С ЧЕЛОВЕКА, и наёмники в счёт не входят — они спят где придётся
   и денег партии не стоят. Тот же принцип, что у спавна врагов. */
function roomCost(price, sleepers) {
    return Math.max(0, num(price)) * Math.max(0, num(sleepers));
}
function canRentRoom(purse, price, sleepers) {
    if (num(sleepers) <= 0) return false;
    return num(purse) >= roomCost(price, sleepers);
}
function whyCantRentRoom(purse, price, sleepers, fromVault) {
    if (num(sleepers) <= 0) return 'Ночевать некому';
    var надо = roomCost(price, sleepers);
    if (num(purse) < надо) {
        return (fromVault ? 'В общаке не хватает: нужно ' : 'Не хватает золота: нужно ') + надо;
    }
    return '';
}

/* Сон живого героя: полные HP/MP; у дежурного каждую шкалу считаем отдельно.
   До 75% включительно — 75% максимума, выше — половина недостающего.
   Погибшего ночёвка не воскрешает. День меняет вызывающий код. */
function planSleep(who, guard) {
    var p = who || {}, hp = p.hp == null ? num(p.maxHP) : num(p.hp);
    function rest(value, maximum) {
        var max = Math.max(0, num(maximum)), cur = Math.max(0, Math.min(num(value), max));
        return ceilGame(!guard ? max : cur <= max * 0.75 ? max * 0.75 : cur + (max - cur) * 0.5);
    }
    if (hp <= 0) return { hp:0, mp:Math.max(0, num(p.mp)), drunk:num(p.drunk) };
    return { hp:rest(hp, p.maxHP), mp:rest(p.mp, p.maxMP), drunk:0 };
}
function planNightRest(player, vitals, guard, battleNo) {
    var p = player || {}, v = vitals || {};
    if (num(p.hp) <= 0) return {};
    var sleep = drunkAfterSleep(p, { battleNo:battleNo });
    return Object.assign(battleResetFacts(), planSleep(Object.assign({}, p, v), guard), sleep,
        { maxHP:num(v.maxHP), maxMP:num(v.maxMP) },
        v.resourceKind === 'mood' ? { resource:moodAfterSleep(v.maxResource, sleep.hangoverAfterBattle != null) } : {});
}

/* ══════════════════════════════════════════════════════════════════════
   ЦЕРКОВЬ — ПОЖЕРТВОВАНИЯ
   ══════════════════════════════════════════════════════════════════════ */
function canDonate(vault, faith, price, gain) {
    if (num((vault || {}).gold) < num(price)) return false;
    if (num(gain) <= 0) return false;
    return num(faith) < POWER_MAX;              /* полную шкалу не доливают */
}
function whyCantDonate(vault, faith, price, gain) {
    if (num(gain) <= 0) return 'Это пожертвование ничего не даёт';
    if (num(faith) >= POWER_MAX) return 'Вера и так полна — деньги пропадут зря';
    /* Кошелёк чей угодно — поэтому без «в общаке»: чей он, дописывает
       зовущий (дашборд — «(в общаке)» или «(у жреца)»). Раньше тут стояло
       «В общаке не хватает», даже когда платил жрец (аудит 26.09, Г12). */
    if (num((vault || {}).gold) < num(price))
        return 'Не хватает золота: нужно ' + num(price);
    return '';
}
function planDonation(vault, faith, price, gain) {
    if (!canDonate(vault, faith, price, gain)) return null;
    return {
        faith: clamp(num(faith) + num(gain), 0, POWER_MAX),
        vault: { gold: num((vault || {}).gold) - num(price) },
        paid: num(price)
    };
}

/* ══════════════════════════════════════════════════════════════════════
   ПОКУПКА

   Правило жило ТОЛЬКО в дашборде, а в клиенте кнопка «Купить» была без
   обработчика вовсе: нажималась и ничего не делала. Теперь правило одно на
   обе стороны — иначе они разойдутся при первой же правке цены.

   Платить можно из кармана или из общака: в клиенте карман, в дашборде
   мастер выбирает галочкой.
   ══════════════════════════════════════════════════════════════════════ */

/* ══════════════════════════════════════════════════════════════════════
   НАЁМ НАЁМНИКА — РАЗ В НЕДЕЛЮ

   Со слов автора: нанимают раз в неделю, то есть примерно раз в главу.
   Игроки приберегают его на самый тяжёлый бой, и он их выручает — за это и
   платят.

   В коде ограничения НЕ БЫЛО: день найма записывался в `hiredDay` и нигде
   не читался. Мастер мог звать наёмника хоть каждый бой, а замеры баланса
   считались для партии, которой на деле не бывает.

   Неделя = 7 дней. Нанят на пятый — следующий раз с двенадцатого.
   ══════════════════════════════════════════════════════════════════════ */

var MERC_COOLDOWN = 7;

/* НОЛЬ — ЭТО ДЕНЬ, А НЕ «НИКОГДА» (аудит А5). Мир стартует с нулевого дня,
   и наём в этот день писал hiredDay: 0 — а проверка принимала ноль за «ни
   разу не нанимали»: до первой ночёвки неделя не работала вовсе. Та же
   болячка, что уже чинили в usedToday. «Никогда» — это пусто. */
function canHireMerc(hiredDay, today) {
    if (hiredDay === undefined || hiredDay === null || hiredDay === '') return true;
    return num(today) - num(hiredDay) >= MERC_COOLDOWN;
}
function whyCantHireMerc(hiredDay, today) {
    if (canHireMerc(hiredDay, today)) return '';
    var left = MERC_COOLDOWN - (num(today) - num(hiredDay));
    return 'Наёмник отдыхает: ещё ' + left + ' дн.';
}

/* ПЕРЕЗАРЯДКА РЕЛИКВИИ — сколько дней ещё ждать. Одна функция и для
   счётчика на иконке, и для проверки при нажатии (раздел 11).

   Та же болячка, что у наёмника: применил в нулевой день — отметка 0
   читалась как «ни разу», и реликвия не перезаряжалась вовсе. «Никогда» —
   это пусто, ноль — обычный день. */
function relicDaysLeft(p) {
    var o = p || {};
    var cd = num(o.cooldownDays);
    if (!cd) return 0;
    if (o.usedDay === undefined || o.usedDay === null || o.usedDay === '') return 0;
    return Math.max(0, cd - (num(o.day) - num(o.usedDay)));
}

/* Откат принадлежит реликвии, а не месту на поясе. Старые отметки
   переводим по прежним слотам ДО переодевания; день 0 тоже действителен. */
function relicCooldowns(player) {
    var p=player || {}, out={}, slots=p.slots || {};
    Object.keys(p.relicUsedDay || {}).forEach(function(k){
        var v=p.relicUsedDay[k], key=/^relic[12]$/.test(k)?slots[k]:k;
        if(!key || v===null || v==='' || !Number.isSafeInteger(v))return;
        out[key]=out[key]===undefined?v:Math.max(out[key],v);
    });
    return out;
}
function relicCooldownLeft(player, key, item, day) {
    return relicDaysLeft({cooldownDays:(item || {}).cooldownDays,
        usedDay:relicCooldowns(player)[key],day:day});
}

/* Политика Спука выбирает намерение, а не считает отдельную боёвку.
   Уже дерётся — не меняет контакт ради бонуса. Из тени сначала выбирает
   непомеченную цель; повторный удар скрывает «Без палева», если готово. */
function planSpookTurn(player, world) {
    var p=player || {}, w=world || {}, slots=w.items?legalHeroSlots(p,w.items):(p.slots || {}), who=Object.assign({},p,slots);
    if(num(p.hp)<=0 || !isRogue(who))return {kind:'wait',reason:'Нет двух кинжалов или герой погиб'};
    if(num(p.mainActionRound)===(num(w.round)||1))return {kind:'wait',reason:'Основное действие потрачено'};
    if(heroActionControlled(p,w))return {kind:'wait',reason:'Действию мешает контроль'};
    var rows=Object.keys(w.enemies || {}).map(function(id){return {id:id,e:w.enemies[id]};})
        .filter(function(x){return enemyAlive(x.e);});
    var held=rows.filter(function(x){return heroInMeleeWith(x.e,p.id);});
    var stealth=derivePlayerEffects(Object.assign({},p,{isRogue:true}),w).buffs
        .some(function(b){return b.id==='stealth';});
    var pool=(held.length?held:rows).filter(function(x){
        return (!isRooted(p) || heroInMeleeWith(x.e,p.id))
            && (!isMeleeEnemy(x.e) || canEngageMelee(p.id,w.enemies,x.id));
    });
    pool.sort(function(a,b){
        var ap=!!(stealth && presenceStacks(a.e,p.id)>0);
        var bp=!!(stealth && presenceStacks(b.e,p.id)>0);
        return Number(ap)-Number(bp) || Number(b.id===p.targetId)-Number(a.id===p.targetId)
            || num(a.e.currentHP)-num(b.e.currentHP) || a.id.localeCompare(b.id);
    });
    var target=pool[0];
    if(!target)return {kind:'wait',reason:'Нет доступной цели для ближнего удара'};
    var marked=presenceStacks(target.e,p.id)>0;
    var sneak=stealth && !!marked && (p.sneakNextHit || canSneakHit(who,w));
    var ham=!sneak && !p.sneakNextHit && !marked && canEnemyMove(target.e)
        && canHamstring(who,w);
    return {kind:'attack',targetId:target.id,skill:ham?'hamstring':null,
        prepareSneak:!!(sneak && !p.sneakNextHit)};
}

/* НАЁМНИК — НА ОДИН БОЙ (решение автора 26.09.2026): бой кончился — ушёл.
   Какой бой его, помнит метка mercBattleNo на карточке: призвали посреди
   идущего боя — этот; до боя — следующий, его ставит начало боя. Уходит
   тот, чей бой закрывается. Призванный после победы, пока бой ещё не
   закрыт, меткой не обзаводится и ждёт следующего боя. */
function mercBattleMark(world, fightGoing) {
    var w = world || {};
    return (w.battleOpen && fightGoing) ? num(w.battleNo) : null;
}
function mercLeavesWith(merc, closingBattleNo) {
    var m = merc || {};
    if (!m.mercenary) return false;
    if (m.mercBattleNo === undefined || m.mercBattleNo === null) return false;
    return num(m.mercBattleNo) === num(closingBattleNo);
}

/* ══════════════════════════════════════════════════════════════════════
   ЛАВКИ — решение автора 26.09.2026

   Купить и продать с телефона можно только в лавке, открытой у Ведущего.
   У лавки свой ассортимент (пусто — всё), наценка и цена скупки. ШатерОчка
   продаёт всё и скупает всё за полцены.
   ══════════════════════════════════════════════════════════════════════ */
var SELL_RATE = 0.5;                     /* скупка по умолчанию — полцены */

function shopOrder(aKey,a,bKey,b){
    const ranks={rusty_sword:0,rusty_axe:1,rusty_double_hands_axe:2,wooden_shield:10,torch:20,hunting_knife:21};
    const armor={head:0,chest:1,gloves:2,belt:3,feet:4};
    function rank(key,it){
        if(key in ranks)return ranks[key];
        if(it.slot==='mainhand')return 5;
        if(it.slot==='offhand')return 11;
        if(it.slot in armor){
            const family=it.classes?.includes('mage')?0:it.classes?.includes('warrior')?3:it.classes?.includes('archer')?1:2;
            return 30+10*family+armor[it.slot];
        }
        return 100;
    }
    return rank(aKey,a)-rank(bKey,b)||num(a.cost)-num(b.cost)||aKey.localeCompare(bKey);
}
function shopSells(shop, key) {
    if(['song_inspiring_riff','song_fortune'].includes(key))return true;
    var list = (shop || {}).items;
    return !list || !list.length || list.indexOf(key) !== -1;
}
function shopPrice(shop, item) {
    if(item?.learnSong && PAID_BARD_SONGS[item.learnSong])return PAID_BARD_SONGS[item.learnSong];
    var m = Number((shop || {}).markup);
    if (!isFinite(m) || m <= 0) m = 1;
    return Math.max(1, ceilGame(num((item || {}).cost) * m));
}
function shopBuysBack(shop, key) {
    var s = shop || {};
    return s.buysAll !== false || shopSells(s, key);
}
function buybackPrice(shop, item) {
    var r = Number((shop || {}).sellRate);
    if (!isFinite(r) || r < 0) r = SELL_RATE;
    return ceilGame(num((item || {}).cost) * r);
}
/* Почему нельзя продать — или пусто, если можно. */
function whyCantSell(shop, key, item) {
    if(key==='rat_tail' || key==='rat_tail_perfect')return 'Сдайте хвост страже — 5 монет добытчику, 5 в общак';
    if(key==='wolf_ear' || key==='wolf_ear_perfect')return 'Сдайте ухо страже — 7 монет добытчику, 7 в общак';
    if (!shop || !shop.open) return 'Продать можно только в лавке — попросите Ведущего открыть магазин';
    if (!item) return 'Такой вещи нет';
    if (item.type==='quest'||item.slot==='relic')return 'Квестовая вещь не продаётся';
    if (!shopBuysBack(shop, key)) return 'Эта лавка такое не берёт';
    if (buybackPrice(shop, item) <= 0) return 'Это ничего не стоит';
    return '';
}

function canBuy(item, purse) {
    if (!item || item.slot==='relic' || num(item.cost) <= 0) return false;
    return num(purse) >= num(item.cost);
}
function whyCantBuy(item, purse) {
    if (!item) return 'Товар не выбран';
    if (item.slot==='relic') return 'Реликвии выдаёт ведущий';
    if (num(item.cost) <= 0) return 'Это не продаётся';
    if (num(purse) < num(item.cost)) return 'Не хватает золота: нужно ' + num(item.cost);
    return '';
}
/* Что станет после покупки. Сумку возвращаем НОВЫМ списком, исходный не
   трогаем: молчаливая правка чужого массива — источник призрачных ошибок. */
function planBuy(key, item, purse, bag) {
    if (!canBuy(item, purse)) return null;
    var inv = (bag || []).slice();
    inv.push(key);
    return { gold: num(purse) - num(item.cost), inv: inv, paid: num(item.cost) };
}

function canChurchRevive(target, vault, price) {
    if (!target || num(target.hp) > 0) return false;      /* живого не поднять */
    return num((vault || {}).gold) >= num(price);
}
function whyCantChurchCure(player, world, purse, price) {
    if (!player) return 'Выберите героя';
    if (num(player.hp) <= 0) return 'Погибшему герою нужно воскрешение';
    if (!sicknessActive(player, world)) return 'У героя нет болезни';
    if (!Number.isFinite(price) || price < 0) return 'Цена лечения не назначена';
    if (num((purse || {}).gold) < price) return 'Недостаточно золота: нужно ' + price;
    return '';
}
function planChurchCure(player, world, purse, price, normalMaxHP) {
    if (whyCantChurchCure(player, world, purse, price)) return null;
    return { facts: { sickness:false, sicknessEndReceipt:false,
        maxHP:num(normalMaxHP), hp:Math.min(num(player.hp),num(normalMaxHP)) }, paid:price };
}
function whyCantChurchRevive(target, vault, price) {
    if (!target) return 'Некого поднимать';
    if (num(target.hp) > 0) return 'Этот герой в сознании';
    if (num((vault || {}).gold) < num(price))
        return 'Не хватает золота: нужно ' + num(price);
    return '';
}
function planChurchRevive(target, vault, price) {
    if (!canChurchRevive(target, vault, price)) return null;
    return {
        target: { hp: num(target.maxHP) },                /* полное здоровье */
        vault:  { gold: num((vault || {}).gold) - num(price) },
        paid: num(price)
    };
}

/* ══════════════════════════════════════════════════════════════════════
   ЗАСАДА — бой вне сценария главы (решение автора 26.09.2026)

   Ведущий сам выбирает врагов, бой идёт на той картинке, что сейчас на
   стриме. Награда и опыт — СЛУЧАЙНЫЕ, но сопоставимые с боями этой главы,
   примерно за каждого врага: сколько в среднем дал ОДИН враг в её боях на
   этой сложности и за этот стол, столько и за каждого врага засады, плюс-
   минус AMBUSH_SPREAD.

   reference: [{ xp, gold, enemies }] — бои главы; enemies — сколько врагов
   вышло бы на этот стол. count — врагов в засаде.
   ══════════════════════════════════════════════════════════════════════ */
var AMBUSH_ID = 'ambush';
var AMBUSH_SPREAD = 0.2;

function planAmbushReward(p) {
    var o = p || {};
    var rng = o.rng || Math.random;
    var count = Math.max(0, Math.floor(num(o.count)));
    var refs = (o.reference || []).filter(function (r) { return r && num(r.enemies) > 0; });
    if (!count || !refs.length) return { xp: 0, gold: 0, xpPerEnemy: 0, goldPerEnemy: 0 };
    var avg = function (f) {
        return refs.reduce(function (s, r) { return s + f(r); }, 0) / refs.length;
    };
    var xpPer = avg(function (r) { return num(r.xp) / num(r.enemies); });
    var goldPer = avg(function (r) { return num(r.gold) / num(r.enemies); });
    var разброс = function () { return 1 + (rng() * 2 - 1) * AMBUSH_SPREAD; };
    return {
        xp: Math.max(1, ceilGame(xpPer * count * разброс())),
        gold: Math.max(0, ceilGame(goldPer * count * разброс())),
        xpPerEnemy: xpPer, goldPerEnemy: goldPer
    };
}

function planXP(p) {
    p = p || {};
    var reward = Math.max(0, Math.floor(num(p.reward)));
    var list = (p.party || []).filter(function (m) { return m && !m.mercenary; });
    var each = list.map(function (m) {
        var was = num(m.xp);
        return { id: m.id, xp: was + reward, gained: reward, downed: !!m.downed };
    });
    return {
        perPlayer: reward,
        count: each.length,
        total: reward * each.length,   /* сколько роздано всего — для журнала */
        each: each
    };
}

/* ==========================================================================
   12. РЕСУРСЫ КЛАССОВ  (раздел 7)
   ========================================================================== */

/* Воин выходит в бой с ТРЕМЯ очками ярости (правило ниже, у
   rageOnBattleStart) и дальше зарабатывает её сам.

   История: сначала на старте была пятёрка, потом её убрали до пустой шкалы
   в расчёте, что «Поднять щит» вытянет первые раунды. Замер при пустой
   шкале БЕЗ щита: тяжёлая проседала на 7-16 пунктов и четыре клетки из
   пяти уходили ниже коридора. Сейчас старт — три, в каждом бою (см.
   ниже). */
var RAGE_ON_START = 3;

/* СТАРТОВАЯ ЯРОСТЬ — ВСЕГДА ТРИ (решение автора 28.09.2026).

   Каждый новый бой воин начинает с тремя зарядами, что бы ни было на шкале
   после прошлого. Раньше набранное за день переносилось в следующий бой
   (кончил с десятью — начал с десятью), и воин входил в драку полным;
   автор этот перенос отменил.

   Три, а не ноль: замер показывал, что тяжёлая на пустой шкале проседала
   на 7–16 пунктов. (Здесь стояло «с пустой шкалой щит не поднять» —
   неверно: щит ярости не стоит.)

   Прежние аргументы (что было на шкале, день прошлого боя, сегодняшний
   день) оставлены в подписи, чтобы не ломать вызовы, но на итог больше не
   влияют. Потолок шкалы по-прежнему режет. */
function rageOnBattleStart(carried, lastDay, today, maxRage) {
    var base = RAGE_ON_START;
    return maxRage === undefined ? base : clamp(base, 0, num(maxRage));
}

/* Ярость копится ТОЛЬКО от побоев: по воину попали и прошёл урон -> +1.
   Свой удар ярости больше НЕ даёт — воин звереет, когда его бьют, а не
   когда он бьёт. Парирование не даёт даже если часть урона просочилась:
   отбил удар — злиться не с чего.

   Потолка на прирост за раунд нет: больше четырёх врагов на воина не
   пускает кап на цель, значит больше +4 за раунд он и не получит.

   Четвёртый аргумент — годится ли событие. Для защиты его удобно считать
   через rageGainsOnDefense(). */
function rageAfter(current, maxRage, event, success) {
    var counts = (event === 'was_hit');
    var gain = (counts && success !== false) ? 1 : 0;
    return clamp(num(current) + gain, 0, num(maxRage));
}
/* Глухая оборона: дополнительное действие, без ярости; четыре заряда за активацию.
   Не истекает с раундом. Своя атака прекращает стойку после подтверждения. После четвёртого
   срабатывания в раунде N повторная активация доступна с N+4.
   Новый бой сбрасывает остаток и откат через battleResetFacts. */
/* ЩИТ ЗАВИСИТ ОТ ТОГО, ЧЕМ ВОИН ДЕРЖИТ УДАР.

   Со щитом в левой руке он закрывается всерьёз — +6 к своей защите. С
   двуручным оружием закрываться нечем, он уходит в глухую стойку — +3, и
   это осознанный размен: терпишь слабее, зато бьёшь сильнее. Одноручное
   без щита прикрыть нечем совсем — всего +2.

   Константы ниже хранят числа СО ЗНАКОМ МИНУС — от старого правила «минус
   врагу»; shieldDefBonus переворачивает знак. */
var SHIELD_PENALTY      = -2;   /* одноручное без щита */
var SHIELD_WITH_SHIELD  = -6;   /* со щитом в левой руке */
var SHIELD_TWO_HANDED   = -3;   /* с двуручным оружием */

function shieldPenalty(p) {
    if ((p || {}).hasShield)  return SHIELD_WITH_SHIELD;
    if ((p || {}).twoHanded)  return SHIELD_TWO_HANDED;
    return SHIELD_PENALTY;
}

/* ПРИБАВКА К СВОЕЙ ЗАЩИТЕ, А НЕ МИНУС ЧУЖОЙ АТАКЕ.

   Считалось это наоборот: щит ронял бросок ВРАГА. Арифметически то же
   самое, а за столом непонятно — игрок кидает защиту, видит свои 14 и не
   видит, куда делась оборона. На карточке её тоже не показать: она жила у
   противника.

   Теперь оборона прибавляется к броску защиты того, кто окопался. Та же
   таблица, тот же знак наоборот. */
function shieldDefBonus(p) { return -shieldPenalty(p); }
var SHIELD_COOLDOWN = 3;    /* столько раундов пауза после четвёртого срабатывания */

var SHIELD_CHARGES = 4;
/* Старый активный щит без счётчика получает четыре срабатывания.
   Явный ноль — израсходован; раунд и бой сохраняют прежнюю совместимость. */
function shieldChargesLeft(p) {
    var o = p || {};
    if (num(o.shieldRound) <= 0 || num(o.shieldUsedRound) > 0) return 0;
    return o.shieldCharges == null ? SHIELD_CHARGES
        : Math.max(0, Math.min(SHIELD_CHARGES, Math.floor(num(o.shieldCharges))));
}
function shieldActive(p) {
    var o = p || {};
    if (!shieldChargesLeft(o)) return false;
    if (o.shieldBattleNo !== undefined && o.battleNo !== undefined
        && num(o.shieldBattleNo) !== num(o.battleNo)) return false;
    return true;
}

function canRaiseShield(p) {
    if ((p || {}).cls !== 'warrior' || !hasExtraAction(p,p)) return false;
    if (shieldActive(p)) return false;            /* уже стоишь под щитом */
    var потрачен = num((p || {}).shieldUsedRound);
    if (!потрачен) return true;
    return shieldCooldownLeft(p)===0;
}

/* Сколько раундов ещё ждать. Ноль — можно прямо сейчас. */
function shieldCooldownLeft(p) {
    if(p?.battleOpen===false && p.cooldowns?.shield?.mode==='peace')return Math.max(0,Math.ceil((num(p.cooldowns.shield.until)-Date.now())/1000));
    var потрачен = num((p || {}).shieldUsedRound);
    if (!потрачен) return 0;
    return Math.max(0, потрачен + SHIELD_COOLDOWN + 1 - num((p || {}).round));
}

/* Вызывать только при разрешении защиты, даже при полном парировании.
   Полный промах врага и собственные действия воина заряд не расходуют.
   Вызывающий сохраняет план вместе с уроном, один раз на заявку защиты. */
function planShieldHit(round, player) {
    if (!shieldActive(player)) return {};
    var left = shieldChargesLeft(player) - 1;
    return left > 0 ? { shieldCharges: left }
        : { shieldCharges: 0, shieldUsedRound: num(round) || 1, shieldRound: 0 };
}
function planShieldAttack(player, world) {
    return shieldActive(Object.assign({},player,{battleNo:num((world||{}).battleNo)}))
        ? {shieldCharges:0,shieldRound:0,shieldUsedRound:num((world||{}).round)||1} : {};
}
function planShield(round, battleNo) {
    return { shieldRound: num(round) || 1, shieldUsedRound: 0,
             shieldBattleNo: num(battleNo), shieldCharges: SHIELD_CHARGES };
}

/* Сколько врагов в очереди ходит после воина. Раньше по нему гасили кнопку
   щита последнему в круге; запрет снят (см. whyCantRaiseShield) — оборона
   доживает до четырёх срабатываний. Считалка оставлена для подсказки и проверок. Живость
   врагов она не смотрит — только порядок в очереди. */
function shieldWouldCover(queue, warriorId) {
    var list = queue || [], после = false, n = 0;
    for (var i = 0; i < list.length; i++) {
        if (!list[i]) continue;
        if (после && list[i].type === 'enemy') n++;
        if (list[i].id === warriorId) после = true;
    }
    return n;
}

function whyCantRaiseShield(p, queue) {
    if ((p || {}).cls !== 'warrior') return 'Щит есть только у воина';
    if (shieldActive(p)) return 'Вы уже под щитом';
    if (!hasExtraAction(p,p)) return whyNoExtraAction(p,p);
    var ждать = shieldCooldownLeft(p);
    if (ждать > 0) return 'Щит будет готов через ' + ждать + ' р.';
    /* ЗАПРЕТ «после вас никто не ходит» СНЯТ. Он существовал потому, что
       оборона жила один раунд и в конце круга пропадала зря. Теперь она
       доживает до четырёх срабатываний, в каком бы раунде он ни прилетел. */
    return '';
}

/* ЯРОСТЬ КАПАЕТ ЗА ПРОПУЩЕННЫЙ УРОН, А НЕ ЗА УДАВШУЮСЯ ЗАЩИТУ.

   Имя досталось от старого правила и читается наоборот — переименовывать не
   стали: его знают клиент, дашборд и проверки, и менять имя вместе со
   смыслом значит потерять что-нибудь по дороге. Считать надо по этой
   строке, а не по названию.

   Почему так: воин злится, когда его бьют. Дай ярость за успешную защиту —
   и выгоднее станет подставляться. Парирование исключено нарочно: там удар
   отбит целиком, злиться не на что. */
function rageGainsOnDefense(outcome, damageTaken) {
    return num(damageTaken) > 0 && outcome !== 'parry';
}

/* Настроение барда: смерть врага поднимает, полученный удар роняет. */
function moodOnEnemyDeath(current, maxMood) {
    return Math.min(num(maxMood), num(current) + MOOD_PER_ENEMY_DEATH);
}
function moodOnHitTaken(current) {
    return Math.max(0, num(current) - MOOD_LOST_WHEN_HIT);
}
/* Крит союзника заводит барда. Редкое событие — потому и всего +1. */
function moodOnAllyCrit(current, maxMood) {
    return Math.min(num(maxMood), num(current) + MOOD_PER_ALLY_CRIT);
}
/* НАСТРОЕНИЕ ПОСЛЕ НОЧЁВКИ (решение автора 29.09.2026). Между боями оно
   хранится как есть, а новый день бард начинает с половиной шкалы — после
   привала и после сна в таверне. Проснулся с Бадуном — пусто.
   Прежнее «после боя поднять до половины» (moodAfterBattle) убрано: его
   никто не звал, а правило теперь обратное — между боями не трогаем. */
var MOOD_AFTER_SLEEP = 0.5;
function moodAfterSleep(maxMood, hangover) {
    return hangover ? 0 : ceilGame(num(maxMood) * MOOD_AFTER_SLEEP);
}
/* Атака барда тратит Настроение. Ниже нуля не уходит. */
function moodAfterAttack(current) {
    return Math.max(0, num(current) - MOOD_PER_ATTACK);
}
/* Сколько Настроения даёт выпитое. Шкала есть ТОЛЬКО у барда: пьёт он сам —
   забирает всё, пьёт союзник — барду половина, округление вверх. Сам союзник
   получает только опьянение, Настроения у него нет вовсе. */
function moodFromDrink(item, byBard) {
    var m = num((item || {}).mood);
    if (m <= 0) return 0;
    return byBard ? m : ceilGame(m * MOOD_ALLY_SHARE);
}
function moodAfterDrink(current, maxMood, item, byBard) {
    return Math.min(num(maxMood), num(current) + moodFromDrink(item, byBard));
}

/* ПОПРАВКА БАРДА НА ПУСТОМ НАСТРОЕНИИ. Одно число, одно место: его берут и
   правила боя, и подсказка в клиенте. */
var BARD_EMPTY_MOOD = -1;

/* Бард на нуле Настроения БЬЁТ — просто хуже, с поправкой BARD_EMPTY_MOOD.

   Раньше отсюда возвращалось «не может», и на пустой шкале бард выбывал из
   боя целиком: ни удара, ни песни, только защита. Игрок сидел и смотрел,
   пока кто-нибудь не нальёт. Песни по-прежнему стоят Настроения — их
   стережёт canSing, это другое правило. */
function canBardAct(player) {
    return true;
}

/* Зелья, алкоголь, квестовые вещи и переодевание делят допдействие.
   Если оно занято, интерфейс может предложить оплату основным действием.

   Имя прежнее (`consumesSecondAction`) оставлено нарочно: его знают клиент,
   дашборд, симулятор и проверки. Менять правило и имя разом — верный способ
   что-нибудь потерять по дороге. */
function consumesSecondAction(item) {
    if (!item) return false;
    return item.type === 'consumable' || item.type === 'quest' || item.type === 'gear';
}

/* ==========================================================================
   13. ЭКСПОРТ
   ========================================================================== */


/* FIX28: one passive decision per stable event. Callers commit these facts
   with the hit/turn. The fallback roll is stable even across a reload before
   that commit; simulation supplies its seeded RNG explicitly. */
var CLASS_PASSIVE_CHANCE=.10;
var CLASS_PASSIVES={
 hell_flex:{name:'Адский флекс',icon:'assets/gear/spells/devils_groove.webp',text:'Обычное музыкальное попадание: 10% дезориентировать на один следующий собственный ход. Последующий урон снимает эффект; наложивший удар — нет. Заклинания не запускают.'},
 riven_wound:{name:'Рваная рана',icon:'assets/gear/spells/laceration.webp',text:'Попадание разбойника: 10% наложить кровотечение на три собственных хода цели. Каждый тик — 3% её максимального HP с округлением вверх. Полный блок предотвращает рану. Повторное наложение возможно только после окончания предыдущей раны.'},
 tactical_superiority:{name:'Тактическое превосходство',icon:'assets/gear/spells/tactical_superiority.webp',text:'После обычного хода: одна проверка 10% за раунд на дополнительный обычный выстрел в конце раунда. Только выстрел; действия, эффекты, перехваты и откаты не обновляются.'},
 impenetrable:{name:'Непробиваемый',icon:'assets/gear/spells/impenetrable.webp',text:'Со щитом есть шанс 10% полностью заблокировать прямой физический удар и его физические эффекты. Блок срабатывает и против критических ударов. Магический урон и урон от уже наложенных эффектов проходят. Магические эффекты удара проверяются отдельно.'},
 mastery_sign:{name:'Признак мастерства',icon:'assets/gear/spells/mastery.webp',text:'Обычный успешный выстрел: 10% получить +5 Арканы (шкала 0–100). Заклинания и фокусы не запускают. Другие источники Арканы сохраняются.'},
 true_faith:{name:'Истинная вера',icon:'assets/gear/spells/true_faith.webp',text:'Обычный успешный выстрел: 10% получить +5 Веры (шкала 0–100). Молитвы, лечение и заклинания не запускают. Другие источники Веры сохраняются.'}
};
function passiveHands(p){return Object.assign({},p || {},(p || {}).slots || {});}
function isMusicalWeapon(p){return !!bardInstrument(p);}
function globalItems(){return typeof itemsDB!=='undefined'?itemsDB:typeof window!=='undefined'?window.itemsDB || window.masterItemsDB || {}:{};}
function passiveClass(p){var h=passiveHands(p);return h.cls==='archer'?(isRogue(h)?'riven_wound':isBowArcher(h)?'tactical_superiority':''):({warrior:'impenetrable',mage:'mastery_sign',priest:'true_faith',bard:'hell_flex'})[h.cls] || '';}
function classPassive(p){if(heroLevel(p)<2)return null;var key=passiveClass(p),v=CLASS_PASSIVES[key];if(!v)return null;var h=passiveHands(p);return {id:key,name:v.name,icon:v.icon,kind:'buff',passive:true,duration:'permanent',unlocked:true,tooltip:v.name+' · со 2-го уровня · '+v.text+(key==='impenetrable' && defenseKind(h)!=='block'?' Сейчас не действует: нужен щит.':''),modifiers:{}};}
function passiveKey(id){return encodeURIComponent(String(id)).replace(/\./g,'%2E');}
function passiveRoll(id){var str=String(id),h=2166136261;for(var i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619);}h^=h>>>16;h=Math.imul(h,0x7feb352d);h^=h>>>15;h=Math.imul(h,0x846ca68b);h^=h>>>16;return (h>>>0)/4294967296;}
function passiveCheck(p,key,id,roll){
 if(!id)return null;
 var receiptKey=passiveKey(key+':'+id),old=(p.passiveChecks || {})[receiptKey];if(old)return null;
 var value=typeof roll==='number'?roll:passiveRoll(receiptKey);
 if(!(value>=0 && value<1))return null;
 var receipt={id:String(id),key:key,roll:value,proc:value<CLASS_PASSIVE_CHANCE};
 return {receipt:receipt,facts:{passiveChecks:Object.assign({},p.passiveChecks,{[receiptKey]:receipt})}};
}
function planAttackPassives(actor,target,options){
 var p=actor || {},t=target || {},o=options || {},h=passiveHands(p),key=passiveClass(p);
 if(heroLevel(p)<2 || !o.hit || o.spell || !o.eventId)return null;
 var ordinary=!o.skill && !o.power;
 if(key==='hell_flex'){if(!ordinary || !isMusicalWeapon(h) || !attackEffectAllowed(o.defense,'wound',true))return null;}
 else if(key==='riven_wound'){if(!isRogue(h) || rivenActive(t,o.world) || !attackEffectAllowed(o.defense,'wound',true))return null;}
 else if(key==='mastery_sign' || key==='true_faith'){var item=globalItems()[h.mainhand],kind=equipmentKind(item);if(!ordinary || !h.mainhand || !(item?['wand','staff'].includes(kind):hasKeyword(keysOf(h.mainhand),WEAPON_KEYS.caster)))return null;}
 else return null;
 var check=passiveCheck(p,key,o.eventId,o.roll);if(!check)return null;
 var out={key:key,name:CLASS_PASSIVES[key].name,actorFacts:check.facts,targetFacts:{},receipt:check.receipt,applied:false};
 if(check.receipt.proc){
  if(key==='mastery_sign' || key==='true_faith'){out.actorFacts.power=clamp(num(p.power)+5,0,POWER_MAX);out.gain=out.actorFacts.power-num(p.power);out.applied=out.gain>0;}
  else if(num(t.currentHP ?? t.hp)>0){
   if(key==='hell_flex'){var f=planHellFlex(t,o.eventId,check.receipt.roll);if(f){out.targetFacts=f;out.applied=!!f.disorientation;}}
   else{out.targetFacts={rivenWound:{left:3,battleNo:num(o.world?.battleNo),sourceId:o.actorId || p.id || '',id:String(o.eventId),skipTurn:o.targetOwnTurnId || ''}};out.applied=true;}
  }
 }
 out.receipt.applied=out.applied;return out;
}
function incomingDamageType(attack,source){
 var a=attack || {}, e=source || {};
 return a.damageType || a.spell?.damageType || (a.spell?'magic':e.damageType || e.spell?.damageType || (e.spell?'magic':'physical'));
}
function planImpenetrable(p,options){
 var o=options || {},h=passiveHands(p),d=o.defense || {};
 if(h.cls!=='warrior' || heroLevel(h)<2 || defenseKind(h)!=='block' || !o.hit || o.periodic || !o.eventId || incomingDamageType(o)!=='physical')return null;
 var check=passiveCheck(p,'impenetrable',o.eventId,o.roll);if(!check)return null;
 var defense=check.receipt.proc?Object.assign({},d,{outcome:'block',label:'Непробиваемый — полный блок',rescuedBy:null,percentTaken:0,cutPercent:100,reduced:num(d.reduced)+num(d.damageTaken),damageTaken:0,passiveBlock:true,blockedBeforePassive:d.outcome==='block'}):d;
 return {facts:check.facts,receipt:check.receipt,defense:defense,applied:check.receipt.proc};
}
function rivenActive(p,world){var f=p?.rivenWound;return !!f && num(f.left)>0 && num(f.battleNo)===num(world?.battleNo);}
function rivenEffect(p,world){return num(p?.currentHP ?? p?.hp)>0 && rivenActive(p,world)?{id:'riven_wound_bleed',name:'Рваная рана',icon:EFFECT_ICONS.deep_wound,kind:'debuff',category:'physical',duration:'turns',counter:num(p.rivenWound.left),tooltip:'Кровотечение: 3% максимального HP в начале каждого из трёх собственных ходов, с округлением вверх. Осталось: '+num(p.rivenWound.left),modifiers:{}}:null;}
function planRivenTick(p,world,turnId,maxHP){
 if(!turnId || !rivenActive(p,world) || num(p.currentHP ?? p.hp)<=0 || p.rivenWound.skipTurn===turnId || p.rivenTickReceipt?.id===turnId)return null;
 var damage=ceilGame(Math.max(0,num(maxHP))*.03),left=Math.max(0,num(p.rivenWound.left)-1);
 return {damage:damage,sourceId:p.rivenWound.sourceId,facts:{rivenWound:left?Object.assign({},p.rivenWound,{left:left}):null,rivenTickReceipt:{id:turnId,damage:damage,left:left}}};
}
function tacticalTurn(world,id){var h=(world?.queue || [])[0];return h?.type==='player' && h.bonusAttack && (!id || h.id===id)?h:null;}
function tacticalReady(p,world,id){var h=tacticalTurn(world,id || p?.id),t=p?.tactical;return !!h && !!t && !t.used && t.proc && t.id===h.bonusId && num(t.round)===num(world.round) && num(t.battleNo)===num(world.battleNo) && num(p.hp)>0 && !heroActionControlled(p,world) && isBowArcher(passiveHands(p));}
function planTacticalEnd(p,world,id,eventId,roll){
 var t=p?.tactical,round=num(world?.round)||1,battle=num(world?.battleNo);
 if(!p || heroLevel(p)<2 || !isBowArcher(passiveHands(p)) || num(p.hp)<=0 || tacticalTurn(world,id) || t && num(t.round)===round && num(t.battleNo)===battle)return null;
 var key='tactical-'+battle+'-'+round+'-'+id,value=typeof roll==='number'?roll:passiveRoll(key+':'+eventId);
 if(!(value>=0 && value<1))return null;
 var f={id:key,battleNo:battle,round:round,roll:value,proc:value<CLASS_PASSIVE_CHANCE,used:false};
 return {facts:{tactical:f},entry:f.proc?{id:id,type:'player',name:(p.name || 'Лучник')+' · доп. выстрел',bonusAttack:true,bonusId:key,turnId:key,turnRound:round,turnBattleNo:battle}:null};
}
var CHAPTER_ONE_XP={sc1_rats:{easy:100,normal:150,hard:200},sc2_king:{easy:200,normal:250,hard:300},sc3_wolves:{easy:250,normal:350,hard:400},sc4_alpha:{easy:450,normal:700,hard:1000},sc5_bandits:{easy:450,normal:600,hard:600}};
function chapterXP(sceneId,difficulty){return CHAPTER_ONE_XP[sceneId]?.[difficulty] ?? null;}

global.CombatRules = {
    ENEMY_ABILITY_DEFAULTS:ENEMY_ABILITY_DEFAULTS,enemyHasPassive:enemyHasPassive,enemyAbilityIds:enemyAbilityIds,enemyHasAbility:enemyHasAbility,enemyTargetPool:enemyTargetPool,targetShielded:targetShielded,planInterceptChoice:planInterceptChoice,
    ceilGame:ceilGame,
    VERSION: VERSION, BUILD: BUILD,
    CLASS_PASSIVES:CLASS_PASSIVES,CLASS_PASSIVE_CHANCE:CLASS_PASSIVE_CHANCE,classPassive:classPassive,passiveClass:passiveClass,passiveHands:passiveHands,passiveRoll:passiveRoll,planAttackPassives:planAttackPassives,planImpenetrable:planImpenetrable,incomingDamageType:incomingDamageType,rivenActive:rivenActive,rivenEffect:rivenEffect,planRivenTick:planRivenTick,tacticalTurn:tacticalTurn,tacticalReady:tacticalReady,planTacticalEnd:planTacticalEnd,CHAPTER_ONE_XP:CHAPTER_ONE_XP,chapterXP:chapterXP,
    T: T, MULT: MULT, DEF_THRESHOLD: DEF_THRESHOLD, DEF_POWER: DEF_POWER,
    INTERCEPT_CHANCE: INTERCEPT_CHANCE, PRESENCE_STACKS: PRESENCE_STACKS,
    withoutPresence:withoutPresence, presenceStacks: presenceStacks, presenceRevealTargets: presenceRevealTargets,
    turnsLeft: turnsLeft, frostLeft: frostLeft, isFrozen: isFrozen,
    controlLeft: controlLeft, controlReadyLeft: controlReadyLeft, isStunned: isStunned, isRooted: isRooted,
    HELL_FLEX_CHANCE: HELL_FLEX_CHANCE, hellFlexEligible: hellFlexEligible,
    hellFlexReceipt: hellFlexReceipt, planHellFlex: planHellFlex,
    isDisoriented: isDisoriented, isEnemyDisabled: isEnemyDisabled,
    wolfContactBlocks, wolfHolding, wolfEnraged, wolfRelease, wolfPlan, wolfActionCurrent, wolfImpact, enemyAttackPower, WOLF_RAGE_DAMAGE, WOLF_FLIGHT,
    applyStun: applyStun, weaponStunFacts: weaponStunFacts, applyEnemyControl: applyEnemyControl, finishEnemyTurn: finishEnemyTurn,
    damageEnemy: damageEnemy, canEnemyMove: canEnemyMove, canEnemyAttackTarget: canEnemyAttackTarget,
    enemyInMeleeContact: enemyInMeleeContact, heroInMeleeWith:heroInMeleeWith, enemyHitTargetFacts: enemyHitTargetFacts,
    spellBaseDamage:spellBaseDamage, spellDamageLabel:spellDamageLabel, burnLeft: burnLeft, applyBurn: applyBurn, planBurnTick: planBurnTick, bladeFracture:bladeFracture, hpAfterDamage: hpAfterDamage,
    BURN_TURNS: BURN_TURNS, BURN_RATE: BURN_RATE,
    applyFrostbite: applyFrostbite, furyLeft: furyLeft, shouldRoarFury: shouldRoarFury,
    planFury: planFury, planFearWarning:planFearWarning,
    planFearHowl: planFearHowl,
    ENEMY_POTION_BELOW: ENEMY_POTION_BELOW, distributeEnemyPotions: distributeEnemyPotions,
    shouldEnemyDrink: shouldEnemyDrink, planEnemyPotion: planEnemyPotion,
    canRevive: canRevive, planRevive: planRevive, whyCantRevive: whyCantRevive,
    reviveLevels: reviveLevels, REVIVE_LEVELS: REVIVE_LEVELS,
    FROST_TURNS: FROST_TURNS, FURY_TURNS: FURY_TURNS, FURY_BONUS: FURY_BONUS,
    FURY_ROUND: FURY_ROUND,
    FEAR_HOWL_TURN:FEAR_HOWL_TURN,
    REVIVE_HP: REVIVE_HP,
    presenceOnOtherHit: presenceOnOtherHit,
    REVENGE_STREAK: REVENGE_STREAK, REVENGE_STREAK_BOSS: REVENGE_STREAK_BOSS,
    REVENGE_LOW_HP: REVENGE_LOW_HP, LINE_PRESSURE: LINE_PRESSURE,
    RETARGET_CHANCE: RETARGET_CHANCE, RETARGET_CHANCE_SHIELDED: RETARGET_CHANCE_SHIELDED,
    retargetChance: retargetChance, decideRetarget: decideRetarget,
    canBreakaway: canBreakaway, whyNoBreakaway: whyNoBreakaway,
    interceptedTarget:interceptedTarget, interceptReplyReady:interceptReplyReady, movementAttackReady:movementAttackReady, whyCantAdvance:whyCantAdvance, isMeleeAttack:isMeleeAttack, hasRetreatSkill: hasRetreatSkill, retreatHolders: retreatHolders,
    canRetreatReaction: canRetreatReaction, safeRetreatAvailable: safeRetreatAvailable,
    retreatPending: retreatPending, whyCantRetreat: whyCantRetreat, planRetreat: planRetreat,
    isForcedChange: isForcedChange,
    planRevengeRetarget: planRevengeRetarget, resolveBreakaway: resolveBreakaway,
    linePressure: linePressure, revengeStreakNeeded: revengeStreakNeeded,
    revengeNotice: revengeNotice,
    CLASS_TABLE: CLASS_TABLE, GEAR_FOLDERS: GEAR_FOLDERS, STATS: STATS,
    WEAPON_KEYS: WEAPON_KEYS, EFFECT_ICONS: EFFECT_ICONS,
    RAGE_BASE: RAGE_BASE, RAGE_PER_STEP: RAGE_PER_STEP,
    SURROUND_CAP: SURROUND_CAP, SURROUND_DEF: SURROUND_DEF,
    POWER_STRIKE_COST: POWER_STRIKE_COST,
    POWER_ONE_SWEEP: POWER_ONE_SWEEP, POWER_ONE_HAND: POWER_ONE_HAND,
    POWER_TWO_SINGLE: POWER_TWO_SINGLE,
    POWER_TWO_SWEEP: POWER_TWO_SWEEP,
    enemyHP: enemyHP, enemyAlive: enemyAlive,
    isMeleeEnemy: isMeleeEnemy, meleeAttackersOn: meleeAttackersOn,
    meleeAttackerIds: meleeAttackerIds, canEngageMelee: canEngageMelee,
    isSurrounded: isSurrounded, planPowerStrike: planPowerStrike,
    powerStrikeOptions: powerStrikeOptions,
    canPowerStrike: canPowerStrike, whyCantPowerStrike: whyCantPowerStrike,
    applyPowerStrike: applyPowerStrike, powerStrikeMult: powerStrikeMult,
    resolveSweep: resolveSweep, sweepSummary: sweepSummary,
    MOOD_BASE: MOOD_BASE, MOOD_PER_STEP: MOOD_PER_STEP,
    STAT_FLOOR: STAT_FLOOR,

    rollDice: rollDice, diceMin: diceMin, parseRollInput: parseRollInput,
    getRole: getRole, roleIcon: roleIcon, archerStyle: archerStyle, isRogue: isRogue, hasDualDaggers: hasDualDaggers,
    canEquip: canEquip, handAvailable:handAvailable, equipmentKind:equipmentKind, legalHeroSlots:legalHeroSlots,
    heroEquipmentVitals:heroEquipmentVitals, equipmentVitalsFacts:equipmentVitalsFacts,
    changeEquipmentFacts:changeEquipmentFacts, sameEquipmentSlots:sameEquipmentSlots,
    HP_FORMULA_VERSION:HP_FORMULA_VERSION, RACE_BONUSES:RACE_BONUSES,
    heroStats:heroStats,heroLevel:heroLevel,HERO_XP:HERO_XP, strengthMaxHP:strengthMaxHP, upgradeHeroState:upgradeHeroState, upgradeHeroTree:upgradeHeroTree,
    contactFacts:contactFacts, cappedEnemyFacts:cappedEnemyFacts, normalizeMeleeContacts:normalizeMeleeContacts,
    priestContactFacts:priestContactFacts,contactPlayerPositions:contactPlayerPositions,
    computeStats: computeStats, computeVitals: computeVitals, steadfastDefense: steadfastDefense, computeCombatValues: computeCombatValues,
    roundDirectDamage:roundDirectDamage, defenseLabel:defenseLabel,
    resolveRoll: resolveRoll, exactDamage:exactDamage, scaleDamage:scaleDamage, resourceCost:resourceCost, resolveDefense: resolveDefense, defenseKind:defenseKind,
    deriveEnemyEffects: deriveEnemyEffects, derivePlayerEffects: derivePlayerEffects,
    isEffectActive: isEffectActive, canDefend: canDefend, rogueHidden: rogueHidden, presencePriorityTarget: presencePriorityTarget, releaseHeroContacts: releaseHeroContacts, isTargetable: isTargetable,
    attackEffectAllowed:attackEffectAllowed, planHeadStun:planHeadStun, HEAD_STUN_CHANCE:HEAD_STUN_CHANCE, heroDamageControlFacts:heroDamageControlFacts,
    inCombat:inCombat, cooldownFacts:cooldownFacts, bardInstrument:bardInstrument,
    hasExtraAction: hasExtraAction, whyNoExtraAction: whyNoExtraAction,
    planExtraAction: planExtraAction, skipsLeft: skipsLeft,
    SKIPS_AFTER_EXTRA: SKIPS_AFTER_EXTRA,
    statSteps: statSteps, STAT_STEP: STAT_STEP,
    equippedHand:equippedHand, isUnarmed: isUnarmed, canFightUnarmed: canFightUnarmed,
    unarmedDamage: unarmedDamage, UNARMED_STAT: UNARMED_STAT,
    armedState: armedState, whyCantAttack: whyCantAttack,
    DRUNK_STEPS: DRUNK_STEPS, DRUNK_MAX: DRUNK_MAX, HANGOVER_FROM_STEP: HANGOVER_FROM_STEP,
    HANGOVER_FROM_STEP_BARD: HANGOVER_FROM_STEP_BARD, hangoverThreshold: hangoverThreshold,
    drunkStep: drunkStep, drunkPercent: drunkPercent, hasHangover: hasHangover,
    deriveDrunkEffects: deriveDrunkEffects, defenseModifier: defenseModifier, defenseParts:defenseParts,
    allyHitChance: allyHitChance, rollsIntoAlly: rollsIntoAlly,
    drunkAfterBattle: drunkAfterBattle, drunkAfterSleep: drunkAfterSleep,
    clearHangover: clearHangover, drinkClearsHangover: drinkClearsHangover, battleResetFacts: battleResetFacts, BATTLE_RESET: BATTLE_RESET,
    battleRecoveryRate:battleRecoveryRate, planBattleRecovery:planBattleRecovery, planGroupEscape:planGroupEscape,
    resolveRevenge: resolveRevenge, isOrdinaryAnimal:isOrdinaryAnimal, planAnimalRetarget:planAnimalRetarget, planShieldRetarget:planShieldRetarget, revengeStep:revengeStep, whyCantMeleeTarget:whyCantMeleeTarget,
    resolveSkinning: resolveSkinning, trophyFor: trophyFor, isSkinnable: isSkinnable,
    planLoot: planLoot, lootMultiplier: lootMultiplier, SKIN_THRESHOLD: SKIN_THRESHOLD,
    planXP: planXP, enemyRollModifier: enemyRollModifier,
    AMBUSH_ID: AMBUSH_ID, AMBUSH_SPREAD: AMBUSH_SPREAD, planAmbushReward: planAmbushReward,
    relicDaysLeft: relicDaysLeft, relicCooldowns:relicCooldowns, relicCooldownLeft:relicCooldownLeft,
    planSpookTurn:planSpookTurn, mercBattleMark: mercBattleMark, mercLeavesWith: mercLeavesWith,
    SELL_RATE: SELL_RATE, shopSells: shopSells, shopPrice: shopPrice, shopBuysBack: shopBuysBack,
    buybackPrice: buybackPrice, whyCantSell: whyCantSell,
    namedDrops: namedDrops, isRandomLoot: isRandomLoot,
    POWER_MAX: POWER_MAX, POWER_PER_CAST: POWER_PER_CAST, POWER_STEPS: POWER_STEPS,
    POWER_PER_STEP: POWER_PER_STEP, powerCashback: powerCashback,
    powerAfterCast: powerAfterCast, canEmpower: canEmpower, planEmpower: planEmpower,
    applyEmpower: applyEmpower, applyEmpowerResult:applyEmpowerResult, empowerSteps: empowerSteps,
    canUseEmpower: canUseEmpower, EMPOWER_CURRENT: EMPOWER_CURRENT, EMPOWER_CLASSES: EMPOWER_CLASSES,
    CANTRIP_PER_CAST: CANTRIP_PER_CAST, CANTRIP_PER_STEP: CANTRIP_PER_STEP,
    faithAfterCast: faithAfterCast, HOLY_FAITH_CASHBACK: HOLY_FAITH_CASHBACK,
    planFaithAward:planFaithAward, faithKillFacts:faithKillFacts, faithMiracleEligible:faithMiracleEligible,
    faithManaOptions:faithManaOptions, faithManaCost:faithManaCost,
    whyCantFaithMana:whyCantFaithMana, planFaithMana:planFaithMana,
    canDonate: canDonate, whyCantDonate: whyCantDonate, planDonation: planDonation,
    canBuyAtTavern: canBuyAtTavern, whyCantBuyAtTavern: whyCantBuyAtTavern,
    roomCost: roomCost, canRentRoom: canRentRoom, whyCantRentRoom: whyCantRentRoom,
    planSleep: planSleep, planNightRest:planNightRest,
    canBuy: canBuy, whyCantBuy: whyCantBuy, planBuy: planBuy,
    canHireMerc: canHireMerc, whyCantHireMerc: whyCantHireMerc,
    MERC_COOLDOWN: MERC_COOLDOWN,
    canChurchRevive: canChurchRevive, whyCantChurchRevive: whyCantChurchRevive,
    whyCantChurchCure: whyCantChurchCure, planChurchCure: planChurchCure,
    planChurchRevive: planChurchRevive,
    sceneHPMult: sceneHPMult, sceneAtkMult: sceneAtkMult,
    sceneMult: sceneMult, sceneMults: sceneMults, SCENE_MULTS: SCENE_MULTS,
    toughenEnemy: toughenEnemy,
    fieldAuras: fieldAuras, BOSS_AURAS: BOSS_AURAS, FEAR_AURA: FEAR_AURA,
    planSpawn: planSpawn, spawnMultiplier: spawnMultiplier, buffEnemy: buffEnemy,
    spawnCap: spawnCap, spawnCapRatio: spawnCapRatio,
    SPAWN_PER_PLAYER_CAP: SPAWN_PER_PLAYER_CAP,
    evaluateLastStand: evaluateLastStand, packScatter: packScatter, planWolfMorale: planWolfMorale,
    isPackMember: isPackMember, isPackLeader: isPackLeader,
    pickEnemyTarget: pickEnemyTarget, resolveEnemyAttack: resolveEnemyAttack, buildQueue: buildQueue,wolfPhaseCardVisible:wolfPhaseCardVisible,planWolfPhaseChoice:planWolfPhaseChoice,planWolfPhaseTransition:planWolfPhaseTransition,
    SHIELD_PENALTY: SHIELD_PENALTY, SHIELD_COOLDOWN: SHIELD_COOLDOWN,
    SHIELD_WITH_SHIELD: SHIELD_WITH_SHIELD, SHIELD_TWO_HANDED: SHIELD_TWO_HANDED,
    shieldPenalty: shieldPenalty, shieldDefBonus: shieldDefBonus,
    canRaiseShield: canRaiseShield, shieldCooldownLeft: shieldCooldownLeft,
    SHIELD_CHARGES: SHIELD_CHARGES, shieldChargesLeft: shieldChargesLeft,
    shieldActive: shieldActive, planShieldHit: planShieldHit, planShieldAttack:planShieldAttack, planShield: planShield, shieldWouldCover: shieldWouldCover,
    whyCantRaiseShield: whyCantRaiseShield,
    resolvePresence: resolvePresence, clearPresenceIfOther: clearPresenceIfOther,
    interceptUsed:interceptUsed,interceptFacts:interceptFacts,whyCantIntercept:whyCantIntercept, interceptNeedsShieldChoice:interceptNeedsShieldChoice, planInterceptReaction:planInterceptReaction,
    shadowInterceptBlocked: shadowInterceptBlocked,
    pickInterceptors: pickInterceptors, rollIntercepts: rollIntercepts,
    shouldCheckIntercept: shouldCheckIntercept, markInterceptAttempt: markInterceptAttempt,
    interceptApplies: interceptApplies, resolveIntercept: resolveIntercept,
    INTERCEPT_REASON: INTERCEPT_REASON,
    bankStatement: bankStatement, bankInterest: bankInterest, bankAccrue: bankAccrue, bankWeeksPassed: bankWeeksPassed,
    shopOrder,
    loanTerms,loanAction,collectLoans,bankArrival,confirmBankCaption,
    BANK_RATE_PER_WEEK: BANK_RATE_PER_WEEK, BANK_WEEK_DAYS: BANK_WEEK_DAYS,
    bankDeposit: bankDeposit, bankWithdraw: bankWithdraw, whyCantBank: whyCantBank,
    bankWeekBase: bankWeekBase, bankRoll: bankRoll,
    RAGE_ON_START: RAGE_ON_START,
    rageOnBattleStart: rageOnBattleStart, rageAfter: rageAfter,
    moodAfterSleep: moodAfterSleep, MOOD_AFTER_SLEEP: MOOD_AFTER_SLEEP,
    moodAfterAttack: moodAfterAttack, moodFromDrink: moodFromDrink,
    moodOnEnemyDeath: moodOnEnemyDeath, moodOnHitTaken: moodOnHitTaken,
    moodOnAllyCrit: moodOnAllyCrit, rageGainsOnDefense: rageGainsOnDefense,
    fortuneCharges:fortuneCharges, fortunePending:fortunePending, fortuneActionEligible:fortuneActionEligible, whyCantFortune:whyCantFortune,
    PAID_BARD_SONGS:PAID_BARD_SONGS,learnedBardSongs:learnedBardSongs,knowsBardSong:knowsBardSong,planLearnSong:planLearnSong,
    planFortuneGrant:planFortuneGrant, startFortuneChoice:startFortuneChoice, rerollFortune:rerollFortune,
    acceptFortune:acceptFortune, fortuneRollId:fortuneRollId, fortuneAttackPlan:fortuneAttackPlan,
    SONGS: SONGS, SONG_COST: SONG_COST, SONG_ROUNDS: SONG_ROUNDS,
    canDoubleShot: canDoubleShot, whyCantDoubleShot: whyCantDoubleShot,
    planDoubleShot: planDoubleShot,
    doubleShotPending: doubleShotPending, planDoubleShotSequence: planDoubleShotSequence,
    doubleShotRollIndex: doubleShotRollIndex, doubleShotTarget: doubleShotTarget,
    doubleShotRollId: doubleShotRollId, doubleShotFortuneEligible: doubleShotFortuneEligible,
    nextDoubleShotArrow: nextDoubleShotArrow, shotsLeft: shotsLeft, afterShot: afterShot,
    DOUBLE_SHOT_SHOTS: DOUBLE_SHOT_SHOTS,
    DOUBLE_SHOT_COOLDOWN: DOUBLE_SHOT_COOLDOWN, isBowArcher: isBowArcher,
    HUNTER_MARK_COOLDOWN: HUNTER_MARK_COOLDOWN, HUNTER_MARK_ROUNDS: HUNTER_MARK_ROUNDS,
    HUNTER_MARK_BONUS: HUNTER_MARK_BONUS, hunterMarkActive: hunterMarkActive,partyHunterMarkActive:partyHunterMarkActive,
    canHunterMark: canHunterMark, whyCantHunterMark: whyCantHunterMark, planHunterMark: planHunterMark,
    canSneakHit: canSneakHit, whyCantSneakHit: whyCantSneakHit,
    planSneakHit: planSneakHit, isSneakHit: isSneakHit,
    SNEAK_HIT_COOLDOWN: SNEAK_HIT_COOLDOWN, HAMSTRING_COOLDOWN: HAMSTRING_COOLDOWN,
    skillCooldownLeft: skillCooldownLeft,
    canHamstring: canHamstring, whyCantHamstring: whyCantHamstring,
    planHamstring: planHamstring, hamstringAttackRecorded: hamstringAttackRecorded,
    applyHamstring: applyHamstring,
    resolvePresenceSneaky: resolvePresenceSneaky,
    usedToday: usedToday, usedThisBattle: usedThisBattle,
    TITLES: TITLES, titleFor: titleFor, nextTitle: nextTitle,
    spellHeal: spellHeal, planSpellHeal: planSpellHeal,
    deepWoundActive:deepWoundActive, planDeepWoundHit:planDeepWoundHit, planDeepWoundTick:planDeepWoundTick,
    woundTurnPending:woundTurnPending, physicalHealFacts:physicalHealFacts,
    sicknessActive:sicknessActive,sicknessMaxHP:sicknessMaxHP,sicknessVitals:sicknessVitals,
    infectionActive:infectionActive,infectionDiseaseChance:infectionDiseaseChance,planInfectionHit:planInfectionHit,
    planInfectionEnd:planInfectionEnd,planWoundTick:planWoundTick,resurrectionCleanse:resurrectionCleanse,
    PRIEST_HEALING_RAY: PRIEST_HEALING_RAY,
    PRAYERS: PRAYERS, PRAYER_COST: PRAYER_COST, PRAYER_ROUNDS: PRAYER_ROUNDS,
    PRAYER_SELF_MULT: PRAYER_SELF_MULT,
    activePrayer: activePrayer,activePrayers:activePrayers,prayerMap:prayerMap,prayerStats:prayerStats,vitalsWithPrayer:vitalsWithPrayer,resourceView:resourceView,normalizePlayerResources:normalizePlayerResources,resourceMutation:resourceMutation, canPray: canPray, whyCantPray: whyCantPray,
    planPrayer: planPrayer, prayerBonus: prayerBonus, planPrayerTarget: planPrayerTarget, clampToMax: clampToMax, mercLevel: mercLevel, hasItem: hasItem,
    canSecondWind: canSecondWind, whyCantSecondWind: whyCantSecondWind,
    planSecondWind: planSecondWind, SECOND_WIND_HP: SECOND_WIND_HP,
    SECOND_WIND_COST: SECOND_WIND_COST,
    canMeditate: canMeditate, whyCantMeditate: whyCantMeditate,
    planMeditate: planMeditate, MEDITATE_SHARE: MEDITATE_SHARE,
    canSing: canSing, whyCantSing: whyCantSing, planSong: planSong,
    songNow:songNow,setSongClockOffset:setSongClockOffset, INSPIRING_COST:INSPIRING_COST, INSPIRING_ROUNDS:INSPIRING_ROUNDS, inspiringActive:inspiringActive,
    inspiringProtection:inspiringProtection, whyCantInspiring:whyCantInspiring, planInspiring:planInspiring,
    shortenHeroControl:shortenHeroControl, suppressInspiringEffect:suppressInspiringEffect, planHeroControl:planHeroControl,
    heroControlStamps:heroControlStamps, heroActionControlled:heroActionControlled,whyCantWait:whyCantWait,planWait:planWait,waitEffectFacts:waitEffectFacts,ownTurnKey:ownTurnKey,WAIT_EFFECT_MESSAGE:WAIT_EFFECT_MESSAGE,WAIT_CONTROL_MESSAGE:WAIT_CONTROL_MESSAGE,
    songAffects: songAffects, songDeafTargets: songDeafTargets,
    songOutcome: songOutcome, songPower: songPower, songEffectSize: songEffectSize,
    SONG_LABEL: SONG_LABEL, SONG_MISS: SONG_MISS, SONG_HALF: SONG_HALF,
    songActive: songActive, songModifier: songModifier, songEffect: songEffect,
    MOOD_PER_ALLY_CRIT: MOOD_PER_ALLY_CRIT,
    MOOD_PER_ENEMY_DEATH: MOOD_PER_ENEMY_DEATH, MOOD_LOST_WHEN_HIT: MOOD_LOST_WHEN_HIT,
    moodAfterDrink: moodAfterDrink, canBardAct: canBardAct,
    BARD_EMPTY_MOOD: BARD_EMPTY_MOOD,
    consumesSecondAction: consumesSecondAction,
    /* MOOD_BASE и MOOD_PER_STEP вынесены выше — второй раз не надо. */
    MOOD_PER_ATTACK: MOOD_PER_ATTACK, MOOD_ALLY_SHARE: MOOD_ALLY_SHARE
};

})(typeof window !== 'undefined' ? window : globalThis);
