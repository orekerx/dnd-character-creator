// ===== Единые правила: механики подклассов, лимиты выборов, нормализация и валидация =====
// Всё, что считает «сколько можно выбрать», «что сейчас доступно» и «готов ли персонаж», живёт здесь —
// этим пользуются шаги конструктора, лист, PDF, автозаполнение, импорт и тесты.

// ---------- воспроизводимый генератор случайных чисел (seed для тестов)
let RNG_STATE = null;
function setSeed(seed) { RNG_STATE = seed == null ? null : (seed >>> 0) || 1; }
function rnd() {
  if (RNG_STATE == null) return Math.random();
  let t = (RNG_STATE += 0x6D2B79F5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); // mulberry32
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// ---------- механики подклассов, которые влияют на числа и выборы (D&D 2024, тексты next.dnd.su)
// lv — уровень класса, с которого действует; всё сверено с текстом умения в данных сайта.
const SUB_RULES = {
  // постоянные эффекты подклассов PH24, найденные при описании умений подклассов (числа — из текста умения)
  "war-domain": [{ lv: 17, resist: ["Дробящий", "Колющий", "Рубящий"], name: "Воплощение битвы" }],
  "psi-warrior": [{ lv: 10, resist: ["Психический"], name: "Защищённый разум" }],
  "warrior-of-shadow": [{ lv: 3, darkvision: 60, name: "Тёмные искусства" }],
  "archfey": [{ lv: 10, condImm: ["Очарованный"], name: "Чарующая защита" }],
  "fey-wanderer": [
    { lv: 3, checkBonus: { ab: "cha", from: "wis", min: 1 }, name: "Потустороннее очарование" },
    { lv: 3, choice: { key: "glamourSkill", type: "skill", n: 1, from: ["deception", "performance", "persuasion"], label: "Потустороннее очарование: навык" } },
  ],
  "gloom-stalker": [
    { lv: 3, init: "wis", name: "Угроза из засады" },
    { lv: 3, darkvision: 60, name: "Теневой взор" },
    { lv: 7, saveProf: "wis", name: "Железный разум" },
  ],
  "lore": [{ lv: 3, choice: { key: "loreSkills", type: "skill", n: 3, from: "any", label: "Дополнительные навыки (Коллегия знаний)" } }],
  "battlemaster": [
    { lv: 3, choice: { key: "studentSkill", type: "skill", n: 1, from: "class", label: "Изучающий войну: навык" } },
    { lv: 3, choice: { key: "studentTool", type: "tool", n: 1, from: "artisan", label: "Изучающий войну: ремесленные инструменты" } },
  ],
  "warrior-of-mercy": [{ lv: 3, skills: ["insight", "medicine"], tools: ["Набор травника"], name: "Орудия милосердия" }],
  "valor": [{ lv: 3, armor: ["medium", "shield"], weapons: ["martial"], name: "Боевая подготовка" }],
  "champion": [{ lv: 3, situational: "Преимущество на броски Инициативы и проверки Силы (Атлетика) — «Выдающийся атлет»" }],
  "assassin": [{ lv: 3, situational: "Преимущество на броски Инициативы — «Ликвидация»" }],
  "oath-of-glory": [{ lv: 7, speed: 10, name: "Аура рвения" }],
  "armorer": [{ lv: 3, speed: 5, name: "Модель доспеха" }],
  "aberrant-sorcery": [{ lv: 6, resist: ["Психический"], name: "Психическая защита" }],
  "celestial-patron": [{ lv: 6, resist: ["Излучение"], name: "Сияющая душа" }],
  "greate-old-one-patron": [{ lv: 10, resist: ["Психический"], name: "Ментальный щит" }],
  "land": [
    { lv: 3, choice: { key: "land", type: "single", label: "Тип местности (Круг земли)", options: [
      { id: "0", name: "Засушливая", hint: "сопротивление Огню с 10 ур." }, { id: "1", name: "Полярная", hint: "сопротивление Холоду с 10 ур." },
      { id: "2", name: "Умеренная", hint: "сопротивление Электричеству с 10 ур." }, { id: "3", name: "Тропическая", hint: "сопротивление Яду с 10 ур." }] } },
    { lv: 10, condImm: ["Отравленный"], resistBy: { key: "land", map: { 0: "Огонь", 1: "Холод", 2: "Электричество", 3: "Яд" } }, name: "Покровительство природы" },
  ],
  "bladesinger": [{ lv: 3, situational: "Во время Песни клинка: +ИНТ (мин. +1) к КЗ и +10 футов к Скорости" }],
  "draconic-sorcery": [{ lv: 3, name: "Драконья стойкость" }], // хиты и КЗ считаются в derive
};
// умения базовых классов, влияющие на числа (помимо уже учтённых в derive)
const CLASS_RULES = {
  ranger: [{ lv: 6, speed: 10, noHeavy: true, name: "Вездеходность" }],
  bard: [{ lv: 2, jack: true, name: "Мастер на все руки" }],
};
function activeRules(ch) {
  const c = IDX.cls[ch.classId]; if (!c) return [];
  const out = (CLASS_RULES[c.id] || []).filter(r => ch.level >= r.lv);
  const sub = ch.subclassId && ch.level >= c.subLevel && c.subclasses.find(s => s.id === ch.subclassId);
  if (sub) (SUB_RULES[sub.id] || []).forEach(r => { if (ch.level >= r.lv) out.push(r); });
  return out;
}
function subChoiceSpecs(ch) {
  const c = IDX.cls[ch.classId]; if (!c) return [];
  const specs = activeRules(ch).filter(r => r.choice).map(r => {
    const s = { ...r.choice };
    if (typeof s.options === "function") s.options = s.options(ch);
    if (s.type === "creature") { s.options = wildShapeOptions(ch).map(b => b.id); s.optName = v => (creatureById(v) || {}).name || String(v); s.optSub = v => { const b = creatureById(v); return b ? "ПО " + CR_TXT(b.crNum) + (b.speed && b.speed.fly ? ", полёт" : "") + (b.speed && b.speed.swim ? ", плавание" : "") : ""; }; }
    if (s.type === "skill") s.options = s.from === "any" ? SKILL_IDS : s.from === "class" ? (c.skills.from === "any" ? SKILL_IDS : c.skills.from) : s.from;
    if (s.type === "tool") s.options = toolOptions(s.from);
    if (s.type === "spell") { s.options = spellChoiceOptions(ch, s.spellFilter); s.order = 7.5; s.optName = v => (IDX.spell[v] || {}).name || String(v); s.optSub = v => { const sp = IDX.spell[v]; return sp ? sp.level + "-й ур." : ""; }; }
    if (s.type === "feat") {
      // черты, которые уже есть из других источников, допустимы только если черта повторяемая
      const own = new Set(charFeats(ch).filter(f => !(f.key === s.key || (s.key === "lessons" && /^lessons/.test(f.key)))).map(f => f.feat.id));
      s.options = DATA.feats.filter(f => f.cat === s.featCat && f.id !== ch.style && srcList(ch).includes(f.source) && (f.repeatable || !own.has(f.id))).map(f => f.id);
      s.optName = v => (IDX.feat[v] || {}).name || String(v);
    }
    if (typeof s.n === "function") s.n = s.n(ch);
    if (s.type === "skill") s.optName = v => (SKILLS[v] || {}).name || v;
    if (s.type === "tool") s.optName = v => v;
    return s;
  });
  // фамильяр — необязательный выбор формы, если персонаж может его призвать
  if (typeof familiarAccess === "function" && familiarAccess(ch)) specs.push({ key: "familiar", type: "single", optional: true, label: "Фамильяр: форма (необязательно)", options: familiarOptions(ch).map(f => ({ id: f.id, name: f.name, hint: "ПО " + CR_TXT(f.crNum) })) });
  return specs;
}
function subChoiceLabel(key) { for (const rs of Object.values(SUB_RULES)) for (const r of rs) if (r.choice && r.choice.key === key) return r.choice.label; return "Выбор подкласса"; }
// ---------- таинственные воззвания: требования (уровень, другое воззвание, заговор с уроном) и повторяемость
function invocationByName(name) { return (DATA.special["warlock/invocations"] || []).find(i => i.name === name) || null; }
const INV_REPEATABLE = ["Agonizing Blast", "Eldritch Spear", "Repelling Blast", "Lessons of the First Ones"]; // «Повторяемость» в тексте воззвания
function invocationReq(i) { const r = i.req || ""; return { level: i.level || 0, inv: (r.match(/воззвание «([^»]+)»/) || [])[1] || null, cantrip: /заговор Колдуна, наносящий урон/.test(r), attack: /броском атаки/.test(r) }; }
function warlockDmgCantrips(ch, attackOnly) { return (ch.cantrips || []).filter(id => { const s = IDX.spell[id]; return s && s.level === 0 && s.classes.includes("warlock") && (attackOnly ? s.attack : (s.attack || s.save)) && /\d+к\d+/.test(stripTags(s.html || "")); }); }
function invocationOk(ch, name, list) {
  const i = invocationByName(name); if (!i || !srcList(ch).includes(i.source)) return false; const q = invocationReq(i);
  if (ch.level < q.level) return false;
  if (q.inv && !(list || ch.invocations || []).includes(q.inv)) return false;
  if (q.cantrip && !warlockDmgCantrips(ch, q.attack).length) return false;
  return true;
}
// сколько раз можно взять воззвание: повторяемые с заговором — по числу подходящих заговоров, «Уроки древних» — без ограничения
function invocationCap(ch, name) { const i = invocationByName(name); if (!i || !INV_REPEATABLE.includes(i.en)) return 1; const q = invocationReq(i); return q.cantrip ? Math.max(1, warlockDmgCantrips(ch, q.attack).length) : 99; }
function subOpt(ch) { return ch.subOpt || (ch.subOpt = {}); }

// группы заклинаний подкласса (у Круга земли — 4 таблицы по типам местности)
function subSpellGroups(sub) {
  if (!sub || !sub.alwaysSpells) return [];
  const rows = sub.alwaysSpells.filter(r => r.from !== "Сотворение заклинаний"); // таблица заклинаний подкласса, а не таблица ячеек
  const groups = []; let g = null, prev = 99;
  rows.forEach(r => { if (!g || r.level <= prev) { g = []; groups.push(g); } g.push(r); prev = r.level; });
  return groups;
}
function subAlwaysRows(ch, sub) {
  const groups = subSpellGroups(sub); if (groups.length <= 1) return groups[0] || [];
  const k = (ch.subOpt || {}).land; return k != null && groups[+k] ? groups[+k] : [];
}
// заклинания «всегда подготовлено» из текста умений класса и подкласса (Кара паладина, Разрушитель заклинаний и т. п.)
function featureAlwaysSpells(features, L) {
  const out = [];
  features.forEach(f => {
    if (f.level > L || /^Сотворение заклинаний|^Магия договора/.test(f.title)) return;
    (f.html || "").split(/(?<=[.!?])\s+|<\/p>/).forEach(sent => {
      if (!/всегда\s+(?:\S+\s+){0,3}подготовлен/i.test(stripTags(sent))) return;
      [...sent.matchAll(/data-spell="(\d+)"/g)].forEach(m => out.push({ id: +m[1], from: f.title, level: f.level }));
    });
  });
  return out;
}

// заклинания, которые уже «всегда подготовлены» (класс, подкласс, вид, черты) — их не нужно и нельзя занимать обычным слотом
function alwaysSpellIds(ch) {
  const c = IDX.cls[ch.classId]; const L = ch.level; const out = new Set();
  if (c) {
    featureAlwaysSpells(c.features, L).forEach(r => out.add(r.id));
    const sub = ch.subclassId && L >= c.subLevel && c.subclasses.find(s => s.id === ch.subclassId);
    if (sub) { subAlwaysRows(ch, sub).forEach(r => { if (L >= r.level) r.ids.forEach(id => out.add(id)); }); featureAlwaysSpells(sub.features, L).forEach(r => out.add(r.id)); }
  }
  const sp = IDX.sp[ch.speciesId]; if (sp) speciesSpells(sp, ch.sp.variant).forEach(r => { if (L >= r.level) out.add(r.id); });
  choiceAlwaysSpells(ch).forEach(r => out.add(r.id));
  return out;
}
// ---------- уровень, с которого действует особенность вида («Начиная с 5-го уровня персонажа…»)
function traitMinLevel(t) {
  const m = stripTags(t.html || "").match(/^(?:Начиная с|Достигнув|По достижении|Когда вы достигаете|С) (\d+)-го уровня/i);
  return m ? +m[1] : 1;
}
const DMG_TYPES = [["Кислот", "Кислота"], ["Дробящ", "Дробящий"], ["Холод", "Холод"], ["Огн", "Огонь"], ["Силов", "Силовое поле"], ["Электричеств", "Электричество"], ["Некротическ", "Некротическая энергия"], ["Колющ", "Колющий"], ["Яд", "Яд"], ["Психическ", "Психический"], ["Излучени", "Излучение"], ["Рубящ", "Рубящий"], ["Звук", "Звук"]];
function dmgTypesIn(txt) { return DMG_TYPES.filter(([stem]) => new RegExp("(?:^|[\\s(«])" + stem, "i").test(txt)).map(x => x[1]); }

// ---------- лимиты выборов
// Каждая запись: path — где хранится выбор в персонаже, max — сколько нужно (и можно) выбрать,
// ok(v) — допустим ли элемент сейчас, label/step/key — для сообщений и перехода к полю.
function choiceLimits(ch) {
  const out = []; const c = IDX.cls[ch.classId]; const L = ch.level; const S = srcList(ch);
  const add = o => out.push(o);
  const always = alwaysSpellIds(ch);
  const spellOk = (list, lo, hi, book) => id => { const s = IDX.spell[id]; return !!s && s.classes.includes(list) && s.level >= lo && s.level <= hi && S.includes(s.source) && (book || !always.has(+id)); };
  add({ path: "languages", max: 2, step: "species", key: "languages", label: "Языки", ok: v => !!v && v !== "Общий" });
  if (!c) return out;
  const m = c.meta; const skillFrom = c.skills.from === "any" ? SKILL_IDS : c.skills.from;
  add({ path: "classSkills", max: c.skills.n, step: "features", key: "classSkills", label: "Навыки класса", ok: k => skillFrom.includes(k) });
  // экспертность — только в навыках, которыми персонаж владеет (без учёта самой экспертности)
  const prof = skillProfs({ ...ch, expertise: {} }).prof;
  const expLv = Object.keys(m.expertise || {});
  expLv.forEach(l => add({ path: "expertise." + l, max: L >= +l ? m.expertise[l] : 0, step: "features", key: "expertise:" + l, label: "Экспертность (" + l + " ур.)", ok: k => !!prof[k] }));
  if (m.scholar) add({ path: "expertise.scholar", max: L >= m.scholar.level ? 1 : 0, step: "features", key: "expertise:scholar", label: "Академические знания (экспертность)", ok: k => !!prof[k] && m.scholar.skills.includes(k) });
  const mc = masteryCount(ch);
  if (m.mastery) { const okW = masteryWeapons(ch).map(e => e.id); add({ path: "masteries", max: mc, step: "features", key: "masteries", label: "Оружейное мастерство", ok: id => okW.includes(+id) }); }
  if (m.tools && m.tools.choose) { const opts = toolOptions(m.tools.choose.from); add({ path: "classTools", max: m.tools.choose.n, step: "features", key: "classTools", label: "Инструменты класса", ok: t => opts.includes(t) }); }
  add({ path: "langExtra", max: langSlots(ch), step: "features", key: "langExtra", label: "Дополнительные языки класса", ok: l => !!l && !ch.languages.includes(l) && l !== "Общий" });
  { const n = m.invocations ? tableNum(c, L, m.invocations.col) : 0; add({ path: "invocations", max: n, order: 6.5, step: "features", key: "invocations", label: "Таинственные воззвания", ok: (v, list) => invocationOk(ch, v, list), exists: v => !!invocationByName(v), dupCap: v => invocationCap(ch, v), selfDep: true }); }
  { let n = 0; if (m.metamagic) for (const l in m.metamagic) if (L >= +l) n += m.metamagic[l]; const okM = (DATA.special["sorcerer/metamagic"] || []).map(i => i.name); add({ path: "metamagic", max: n, step: "features", key: "metamagic", label: "Метамагия", ok: v => okM.includes(v) }); }
  { const bm = ch.subclassId === "battlemaster" && c.id === "fighter" && L >= 3; const n = bm ? 3 + (L >= 7 ? 2 : 0) + (L >= 10 ? 2 : 0) + (L >= 15 ? 2 : 0) : 0; const okM = (DATA.special["fighter/maneuvers"] || []).map(i => i.name); add({ path: "maneuvers", max: n, step: "features", key: "maneuvers", label: "Боевые приёмы", ok: v => okM.includes(v) }); }
  const alt = m.style && m.style.alt;
  if (alt) add({ path: "altCantrips", max: ch.style === alt.id && L >= m.style.level ? alt.n : 0, step: "spells", key: "altCantrips", label: alt.name + ": заговоры", ok: spellOk(alt.cls, 0, 0) });
  const ci = castInfo(ch);
  add({ path: "cantrips", max: ci ? ci.cantrips : 0, step: "spells", key: "cantrips", label: "Заговоры", ok: ci ? spellOk(ci.list, 0, 0) : () => false });
  if (ci && ci.spellbook) {
    add({ path: "spells", max: ci.bookSize, step: "spells", key: "spellbook", label: "Заклинания в книге", ok: spellOk(ci.list, 1, ci.maxLevel, true) });
    const inBook = id => ch.spells.includes(id);
    add({ path: "prepared", max: Math.min(ci.prepared, ch.spells.filter(spellOk(ci.list, 1, ci.maxLevel)).length || ci.prepared), hardMax: ci.prepared, step: "spells", key: "prepared", label: "Подготовленные заклинания", ok: id => inBook(id) && spellOk(ci.list, 1, ci.maxLevel)(id) });
  } else {
    add({ path: "spells", max: ci && ci.maxLevel > 0 ? ci.prepared : 0, step: "spells", key: "spells", label: "Подготовленные заклинания", ok: ci ? spellOk(ci.list, 1, ci.maxLevel) : () => false });
    add({ path: "prepared", max: 0, step: "spells", key: "spells", label: "Подготовленные заклинания", ok: () => false, discard: true, quiet: true });
  }
  // выборы подкласса (навык Странника фей, местность Круга земли…)
  const specs = subChoiceSpecs(ch); const known = new Set(specs.map(s => s.key));
  specs.forEach(s => {
    if (s.type === "single") return; // одиночный — проверяется в validate
    add({ path: "subOpt." + s.key, max: s.n, step: "features", key: "sub:" + s.key, label: s.label, order: s.order, ok: v => s.options.some(o => String(o) === String(v)), exists: s.type === "creature" ? (v => !!creatureById(v)) : s.type === "spell" ? (v => !!IDX.spell[v]) : s.type === "feat" ? (v => !!IDX.feat[v]) : s.type === "skill" ? (v => !!SKILLS[v]) : undefined });
  });
  Object.keys(ch.subOpt || {}).forEach(k => { if (!known.has(k) && Array.isArray(ch.subOpt[k])) add({ path: "subOpt." + k, max: 0, step: "features", key: "sub:" + k, label: subChoiceLabel(k), ok: () => false }); });
  return out;
}

// оружие, для которого можно взять мастерство
function masteryWeapons(ch) {
  const c = IDX.cls[ch.classId]; if (!c || !c.meta.mastery) return [];
  const wp = weaponProf(ch);
  let w = Object.values(IDX.eq).filter(e => /weapon/.test(e.group) && e.mastery && isProfWeapon(ch, e, wp));
  if (c.meta.mastery.filter === "melee") w = w.filter(e => /melee/.test(e.group));
  return w;
}

// ---------- нормализация: убрать недопустимое и лишнее, отложить это в ch.stash, вернуть отложенное, когда снова можно
// Четыре разных механизма (раньше смешивались в одном флаге silent):
//   quiet   — не показывать изменение пользователю;
//   disable — выбор сейчас недоступен (ok(v) = false или превышен лимит) → значение ОТКЛАДЫВАЕТСЯ в ch.stash;
//   stash   — отложенное возвращается при opts.restore, когда снова допустимо и есть место;
//   discard — значение некорректно навсегда (нет в данных, дубль, поле не используется классом) → удаляется без сохранения.
// Зависимости разрешаются по порядку: владения навыками → выборы подкласса → экспертность → … → книга → подготовленные.
// После каждого изменения лимиты пересчитываются, поэтому лимит подготовленных считается по уже восстановленной книге.
function normOrder(p) {
  if (p === "languages") return 0; if (p === "classSkills") return 1; if (p.startsWith("subOpt.")) return 2;
  if (p.startsWith("expertise.")) return 3; if (p === "langExtra") return 4; if (p === "cantrips" || p === "altCantrips") return 6;
  if (p === "spells") return 7; if (p === "prepared") return 8; return 5;
}
function normalize(ch, opts = {}) {
  const changes = []; const cid = ch.classId || "_";
  ch.stash = ch.stash || {}; const st = ch.stash[cid] || (ch.stash[cid] = {});
  const same = (a, b) => String(a) === String(b);
  const done = new Set(); let limits = choiceLimits(ch);
  for (;;) {
    const lim = limits.filter(l => !done.has(l.path)).sort((a, b) => (a.order ?? normOrder(a.path)) - (b.order ?? normOrder(b.path)))[0];
    if (!lim) break; done.add(lim.path);
    const exists = lim.exists || (() => true);
    const cap = lim.hardMax ?? lim.max;
    const cur = (getPath(ch, lim.path) || []).slice(); const keep = [], stashed = [], dropped = [];
    for (const v of cur) {
      const copies = keep.filter(x => same(x, v)).length + stashed.filter(x => same(x, v)).length;
      if (copies >= (lim.dupCap ? lim.dupCap(v) : 1)) { dropped.push(v); continue; } // дубль (сверх допустимого числа повторов)
      if (lim.discard || !exists(v)) { dropped.push(v); continue; }
      if (!lim.ok(v, cur) || keep.length >= cap) stashed.push(v); else keep.push(v);
    }
    // требования внутри одного списка (воззвание требует другое воззвание): проверяем по тому, что реально остаётся
    if (lim.selfDep) for (let moved = true; moved;) { moved = false; for (let i = keep.length - 1; i >= 0; i--) if (!lim.ok(keep[i], keep)) { stashed.push(keep.splice(i, 1)[0]); moved = true; } }
    const restored = [];
    const oldSt = st[lim.path] || [];
    if (opts.restore && !lim.discard && keep.length < lim.max && (oldSt.length || (lim.selfDep && stashed.length))) {
      // кандидаты: отложенное раньше (+ при зависимостях внутри списка — только что снятое, чтобы место не пустовало);
      // несколько проходов: отложенное, зависящее от другого отложенного, возвращается после него
      const pool = [...oldSt.map(v => ({ v, fresh: false })), ...(lim.selfDep ? stashed.map(v => ({ v, fresh: true })) : [])];
      for (let added = true; added && keep.length < lim.max;) {
        added = false;
        for (const p of pool) {
          if (p.used || keep.length >= lim.max) continue; const v = p.v;
          if (exists(v) && lim.ok(v, keep) && keep.filter(x => same(x, v)).length < (lim.dupCap ? lim.dupCap(v) : 1)) {
            keep.push(v); p.used = true; added = true;
            if (p.fresh) stashed.splice(stashed.findIndex(x => same(x, v)), 1); else restored.push(v);
          }
        }
      }
    }
    const old = st[lim.path] || [];
    // отложенное, которое не вернули и не держим сейчас (с учётом повторяемых вариантов — по количеству копий)
    const left = oldSt.slice(); restored.forEach(v => { const i = left.findIndex(x => same(x, v)); if (i >= 0) left.splice(i, 1); });
    const nextStash = [...stashed, ...left.filter(v => exists(v) && (lim.dupCap ? true : !keep.some(x => same(x, v)) && !stashed.some(x => same(x, v))))];
    const stashChanged = nextStash.length !== old.length || nextStash.some((v, i) => !same(v, old[i]));
    if (lim.discard) delete st[lim.path]; else if (nextStash.length) st[lim.path] = nextStash; else delete st[lim.path];
    if (stashed.length || dropped.length || restored.length) {
      setPath(ch, lim.path, keep);
      if (!lim.quiet || restored.length) changes.push({ path: lim.path, label: lim.label, removed: [...stashed, ...dropped], stashed, dropped, restored });
      limits = choiceLimits(ch); // зависимые лимиты пересчитываются по новому состоянию
    } else if (stashChanged) limits = choiceLimits(ch);
  }
  // боевой стиль: недоступен до нужного уровня — откладываем
  const c = IDX.cls[ch.classId];
  if (c && c.meta.style) {
    if (ch.style && ch.level < c.meta.style.level) { st.style = ch.style; changes.push({ path: "style", label: "Боевой стиль", removed: [ch.style], stashed: [ch.style], dropped: [], restored: [] }); ch.style = null; }
    else if (!ch.style && opts.restore && st.style && ch.level >= c.meta.style.level) { ch.style = st.style; delete st.style; changes.push({ path: "style", label: "Боевой стиль", removed: [], stashed: [], dropped: [], restored: [ch.style] }); }
  }
  if (!Object.keys(st).length) delete ch.stash[cid];
  if (!Object.keys(ch.stash).length) delete ch.stash;
  return changes;
}
// что изменится, если применить fn к персонажу (для подтверждения перед сменой уровня/класса)
function previewChange(ch, fn) {
  const tmp = JSON.parse(JSON.stringify(ch)); fn(tmp);
  const ch2 = normalize(tmp, { restore: true });
  // что после изменения придётся выбрать заново (нечего вернуть из отложенного) — показывается ДО подтверждения
  const was = new Set(validate(ch).filter(i => i.sev === "error").map(i => i.key + "|" + i.kind));
  const need = validate(tmp).filter(i => i.sev === "error" && i.kind === "missing" && !was.has(i.key + "|missing"));
  return { after: tmp, changes: ch2, need };
}
function changeItemName(path, v) {
  if (/spells|cantrips|prepared|altCantrips/.test(path)) return (IDX.spell[v] || {}).name || v;
  if (path === "masteries") return (IDX.eq[v] || {}).name || v;
  if (path === "style") return (IDX.feat[v] || {}).name || v;
  if (/expertise|classSkills/.test(path)) return (SKILLS[v] || {}).name || v;
  if (/^subOpt\./.test(path)) { if (SKILLS[v]) return SKILLS[v].name; if (/spellMastery|signature/.test(path)) return (IDX.spell[v] || {}).name || v; if (/style2|lessons/.test(path)) return (IDX.feat[v] || {}).name || v; }
  return String(v).replace(/^(Музыкальный инструмент|Игровой набор): /, "");
}

// ---------- валидатор
// sev: error — нарушает правила или не хватает обязательного; warning — допустимо, но неудачно; info — пояснение.
function validate(ch) {
  const out = []; const c = IDX.cls[ch.classId]; const L = ch.level; const S = srcList(ch);
  const push = (sev, o) => out.push({ sev, ...o });
  const missing = (step, key, title, n, max, extra = {}) => push("error", { kind: "missing", step, key, title, n, max, reason: "Не выбрано", fix: "auto", ...extra });
  if (!(Number.isInteger(L) && L >= 1 && L <= 20)) push("error", { kind: "bad", step: "class", key: "class", title: "Уровень персонажа", reason: "Уровень должен быть от 1 до 20", cur: L, allowed: "1–20" });
  // класс / подкласс
  if (!c) missing("class", "class", "Класс");
  else {
    if (!S.includes(c.source)) push("error", { kind: "source", step: "class", key: "class", title: "Класс из выключенной книги", reason: "Класс «" + c.name + "» из книги, которая не подключена", cur: DATA.sources[c.source] || c.source, allowed: "включите книгу или выберите другой класс" });
    const sub = c.subclasses.find(s => s.id === ch.subclassId);
    if (ch.subclassId && !sub) push("error", { kind: "bad", step: "class", key: "subclass", title: "Неизвестный подкласс", reason: "Подкласс не найден в данных", cur: ch.subclassId, fix: "trim" });
    if (L >= c.subLevel && !sub) missing("class", "subclass", "Подкласс");
    if (sub && !S.includes(sub.source)) push("error", { kind: "source", step: "class", key: "subclass", title: "Подкласс из выключенной книги", reason: "«" + sub.name + "» из книги, которая не подключена", cur: DATA.sources[sub.source] || sub.source });
    if (sub && L < c.subLevel) push("info", { step: "class", key: "subclass", title: "Подкласс пока не действует", reason: "«" + sub.name + "» начнёт действовать с " + c.subLevel + "-го уровня" });
  }
  // предыстория
  const bg = IDX.bg[ch.bgId];
  if (!bg) missing("background", "bg", "Предыстория");
  else {
    if (!S.includes(bg.source)) push("error", { kind: "source", step: "background", key: "bg", title: "Предыстория из выключенной книги", reason: "«" + bg.name + "»", cur: DATA.sources[bg.source] || bg.source });
    if (bg.featCat && !ch.bgFeat) missing("background", "bgFeat", "Черта предыстории");
    if (bg.toolChoice && !ch.bgTool) missing("background", "bgTool", "Инструмент предыстории");
    if (bg.toolChoice && ch.bgTool && !toolOptions(bg.toolChoice.from).includes(ch.bgTool)) push("error", { kind: "bad", step: "background", key: "bgTool", title: "Инструмент предыстории", reason: "Этот инструмент предыстория не даёт", cur: ch.bgTool, fix: "trim" });
  }
  // вид
  const sp = IDX.sp[ch.speciesId];
  if (!sp) missing("species", "species", "Вид");
  else {
    if (!S.includes(sp.source)) push("error", { kind: "source", step: "species", key: "species", title: "Вид из выключенной книги", reason: "«" + sp.name + "»", cur: DATA.sources[sp.source] || sp.source });
    const spSpecs = speciesChoiceSpecs(sp, ch.sp.variant);
    const oneOfSet = g => spSpecs.filter(x => x.oneOf === g && ch.sp[x.key]);
    const oneOfDone = new Set();
    spSpecs.forEach(s => {
      const v = ch.sp[s.key];
      if (s.oneOf) { // группа «одно из»: нужен ровно один выбор из ключей группы
        if (oneOfDone.has(s.oneOf)) return; oneOfDone.add(s.oneOf);
        const set = oneOfSet(s.oneOf), grp = spSpecs.filter(x => x.oneOf === s.oneOf);
        if (!set.length) return missing("species", "sp:" + s.key, grp.map(speciesSpecText).join(" или "));
        if (set.length > 1) return push("error", { kind: "excess", step: "species", key: "sp:" + set[1].key, title: grp.map(speciesSpecText).join(" или "), reason: "Вид даёт только одно из этого: выберите навык или инструмент, второе уберите", cur: set.length, allowed: 1 });
        const x = set[0]; if (x.type === "skill" && !x.options.includes(ch.sp[x.key])) push("error", { kind: "bad", step: "species", key: "sp:" + x.key, title: speciesSpecText(x), reason: "Этот навык вид не даёт", cur: (SKILLS[ch.sp[x.key]] || {}).name || ch.sp[x.key] });
        return;
      }
      if (!v) missing("species", "sp:" + s.key, speciesSpecText(s));
      else if (s.type === "skill" && !s.options.includes(v)) push("error", { kind: "bad", step: "species", key: "sp:" + s.key, title: speciesSpecText(s), reason: "Этот навык вид не даёт", cur: (SKILLS[v] || {}).name || v });
      else if (s.type === "ability" && !s.options.includes(v)) push("error", { kind: "bad", step: "species", key: "sp:" + s.key, title: speciesSpecText(s), reason: "Недопустимая характеристика", cur: v });
    });
  }
  // языки и списки с лимитами
  choiceLimits(ch).forEach(lim => {
    if (!lim.max && !(getPath(ch, lim.path) || []).length) return;
    const arr = getPath(ch, lim.path) || []; const bad = arr.filter(v => !lim.ok(v));
    const dup = arr.filter((v, i) => arr.slice(0, i).filter(x => String(x) === String(v)).length >= (lim.dupCap ? lim.dupCap(v) : 1)).length;
    const max = lim.hardMax ?? lim.max;
    if (bad.length) push("error", { kind: "invalid", step: lim.step, key: lim.key, title: lim.label + ": недоступный выбор", reason: "Сейчас это выбрать нельзя (уровень, класс, книги или условия)", cur: bad.map(v => changeItemName(lim.path, v)).join(", "), allowed: lim.max ? "до " + lim.max : "ничего", fix: "trim", n: arr.length, max: lim.max });
    else if (arr.length > max) push("error", { kind: "excess", step: lim.step, key: lim.key, title: lim.label + ": выбрано больше, чем можно", reason: "Лимит на " + L + "-м уровне — " + max, cur: arr.length, allowed: max, fix: "trim", n: arr.length, max });
    else if (dup) push("error", { kind: "dup", step: lim.step, key: lim.key, title: lim.label + ": повтор", reason: "Один и тот же вариант выбран дважды", fix: "trim" });
    else if (arr.length < lim.max) missing(lim.step, lim.key, lim.label, arr.length, lim.max);
  });
  // одиночные выборы класса и подкласса
  if (c) {
    const m = c.meta;
    if (m.order && !ch.order) missing("features", "order", m.order.feature);
    if (m.order && ch.order && !m.order.options.some(o => o.id === ch.order)) push("error", { kind: "bad", step: "features", key: "order", title: m.order.feature, reason: "Неизвестный вариант", cur: ch.order, fix: "trim" });
    if (m.style && L >= m.style.level) {
      if (!ch.style) missing("features", "style", "Боевой стиль");
      else if (ch.style !== (m.style.alt || {}).id && !(IDX.feat[ch.style] && IDX.feat[ch.style].cat === "fighting")) push("error", { kind: "bad", step: "features", key: "style", title: "Боевой стиль", reason: "Это не черта боевого стиля", cur: (IDX.feat[ch.style] || {}).name || ch.style });
    }
    { const sm = ((ch.subOpt || {}).spellMastery || []).map(id => (IDX.spell[id] || {}).level).sort().join(","); if (ch.classId === "wizard" && L >= 18 && ((ch.subOpt || {}).spellMastery || []).length === 2 && sm !== "1,2") push("error", { kind: "bad", step: "features", key: "sub:spellMastery", title: "Мастерство заклинателя", reason: "Нужно одно заклинание 1-го уровня и одно 2-го уровня", cur: sm, allowed: "1,2", fix: "trim" }); }
    subChoiceSpecs(ch).filter(s => s.type === "single" && !s.optional).forEach(s => { const v = subOpt(ch)[s.key]; if (v == null || !s.options.some(o => o.id === String(v))) missing("features", "sub:" + s.key, s.label); });
    // повышения характеристик и черты
    [...c.asiLevels, c.epicLevel].filter(l => l <= L).forEach(l => {
      const a = ch.asi[l]; const label = (l === c.epicLevel ? "Эпический дар" : "Увеличение характеристик") + " (" + l + " ур.)";
      const aType = a && (a.type || (l === c.epicLevel ? "feat" : "asi"));
      const ok = a && ((aType === "asi" && a.a1 && ((a.mode || "2") !== "11" || (a.a2 && a.a2 !== a.a1))) || (aType === "feat" && a.feat));
      if (!ok) { missing("features", "asi:" + l, label); return; }
      if (aType === "asi" && l === c.epicLevel) push("error", { kind: "bad", step: "features", key: "asi:" + l, title: label, reason: "На " + l + "-м уровне выбирается черта Эпического дара", fix: null });
      if (aType === "feat") {
        const f = IDX.feat[a.feat];
        if (!f) push("error", { kind: "bad", step: "features", key: "asi:" + l, title: label, reason: "Черта не найдена", cur: a.feat });
        else {
          if (l === c.epicLevel && f.cat !== "epic") push("error", { kind: "bad", step: "features", key: "asi:" + l, title: label, reason: "Здесь нужна черта Эпического дара", cur: f.name });
          if (l !== c.epicLevel && !["general", "origin", "fighting"].includes(f.cat)) push("error", { kind: "bad", step: "features", key: "asi:" + l, title: label, reason: "Эпический дар можно взять только на " + c.epicLevel + "-м уровне", cur: f.name });
          if (f.cat === "fighting" && !(m.style)) push("error", { kind: "bad", step: "features", key: "asi:" + l, title: label, reason: "Черты боевого стиля доступны только классам с умением «Боевой стиль»", cur: f.name });
          if ((f.minLevel || 0) > l) push("error", { kind: "bad", step: "features", key: "asi:" + l, title: label, reason: "Черта требует " + f.minLevel + "-го уровня", cur: f.name });
          if (!S.includes(f.source)) push("error", { kind: "source", step: "features", key: "asi:" + l, title: label, reason: "Черта из выключенной книги", cur: f.name });
        }
      }
    });
  }
  // черты: условия, повторы, выборы внутри черт
  const feats = charFeats(ch); const AS = abilityScores(ch).scores; const seenF = {};
  feats.forEach(fe => {
    const f = fe.feat; seenF[f.id] = (seenF[f.id] || 0) + 1;
    if (seenF[f.id] === 2 && !f.repeatable) push("error", { kind: "dup", step: "features", key: "feat:" + fe.key + ":", title: "Черта «" + f.name + "» взята дважды", reason: "Эту черту нельзя брать больше одного раза", cur: 2, allowed: 1 });
    if (fe.level && !featReqOkAt(ch, f, fe.level)) push("error", { kind: "req", step: "features", key: "asi:" + fe.level, title: "Черта «" + f.name + "»: не выполнены требования", reason: f.req || "Требования черты", cur: f.req ? requirementCur(f, AS) : "" });
    featChoiceReqs(ch, fe).forEach(r => {
      if (r.over) push("error", { kind: "excess", step: "features", key: r.key, title: r.text + ": выбрано больше, чем можно", cur: r.n, allowed: r.max, n: r.n, max: r.max, fix: "trim" });
      else if (!r.done) missing("features", r.key, r.text, r.n, r.max);
    });
  });
  // характеристики
  const b = baseScores(ch); const vals = ABILITIES.map(a => b[a.id]); const nb = vals.filter(v => v != null).length;
  if (nb < 6) missing("abilities", "scores", "Значения характеристик", nb, 6);
  else {
    if (vals.some(v => !Number.isFinite(v) || v < 3 || v > 18)) push("error", { kind: "bad", step: "abilities", key: "scores", title: "Значения характеристик", reason: "Базовое значение должно быть от 3 до 18", cur: vals.join(", ") });
    if (ch.abilityMethod === "standard") { const s = vals.slice().sort((x, y) => y - x).join(","); if (s !== STANDARD_ARRAY.join(",")) push("error", { kind: "bad", step: "abilities", key: "scores", title: "Стандартный набор", reason: "Значения должны быть 15, 14, 13, 12, 10, 8 — каждое по одному разу", cur: vals.join(", "), allowed: STANDARD_ARRAY.join(", "), fix: null }); }
    if (ch.abilityMethod === "pointbuy") { const sp2 = pointsSpent(ch.pointBuy); if (vals.some(v => v < 8 || v > 15)) push("error", { kind: "bad", step: "abilities", key: "scores", title: "Покупка за очки", reason: "Каждое значение — от 8 до 15", cur: vals.join(", ") }); if (sp2 > 27) push("error", { kind: "excess", step: "abilities", key: "scores", title: "Покупка за очки: потрачено больше 27 очков", cur: sp2, allowed: 27, n: sp2, max: 27 }); else if (sp2 < 27) push("info", { step: "abilities", key: "scores", title: "Покупка за очки", reason: "Осталось неистраченных очков: " + (27 - sp2) }); }
    if (ch.abilityMethod === "roll" && ch.rolls && ch.rolls.length === 6) { const r = ch.rolls.map(x => x.total).sort((x, y) => y - x).join(","); if (vals.slice().sort((x, y) => y - x).join(",") !== r) push("error", { kind: "bad", step: "abilities", key: "scores", title: "Броски кубиков", reason: "Значения должны совпадать с выброшенными", cur: vals.join(", "), allowed: r }); }
  }
  if (bg && ch.bgMode === "21") {
    if (!ch.bgPlus2 || !ch.bgPlus1) missing("abilities", "bgBonus", "Бонусы предыстории +2/+1");
    else if (ch.bgPlus2 === ch.bgPlus1 || !bg.abilities.includes(ch.bgPlus2) || !bg.abilities.includes(ch.bgPlus1)) push("error", { kind: "bad", step: "abilities", key: "bgBonus", title: "Бонусы предыстории", reason: "+2 и +1 — к двум разным характеристикам из списка предыстории", cur: [ch.bgPlus2, ch.bgPlus1].map(x => (AB[x] || {}).short || x).join(" / "), allowed: bg.abilities.map(x => AB[x].short).join(", "), fix: "auto" });
  }
  // снаряжение
  if (c && !ch.equipClass) missing("equipment", "equipClass", "Снаряжение класса");
  if (bg && !ch.equipBg) missing("equipment", "equipBg", "Снаряжение предыстории");
  if (!ch.name) missing("details", "name", "Имя персонажа");
  // предупреждения и проверки чисел — по рассчитанному листу
  let d = null; try { d = derive(ch); } catch (e) { push("error", { kind: "bad", step: "sheet", key: "", title: "Ошибка расчёта", reason: String(e && e.message || e) }); }
  if (d) {
    const bad = badNumbers(d); if (bad.length) push("error", { kind: "nan", step: "sheet", key: "", title: "Некорректные числа в листе", reason: "Расчёт дал NaN / undefined / Infinity", cur: bad.slice(0, 6).join(", ") });
    if (d.acOpts.some(o => o.untrained)) push("warning", { step: "equipment", key: "equipClass", title: "Доспех без тренированности", reason: "Такой доспех не учитывается в КЗ: без тренированности — помеха на проверки, спасброски и атаки по Силе и Ловкости, нельзя творить заклинания", cur: d.acOpts.filter(o => o.untrained).map(o => o.armor.name).join(", ") });
    if (d.acBest.armor && d.acBest.armor.strReq && d.S.str != null && d.S.str < d.acBest.armor.strReq) push("warning", { step: "equipment", key: "equipClass", title: "Не хватает Силы для доспеха", reason: d.acBest.armor.name + " требует Силы " + d.acBest.armor.strReq + " — Скорость −10 футов", cur: "Сила " + d.S.str, allowed: d.acBest.armor.strReq });
    if (c && c.primary && c.primary.every(a => (d.S[a] || 0) < 13)) push("warning", { step: "abilities", key: "scores", title: "Основная характеристика ниже 13", reason: "Классу «" + c.name + "» важна характеристика " + c.primary.map(a => AB[a].name).join(" или ") + "; с низким значением персонаж будет слабее" });
    if (d.M.con < 0) push("warning", { step: "abilities", key: "scores", title: "Отрицательный модификатор Телосложения", reason: "Меньше хитов на каждом уровне" });
    const sk = d.skillProf; Object.keys(sk.why).forEach(k => { if (sk.why[k].length > 1) push("warning", { step: "features", key: "classSkills", title: "Повторное владение: " + SKILLS[k].name, reason: "Владение получено несколько раз (" + sk.why[k].join(", ") + ") — второе ничего не даёт; лучше выбрать другой навык" }); });
    const unl = (d.spTraits || []).filter(t => !t.active); if (unl.length) push("info", { step: "species", key: "species", title: "Особенности вида на более высоком уровне", reason: unl.map(t => "«" + t.name + "» — с " + t.minLevel + "-го уровня").join("; ") });
  }
  const st = (ch.stash || {})[ch.classId || "_"]; const nSt = st ? Object.values(st).reduce((s, v) => s + (Array.isArray(v) ? v.length : 1), 0) : 0;
  if (nSt) push("info", { step: "features", key: "", title: "Отложенные выборы", reason: "Сохранено выборов, недоступных на этом уровне: " + nSt + ". Они вернутся, когда уровень снова станет достаточным." });
  return out;
}
function featReqOkAt(ch, f, lvl) {
  if ((f.minLevel || 0) > lvl) return false;
  // требование к характеристике проверяем по значениям ДО этой черты (без её собственного +1)
  const tmp = JSON.parse(JSON.stringify(ch)); Object.keys(tmp.asi).forEach(l => { if (+l >= lvl) delete tmp.asi[l]; });
  const S = abilityScores(tmp).scores;
  if (!featReqOk(f, S)) return false;
  if (/Тренированность со Средними доспехами/i.test(f.req || "") && !armorTraining(tmp).has("medium")) return false;
  if (/Тренированность с Лёгкими доспехами/i.test(f.req || "") && !armorTraining(tmp).has("light")) return false;
  if (/Сотворение заклинаний|Магия договора|способность сотворять хотя бы одно заклинание/i.test(f.req || "") && !castInfo(tmp) && !collectSpells(tmp, derive(tmp)).some(k => k.spell.level > 0)) return false;
  return true;
}
function requirementCur(f, S) { const abs = ABILITIES.filter(a => (f.req || "").includes(a.name)); return abs.map(a => a.name + " " + (S[a.id] ?? "—")).join(", "); }
function badNumbers(d) {
  const out = []; const chk = (k, v) => { if (v === undefined || v === null || (typeof v === "number" && !Number.isFinite(v))) out.push(k); };
  chk("КЗ", d.ac); chk("Инициатива", d.init); chk("Скорость", d.speed); chk("Бонус владения", d.pb); chk("Пассивное восприятие", d.passive);
  if (d.cls && d.S.con != null) chk("Хиты", d.hp);
  ABILITIES.forEach(a => { if (d.S[a.id] != null) { chk(a.short, d.M[a.id]); chk("Спасбросок " + a.short, d.saves[a.id].val); } });
  SKILL_IDS.forEach(k => chk(SKILLS[k].name, d.skills[k].val));
  d.attacks.forEach(a => { if (a.atk != null) chk("Атака " + a.name, a.atk); if (/NaN|undefined/.test(String(a.dmg))) out.push("Урон " + a.name); });
  if (d.cast) { chk("Сл заклинаний", d.spellDC); chk("Атака заклинанием", d.spellAtk); }
  return out;
}
// совместимость: прежний список «что не выбрано» = все ошибки
function todos(ch) {
  return validate(ch).filter(i => i.sev === "error").map(i => {
    const text = i.kind === "missing" ? i.title : i.title + (i.cur != null && i.kind !== "excess" ? " (" + i.cur + ")" : "");
    return i.n != null && i.max != null ? { step: i.step, key: i.key, text, n: i.n, max: i.max, kind: i.kind } : { step: i.step, key: i.key, text, kind: i.kind };
  });
}
// безопасное исправление: убрать недопустимое/лишнее (в отложенные), затем дозаполнить недостающее
function autoFix(ch) {
  normalize(ch, { restore: true });
  if (ch.bgId && IDX.bg[ch.bgId] && ch.bgMode === "21") { const bg = IDX.bg[ch.bgId]; if (!bg.abilities.includes(ch.bgPlus2) || !bg.abilities.includes(ch.bgPlus1) || ch.bgPlus1 === ch.bgPlus2) { ch.bgPlus2 = null; ch.bgPlus1 = null; } }
  const c = IDX.cls[ch.classId]; if (c && ch.subclassId && !c.subclasses.some(s => s.id === ch.subclassId)) ch.subclassId = null;
  for (let i = 0; i < 4; i++) { autoStep(ch, "all"); normalize(ch); if (!validate(ch).some(x => x.sev === "error" && x.kind !== "missing")) break; }
  return ch;
}

// ---------- смена класса: выборы прежнего класса откладываются целиком и возвращаются, если класс выбрать снова
const CLASS_FIELDS = ["subclassId", "classSkills", "expertise", "masteries", "style", "order", "invocations", "metamagic", "maneuvers", "classTools", "cantrips", "spells", "prepared", "altCantrips", "equipClass", "asi", "langExtra", "subOpt"];
const CLASS_EMPTY = () => ({ subclassId: null, classSkills: [], expertise: {}, masteries: [], style: null, order: null, invocations: [], metamagic: [], maneuvers: [], classTools: [], cantrips: [], spells: [], prepared: [], altCantrips: [], equipClass: null, asi: {}, langExtra: [], subOpt: {} });
function switchClass(ch, newId) {
  if (ch.classId === newId) return false;
  ch.classStash = ch.classStash || {};
  if (ch.classId) { const keep = {}; CLASS_FIELDS.forEach(f => keep[f] = JSON.parse(JSON.stringify(ch[f] ?? null))); ch.classStash[ch.classId] = keep; }
  const back = ch.classStash[newId]; Object.assign(ch, CLASS_EMPTY(), back ? JSON.parse(JSON.stringify(back)) : {});
  delete ch.classStash[newId]; ch.classId = newId;
  normalize(ch, { restore: true });
  return !!back;
}
// что потеряется при смене класса (для подтверждения)
function classChangeSummary(ch) {
  const n = ["classSkills", "masteries", "invocations", "metamagic", "maneuvers", "cantrips", "spells", "langExtra"].reduce((s, f) => s + (ch[f] || []).length, 0) + Object.values(ch.expertise || {}).flat().length + Object.keys(ch.asi || {}).length + (ch.subclassId ? 1 : 0) + (ch.style ? 1 : 0);
  return n;
}

// ---------- формат сохранений и миграция
const SAVE_VERSION = 2;
function migrateChar(raw) {
  if (!raw || typeof raw !== "object") throw new Error("Пустой или повреждённый персонаж");
  const n = newChar(); const c = JSON.parse(JSON.stringify(raw));
  const out = Object.assign(n, c);
  out.details = Object.assign(newChar().details, c.details && typeof c.details === "object" ? c.details : {});
  for (const k in out.details) if (typeof out.details[k] === "string" && k !== "portrait" && out.details[k].length > BIO_MAX) out.details[k] = out.details[k].slice(0, BIO_MAX); // предел длины текста (поле ввода режет так же)
  ["sp", "featCh", "asi", "expertise", "subOpt"].forEach(k => { if (!out[k] || typeof out[k] !== "object" || Array.isArray(out[k])) out[k] = {}; });
  ["languages", "classSkills", "masteries", "invocations", "metamagic", "maneuvers", "classTools", "langExtra", "cantrips", "spells", "prepared", "altCantrips", "extraItems", "extraSkills", "rolls"].forEach(k => { if (!Array.isArray(out[k])) out[k] = []; });
  out.level = Math.min(20, Math.max(1, parseInt(out.level, 10) || 1));
  if (out.classId && !IDX.cls[out.classId]) out.classId = null;
  if (out.speciesId && !IDX.sp[out.speciesId]) out.speciesId = null;
  if (out.bgId && !IDX.bg[out.bgId]) out.bgId = null;
  if (!Array.isArray(out.sources) || !out.sources.length) out.sources = (typeof SETTINGS !== "undefined" ? SETTINGS.sources : ["PH24"]).slice();
  out.sources = out.sources.filter(s => DATA.sources[s]); if (!out.sources.length) out.sources = ["PH24"];
  // вычисляемые значения из файла не используются — всё пересчитывается из выборов
  ["derived", "hp", "ac", "init", "speed"].forEach(k => delete out[k]);
  out.v = SAVE_VERSION;
  if (!out.id) out.id = uid();
  return out;
}
