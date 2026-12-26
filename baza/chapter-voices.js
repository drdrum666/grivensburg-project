/* Bilingual chapter recordings. Both the host and the public viewer use the same paths and cues. */
(function (w) {
    'use strict';
    const root = 'sounds/voice/chapter_1/';
    const published = 'https://drdrum666.github.io/grivensburg-project/' + root;
    const repository = 'https://raw.githubusercontent.com/drdrum666/grivensburg-project/main/' + root;
    const filename = /^[a-z_]+\/(ru|en)\/g1_[a-z0-9_]+\.mp3$/;
    function online(file, base) {
        if (!filename.test(file)) return '';
        // Custom web catalogues retain their own origin. Both official hosts serve the same files.
        const dir = String(base || '');
        return new URL(file, /^https?:\/\//i.test(dir) && dir !== repository ? dir : published).href;
    }
    function url(file, base) {
        if (!filename.test(file || '')) return '';
        // Local HF46.1 takes are available even when older assets use GitHub.
        if (["spirit/ru/g1_p02_s19_t04_ru.mp3","spirit/ru/g1_p03_s31_t03_ru.mp3","spirit/ru/g1_p03_s31_t04_ru.mp3","spirit/ru/g1_p04_s39_t02_ru.mp3","spirit/ru/g1_p04_s39_t03_ru.mp3","bandit/ru/g1_p04_s39_b01_ru.mp3","soldier/ru/g1_p02_s19_g01_ru.mp3","soldier/ru/g1_p02_s19_g03_ru.mp3","spirit/ru/g1_p02_s19_t01_ru.mp3","spirit/ru/g1_p02_s19_t02_ru.mp3","spirit/ru/g1_p04_s39_t01_ru.mp3"].includes(file) &&
            (!base || [repository, published].includes(String(base))) &&
            /^(file|https?):/.test(document.baseURI))
            return new URL(root + file, document.baseURI).href;
        return w.ASSET_MODE === 'offline' ? new URL(root + file, w.GrivensburgSceneAssets.base).href : online(file,base);
    }
    function sources(src, rec) {
        let original;
        try { original = new URL(src, w.GrivensburgSceneAssets.base); } catch { return []; }
        const index = original.pathname.lastIndexOf('/' + root);
        const file = rec?.file || (index >= 0 ? original.pathname.slice(index+root.length+1) : '');
        if (!filename.test(file)) return ['http:','https:'].includes(original.protocol) ? [original.href] : [];
        const query = rec?.revision ? '?v=' + encodeURIComponent(rec.revision) : original.search;
        const all = [url(file,rec?.base), online(file,rec?.base), new URL(file,published).href, new URL(file,repository).href];
        return [...new Set(all.filter(Boolean).map(u=>u+query))];
    }

    // Only the two recordings with a picture change need a cue inside the MP3.
    // An explicit mastering timestamp wins. For an unmarked take, find the pause
    // before the given words in the actual recording rather than timing from a click.
    const markers = new Map();
    function phraseBoundary(pcm, sampleRate, share, lastPhrase) {
        const hop = Math.max(1, Math.round(sampleRate * .02));
        const levels = [];
        for (let i = 0; i < pcm.length; i += hop) {
            let sum = 0, n = 0;
            for (let j = i; j < Math.min(i + hop, pcm.length); j += 4) { sum += pcm[j] * pcm[j]; n++; }
            levels.push(Math.sqrt(sum / n));
        }
        const sorted = levels.slice().sort((a,b)=>a-b);
        const floor = Math.max(.003, sorted[Math.floor(sorted.length * .9)] * .075);
        const first = levels.findIndex(x => x > floor);
        let last = levels.length - 1;
        while (last >= 0 && levels[last] <= floor) last--;
        if (last <= first || first < 0) return null;
        const speech = last - first, target = first + share * speech, starts = [];
        for (let i = first + 1; i < last; i++) {
            if (levels[i] > floor) continue;
            const start = i;
            while (i < last && levels[i] <= floor) i++;
            if (i - start >= 7 && last - i >= 6 && (!lastPhrase || i > first + speech * .4)) starts.push(i);
        }
        const nearest = starts.sort((a,b)=>Math.abs(a-target)-Math.abs(b-target))[0];
        return (lastPhrase ? Math.max(...starts, nearest ?? target) : nearest ?? target) * hop / sampleRate;
    }
    function measuredMarker(src, cue) {
        const key = src + '/' + cue.share;
        if (!markers.has(key)) {
            const task = (async () => {
                const Offline = w.OfflineAudioContext || w.webkitOfflineAudioContext;
                if (!Offline) return null;
                const response = await fetch(src);
                if (!response.ok) return null;
                const pcm = await new Offline(1, 1, 22050).decodeAudioData(await response.arrayBuffer());
                return phraseBoundary(pcm.getChannelData(0), pcm.sampleRate, cue.share, cue.lastPhrase);
            })().catch(()=>null);
            markers.set(key, task);
            task.then(time => { if (time == null) markers.delete(key); });
        }
        return markers.get(key);
    }
    function watchPicture(audio, cue, change) {
        let marker = Number.isFinite(cue.atSeconds) ? cue.atSeconds : null;
        let done = false, timer;
        function stop() {
            done = true; clearTimeout(timer);
            for (const ev of ['timeupdate','playing','seeked','loadedmetadata','ratechange']) audio.removeEventListener(ev, check);
        }
        function check() {
            clearTimeout(timer);
            if (done || audio.paused || !Number.isFinite(audio.duration)) return;
            const at = marker ?? audio.duration * cue.share;
            const wait = at - audio.currentTime;
            if (wait > .025) { timer = setTimeout(check, Math.max(25, wait * 1000 / (audio.playbackRate || 1))); return; }
            stop(); change();
        }
        for (const ev of ['timeupdate','playing','seeked','loadedmetadata','ratechange']) audio.addEventListener(ev, check);
        if (marker == null && Number.isFinite(cue.share)) measuredMarker(audio.src, cue).then(at => { if (!done && at != null) { marker = at; check(); } });
        check();
        return stop;
    }
    function caption(value) {
        let box = document.getElementById('chapter-greeting-caption');
        if (!value) { box?.remove(); return; }
        if (!box) {
            box = document.createElement('div'); box.id = 'chapter-greeting-caption'; box.setAttribute('role','status');
            document.body.append(box);
        }
        box.lang = value.lang;
        box.textContent = value.speaker + ' — ' + value.text;
    }
    w.GrivensburgVoices = { url, online, sources, watchPicture, caption };
})(window);
