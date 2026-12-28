// ═══════════════════════════════════════════════════════════
// БАЗА ДАННЫХ: ВРАГИ
// ═══════════════════════════════════════════════════════════
// Подключается дашбордом через <script> ДО основного кода.
// Использует глобальный GITHUB_URL (объявлен в baza/assets.js — подключать после него).
// Каждый враг: id: { name, hp, maxHP, atk, init, human, img, icon }
// potionHeal — сколько HP лечит зелье этого врага (число задаёт автор в
//   редакторе баланса). Нет числа — зелье не лечит. Сколько зелий у врага в
//   бою — поле potions у сложности сцены в data-chapters.js.
// ═══════════════════════════════════════════════════════════
// БАЛАНС (пересчёт под партию 4): HP и атаки боссов снижены,
// чтобы Глава 1 была проходимой. Сложность регулируется
// составом врагов в data-chapters.js (easy/normal/hard).
//   Крыса        12->11
//   Король крыс   38->34, atk 5->4
//   Волк          18->16
//   Лютоволк      50->42, atk 6->5
//   Бандит        28->22
//   Лучник        20->17, atk 5->4
//   Главарь       76->55, atk 7->5
// ═══════════════════════════════════════════════════════════

    window.enemiesDB = {
        fat_rat: { name: "Нажористый Пацюк", hp: 11, maxHP: 11, atk: 3, init: 0, human: false, img: GITHUB_URL + "assets/enemies/combat/fat_rat.webp", icon: GITHUB_URL + "assets/icons/fat_rat_icon.png" },
        rat_king: { name: "Царский Пацюк", hp: 34, maxHP: 34, atk: 4, init: 1, human: false, isUnique: true, img: GITHUB_URL + "assets/enemies/combat/rat_king.webp", icon: GITHUB_URL + "assets/icons/rat_king_icon.png" },
        wild_wolf: { name: "Дикий Волк", hp: 16, maxHP: 16, atk: 4, init: 1, human: false, img: GITHUB_URL + "assets/enemies/combat/wolf.webp", icon: GITHUB_URL + "assets/icons/wolf_icon.png" },
        direwolf: { name: "Лютоволк", hp: 42, maxHP: 42, atk: 5, init: 3, human: false, isUnique: true, img: GITHUB_URL + "assets/enemies/combat/alfa_wolf.webp", icon: GITHUB_URL + "assets/icons/alfawolf_icon.png" },
        bandit: { name: "Бандит", hp: 22, maxHP: 22, atk: 4, init: 1, human: true, img: GITHUB_URL + "assets/enemies/combat/bandit.webp", icon: GITHUB_URL + "assets/icons/bandit_icon.png" },
        bandit_archer: { name: "Лучник Бандитов", hp: 17, maxHP: 17, atk: 4, init: 1, human: true, isRanged: true, img: GITHUB_URL + "assets/enemies/combat/bandit_archer.webp", icon: GITHUB_URL + "assets/icons/archer_bandit_icon.png" },
        bandit_leader: { name: "Главарь", hp: 55, maxHP: 55, atk: 5, init: 3, human: true, isUnique: true, img: GITHUB_URL + "assets/enemies/combat/bandit_boss.webp", icon: GITHUB_URL + "assets/icons/bossbandit_icon.png" }
    };

    /* ═══════════════════════════════════════════════════════════════════
       СПОСОБНОСТИ ВРАГОВ — для брифинга Ведущего.

       Правила живут в combat-rules.js, здесь только ОПИСАНИЕ: что, когда
       и как выглядит. Дашборд показывает это при выборе боевой сцены,
       чтобы мастер знал, чего ждать, и сам решал, говорить игрокам или нет.
       ═══════════════════════════════════════════════════════════════════ */
    window.enemySkillsDB = {
        wild_wolf: [{
            name: 'Мораль стаи', icon: GITHUB_URL + 'assets/icons/wolf_icon.png',
            when: 'после гибели вожака либо когда остался последним врагом',
            what: 'Каждый обычный волк проверяет 50% побега. Оставшиеся повторяют проверку в каждом новом раунде.',
            note: 'Без погибшего вожака проверяет только последний обычный волк. Переброс инициативы и переподключение не дают дополнительную попытку. Контроль, запрещающий движение, откладывает проверку до возможности двигаться.'
        }],
        /* Правила боссов — в общем движке; устрашение требует отдельного воя. */
        bandit_leader: [{
            name:'Удар по голове',icon:GITHUB_URL+'assets/gear/spells/stun.webp',
            when:'15% при попадании с полным или половинным уроном',
            what:'Оглушён: цель пропускает следующий собственный ход и не бросает защиту.',
            note:'Урон не снимает оглушение. Полный блок, парирование и уклонение предотвращают оглушение; промах не накладывает эффект.'
        }, {
            name: 'Гигант',
            icon: GITHUB_URL + 'assets/icons/bossbandit_icon.png',
            when: 'весь бой, пока главарь жив',
            what: 'Всем героям −1 к атаке и −1 к защите.',
            note: 'Дрожь берёт при виде такого гиганта. Это дебафф игроков, а не усиление главаря; отдельного хода не тратит.'
        }, {
            name: 'Клич главаря',
            icon: GITHUB_URL + 'assets/gear/spells/banditos_fury.webp',
            when: 'с 5-го раунда, один раз за бой',
            what: 'Всем живым врагам на поле, включая себя: +2 к броску атаки и защиты на 2 их хода.',
            note: 'Мёртвый главарь не кричит — успеете снять его раньше, клича не будет.'
        }],
        direwolf: [{
            name: 'Глубокая рана', icon: GITHUB_URL + 'assets/gear/spells/deep_wound.webp',
            when: '10% после попадания с положительным итоговым уроном',
            what: '1 HP в начале трёх следующих собственных ходов героя.',
            note: 'Повторный успех обновляет срок до трёх ходов, урон не складывается. Снимается магическим лечением HP, лечебным зельем или концом боя; Второе дыхание сохраняет рану.'
        }, {
            name: 'Аура устрашения',
            icon: GITHUB_URL + 'assets/icons/alfawolf_icon.png',
            when: 'предупреждение вместе с атакой на 1-м собственном ходу; устрашение на 2-м, один раз за бой вместо атаки',
            what: 'Героям −1 к броскам атаки и защиты. Обычным волкам +1 к броску атаки.',
            note: 'До смерти источника или конца боя. Оглушение и дезориентация вожака подавляют ауру. Бодрящий фон защищает только героев. Обморожение не подавляет ауру. Запрещающий действие контроль откладывает вой до разрешённого хода.'
        }],
        rat_king: [{
            name: 'Гнойная рана', icon: GITHUB_URL + 'assets/gear/spells/infected_wound.webp',
            when: '15% после попадания с положительным итоговым уроном; не чаще одного заражения на героя за бой',
            what: 'По 1 HP в начале пяти следующих собственных ходов. В конце — проверка болезни: воин 25%, остальные 50%.',
            note: 'Конец боя отменяет оставшиеся тики и сразу проверяет болезнь. Болезнь: −10% максимума HP на три игровых дня; обычный хил не снимает заражение или болезнь. Воскрешение очищает их без проверки болезни.'
        }, {
            name: 'Король',
            icon: GITHUB_URL + 'assets/icons/rat_king_icon.png',
            when: 'весь бой, пока жив',
            what: 'Царскому Пацюку +1 к броску атаки.',
            note: 'Постоянная аура, отдельного хода не тратит.'
        }]
    };

    /* Способности врага для брифинга. Нет — пустой список, а не падение. */
    window.enemySkills = function (key) {
        return (window.enemySkillsDB && window.enemySkillsDB[key]) || [];
    };
