// Целостность src/species_rules.js: ссылки на заклинания/навыки/типы урона, совпадение движка (engine.js) с правилами.
// (Изначально — сверка со старым regex-парсером; после перехода движка на SPECIES_RULES сравнение «парсер ≠ правила» = регрессия.) Запуск: node tests/species_check.js
const fs = require("fs"), path = require("path"), vm = require("vm");
const { makeEnv } = require("./env.js");
const T = makeEnv();
const src = fs.readFileSync(path.join(__dirname, "..", "src", "species_rules.js"), "utf8");
vm.runInContext(";globalThis.__SR=SPECIES_RULES;globalThis.__SRM=speciesRulesMerged;", T.ctx);
const SR = T.ctx.__SR, merged = T.ctx.__SRM;

// Намеренные расхождения со старым парсером (исправления ошибок regex). Ключ: "вид[/разновидность]:поле".
const INTENDED = {
  "boggart:darkvision": "текст «Тёмным зрением дальностью» — старый regex ловил только «Тёмное зрение»",
  "dhampir:darkvision": "то же (Тёмным зрением)",
  "flamekin:darkvision": "то же",
  "hexblood:darkvision": "то же",
  "khoravar:darkvision": "то же",
  "kithkin/shadowmoor:darkvision": "то же",
  "lorwyn-changeling:darkvision": "то же",
  "lupin:darkvision": "то же",
  "shifter:darkvision": "то же",
  "kalashtar:spells": "Грёзы — ссылка в тексте «не может быть нацелено на вас», а не врождённое заклинание",
  "reborn:choices": "добавлен выбор сопротивления (resist): Некротический / Холод / Яд — старый парсер его не видел",
  "shifter:choices": "добавлен выбор набора Переворота (ancestry) — «выбираете этот набор, когда выбираете этот вид»",
  "khoravar:choices": "skill_2 и tool помечены oneOf — «одним навыком или инструментом», старый парсер требовал оба",
};

const errors = [], mismatches = [], intendedHit = new Set();
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const optIds = o => Array.isArray(o) ? o.map(x => (x && typeof x === "object") ? x.id : x) : o;

function cmp(key, field, oldV, newV) {
  if (same(oldV, newV)) return;
  const k = key + ":" + field;
  if (INTENDED[k]) { intendedHit.add(k); console.log(`  [intended] ${field}: было ${JSON.stringify(oldV)} → стало ${JSON.stringify(newV)} (${INTENDED[k]})`); }
  else { mismatches.push(k); console.log(`  [MISMATCH] ${field}: парсер ${JSON.stringify(oldV)} ≠ правила ${JSON.stringify(newV)}`); }
}

const dmgTypes = new Set(T.DMG_TYPES.map(x => x[1]));
const checkDmg = (where, t) => { if (t && !dmgTypes.has(t)) errors.push(`${where}: неизвестный тип урона «${t}»`); };

// покрытие
const dataIds = T.DATA.species.map(s => s.id);
dataIds.forEach(id => { if (!SR[id]) errors.push(`нет правил для вида ${id}`); });
Object.keys(SR).forEach(id => { if (!dataIds.includes(id)) errors.push(`вид ${id} отсутствует в данных`); });

let blocks = 0;
T.DATA.species.forEach(s => {
  const R = SR[s.id]; if (!R) return;
  const vids = s.variants.map(v => v.id);
  Object.keys(R.variants || {}).forEach(v => { if (!vids.includes(v)) errors.push(`${s.id}: разновидность ${v} отсутствует в данных`); });
  vids.forEach(v => { if (!(R.variants || {})[v]) errors.push(`${s.id}: нет записи variants.${v}`); });
  if (R.type !== s.type) errors.push(`${s.id}: type ${R.type} ≠ ${s.type}`);
  if (!same(R.sizes, s.sizes)) errors.push(`${s.id}: sizes ${R.sizes} ≠ ${s.sizes}`);
  if (R.speed < s.speed) errors.push(`${s.id}: speed меньше базовой`);

  (vids.length ? vids : [null]).forEach(v => {
    blocks++;
    const key = s.id + (v ? "/" + v : "");
    const M = merged(s.id, v);
    console.log(`== ${key}`);
    cmp(key, "speed", T.speciesSpeed(s, v), M.speed);
    cmp(key, "darkvision", T.speciesDarkvision(s, v), M.darkvision);
    cmp(key, "fixedSkills", T.speciesFixedSkills(s, v).slice().sort(), M.profs.skills.slice().sort());
    const so = x => x.slice().sort((a, b) => a.id - b.id);
    cmp(key, "spells", so(T.speciesSpells(s, v).map(r => ({ id: r.id, lv: r.level }))), so(M.spells.map(r => ({ id: r.id, lv: r.lv }))));
    const oldC = T.speciesChoiceSpecs(s, v).map(c => ({ key: c.key, type: c.type, options: optIds(c.options) || null }));
    const newC = M.choices.map(c => ({ key: c.key, type: c.type, options: optIds(c.options) || null }));
    // ключи старого парсера обязаны сохраниться с тем же типом и опциями
    const oldOnlyCmp = oldC.map(o => newC.find(n => n.key === o.key) || { key: o.key, missing: true });
    const extra = newC.filter(n => !oldC.find(o => o.key === n.key));
    const oneOf = M.choices.filter(c => c.oneOf).map(c => c.key);
    cmp(key, "choices", { keys: oldC, extra: [], oneOf: [] }, { keys: oldOnlyCmp, extra, oneOf });

    // целостность
    M.spells.forEach(sp => {
      const ix = T.IDX.spell[sp.id];
      if (!ix) errors.push(`${key}: заклинание ${sp.id} не найдено`);
      else if (ix.name !== sp.name) errors.push(`${key}: заклинание ${sp.id} называется «${ix.name}», а не «${sp.name}»`);
      if (![1, 3, 5].includes(sp.lv)) errors.push(`${key}: странный уровень заклинания ${sp.lv}`);
    });
    M.profs.skills.forEach(k => { if (!T.SKILLS[k]) errors.push(`${key}: неизвестный навык ${k}`); });
    M.choices.filter(c => c.type === "skill").forEach(c => (c.options || []).forEach(k => { if (!T.SKILLS[k]) errors.push(`${key}: неизвестный навык ${k} в ${c.key}`); }));
    M.choices.filter(c => c.type === "list").forEach(c => c.options.forEach(o => { checkDmg(key + " " + c.key, o.resist); checkDmg(key + " " + c.key, o.dmg); }));
    M.resist.forEach(r => checkDmg(key + " resist", r.type));
    M.condResist.forEach(r => { checkDmg(key + " condResist", r.type); if (M.resist.find(x => x.type === r.type)) errors.push(`${key}: ${r.type} и в resist, и в condResist`); });
    if (M.spells.length && !M.spellAbility) errors.push(`${key}: есть заклинания, но spellAbility не задан`);
    if (M.spellAbility === "choice" && !M.choices.find(c => c.key === "spAbility")) errors.push(`${key}: spellAbility=choice без выбора spAbility`);
    if (vids.length && !M.choices.find(c => c.key === "variant")) errors.push(`${key}: нет выбора variant`);
    if (s.sizes.length > 1 && !M.choices.find(c => c.key === "size")) errors.push(`${key}: нет выбора size`);
    const keys = M.choices.map(c => c.key); if (new Set(keys).size !== keys.length) errors.push(`${key}: повтор ключей выбора`);
    [...M.traits, ...M.senses, ...M.adv, ...M.resist, ...M.condImm].forEach(t => { if (t.lv !== undefined && ![1, 3, 5].includes(t.lv)) errors.push(`${key}: странный lv ${t.lv}`); });
  });
});

// движок уже читает SPECIES_RULES, поэтому прежние расхождения со старым regex-парсером больше не воспроизводятся — это справка, не ошибка
const gone = Object.keys(INTENDED).filter(k => !intendedHit.has(k)); if (gone.length) console.log(`Исправлено при переходе со старого парсера (уже в движке): ${gone.length}`);

console.log(`\nВидов: ${Object.keys(SR).length}, блоков (с разновидностями): ${blocks}`);
console.log(`Намеренных расхождений: ${intendedHit.size}, неожиданных: ${mismatches.length}, ошибок данных: ${errors.length}`);
errors.forEach(e => console.log("  [ERROR] " + e));
if (mismatches.length || errors.length) process.exit(1);
console.log("OK");
