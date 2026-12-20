// Only known authored equipment and front portraits participate in migration.
(function(w){
 const gear=new Set(["assets/gear/archer/belt/leather_belt", "assets/gear/archer/chest/leather_jacket", "assets/gear/archer/chest/leather_jacket_woman", "assets/gear/archer/feet/leather_boots", "assets/gear/archer/gloves/leather_gloves", "assets/gear/archer/head/leather_hood", "assets/gear/archer/mainhand/long_bow", "assets/gear/archer/mainhand/rusty_dagger", "assets/gear/archer/mainhand/rusty_dagger_off", "assets/gear/archer/mainhand/short_bow", "assets/gear/bard/belt/favorite_belt", "assets/gear/bard/chest/old_gypsy_shirt", "assets/gear/bard/feet/pawnshop_winklepickers", "assets/gear/bard/gloves/grandmother_bracers", "assets/gear/bard/head/someone_hat", "assets/gear/bard/mainhand/daddy_old_lute", "assets/gear/bard/mainhand/dead_bards_lute", "assets/gear/mage/belt/old_belt", "assets/gear/mage/cb0ab675-5299-4885-9220-3ebb48c7c49f", "assets/gear/mage/chest/old_robe", "assets/gear/mage/feet/worn_shoes", "assets/gear/mage/gloves/old_gloves", "assets/gear/mage/head/linen_hat", "assets/gear/mage/mainhand/ambrosia_wand", "assets/gear/mage/mainhand/stick_staff", "assets/gear/neck/blue_amulet_int", "assets/gear/neck/copper_amulet", "assets/gear/neck/purple_amulet", "assets/gear/offhand/dried_frog", "assets/gear/offhand/hunting_knife", "assets/gear/offhand/torch", "assets/gear/offhand/wooden_shield", "assets/gear/poison/small_health", "assets/gear/poison/small_mana", "assets/gear/relic/relic_spook", "assets/gear/rings/copper_ring", "assets/gear/rings/green_ring_agi", "assets/gear/rings/knuckle_ring", "assets/gear/spells/aggro", "assets/gear/spells/already_catch", "assets/gear/spells/archer_escape", "assets/gear/spells/archer_target", "assets/gear/spells/banditos_fury", "assets/gear/spells/burn", "assets/gear/spells/deep_wound", "assets/gear/spells/devils_groove", "assets/gear/spells/diss_track", "assets/gear/spells/double_shot", "assets/gear/spells/drunked", "assets/gear/spells/fireball", "assets/gear/spells/frostbite", "assets/gear/spells/groovy_riff", "assets/gear/spells/hamstring", "assets/gear/spells/hangover ", "assets/gear/spells/healing_beam", "assets/gear/spells/healing_hand", "assets/gear/spells/holly_arcane", "assets/gear/spells/holly_deff", "assets/gear/spells/icebolt", "assets/gear/spells/immobilized", "assets/gear/spells/impenetrable", "assets/gear/spells/infected_wound", "assets/gear/spells/inspiring_riff_buff", "assets/gear/spells/laceration", "assets/gear/spells/mastery", "assets/gear/spells/meditation", "assets/gear/spells/near", "assets/gear/spells/no_target", "assets/gear/spells/range_escape", "assets/gear/spells/ready", "assets/gear/spells/resurection", "assets/gear/spells/royal_top_up", "assets/gear/spells/second_wind", "assets/gear/spells/shadowpng", "assets/gear/spells/sickness", "assets/gear/spells/stun", "assets/gear/spells/surrounded", "assets/gear/spells/tactical_superiority", "assets/gear/spells/target", "assets/gear/spells/total_defense", "assets/gear/spells/true_faith", "assets/gear/spells/wolf_howl", "assets/gear/spells/wolf_rage", "assets/gear/templates/gloves", "assets/gear/templates/textiles", "assets/gear/warrior/belt/iron_belt", "assets/gear/warrior/chest/rusty_plate_armor_chainmail_woman", "assets/gear/warrior/chest/rusty_plate_armor_man", "assets/gear/warrior/feet/iron_boots", "assets/gear/warrior/gloves/old_plated_gloves", "assets/gear/warrior/head/rusty_helmet", "assets/gear/warrior/mainhand/faceted_club", "assets/gear/warrior/mainhand/rusty_axe", "assets/gear/warrior/mainhand/rusty_double_hands_axe", "assets/gear/warrior/mainhand/rusty_sword"]);
 const missed=new Map();
 const pathRe=/(assets\/(?:gear\/[^?#]+|heroes\/client\/drow\/[^/?#]+))\.(webp|png)([?#].*)?$/i;
 function parts(src){
  if(typeof src!=='string'||!src.includes('assets/'))return;
  const m=src.match(pathRe);if(!m)return;
  const name=m[1].replace(/%20/g,' ');
  if(!gear.has(name)&&!/^assets\/heroes\/client\/drow\/\w+_drow_base_\d+$/.test(name))return;
  return {name,prefix:src.slice(0,m.index),end:m[3]||''}
 }
 function primary(name){
  return name.replace('/priest_male_drow_base_1','/priest_male_drow_base_2')
    .replace('/mage_male_drow_base_1','/mage_male_drow_base_3')
    .replace('/priest_female_drow_base_2','/priest_female_drow_base_4')
 }
 function legacy(name){
  if(name.endsWith('bard_male_drow_base_2')||name.includes('/templates/'))return '';
  if(name.endsWith('offhand/hunting_knife'))return 'assets/icons/hunt_knife_icon.png';
  return name.replace('/priest_male_drow_base_2','/priest_male_drow_base_1')
    .replace('/mage_male_drow_base_3','/mage_male_drow_base_1')
    .replace('/leather_jacket_woman','/leather_jacket')+'.png'
 }
 w.gbArtPath=src=>{
  const p=parts(src);if(!p)return src;
  const n=primary(p.name),old=(missed.get(n)||0)>Date.now()&&legacy(n);
  return p.prefix+(old||n+'.webp')+p.end
 };
 w.gbOldArt=src=>{
  const p=parts(src);if(!p||!/\.webp(?:[?#]|$)/i.test(src))return '';
  const old=legacy(primary(p.name));return old?p.prefix+old+p.end:''
 };
 w.gbArtFallback=img=>{
  const src=img?.getAttribute?.('src'),alt=w.gbOldArt(src);if(!alt)return false;
  missed.set(primary(parts(src).name),Date.now()+30000);
  img.src=alt;return true;
 };
 // Capture before inline onerror handlers remove or hide the failed image.
 if(typeof document!=='undefined'&&document.addEventListener)
   document.addEventListener('error',e=>{if(e.target?.tagName==='IMG'&&w.gbArtFallback(e.target))e.stopImmediatePropagation()},true);
 w.gbGearIcons=items=>{
  for(const [id,it] of Object.entries(items||{})){
   if(!it||typeof it!=='object')continue;
   if(typeof it.icon==='string'){
    if(id==='rusty_dagger_off')it.icon=it.icon.replace(/\/rusty_dagger\.(png|webp)$/,'/rusty_dagger_off.webp');
    it.icon=w.gbArtPath(it.icon)
   }
   if(it.icons)for(const k of Object.keys(it.icons))it.icons[k]=w.gbArtPath(it.icons[k]);
   if(it.assetProfile)for(const k of ['image','path'])if(it.assetProfile[k])it.assetProfile[k]=w.gbArtPath(it.assetProfile[k])
  }
  return items
 };
})(typeof window!=='undefined'?window:globalThis);

/* ═══════════════════════════════════════════════════════════
   ОТКУДА БЕРУТСЯ КАРТИНКИ: сеть или локальная папка
   ═══════════════════════════════════════════════════════════
   Подключать ПЕРВЫМ, до всех data-*.js: они склеивают полные пути прямо
   при загрузке (GITHUB_URL + "assets/..."), поэтому база должна быть
   известна раньше них. Переключение на лету поэтому и невозможно —
   только с перезагрузкой страницы.

   Раньше база была объявлена в ТРЁХ местах: своей строкой в app.js, своей
   в streamer-app.js и в оболочке дашборда. Разъехались бы при первой же
   смене адреса. Теперь одна.

   Настройка ПОУСТРОЙСТВЕННАЯ, а не общая на комнату. Иначе, переключив
   дашборд на локальную папку, ГМ сломал бы картинки на телефонах игроков:
   папки с ассетами у них нет и быть не может.
   ═══════════════════════════════════════════════════════════ */

(function (w) {
    var ONLINE = 'https://drdrum666.github.io/grivensburg-project/';
    var OFFLINE = '';            /* пусто = рядом с html: site/assets/... */
    var KEY = (w.location && w.location.protocol === 'file:') ? 'grivensburg_assets_hf42_portable' : 'grivensburg_assets_39';

    function read() {
        try {
            var v = w.localStorage && w.localStorage.getItem(KEY);
            return v === 'offline' ? 'offline' : 'online';
        } catch (e) { return 'online'; }   /* localStorage закрыт — работаем из сети */
    }

    /* Адрес можно задать и ссылкой: ?assets=offline. Нужно стримеру и
       клиенту, у которых своей кнопки нет. Выбор запоминается. */
    try {
        var q = new URLSearchParams(w.location && w.location.search || '');
        var forced = q.get('assets');
        if (forced === 'offline' || forced === 'online') {
            w.localStorage.setItem(KEY, forced);
        }
    } catch (e) { /* не вышло — не страшно */ }

    var mode = /^(content|blob|data):$/.test(w.location?.protocol) ? 'online' : read();

    w.ASSET_MODE = mode;
    w.GITHUB_URL = (mode === 'offline') ? OFFLINE : ONLINE;

    /* Переключить и перезагрузить. Зовёт кнопка в дашборде. */
    w.setAssetMode = function (next) {
        try { w.localStorage.setItem(KEY, next === 'offline' ? 'offline' : 'online'); }
        catch (e) { return false; }
        if (w.location && w.location.reload) w.location.reload();
        return true;
    };
    w.toggleAssetMode = function () {
        return w.setAssetMode(read() === 'offline' ? 'online' : 'offline');
    };

    /* Достроить путь. Готовые ссылки не трогаем. */
    w.assetUrl = function (path) {
        if (!path) return '';
        var p = w.gbArtPath(String(path));
        if (p.indexOf('http') === 0) return p;
        /* ПРОБЕЛЫ И СКОБКИ В ИМЕНАХ. У части файлов они есть: «groovy_riff .png»
           с пробелом перед точкой, «suchkam trash (5).mp3». Без кодирования
           браузер такой адрес не находит и МОЛЧА показывает пустоту — ровно
           так же, как при опечатке в имени.

           Кодируем каждое звено пути отдельно, чтобы косые уцелели: закодируй
           их — и путь развалится целиком. То же делает soundUrl для звука. */
        return w.GITHUB_URL + p.split('/').map(encodeURIComponent).join('/');
    };

    /* В разметке остались прямые ссылки: иконки кубиков, фон шапки, сундук
       лута. Часть из них сидит внутри <style>, поэтому в js их не подменить
       по одной. Разово переписываем при загрузке — один проход, не в слое
       отрисовки. Онлайн-режим ничего не трогает.

       Оба адреса ниже — исторические: часть картинок бралась с github.io,
       часть с raw.githubusercontent. Оставлены оба, чтобы старая разметка
       переключалась целиком. */
    if (mode === 'offline' && typeof document !== 'undefined') {
        var PREFIXES = [
            'https://drdrum666.github.io/grivensburg-project/',
            'https://raw.githubusercontent.com/drdrum666/grivensburg-project/main/'
        ];
        var strip = function (text) {
            for (var i = 0; i < PREFIXES.length; i++) {
                text = text.split(PREFIXES[i]).join(OFFLINE);
            }
            return text;
        };
        var sweep = function () {
            var i, n;
            var styles = document.getElementsByTagName('style');
            for (i = 0; i < styles.length; i++) styles[i].textContent = strip(styles[i].textContent);
            var imgs = document.getElementsByTagName('img');
            for (i = 0; i < imgs.length; i++) {
                var src = imgs[i].getAttribute('src');
                if (src) imgs[i].setAttribute('src', strip(src));
            }
            var all = document.querySelectorAll('[style*="drdrum666"]');
            for (i = 0, n = all.length; i < n; i++) {
                all[i].setAttribute('style', strip(all[i].getAttribute('style')));
            }
        };
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', sweep);
        } else sweep();
    }
})(typeof window !== 'undefined' ? window : globalThis);
