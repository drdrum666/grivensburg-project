// ═══════════════════════════════════════════════════════════
// БАЗА ДАННЫХ: ПРЕДМЕТЫ
// ═══════════════════════════════════════════════════════════
// Собрано редактором items-editor.html.
// Подключается ПОСЛЕ baza/assets.js — оттуда берётся GITHUB_URL.
//
// stats двигают характеристики, а через них — всё, что от них считается:
// HP и ману очко в очко, ступени статов (10, 15, 20…), инициативу и крит.
// atk и def прибавляются к броскам напрямую.
// ═══════════════════════════════════════════════════════════

    window.masterItemsDB = {
        song_inspiring_riff: {name:'Бодрящий фон',type:'magic',classes:['bard'],level:1,cost:10,isLoot:false,learnSong:'inspiring_riff',icon:GITHUB_URL+'assets/interface/inspiring_riff_store.webp',desc:'Навсегда добавляет песню в книгу. Защита от контроля и подавление бессрочных дебаффов на время мелодии.'},
        song_fortune: {name:'Госпожа Удача',type:'magic',classes:['bard'],level:1,cost:15,isLoot:false,learnSong:'fortune',icon:GITHUB_URL+'assets/interface/lady_luck_store.webp',desc:'Навсегда добавляет песню в книгу. Даёт союзнику законный переброс атаки или лечения.'},
        rusty_sword: { name: "Ржавый Меч", type: "gear", slot: "mainhand", classes: ['warrior','priest'], equipmentKind: 'weapon', cost: 6, isLoot: true, icon: GITHUB_URL + "assets/gear/warrior/mainhand/rusty_sword.webp", stats: {}, atk: 1, def: 0, desc: "+1 Шанс Атаки" },
        rusty_axe: { name: "Ржавый Топор", type: "gear", slot: "mainhand", classes: ['warrior','priest'], equipmentKind: 'weapon', cost: 6, isLoot: true, icon: GITHUB_URL + "assets/gear/warrior/mainhand/rusty_axe.webp", stats: {}, atk: 1, def: 0, desc: "+1 Шанс Атаки" },
        rusty_double_hands_axe: { name: "Ржавый Двуручный Топор", type: "gear", slot: "mainhand", isTwoHanded: true, classes: ['warrior'], equipmentKind: 'weapon', cost: 11, isLoot: true, icon: GITHUB_URL + "assets/gear/warrior/mainhand/rusty_double_hands_axe.webp", stats: {str: 1}, atk: 1, def: 0, desc: "+1 Атака, +1 Сила (2-Руч)" },
        faceted_club: { name: "Череполом", type: "gear", slot: "mainhand", isTwoHanded: true,
            classes: ['warrior'], equipmentKind: 'weapon', cost: 0, isLoot: true, dropsFrom: 'bandit_leader',
            rarity: 'uncommon', stunChance: 10, icon: GITHUB_URL + "assets/gear/warrior/mainhand/faceted_club.webp",
            stats: {str: 1}, atk: 1, def: 0, desc: "Этой двуручной дубинкой Главарь бандитов оглушал своих противников." },
        rusty_dagger: { name: "Ржавый Кинжал", type: "gear", slot: "mainhand", classes: ['archer'], equipmentKind: 'dagger', cost: 6, isLoot: true, icon: GITHUB_URL + "assets/gear/archer/mainhand/rusty_dagger.webp", stats: {}, atk: 1, def: 0, desc: "+1 Шанс Атаки" },
        short_bow: { name: "Короткий Лук", type: "gear", slot: "mainhand", classes: ['archer'], equipmentKind: 'bow', cost: 8, isLoot: true, isTwoHanded: true, icon: GITHUB_URL + "assets/gear/archer/mainhand/short_bow.webp", stats: {init: 1}, atk: 1, def: 0, desc: "+1 к броску атаки, +1 Инициатива (2-Руч)" },
        long_bow: { name: "Длинный Лук", type: "gear", slot: "mainhand", classes: ['archer'], equipmentKind: 'bow', cost: 12, isLoot: true, isTwoHanded: true, icon: GITHUB_URL + "assets/gear/archer/mainhand/long_bow.webp", stats: {agi: 1}, atk: 1, def: 0, desc: "+1 к броску атаки, +1 Ловкость (2-Руч)" },
        stick_staff: { name: "Посох из Палки", type: "gear", slot: "mainhand", classes: ['mage'], equipmentKind: 'staff', cost: 11, isLoot: true, isTwoHanded: true, icon: GITHUB_URL + "assets/gear/mage/mainhand/stick_staff.webp", stats: {int: 1}, atk: 1, def: 0, desc: "+1 Атака, +1 Инт (2-Руч)" },
        ambrosia_wand: { name: "Палочка (Амброзия)", type: "gear", slot: "mainhand", classes: ['mage','priest'], equipmentKind: 'wand', cost: 6, isLoot: true, icon: GITHUB_URL + "assets/gear/mage/mainhand/ambrosia_wand.webp", stats: {}, atk: 1, def: 0, desc: "+1 Шанс Атаки" },
        wooden_shield: { name: "Деревянный Щит", type: "gear", slot: "offhand", classes: ['warrior','priest'], equipmentKind: 'shield', cost: 5, isLoot: true, icon: GITHUB_URL + "assets/gear/offhand/wooden_shield.webp", stats: {}, atk: 0, def: 1, desc: "+1 Шанс Защиты" },
        dried_frog: { name: "Сушеная Лягушка", type: "gear", slot: "offhand", classes: ['mage','priest'], equipmentKind: 'focus', cost: 6, isLoot: true, icon: GITHUB_URL + "assets/gear/offhand/dried_frog.webp", stats: {int: 1}, atk: 0, def: 0, desc: "+1 Интеллект" },
        rusty_dagger_off: { name: "Кинжал (Левый)", type: "gear", slot: "offhand", classes: ['archer'], equipmentKind: 'dagger', cost: 6, isLoot: true, icon: GITHUB_URL + "assets/gear/archer/mainhand/rusty_dagger_off.webp", stats: {}, atk: 1, def: 0, desc: "+1 Атаки (Dual)" },
        rusty_helmet: { name: "Ржавый Шлем", type: "gear", slot: "head", classes: ['warrior'], cost: 6, isLoot: true, icon: GITHUB_URL + "assets/gear/warrior/head/rusty_helmet.webp", stats: {str: 1}, atk: 0, def: 0, desc: "+1 Сила" },
        leather_hood: { name: "Кож. Капюшон", type: "gear", slot: "head", classes: ['archer'], cost: 6, isLoot: true, icon: GITHUB_URL + "assets/gear/archer/head/leather_hood.webp", stats: {agi: 1}, atk: 0, def: 0, desc: "+1 Ловкость" },
        linen_hat: { name: "Льняная Шляпа", type: "gear", slot: "head", classes: ['mage','priest'], cost: 6, isLoot: true, icon: GITHUB_URL + "assets/gear/mage/head/linen_hat.webp", stats: {int: 1}, atk: 0, def: 0, desc: "+1 Интеллект" },
        chainmail: { name: "Ржавый Латный Доспех", type: "gear", slot: "chest", classes: ['warrior'], cost: 10, isLoot: true, icon: GITHUB_URL + "assets/gear/warrior/chest/rusty_plate_armor_man.webp", icons: { male: GITHUB_URL + "assets/gear/warrior/chest/rusty_plate_armor_man.webp", female: GITHUB_URL + "assets/gear/warrior/chest/rusty_plate_armor_chainmail_woman.webp" }, stats: {str: 2}, atk: 0, def: 0, desc: "+2 Сила" },
        leather_jacket: { name: "Кожанка", type: "gear", slot: "chest", classes: ['archer'], cost: 10, isLoot: true, icon: GITHUB_URL + "assets/gear/archer/chest/leather_jacket.webp", stats: {agi: 2}, atk: 0, def: 0, desc: "+2 Ловкость" },
        old_robe: { name: "Старая Роба", type: "gear", slot: "chest", classes: ['mage','priest'], cost: 10, isLoot: true, icon: GITHUB_URL + "assets/gear/mage/chest/old_robe.webp", stats: {int: 2}, atk: 0, def: 0, desc: "+2 Интеллект" },
        iron_boots: { name: "Железные Сапоги", type: "gear", slot: "feet", classes: ['warrior'], cost: 6, isLoot: true, icon: GITHUB_URL + "assets/gear/warrior/feet/iron_boots.webp", stats: {str: 1}, atk: 0, def: 0, desc: "+1 Сила" },
        leather_boots: { name: "Легкие Сапоги", type: "gear", slot: "feet", classes: ['archer'], cost: 6, isLoot: true, icon: GITHUB_URL + "assets/gear/archer/feet/leather_boots.webp", stats: {agi: 1}, atk: 0, def: 0, desc: "+1 Ловкость" },
        worn_shoes: { name: "Понош. Туфли", type: "gear", slot: "feet", classes: ['mage','priest'], cost: 6, isLoot: true, icon: GITHUB_URL + "assets/gear/mage/feet/worn_shoes.webp", stats: {int: 1}, atk: 0, def: 0, desc: "+1 Интеллект" },
        /* Огненный шар: ключ scroll_fire сохранён для уже купленных томов.
           Огненная и ледяная стрелы доступны отдельно в книге фокусов. */
        scroll_fire: { name: "Том: Огненный Шар", type: "gear", subtype: "attack", slot: "magic", classes: ['mage'], cost: 25, manaCost: 17, spellIntPercent: 50, damageType: 'fire', burns: true, burnTurns: 2,  icon: GITHUB_URL + "assets/gear/spells/fireball.webp", stats: {}, atk: 0, def: 0, desc: "Огненный урон ИНТ + 50% ИНТ (17 MP). Горение: по 10% фактически нанесённого урона, округление вверх, в начале двух следующих собственных ходов врага" },
        scroll_aggro: { name: "Свиток: Агр", type: "gear", subtype: "utility", slot: "magic", classes: ['warrior'], cost: 25, manaCost: 5, icon: GITHUB_URL + "assets/gear/spells/aggro.webp", stats: {}, atk: 0, def: 0, desc: "Агр Врагов (5 ярости)" },
        dead_bards_lute: { name: "Лютня Мёртвого Барда", type: "gear", equipmentKind: "instrument", slot: "mainhand", classes: ['bard'], cost: 5, isTwoHanded: true, icon: GITHUB_URL + "assets/gear/bard/mainhand/dead_bards_lute.webp", stats: {}, atk: 1, def: 0, desc: "Инструмент конечно гавно, но звуки издаёт. Барду без инструмента воевать нечем" },
        daddy_old_lute: { name: "Папочкина Старая Лютня", type: "gear", equipmentKind: "instrument", slot: "mainhand", classes: ['bard'], cost: 0, isLoot: true, /* ИМЕННОЙ ДРОП: падает ТОЛЬКО с главаря. Без этого поля лютня проходила в общий пул и могла выпасть с крысы в первом же бою — а по сюжету её отобрали разбойники. */ dropsFrom: "bandit_leader", isTwoHanded: true, icon: GITHUB_URL + "assets/gear/bard/mainhand/daddy_old_lute.webp", stats: {cha: 1}, atk: 1, def: 0, desc: "Отобрана разбойниками в начале пути. Возвращается с их главаря" },
        someone_hat: { name: "Чья-то Шляпа", type: "gear", slot: "head", classes: ['bard'], cost: 6, icon: GITHUB_URL + "assets/gear/bard/head/someone_hat.webp", stats: {cha: 1}, atk: 0, def: 0, desc: "+1 Харизма" },
        old_gypsy_shirt: { name: "Старая Цыганская Рубаха", type: "gear", slot: "chest", classes: ['bard'], cost: 10, icon: GITHUB_URL + "assets/gear/bard/chest/old_gypsy_shirt.webp", stats: {cha: 2}, atk: 0, def: 0, desc: "+2 Харизма" },
        favorite_belt: { name: "Любимый Пояс", type: "gear", slot: "belt", classes: ['bard'], cost: 6, isLoot: true, icon: GITHUB_URL + "assets/gear/bard/belt/favorite_belt.webp", stats: {cha: 1}, atk: 0, def: 0, desc: "+1 Харизма" },
        grandmother_bracers: { name: "Бабушкины Наручи", type: "gear", slot: "gloves", classes: ['bard'], cost: 5, isLoot: true, icon: GITHUB_URL + "assets/gear/bard/gloves/grandmother_bracers.webp", stats: {cha: 1}, atk: 0, def: 0, desc: "+1 харизма" },
        pawnshop_winklepickers: { name: "Ломбардные Остроносы", type: "gear", slot: "feet", classes: ['bard'], cost: 6, isLoot: true, icon: GITHUB_URL + "assets/gear/bard/feet/pawnshop_winklepickers.webp", stats: {cha: 1}, atk: 0, def: 0, desc: "+1 Харизма" },
        leather_belt: { name: "Кожаный Пояс", type: "gear", slot: "belt", classes: ['archer'], cost: 6, isLoot: true, icon: GITHUB_URL + "assets/gear/archer/belt/leather_belt.webp", stats: {agi: 1}, atk: 0, def: 0, desc: "+1 Ловкость" },
        leather_gloves: { name: "Кожаные Перчатки", type: "gear", slot: "gloves", classes: ['archer'], cost: 5, isLoot: true, icon: GITHUB_URL + "assets/gear/archer/gloves/leather_gloves.webp", stats: {agi: 1}, atk: 0, def: 0, desc: "+1 Ловкость" },
        iron_belt: { name: "Железный Пояс", type: "gear", slot: "belt", classes: ['warrior'], cost: 6, isLoot: true, icon: GITHUB_URL + "assets/gear/warrior/belt/iron_belt.webp", stats: {str: 1}, atk: 0, def: 0, desc: "+1 Сила" },
        old_plated_gloves: { name: "Старые Латные Перчатки", type: "gear", slot: "gloves", classes: ['warrior'], cost: 5, isLoot: true, icon: GITHUB_URL + "assets/gear/warrior/gloves/old_plated_gloves.webp", stats: {str: 1}, atk: 0, def: 0, desc: "+1 Сила" },
        old_belt: { name: "Ветхий Пояс", type: "gear", slot: "belt", classes: ['mage','priest'], cost: 6, isLoot: true, icon: GITHUB_URL + "assets/gear/mage/belt/old_belt.webp", stats: {int: 1}, atk: 0, def: 0, desc: "+1 Интеллект" },
        old_gloves: { name: "Ветхие Перчатки", type: "gear", slot: "gloves", classes: ['mage','priest'], cost: 5, isLoot: true, icon: GITHUB_URL + "assets/gear/mage/gloves/old_gloves.webp", stats: {int: 1}, atk: 0, def: 0, desc: "+1 Интеллект" },
        book_heal: { name: "Царский подхил", type: "gear", subtype: "heal", slot: "magic", classes: ['priest'], cost: 25, manaCost: 12, icon: GITHUB_URL + "assets/gear/spells/royal_top_up.webp", stats: {}, atk: 0, def: 0, healPct: 50, holy: true, effectId: "royal_heal", desc: "Многоразовый свиток. Лечит 50% максимального HP живой цели (12 MP), главное действие и бросок. Веры не даёт" },
        /* ВОСКРЕШЕНИЕ ЗА ВЕРУ (решение автора 29.09.2026): 25/50/75/100% HP за
           столько же Веры, маны не стоит, раз в день. Правило — в движке. */
        book_revive: { name: "Воскрешение", type: "gear", subtype: "revive", slot: "magic", classes: ['priest'], cost: 0, manaCost: 0, icon: GITHUB_URL + "assets/gear/spells/resurection.webp", stats: {}, atk: 0, def: 0, desc: "Поднять павшего с 25/50/75/100% HP за столько же Веры. Раз в день" },
        /* ФОКУСЫ МАГА — мелкие дешёвые заклинания из КНИГИ ФОКУСОВ (решение
           автора 29.09.2026). В слоты не надеваются (slot: 'cantrip'): маг
           берёт их из книги, как жрец молитвы. level — с какого уровня фокус
           в книге. Аркана за фокус меньше, чем за заклинание (движок). */
        trick_spark: { name: "Огненная Стрела", type: "gear", subtype: "attack", slot: "cantrip", cantrip: true, level: 1, classes: ['mage'], cost: 0, manaCost: 5, spellIntPercent: 15, damageType: 'fire', burns: true, burnTurns: 1, icon: GITHUB_URL + "assets/gear/spells/fireball.webp", stats: {}, atk: 0, def: 0, desc: "Фокус: огненный урон ИНТ + 15% ИНТ (5 MP). Поджог: 10% фактически нанесённого урона, округление вверх, в начале следующего собственного хода врага" },
        trick_icebolt: { name: "Ледяная Стрела", type: "gear", subtype: "attack", slot: "cantrip", cantrip: true, level: 1, classes: ['mage'], cost: 0, manaCost: 5, spellIntPercent: 10, freezes: true, icon: GITHUB_URL + "assets/gear/spells/icebolt.webp", stats: {}, atk: 0, def: 0, desc: "Фокус: урон ИНТ + 10% ИНТ (5 MP). Приморозка на 1 собственный ход врага: движение недоступно, атаки рядом и стрельба доступны; огонь снимает эффект" },
        hunting_knife: { name: "Охотничий Нож", type: "gear", slot: "offhand", classes: ['all'], cost: 3, icon: GITHUB_URL + "assets/icons/hunt_knife_icon.png", stats: {}, atk: 0, def: 0, desc: "Позволяет срезать ценные трофеи с особых врагов. Их можно выгодно продать. Для разделки достаточно держать нож в сумке. В паре с кинжалом он служит оружием разбойника." },
        /* ФАКЕЛ СВЕТИТ. Признак isLight искали все трое — клиент, дашборд и
           симулятор, — а в базе его не было ни у одного предмета. Описание
           обещало «+2 атаки в темноте», движок это правило умел, но включить
           его было нечем: игрок покупал факел и не получал ничего. */
        /* ЛЕВАЯ РУКА ОТКРЫТА ВСЕМ, КРОМЕ ЩИТА.

           Правило автора: кинжал, факел и магическую мелочь может взять
           любой герой — надо оно ему или нет, дело его. А щит тяжёлый, и
           носят его только воин с жрецом.

           Кинжал (Левый) и Лягушка раньше стояли по классам и были
           единственными запертыми. Открывать их безопасно: разбойником
           чужой класс от этого не станет — isRogue прямо требует лучника,
           это правило в движке, а не в списке предметов.

           Правая рука остаётся классовой: там оружие, и оно у каждого своё. */
        torch: { name: "Факел", type: "gear", slot: "offhand", classes: ['all'], cost: 2, isLight: true, icon: GITHUB_URL + "assets/gear/offhand/torch.webp", stats: {}, atk: 0, def: 0, desc: "+2 Атаки в темноте" },
        trap: { name: "Капкан", type: "quest", classes: ['all'], cost: 2, icon: "assets/icons/trap_icon.png", stats: {}, atk: 0, def: 0, desc: "Только невидимый разбойник. Выбери клетку на поле. После установки ты уйдёшь в тумане на три клетки влево и по возможности на одну вниз. Тратится дополнительное действие. Враг не сможет двигаться один ход, но сможет атаковать с места." },
        rope: { name: "Веревка", type: "quest", classes: ['all'], cost: 2, icon: GITHUB_URL + "assets/icons/rope_icon.png", stats: {}, atk: 0, def: 0, desc: "Спуск в ямы" },
        crowbar: { name: "Лом", type: "quest", classes: ['all'], cost: 2, icon: GITHUB_URL + "assets/items/crowbar.png", stats: {}, atk: 0, def: 0, desc: "Взлом" },
        ship_ticket: { name: "Билет на Корабль", type: "quest", classes: ['all'], cost: 20, icon: GITHUB_URL + "assets/items/ticket.png", stats: {}, atk: 0, def: 0, desc: "Пропуск в Акт 2" },
        potion_hp: { name: "Зелье Жизни", type: "consumable", classes: ['all'], cost: 4, isLoot: true, effect: "heal", val: 10, icon: GITHUB_URL + "assets/gear/poison/small_health.webp", stats: {}, atk: 0, def: 0, desc: "Восст. 10 HP" },
        potion_mp: { name: "Зелье Маны", type: "consumable", classes: ['all'], cost: 4, isLoot: true, effect: "mana", val: 10, icon: GITHUB_URL + "assets/gear/poison/small_mana.webp", stats: {}, atk: 0, def: 0, desc: "Восст. 10 MP" },
        dragon_egg_tincture: { name: "Настойка из яиц Дракона", type: "consumable", classes: ['all'], cost: 3, isLoot: true, effect: "booze", mood: 5, drunkSteps: 1, icon: GITHUB_URL + "assets/icons/dragon_egg_liqueu.png", stats: {}, atk: 0, def: 0, desc: "С запахом настоящих яиц. +20% опьянения, +5 Настроения барду" },
        rat_tail: { name: "Хвост Пацюка", type: "quest", classes: ['all'], cost: 10, isLoot: true, icon: GITHUB_URL + "assets/icons/rat_tail_icon.png", stats: {}, atk: 0, def: 0, desc: "Трофей · 10 рубасов. По 5 добытчику и в общак." },
        rat_tail_perfect: { name: "Хвост (ИДЕАЛ)", type: "quest", classes: ['all'], cost: 10, isLoot: true, icon: GITHUB_URL + "assets/icons/rat_tail_icon.png", stats: {}, atk: 0, def: 0, desc: "Трофей · 10 рубасов. По 5 добытчику и в общак." },
        wolf_ear: { name: "Ухо Лютоволка", type: "quest", classes: ['all'], cost: 14, isLoot: true, icon: GITHUB_URL + "assets/icons/wolf_ear_icon.png", stats: {}, atk: 0, def: 0, desc: "Трофей · 14 рубасов. По 7 добытчику и в общак." },
        wolf_ear_perfect: { name: "Ухо (ИДЕАЛ)", type: "quest", classes: ['all'], cost: 14, isLoot: true, icon: GITHUB_URL + "assets/icons/wolf_ear_icon.png", stats: {}, atk: 0, def: 0, desc: "Трофей · 14 рубасов. По 7 добытчику и в общак." },
        wolf_head: {name:'Голова обычного волка',type:'quest',classes:['all'],cost:0,isLoot:false,icon:GITHUB_URL+'assets/icons/wolf_icon.png',stats:{},atk:0,def:0,desc:'Доказательство победы над стаей для стражи.'},
        rubber_ball: { name: "Резиновый Мяч", type: "quest", classes: ['all'], cost: 0, isLoot: true, icon: GITHUB_URL + "assets/icons/spook_ball.png", stats: {}, atk: 0, def: 0, desc: "Игрушка Мистера Спука" },
        copper_ring_atk: { name: "Медное Кольцо", type: "gear", slot: "ring", classes: ['all'], cost: 25, isLoot: true, icon: GITHUB_URL + "assets/gear/rings/copper_ring.webp", stats: {}, atk: 1, def: 0, desc: "+1 Шанс Атаки" },
        copper_amulet_def: { name: "Медное Ожерелье", type: "gear", slot: "amulet", classes: ['all'], cost: 25, isLoot: true, icon: GITHUB_URL + "assets/gear/neck/copper_amulet.webp", stats: {critChance: 1}, atk: 0, def: 0, desc: "-1 к порогу крита" },
        green_ring_agi: { name: "Кольцо Зеленый Глаз", type: "gear", slot: "ring", classes: ['all'], cost: 25, isLoot: true, icon: GITHUB_URL + "assets/gear/rings/green_ring_agi.webp", stats: {agi: 1}, atk: 0, def: 0, desc: "+1 Ловкость" },
        blue_amulet_int: { name: "Амулет Синяя Слеза", type: "gear", slot: "amulet", classes: ['all'], cost: 25, isLoot: true, icon: GITHUB_URL + "assets/gear/neck/blue_amulet_int.webp", stats: {critPower: 0.15}, atk: 0, def: 0, desc: "+0.15 к силе крита" },
        knuckle_ring: { name: "Перстень-Кастет", type: "gear", slot: "ring", classes: ['all'], cost: 25, isLoot: true, icon: GITHUB_URL + "assets/gear/rings/knuckle_ring.webp", stats: {str: 1}, atk: 0, def: 0, desc: "+1 Сила" },
        purple_amulet: { name: "Фиолетовый Кулон", type: "gear", slot: "amulet", classes: ['all'], cost: 25, isLoot: true, icon: GITHUB_URL + "assets/gear/neck/purple_amulet.webp", stats: {init: 1}, atk: 0, def: 0, desc: "+1 Инициатива" },
        rock: { name: "Камень", type: "junk", classes: [], cost: 0, icon: GITHUB_URL + "assets/items/rock.png", stats: {}, atk: 0, def: 0, desc: "Бесполезно" },
        provision: { name: "Припасы", type: "consumable", classes: ['all'], cost: 4, isLoot: true, effect: "provision", icon: GITHUB_URL + "assets/icons/supplies.png", stats: {}, atk: 0, def: 0, desc: "Порция еды на привал" },
        relic_spook: { name: "Мистер Спук", type: "gear", slot: "relic", classes: ['all'], cost: 0, cooldownDays: 7, companion: 'spook', icon: GITHUB_URL + "assets/gear/relic/relic_spook.webp", stats: {}, atk: 0, def: 0, desc: "Зовёт Спука на один бой. Перезарядка 7 игровых дней. Выдаёт ведущий" }
    };

// Both source PNGs retain their transparent canvas. Grip and string anchors
// are normalized, so native raster resolution cannot change equipment size.
for (const [key, canvas, anchors] of [
    ['short_bow', {width:465,height:1024}, {grip:[.646,.475],tip:[.374,.062],bowBottom:[.376,.935],rest:[.366,.475]}],
    ['long_bow', {width:845,height:1860}, {grip:[.650,.487],tip:[.396,.059],bowBottom:[.396,.951],rest:[.386,.487]}]
]) {
    window.masterItemsDB[key].assetProfile = {key,kind:'bow',template:'bow',twoHanded:true,
        image:window.masterItemsDB[key].icon,canvas,anchors,fitToStockGrip:true,hasString:true,
        stringClip:[[.445,.1],[.447,.9],[1,.9],[1,.1]],labPivot:anchors.grip};
}

window.masterItemsDB.faceted_club.assetProfile = {
    key:'faceted_club',kind:'mace',template:'axe_double',twoHanded:true,fitToStockGrip:true,
    image:window.masterItemsDB.faceted_club.icon,canvas:{width:682,height:2048},
    anchors:{grip:[.50,.82],tip:[.50,.03]},labPivot:[.50,.82]
};
