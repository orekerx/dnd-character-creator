// ---------- Существа, связанные с персонажем: Дикий облик, Первичный спутник, фамильяр, скакун, существа артефактора.
// Блоки статистики — официальные, со страниц next.dnd.su (DATA.creatures, scripts/parse_creatures.js).
// Числа, зависящие от персонажа (КЗ, хиты, атака спутника), считаются по формулам из текста блока.
// Если значения в источнике нет — показываем «нет в источнике», ничего не придумываем.
function CR() { return (typeof DATA !== "undefined" && DATA.creatures) || { beasts: [], companions: [], familiars: [], steeds: [], other: [] }; }
function creatureById(id) { const C = CR(); for (const k of ["beasts", "companions", "familiars", "steeds", "other"]) { const x = (C[k] || []).find(c => c.id === id); if (x) return x; } return null; }
const CR_TXT = n => n == null ? "—" : n === 0.125 ? "1/8" : n === 0.25 ? "1/4" : n === 0.5 ? "1/2" : String(n);

// Дикий облик: сколько обликов известно и какие допустимы на этом уровне
function wildShapeRules(ch) {
  const L = ch.level; if (ch.classId !== "druid" || L < 2) return null;
  const moon = ch.subclassId === "moon" && L >= 3;
  const known = L >= 8 ? 8 : L >= 4 ? 6 : 4;
  const maxCr = moon ? Math.max(1, Math.floor(L / 3)) : L >= 8 ? 1 : L >= 4 ? 0.5 : 0.25;
  return { known, maxCr, fly: L >= 8, moon };
}
function wildShapeOptions(ch) {
  const r = wildShapeRules(ch); if (!r) return [];
  return (CR().beasts || []).filter(b => b.crNum != null && b.crNum <= r.maxCr && (r.fly || !(b.speed && b.speed.fly)) && (!b.wildShape || !b.wildShape.moonOnly || r.moon)).sort((a, b) => a.crNum - b.crNum || a.name.localeCompare(b.name, "ru"));
}
// может ли персонаж призвать фамильяра (заклинание, Дикий спутник друида, Договор цепи)
function familiarAccess(ch) {
  const ids = new Set([...(ch.spells || []), ...(ch.prepared || []), ...(ch.cantrips || [])].map(Number));
  const ff = DATA.spells.find(s => s.en === "Find Familiar");
  const viaSpell = ff && (ids.has(ff.id) || (typeof alwaysSpellIds === "function" && alwaysSpellIds(ch).has(ff.id)));
  const viaDruid = ch.classId === "druid" && ch.level >= 2;
  const viaChain = ch.classId === "warlock" && (ch.invocations || []).includes("Договор цепи");
  return viaSpell || viaDruid || viaChain ? { viaSpell, viaDruid, viaChain } : null;
}
function familiarOptions(ch) {
  const a = familiarAccess(ch); if (!a) return [];
  const any = ((CR().familiarAlsoAny || {}).ids || []).map(creatureById).filter(Boolean); // заклинание разрешает любого Зверя с ПО 0
  const list = (CR().familiars || []).filter(f => (f.via || []).includes("find-familiar") || (a.viaChain && (f.via || []).includes("pact-of-chain")));
  any.forEach(b => { if (!list.some(x => x.id === b.id)) list.push(b); });
  return list;
}

// выборы существ (подключаются к общему механизму выборов через CLASS_RULES/SUB_RULES)
const CREATURE_CHOICES = {
  druid: [{ lv: 2, choice: { key: "wildShapes", type: "creature", n: ch => (wildShapeRules(ch) || { known: 0 }).known, label: "Дикий облик: известные облики", creatures: "wild" } }],
};
const CREATURE_SUB_CHOICES = {
  beastmaster: [{ lv: 3, choice: { key: "companion", type: "single", label: "Первичный спутник", options: () => (CR().companions || []).filter(c => c.owner === "ranger/beastmaster").map(c => ({ id: c.id, name: c.name, hint: c.speedText || "" })) } }],
};
Object.entries(CREATURE_CHOICES).forEach(([k, v]) => { (CLASS_RULES[k] = CLASS_RULES[k] || []).push(...v); });
Object.entries(CREATURE_SUB_CHOICES).forEach(([k, v]) => { (SUB_RULES[k] = SUB_RULES[k] || []).push(...v); });

// переменные для формул блоков (уровень класса, модификаторы, атака/Сл заклинаний)
function creatureVars(d, extra = {}) {
  return Object.assign({ rangerLevel: d.ch.classId === "ranger" ? d.L : 0, artificerLevel: d.ch.classId === "artificer" ? d.L : 0, pb: d.pb, wisMod: d.M.wis, intMod: d.M.int, chaMod: d.M.cha, spellAttack: d.spellAtk, spellSaveDC: d.spellDC, spellLevel: 2 }, extra);
}
const fv = (v, V) => typeof v === "number" ? v : (V[v] ?? 0);
function evalFormula(f, V) { if (!f) return null; let n = f.base || 0; (f.plus || []).forEach(p => n += fv(p, V)); if (f.perLevel) n += f.perLevel * fv(f.level, V); if (f.perSpellLevel) n += f.perSpellLevel * V.spellLevel; if (f.mult) n *= fv(f.mult, V); return n; }
// итоговое представление существа для листа
function creatureView(c, d, extra) {
  const V = creatureVars(d, extra); const F = c.formulas || {};
  const ac = c.ac != null ? c.ac : F.ac ? evalFormula(F.ac, V) : null;
  const hp = c.hp != null ? c.hp : F.hp ? evalFormula(F.hp, V) : null;
  const pb = c.pb != null ? c.pb : F.pb ? V.pb : null;
  const atk = (F.attacks || []).map(a => {
    const hit = a.hit === "spellAttack" ? V.spellAttack : typeof a.hit === "number" ? a.hit : null;
    const dmg = (a.damage || []).map(x => `${x.dice || 1}к${x.die}${(() => { const n = (x.flat || 0) + (x.plus || []).reduce((s, p) => s + fv(p, V), 0); return n ? (n > 0 ? " + " + n : " − " + -n) : ""; })()}${x.type ? " " + (Array.isArray(x.type) ? x.type.join("/") : x.type) : ""}`).join(" + ");
    return { name: a.name, hit, dc: a.dc === "spellSaveDC" ? V.spellSaveDC : null, dmg };
  });
  return { c, ac, hp, pb, atk, hpNote: c.hp == null && F.hp ? F.hp.text : null, acNote: c.ac == null && F.ac ? F.ac.text : c.acNote };
}
// какие существа показывать на листе персонажа
function characterCreatures(d) {
  const ch = d.ch, so = ch.subOpt || {}, out = [];
  const ws = wildShapeRules(ch);
  if (ws) (so.wildShapes || []).map(creatureById).filter(Boolean).forEach(c => out.push({ c, role: "Дикий облик", note: `Временные хиты при превращении: ${ws.moon ? d.L * 3 : d.L}${ws.moon ? `; КЗ не ниже ${13 + d.M.wis} (Облики Круга)` : ""}. Вы сохраняете свои Хиты, ИНТ, МДР, ХАР, владения навыками и спасбросками.` }));
  if (ch.subclassId === "beastmaster" && d.L >= 3 && so.companion) { const c = creatureById(so.companion); if (c) out.push({ c, role: "Первичный спутник" }); }
  if (familiarAccess(ch) && so.familiar) { const c = creatureById(so.familiar); if (c) out.push({ c, role: "Фамильяр", note: "Тип — Небожитель, Фея или Исчадие (на ваш выбор)" + (ch.classId === "druid" ? "; через Дикого спутника — Фея, до Долгого отдыха" : "") }); }
  if (ch.classId === "paladin" && d.L >= 5) (CR().steeds || []).forEach(c => out.push({ c, role: "Верный скакун (Обретение скакуна)", extra: { spellLevel: 2 }, note: "Числа — для сотворения 2-м уровнем (без ячейки — тоже 2-й). При ячейке выше КЗ, хиты и урон растут по формуле." }));
  if (ch.classId === "artificer" && d.L >= 3) (CR().other || []).filter(c => c.owner === "artificer/" + ch.subclassId).forEach(c => out.push({ c, role: c.feature || "Подкласс" }));
  return out;
}
