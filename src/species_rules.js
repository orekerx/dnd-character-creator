// Структурированные особенности видов (D&D 2024, тексты next.dnd.su). Источник каждой цифры — текст особенности.
// Подключается после engine.js. Здесь только данные + функция слияния вида с разновидностью (speciesRulesMerged).
//
// Соглашения:
//  - sizes — id размеров как в data (`M`, `S`);
//  - speed — итоговая Скорость ходьбы (с учётом особенностей, повышающих её безусловно);
//  - speeds — только безусловные скорости; если скорость «равна вашей Скорости», её id есть в speedsEqualWalk
//    (движок должен пересчитать её от итоговой Скорости персонажа);
//  - resist — постоянные сопротивления; condResist — только при условии (никогда не дублируются в resist);
//    сопротивление от выбора (драконорождённый, возрождённый) — в options выбора (поле resist);
//  - lv — уровень персонажа, с которого действует;
//  - uses: "pb" = Бонус владения; rest — когда восстанавливается;
//  - spells[].free — бесплатное сотворение без ячейки (null — заговор или нет бесплатного использования);
//  - choices — ключи и id опций совместимы с сохранёнными персонажами (старый парсер speciesChoiceSpecs);
//    новые ключи: reborn.resist, shifter.ancestry; группа oneOf — выбрать ровно один из ключей группы.
//  - variants[id] — дополняют базу: скаляры заменяются, массивы дописываются, объекты (speeds, profs) сливаются.
const SPECIES_RULES = {
  aasimar: {
    type: "Гуманоид", sizes: ["M", "S"], speed: 30, speeds: { climb: null, fly: null, swim: null },
    darkvision: 60, senses: [],
    resist: [
      { type: "Некротическая энергия", lv: 1, trait: "Небесное сопротивление" },
      { type: "Излучение", lv: 1, trait: "Небесное сопротивление" },
    ],
    condResist: [], condImm: [], adv: [],
    profs: { skills: [], tools: [], weapons: [], armor: [] }, hpPerLevel: 0,
    spells: [{ id: 10561, name: "Свет", lv: 1, free: null, always: true, note: "заговор" }],
    spellAbility: "cha",
    traits: [
      { name: "Исцеляющие руки", lv: 1, action: "Действие", dur: null, uses: "1", rest: "Долгий отдых", cond: null, effect: "Действие Магия, касание: существо восстанавливает хиты = сумме ПБ×к4", scale: "число к4 = Бонус владения" },
      { name: "Несущий свет", lv: 1, action: null, dur: null, uses: null, rest: null, cond: null, effect: "Заговор Свет, характеристика — Харизма", scale: null },
      { name: "Небесное откровение", lv: 3, action: "Бонусное действие", dur: "1 минута", uses: "1", rest: "Долгий отдых", cond: null, effect: "Преобразование (вариант выбирается при каждом использовании); раз в ход доп. урон атакой или заклинанием = ПБ (Некротический для Савана смерти, Излучение для Небесных крыльев и Сияющей души)", scale: "доп. урон = Бонус владения" },
      { name: "Небесные крылья", lv: 3, action: null, dur: "1 минута", uses: null, rest: null, cond: "пока действует Небесное откровение (вариант Небесные крылья)", effect: "Скорость полёта = вашей Скорости", scale: null },
      { name: "Сияющая душа", lv: 3, action: null, dur: "1 минута", uses: null, rest: null, cond: "пока действует Небесное откровение (вариант Сияющая душа)", effect: "Яркий свет 10 фт. + Тусклый ещё 10 фт.; в конце каждого вашего хода каждое существо в пределах 10 фт. получает урон Излучением = ПБ", scale: "урон = Бонус владения" },
      { name: "Саван смерти", lv: 3, action: null, dur: "1 минута", uses: null, rest: null, cond: "при преобразовании (вариант Саван смерти)", effect: "Каждое существо в пределах 10 фт., кроме союзников: спасбросок Харизмы Сл 8 + мод. Харизмы + ПБ, иначе Испуганный до конца вашего следующего хода", scale: null },
    ],
    choices: [{ key: "size", type: "size", label: "Размер" }],
    variants: {},
    notes: ["Скорость полёта Небесных крыльев условна (только во время преобразования) — не в speeds."],
  },

  boggart: {
    type: "Гуманоид", subtypes: ["гоблиноид"], sizes: ["S"], speed: 30, speeds: { climb: null, fly: null, swim: null },
    darkvision: 60, senses: [], resist: [], condResist: [], condImm: [],
    adv: [{ on: "спасброски на избежание или окончание состояния Очарованный", trait: "Наследие фей", cond: null }],
    profs: { skills: [], tools: [], weapons: [], armor: [] }, hpPerLevel: 0, spells: [], spellAbility: null,
    traits: [
      { name: "Тип существа", lv: 1, action: null, dur: null, uses: null, rest: null, cond: null, effect: "Гуманоид, также считается гоблиноидом", scale: null },
      { name: "Мелкая ярость", lv: 1, action: null, dur: null, uses: "pb", rest: "Долгий отдых", cond: "цель больше вас по размеру", effect: "Доп. урон атакой или заклинанием = ПБ; не чаще 1 раза за ход", scale: "урон и число использований = Бонус владения" },
      { name: "Шустрый побег", lv: 1, action: "Бонусное действие", dur: null, uses: null, rest: null, cond: null, effect: "Бонусным действием: Отход или Затаивание", scale: null },
    ],
    choices: [], variants: {}, notes: [],
  },

  changeling: {
    type: "Фея", sizes: ["M", "S"], speed: 30, speeds: { climb: null, fly: null, swim: null },
    darkvision: 0, senses: [], resist: [], condResist: [], condImm: [],
    adv: [{ on: "проверки Харизмы", trait: "Перевёртыш", cond: "пока вы перевоплощены этой особенностью" }],
    profs: { skills: [], tools: [], weapons: [], armor: [] }, hpPerLevel: 0, spells: [], spellAbility: null,
    traits: [
      { name: "Инстинкты подменыша", lv: 1, action: null, dur: null, uses: null, rest: null, cond: null, effect: "Владение 2 навыками из списка: Выступление, Запугивание, Обман, Проницательность, Убеждение", scale: null },
      { name: "Перевёртыш", lv: 1, action: "Действие", dur: null, uses: null, rest: null, cond: null, effect: "Меняет внешность и голос, рост, вес, размер Средний↔Маленький; статистика не меняется; Преимущество на проверки Харизмы в чужом облике; возврат — действием", scale: null },
    ],
    choices: [
      { key: "size", type: "size", label: "Размер" },
      { key: "skill_1", type: "skill", label: "Инстинкты подменыша (1/2)", options: ["performance", "intimidation", "deception", "insight", "persuasion"] },
      { key: "skill_2", type: "skill", label: "Инстинкты подменыша (2/2)", options: ["performance", "intimidation", "deception", "insight", "persuasion"] },
    ],
    variants: {}, notes: ["skill_1 и skill_2 должны различаться."],
  },

  dhampir: {
    type: "Гуманоид", sizes: ["M", "S"], speed: 35, speeds: { climb: 35, fly: null, swim: null }, speedsEqualWalk: ["climb"],
    darkvision: 60, senses: [],
    resist: [{ type: "Некротическая энергия", lv: 1, trait: "След не-жизни" }],
    condResist: [], condImm: [], adv: [],
    profs: { skills: [], tools: [], weapons: [], armor: [] }, hpPerLevel: 0, spells: [], spellAbility: null,
    traits: [
      { name: "Паучье лазание", lv: 1, action: null, dur: null, uses: null, rest: null, cond: null, effect: "Скорость лазания = вашей Скорости", scale: null },
      { name: "Паучье лазание (без рук)", lv: 3, action: null, dur: null, uses: null, rest: null, cond: null, effect: "Перемещение по вертикальным поверхностям и потолкам без помощи рук", scale: null },
      { name: "Укус вампира", lv: 1, action: null, dur: null, uses: null, rest: null, cond: "при Безоружном ударе с уроном", effect: "Укус: Колющий урон 1к4 + мод. Телосложения вместо обычного урона Безоружного удара", scale: null },
      { name: "Вытягивание", lv: 1, action: null, dur: null, uses: "pb", rest: "Долгий отдых", cond: "укус по существу, не являющемуся Конструктом или Нежитью", effect: "Восстанавливаете хиты = Колющему урону укуса", scale: null },
      { name: "Усиление", lv: 1, action: null, dur: "1 минута", uses: "pb", rest: "Долгий отдых", cond: "укус по существу, не являющемуся Конструктом или Нежитью", effect: "Бонус к следующему броску атаки или проверке характеристики в течение минуты = Колющему урону укуса", scale: null },
    ],
    choices: [{ key: "size", type: "size", label: "Размер" }],
    variants: {},
    notes: ["Ограничение «ПБ раз за Долгий отдых» в тексте стоит в абзаце «Усиление», но по смыслу («укрепить себя таким образом») относится к обоим вариантам укуса — проставлено обоим, неоднозначно."],
  },

  dragonborn: {
    type: "Гуманоид", sizes: ["M"], speed: 30, speeds: { climb: null, fly: null, swim: null },
    darkvision: 60, senses: [], resist: [], resistFromChoice: "ancestry", condResist: [], condImm: [], adv: [],
    profs: { skills: [], tools: [], weapons: [], armor: [] }, hpPerLevel: 0, spells: [], spellAbility: null,
    traits: [
      { name: "Оружие дыхания", lv: 1, action: null, dur: null, uses: "pb", rest: "Долгий отдых", cond: "вместо одной атаки действия Атака", effect: "Конус 15 фт. или Линия 30×5 фт.; спасбросок Ловкости Сл 8 + мод. Телосложения + ПБ; 1к10 урона типа Наследия, половина при успехе", scale: "1к10; 2к10 на 5 ур., 3к10 на 11 ур., 4к10 на 17 ур." },
      { name: "Сопротивление урону", lv: 1, action: null, dur: null, uses: null, rest: null, cond: null, effect: "Сопротивление типу урона выбранного Наследия драконов (options[].resist)", scale: null },
      { name: "Драконий полёт", lv: 5, action: "Бонусное действие", dur: "10 минут", uses: "1", rest: "Долгий отдых", cond: null, effect: "Скорость полёта = вашей Скорости; заканчивается досрочно при состоянии Недееспособный", scale: null },
    ],
    breathDice: { 1: "1к10", 5: "2к10", 11: "3к10", 17: "4к10" },
    choices: [
      { key: "ancestry", type: "list", label: "Наследие драконов", options: [
        { id: "Белый", name: "Белый", hint: "Холод", resist: "Холод", dmg: "Холод" },
        { id: "Бронзовый", name: "Бронзовый", hint: "Электричество", resist: "Электричество", dmg: "Электричество" },
        { id: "Зелёный", name: "Зелёный", hint: "Яд", resist: "Яд", dmg: "Яд" },
        { id: "Золотой", name: "Золотой", hint: "Огонь", resist: "Огонь", dmg: "Огонь" },
        { id: "Красный", name: "Красный", hint: "Огонь", resist: "Огонь", dmg: "Огонь" },
        { id: "Латунный", name: "Латунный", hint: "Огонь", resist: "Огонь", dmg: "Огонь" },
        { id: "Медный", name: "Медный", hint: "Кислота", resist: "Кислота", dmg: "Кислота" },
        { id: "Серебряный", name: "Серебряный", hint: "Холод", resist: "Холод", dmg: "Холод" },
        { id: "Синий", name: "Синий", hint: "Электричество", resist: "Электричество", dmg: "Электричество" },
        { id: "Чёрный", name: "Чёрный", hint: "Кислота", resist: "Кислота", dmg: "Кислота" },
      ] },
    ],
    variants: {},
    notes: ["Скорость полёта Драконьего полёта условна (5 ур., 10 минут) — не в speeds."],
  },

  dwarf: {
    type: "Гуманоид", sizes: ["M"], speed: 30, speeds: { climb: null, fly: null, swim: null },
    darkvision: 120,
    senses: [{ name: "Знание камня", text: "Чувство вибрации 60 фт.", range: 60, cond: "Бонусным действием на 10 минут; только стоя на каменной поверхности или касаясь её; ПБ раз за Долгий отдых", lv: 1 }],
    resist: [{ type: "Яд", lv: 1, trait: "Дварфийская устойчивость" }],
    condResist: [], condImm: [],
    adv: [{ on: "спасброски на избежание или окончание состояния Отравленный", trait: "Дварфийская устойчивость", cond: null }],
    profs: { skills: [], tools: [], weapons: [], armor: [] }, hpPerLevel: 1, spells: [], spellAbility: null,
    traits: [
      { name: "Дварфийская крепость", lv: 1, action: null, dur: null, uses: null, rest: null, cond: null, effect: "Максимум хитов +1 и ещё +1 за каждый полученный уровень", scale: "итого +уровень персонажа" },
      { name: "Знание камня", lv: 1, action: "Бонусное действие", dur: "10 минут", uses: "pb", rest: "Долгий отдых", cond: "на каменной поверхности или касаясь её", effect: "Чувство вибрации 60 фт.", scale: null },
    ],
    choices: [], variants: {}, notes: [],
  },

  elf: {
    type: "Гуманоид", sizes: ["M"], speed: 30, speeds: { climb: null, fly: null, swim: null },
    darkvision: 60, senses: [], resist: [], condResist: [],
    condImm: [{ type: "Магическое усыпление", lv: 1, trait: "Транс" }],
    adv: [{ on: "спасброски на избежание или окончание состояния Очарованный", trait: "Наследие фей", cond: null }],
    profs: { skills: [], tools: [], weapons: [], armor: [] }, hpPerLevel: 0, spells: [], spellAbility: "choice",
    traits: [
      { name: "Обострённые чувства", lv: 1, action: null, dur: null, uses: null, rest: null, cond: null, effect: "Владение одним навыком: Восприятие, Выживание или Проницательность", scale: null },
      { name: "Транс", lv: 1, action: null, dur: null, uses: null, rest: null, cond: null, effect: "Не нужно спать, нельзя усыпить магически; Долгий отдых за 4 часа медитации", scale: null },
    ],
    choices: [
      { key: "variant", type: "variant", label: "Род / разновидность" },
      { key: "spAbility", type: "ability", label: "Заклинательная характеристика (Эльфийский род)", options: ["int", "wis", "cha"] },
      { key: "skill_2", type: "skill", label: "Обострённые чувства", options: ["perception", "survival", "insight"] },
    ],
    variants: {
      high: {
        spells: [
          { id: 10610, name: "Фокусы", lv: 1, free: null, always: true, note: "заговор; после Долгого отдыха можно заменить на другой заговор Волшебника" },
          { id: 10274, name: "Обнаружение магии", lv: 3, free: "1/Долгий отдых", always: true, note: "также ячейками" },
          { id: 10251, name: "Туманный шаг", lv: 5, free: "1/Долгий отдых", always: true, note: "также ячейками" },
        ],
      },
      wood: {
        speed: 35,
        spells: [
          { id: 10492, name: "Искусство друидов", lv: 1, free: null, always: true, note: "заговор" },
          { id: 10294, name: "Скороход", lv: 3, free: "1/Долгий отдых", always: true, note: "также ячейками" },
          { id: 10297, name: "Бесследное передвижение", lv: 5, free: "1/Долгий отдых", always: true, note: "также ячейками" },
        ],
      },
      drow: {
        darkvision: 120,
        spells: [
          { id: 10472, name: "Пляшущие огоньки", lv: 1, free: null, always: true, note: "заговор" },
          { id: 10503, name: "Огонь фей", lv: 3, free: "1/Долгий отдых", always: true, note: "также ячейками" },
          { id: 10473, name: "Тьма", lv: 5, free: "1/Долгий отдых", always: true, note: "также ячейками" },
        ],
      },
      lorwyn: {
        spells: [
          { id: 10677, name: "Терновый кнут", lv: 1, free: null, always: true, note: "заговор; после Долгого отдыха можно заменить на другой заговор Друида" },
          { id: 10196, name: "Приказ", lv: 3, free: "1/Долгий отдых", always: true, note: "также ячейками" },
          { id: 10300, name: "Тишина", lv: 5, free: "1/Долгий отдых", always: true, note: "также ячейками" },
        ],
      },
      shadowmoor: {
        darkvision: 120,
        spells: [
          { id: 10654, name: "Звёздный светлячок", lv: 1, free: null, always: true, note: "заговор" },
          { id: 10222, name: "Героизм", lv: 3, free: "1/Долгий отдых", always: true, note: "также ячейками" },
          { id: 10527, name: "Нетленные останки", lv: 5, free: "1/Долгий отдых", always: true, note: "также ячейками" },
        ],
      },
    },
    notes: ["Ключ навыка «skill_2» (а не skill_1) — унаследован от старого парсера ради совместимости сохранений."],
  },

  faerie: {
    type: "Фея", sizes: ["S"], speed: 30, speeds: { climb: null, fly: 30, swim: null }, speedsEqualWalk: ["fly"],
    darkvision: 0, senses: [], resist: [], condResist: [], condImm: [], adv: [],
    profs: { skills: [], tools: [], weapons: [], armor: [] }, hpPerLevel: 0,
    spells: [
      { id: 10492, name: "Искусство друидов", lv: 1, free: null, always: true, note: "заговор" },
      { id: 10503, name: "Огонь фей", lv: 3, free: "1/Долгий отдых", always: true, note: "также ячейками" },
      { id: 10496, name: "Увеличение/уменьшение", lv: 5, free: "1/Долгий отдых", always: true, note: "также ячейками" },
    ],
    spellAbility: "choice",
    traits: [
      { name: "Полёт", lv: 1, action: null, dur: null, uses: null, rest: null, cond: "нельзя использовать в Средних или Тяжёлых доспехах", effect: "Скорость полёта = вашей Скорости", scale: null },
    ],
    choices: [{ key: "spAbility", type: "ability", label: "Заклинательная характеристика (Магия фей)", options: ["int", "wis", "cha"] }],
    variants: {},
    notes: ["Скорость полёта постоянная, но не работает в Средних/Тяжёлых доспехах — движку нужно проверить доспех (speeds.fly + traits[Полёт].cond)."],
  },

  flamekin: {
    type: "Гуманоид", sizes: ["M", "S"], speed: 30, speeds: { climb: null, fly: null, swim: null },
    darkvision: 60, senses: [],
    resist: [{ type: "Огонь", lv: 1, trait: "Сопротивление огню" }],
    condResist: [], condImm: [], adv: [],
    profs: { skills: [], tools: [], weapons: [], armor: [] }, hpPerLevel: 0,
    spells: [
      { id: 10613, name: "Сотворение пламени", lv: 1, free: null, always: true, note: "заговор" },
      { id: 10451, name: "Огненные ладони", lv: 3, free: "1/Долгий отдых", always: true, note: "также ячейками" },
      { id: 10515, name: "Горящий клинок", lv: 5, free: "1/Долгий отдых", always: true, note: "также ячейками" },
    ],
    spellAbility: "choice", traits: [],
    choices: [
      { key: "size", type: "size", label: "Размер" },
      { key: "spAbility", type: "ability", label: "Заклинательная характеристика (Предел пламени)", options: ["int", "wis", "cha"] },
    ],
    variants: {}, notes: [],
  },

  gnome: {
    type: "Гуманоид", sizes: ["S"], speed: 30, speeds: { climb: null, fly: null, swim: null },
    darkvision: 60, senses: [], resist: [], condResist: [], condImm: [],
    adv: [{ on: "спасброски Интеллекта, Мудрости и Харизмы", trait: "Гномья хитрость", cond: null }],
    profs: { skills: [], tools: [], weapons: [], armor: [] }, hpPerLevel: 0, spells: [], spellAbility: "choice",
    traits: [],
    choices: [
      { key: "variant", type: "variant", label: "Род / разновидность" },
      { key: "spAbility", type: "ability", label: "Заклинательная характеристика (Гномий род)", options: ["int", "wis", "cha"] },
    ],
    variants: {
      forest: {
        spells: [
          { id: 10582, name: "Малая иллюзия", lv: 1, free: null, always: true, note: "заговор" },
          { id: 10246, name: "Разговор с животными", lv: 1, free: "ПБ/Долгий отдых", always: true, note: "также ячейками" },
        ],
      },
      rock: {
        spells: [
          { id: 10576, name: "Починка", lv: 1, free: null, always: true, note: "заговор" },
          { id: 10610, name: "Фокусы", lv: 1, free: null, always: true, note: "заговор" },
        ],
        traits: [
          { name: "Заводное устройство", lv: 1, action: null, dur: "8 часов", uses: null, rest: null, cond: null, effect: "10 минут сотворения Фокусов: Крошечное устройство (КЗ 5, 1 хит) с одним эффектом Фокусов, активация Бонусным действием касанием; не более 3 одновременно; разборка — действие Использование", scale: null },
        ],
      },
    },
    notes: [],
  },

  goliath: {
    type: "Гуманоид", sizes: ["M"], speed: 35, speeds: { climb: null, fly: null, swim: null },
    darkvision: 0, senses: [], resist: [], condResist: [], condImm: [],
    adv: [
      { on: "проверки характеристик на окончание состояния Схваченный", trait: "Мощное телосложение", cond: null },
      { on: "проверки Силы", trait: "Большая форма", cond: "пока действует Большая форма (с 5 ур.)", lv: 5 },
    ],
    profs: { skills: [], tools: [], weapons: [], armor: [] }, hpPerLevel: 0, spells: [], spellAbility: null,
    carryAsLarger: true,
    traits: [
      { name: "Наследие великанов", lv: 1, action: null, dur: null, uses: "pb", rest: "Долгий отдых", cond: null, effect: "Выбранный дар великанов (см. options выбора ancestry)", scale: null },
      { name: "Большая форма", lv: 5, action: "Бонусное действие", dur: "10 минут", uses: "1", rest: "Долгий отдых", cond: "достаточно места", effect: "Размер Большой; Преимущество на проверки Силы; Скорость +10 фт.", scale: null },
      { name: "Мощное телосложение", lv: 1, action: null, dur: null, uses: null, rest: null, cond: null, effect: "Преимущество на проверки на окончание Схваченного; грузоподъёмность как у существа на размер больше", scale: null },
    ],
    choices: [
      { key: "ancestry", type: "list", label: "Наследие великанов", options: [
        { id: "Облачная прогулка (Облачный великан)", name: "Облачная прогулка", hint: "Облачный великан", action: "Бонусное действие", effect: "Телепортация до 30 фт. в видимое незанятое пространство" },
        { id: "Огненный ожог (Огненный великан)", name: "Огненный ожог", hint: "Огненный великан", dmg: "Огонь", dice: "1к10", effect: "При попадании броском атаки с уроном: +1к10 урона Огнём" },
        { id: "Морозный иней (Ледяной великан)", name: "Морозный иней", hint: "Ледяной великан", dmg: "Холод", dice: "1к6", effect: "При попадании броском атаки с уроном: +1к6 урона Холодом и Скорость цели −10 фт. до начала вашего следующего хода" },
        { id: "Обрушение холма (Холмовой великан)", name: "Обрушение холма", hint: "Холмовой великан", effect: "При попадании броском атаки с уроном: цель Большого размера или меньше получает состояние Опрокинутый" },
        { id: "Выносливость камня (Каменный великан)", name: "Выносливость камня", hint: "Каменный великан", action: "Реакция", dice: "1к12", effect: "При получении урона Реакцией: урон уменьшается на 1к12 + мод. Телосложения" },
        { id: "Грохот бури (Штормовой великан)", name: "Грохот бури", hint: "Штормовой великан", action: "Реакция", dmg: "Звук", dice: "1к8", effect: "При получении урона от существа в пределах 60 фт. Реакцией: 1к8 урона Звуком этому существу" },
      ] },
    ],
    condSpeed: [{ bonus: 10, lv: 5, cond: "Большая форма", trait: "Большая форма" }],
    variants: {},
    notes: ["Бонус Скорости +10 от Большой формы условный — в condSpeed, не в speed."],
  },

  halfling: {
    type: "Гуманоид", sizes: ["S"], speed: 30, speeds: { climb: null, fly: null, swim: null },
    darkvision: 0, senses: [], resist: [], condResist: [], condImm: [],
    adv: [{ on: "спасброски на избежание или окончание состояния Испуганный", trait: "Храбрый", cond: null }],
    profs: { skills: [], tools: [], weapons: [], armor: [] }, hpPerLevel: 0, spells: [], spellAbility: null,
    traits: [
      { name: "Проворство полуросликов", lv: 1, action: null, dur: null, uses: null, rest: null, cond: null, effect: "Можно проходить через пространство существа на размер больше (не останавливаясь)", scale: null },
      { name: "Удача", lv: 1, action: null, dur: null, uses: null, rest: null, cond: null, effect: "«1» на к20 при Тесте к20 — переброс, используется новый результат", scale: null },
      { name: "Естественная скрытность", lv: 1, action: null, dur: null, uses: null, rest: null, cond: null, effect: "Затаивание за существом больше вас хотя бы на один размер", scale: null },
    ],
    choices: [], variants: {}, notes: [],
  },

  hexblood: {
    type: "Фея", sizes: ["M", "S"], speed: 30, speeds: { climb: null, fly: null, swim: null },
    darkvision: 60, senses: [], resist: [], condResist: [], condImm: [], adv: [],
    profs: { skills: [], tools: [], weapons: [], armor: [] }, hpPerLevel: 0,
    spells: [
      { id: 10480, name: "Маскировка", lv: 1, free: "1/Долгий отдых", always: true, note: "также ячейками" },
      { id: 10543, name: "Сглаз", lv: 1, free: "1/Долгий отдых", always: true, note: "также ячейками" },
    ],
    spellAbility: "choice",
    traits: [
      { name: "Мистический маркер", lv: 1, action: "Бонусное действие", dur: "до завершения Долгого отдыха", uses: "1", rest: "Долгий отдых", cond: null, effect: "Создаёт магический маркер (локон, ноготь и т.п.)", scale: null },
      { name: "Дальнее послание", lv: 1, action: "Действие", dur: null, uses: null, rest: null, cond: "пока маркер существует; носитель маркера в пределах 10 миль", effect: "Действие Магия: телепатическое послание до 25 слов", scale: null },
      { name: "Наблюдение", lv: 1, action: "Действие", dur: "1 минута", uses: null, rest: null, cond: "пока маркер существует; вы в пределах 10 миль от него", effect: "Действие Магия: видите и слышите через маркер; затем маркер уничтожается", scale: null },
    ],
    choices: [
      { key: "size", type: "size", label: "Размер" },
      { key: "spAbility", type: "ability", label: "Заклинательная характеристика (Ведьмовская магия)", options: ["int", "wis", "cha"] },
    ],
    variants: {}, notes: [],
  },

  human: {
    type: "Гуманоид", sizes: ["M", "S"], speed: 30, speeds: { climb: null, fly: null, swim: null },
    darkvision: 0, senses: [], resist: [], condResist: [], condImm: [], adv: [],
    profs: { skills: [], tools: [], weapons: [], armor: [] }, hpPerLevel: 0, spells: [], spellAbility: null,
    traits: [
      { name: "Находчивый", lv: 1, action: null, dur: null, uses: null, rest: "Долгий отдых", cond: null, effect: "Героическое вдохновение после каждого Долгого отдыха", scale: null },
      { name: "Умелый", lv: 1, action: null, dur: null, uses: null, rest: null, cond: null, effect: "Владение одним навыком на выбор", scale: null },
      { name: "Гибкий", lv: 1, action: null, dur: null, uses: null, rest: null, cond: null, effect: "Черта Происхождения на выбор (рекомендуется Одарённый)", scale: null },
    ],
    choices: [
      { key: "size", type: "size", label: "Размер" },
      { key: "skill_1", type: "skill", label: "Умелый", options: "all" },
      { key: "originFeat", type: "originFeat", label: "Гибкий", recommend: "Одарённый" },
    ],
    variants: {}, notes: [],
  },

  kalashtar: {
    type: "Аберрация", sizes: ["M"], speed: 30, speeds: { climb: null, fly: null, swim: null },
    darkvision: 0,
    senses: [{ name: "Связь разумов", text: "Телепатия (уровень × 10 фт.)", range: null, rangeFormula: "level*10", cond: null, lv: 1 }],
    resist: [{ type: "Психический", lv: 1, trait: "Ментальная дисциплина" }],
    condResist: [],
    condImm: [{ type: "Заклинание Грёзы (не может быть нацелено на вас)", lv: 1, trait: "Отделённый от снов" }],
    adv: [{ on: "спасброски Мудрости и Харизмы", trait: "Двойственность разума", cond: null }],
    profs: { skills: [], tools: [], weapons: [], armor: [] }, hpPerLevel: 0, spells: [], spellAbility: null,
    traits: [
      { name: "Связь разумов", lv: 1, action: "Действие", dur: "1 час", uses: null, rest: null, cond: null, effect: "Телепатия на уровень×10 фт.; действием Магия собеседник может отвечать телепатически 1 час", scale: "дальность = уровень × 10 фт." },
      { name: "Отделённый от снов", lv: 1, action: null, dur: "до следующего Долгого отдыха", uses: null, rest: "Долгий отдых", cond: null, effect: "Грёзы не могут быть нацелены на вас; после Долгого отдыха — временное владение одним навыком на выбор", scale: null },
    ],
    choices: [], variants: {},
    notes: [
      "Временный навык «Отделённого от снов» меняется каждый Долгий отдых — не выбор при создании, в choices не включён.",
      "Ссылка на заклинание Грёзы — не врождённая магия (старый парсер ошибочно выдавал его как заклинание вида).",
    ],
  },

  khoravar: {
    type: "Гуманоид", sizes: ["M", "S"], speed: 30, speeds: { climb: null, fly: null, swim: null },
    darkvision: 60, senses: [], resist: [], condResist: [], condImm: [],
    adv: [{ on: "спасброски на избежание или окончание состояния Очарованный", trait: "Наследие фей", cond: null }],
    profs: { skills: [], tools: [], weapons: [], armor: [] }, hpPerLevel: 0,
    spells: [{ id: 10523, name: "Дружба", lv: 1, free: null, always: true, note: "заговор; после Долгого отдыха можно заменить на заговор Волшебника, Друида или Жреца" }],
    spellAbility: "choice",
    traits: [
      { name: "Сопротивление летаргии", lv: 1, action: null, dur: null, uses: "1", rest: "1к4 Долгих отдыха", cond: "провал спасброска на избежание или окончание состояния Бессознательный", effect: "Провал заменяется успехом", scale: null },
      { name: "Универсальные умения", lv: 1, action: null, dur: null, uses: null, rest: "Долгий отдых", cond: null, effect: "Владение одним навыком ИЛИ инструментом на выбор; можно заменить после Долгого отдыха", scale: null },
    ],
    choices: [
      { key: "size", type: "size", label: "Размер" },
      { key: "spAbility", type: "ability", label: "Заклинательная характеристика (Дар фей)", options: ["int", "wis", "cha"] },
      { key: "skill_2", type: "skill", label: "Универсальные умения", options: "all", oneOf: "versatile" },
      { key: "tool", type: "tool", label: "Универсальные умения: инструмент", oneOf: "versatile" },
    ],
    variants: {},
    notes: ["Универсальные умения: «одним навыком или инструментом» — нужен ровно один из skill_2/tool (группа oneOf), старый парсер давал оба."],
  },

  kithkin: {
    type: "Гуманоид", sizes: ["M", "S"], speed: 30, speeds: { climb: null, fly: null, swim: null },
    darkvision: 0, senses: [], resist: [], condResist: [], condImm: [],
    adv: [{ on: "спасброски на избежание или окончание состояния Испуганный", trait: "Храбрый", cond: null }],
    profs: { skills: [], tools: [], weapons: [], armor: [] }, hpPerLevel: 0, spells: [], spellAbility: null,
    traits: [
      { name: "Проворство полуросликов", lv: 1, action: null, dur: null, uses: null, rest: null, cond: null, effect: "Можно проходить через пространство существа на размер больше (не останавливаясь)", scale: null },
      { name: "Удача", lv: 1, action: null, dur: null, uses: null, rest: null, cond: null, effect: "«1» на к20 при Тесте к20 — переброс, используется новый результат", scale: null },
      { name: "Естественная скрытность", lv: 1, action: null, dur: null, uses: null, rest: null, cond: null, effect: "Затаивание за существом больше вас хотя бы на один размер", scale: null },
    ],
    choices: [
      { key: "variant", type: "variant", label: "Род / разновидность" },
      { key: "size", type: "size", label: "Размер" },
    ],
    variants: {
      lorwyn: {},
      shadowmoor: { darkvision: 120 },
    },
    notes: [],
  },

  "lorwyn-changeling": {
    type: "Фея", sizes: ["M", "S"], speed: 30, speeds: { climb: null, fly: null, swim: null },
    darkvision: 120, senses: [], resist: [], condResist: [], condImm: [], adv: [],
    profs: { skills: [], tools: [], weapons: [], armor: [] }, hpPerLevel: 0, spells: [], spellAbility: null,
    traits: [
      { name: "Формование", lv: 1, action: "Действие", dur: null, uses: null, rest: null, cond: null, effect: "Форма двуногого Гуманоида или четырёхлапого Зверя; доспехи/одежда — только в форме Гуманоида", scale: null },
      { name: "Непредсказуемые движения", lv: 1, action: null, dur: null, uses: null, rest: null, cond: "бросок Инициативы без Помехи", effect: "Сразу после броска Инициативы можно переместиться на половину Скорости", scale: null },
    ],
    choices: [
      { key: "size", type: "size", label: "Размер" },
      { key: "skill_1", type: "skill", label: "Очаровательный подражатель", options: ["performance", "deception"] },
    ],
    variants: {}, notes: [],
  },

  lupin: {
    type: "Гуманоид", sizes: ["M", "S"], speed: 30, speeds: { climb: null, fly: null, swim: null },
    darkvision: 60, senses: [], resist: [], condResist: [], condImm: [], adv: [],
    profs: { skills: [], tools: [], weapons: [], armor: [] }, hpPerLevel: 0, spells: [], spellAbility: null,
    unarmedDmgType: "Рубящий",
    traits: [
      { name: "Звериный наскок", lv: 1, action: null, dur: null, uses: null, rest: null, cond: null, effect: "Безоружные удары наносят Рубящий урон вместо Дробящего; 1/ход при попадании Безоружным ударом в действии Атака — сразу Урон и Толчок", scale: null },
      { name: "Вой", lv: 1, action: "Бонусное действие", dur: null, uses: "pb", rest: "Долгий отдых", cond: null, effect: "Существа на выбор в 15 фт.: спасбросок Мудрости Сл 8 + ПБ + мод. Телосложения, иначе Помеха на броски атаки и спасброски до начала вашего следующего хода", scale: null },
    ],
    choices: [
      { key: "size", type: "size", label: "Размер" },
      { key: "skill_1", type: "skill", label: "Инстинкты оборотня", options: ["perception", "survival", "stealth"] },
    ],
    variants: {}, notes: [],
  },

  orc: {
    type: "Гуманоид", sizes: ["M"], speed: 30, speeds: { climb: null, fly: null, swim: null },
    darkvision: 120, senses: [], resist: [], condResist: [], condImm: [], adv: [],
    profs: { skills: [], tools: [], weapons: [], armor: [] }, hpPerLevel: 0, spells: [], spellAbility: null,
    traits: [
      { name: "Выброс адреналина", lv: 1, action: "Бонусное действие", dur: null, uses: "pb", rest: "Короткий или Долгий отдых", cond: null, effect: "Рывок Бонусным действием + Временные хиты = ПБ", scale: "Временные хиты = Бонус владения" },
      { name: "Непоколебимая стойкость", lv: 1, action: null, dur: null, uses: "1", rest: "Долгий отдых", cond: "хиты опускаются до 0, но вы не убиты мгновенно", effect: "Хиты опускаются только до 1", scale: null },
    ],
    choices: [], variants: {}, notes: [],
  },

  reborn: {
    type: "Гуманоид", sizes: ["M", "S"], speed: 30, speeds: { climb: null, fly: null, swim: null },
    darkvision: 0, senses: [], resist: [], resistFromChoice: "resist", condResist: [],
    condImm: [
      { type: "Истощение от обезвоживания, удушения или недоедания", lv: 1, trait: "Небренный" },
      { type: "Магическое усыпление", lv: 1, trait: "Небренный" },
    ],
    adv: [{ on: "спасброски от Смерти", trait: "Избежавший Смерти", cond: null }],
    profs: { skills: [], tools: [], weapons: [], armor: [] }, hpPerLevel: 0, spells: [], spellAbility: null,
    traits: [
      { name: "Небренный", lv: 1, action: null, dur: null, uses: null, rest: null, cond: null, effect: "Не нужно спать; Долгий отдых за 4 часа без движения, в сознании", scale: null },
      { name: "Знание прошлой жизни", lv: 1, action: null, dur: null, uses: "pb", rest: "Долгий отдых", cond: "проваленная проверка характеристики", effect: "+1к6 к результату проверки", scale: null },
      { name: "Сверхъестественная устойчивость", lv: 1, action: null, dur: null, uses: null, rest: null, cond: null, effect: "Сопротивление на выбор: Некротический, Холод или Яд (options[].resist)", scale: null },
    ],
    choices: [
      { key: "size", type: "size", label: "Размер" },
      { key: "skill_1", type: "skill", label: "Знание прошлой жизни", options: "all" },
      { key: "resist", type: "list", label: "Сверхъестественная устойчивость", options: [
        { id: "Некротическая энергия", name: "Некротический урон", hint: "", resist: "Некротическая энергия" },
        { id: "Холод", name: "Урон Холодом", hint: "", resist: "Холод" },
        { id: "Яд", name: "Урон Ядом", hint: "", resist: "Яд" },
      ] },
    ],
    variants: {},
    notes: ["Название особенности в данных — «Избежаший Смерти» (опечатка источника)."],
  },

  rimekin: {
    type: "Гуманоид", sizes: ["M", "S"], speed: 30, speeds: { climb: null, fly: null, swim: null },
    darkvision: 60, senses: [],
    resist: [{ type: "Холод", lv: 1, trait: "Сопротивление холоду" }],
    condResist: [], condImm: [], adv: [],
    profs: { skills: [], tools: [], weapons: [], armor: [] }, hpPerLevel: 0,
    spells: [
      { id: 10620, name: "Луч холода", lv: 1, free: null, always: true, note: "заговор" },
      { id: 10548, name: "Ледяной кинжал", lv: 3, free: "1/Долгий отдых", always: true, note: "также ячейками" },
      { id: 10515, name: "Горящий клинок", lv: 5, free: "1/Долгий отдых", always: true, note: "также ячейками; при сотворении этой особенностью урон Холодом вместо Огня" },
    ],
    spellAbility: "choice", traits: [],
    choices: [
      { key: "size", type: "size", label: "Размер" },
      { key: "spAbility", type: "ability", label: "Заклинательная характеристика (Магия ледяного огня)", options: ["int", "wis", "cha"] },
    ],
    variants: {}, notes: [],
  },

  shifter: {
    type: "Гуманоид", sizes: ["M", "S"], speed: 30, speeds: { climb: null, fly: null, swim: null },
    darkvision: 60, senses: [], resist: [], condResist: [], condImm: [], adv: [],
    profs: { skills: [], tools: [], weapons: [], armor: [] }, hpPerLevel: 0, spells: [], spellAbility: null,
    traits: [
      { name: "Переворот", lv: 1, action: "Бонусное действие", dur: "1 минута", uses: "pb", rest: "Долгий отдых", cond: null, effect: "Звероподобный облик: Временные хиты = 2×ПБ + набор преимуществ (выбор ancestry)", scale: "Временные хиты = 2 × Бонус владения" },
    ],
    choices: [
      { key: "size", type: "size", label: "Размер" },
      { key: "skill_1", type: "skill", label: "Звериные инстинкты", options: ["acrobatics", "athletics", "survival", "intimidation"] },
      { key: "ancestry", type: "list", label: "Переворот: набор преимуществ", options: [
        { id: "Звериная шкура", name: "Звериная шкура", hint: "+1к6 Временных хитов, +1 КЗ в облике", acBonus: 1, effect: "При принятии облика +1к6 Временных хитов; в облике +1 к КЗ" },
        { id: "Длинные зубы", name: "Длинные зубы", hint: "Укус 1к6 + Сила", effect: "При принятии облика и Бонусным действием позже: Безоружный удар клыками, Колющий 1к6 + мод. Силы" },
        { id: "Быстрая поступь", name: "Быстрая поступь", hint: "Скорость +10 фт. в облике", speedBonus: 10, effect: "В облике Скорость +10 фт.; Реакцией перемещение до 10 фт. без Провоцированных атак, когда существо заканчивает ход в 5 фт." },
        { id: "Дикая охота", name: "Дикая охота", hint: "Преимущество на проверки Мудрости в облике", effect: "В облике Преимущество на проверки Мудрости; существа в 30 фт. не атакуют вас с Преимуществом, пока вы не Недееспособны" },
      ] },
    ],
    variants: {},
    notes: ["Бонусы наборов (КЗ +1, Скорость +10, Преимущество) действуют только в звероподобном облике — это условия, а не постоянные значения."],
  },

  tiefling: {
    type: "Гуманоид", sizes: ["M", "S"], speed: 30, speeds: { climb: null, fly: null, swim: null },
    darkvision: 60, senses: [], resist: [], condResist: [], condImm: [], adv: [],
    profs: { skills: [], tools: [], weapons: [], armor: [] }, hpPerLevel: 0,
    spells: [{ id: 10676, name: "Чудотворство", lv: 1, free: null, always: true, note: "заговор (Потустороннее присутствие); характеристика — выбранная для Наследия исчадий" }],
    spellAbility: "choice", traits: [],
    choices: [
      { key: "variant", type: "variant", label: "Наследие исчадий" },
      { key: "size", type: "size", label: "Размер" },
      { key: "spAbility", type: "ability", label: "Заклинательная характеристика (Наследие исчадий)", options: ["int", "wis", "cha"] },
    ],
    variants: {
      abyssal: {
        resist: [{ type: "Яд", lv: 1, trait: "Наследие исчадий" }],
        spells: [
          { id: 10603, name: "Ядовитые брызги", lv: 1, free: null, always: true, note: "заговор" },
          { id: 10621, name: "Луч болезни", lv: 3, free: "1/Долгий отдых", always: true, note: "также ячейками" },
          { id: 10254, name: "Удержание личности", lv: 5, free: "1/Долгий отдых", always: true, note: "также ячейками" },
        ],
      },
      infernal: {
        resist: [{ type: "Огонь", lv: 1, trait: "Наследие исчадий" }],
        spells: [
          { id: 10511, name: "Огненный снаряд", lv: 1, free: null, always: true, note: "заговор" },
          { id: 10541, name: "Адское возмездие", lv: 3, free: "1/Долгий отдых", always: true, note: "также ячейками" },
          { id: 10473, name: "Тьма", lv: 5, free: "1/Долгий отдых", always: true, note: "также ячейками" },
        ],
      },
      chthonic: {
        resist: [{ type: "Некротическая энергия", lv: 1, trait: "Наследие исчадий" }],
        spells: [
          { id: 10457, name: "Леденящее прикосновение", lv: 1, free: null, always: true, note: "заговор" },
          { id: 10504, name: "Псевдожизнь", lv: 3, free: "1/Долгий отдых", always: true, note: "также ячейками" },
          { id: 10619, name: "Луч слабости", lv: 5, free: "1/Долгий отдых", always: true, note: "также ячейками" },
        ],
      },
    },
    notes: [],
  },

  warforged: {
    type: "Конструкт", sizes: ["M", "S"], speed: 30, speeds: { climb: null, fly: null, swim: null },
    darkvision: 0, senses: [],
    resist: [{ type: "Яд", lv: 1, trait: "Устойчивость конструкта" }],
    condResist: [],
    condImm: [
      { type: "Магическое усыпление", lv: 1, trait: "Отдых часового" },
      { type: "Истощение от обезвоживания, недоедания и удушения", lv: 1, trait: "Неустанность" },
    ],
    adv: [{ on: "спасброски на избежание и окончание состояния Отравленный", trait: "Устойчивость конструкта", cond: null }],
    profs: { skills: [], tools: [], weapons: [], armor: [] }, hpPerLevel: 0, spells: [], spellAbility: null,
    acBonus: 1,
    traits: [
      { name: "Встроенная защита", lv: 1, action: null, dur: null, uses: null, rest: null, cond: null, effect: "+1 к КЗ; надетый доспех нельзя снять против вашей воли", scale: null },
      { name: "Отдых часового", lv: 1, action: null, dur: null, uses: null, rest: null, cond: null, effect: "Не нужен сон, магия не усыпляет; Долгий отдых за 6 часов без движения, в сознании", scale: null },
      { name: "Специальная сборка", lv: 1, action: null, dur: null, uses: null, rest: null, cond: null, effect: "Владение одним навыком и одним инструментом на выбор", scale: null },
    ],
    choices: [
      { key: "size", type: "size", label: "Размер" },
      { key: "skill_1", type: "skill", label: "Специальная сборка", options: "all" },
      { key: "tool", type: "tool", label: "Специальная сборка: инструмент" },
    ],
    variants: {}, notes: [],
  },
};

// Слияние базы вида с разновидностью: скаляры заменяются, массивы дописываются, объекты сливаются.
// options: "all" у навыков означает любой навык (SKILL_IDS).
const speciesRulesMerged = (speciesId, variantId) => {
  const b = SPECIES_RULES[speciesId]; if (!b) return null;
  const v = (variantId && b.variants && b.variants[variantId]) || {};
  const out = {};
  Object.keys(b).forEach(k => { if (k !== "variants") out[k] = b[k]; });
  Object.keys(v).forEach(k => {
    const a = out[k], x = v[k];
    if (Array.isArray(a) && Array.isArray(x)) out[k] = a.concat(x);
    else if (a && x && typeof a === "object" && typeof x === "object" && !Array.isArray(a)) out[k] = Object.assign({}, a, x);
    else out[k] = x;
  });
  const all = typeof SKILL_IDS !== "undefined" ? SKILL_IDS : null;
  out.choices = (out.choices || []).map(c => c.options === "all" && all ? Object.assign({}, c, { options: all.slice() }) : c);
  return out;
};
