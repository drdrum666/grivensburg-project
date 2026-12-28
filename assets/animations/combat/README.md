# Боевые модели и анимации

Игра рассчитывает действия, маршрут и урон. Здесь хранятся модели, кадры и привязки для отрисовки.

| Ресурс | Путь от корня проекта |
| --- | --- |
| Стойка героя | `assets/heroes/combat/drow/<ключ героя>.webp` |
| Приём дроу | `assets/animations/combat/heroes/drow/<класс>/<приём>/` |
| Стойка противника в HD | `assets/enemies/combat/<имя>.webp` |
| Движения и текстуры Enemy Motion v9 | `assets/animations/combat/enemies/v9/<768px или 512px>/<actor>.js` |
| Проигрыватель противников | `baza/hf46/atlas.js` |

## Герои

Классы дроу — `warrior`, `mage`, `priest`, `archer`, `rogue`, `bard`. Файл `actions.json` в каталоге класса связывает команды игры с приёмами. Пути отсчитываются от соответствующего JSON с учётом регистра. У воина обычный удар находится в [attack](heroes/drow/warrior/attack/), «Вихрь» — в [spin](heroes/drow/warrior/spin/). У барда [атака](heroes/drow/bard/attack/) использует трек `song`, [песня](heroes/drow/bard/song/) использует `riff`.

В каждом `motion.json` с `kind: track` указаны треки для вариантов класса. Шаг составляет 1/24 секунды. Строка содержит номер кадра, имя позы, X, Y, высоту и направление. Строка из одного числа скрывает актёра. Файлы поз указаны в `textures`, опорные точки в `sk` и `hands`, длительность и моменты событий в `spec`.

## Противники

В [каталоге](manifest.json) ключи `enemies` совпадают с именами [моделей](../../enemies/combat/manifest.json). Поле `actor` задаёт регистр имени в атласе. Каталог содержит 106 движений в двух разрешениях. По умолчанию выбран HD 768. Ведущий может включить 512. В каждой версии совпадают частота 24 кадра в секунду, события и привязки к игровой шкале.

| Имя модели | actor |
| --- | --- |
| fat_rat | rat |
| rat_king | ratKing |
| wolf | wolf |
| alfa_wolf | direwolf |
| bandit | bandit |
| bandit_archer | bowman |
| bandit_boss | chief |

Стойки в `assets/enemies/combat` повторяют оригинальные файлы `idle.webp` в 768. В масштабе 1200 единиц на рост воина высота Короля крыс равна 1440 без короны. Для отрисовки используйте `GB46Atlas.draw` от точки опоры на земле. В исходнике противник смотрит влево. Сторону выбирает поле для всей последовательности, включая смерть.

## Чтение данных

В браузере через HTTP импортируйте [resources.mjs](resources.mjs). Открытие каталога не запускает игру. Первый вызов `enemy` загружает проигрыватель и набор поз выбранного противника.

```js
import {resources} from './resources.mjs'
const combat = await resources()
const attack = await combat.hero('warrior_male_drow_base_1', 'attack')
const bite = await combat.enemy('wolf', 'attack')
const drop = await combat.enemy('alfa_wolf', 'drop_ball', {byMove: true})
const death = await combat.enemy('bandit', 'death', {tier: 512})
```

У героя `byTrack: true` обращается к треку. У врага `clip.frames` содержит развёрнутые кадры, `clip.events` — события с отсчётом от нуля. Команда `attack_miss` означает промах атакующего, а `miss` — уход цели от удара. При `byMove: true` имя `miss` соответствует промаху атакующего. Смена `tier` меняет активное разрешение общего атласа. Перед отрисовкой нескольких персонажей одного боя подготовьте их в одном разрешении.

[Общие материалы](shared/) содержат звук, эффекты, снаряжение, портреты и [исходники визуализации](shared/hf45/README.md).
