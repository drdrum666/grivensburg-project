// ═══════════════════════════════════════════════════════════
// БАЗА ДАННЫХ: МУЗЫКА И ОЗВУЧКА
// ═══════════════════════════════════════════════════════════
// Подключается ПОСЛЕ baza/assets.js.
//
// Почему список, а не «играть всё из папки». Страница не может спросить у
// диска, что лежит в папке, — ни с файла, ни с сайта. Поэтому имена
// перечислены здесь.
//
// Чтобы добавить трек, НЕ трогая код: положите файл по образцу
// battle_01.mp3, battle_02.mp3 … — перебор найдёт его сам (см. probeTracks).
// Свои имена — только через этот список.
//
// ВАЖНО: в именах джинглов есть ПРОБЕЛЫ и СКОБКИ. В браузере такие пути
// обязаны кодироваться, иначе файл не найдётся. Этим занимается soundUrl().
// ═══════════════════════════════════════════════════════════

    // HF41 · Optional spectral ducking from Music Player v10.
    window.GBAdaptive = (function () {
    'use strict';
    const step=(v,min,max)=>typeof v==='number' && Number.isFinite(v) ? Math.max(min,Math.min(max,Math.round(v))) : -3;
    function options(st){
      return {enabled:st?.enabled!==false,mono:st?.mono!==false, cap:-step(-(st?.cap??3),-6,-1), threshold:step(st?.threshold,-8,2),release:st?.release==='fast'?'fast':'slow'};
    }
    function createAdaptiveMusic(ctx, input, voice, output, silence){
 const centers=[100,220,480,1050,2300,5100,11000];
 const clip=(x,a,b)=>Math.min(b,Math.max(a,x)), ramp=(x,a,b)=>clip((x-a)/(b-a),0,1);
 const attack=.022, fast=.10, slow=.47;
 let enabled=false,cap=3,threshold=-3,release=slow,timer;
 let cuts=centers.map(()=>0);
 let voiceDb=-130,lastSample=-Infinity;
 const deltas=centers.map(()=>null);
 function reading(){
   const fresh=enabled&&ctx.currentTime-lastSample<.28;
   return {voiceDb:fresh?voiceDb:-130,delta:fresh?deltas.slice():[],threshold,enabled};
 }
 const eq=centers.map(hz=>{const n=ctx.createBiquadFilter();n.type='peaking';n.frequency.value=Math.min(hz,ctx.sampleRate*.45);n.Q.value=1.22;n.gain.value=0;return n});
 let previous=input;for(const n of eq){previous.connect(n);previous=n}previous.connect(output);
 function stereoAnalysers(src,size){
   const split=ctx.createChannelSplitter(2);src.connect(split);
   return [0,1].map(i=>{const a=ctx.createAnalyser();a.fftSize=size;split.connect(a,i);a.connect(silence);return a});
 }
 function measure(src,hz){
   if(hz){const filter=ctx.createBiquadFilter();filter.type='bandpass';filter.frequency.value=Math.min(hz,ctx.sampleRate*.45);filter.Q.value=1.22;src.connect(filter);src=filter}
   // A ChannelSplitter fills a missing channel with zeros, rather than duplicating mono.
   // The explicit stereo adapter makes mono and dual-mono equal at the detector.
   const stereo=ctx.createGain();stereo.channelCount=2;stereo.channelCountMode='explicit';stereo.channelInterpretation='speakers';src.connect(stereo);
   return stereoAnalysers(stereo,2048).map(a=>[a,new Float32Array(a.fftSize)]);
 }
 const vFull=measure(voice),vd=centers.map(hz=>measure(voice,hz)),md=centers.map(hz=>measure(input,hz));
 const meter=ctx.createGain();meter.channelCount=2;meter.channelCountMode="explicit";meter.channelInterpretation="speakers";input.connect(meter);
 const spectrum=stereoAnalysers(meter,4096);spectrum.forEach(a=>a.smoothingTimeConstant=.69);
 const freq=spectrum.map(a=>new Float32Array(a.frequencyBinCount));
 function level(pairs){
   let sum=0,n=0;for(const [a,x] of pairs){a.getFloatTimeDomainData(x);for(const y of x)sum+=y*y;n+=x.length}
   return 10*Math.log10(sum/n+1e-13)
 }
 function targetGains(v,m,total,threshold,cap){
   const gate=ramp(total,-57,-43),floor=Math.max(-64,total-35);
   const raw=v.map((x,i)=>cap*gate*ramp(x,floor,floor+14)*ramp(m[i]-x-threshold,0,10));
   const sum=raw.reduce((a,b)=>a+b,0),mult=sum>cap*1.65?cap*1.65/sum:1;
   return raw.map(x=>-x*mult);
 }
 function set(i,db,tau=undefined){
   const p=eq[i].gain,now=ctx.currentTime,old=cuts[i];
   if(tau===undefined&&Math.abs(old-db)<.05 && (db!==0||old===0))return;
   if(typeof p.cancelAndHoldAtTime==='function')p.cancelAndHoldAtTime(now);else p.cancelScheduledValues(now);
   p.setTargetAtTime(db,now,tau??(db<old?attack:release));cuts[i]=db;
 }
 function tick(){
   if(!enabled)return;
   const total=level(vFull);
   voiceDb=total;lastSample=ctx.currentTime;
   const voiced=total>=-57;
   const v=voiced?vd.map(level):null,m=voiced?md.map(level):null;
   for(let i=0;i<centers.length;i++)deltas[i]=voiced&&v[i]>Math.max(-64,total-35)?m[i]-v[i]:null;
   const aim=voiced?targetGains(v,m,total,threshold,cap):centers.map(()=>0);
   aim.forEach((v,i)=>set(i,v));
 }
 function response(hzs,dbs,amp,phase){
   dbs.fill(0);for(const n of eq){n.getFrequencyResponse(hzs,amp,phase);for(let i=0;i<hzs.length;i++)dbs[i]+=20*Math.log10(Math.max(1e-8,amp[i]||1e-8))}
 }
 function readSpectrum(hzs,dbs){
   spectrum.forEach((a,i)=>a.getFloatFrequencyData(freq[i]));const unit=spectrum[0].fftSize/ctx.sampleRate;
   for(let i=0;i<hzs.length;i++){
     const b=hzs[i]*unit,l=Math.floor(b),z=b-l,ri=Math.min(l+1,freq[0].length-1),li=Math.min(l,freq[0].length-1);let p=0;
     for(const arr of freq)p+=(1-z)*10**(Math.max(-110,arr[li])/10)+z*10**(Math.max(-110,arr[ri])/10);
     dbs[i]=10*Math.log10(p*.5+1e-11);
   }
 }
 let active=false;
 function start(){active=true;if(enabled&&timer==null)timer=setInterval(tick,24)}
 function stop(){active=false;clearInterval(timer);timer=null;cuts.forEach((_,i)=>set(i,0,.025))}
 return {eq, reading,targetGains, readSpectrum,response,maxFrequency:Math.min(18000,ctx.sampleRate*.45),start,stop,
  configure(values){
   const was=enabled,newRelease=values.release==='fast'?fast:slow,oldRelease=release;
   enabled=!!values.enabled;threshold=clip(+values.threshold,-8,2);cap=clip(+values.cap,1,6);release=newRelease;
   if(was&&!enabled)cuts.forEach((_,i)=>set(i,0,.035));
   if(enabled&&oldRelease!==release)cuts.forEach((v,i)=>set(i,v,v<eq[i].gain.value?attack:release));
   if(!enabled){clearInterval(timer);timer=null}else if(active){start();tick()}
  }
 };
}

    // Don't construct the detector bank for listeners who leave it off.
    function insert(ctx, input, voice, output, silence) {
      const bypass=ctx.createGain();
      input.connect(bypass).connect(output);
      let settings=options(), active=false, processor=null, unavailable=false;
      function init() {
        if(processor||unavailable)return processor;
        const send=ctx.createGain();send.gain.value=0;
        try{
          const fx=createAdaptiveMusic(ctx,input,voice,send,silence);
          fx.configure(settings);
          if(active)fx.start();
          send.connect(output);
          bypass.gain.value=0;send.gain.value=1;
          processor=fx;
        }catch(e){
          unavailable=true;bypass.gain.value=1;send.gain.value=0;
          console.warn('GB adaptive mixer unavailable',e);
        }
        return processor;
      }
      let hz,cut,power,amps,phases;
      return {
        configure(value){
          settings=options(value);
          // The dedicated GainNode downmixes L/R with speaker rules. The music bus stays stereo.
          if(voice.channelCount!==(settings.mono?1:2))voice.channelCount=settings.mono?1:2;
          if(voice.channelCountMode!=='explicit')voice.channelCountMode='explicit';
          if(processor)processor.configure(settings);
          else if(settings.enabled)init();
        },
        start(){active=true;processor?.start()},
        stop(){active=false;processor?.stop()},
        spectrum(){
          const fx=init();if(!fx)return null;
          if(!hz){
            hz=Float32Array.from({length:128},(_,i)=>50*Math.pow(fx.maxFrequency/50,i/127));
            [cut,power,amps,phases]=Array.from({length:4},()=>new Float32Array(128));
          }
          fx.response(hz,cut,amps,phases);
          fx.readSpectrum(hz,power);
          return {max:fx.maxFrequency,cut,power,...fx.reading()};
        }
      };
    }
    return {options,insert};
    })();

    window.musicDB = {
        base: 'sounds/',

        /* Новый стример начинает с intro. Новая сцена выбирает и перемешивает
           свою подборку; повтор снимка сцены трек не перезапускает. */
        /* Фоновая музыка. Имена строго нумерованные, поэтому списки
           СОБИРАЮТСЯ СЧЁТЧИКОМ, а не переписываются руками: добавили
           ambient_21.mp3 — поменяли одно число, и он играет.

           Мирные сцены крутят ВСЮ папку ambient: и ambient_*, и intro_*.
           А вот сама сцена интро берёт ТОЛЬКО intro_* — она задаёт тон
           всей главе, и случайная таверна там не к месту. */
        /* Список файлов репозитория на 06.11.2026: ambient 1–19, intro 1–8,
           battle 1–4 и 6–10. Пятого боевого файла в папке нет. */
        counts: { ambient: 19, intro: 8 },
        battleTracks: [1,2,3,4,6,7,8,9,10],
        inspiringTracks: [1,2,3,4,5],

        /* Установить genderFolders:true у умения после загрузки дублей по полу. */
        spells: {
            funeral_march: {
                dir: 'spels/bard/stinging_dig/',
                sharedFile: 'obossani.mp3'
            },
            groovy_riff: {
                dir: 'spels/bard/groovy_riff/',
                races: {
                    /* Имена СПИСАНЫ с репозитория, а не выдуманы. Пробел перед
                       скобкой автор убрал — но не везде, см. human ниже. */
                    drow: ['jopi_v_ruki(1).mp3','jopi_v_ruki(2).mp3','jopi_v_ruki(3).mp3',
                           'jopi_v_ruki(4).mp3','jopi_v_ruki(5).mp3',
                           'mag_ebash(1).mp3','mag_ebash(2).mp3','mag_ebash(3).mp3','mag_ebash(4).mp3',
                           'suchkam_trash(1).mp3','suchkam_trash(2).mp3','suchkam_trash(3).mp3',
                           'v_kuraj(1).mp3','v_kuraj(2).mp3','v_kuraj(3).mp3','v_kuraj(4).mp3','v_kuraj(5).mp3',
                           'v_mordu(1).mp3','v_mordu(2).mp3','v_mordu(3).mp3','v_mordu(4).mp3'],
                    /* У эльфа vkuraj БЕЗ подчёркивания — так лежит в папке. */
                    elf:  ['jopi_v_ruki(1).mp3','jopi_v_ruki(6).mp3','jopi_v_ruki(7).mp3','jopi_v_ruki(8).mp3',
                           'jopi_v_ruki(9).mp3','jopi_v_ruki(10).mp3','jopi_v_ruki(11).mp3','jopi_v_ruki(12).mp3',
                           'mag_ebash(1).mp3','mag_ebash(2).mp3',
                           'suchkam_trash(1).mp3','suchkam_trash(2).mp3','suchkam_trash(3).mp3','suchkam_trash(4).mp3',
                           'vkuraj(1).mp3','vkuraj(2).mp3','vkuraj(3).mp3','vkuraj(4).mp3',
                           'voin_v_boi(1).mp3','voin_v_boi(2).mp3','voin_v_boi(3).mp3'],
                    /* У человека «suchkam trash» ЧЕРЕЗ ПРОБЕЛ, а у пятого и
                       шестого ещё и пробел перед скобкой. Пути кодирует soundUrl. */
                    human:['jopi_v_ruki(1).mp3','jopi_v_ruki(2).mp3','jopi_v_ruki(3).mp3','jopi_v_ruki(4).mp3',
                           'mag_ebash(1).mp3','mag_ebash(2).mp3','mag_ebash(3).mp3','mag_ebash(4).mp3',
                           'suchkam trash(1).mp3','suchkam trash(2).mp3','suchkam trash(3).mp3',
                           'suchkam trash(4).mp3','suchkam trash (5).mp3','suchkam trash (6).mp3',
                           'v_kuraj(1).mp3','v_kuraj(2).mp3','v_kuraj(3).mp3','v_kuraj(4).mp3','v_kuraj(5).mp3',
                           'voin_v_boi(1).mp3','voin_v_boi(2).mp3','voin_v_boi(3).mp3','voin_v_boi(4).mp3']
                                }
            }
        },

        /* Дроу поют по-эльфийски, орков пока нет — берут человека.
           Ровно та же подмена, что у иконок настроения. */
        raceFallback: { drow: 'drow', orc: 'human', elf: 'elf', human: 'human' }
    };

    /* Пробелы и скобки в путях обязаны кодироваться. */
    window.soundUrl = function (rel) {
        var base = (window.GITHUB_URL || '') + window.musicDB.base;
        return base + String(rel).split('/').map(encodeURIComponent).join('/');
    };

    /* Случайная озвучка умения для расы и пола.
       У записей с разделением по полу включите genderFolders, а пока
       общий набор на расу. Файла нет — вернём пустую строку, тишина
       лучше ошибки. */
    window.resolveSpellSound = function (spell, race, gender, rng) {
        var db = window.musicDB.spells[spell];
        if (!db) return '';
        if (db.sharedFile) {
            const url = window.soundUrl(db.dir + db.sharedFile);
            return {withGender: url, plain: url};
        }
        var r = window.musicDB.raceFallback[race] || 'human';
        var list = db.races[r] || db.races.human || [];
        if (!list.length) return '';
        var pick = list[Math.floor((rng || Math.random)() * list.length)];
        /* Пол ищем подпапкой: spels/bard/groovy_riff/elf/female/файл */
        var sub = db.genderFolders && (gender==='female'||gender==='male') ? gender+'/' : '';
        return { withGender: window.soundUrl(db.dir + r + '/' + sub + pick),
                 plain:      window.soundUrl(db.dir + r + '/' + pick) };
    };

    // HF38: trim the recorded bard jingles only. The player's gain and
    // the long inspiring track keep their own levels.
    window.makeBardJingle = function (options) {
        const trim = 10 ** (3 / 20);
        let ownedContext = null, current = null;
        function unlock() {
            try {
                if (options.context) return options.context();
                const Ctx = window.AudioContext || window.webkitAudioContext;
                if (!Ctx) return;
                ownedContext ||= new Ctx();
                if (ownedContext.state === 'suspended') ownedContext.resume().catch(()=>{});
                return ownedContext;
            } catch { return null; }
        }
        function refresh() {
            if (!current) return;
            const {audio, node} = current;
            audio.muted = options.muted();
            const level = Math.max(0, Math.min(1, Number(options.volume()) || 0));
            // file:// and native-only players cannot exceed unit volume.
            if (node) {
                audio.volume = 1;
                current.gain.gain.value = level * trim;
            } else audio.volume = Math.min(1, level * trim);
        }
        function stop() {
            if (!current) return;
            const {audio, node, gain} = current;
            current = null;
            audio.onplaying = audio.ontimeupdate = audio.onended = audio.onpause = audio.onerror = null;
            audio.pause();
            node?.disconnect(); gain?.disconnect();
            options.sink?.unduck(audio);
        }
        function play(url, alt) {
            if ((!url && !alt) || options.muted() || typeof Audio === 'undefined') return;
            const sources = [...new Set([url, alt].filter(Boolean))];
            for (const src of sources.slice()) {
                if (typeof src === 'string' && src.startsWith('https://drdrum666.github.io/grivensburg-project/'))
                    sources.push(src.replace('https://drdrum666.github.io/grivensburg-project/', 'https://raw.githubusercontent.com/drdrum666/grivensburg-project/main/'));
            }
            function attempt(i) {
                stop();
                if (i >= sources.length) { options.missing?.(alt || url); return; }
                const audio = new Audio(), entry = current = {audio};
                let src;
                try { src = new URL(sources[i], document.baseURI); } catch { return attempt(i+1); }
                const canRoute = /^(https?:|blob:|data:)$/.test(src.protocol);
                if (canRoute && /^https?:$/.test(src.protocol)) audio.crossOrigin = 'anonymous';
                const failed = error => {
                    if (current !== entry) return;
                    if (error?.name === 'NotAllowedError' || error?.name === 'AbortError') return stop();
                    attempt(i+1);
                };
                // The watchdog is renewed on playback, not while waiting for the network.
                const duck = () => {
                    if (current === entry && !audio.paused && !audio.ended) options.sink?.duck(5000,audio);
                };
                audio.onplaying = () => {
                    if (current !== entry) return;
                    const ctx = canRoute && unlock();
                    if (!entry.node && ctx?.state === 'running') {
                        try {
                            const gain = ctx.createGain();
                            gain.connect(ctx.destination);
                            entry.node = ctx.createMediaElementSource(audio);
                            entry.gain = gain;
                            entry.node.connect(gain);
                        } catch { /* Keep native playback if Web Audio isn't available. */ }
                    }
                    refresh(); duck();
                };
                audio.ontimeupdate = duck;
                audio.onended = audio.onpause = () => { if (current === entry) stop(); };
                audio.onerror = failed;
                audio.preload = 'auto';
                refresh();
                audio.src = src.href;
                try { audio.play()?.catch(failed); } catch (err) { failed(err); }
            }
            attempt(0);
        }
        return {play, stop, refresh, unlock};
    };

    /* Списки фоновых треков. Собираются из счётчиков — руками ничего
       перечислять не нужно. */
    window.ambientList = function (kind) {
        var c = window.musicDB.counts, out = [];
        function add(dir, name, n) {
            for (var i = 1; i <= n; i++) out.push(window.soundUrl(dir + name + '_' + i + '.mp3'));
        }
        if (kind === 'battle') return window.musicDB.battleTracks.map(function(n){return window.soundUrl('battle/battle_'+n+'.mp3');});
        /* Интро — только свои треки. */
        if (kind === 'intro') { add('ambient/', 'intro', c.intro); return out; }
        /* Мирные сцены — вся папка ambient целиком. */
        add('ambient/', 'ambient', c.ambient);
        add('ambient/', 'intro', c.intro);
        return out;
    };

    window.inspiringMusicList = function(){
        return window.musicDB.inspiringTracks.map(function(n){return window.soundUrl('spels/bard/groovy_riff/inspiring_riff/inspiring_riff_'+n+'.mp3');});
    };

    /* Фоновый трек наугад. kind: 'peace' | 'battle' | 'intro'. */
    window.resolveAmbient = function (kind, rng) {
        var list = window.ambientList(kind);
        if (!list.length) return '';
        return list[Math.floor((rng || Math.random)() * list.length)];
    };

    /* Какая музыка нужна сцене. Интро — только у самой первой картинки
       главы: она задаёт тон, и случайная таверна там не к месту.

       БЕЗ ВЫБРАННОЙ СЦЕНЫ — ТОЖЕ ИНТРО. Раньше здесь стояло 'peace', и
       вечер начинался со случайного трека из мирной папки: в ней десять
       ambient против двух intro, то есть пять раз из шести играла таверна,
       пока мастер ещё не открыл ни одной сцены. Завязка звучала как
       середина вечера. Интро играет, пока мастер не выбрал, что показывать. */
    window.sceneMusicKind = function (scene) {
        if (!scene) return 'intro';
        if (scene.id === 'sc_intro' || /intro/.test(scene.img || '')) return 'intro';
        return scene.configs ? 'battle' : 'peace';
    };

/* ПРИГЛУШЕНИЕ ПОД ДЖИНГЛ — ОДНО ЧИСЛО НА ВСЕХ.

   Вдвое тише ТЕКУЩЕГО положения ползунка, а не до жёсткой половины:
   громкость задаёт мастер, и приглушение обязано считаться от неё. Поставил
   40% — под джинглом станет 20%.

   Число стоит здесь одно, потому что глушить умеют двое: плеер и приёмник.
   Раньше приглушение было только у плеера и до четверти; приёмник, который
   и играет на телевизоре, не умел глушить вовсе. Разведи их по разным
   числам — и звук на стриме разойдётся со звуком на пульте, а поймать это
   можно только ухом. */
    var DUCK_LEVEL = 0.5;
    window.MUSIC_DUCK_LEVEL = DUCK_LEVEL;   /* наружу — для проверок */

/* ══════════════════════════════════════════════════════════════════════
   ПРОИГРЫВАТЕЛЬ

   Живёт ОТДЕЛЬНО от сцены и знает лишь одно: бой сейчас или нет.
   Мирный трек идёт нон-стоп и не сбивается сменой сцены — иначе музыка
   дёргалась бы весь вечер, ведь мастер щёлкает сцены часто.

   Переход мирный ↔ боевой плавный: один затухает, другой набирает.
   Под звуки боя музыка не выключается, а приглушается и возвращается.
   ══════════════════════════════════════════════════════════════════════ */

    window.makeMusicPlayer = function (opts) {
        opts = opts || {};
        var A = opts.Audio || (typeof Audio !== 'undefined' ? Audio : null);
        if (!A) return null;                       /* нет звука — молча живём без него */

        function num(v) { return Number(v) || 0; }

        var P = { kind: null, track: null, muted: false, ducked: false,
                  volume: opts.volume == null ? 0.6 : opts.volume,
                  list: [], idx: -1, audio: null };

        function fade(target, ms, done) {
            var a = P.audio;
            if (!a) { if (done) done(); return; }
            var from = a.volume, steps = Math.max(1, Math.round(ms / 50)), i = 0;
            clearInterval(a.__fade);
            a.__fade = setInterval(function () {
                i++;
                a.volume = Math.max(0, Math.min(1, from + (target - from) * i / steps));
                if (i >= steps) { clearInterval(a.__fade); if (done) done(); }
            }, 50);
        }
        function level() { return P.muted ? 0 : (P.ducked ? P.volume * DUCK_LEVEL : P.volume); }

        function stopNow() {
            if (!P.audio) return;
            clearInterval(P.audio.__fade);
            P.audio.pause && P.audio.pause();
            P.audio = null;
        }
        function playFile(url) {
            if (!url) return;
            stopNow();
            var a = P.audio = new A(url);
            a.volume = 0;
            P.track = url;
            /* Кончился — включаем следующий, чтобы не наступала тишина. */
            a.onended = function () { P.next(); };

            /* НАРАСТАНИЕ ТОЛЬКО ПОСЛЕ ТОГО, КАК ЗВУК ПОШЁЛ.

               Браузер не даёт играть до первого клика по странице: play()
               отклоняется, музыки нет. А нарастание раньше запускалось
               сразу и за 600 мс выкручивало громкость на рабочую. Потом
               пользователь щёлкал по чему угодно, заблокированный звук
               стартовал — и стартовал СРАЗУ НА ПОЛНОЙ, без нарастания.
               Со стороны: музыки нет, нет, и вдруг она орёт.

               Теперь ждём подтверждения от самого браузера. Не пустил —
               ждём первого касания страницы и пробуем снова, всё так же
               с нуля. */
            function пошло() { fade(level(), 600); }
            function неПустили() {
                a.volume = 0;
                if (P.__ждём) return;
                P.__ждём = true;
                var повтор = function () {
                    P.__ждём = false;
                    ['click', 'keydown', 'touchstart'].forEach(function (e) {
                        try { window.removeEventListener(e, повтор); } catch (x) {}
                    });
                    if (P.audio !== a) return;   /* трек уже сменили */
                    var p2 = a.play && a.play();
                    if (p2 && p2.then) p2.then(пошло, function () {}); else пошло();
                };
                ['click', 'keydown', 'touchstart'].forEach(function (e) {
                    try { window.addEventListener(e, повтор, { once: false }); } catch (x) {}
                });
            }
            var p = a.play && a.play();
            if (p && p.then) p.then(пошло, неПустили); else пошло();
        }
        function fill(kind) { P.list = window.ambientList(kind); P.idx = -1; }

        P.setScene = function (kind) {
            /* Тот же вид — НЕ трогаем: мирный трек идёт через смену сцен. */
            if (kind === P.kind && P.audio) return;
            P.kind = kind;
            fill(kind);
            if (!P.list.length) { stopNow(); return; }
            P.idx = Math.floor(Math.random() * P.list.length);
            playFile(P.list[P.idx]);
        };
        P.play = function () { if (!P.audio && P.list.length) playFile(P.list[Math.max(0, P.idx)]); };
        P.stop = function () { fade(0, 400, stopNow); };
        P.next = function () {
            if (!P.list.length) return;
            P.idx = (P.idx + 1) % P.list.length;
            playFile(P.list[P.idx]);
        };
        P.prev = function () {
            if (!P.list.length) return;
            P.idx = (P.idx - 1 + P.list.length) % P.list.length;
            playFile(P.list[P.idx]);
        };
        P.shuffle = function () {
            if (P.list.length < 2) return;
            var i = P.idx;
            while (i === P.idx) i = Math.floor(Math.random() * P.list.length);
            P.idx = i; playFile(P.list[i]);
        };
        P.setMuted = function (on) { P.muted = !!on; fade(level(), 300); };
        P.setVolume = function (v) {
            P.volume = Math.max(0, Math.min(1, Number(v) || 0));
            fade(level(), 200);
        };
        /* Приглушение под звуки: тише за 400 мс, обратно за 600.

           `ms` — это ПОТОЛОК, а не срок. Держать приглушение ровно столько,
           сколько звучит джингл, умеет только тот, кто его играет: он один
           знает, когда звук кончился, и зовёт `unduck`. Потолок нужен на
           случай, когда конца не будет вовсе — файла нет, вкладку свернули,
           браузер не пустил звук. Без него музыка осталась бы тихой до
           конца вечера, и причину искали бы долго. */
        P.duck = function (ms) {
            P.ducked = true; fade(level(), 400);
            clearTimeout(P.__unduck);
            P.__unduck = setTimeout(function () { P.unduck(); },
                                    Math.max(300, num(ms) || 3000));
        };
        P.unduck = function () {
            clearTimeout(P.__unduck);
            if (!P.ducked) return;
            P.ducked = false; fade(level(), 600);
        };
        P.state = function () {
            return { kind: P.kind, playing: !!P.audio, muted: P.muted,
                     ducked: P.ducked, track: P.track, count: P.list.length };
        };
        return P;
    };

/* ══════════════════════════════════════════════════════════════════════
   ПУЛЬТ МАСТЕРА И ПРИЁМНИК СТРИМЕРА

   Звук идёт ИЗ СТРИМЕРА — он на телевизоре, его слышит стол. У мастера
   пульт: играть, стоп, следующий, предыдущий, перемешать, громкость.
   У зрителей одна кнопка «выключить», и она ЛОКАЛЬНАЯ — в базу не пишется,
   иначе один зритель заглушил бы всех.

   Раньше плеер жил у мастера и играл из его ноутбука, а в контракте данных
   стояло «что играет, в базу НЕ пишется». Это правило изменено осознанно:
   без записи стример не узнает, что включить.

   Стример по-прежнему не пишет в базу. При открытии принимает текущий трек
   и часы воспроизведения от пульта мастера.
   ══════════════════════════════════════════════════════════════════════ */

/* Пульт: держит список и номер трека, наружу отдаёт что писать в базу.
   Сам ничего не проигрывает — у мастера тихо. */

    // HF46.11. Transport paths stay portable when the game is moved or opened from disk.
    // A measured album index is available even if the silent GM tab cannot load metadata.
    const album11 = Object.freeze({"sounds/ambient/ambient_1.mp3":168.829388,"sounds/ambient/ambient_10.mp3":192.731429,"sounds/ambient/ambient_11.mp3":182.073469,"sounds/ambient/ambient_12.mp3":169.508571,"sounds/ambient/ambient_13.mp3":143.203265,"sounds/ambient/ambient_14.mp3":184.946939,"sounds/ambient/ambient_15.mp3":133.067755,"sounds/ambient/ambient_16.mp3":243.670204,"sounds/ambient/ambient_17.mp3":229.146122,"sounds/ambient/ambient_18.mp3":174.811429,"sounds/ambient/ambient_19.mp3":202.109388,"sounds/ambient/ambient_2.mp3":184.711837,"sounds/ambient/ambient_3.mp3":203.31102,"sounds/ambient/ambient_4.mp3":207.386122,"sounds/ambient/ambient_5.mp3":179.800816,"sounds/ambient/ambient_6.mp3":223.007347,"sounds/ambient/ambient_7.mp3":166.844082,"sounds/ambient/ambient_8.mp3":184.241633,"sounds/ambient/ambient_9.mp3":269.035102,"sounds/ambient/intro_1.mp3":207.15102,"sounds/ambient/intro_2.mp3":198.034286,"sounds/ambient/intro_3.mp3":198.530612,"sounds/ambient/intro_4.mp3":184.267755,"sounds/ambient/intro_5.mp3":184.006531,"sounds/ambient/intro_6.mp3":168.150204,"sounds/ambient/intro_7.mp3":190.72,"sounds/ambient/intro_8.mp3":199.523265,"sounds/battle/battle_1.mp3":199.836735,"sounds/battle/battle_10.mp3":189.962449,"sounds/battle/battle_2.mp3":214.883265,"sounds/battle/battle_3.mp3":270.027755,"sounds/battle/battle_4.mp3":249.39102,"sounds/battle/battle_6.mp3":263.209796,"sounds/battle/battle_7.mp3":299.885714,"sounds/battle/battle_8.mp3":216.868571,"sounds/battle/battle_9.mp3":214.047347,"sounds/spels/bard/groovy_riff/inspiring_riff/inspiring_riff_1.mp3":232.92,"sounds/spels/bard/groovy_riff/inspiring_riff/inspiring_riff_2.mp3":188.04,"sounds/spels/bard/groovy_riff/inspiring_riff/inspiring_riff_3.mp3":165.6,"sounds/spels/bard/groovy_riff/inspiring_riff/inspiring_riff_4.mp3":157.152,"sounds/spels/bard/groovy_riff/inspiring_riff/inspiring_riff_5.mp3":193.2});
    function musicKey11(url){
        const s=String(url||'');
        const local=s.match(/(?:^|\/)(sounds\/(?:ambient|battle|spels\/bard\/groovy_riff\/inspiring_riff)\/[a-zA-Z0-9_-]+\.mp3)(?:[?#].*)?$/);
        return local?local[1]:s;
    }
    window.musicDuration11=url=>album11[musicKey11(url)]||0;
    window.musicPacket11=function(input,local=true){
        const out={...(input||{})};
        const path=url=>{
            const key=musicKey11(url);
            return local&&key.startsWith('sounds/')?(window.GITHUB_URL||'')+key:key;
        };
        if(out.track)out.track=path(out.track);
        if(out.overlay){
            const o=out.overlay={...out.overlay};
            if(Array.isArray(o.list))o.list=o.list.map(path);
            if(o.track)o.track=path(o.track);
        }
        return out;
    };
    window.makeMusicRemote = function (opts) {
        opts = opts || {};
        var now = opts.now || Date.now, send = opts.send || function () {};
        var R = {kind:null,list:[],idx:-1,playing:false,commandId:'',sceneKey:'',
            volume:opts.volume == null ? 0.6 : opts.volume,position:0,startedAt:now(),overlay:null};
        var commandNo=0,timer=null,clockVersion=0,lastOverlayTrack='';
        const mixKey='gb45_music_user_toggles';
        function userMix(){
            const prefs={};
            try{
                const raw=JSON.parse(localStorage.getItem(mixKey)||'{}');
                for(const id of ['mono','enabled'])if(typeof raw?.[id]==='boolean')prefs[id]=raw[id];
            }catch{}
            return prefs;
        }
        var adaptive=window.GBAdaptive.options(userMix()),speechEnabled=true,speechDepth=7,durations=new Map(),measurements=new Map();
        let suspended11=false,failedVersion11=-1,failures11=0;
        function length11(track){return durations.get(track)||window.musicDuration11(track);}
        function durationOf(track,cb){
            if(length11(track)){cb(length11(track));return;}
            if(measurements.has(track)){measurements.get(track).push(cb);return;}
            measurements.set(track,[cb]);
            measure(track,function(sec){
                var callbacks=measurements.get(track)||[];measurements.delete(track);
                if(Number.isFinite(sec)&&sec>0)durations.set(track,sec);
                callbacks.forEach(function(done){done(durations.get(track)||0);});
            });
        }
        function titleOf(track){
            if(!track)return 'Тишина';
            var name=track.split('/').pop().split(/[?#]/)[0].replace(/\.[a-z0-9]+$/i,'');
            try{name=decodeURIComponent(name);}catch{}
            if(window.musicDB.titles?.[name])return window.musicDB.titles[name];
            var titles={ambient:'Эмбиент',intro:'Интро',battle:'Боевая тема',inspiring_riff:'Бодрящий фон'};
            var match=name.match(/^(ambient|intro|battle|inspiring_riff)_(\d+)$/i);
            return match?titles[match[1].toLowerCase()]+' '+match[2].padStart(2,'0'):name.replace(/_/g,' ');
        }
        function command(){R.commandId=now()+':'+(++commandNo);}
        function shuffle(list,previous){
            list=list.slice();
            for(var i=list.length-1;i>0;i--){var j=Math.floor((opts.rng||Math.random)()*(i+1)),t=list[i];list[i]=list[j];list[j]=t;}
            if(list.length>1 && list[0]===previous){var t=list[0];list[0]=list[1];list[1]=t;}
            return list;
        }
        function fill(kind){R.list=shuffle(window.ambientList(kind)||[]);}
        function offset(clock,running){return Math.max(0,Number(clock.position)||0)+(running?Math.max(0,now()-clock.startedAt)/1000:0);}
        function freeze(){
            R.position=offset(R,R.playing&&!R.overlay);R.startedAt=now();
            if(R.overlay){R.overlay.position=offset(R.overlay,R.playing);R.overlay.startedAt=now();}
        }
        function publish(resetClock){
            send({track:R.list[R.idx]||'',kind:R.kind||'peace',playing:!!R.playing,
                volume:R.volume,speechEnabled:speechEnabled,speechDepth:speechDepth,adaptive:{...adaptive},commandId:R.commandId,sceneKey:R.sceneKey,position:R.position,startedAt:R.startedAt,
                overlay:R.overlay?Object.assign({},R.overlay,{track:R.overlay.list[R.overlay.idx]}):false,at:now()});
            if(resetClock!==false)rearm();
        }
        var measure=opts.measure||function(track,cb){
            if(typeof Audio==='undefined'){cb(0);return;}
            const probe=new Audio();
            let finished=false;
            const timeout=setTimeout(()=>done(0),10000);
            function done(duration){
                if(finished)return;
                finished=true;clearTimeout(timeout);
                probe.onloadedmetadata=probe.ondurationchange=probe.onerror=null;
                try{probe.removeAttribute('src');probe.load();}catch{}
                cb(duration);
            }
            probe.preload='metadata';
            probe.onloadedmetadata=probe.ondurationchange=()=>{
                if(Number.isFinite(probe.duration)&&probe.duration>0)done(probe.duration);
            };
            probe.onerror=()=>done(0);
            try{probe.src=track;}catch{done(0);}
        };
        function fail11(version){
            if(version!==clockVersion||failedVersion11===version||suspended11||!R.playing)return;
            failedVersion11=version;
            clearTimeout(timer);
            // A missing album must not cause a fast loop of room writes.
            const delay=Math.min(15000,1200*2**Math.min(4,failures11++));
            timer=setTimeout(()=>{
                if(version===clockVersion&&!suspended11)R.ended(true);
            },delay);
        }
        function rearm(){
            suspended11=false;
            const version=++clockVersion;
            clearTimeout(timer);timer=null;
            const clock=R.overlay||R,track=clock.list[clock.idx];
            if(!track)return;
            if(R.overlay?.performance){
                // A song can expire while the host is reloading its saved game.
                const left=Number(clock.endsAt)-now();
                if(Number.isFinite(left))timer=setTimeout(()=>{
                    if(version===clockVersion&&R.overlay===clock)R.setOverlay(false,{force:true});
                },Math.max(0,left+1));
                return;
            }
            function schedule(sec){
                if(version!==clockVersion||!R.playing||failedVersion11===version)return;
                if(!(sec>0)){
                    // Give a receiver a chance to return the actual metadata first.
                    timer=setTimeout(()=>{if(version===clockVersion)durationOf(track,s=>{
                        if(s>0)schedule(s);else fail11(version);
                    })},3000);
                    return;
                }
                clearTimeout(timer);
                // Keep the original 450 ms lead for the 850 ms crossfade.
                timer=setTimeout(()=>{if(version===clockVersion)R.ended();},
                    Math.max(0,(sec-offset(clock,true))*1000-450));
            }
            durationOf(track,schedule);
        }
        // Only the controller ever changes tracks. A late receipt must match the exact
        // clock, file and command, including across seek, restore, pause and bard overlays.
        R.receive11=function(msg){
            if(!msg||suspended11||!R.playing||R.overlay?.performance)return;
            const c=R.overlay||R,track=c.list[c.idx];
            if(!track||msg.commandId!==R.commandId||msg.track!==musicKey11(track)||
                msg.startedAt!==c.startedAt||msg.overlayId!==(R.overlay?.id||'')||
                !Number.isFinite(msg.at)||Math.abs(now()-msg.at)>15000)return;
            if(msg.event==='ended'){R.ended();return;}
            if(msg.event==='error'){fail11(clockVersion);return;}
            if(msg.event==='duration'&&!length11(track)&&Number.isFinite(msg.sec)&&msg.sec>0&&msg.sec<86400){
                durations.set(track,msg.sec);rearm();
            }
        };
        function resetTrack(){var c=R.overlay||R;c.position=0;c.startedAt=now();}
        R.setScene=function(kind,sceneKey){
            sceneKey=sceneKey||'';
            if(!suspended11&&kind===R.kind&&sceneKey===R.sceneKey&&R.playing)return;
            failures11=0;
            R.sceneKey=sceneKey;command();R.kind=kind;fill(kind);R.idx=0;
            R.position=0;R.startedAt=now();R.playing=!!R.list.length;publish();
        };
        R.play=function(){
            if(!R.list.length)fill(R.kind||'peace');if(!R.list.length)return;
            if(R.idx<0)R.idx=0;freeze();command();R.playing=true;publish();
        };
        R.pause=function(){freeze();command();R.playing=false;publish();};
        R.stop=function(){freeze();resetTrack();command();R.playing=false;publish();};
        R.seek=function(value){
            var c=R.overlay||R,d=length11(c.list[c.idx]);
            if(R.overlay?.performance||!d||!Number.isFinite(Number(value)))return;
            c.position=Math.min(d,Math.max(0,Number(value)));c.startedAt=now();command();publish();
        };
        R.setSpeech=function(enabled){speechEnabled=!!enabled;publish(false);};
        R.setSpeechDepth=function(value){if(Number.isFinite(Number(value))){speechDepth=Math.min(15,Math.max(3,Number(value)));publish(false);}};
        R.setAdaptive=function(value){
            adaptive=window.GBAdaptive.options({...adaptive,...value});
            try{
                const sticky=userMix();let touched=false;
                for(const id of ['mono','enabled'])if(typeof value?.[id]==='boolean'){sticky[id]=value[id];touched=true;}
                if(touched)localStorage.setItem(mixKey,JSON.stringify(sticky));
            }catch{}
            publish(false);
        };
        R.restoreSpeech=function(st){adaptive=window.GBAdaptive.options({...userMix(),...st?.adaptive});speechEnabled=st?.speechEnabled!==false;speechDepth=Math.min(15,Math.max(3,Number(st?.speechDepth)||7));};
        R.next=function(){var c=R.overlay||R;if(!c.list.length)return;command();c.idx=(c.idx+1)%c.list.length;resetTrack();R.playing=true;publish();};
        R.prev=function(){var c=R.overlay||R;if(!c.list.length)return;command();c.idx=(c.idx-1+c.list.length)%c.list.length;resetTrack();R.playing=true;publish();};
        R.shuffle=function(){var c=R.overlay||R;if(c.list.length<2)return;command();c.idx=(c.idx+1+Math.floor((opts.rng||Math.random)()*(c.list.length-1)))%c.list.length;resetTrack();R.playing=true;publish();};
        R.setVolume=function(v){R.volume=Math.max(0,Math.min(1,Number(v)||0));publish(false);};
        R.ended=function(failed=false){
            if(suspended11||!R.playing||R.overlay?.performance)return;
            if(!failed)failures11=0;
            command();
            if(R.overlay?.finishing){R.setOverlay(false,{force:true});return;}var c=R.overlay||R;if(!c.list.length)return;
            var previous=c.list[c.idx];c.idx++;
            if(c.idx>=c.list.length){c.list=shuffle(c.list,previous);c.idx=0;}
            resetTrack();publish();
        };
        /* Пульт выбирает порядок один раз для всех экранов. Пока идёт фон,
           часы обычной песни заморожены вместе с позицией воспроизведения. */
        R.setOverlay=function(active,options){
            options=options||{};
            if(active && options.cue){
                var cue=options.cue;if(R.overlay?.id===cue.performanceId)return;
                var url=window.inspiringMusicList()[cue.trackIndex];if(!url)return;
                freeze();var wasPlaying=R.overlay?.resumePlaying??R.playing;
                R.overlay={id:cue.performanceId,list:[url],idx:0,position:Math.max(0,(now()-cue.startedAt)/1000),startedAt:now(),finishing:true,performance:true,endsAt:cue.endsAt,resumePlaying:wasPlaying};
                command();R.playing=true;publish();return;
            }
            if(active&&R.overlay?.finishing){R.overlay.finishing=false;publish();return;}
            if(!active&&R.overlay&&!options.force){
                if(R.overlay.finishing)return;
                if(options.finishTrack){R.overlay.finishing=true;publish();return;}
            }
            if(!!active===!!R.overlay)return;
            freeze();command();
            if(active){
                var list=shuffle(window.inspiringMusicList(),lastOverlayTrack);if(!list.length)return;
                R.overlay={id:'riff-'+now()+'-'+(++commandNo),list:list,idx:0,position:0,startedAt:now()};
            }else{lastOverlayTrack=R.overlay.list[R.overlay.idx];var resumeAt=R.overlay.performance&&R.overlay.endsAt<=now()?R.overlay.endsAt:now();if(R.overlay.performance)R.playing=R.overlay.resumePlaying;R.overlay=null;R.startedAt=resumeAt;}
            publish();
        };
        R.restore=function(st){
            st=window.musicPacket11(st);R.restoreSpeech(st);R.kind=st.kind||'peace';R.sceneKey=st.sceneKey||'';R.volume=st.volume==null?.6:Math.max(0,Math.min(1,Number(st.volume)||0));
            R.playing=!!st.playing;R.commandId=st.commandId||'';fill(R.kind);R.idx=R.list.indexOf(st.track);
            if(R.idx<0&&st.track){R.list.unshift(st.track);R.idx=0;}if(R.idx<0)R.idx=0;
            R.position=Math.max(0,Number(st.position)||0);R.startedAt=Number(st.startedAt)||now();
            R.overlay=st.overlay&&Array.isArray(st.overlay.list)&&st.overlay.list[st.overlay.idx]?JSON.parse(JSON.stringify(st.overlay)):null;
            rearm();
        };
        R.stopClock=function(){suspended11=true;clockVersion++;if(timer){clearTimeout(timer);timer=null;}};
        R.state=function(){var c=R.overlay||R,track=c.list[c.idx]||'',duration=length11(track);return {title:titleOf(track),commandId:R.commandId,position:Math.min(duration,offset(c,R.playing)),duration:duration,
            seekable:duration>0&&!R.overlay?.performance,speechEnabled:speechEnabled,speechDepth:speechDepth,adaptive:{...adaptive},kind:R.overlay?'inspiring':R.kind,playing:R.playing,volume:R.volume,track:c.list[c.idx]||'',count:c.list.length,overlay:!!R.overlay};};
        return R;
    };

/* Every viewer follows the current GM snapshot, including its first subscription.
   Only the GM advances the playlist; reopening a view does not restart music. */
    window.makeStreamMusic = function (opts) {
        opts.sink.receipt11=function(event,st,sec){
            if(!opts.notify||!st?.playing||st.overlay?.performance)return;
            const c=st.overlay||st;
            if(!c.track||!Number.isFinite(c.startedAt))return;
            if(event==='duration'&&(!Number.isFinite(sec)||sec<=0||window.musicDuration11(c.track)))return;
            opts.notify({event,track:musicKey11(c.track),commandId:st.commandId||'',
                startedAt:c.startedAt,overlayId:st.overlay?.id||'',sec:Number.isFinite(sec)?sec:0,
                at:window.CombatRules?.songNow()??Date.now()});
        };
        return {apply(st){opts.sink.apply(window.musicPacket11(st));}};
    };

/* Приёмник: играет ровно то, что прислал мастер. Ничего не выбирает. */
    window.makeMusicSink = function (opts) {
        opts = opts || {};
        var A = opts.Audio || (typeof Audio !== 'undefined' ? Audio : null);
        if (!A) return null;
        var S = { audio: null, track: '', muted: false, ducked: false, volume: 0.6, localVolume:1 };

        function level() {
            if (S.muted) return 0;
            return S.volume * S.localVolume * (S.ducked ? DUCK_LEVEL : combatActive ? 10**(-3/20) : 1);
        }
        /* FIX33.1-R5: crossfade uses two Audio instances. A track may be
           retiring while the new one starts; a volume change never revives
           a retired player. Timers are cleared on pause/replace. */
        var CROSSFADE_MS=850;
        function fadeAudio(a,target,ms,done){
            if(!a)return;
            clearInterval(a.__fade);
            var from=Math.max(0,Math.min(1,Number(a.volume)||0));
            target=Math.max(0,Math.min(1,Number(target)||0));
            var steps=Math.max(1,Math.ceil(ms/50)),i=0;
            if(ms<=0){a.volume=target;if(done)done();return;}
            a.__fade=setInterval(function(){
                i++;a.volume=Math.max(0,Math.min(1,from+(target-from)*i/steps));
                if(i>=steps){clearInterval(a.__fade);a.__fade=null;if(done)done();}
            },50);
        }
        function fade(target,ms){fadeAudio(S.audio,target,ms);}
        // Independent of speech compression. Overlapping strikes extend one dip.
        let combatUntil=0,combatActive=false,combatTimer;
        S.combatSound=function(ms){
            if(S.muted||!S.audio||S.audio.paused)return;
            const now=performance.now();
            combatUntil=Math.max(combatUntil,now+Math.min(12000,Math.max(220,Number(ms)||450)));
            if(!combatActive){combatActive=true;fade(level(),100)}
            clearTimeout(combatTimer);
            combatTimer=setTimeout(()=>{combatActive=false;combatUntil=0;fade(level(),480)},Math.ceil(combatUntil-now));
        };
        function retire(a,ms){
            if(!a)return;
            a.__cancelWatch11?.();a.onended=null;
            a.ontimeupdate=null;a.onloadedmetadata=null;a.ondurationchange=null;a.onerror=null;a.oncanplay=null;
            fadeAudio(a,0,ms==null?CROSSFADE_MS:ms,function(){
                try{a.pause();}catch(e){}
                a.onloadedmetadata=null;a.onerror=null;a.oncanplay=null;
            });
        }
        function stopNow(){
            S.blocked=false;S.lastError='';S.ended=false;
            if(!S.audio)return;
            var a=S.audio;S.audio=null;
            retire(a,400);
        }
        function tryPlay(a) {
            if (!a || !a.play) return Promise.resolve(false);
            var result;
            try { result = a.play(); } catch (err) { result = Promise.reject(err); }
            return Promise.resolve(result).then(function () {
                if (S.audio !== a || a.paused || a.ended) return false;
                S.blocked = false;S.lastError='';if(opts.onRecovered)opts.onRecovered();
                return true;
            }, function (err) {
                if (S.audio !== a || err?.name==='AbortError') return false;
                if(err?.name && err.name!=='NotAllowedError'){S.blocked=false;return false;} // Media error event owns the single retry.
                a.__cancelWatch11?.();S.blocked = true;
                if (opts.onBlocked) opts.onBlocked();
                return false;
            });
        }
        function syncClock(audio,clock,running=true,force=false){
            if(!audio||!clock)return;
            const at=Math.max(0,Number(clock.position)||0)+(running&&clock.startedAt?Math.max(0,(window.CombatRules?.songNow() ?? Date.now())-clock.startedAt)/1000:0);
            const target=Number.isFinite(audio.duration)?Math.min(at,Math.max(0,audio.duration-.05)):at;
            try{
                if(force||Math.abs((audio.currentTime||0)-target)>1.5){
                    audio.currentTime=target;
                    // A seek away from the fading tail must restore normal gain.
                    if(audio.__tailFade&&(!Number.isFinite(audio.duration)||audio.duration-target>CROSSFADE_MS/1000)){
                        audio.__tailFade=false;
                        if(audio===S.audio)fade(level(),200);
                    }
                }
            }catch{}
        }
        S.apply = function (st) {
            st = st || {};
            if (st.volume != null) S.volume = Math.max(0, Math.min(1, Number(st.volume) || 0));
            if (!st.playing || !st.track) { stopNow(); S.track = ''; return; }
            if (st.track === S.track && S.audio && !S.ended && !S.lastError && !S.audio.error) { syncClock(S.audio,st,!st.overlay,S.audio.__commandId!==st.commandId); S.audio.__commandId=st.commandId; S.audio.__musicClock=st; if(S.audio.paused && !S.blocked && !S.muted)tryPlay(S.audio); if(!S.audio.__tailFade)fade(level(),200); return; }
            if(S.audio){var oldAudio=S.audio;S.audio=null;retire(oldAudio,CROSSFADE_MS);}
            S.track = st.track;
            S.lastError='';S.blocked=false;
            S.ended = false;
            S.audio = opts.createMusic ? opts.createMusic(st.track) : new A(st.track);
            S.audio.volume = 0;
            var currentAudio=S.audio;currentAudio.__commandId=st.commandId;currentAudio.__musicClock=st;
            currentAudio.onloadedmetadata=function(){
                if(S.audio!==currentAudio&&savedAudio!==currentAudio)return;
                var clock=currentAudio.__musicClock;
                syncClock(currentAudio,clock,!clock.overlay,true);
                currentAudio.ondurationchange?.();
            };
            currentAudio.ondurationchange=function(){
                if(S.audio===currentAudio&&!normalState?.overlay)S.receipt11?.('duration',currentAudio.__musicClock,currentAudio.duration);
            };
            /* Браузер не пускает звук без нажатия и ОТКАЗЫВАЕТ МОЛЧА: play()
               возвращает отклонённое обещание, а на экране ничего. Ловим и
               говорим наружу — иначе «музыка не играет» без единой подсказки.
               Заодно запоминаем трек, чтобы включить его при первом нажатии. */
            /* Файла нет — браузер молчит и просто не играет. Ловим и
               говорим наружу: «музыка не работает» без причины хуже всего.
               Так ловится и опечатка в имени, и отсутствующая папка. */
            var retried=false,startupTimer,terminal11=false;
            function cancelWatch(){clearTimeout(startupTimer);startupTimer=null;}
            currentAudio.__cancelWatch11=cancelWatch;
            function waitForTrack(){
                if(startupTimer||terminal11||S.audio!==currentAudio||S.blocked||S.ended)return;
                const then=currentAudio.currentTime;
                startupTimer=setTimeout(function(){
                    startupTimer=null;
                    if(S.audio!==currentAudio||S.blocked||S.ended||normalState?.overlay||!normalState?.playing)return;
                    if(Math.abs(currentAudio.currentTime-then)>.05)return;
                    currentAudio.onerror?.();
                },10000);
            }
            if(currentAudio.addEventListener){
                for(const event of ['loadstart','waiting','stalled'])currentAudio.addEventListener(event,waitForTrack);
                for(const event of ['playing','ended'])currentAudio.addEventListener(event,cancelWatch);
            }
            currentAudio.onerror = function () {
                cancelWatch();
                if(S.audio!==currentAudio||terminal11||S.blocked||S.ended)return;
                const code=Number(currentAudio.error?.code)||0;
                if(code===1)return;
                if(!retried){
                    retried=true;currentAudio.__tailFade=false;
                    try{
                        currentAudio.load?.();
                        waitForTrack();tryPlay(currentAudio);fade(level(),200);return;
                    }catch{}
                }
                terminal11=true;
                if(!normalState?.overlay)S.receipt11?.('error',currentAudio.__musicClock);
                const reason=code===2?'сетевая ошибка':code===3?'ошибка декодирования':code===4?'источник недоступен или формат не поддерживается':'ошибка загрузки';
                S.lastError=reason+': '+String(st.track).split('/').slice(-2).join('/');
                if(opts.onError)opts.onError(S.lastError);
            };
            currentAudio.oncanplay=function(){if(S.audio===currentAudio){S.lastError='';if(opts.onRecovered)opts.onRecovered();}};
            waitForTrack();tryPlay(S.audio);
            fade(level(), CROSSFADE_MS);
            /* Avoid a hard cut at the end of a finite ambient track.
               GM announces the next track after end; fade the last 850 ms. */
            currentAudio.ontimeupdate=function(){
                if(S.audio!==currentAudio || currentAudio.__tailFade ||
                   !Number.isFinite(currentAudio.duration) || currentAudio.duration<=0)return;
                if(currentAudio.duration-currentAudio.currentTime<=CROSSFADE_MS/1000 &&
                   currentAudio.duration-currentAudio.currentTime>0){
                    currentAudio.__tailFade=true;fadeAudio(currentAudio,0,CROSSFADE_MS);
                }
            };
            S.audio.onended = function () {
                if(S.audio!==currentAudio||normalState?.overlay||S.ended||terminal11)return;
                if(Number.isFinite(currentAudio.duration)&&currentAudio.duration-currentAudio.currentTime>1&&!currentAudio.ended)return;
                cancelWatch();S.ended=true;
                S.receipt11?.('ended',currentAudio.__musicClock,currentAudio.duration);
                if(opts.onEnded)opts.onEnded();
            };
        };
        /* Нормальная дорожка сохраняет сам Audio и его позицию. При смене
           мелодий рифа она не возобновляется даже на короткий момент. */
        var expiryTimer=null;
        var applyNormal=S.apply,normalState=null,savedAudio=null,savedTrack='',overlayWant='',overlayPlaying=false,overlayVersion=0,candidate=null;
        function dispose(a){if(a){a.__cancelWatch11?.();clearInterval(a.__fade);a.__fade=null;try{a.pause();}catch(e){}}}
        function restoreNormal(){
            if(candidate){dispose(candidate);candidate=null;}
            if(overlayPlaying){var oldOverlay=S.audio;S.audio=null;retire(oldOverlay,CROSSFADE_MS);}
            overlayPlaying=false;
            if(savedAudio){
                S.audio=savedAudio;S.track=savedTrack;S.ended=false;savedAudio=null;
                if(normalState&&normalState.track===S.track&&normalState.playing&&!S.audio.error&&!S.lastError){
                    S.audio.__commandId=normalState.commandId;S.audio.__musicClock=normalState;
                    syncClock(S.audio,normalState,true,true);S.audio.volume=0;
                    tryPlay(S.audio);fade(level(),CROSSFADE_MS);return;
                }
                dispose(S.audio);S.audio=null;
            }
            applyNormal(normalState||{});
        }
        S.apply=function(st){
            clearTimeout(expiryTimer);
            if(st?.overlay?.performance && st.overlay.endsAt){
                const left=st.overlay.endsAt-(window.CombatRules?.songNow() ?? Date.now());
                if(left<=0)st={...st,playing:st.overlay.resumePlaying,overlay:false,startedAt:st.overlay.endsAt};
                else expiryTimer=setTimeout(()=>S.apply({...normalState,playing:st.overlay.resumePlaying,overlay:false,startedAt:st.overlay.endsAt}),left+1);
            }
            normalState=Object.assign({},st||{});
            if(st&&st.volume!=null)S.volume=Math.max(0,Math.min(1,Number(st.volume)||0));
            if(!overlayPlaying)applyNormal(st);
            else if(S.audio){if(st&&st.playing)tryPlay(S.audio);else S.audio.pause();fade(level(),200);}
            if(st&&Object.prototype.hasOwnProperty.call(st,'overlay'))S.setOverlay(st.overlay?.track||'',st.overlay?st.overlay.id+':'+st.overlay.idx:'',st.overlay||null);
        };
        S.setOverlay=function(url,key,clock){
            url=String(url||'');var wanted=url+'|'+(key||'');
            if(wanted===overlayWant){
                if(overlayPlaying&&S.audio){syncClock(S.audio,clock,normalState?.playing);S.audio.loop=!(clock&&clock.finishing);}
                return;
            }
            overlayWant=wanted;var version=++overlayVersion;
            if(candidate){dispose(candidate);candidate=null;}
            if(!url){if(overlayPlaying)restoreNormal();return;}
            var a=candidate=opts.createMusic?opts.createMusic(url):new A(url);a.loop=!(clock&&clock.finishing);a.volume=0;
            const timeout11=setTimeout(()=>{if(candidate===a)a.onerror?.()},10000);
            a.__cancelWatch11=()=>clearTimeout(timeout11);
            a.onended=function(){
                if(S.audio!==a||!normalState?.overlay?.finishing||normalState.overlay.performance)return;
                S.receipt11?.('ended',normalState,a.duration);
                if(opts.onEnded)opts.onEnded();
            };
            a.onerror=function(){
                if(version!==overlayVersion||candidate!==a&&S.audio!==a)return;
                a.__cancelWatch11?.();S.receipt11?.('error',normalState);
                if(overlayPlaying)restoreNormal();else{dispose(a);candidate=null;}
                if(opts.onError)opts.onError('не найдена мелодия рифа: '+url.split('/').pop());
            };
            a.oncanplay=function(){
                if(version!==overlayVersion||candidate!==a)return;
                a.__cancelWatch11?.();clock=normalState?.overlay||clock;
                S.receipt11?.('duration',normalState,a.duration);
                var old=S.audio;
                if(!overlayPlaying){savedAudio=old;savedTrack=S.track;}
                candidate=null;S.audio=a;S.track=url;S.ended=false;overlayPlaying=true;
                if(clock){
                    var at=Math.max(0,Number(clock.position)||0)+(normalState?.playing&&clock.startedAt?Math.max(0,(window.CombatRules?.songNow() ?? Date.now())-clock.startedAt)/1000:0);
                    try{a.currentTime=Number.isFinite(a.duration)?Math.min(at,Math.max(0,a.duration-.05)):at;}catch(e){}
                }
                /* Preserve the normal ambient position for resumption. Fade it
                   out and then pause, rather than instantly cutting it off. */
                if(old){
                    if(old===savedAudio){
                        fadeAudio(old,0,CROSSFADE_MS,function(){if(savedAudio===old)old.pause();});
                    }else retire(old,CROSSFADE_MS);
                }
                /* Пауза/громкость ведущего и личная громкость зрителя
                   действуют и во время рифа. Первый клик разблокирует его. */
                if(!normalState||normalState.playing)tryPlay(a);
                fade(level(),CROSSFADE_MS);
            };
            if(a.load)a.load();
        };

        /* Глушилка ЗРИТЕЛЯ — только здесь, в базу не идёт. */
        S.setLocalVolume = function(v){S.localVolume=Math.max(0,Math.min(1,Number(v)||0));fade(level(),150);};
        S.setMuted = function (on) {
            const wasMuted=S.muted;S.muted=!!on;
            for(const a of [S.audio,candidate,savedAudio])if(a)a.muted=S.muted;
            fade(level(),S.muted?0:300);
            if(wasMuted&&!S.muted&&normalState?.playing&&(S.audio?.paused||S.blocked))void S.unblock();
        };

        /* ПРИГЛУШЕНИЕ ПОД ДЖИНГЛ. Музыка не выключается, а становится вдвое
           тише и плавно возвращается, когда джингл отзвучал.

           Держится столько, сколько звучит сам джингл: его проигрыватель
           зовёт `unduck` по своему концу. `ms` — только потолок на случай,
           когда конца не будет (файла нет, браузер не пустил звук, вкладку
           свернули). Без потолка музыка осталась бы тихой навсегда.

           Приглушение переживает смену трека нарочно: новый трек берёт
           громкость через тот же `level()`, иначе музыка выскочила бы на
           полную прямо посреди песни барда. */
        // Independent sources must not release another sound's ducking.
        const activeDucks = new Map();
        S.duck = function (ms, owner = 'fx') {
            clearTimeout(activeDucks.get(owner));
            activeDucks.set(owner, setTimeout(() => S.unduck(owner), Math.max(300,Number(ms)||8000)));
            if (S.ducked) return;
            S.ducked = true; fade(level(), 400);
        };
        S.unduck = function (owner = 'fx') {
            clearTimeout(activeDucks.get(owner));
            activeDucks.delete(owner);
            if (!S.ducked || activeDucks.size) return;
            S.ducked = false; fade(level(), 600);
        };
        /* Разблокировка по первому нажатию: повторяем то, что уже прислано. */
        S.unblock = function () {
            if (!S.audio || !normalState?.playing) return Promise.resolve(false);
            if(!overlayPlaying&&(S.lastError||S.audio.error)){
                applyNormal(normalState);
                return Promise.resolve(false);
            }
            if(!S.audio.paused&&!S.blocked)return Promise.resolve(true);
            if(normalState)syncClock(S.audio,overlayPlaying?normalState.overlay:normalState,!!normalState.playing);
            return tryPlay(S.audio);
        };
        function recoverAudio(){
            if(document.visibilityState==='hidden' || !normalState?.playing || S.muted || !S.audio || S.ended)return;
            if(S.audio.paused || S.blocked)void S.unblock();
        }
        if(typeof document!=='undefined' && document.addEventListener){
            document.addEventListener('pointerdown',recoverAudio,{passive:true});
            document.addEventListener('keydown',recoverAudio);
            document.addEventListener('visibilitychange',recoverAudio);
        }
        S.state = function () { return { track: S.track, muted: S.muted,
                                         ducked: S.ducked, localVolume:S.localVolume, effectiveVolume:level(),
                                         playing: !!S.audio, volume: S.volume,
                                         running:!!S.audio&&!S.audio.paused&&!S.audio.ended&&S.audio.readyState>=2,
                                         error:S.lastError||'',
                                         blocked: !!S.blocked }; };
        return S;
    };
