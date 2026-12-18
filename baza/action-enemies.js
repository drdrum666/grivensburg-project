/* Гривенсбург · противники XI. Только рисунки и привязки в координатах поля. */
(function (host) {
  'use strict';
  // Ось X, рост, конец оружия / пасть, сдвиг стопы, глаз, размеры исходного рисунка.
  const cells = {"chief_idle":[0.601,1,0.015,0.584,0,0.51,0.083,691,500],"chief_run":[0.372,0.91,0.987,0.381,0,0.095,0.084,650,451],"chief_wind":[0.38,1.109,0.992,0.247,0,0.362,0.256,631,525],"chief_strike":[0.683,0.84,0.014,0.352,0,0.541,0.086,852,424],"chief_follow":[0.574,0.783,0.018,0.909,0.014,0.379,0.185,761,400],"chief_guard":[0.573,0.979,0.061,0.026,0,0.381,0.311,467,501],"chief_hurt":[0.601,0.986,0.019,0.7,0,0.774,0.034,533,492],"chief_yell":[0.563,1.038,0.014,0.593,0,0.551,0.035,683,520],"bandit_idle":[0.56887,1.0,0.042,0.263,0,0.38386,0.10467,435,440],"bandit_run1":[0.52913,0.92576,0.042,0.263,0,0.29126,0.11085,412,424],"bandit_run2":[0.50872,0.90987,0.042,0.263,0,0.27326,0.10377,344,424],"bandit_run3":[0.47862,0.84385,0.042,0.263,0,0.24507,0.13458,500,440],"bandit_run4":[0.39634,0.92609,0.042,0.263,0,0.15244,0.10798,339,440],"bandit_wind":[0.48917,1.09567,0.042,0.263,0,0.48195,0.2257,402,440],"bandit_strike":[0.63433,0.81549,0.042,0.263,0,0.44328,0.14246,670,358],"bandit_follow":[0.59518,0.81598,0.042,0.263,0,0.2241,0.18694,415,337],"bandit_guard":[0.50209,0.87918,0.042,0.263,0,0.32845,0.17336,445,440],"bandit_hurt":[0.5239,0.99821,0.042,0.263,0,0.71875,0.08408,428,440],"bandit_dodge":[0.65,0.58212,0.042,0.263,0,0.3697,0.27273,660,319],"bowman_idle":[0.62735,1,0.042,0.263,0,0.50134,0.10356,277,459],"bowman_ready":[0.62808,0.99175,0.042,0.263,0,0.51724,0.09651,301,446],"bowman_draw":[0.65611,0.9934,0.042,0.263,0,0.55882,0.10133,328,447],"bowman_aim":[0.68443,1.01485,0.042,0.263,0,0.59016,0.12358,362,456],"bowman_release":[0.64114,1.0231,0.042,0.263,0,0.53173,0.13065,339,460],"bowman_guard":[0.61305,0.84039,0.042,0.263,0,0.33566,0.13953,318,383],"bowman_hurt":[0.52697,0.9658,0.042,0.263,0,0.65145,0.06577,358,440],"bowman_dodge":[0.533,0.63681,0.042,0.263,0,0.21617,0.30435,449,290],"chief_fall":[0.5,0.6180698151950719,0.5,0.5,0,null,null,487,350],"chief_down":[0.5,0.295644,0.5,0.5,0,null,null,500,142],"bandit_fall":[0.5,0.57448,0.5,0.5,0,null,null,500,334],"bandit_down":[0.5,0.23942999999999998,0.5,0.5,0,null,null,500,115],"bowman_fall":[0.5,0.6231884057971014,0.5,0.5,0,null,null,483,350],"bowman_down":[0.5,0.285234,0.5,0.5,0,null,null,500,137],"flex0":[0.49612,0.91736,0.5,0.36,0.01653,null,null,258,444],"flex1":[0.64904,1.02542,0.5,0.36,0.02331,null,null,208,484],"flex2":[0.80409,1.01907,0.5,0.36,0.01907,null,null,342,481],"flex3":[0.5,0.92917,0.5,0.36,0.02292,null,null,266,446],"flex4":[0.49814,1.10493,0.5,0.36,0.02355,null,null,269,516],"flex5":[0.49583,0.89783,0.5,0.36,-0.21957,null,null,480,413],"direwolf_idle":[0.448,1,0.072,0.59,0,0.113,0.468,560,385],"direwolf_coil":[0.47,0.79,0.125,0.828,0,0.168,0.676,565,315],"direwolf_run1":[0.45,0.8,0.052,0.5,0,0.105,0.399,541,307],"direwolf_run2":[0.45,0.67,0.086,0.49,0,0.113,0.383,667,249],"direwolf_strike":[0.445,0.77,0.079,0.45,0,0.127,0.264,601,286],"direwolf_down":[0.5,0.49,0.041,0.9,0,0.11,0.65,647,187],"direwolf_alert":[0.443,1.01,0.057,0.29,0,0.107,0.187,541,358],"direwolf_brake":[0.472,0.71,0.182,0.89,0,0.226,0.756,666,296],"direwolf_breath":[0.454,1.07,0.042,0.107,0,0.125,0.061,549,363],"direwolf_clamp":[0.459,0.87,0.087,0.532,0,0.111,0.427,594,350],"direwolf_dive":[0.455,1.05,0.155,0.748,0,0.159,0.595,561,409],"direwolf_fall":[0.5,0.822,0.053,0.435,0,0.082,0.334,537,310],"direwolf_follow":[0.433,0.89,0.058,0.56,0,0.126,0.446,531,326],"direwolf_howl":[0.427,1.215,0.056,0.112,0,0.173,0.103,474,413],"direwolf_hurt":[0.467,0.964,0.273,0.117,0,0.338,0.093,515,325],"direwolf_leap":[0.438,1.038,0.153,0.174,0,0.206,0.127,589,390],"direwolf_maul":[0.452,0.888,0.208,0.961,0,0.203,0.813,589,366],"direwolf_pin":[0.464,0.95,0.211,0.773,0,0.223,0.617,593,362],"direwolf_run3":[0.468,0.853,0.08,0.34,0,0.124,0.25,599,330],"direwolf_run4":[0.437,0.849,0.055,0.472,0,0.094,0.369,556,331],"direwolf_snap":[0.45,0.862,0.097,0.555,0,0.101,0.402,586,339],"direwolf_wind":[0.449,0.992,0.077,0.219,0,0.143,0.104,527,325],"wolf_idle":[0.435,1,0.061,0.598,0,0.107,0.474,535,385],"wolf_coil":[0.428,0.825,0.131,0.85,0,0.178,0.715,613,331],"wolf_run1":[0.435,0.77,0.064,0.475,0,0.11,0.354,516,283],"wolf_run2":[0.427,0.7,0.12,0.475,0,0.136,0.383,704,285],"wolf_strike":[0.43,0.76,0.05,0.344,0,0.12,0.215,579,302],"wolf_down":[0.5,0.56,0.052,0.9,0,0.11,0.65,650,224],"wolf_alert":[0.438,0.993,0.062,0.307,0,0.119,0.224,564,371],"wolf_brake":[0.478,0.793,0.194,0.916,0,0.245,0.821,659,361],"wolf_clamp":[0.456,0.889,0.102,0.712,0,0.139,0.583,609,380],"wolf_fall":[0.5,0.81,0.056,0.324,0,0.102,0.238,592,328],"wolf_follow":[0.433,0.988,0.108,0.393,0,0.17,0.299,583,416],"wolf_hurt":[0.462,1.013,0.145,0.128,0,0.209,0.071,521,385],"wolf_run3":[0.469,0.88,0.073,0.293,0,0.128,0.212,602,363],"wolf_run4":[0.439,0.892,0.055,0.46,0,0.095,0.362,603,366],"wolf_snap":[0.45,0.858,0.087,0.532,0,0.1,0.409,608,366],"wolf_wind":[0.446,0.989,0.092,0.203,0,0.143,0.092,572,403],"rat_idle":[0.4654,1,0.173,0.6351,0,0.2353,0.4708,573,356],"rat_alert":[0.424,1.04,0.1227,0.2835,0,0.1883,0.1759,670,356],"rat_coil":[0.4742,1.165,0.1667,0.4066,0,0.2163,0.3056,453,356],"rat_wind":[0.475,1.1,0.1429,0.2702,0,0.2482,0.1843,503,356],"rat_strike":[0.4377,0.927,0.1393,0.5644,0,0.182,0.3564,610,303],"rat_follow":[0.4845,1.085,0.1653,0.766,0,0.18,0.6649,579,356],"rat_brake":[0.5146,1.091,0.2159,0.8922,0,0.2468,0.7763,591,356],"rat_hurt":[0.3803,1.155,0.3417,0.2285,0,0.4344,0.1613,496,356],"rat_run1":[0.3923,1.012,0.1536,0.5745,0,0.187,0.4316,599,329],"rat_run2":[0.4,0.805,0.117,0.3765,0,0.1605,0.2549,735,255],"rat_run3":[0.4098,0.934,0.1171,0.6913,0,0.1503,0.5738,632,298],"rat_run4":[0.4092,1.098,0.1327,0.5859,0,0.176,0.4949,644,356],"rat_fall":[0.5,1.043,0.1605,0.3675,0,0.1129,0.3491,687,356],"rat_down":[0.5,0.659,0.1176,0.8462,0,0.1544,0.6652,680,221],"ratKing_idle":[0.483,1,0.0204,0.6763,0,0.2024,0.2335,542,572],"ratKing_alert":[0.482,1.028,0.0558,0.6988,0,0.25,0.1523,538,572],"ratKing_brake":[0.4859,0.762,0.0466,0.8733,0,0.1148,0.3416,601,442],"ratKing_run1":[0.5401,0.884,0.0017,0.4246,0,0.1388,0.2548,593,572],"ratKing_run2":[0.4529,0.872,0.0066,0.438,0,0.1289,0.2372,605,548],"ratKing_run3":[0.5019,0.91,0.0763,0.3665,0,0.1164,0.2284,524,543],"ratKing_run4":[0.458,0.842,0.0494,0.4657,0,0.1796,0.2601,607,496],"ratKing_wind":[0.4586,0.975,0.0338,0.3553,0,0.2256,0.2284,515,572],"ratKing_coil":[0.5016,1.04,0.5434,0.0561,0,0.328,0.1964,587,572],"ratKing_strike":[0.5395,0.87,0.0113,0.3934,0,0.3156,0.2059,621,544],"ratKing_follow":[0.5798,0.791,0.0212,0.748,0,0.2459,0.2422,614,512],"ratKing_hurt":[0.4483,0.969,0.0121,0.285,0,0.6483,0.0939,566,572],"ratKing_fall":[0.5,0.727,0.0196,0.9212,0,0.2062,0.3514,611,444],"ratKing_down":[0.5,0.426,0.0481,0.8347,0,0.1203,0.6532,665,248]};
  const club = {"chief_idle":{"grip":[508,296.5],"front":[274,294],"remove":[[0,230,242,230,244,273,244,280,249,285,256,289,253,299,248,308,250,314,247,321,180,362,0,355],[542,278,681,261,691,303,691,383,630,383,615,328,540,314,538,308,538,297]],"hands":[[264,251,301,259,301,270,299,277,280,277,269,278,267,283,266,287,262,288,256,288,248,285,244,281,245,274,248,267,256,263],[249,307,253,301,257,289,265,288,269,281,272,280,277,281,279,283,283,281,287,282,289,285,293,284,296,286,299,292,300,299,296,310,292,314,286,315,282,317,275,317,272,316,268,318,263,318,261,316,257,318,252,317,249,313],[493,265,512,263,545,272,538,289,533,299,529,310,525,315,521,315,516,317,511,317,507,316,501,318,495,316,490,317,484,315,482,310,486,284,482,284,481,281,487,276]],"socket":441},"chief_yell":{"grip":[488,311],"front":[270,308.5],"remove":[[0,249,230,249,240,288,240,296,246,300,252,303,249,317,244,324,246,329,245,335,172,371,0,367],[521,288,671,267,683,320,683,390,634,390,622,345,522,328,517,322,517,305]],"hands":[[258,268,294,273,298,283,295,292,273,292,265,293,264,298,262,301,257,303,250,301,242,297,240,294,241,286,245,281,251,277],[244,324,249,317,252,303,260,303,265,296,269,294,274,296,279,295,284,298,288,297,292,300,295,308,295,317,292,325,287,328,282,328,277,331,272,330,268,332,262,332,258,330,253,332,248,330],[469,286,482,279,519,289,515,303,512,317,509,324,505,327,500,327,495,329,489,328,483,330,477,328,473,329,467,328,463,324,464,299,460,297,459,295,465,289]],"socket":441},"chief_run":{"grip":[178,230],"front":[342,203],"remove":[[367,190,370,186,585,120,650,110,650,251,396,229,368,220,365,216,369,211,369,202],[46,242,80,234,106,230,116,228,131,229,142,230,151,233,157,239,161,244,144,248,122,254,111,261,94,291,53,289]],"hands":[[312,178,343,164,364,170,370,201,369,215,364,219,359,219,356,224,351,226,344,225,339,228,333,227,328,229,324,226,322,222,322,214,318,200,312,192],[134,193,158,189,169,205,179,205,192,209,201,211,207,223,209,232,206,242,201,246,197,243,192,249,187,248,182,250,175,250,168,253,162,249,154,236,145,230,132,222]],"socket":436},"chief_wind":{"grip":[258,24],"front":[293,34],"remove":[[311,0,631,0,631,189,430,114,370,86,354,80,333,60,323,55,318,53,314,34,319,23],[159,2,262,0,270,14,267,33,252,30,231,36,217,44,203,46,183,57,159,59]],"hands":[[271,51,268,45,273,32,274,23,268,19,261,16,264,11,277,8,284,10,291,8,304,11,311,16,316,21,317,34,315,42,328,63,341,79,305,91,289,89,281,69]],"socket":455},"chief_strike":{"grip":[361,157],"front":[278,154],"remove":[[0,77,202,97,266,128,263,140,260,148,260,155,256,164,256,173,266,185,0,219],[376,170,405,163,425,157,444,156,465,157,476,182,463,211,447,214,409,212,357,184],[296,151,339,148,343,173,341,180,297,181]],"hands":[[268,126,286,118,300,118,313,127,311,142,304,145,288,144,277,144,272,152,271,158,267,161,261,158,260,145],[256,170,260,159,266,162,272,154,274,151,278,150,282,153,286,152,290,155,295,155,298,159,298,168,294,174,290,175,286,177,281,176,277,178,270,176,266,177,260,174],[349,133,374,127,401,111,428,112,436,154,410,163,385,163,381,171,375,176,369,175,364,178,358,176,353,177,347,175,342,175,339,170,340,157,345,145,337,145,340,140]],"socket":425},"chief_follow":{"grip":[386,272],"front":[316,286],"remove":[[0,295,168,287,255,271,280,273,289,275,291,286,296,299,288,306,262,317,238,326,199,343,182,388,89,400,0,400],[398,286,413,257,419,249,425,241,452,242,455,332,408,334]],"hands":[[293,243,318,237,338,254,344,267,331,271,319,276,309,278,306,284,309,289,304,293,299,292,291,285,289,276,291,266],[294,304,298,292,305,293,310,282,316,280,319,282,324,277,331,280,336,278,341,289,339,297,334,303,329,306,322,308,316,310,312,309,304,312,296,308],[380,219,424,244,413,262,411,273,405,280,399,280,396,285,390,286,386,290,379,290,372,293,367,291,368,282,365,270,365,266,356,266,353,262,358,255,369,243]],"socket":451},"chief_guard":{"grip":[155,299],"front":[125,236],"remove":[[0,0,142,0,154,110,125,198,130,209,126,215,110,225,100,229,64,204,0,83],[191,389,187,381,202,380,208,379,218,384,240,414,235,464,188,454]],"hands":[[101,230,106,221,118,212,126,210,130,213,133,219,138,221,139,226,143,228,144,234,147,237,148,245,142,248,132,255,127,263,124,264,116,259,109,250],[130,209,134,205,141,207,145,211,148,220,147,233,141,222,132,217],[133,295,139,286,150,279,163,273,170,275,187,283,215,280,239,326,187,325,174,323,165,323,156,326,151,324,148,320,144,319,141,313,137,311,132,305]],"socket":415},"chief_hurt":{"grip":[319,261],"front":[242,277],"remove":[[0,296,203,258,215,265,220,273,226,280,225,293,213,297,186,312,159,332,111,369,0,380]],"hands":[[218,266,220,256,228,246,236,233,269,242,264,260,249,264,237,266,241,273,239,278,234,280,226,276,220,272],[225,294,227,278,234,280,240,275,241,268,247,265,251,267,254,265,258,266,263,267,266,275,267,283,263,289,256,291,252,294,246,295,240,297,235,295,230,298],[301,242,311,234,324,214,354,212,365,237,346,254,343,263,338,268,332,269,328,274,320,274,315,277,307,275,303,276,298,273,298,262,300,252,294,253,292,251]],"socket":452}};
  const heights = {rat:42.9, ratKing:121, wolf:60, direwolf:75, bandit:110, bowman:110, chief:121};
  const beast = new Set(['rat', 'ratKing', 'wolf', 'direwolf']);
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
  const has = k => Object.prototype.hasOwnProperty.call(cells, k);
  const PI = Math.PI;
  const clamp = t => Math.max(0,Math.min(1,t));
  const ease = (t,a,b) => {const n=clamp((t-a)/(b-a)); return n*n*(3-2*n)};
  const pulse = (t,a,b,c,d) => ease(t,a,b)*(1-ease(t,c,d));
  function sample(keys, t) {
    for (let i=keys.length-1; i>=0; --i) if (t+1e-7 >= keys[i][0]) return keys[i][1];
    return keys[0][1];
  }

  // Ресурсы разделяются всеми экземплярами модели. До prepare/draw запросов нет.
  const cache = new Map();
  let root = '', redraw = () => {};
  function init(base, requestRedraw) {
    const next = String(base).replace(/\/?$/, '/') + 'enemies/';
    if (next !== root) cache.clear();
    root = next;
    redraw = typeof requestRedraw === 'function' ? requestRedraw : () => {};
  }
  function load(key) {
    const prev = cache.get(key);
    if (prev && (!prev.retry || prev.retry > Date.now())) return prev.ready;
    if (!root || (!has(key) && key !== 'faceted_club')) return Promise.resolve(false);
    const image = new Image(), entry = {};
    cache.set(key, entry);
    entry.ready = new Promise(resolve => {
      let timer;
      function finish(ok) {
        clearTimeout(timer);
        image.onload = image.onerror = null;
        if (ok) entry.image = image;
        else entry.retry = Date.now() + 15000;
        resolve(ok);
        if (cache.get(key) === entry && ok) redraw();
      }
      image.onload = () => finish(image.naturalWidth>0);
      image.onerror = () => finish(false);
      timer = setTimeout(() => finish(false), 9000);
      image.decoding = 'async';
      image.src = root + key + '.webp';
    });
    return entry.ready;
  }

  // Фазы заданы в той же шкале 24 кадра/с, что и в XI. Перемещение по полю
  // задаёт режиссёр. Здесь остаются смена рисунка, работа ног и наклон тела.
  const swings = {
    ratKing:[[0,'run'],[17,'brake'],[20,'wind'],[23,'coil'],[29,'strike'],[35,'follow'],[40,'brake'],[44,'wind'],[48,'idle']],
    rat:[[0,'run'],[17,'brake'],[20,'coil'],[25,'wind'],[28,'strike'],[34,'follow'],[38,'brake'],[42,'alert'],[47,'idle']],
    wolf:[[0,'run'],[17,'brake'],[20,'coil'],[24,'wind'],[27,'strike'],[31.5,'snap'],[33.5,'clamp'],[36.5,'follow'],[40,'brake'],[44,'alert'],[49,'idle']],
    human:[[0,'run'],[17,'wind'],[28,'strike'],[35,'follow'],[42,'guard'],[48,'idle']]
  };
  const poses = {
    shoot:[55,[[0,'idle'],[4,'ready'],[10,'draw'],[15,'aim'],[26,'release'],[37,'ready'],[43,'idle']]],
    shout:[63,[[0,'idle'],[5,'wind'],[17,'yell'],[46,'guard'],[53,'idle']]],
    howl:[66,[[0,'idle'],[3,'coil'],[8,'breath'],[13,'howl'],[48,'breath'],[54,'alert'],[60,'idle']]],
    leap:[94,[[0,'idle'],[5,'alert'],[10,'brake'],[14,'coil'],[21,'run3'],[24,'leap'],[36,'run2'],[43,'strike'],[50,'dive'],[61,'snap'],[65,'dive'],[67.4,'pin'],[68.5,'maul'],[75.6,'pin']]],
    leapMiss:[94,[[0,'idle'],[5,'alert'],[10,'brake'],[14,'coil'],[21,'run3'],[24,'leap'],[36,'run2'],[43,'strike'],[50,'dive'],[61,'snap'],[66,'follow'],[68,'brake'],[72,'coil'],[76,'alert'],[81,'idle']]],
    maul:[58,[[0,'pin'],[26,'maul'],[33,'pin'],[36.5,'maul'],[44.5,'pin']]],
    fall:[34,[[0,'hurt'],[16,'fall'],[23,'down']]],
    brace:[32,[[0,'idle'],[6,'guard']]],
    potion:[36,[[0,'idle'],[5,'guard'],[27,'idle']]]
  };
  const strides = {
    ratKing:[[0,1],[.23,2],[.49,3],[.72,4]],
    rat:[[0,1],[.2,2],[.51,3],[.79,4]],
    wolf:[[0,1],[.24,3],[.43,2],[.701,4]],
    bandit:[[0,1],[.25,2],[.5,3],[.75,4]]
  };
  const danceFrames = {
    bandit:['flex0','flex1','flex2','flex3','flex4','flex5'],
    chief:['chief_guard','chief_idle','chief_yell','chief_guard','chief_wind','chief_hurt'],
    bowman:['bowman_guard','bowman_ready','bowman_idle','bowman_guard','bowman_idle','bowman_hurt']
  };
  const rhythm = [[7,0],[11,1],[15,2],[20,0],[24,3],[27,4],[32,5],[37,3],[41,1],[45,2],[50,3],[54,4],[59,5]];
  const aliases = new Map(Object.entries({
    attack:'punch',bite:'punch',normal:'punch',enemy:'punch',hard:'punch',crit:'punch',
    arrow:'shoot',fury:'shout',fear_howl:'howl',wolf_leap:'leap',wolf_maul:'maul',
    block:'guard',partial:'guard',miss:'dodge',hit:'hurt',flinch:'hurt',damage:'hurt',
    death:'fall',dead:'down',die:'fall',floor:'down',flee:'run',retreat:'run',walk:'run',
    dazed:'dance',disorientation:'dance',hell_flex:'dance',potionhp:'potion',potionmp:'potion'
  }));
  function actionOf(unit, value) {
    const m = unit.model, rec = unit.record || {};
    let a = aliases.get(value) || (typeof value==='string' && value) || 'idle';
    if (a.startsWith(m+'_')) a = a.slice(m.length+1);
    if (a === 'idle' && (host.CombatRules?.isDisoriented?.(rec) ?? !!rec.disorientation)) return 'dance';
    if (a === 'punch' && m === 'bowman') return 'shoot';
    if (a === 'shoot' && m !== 'bowman') return 'punch';
    if (a === 'leap' && unit.missed) return 'leapMiss';
    return a;
  }
  function keyFor(m, pose) {
    if (beast.has(m)) {
      if (pose === 'guard') pose = 'wind';
      if (pose === 'dodge') pose = 'brake';
    } else if (m === 'chief' && pose === 'dodge') pose = 'guard';
    if (m === 'bowman' && pose === 'run') pose = 'ready';
    const key = m+'_'+pose;
    return has(key) ? key : m+'_idle';
  }
  function track(m,a) {
    if (a === 'punch') return [57, swings[m==='direwolf'?'wolf':m] || swings.human];
    return Object.prototype.hasOwnProperty.call(poses, a) ? poses[a] : null;
  }
  function prepare(unit, action='idle') {
    const m = unit.model, idle = m+'_idle';
    if (!has(idle)) return Promise.resolve(false);
    const a = actionOf(unit,action), line = track(m,a);
    const keys = new Set([idle]);
    function add(pose) {
      if (pose === 'run' && (m==='bandit' || beast.has(m))) {
        for (let i=1; i<=4; i++) keys.add(m+'_run'+i);
      } else keys.add(keyFor(m,pose));
    }
    if (m === 'chief') keys.add('faceted_club');
    if (a === 'dance') for (const key of danceFrames[m] || []) keys.add(key);
    else if (line) for (const [,pose] of line[1]) add(pose);
    else add(a);
    if (a === 'leap' || a === 'leapMiss') {
      for (const [,pose] of poses.leapMiss[1]) add(pose);
      add('run');
    }
    if (a === 'hurt' && beast.has(m)) add('brake');
    return Promise.all([...keys].map(load)).then(values => values[0]);
  }

  function stride(o,m,t) {
    const v = t % 1, gait = strides[m==='direwolf'?'wolf':m];
    o.key = keyFor(m, gait ? 'run'+sample(gait,v) : 'run');
    if (m==='ratKing') o.lift = .07*pulse(v,.62,.803,.85,1)+.024*pulse(v,.03,.25,.29,.48);
    else if (m==='rat') o.lift = .134*pulse(v,.113,.334,.38,.585)+.035*pulse(v,.65,.86,.88,1);
    else if (beast.has(m)) o.lift = .152*pulse(v,.279,.544,.59,.75)+.038*pulse(v,0,.077,.13,.26);
    else o.lift = .021*Math.sin(v*2*PI)**2;
    o.angle = (m==='ratKing'?.014:.028)*Math.sin((v-.42)*2*PI);
  }
  function dance(o,m,t) {
    if (beast.has(m)) {o.stars=true; return}
    const dt = 7+(t%54), pose = sample(rhythm,dt), beat = (dt-9)/9;
    const full = m==='bandit';
    o.key = danceFrames[m][pose];
    o.shift = -(full?.061:.078)*Math.sin(beat*PI*.5);
    o.angle = -(full?.036:.125)*Math.sin(beat*PI*.5+.57);
    o.lift = Math.sin(PI*beat)**2*(pose===5?(full?.043:.10):pose===0||pose===3?.006:full?.019:.042);
  }
  function frame(unit,action,p,time) {
    const m = unit.model, a = actionOf(unit,action), line = track(m,a);
    const t = line ? p*line[0] : p;
    const pose = line ? sample(line[1],t) : a;
    const o = {key:keyFor(m,pose),shift:0,lift:0,angle:0,size:1};
    if (pose==='run') stride(o,m, a==='punch' ? t/17 : p*2);
    else if (a==='dance') dance(o,m,action==='idle' ? time*24 : p*54);
    else if (a==='idle') {
      const rec=unit.record || {};
      if (!(host.CombatRules?.isFrozen?.(rec) ?? rec.frostbite)) {
        const phase = String(unit.id || m).slice(-1).charCodeAt(0);
        const beat = time*(1.8+(phase%6)*.048)+phase*1.73;
        o.angle = .006*Math.sin(beat);
        o.size += .0041*Math.sin(beat+.4);
      }
    } else if (a==='punch') {
      o.angle = -.038*pulse(t,17,23,25,29)+.043*pulse(t,33,36,36.3,40);
    } else if (a==='howl') {
      const intensity=pulse(t,8,17,42,54);
      o.angle = -(.036+.009*Math.sin(t*1.45))*intensity;
      o.shift = -.048*intensity-.019*pulse(t,3,6,7,9);
    } else if (a==='maul') {
      const press=pulse(t,24,28,31,35)+pulse(t,35,38,42,47);
      const load=pulse(t,11,20,22,25)+.4*pulse(t,32,34,35,36);
      o.angle = -.012-.038*load+.036*press+.014*press*Math.sin(t*1.82);
      o.lift = load*.05;
    } else if (a==='pin') {
      o.angle = -.012+.008*Math.sin(time*6);
      o.lift = .01+.007*Math.sin(time*5.76);
    } else if (a==='hurt') {
      o.angle = -.068*pulse(p,0,.18,.31,.78);
      if (beast.has(m)) {
        o.lift = .047*pulse(p,0,.18,.19,.5);
        if (p>=.375) o.key=keyFor(m,'brake');
      }
      if (p>=.77) o.key=m+'_idle';
    } else if (a==='dodge') o.angle = -.13*pulse(p,0,.19,.55,1);
    else if (a==='fall') {
      if (pose==='hurt') {
        o.angle = -.44*ease(t,10,17);
        o.lift = .034*pulse(t,0,6,7,15)-.179*ease(t,10,17);
      } else if (pose==='fall') {
        o.lift = .058*(1-ease(t,16,20));
        o.angle = -.064*ease(t,18,23);
      } else o.lift = .019*pulse(t,23,24.2,24.2,27.8);
    }
    return o;
  }

  // Рисунок и точка контакта используют одну матрицу, в том числе при зеркальном
  // отражении. Для выкрика главаря звук выходит изо рта, не из дубины.
  function bounds(unit,o) {
    const [u,z,tx,ty,down,ex,ey,w,h] = cells[o.key];
    const hh = unit.h*o.size*z, step = hh/h, ww = step*w;
    const left = -ww*u, top = unit.h*o.size*down-hh;
    const box = {left,top,ww,hh,step,tx:left+ww*tx,ty:top+hh*ty,ex:left+ww*ex,ey:top+hh*ey};
    const q = club[o.key];
    if (q) {
      const [x,y]=q.grip, dx=q.front[0]-x, dy=q.front[1]-y;
      const k=unit.h*1.12/496, theta=Math.atan2(dy,dx)+PI*.5;
      const ox=left+x*step, oy=top+y*step;
      box.weapon = {q,k,theta,ox,oy};
      box.tx=ox+dx/Math.hypot(dx,dy)*k*q.socket;
      box.ty=oy+dy/Math.hypot(dx,dy)*k*q.socket;
      if (o.key==='chief_yell') {box.tx=left+354*step; box.ty=top+48*step}
    }
    return box;
  }
  function tip(unit, action=unit.action || 'idle', progress=unit.progress || 0, time=0) {
    if (!has(unit.model+'_idle')) return {x:unit.x, y:unit.y-unit.h*.5};
    const o=frame(unit,action,clamp(progress),time), b=bounds(unit,o), d=unit.dir===1?1:-1;
    const angle=o.angle*d, x=-d*b.tx, y=b.ty;
    return {x:unit.x+d*o.shift*unit.h+x*Math.cos(angle)-y*Math.sin(angle),
            y:unit.y-o.lift*unit.h+x*Math.sin(angle)+y*Math.cos(angle)};
  }
  function mask(rows) {
    const path = new Path2D();
    for (const row of rows) {
      path.moveTo(row[0],row[1]);
      for (let i=2; i<row.length; i+=2) path.lineTo(row[i],row[i+1]);
      path.closePath();
    }
    return path;
  }
  function surface(w,h) {
    const layer=document.createElement('canvas');
    layer.width=w;
    layer.height=h;
    return layer;
  }
  function maskedBody(key, entry, q) {
    if (entry.body) return entry.body;
    const image=entry.image, body=surface(image.width,image.height), g=body.getContext('2d');
    g.drawImage(image,0,0);
    if (key==='chief_hurt') {
      g.save();
      // След прежнего ремешка на ткани за запястьем.
      g.clip(mask([[359,261,373,261,380,287,379,320,361,318,359,312,349,308,350,289,359,273]]));
      g.drawImage(image,381,281,32,39,349,259,32,62);
      g.restore();
    }
    g.globalCompositeOperation='destination-out';
    for (const polygon of q.remove) g.fill(mask([polygon]));
    entry.hands=mask(q.hands);
    entry.body=body;
    return body;
  }
  function drawChief(ctx,key,entry,b,weapon) {
    const {q,k,theta,ox,oy}=b.weapon;
    const image=maskedBody(key,entry,q);
    ctx.drawImage(image,b.left,b.top,b.ww,b.hh);
    ctx.save();
    ctx.translate(ox,oy);
    ctx.rotate(theta);
    ctx.scale(k,k);
    ctx.translate(0,496-q.socket);
    ctx.save();
    ctx.rotate(-theta-.41);
    ctx.drawImage(weapon,0,499,weapon.width,weapon.height-499,-45,-4,weapon.width,weapon.height-499);
    ctx.restore();
    ctx.drawImage(weapon,0,0,weapon.width,496,-49,-496,weapon.width,496);
    ctx.restore();
    ctx.save();
    ctx.translate(b.left,b.top);
    ctx.scale(b.step,b.step);
    ctx.clip(entry.hands);
    ctx.drawImage(image,0,0);
    ctx.restore();
  }
  function wolfEye(ctx,u,b,time) {
    const rec=u.record || {}, hp=u.hp ?? rec.currentHP, max=u.maxHP ?? rec.maxHP;
    const hunt=rec.wolfHunt && (u.battleNo==null || Number(rec.wolfHunt.battleNo)===Number(u.battleNo));
    const hot=!!hunt || (max>0 && hp>0 && hp*2<=max);
    const ink=hot?'#ff2b15':'#2aaeff', ice=hot?'#ff8c54':'#76efff';
    const r=u.h*(.032+.003*Math.sin(time*10.56));
    ctx.save();
    ctx.translate(b.ex,b.ey);
    ctx.scale(r,r);
    const glow=ctx.createRadialGradient(0,0,.04,0,0,3.55);
    glow.addColorStop(0,ice);
    glow.addColorStop(.25,ink+'c5');
    glow.addColorStop(1,ink+'00');
    ctx.globalCompositeOperation='lighter';
    ctx.fillStyle=glow;
    ctx.fillRect(-3.6,-3.6,7.2,7.2);
    ctx.lineCap='round';
    const trail=ctx.createLinearGradient(0,0,3,-3);
    trail.addColorStop(0,ice); trail.addColorStop(.57,ink+'ad'); trail.addColorStop(1,ink+'00');
    ctx.strokeStyle=trail;
    for (let j=0;j<2;j++) {
      const f=time*5.04+j*5;
      ctx.beginPath(); ctx.moveTo(0,0);
      ctx.bezierCurveTo(.7,-1.2,1.9,-.61,2.2,-.94+.38*Math.cos(f));
      ctx.bezierCurveTo(3.2,-1.8+.6*Math.sin(f),2.7,-2.4,4+.63*Math.sin(f),-3);
      ctx.lineWidth=j?.2:.33; ctx.stroke();
    }
    ctx.fillStyle=hot?'#ffad85':'#edffff';
    ctx.beginPath(); ctx.ellipse(0,0,.52,.24,-.43,0,PI*2); ctx.fill();
    ctx.restore();
  }

  let daze;
  function dazeEmblem() {
    if (daze) return daze;
    daze=surface(192,108);
    const g=daze.getContext('2d');
    g.translate(96,54); g.scale(3,3); g.lineJoin=g.lineCap='round';
    const curl=new Path2D('M-14 8 C-3 17 27 7 25 -1 C23 -12 -27 -8 -25 2 C-22 10 13 7 13 1 C13 -2 0 -2 -3 1');
    g.strokeStyle='#200f24'; g.lineWidth=5; g.stroke(curl);
    g.strokeStyle='#ffc267'; g.lineWidth=2.1; g.stroke(curl);
    const star=new Path2D();
    for (let i=0;i<10;i++) {
      const r=i%2?.48:1,t=i*PI/5;
      star.lineTo(r*Math.sin(t),-r*Math.cos(t));
    }
    star.closePath();
    for (const [x,y,r,t] of [[-23,2,7,-.4],[2,-8,8,.24],[23,3,6,.37]]) {
      g.save(); g.translate(x,y); g.rotate(t); g.scale(r,r);
      g.strokeStyle='#291222'; g.lineWidth=.62; g.stroke(star);
      g.strokeStyle='#ff9e30'; g.lineWidth=.2; g.stroke(star);
      g.fillStyle='#ffef96'; g.fill(star); g.restore();
    }
    return daze;
  }

  function drawDaze(ctx,u,b,d) {
    const rise=b.hh*(u.model==='ratKing'?.244:u.model==='rat'?.288:.324);
    const y=b.ey-rise-29;
    let x=b.ex;
    // При маленьком росте корона или уши вплотную подходят к шкале здоровья.
    // Освобождаем её середину, оставляя знак со стороны головы.
    if (u.effects && y < -u.h-8 && y > -u.h-98) {
      const wing=Math.min(58,Math.max(43,u.h*.285))+38;
      x=Math.min(x,-wing);
      if (u.x-d*x<27 || u.x-d*x>1573) x=wing;
    }
    ctx.drawImage(dazeEmblem(),x-26,y,52,29);
  }

  function draw(ctx,unit,action='idle',progress=0,time=0) {
    const m=unit.model, idle=m+'_idle';
    if (!has(idle) || !(unit.h>0)) return false;
    const o=frame(unit,action,clamp(progress),time);
    let entry=cache.get(o.key);
    if (!entry?.image) {
      load(o.key);
      if (o.key!==idle) {
        load(idle);
        entry=cache.get(idle);
        o.key=idle;
        o.angle=o.lift=o.shift=0;
      }
      if (!entry?.image) return false;
    }
    const b=bounds(unit,o), d=unit.dir===1?1:-1;
    ctx.save();
    try {
      if (b.step<.5 && ctx.imageSmoothingQuality==='low') ctx.imageSmoothingQuality='medium';
      ctx.translate(unit.x+d*o.shift*unit.h,unit.y-o.lift*unit.h);
      ctx.rotate(o.angle*d);
      ctx.scale(-d,1);
      const weapon=cache.get('faceted_club')?.image;
      if (b.weapon && weapon) drawChief(ctx,o.key,entry,b,weapon);
      else {
        if (b.weapon) load('faceted_club');
        ctx.drawImage(entry.image,b.left,b.top,b.ww,b.hh);
      }
      if (m==='direwolf' && !o.key.endsWith('_down') && !o.key.endsWith('_fall') && action!=='fall') {
        wolfEye(ctx,unit,b,time);
      }
      if (o.stars) drawDaze(ctx,unit,b,d);
    } finally {
      ctx.restore();
    }
    return true;
  }
  host.GBEnemyActors=Object.freeze({init,model,scale,prepare,draw,tip});
})(window);
