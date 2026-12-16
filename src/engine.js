// ===== Data indexes & character engine =====
let DATA = null;
const IDX = { cls: {}, sp: {}, bg: {}, feat: {}, featEn: {}, spell: {}, eq: {}, eqName: {} };

function buildIndexes() {
  DATA.spells.forEach(s => { ["range", "castTime", "duration", "components"].forEach(k => { if (s[k]) s[k] = s[k].replace(/\?+$/, "").trim(); }); });   // «На себя?» → «На себя» (значок подсказки с dnd.su)
  DATA.classes.forEach(c => { IDX.cls[c.id] = c; c.meta = CLASS_META[c.id] || {}; prepClass(c); });
  DATA.species.forEach(s => { IDX.sp[s.id] = s; prepSpecies(s); });
  DATA.backgrounds.forEach(b => { IDX.bg[b.id] = b; prepBackground(b); });
  DATA.feats.forEach(f => { IDX.feat[f.id] = f; if (f.en) IDX.featEn[f.en.toLowerCase()] = f; });
  DATA.spells.forEach(s => { IDX.spell[s.id] = s; s.attack = /атак[уи] заклинанием/i.test(stripTags(s.html)); s.save = /спасброс/i.test(stripTags(s.html)); });
  for (const id in DATA.equipment) { const e = DATA.equipment[id]; e.id = +id; IDX.eq[id] = e; IDX.eqName[e.name.toLowerCase()] = e; }
}
function stripTags(h) { return String(h || "").replace(/<\/?(a|b|i|em|strong|span|sup|sub)\b[^>]*>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").replace(/\s+([.,;:!?])/g, "$1").trim(); }
function featByEn(en) { return IDX.featEn[en.toLowerCase()]; }

// ---- class preprocessing
function prepClass(c) {
  const t = c.table; c.col = {};
  if (t) t.cols.forEach((name, i) => { c.col[name] = i; });
  c.asiLevels = []; c.epicLevel = 19;
  c.features.forEach(f => {
    if (/^Увеличение характеристик/.test(f.title)) c.asiLevels.push(f.level);
    if (/^Эпический дар/.test(f.title)) c.epicLevel = f.level;
  });
  c.subLevel = (c.features.find(f => f.subclassPlace) || { level: 3 }).level;
  // always prepared subclass spells from tables
  c.subclasses.forEach(s => {
    s.alwaysSpells = [];
    s.features.forEach(f => {
      if (!/<table/.test(f.html)) return;
      const rows = f.html.split(/<tr>/).slice(1);
      rows.forEach(r => {
        const cells = r.split(/<t[dh][^>]*>/).slice(1);
        if (!cells.length) return;
        const lvl = parseInt(stripTags(cells[0]), 10);
        if (!lvl) return;
        const ids = [...r.matchAll(/data-spell="(\d+)"/g)].map(m => +m[1]);
        if (ids.length) s.alwaysSpells.push({ level: lvl, ids, from: f.title });
      });
    });
  });
}
function tableVal(c, level, colName) {
  if (!c.table || c.col[colName] === undefined) return null;
  const row = c.table.rows[level - 1]; if (!row) return null;
  return row[c.col[colName]];
}
function tableNum(c, level, colName) { const v = tableVal(c, level, colName); if (v == null) return 0; const n = parseInt(String(v).replace(/[^\d-]/g, ""), 10); return isNaN(n) ? 0 : n; }
function resourceCols(c) {
  if (!c.table) return [];
  return c.table.cols.filter(n => !/^(Уровень|Бонус владения|Классовые умения|Заговоры|Подготовленные заклинания|Ячейки заклинаний|Уровень ячеек)/.test(n));
}

// ---- species preprocessing
function prepSpecies(s) {
  s.allHtml = s.variants.length ? null : s.traitsHtml;
}
function speciesTraitsHtml(s, variantId) {
  if (!s) return "";
  if (s.variants.length) { const v = s.variants.find(v => v.id === variantId) || null; return v ? v.html : ""; }
  return s.traitsHtml;
}
function parseTraits(html) { // split into [{name, html, options?}]
  const out = []; if (!html) return out;
  const parts = html.split(/<p><b>/);
  parts.forEach((p, i) => {
    if (i === 0) { const t0 = stripTags(p); if (t0 && !/^Вы обладаете следующими особенностями[^.]*:?$/i.test(t0.trim())) out.push({ name: "", html: p }); return; }
    const m = p.match(/^([^<]*)<\/b>\.?\s*([\s\S]*)$/);
    if (m) out.push({ name: m[1].replace(/\.$/, "").trim(), html: "<p>" + m[2] });
    else out.push({ name: "", html: "<p><b>" + p });
  });
  const merged = [];
  out.forEach(t => {
    const prev = merged[merged.length - 1];
    if (!t.name && prev) { prev.html += t.html; return; }
    if (prev && prev.collect && /\(/.test(t.name)) { prev.options.push(t.name); prev.html += "<p><b>" + t.name + "</b>. " + t.html.replace(/^<p>/, ""); return; }
    if (prev) prev.collect = false;
    if (/:\s*<\/p>\s*$/.test(t.html) && /Выберите/i.test(t.html)) { t.collect = true; t.options = []; }
    merged.push(t);
  });
  return merged;
}
function matchSkill(word) {
  const w = word.trim().toLowerCase(); if (!w) return null;
  if (SKILL_BY_NAME[w]) return SKILL_BY_NAME[w];
  const stem = w.replace(/(ия|ии|ие|ой|ая|ей|ую|у|ы|и|а|е)$/, "");
  const hit = SKILL_IDS.find(k => { const n = SKILLS[k].name.toLowerCase(); return n.startsWith(stem) && stem.length >= 4 || (n.split(" ")[0].startsWith(stem.split(" ")[0]) && stem.split(" ")[0].length >= 5 && n.split(" ").length === w.split(" ").length); });
  return hit || null;
}
const NUM_W = { "одним": 1, "одного": 1, "один": 1, "двумя": 2, "двух": 2, "два": 2, "тремя": 3, "трёх": 3 };
function speciesChoiceSpecs(s, variantId) {
  const specs = []; if (!s) return specs;
  if (s.variants.length) specs.push({ key: "variant", type: "variant", label: s.id === "tiefling" ? "Наследие исчадий" : "Род / разновидность" });
  if (s.sizes.length > 1) specs.push({ key: "size", type: "size", label: "Размер" });
  const html = speciesTraitsHtml(s, variantId) || (s.variants[0] && s.variants[0].html) || "";
  const traits = parseTraits(html);
  traits.forEach(t => {
    const txt = stripTags(t.html);
    if (/заклинательн\S* характеристик\S*[^.]*Интеллект, Мудрость или Харизма/i.test(txt) && !specs.find(x => x.key === "spAbility"))
      specs.push({ key: "spAbility", type: "ability", options: ["int", "wis", "cha"], label: "Заклинательная характеристика (" + (t.name || "магия вида") + ")" });
    txt.split(/(?<=[.!?])\s+/).forEach(sent => {
      if (!/навык/i.test(sent) || /длится|до тех пор|пока вы не завершите|Долг\S* отдых/i.test(sent)) return;
      const m = sent.match(/(?:владеете|владение|владением)\s+(одним|двумя|одного|двух|тремя)?\s*навык\S*(.*)$/i);
      if (!m) return;
      const n = NUM_W[(m[1] || "одним").toLowerCase()] || 1; let rest = m[2] || "";
      rest = rest.replace(/^\s*(и одним инструментом)?\s*/i, "");
      let opts = null;
      const listPart = rest.includes(":") ? rest.split(":").slice(1).join(":") : (/^на ваш выбор/i.test(rest.trim()) ? "" : rest);
      if (listPart.trim()) { opts = listPart.replace(/[.]$/, "").split(/,\s*|\s+или\s+|\s+и\s+/).map(matchSkill).filter(Boolean); if (opts.length < 2) opts = null; }
      if (!opts && /на ваш выбор/i.test(sent)) opts = SKILL_IDS;
      if (!opts) return;
      for (let i = 0; i < n; i++) specs.push({ key: "skill_" + specs.length, type: "skill", options: opts, label: (t.name || "Навык") + (n > 1 ? " (" + (i + 1) + "/" + n + ")" : "") });
      if (/инструмент/i.test(sent) && /на ваш выбор/i.test(sent)) specs.push({ key: "tool", type: "tool", label: (t.name || "Инструмент") + ": инструмент" });
    });
    if (/черту Происхождения на ваш выбор/i.test(txt)) specs.push({ key: "originFeat", type: "originFeat", label: t.name || "Черта происхождения" });
    if (/<table/.test(t.html) && /Наследие|Предок|предок|наследие/i.test(t.name + txt)) {
      const rows = t.html.split(/<tr>/).slice(2).map(r => r.split(/<t[dh][^>]*>/).slice(1).map(stripTags)).filter(r => r.length >= 2 && r[0]);
      if (rows.length) specs.push({ key: "ancestry", type: "list", label: t.name, options: rows.map(r => ({ id: r[0], name: r[0], hint: r.slice(1).join(" · ") })) });
    }
    if (t.options && t.options.length) specs.push({ key: "ancestry", type: "list", label: t.name, options: t.options.map(o => ({ id: o, name: o.replace(/\s*\(.*\)\s*$/, ""), hint: (o.match(/\((.*)\)/) || [])[1] || "" })) });
  });
  return specs;
}
function speciesSpeed(s, variantId) {
  if (!s) return 30;
  const html = speciesTraitsHtml(s, variantId); const m = stripTags(html).match(/Скорость увеличивается до (\d+)/);
  return m ? +m[1] : s.speed;
}
function speciesDarkvision(s, variantId) {
  const m = stripTags(speciesTraitsHtml(s, variantId)).match(/Тёмное зрение дальностью (\d+)/); return m ? +m[1] : 0;
}
function speciesFixedSkills(s, variantId) {
  const txt = stripTags(speciesTraitsHtml(s, variantId)); const out = [];
  const re = /владеете навыком ([А-ЯЁа-яё ]+?)[.,]/g; let m;
  while ((m = re.exec(txt))) { const k = SKILL_BY_NAME[m[1].trim().toLowerCase()]; if (k) out.push(k); }
  const re2 = /владение навыками? ([А-ЯЁа-яё ]+?)( и ([А-ЯЁа-яё ]+?))?[.,]/g;
  while ((m = re2.exec(txt))) { [m[1], m[3]].forEach(x => { const k = x && SKILL_BY_NAME[x.trim().toLowerCase()]; if (k && !out.includes(k)) out.push(k); }); }
  return out;
}
function speciesSpells(s, variantId) { // [{level, id}]
  const html = speciesTraitsHtml(s, variantId); const out = [];
  if (!html) return out;
  html.split(/<\/p>|<br>/).forEach(par => {
    const ids = [...par.matchAll(/data-spell="(\d+)"/g)].map(m => +m[1]); if (!ids.length) return;
    const lm = stripTags(par).match(/(\d+)-го уровня/); const lvl = lm ? +lm[1] : 1;
    ids.forEach(id => { if (!out.find(o => o.id === id)) out.push({ level: lvl, id }); });
  });
  // tables (e.g. tiefling legacies): rows with level headers
  return out;
}

// ---- background preprocessing
function prepBackground(b) {
  if (!b.feat.id && /Тёмного дара/i.test(b.feat.name)) { b.featCat = "dark"; const rec = (b.feat.name.match(/рекомендуется ([^)]+)\)/) || [])[1]; b.featRec = rec ? rec.trim() : null; }
  const t = (b.tools.text || "").toLowerCase();
  b.toolChoice = null;
  if (/ремесленн/.test(t) && /выберите|один вид|любой/.test(t)) b.toolChoice = { from: "artisan" };
  else if (/музыкальн/.test(t)) b.toolChoice = { from: "instrument" };
  else if (/игровой набор/.test(t)) b.toolChoice = { from: "gaming" };
  else if (/выберите/.test(t)) b.toolChoice = { from: "any" };
}
function toolOptions(from) {
  if (from === "artisan") return ARTISAN_TOOLS;
  if (from === "instrument") return INSTRUMENTS.map(i => "Музыкальный инструмент: " + i);
  if (from === "gaming") return GAMING_SETS.map(i => "Игровой набор: " + i);
  if (from === "artisan|instrument") return [...ARTISAN_TOOLS, ...INSTRUMENTS.map(i => "Музыкальный инструмент: " + i)];
  return ALL_TOOLS;
}

// ---- character model
function uid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }
function newChar() {
  return {
    v: 2, id: uid(), created: Date.now(), updated: Date.now(),
    name: "", level: 1,
    classId: null, subclassId: null, subOpt: {},
    bgId: null, bgMode: "21", bgPlus2: null, bgPlus1: null,
    speciesId: null, sp: {}, // variant, size, spAbility, skill_*, ancestry, originFeat
    languages: [],
    abilityMethod: "standard", base: { str: null, dex: null, con: null, int: null, wis: null, cha: null },
    rolls: [], pointBuy: { str: 8, dex: 8, con: 8, int: 8, wis: 8, cha: 8 },
    classSkills: [], expertise: {}, masteries: [], style: null, order: null,
    invocations: [], metamagic: [], maneuvers: [], classTools: [], bgTool: null, langExtra: [],
    cantrips: [], spells: [], prepared: [], altCantrips: [],
    asi: {}, featCh: {}, extraSkills: [],
    equipClass: null, equipBg: null, extraItems: [],
    details: { alignment: "", gender: "", age: "", height: "", weight: "", eyes: "", hair: "", skin: "", appearance: "", personality: "", ideals: "", bonds: "", flaws: "", backstory: "", notes: "", faith: "", portrait: "", answers: {} },
  };
}
const mod = v => Math.floor((v - 10) / 2);
const fmt = n => (n >= 0 ? "+" : "−") + Math.abs(n);
const profBonus = L => Math.ceil(L / 4) + 1;

// feats chosen by character, with keys for choice storage
function charFeats(ch) {
  const out = []; const c = IDX.cls[ch.classId]; const bg = IDX.bg[ch.bgId];
  const bgFeatId = bg && (bg.feat.id || (bg.featCat && ch.bgFeat));
  if (bg && bgFeatId && IDX.feat[bgFeatId]) out.push({ key: "bg", feat: IDX.feat[bgFeatId], from: "Предыстория «" + bg.name + "»", note: bg.feat.name });
  if (ch.sp.originFeat && IDX.feat[ch.sp.originFeat]) out.push({ key: "versatile", feat: IDX.feat[ch.sp.originFeat], from: "Вид" });
  if (c && ch.style && IDX.feat[ch.style] && ch.level >= ((c.meta.style || {}).level || 99)) out.push({ key: "style", feat: IDX.feat[ch.style], from: "Боевой стиль" });
  if (c) {
    const lv = [...c.asiLevels, c.epicLevel].filter(l => l <= ch.level);
    lv.forEach(l => {
      const a = ch.asi[l]; if (!a) return;
      if (a.type === "feat" && a.feat && IDX.feat[a.feat]) out.push({ key: "asi" + l, feat: IDX.feat[a.feat], from: l + "-й уровень", level: l });
    });
  }
  return out;
}
function fch(ch, f) { if (f.level) { const a = ch.asi[f.level] || (ch.asi[f.level] = { type: "feat" }); return a.ch || (a.ch = {}); } return ch.featCh[f.key] || (ch.featCh[f.key] = {}); }
function hasFeatEn(ch, en) { return charFeats(ch).some(f => (f.feat.en || "").toLowerCase() === en.toLowerCase()); }
function featCount(ch, en) { return charFeats(ch).filter(f => (f.feat.en || "").toLowerCase() === en.toLowerCase()).length; }

// final ability scores
function abilityScores(ch) {
  const base = baseScores(ch); const sc = { ...base }; const bonus = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 }; const src = {};
  const add = (a, n, why) => { if (!a || !(a in bonus)) return; bonus[a] += n; (src[a] = src[a] || []).push(fmt(n) + " " + why); };
  const bg = IDX.bg[ch.bgId];
  if (bg) {
    if (ch.bgMode === "111") bg.abilities.forEach(a => add(a, 1, "предыстория"));
    else { if (ch.bgPlus2) add(ch.bgPlus2, 2, "предыстория"); if (ch.bgPlus1 && ch.bgPlus1 !== ch.bgPlus2) add(ch.bgPlus1, 1, "предыстория"); }
  }
  // ASI & feats
  const c = IDX.cls[ch.classId]; let epicBonus = {};
  if (c) [...c.asiLevels, c.epicLevel].filter(l => l <= ch.level).forEach(l => {
    const a = ch.asi[l]; if (!a) return;
    const aType = a.type || (l === c.epicLevel ? "feat" : "asi");
    if (aType === "asi") { const two = (a.mode || "2") === "11"; if (a.a1) add(a.a1, two ? 1 : 2, "увеличение характеристик (" + l + " ур.)"); if (two && a.a2 && a.a2 !== a.a1) add(a.a2, 1, "увеличение характеристик (" + l + " ур.)"); }
    else if (a.type === "feat" && a.feat && IDX.feat[a.feat]) {
      const f = IDX.feat[a.feat];
      const ab2 = (a.ch || {}).ab; if (f.asi && ab2) { add(ab2, 1, "черта «" + f.name + "»"); if (f.cat === "epic") epicBonus[ab2] = 1; }
    }
  });
  charFeats(ch).filter(f => f.key === "style" || f.key === "bg" || f.key === "versatile").forEach(f => {
    const fc = fch(ch, f); if (f.feat.asi && fc.ab) add(fc.ab, 1, "черта «" + f.feat.name + "»");
  });
  for (const a in sc) {
    if (sc[a] == null) { sc[a] = null; continue; }
    const cap = epicBonus[a] ? 30 : 20;
    sc[a] = Math.min(cap, sc[a] + bonus[a]);
    // ensure caps: allow above 20 only via epic boon
    if (sc[a] > 20 && !epicBonus[a]) sc[a] = 20;
  }
  // Barbarian 20: Primal Champion +4 STR/CON (max 25)
  if (ch.classId === "barbarian" && ch.level >= 20) { ["str", "con"].forEach(a => { if (sc[a] != null) { sc[a] = Math.min(25, sc[a] + 4); (src[a] = src[a] || []).push("+4 Первобытный чемпион"); } }); }
  return { base, scores: sc, bonus, src };
}
function baseScores(ch) {
  if (ch.abilityMethod === "pointbuy") return { ...ch.pointBuy };
  return { ...ch.base };
}
function pointsSpent(pb) { return Object.values(pb).reduce((s, v) => s + (POINT_COST[v] ?? 99), 0); }

// --- spellcasting info
function castInfo(ch) {
  const c = IDX.cls[ch.classId]; if (!c) return null; const L = ch.level; const m = c.meta;
  if (m.cast) {
    const info = { ab: m.cast.ab, kind: m.cast.kind, spellbook: !!m.cast.spellbook, list: c.id };
    info.cantrips = tableNum(c, L, "Заговоры");
    info.prepared = tableNum(c, L, "Подготовленные заклинания");
    info.slots = [];
    if (m.cast.kind === "pact") {
      const n = tableNum(c, L, "Ячейки заклинаний"); const lv = tableNum(c, L, "Уровень ячеек");
      info.pact = { n, level: lv }; info.maxLevel = lv;
      // mystic arcanum
      info.arcanum = [11, 13, 15, 17].filter(x => L >= x).map(x => ({ 11: 6, 13: 7, 15: 8, 17: 9 })[x]);
    } else {
      for (let i = 1; i <= 9; i++) { const v = tableNum(c, L, "Ячейки заклинаний на уровень заклинаний " + i); info.slots.push(v); }
      info.maxLevel = info.slots.reduce((mx, v, i) => v > 0 ? i + 1 : mx, 0);
    }
    const ord = m.order && m.order.options.find(o => o.id === ch.order);
    if (ord && ord.cantrip) info.cantrips += ord.cantrip;
    if (info.spellbook) info.bookSize = 6 + 2 * (L - 1);
    return info;
  }
  const tc = THIRD_CASTERS[ch.subclassId];
  if (tc && tc.cls === c.id && L >= 3) {
    const row = THIRD_TABLE[L];
    const slots = [0, 0, 0, 0, 0, 0, 0, 0, 0]; row[2].forEach((v, i) => slots[i] = v);
    return { ab: tc.ab, kind: "third", list: tc.list, cantrips: row[0], prepared: row[1], slots, maxLevel: row[2].length };
  }
  return null;
}
function spellListFor(clsId, maxLevel, sources, minLevel = 0) {
  return DATA.spells.filter(s => s.classes.includes(clsId) && s.level <= maxLevel && s.level >= minLevel && sources.includes(s.source))
    .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, "ru"));
}

// --- proficiencies
function armorTraining(ch) {
  const c = IDX.cls[ch.classId]; const set = new Set(c ? c.meta.armor : []);
  const ord = c && c.meta.order && c.meta.order.options.find(o => o.id === ch.order);
  if (ord) { if (ord.heavy) set.add("heavy"); if (ord.medium) set.add("medium"); }
  activeRules(ch).forEach(r => (r.armor || []).forEach(a => set.add(a)));
  charFeats(ch).forEach(f => {
    const en = (f.feat.en || "").toLowerCase();
    if (en === "lightly armored") { set.add("light"); set.add("shield"); }
    if (en === "moderately armored") { set.add("medium"); set.add("shield"); }
    if (en === "heavily armored") set.add("heavy");
  });
  return set;
}
function weaponProf(ch) {
  const c = IDX.cls[ch.classId]; const set = new Set(c ? c.meta.weapons : []);
  const ord = c && c.meta.order && c.meta.order.options.find(o => o.id === ch.order);
  if (ord && ord.martial) set.add("martial");
  if (hasFeatEn(ch, "Martial Weapon Training")) set.add("martial");
  activeRules(ch).forEach(r => (r.weapons || []).forEach(a => set.add(a)));
  return set;
}
function isProfWeapon(ch, e, wp = weaponProf(ch)) {
  if (!e || !/weapon/.test(e.group)) return false;
  if (/simple/.test(e.group)) return wp.has("simple");
  if (wp.has("martial")) return true;
  const props = e.props || [];
  if (wp.has("martialLight") && props.includes("light")) return true;
  if (wp.has("martialFinesseLight") && (props.includes("light") || props.includes("finesse"))) return true;
  return false;
}
const ARMOR_NAMES = { light: "Лёгкие доспехи", medium: "Средние доспехи", heavy: "Тяжёлые доспехи", shield: "Щиты" };
const WEAPON_NAMES = { simple: "Простое оружие", martial: "Воинское оружие", martialLight: "Воинское оружие со свойством Лёгкое", martialFinesseLight: "Воинское оружие со свойством Фехтовальное или Лёгкое" };

function skillProfs(ch) {
  const prof = {}; const exp = {}; const why = {};
  const add = (k, w) => { if (!k || !SKILLS[k]) return; prof[k] = true; (why[k] = why[k] || []).push(w); };
  const bg = IDX.bg[ch.bgId]; if (bg) bg.skills.forEach(s => add(s, "предыстория"));
  ch.classSkills.forEach(s => add(s, "класс"));
  const s = IDX.sp[ch.speciesId];
  if (s) {
    speciesFixedSkills(s, ch.sp.variant).forEach(k => add(k, "вид"));
    Object.keys(ch.sp).filter(k => k.startsWith("skill_")).forEach(k => add(ch.sp[k], "вид"));
  }
  charFeats(ch).forEach(f => {
    const fc = fch(ch, f); const en = (f.feat.en || "").toLowerCase();
    if (en === "skilled") (fc.picks || []).forEach(p => { if (SKILLS[p]) add(p, "черта «Одарённый»"); });
    if (en === "skill expert") { if (fc.skill) add(fc.skill, "черта «Эксперт в навыке»"); if (fc.exp) exp[fc.exp] = true; }
  });
  (ch.extraSkills || []).forEach(k => add(k, "дополнительно"));
  activeRules(ch).forEach(r => { (r.skills || []).forEach(k => add(k, "подкласс")); if (r.choice && r.choice.type === "skill") ((ch.subOpt || {})[r.choice.key] || []).forEach(k => add(k, "подкласс")); });
  // expertise from class
  const c = IDX.cls[ch.classId];
  if (c) {
    const ex = c.meta.expertise || {};
    Object.keys(ex).forEach(l => { if (ch.level >= +l) (ch.expertise[l] || []).forEach(k => { if (prof[k]) exp[k] = true; }); });
    if (c.meta.scholar && ch.level >= c.meta.scholar.level) (ch.expertise.scholar || []).forEach(k => { if (prof[k]) exp[k] = true; });
  }
  return { prof, exp, why };
}
function toolProfs(ch) {
  const out = []; const c = IDX.cls[ch.classId];
  if (c && c.meta.tools) { (c.meta.tools.fixed || []).forEach(t => out.push(t)); (ch.classTools || []).forEach(t => t && out.push(t)); }
  if (ch.sp && ch.sp.tool) out.push(ch.sp.tool);
  const bg = IDX.bg[ch.bgId];
  if (bg) { if (bg.toolChoice) { if (ch.bgTool) out.push(ch.bgTool); } else if (bg.tools.text) out.push(bg.tools.text); }
  charFeats(ch).forEach(f => {
    const fc = fch(ch, f); const en = (f.feat.en || "").toLowerCase();
    if (en === "skilled") (fc.picks || []).forEach(p => { if (!SKILLS[p]) out.push(p); });
    if (en === "crafter" || en === "musician") (fc.tools || []).forEach(t => out.push(t));
  });
  activeRules(ch).forEach(r => { (r.tools || []).forEach(t => out.push(t)); if (r.choice && r.choice.type === "tool") ((ch.subOpt || {})[r.choice.key] || []).forEach(t => out.push(t)); });
  return [...new Set(out)];
}
function languagesOf(ch) {
  const out = ["Общий", ...ch.languages.filter(Boolean)];
  const c = IDX.cls[ch.classId];
  if (c && c.meta.languages) c.meta.languages.forEach(l => out.push(l));
  (ch.langExtra || []).forEach(l => l && out.push(l));
  return [...new Set(out)];
}
function langSlots(ch) { // number of extra class languages to choose
  const c = IDX.cls[ch.classId]; if (!c || !c.meta.langAt) return 0; let n = 0;
  for (const l in c.meta.langAt) if (ch.level >= +l) n += c.meta.langAt[l]; return n;
}

// --- equipment / inventory
function inventory(ch) {
  const items = []; let gold = 0; const c = IDX.cls[ch.classId]; const bg = IDX.bg[ch.bgId];
  const take = (opt, from) => { if (!opt) return; opt.items.forEach(it => items.push({ ...it, from })); gold += opt.gold || 0; };
  if (c) take(c.equipment.find(o => o.letter === ch.equipClass), "класс");
  if (bg) take(bg.equipment.find(o => o.letter === ch.equipBg), "предыстория");
  (ch.extraItems || []).forEach(it => { items.push({ ...it, from: "куплено" }); gold -= (it.paid || 0); });
  return { items, gold: Math.round(gold * 100) / 100 };
}

// --- main derive
// Единый расчёт листа: экран, PDF, карточки, валидатор и тесты используют только его.
// У чисел есть «parts» — из чего они сложились (для пояснений «Скрытность +7 = Ловкость +3 + …»).
function derive(ch) {
  const c = IDX.cls[ch.classId]; const meta = c ? c.meta : {}; const L = ch.level; const pb = profBonus(L);
  const sub = c && c.subclasses.find(s => s.id === ch.subclassId && L >= c.subLevel);
  const sp = IDX.sp[ch.speciesId]; const bg = IDX.bg[ch.bgId];
  const ab = abilityScores(ch); const S = ab.scores; const M = {};
  ABILITIES.forEach(a => M[a.id] = S[a.id] == null ? 0 : mod(S[a.id]));
  const feats = charFeats(ch); const rules = activeRules(ch);
  const d = { ch, cls: c, meta, sub, sp, bg, L, pb, ab, S, M, feats, rules };
  const P = (t, v, src) => ({ t, v, src });
  // особенности вида с учётом уровня получения
  d.spTraits = sp ? parseTraits(speciesTraitsHtml(sp, ch.sp.variant)).map(t => { const lv = traitMinLevel(t); return { ...t, name: t.name || "Особенность", minLevel: lv, active: L >= lv }; }) : [];
  // спасброски
  const saveProf = new Set(c ? c.saves : []); const saveWhy = {};
  feats.forEach(f => { if ((f.feat.en || "").toLowerCase() === "resilient") { const fc = fch(ch, f); if (fc.ab) { saveProf.add(fc.ab); saveWhy[fc.ab] = "черта «" + f.feat.name + "»"; } } });
  if (ch.classId === "monk" && L >= 14) ABILITIES.forEach(a => { if (!saveProf.has(a.id)) saveWhy[a.id] = "Алмазная душа"; saveProf.add(a.id); });
  rules.forEach(r => { if (r.saveProf && !saveProf.has(r.saveProf)) { saveProf.add(r.saveProf); saveWhy[r.saveProf] = r.name; } });
  d.saves = {}; ABILITIES.forEach(a => { const prof = saveProf.has(a.id); const parts = [P(a.name, M[a.id], "характеристика")]; if (prof) parts.push(P("Бонус владения" + (saveWhy[a.id] ? " (" + saveWhy[a.id] + ")" : ""), pb, saveWhy[a.id] ? "подкласс" : "класс")); if (ch.classId === "paladin" && L >= 6) parts.push(P("Аура защиты (ХАР, мин. +1; не действует, если Недееспособен)", Math.max(1, M.cha), "класс")); d.saves[a.id] = { prof, val: parts.reduce((s, p) => s + p.v, 0), parts }; });
  // проверки характеристик и навыки
  const sk = skillProfs(ch); d.skillProf = sk;
  const jack = rules.some(r => r.jack); const half = Math.floor(pb / 2);
  const ord = meta.order && meta.order.options.find(o => o.id === ch.order);
  const checkB = rules.filter(r => r.checkBonus);
  const chkBonus = abId => checkB.filter(r => r.checkBonus.ab === abId).map(r => P(r.name, Math.max(r.checkBonus.min ?? -99, M[r.checkBonus.from]), "подкласс"));
  d.checks = {}; ABILITIES.forEach(a => { const parts = [P(a.name, M[a.id], "характеристика"), ...chkBonus(a.id)]; d.checks[a.id] = { val: parts.reduce((s, p) => s + p.v, 0), parts }; });
  d.skills = {};
  SKILL_IDS.forEach(k => {
    const a = SKILLS[k].ab; const parts = [P(AB[a].name, M[a], "характеристика")]; const note = [];
    if (sk.prof[k]) parts.push(P("Бонус владения", pb, (sk.why[k] || []).join(", ")));
    if (sk.exp[k]) parts.push(P("Экспертность", pb, "класс"));
    if (!sk.prof[k] && jack) { parts.push(P("Мастер на все руки", half, "класс")); note.push("Мастер на все руки"); }
    if (ord && ord.bonusSkills && ord.bonusSkills.includes(k)) { parts.push(P(ord.name, Math.max(1, M.wis), "класс")); note.push(ord.name); }
    chkBonus(a).forEach(p => { parts.push(p); note.push(p.t); });
    d.skills[k] = { val: parts.reduce((s, p) => s + p.v, 0), prof: !!sk.prof[k], exp: !!sk.exp[k], note, parts };
  });
  d.passive = 10 + d.skills.perception.val;
  d.passiveInv = 10 + d.skills.investigation.val;
  d.passiveIns = 10 + d.skills.insight.val;
  // хиты: 1-й уровень — максимум кости, дальше среднее (округлённое вверх) + ТЕЛ, минимум 1 за уровень
  if (c && S.con != null) {
    const hd = c.hd; const per = hd / 2 + 1; let hp = Math.max(1, hd + M.con); for (let i = 2; i <= L; i++) hp += Math.max(1, per + M.con);
    const parts = ["1-й уровень: " + hd + " " + fmt(M.con) + " ТЕЛ" + (L > 1 ? "; уровни 2–" + L + ": по " + per + " " + fmt(M.con) + " ТЕЛ (мин. 1)" : "")];
    if (hasFeatEn(ch, "Tough")) { hp += 2 * L; parts.push("Крепкий +" + 2 * L); }
    if (sp && sp.id === "dwarf") { hp += L; parts.push("Дварфийская стойкость +" + L); }
    if (sub && /draconic/.test(sub.id)) { hp += L; parts.push("Драконья стойкость +" + L); }
    if (hasFeatEn(ch, "Boon of Fortitude")) { hp += 40; parts.push("Дар стойкости +40"); }
    d.hp = hp; d.hpParts = parts; d.hitDice = L + "к" + hd;
  }
  // КЗ: варианты не складываются — берётся лучший допустимый
  const inv = inventory(ch); d.inv = inv;
  const at = armorTraining(ch); d.armorTraining = at; d.weaponProf = weaponProf(ch);
  const armors = inv.items.map(i => i.id && IDX.eq[i.id]).filter(e => e && /armor/.test(e.group));
  const shieldItem = inv.items.some(i => i.id && IDX.eq[i.id] && IDX.eq[i.id].group === "shield");
  const hasShield = shieldItem && at.has("shield");
  const defense = hasFeatEn(ch, "Defense");
  const acOpts = [];
  const dex = M.dex; const sh = hasShield ? " + щит (+2)" : "";
  acOpts.push({ ac: 10 + dex + (hasShield ? 2 : 0), how: "10 + ЛОВ" + sh, armor: null, shield: hasShield });
  if (meta.unarmored === "con") acOpts.push({ ac: 10 + dex + M.con + (hasShield ? 2 : 0), how: "Защита без доспехов: 10 + ЛОВ + ТЕЛ" + sh, shield: hasShield });
  if (meta.unarmored === "wis") acOpts.push({ ac: 10 + dex + M.wis, how: "Защита без доспехов: 10 + ЛОВ + МДР (без щита)", shield: false });
  if (sub && /draconic/.test(sub.id)) acOpts.push({ ac: 10 + dex + M.cha + (hasShield ? 2 : 0), how: "Драконья стойкость: 10 + ЛОВ + ХАР" + sh, shield: hasShield });
  if (sub && sub.id === "dance") acOpts.push({ ac: 10 + dex + M.cha, how: "Ослепительная работа ног: 10 + ЛОВ + ХАР (без доспехов и щита)", shield: false });
  armors.forEach(e => {
    const trained = at.has(e.group.replace("_armor", ""));
    const dx = e.dexMax === 0 ? 0 : Math.min(dex, e.dexMax == null ? 99 : e.dexMax);   // тяжёлый доспех не учитывает Ловкость вовсе (и штраф тоже)
    const base = e.ac + dx + (hasShield ? 2 : 0) + (defense ? 1 : 0);
    acOpts.push({ ac: base, how: e.name + " " + e.ac + (e.dexMax !== 0 ? " + ЛОВ" + (e.dexMax != null && e.dexMax < 10 ? " (макс. " + e.dexMax + ")" : "") : "") + sh + (defense ? " + Оборона (+1)" : ""), armor: e, trained, untrained: !trained, shield: hasShield });
  });
  const valid = acOpts.filter(o => !o.untrained);
  valid.sort((a, b) => b.ac - a.ac);
  d.acBest = valid[0]; d.ac = valid[0].ac; d.acOpts = acOpts;
  if (sp && sp.id === "warforged") { d.ac += 1; d.acBest = { ...d.acBest, how: d.acBest.how + " + Встроенная защита (+1)" }; }
  d.wearingHeavy = !!(d.acBest.armor && d.acBest.armor.group === "heavy_armor");
  d.acNotes = []; if (shieldItem && !at.has("shield")) d.acNotes.push("щит не учтён: нет тренированности");
  // скорость
  let speed = speciesSpeed(sp, ch.sp.variant); const spNotes = [];
  const noArmor = !d.acBest.armor;
  if (ch.classId === "barbarian" && L >= 5 && !d.wearingHeavy) { speed += 10; spNotes.push("Быстрое передвижение +10"); }
  if (ch.classId === "monk" && L >= 2 && noArmor && !d.acBest.shield && !hasShield) { const v = tableNum(c, L, "Движение без доспехов"); if (v) { speed += v; spNotes.push("Движение без доспехов +" + v); } }
  rules.forEach(r => { if (r.speed && !(r.noHeavy && d.wearingHeavy)) { speed += r.speed; spNotes.push(r.name + " +" + r.speed); } });
  if (hasFeatEn(ch, "Speedy")) { speed += 10; spNotes.push("Быстрый +10"); }
  if (hasFeatEn(ch, "Boon of Speed")) { speed += 30; spNotes.push("Дар скорости +30"); }
  if (d.acBest.armor && d.acBest.armor.strReq && S.str != null && S.str < d.acBest.armor.strReq) { speed -= 10; spNotes.push("доспех требует Силы " + d.acBest.armor.strReq + ": −10"); }
  d.speed = speed; d.speedNotes = spNotes;
  d.size = ch.sp.size || (sp ? sp.sizes[0] : "M");
  // чувства
  d.darkvision = speciesDarkvision(sp, ch.sp.variant);
  rules.forEach(r => { if (r.darkvision) d.darkvision = d.darkvision ? d.darkvision + r.darkvision : r.darkvision; });
  d.senses = d.darkvision ? ["Тёмное зрение " + d.darkvision + " фт."] : [];
  // инициатива
  const initParts = [P("Ловкость", M.dex, "характеристика")];
  if (hasFeatEn(ch, "Alert")) initParts.push(P("Бдительный", pb, "черта"));
  // «Мастер на все руки» (PHB 2024) — только к проверкам, использующим навык без владения; к Инициативе и «чистым» проверкам не добавляется
  rules.forEach(r => { if (r.init) initParts.push(P(r.name + " (" + AB[r.init].short + ")", M[r.init], "подкласс")); });
  d.init = initParts.reduce((s, p) => s + p.v, 0); d.initParts = initParts;
  // защиты и ситуативные бонусы
  d.resist = []; d.condImm = []; d.situational = rules.filter(r => r.situational).map(r => r.situational);
  rules.forEach(r => { (r.resist || []).forEach(x => d.resist.push(x + " (" + r.name + ")")); (r.condImm || []).forEach(x => d.condImm.push(x + " (" + r.name + ")")); if (r.resistBy) { const v = (ch.subOpt || {})[r.resistBy.key]; if (v != null && r.resistBy.map[v]) d.resist.push(r.resistBy.map[v] + " (" + r.name + ")"); } });
  d.spTraits.filter(t => t.active).forEach(t => { const txt = stripTags(t.html); const m = txt.match(/Сопротивлени\S*\s+(?:к\s+)?(?:урону\s+)?([^.]*)/i); if (!m) return; let types = dmgTypesIn(m[1].split(/\.\s/)[0]); if (!types.length && sp.id === "dragonborn" && ch.sp.ancestry) { const opt = (speciesChoiceSpecs(sp, ch.sp.variant).find(x => x.key === "ancestry") || { options: [] }).options.find(o => o.id === ch.sp.ancestry); if (opt) types = dmgTypesIn(opt.hint); } types.forEach(x => d.resist.push(x + " (" + t.name + ")")); });
  d.resist = [...new Set(d.resist)];
  // владения и языки
  d.tools = toolProfs(ch); d.languages = languagesOf(ch);
  // заклинания
  const ci = castInfo(ch); d.cast = ci;
  if (ci) { d.spellMod = M[ci.ab]; d.spellDC = 8 + pb + M[ci.ab]; d.spellAtk = pb + M[ci.ab]; }
  d.spellsKnown = collectSpells(ch, d);
  d.attacks = attacks(ch, d);
  // ресурсы класса
  d.resources = c ? resourceCols(c).map(n => ({ name: n, val: tableVal(c, L, n) })).filter(r => r.val && r.val !== "-" && r.val !== "—") : [];
  if (ch.classId === "paladin") d.resources.unshift({ name: "Возложение рук (запас)", val: 5 * L });
  if (ch.classId === "monk" && L >= 1) d.resources.unshift({ name: "Безоружный удар (Боевые искусства)", val: tableVal(c, L, "Боевые искусства") });
  // ресурсы, которых нет в таблице класса (числа — из текста умений)
  if (ch.classId === "fighter" && L >= 2) d.resources.push({ name: "Всплеск действий", val: L >= 17 ? 2 : 1, rest: "Короткий или Долгий отдых" });
  if (ch.classId === "fighter" && L >= 9) d.resources.push({ name: "Неукротимый", val: L >= 17 ? 3 : L >= 13 ? 2 : 1, rest: "Долгий отдых" });
  if (ch.classId === "bard") d.resources.push({ name: "Бардовское вдохновение (использований)", val: Math.max(1, M.cha), rest: L >= 5 ? "Короткий или Долгий отдых" : "Долгий отдых" });
  if (ch.classId === "wizard") d.resources.push({ name: "Магическое восстановление (сумма уровней ячеек)", val: Math.ceil(L / 2), rest: "1 раз в день, после Короткого отдыха" });
  d.features = featureList(ch, d);
  return d;
}
// для пояснений: «Скрытность +7 = Ловкость +3, Бонус владения +2, Экспертность +2»
function partsText(parts) { return (parts || []).filter(p => p.v || p.t).map(p => p.t + " " + fmt(p.v)).join(", "); }

function collectSpells(ch, d) {
  // returns [{id, spell, src, always, prepared, kind:'cantrip'|'spell', ab}]
  const out = []; const seen = new Set(); const S = d;
  const push = (id, src, opts = {}) => {
    const s = IDX.spell[id]; if (!s) return; const key = id + "|" + (opts.always ? "a" : "") + src;
    if (seen.has(id) && !opts.force) return; seen.add(id);
    out.push({ id, spell: s, src, ...opts });
  };
  const ci = d.cast; const c = d.cls;
  ch.cantrips.forEach(id => push(id, c ? c.name : "Класс", { ab: ci && ci.ab }));
  (ch.altCantrips || []).forEach(id => push(id, (c && c.meta.style && c.meta.style.alt.name) || "Боевой стиль", { ab: ci && ci.ab }));
  if (ci && ci.spellbook) {
    ch.spells.forEach(id => push(id, "Книга заклинаний", { ab: ci.ab, prepared: ch.prepared.includes(id), book: true }));
  } else ch.spells.forEach(id => push(id, c ? c.name : "Класс", { ab: ci && ci.ab, prepared: true }));
  // always prepared
  if (c) featureAlwaysSpells(c.features, ch.level).forEach(r => push(r.id, r.from, { always: true, ab: (ci && ci.ab) || c.primary[0] }));
  if (d.sub) {
    subAlwaysRows(ch, d.sub).forEach(r => { if (ch.level >= r.level) r.ids.forEach(id => push(id, d.sub.name, { always: true, ab: ci && ci.ab })); });
    featureAlwaysSpells(d.sub.features, ch.level).forEach(r => push(r.id, d.sub.name + ": " + r.from, { always: true, ab: ci && ci.ab }));
  }
  // species
  if (d.sp) speciesSpells(d.sp, ch.sp.variant).forEach(r => { if (ch.level >= r.level) push(r.id, d.sp.name, { always: true, ab: ch.sp.spAbility || "cha", species: true }); });
  // feats (Magic Initiate etc.)
  d.feats.forEach(f => {
    const fc = fch(ch, f);
    (fc.cantrips || []).forEach(id => push(id, "Черта «" + f.feat.name + "»", { ab: fc.spAb || "int", feat: true }));
    (fc.spells || []).forEach(id => push(id, "Черта «" + f.feat.name + "»", { ab: fc.spAb || "int", always: true, feat: true }));
    [...(f.feat.html || "").matchAll(/всегда подготовлен[ыо][^.]*?data-spell="(\d+)"/g)].forEach(m => push(+m[1], "Черта «" + f.feat.name + "»", { always: true, feat: true, ab: fc.spAb || fc.ab }));
  });
  return out;
}

function attacks(ch, d) {
  const out = []; const { M, pb } = d; const wp = d.weaponProf;
  const archery = hasFeatEn(ch, "Archery"); const dueling = hasFeatEn(ch, "Dueling");
  const monk = ch.classId === "monk"; const maDie = monk ? (tableVal(d.cls, ch.level, "Боевые искусства") || "1к6") : null;
  const mastered = new Set(ch.masteries || []);
  const seen = new Set();
  d.inv.items.forEach(it => {
    const e = it.id && IDX.eq[it.id]; if (!e || !/weapon/.test(e.group) || seen.has(e.id)) return; seen.add(e.id);
    const props = e.props || []; const ranged = /ranged/.test(e.group);
    const finesse = props.includes("finesse");
    const monkWeapon = monk && ((/simple/.test(e.group) && !ranged) || (/martial/.test(e.group) && !ranged && props.includes("light")));
    let abil = ranged ? "dex" : (finesse || monkWeapon) ? (M.dex >= M.str ? "dex" : "str") : "str";
    const prof = isProfWeapon(ch, e, wp);
    let atk = M[abil] + (prof ? pb : 0) + (archery && ranged ? 2 : 0);
    let die = e.dmg || "1";
    if (monkWeapon && maDie && dieAvg(maDie) > dieAvg(die)) die = maDie;
    let dmg = die + (M[abil] ? " " + fmt(M[abil]).replace("−", "− ").replace("+", "+ ") : "");
    const notes = [];
    if (e.versatile) notes.push("двумя руками " + e.versatile);
    if (e.range) notes.push("дис. " + e.range);
    if (dueling && !ranged && !props.includes("twohanded")) notes.push("Дуэлянт: +2 к урону одной рукой");
    out.push({ name: e.name, atk, dmg, type: e.dmgType || "", mastery: mastered.has(e.id) ? e.mastery : null, masteryAll: e.mastery, prof, notes, props: propNames(props), eq: e });
  });
  // unarmed strike
  const uAb = monk && M.dex > M.str ? "dex" : "str";
  const uDie = monk ? maDie : "1";
  out.push({ name: "Безоружный удар", atk: M[uAb] + pb, dmg: monk ? uDie + (M[uAb] ? " " + fmt(M[uAb]).replace("−", "− ").replace("+", "+ ") : "") : String(Math.max(0, 1 + M[uAb])), type: "Дробящий", prof: true, notes: monk ? ["Боевые искусства"] : [], unarmed: true });
  // attack cantrips
  d.spellsKnown.filter(k => k.spell.level === 0 && (k.spell.attack || k.spell.save)).forEach(k => {
    const s = k.spell; const txt = stripTags(s.html); const dm = txt.match(/(\d+)к(\d+)/);
    if (!dm) return;
    const tier = 1 + (ch.level >= 5) + (ch.level >= 11) + (ch.level >= 17);
    const abm = M[k.ab || (d.cast && d.cast.ab) || "int"];
    let dice = (+dm[1] * tier) + "к" + dm[2]; let notes = [];
    if (s.en === "Eldritch Blast") { dice = "1к" + dm[2]; notes.push(tier + " " + (tier === 1 ? "луч" : "луча")); if (ch.invocations.some(i => /Мучительный взрыв/.test(i))) dice += " " + fmt(M.cha); }
    const typeM = txt.match(/(\d+к\d+)\s+(?:урона\s+)?([А-ЯЁ][а-яё]+)(?:\s+урона)?/);
    out.push({ name: s.name, spell: s, atk: s.attack ? pb + abm : null, dc: s.save ? 8 + pb + abm : null, dmg: dice, type: typeM ? typeM[2] : "", notes: [...notes, s.range].filter(Boolean), cantrip: true });
  });
  return out;
}
function dieAvg(d) { const m = String(d).match(/(\d+)к(\d+)/); return m ? +m[1] * (+m[2] + 1) / 2 : (+d || 1); }
const PROP_NAMES = { light: "Лёгкое", finesse: "Фехтовальное", heavy: "Тяжёлое", "two-handed": "Двуручное", twohanded: "Двуручное", thrown: "Метательное", versatile: "Универсальное", reach: "Досягаемость", ammunition: "Боеприпас", loading: "Перезарядка", range: "Дальнобойное" };
function propNames(p) { return (p || []).map(x => PROP_NAMES[x] || x); }

function featureList(ch, d) {
  const out = []; const c = d.cls; if (!c) return out; const L = ch.level;
  c.features.forEach(f => {
    if (f.level > L) return;
    if (f.subclassPlace) {
      if (d.sub) d.sub.features.filter(sf => sf.level === f.level || (f.level === c.subLevel && sf.level <= f.level && !c.features.some(ff => ff.subclassPlace && ff.level === sf.level && ff !== f))).forEach(sf => out.push({ ...sf, src: d.sub.name, sub: true }));
      else out.push({ ...f, src: c.name, placeholder: true });
      return;
    }
    if (/^Увеличение характеристик/.test(f.title) || /^Эпический дар/.test(f.title)) {
      const a = ch.asi[f.level]; let t = f.title;
      if (a && (a.type || (f.level === c.epicLevel ? "feat" : "asi")) === "asi" && a.a1) t += ": " + ((a.mode || "2") === "11" ? [a.a1, a.a2].filter(Boolean).map(x => AB[x].name + " +1").join(", ") : AB[a.a1].name + " +2");
      if (a && a.type === "feat" && IDX.feat[a.feat]) t = f.title + ": черта «" + IDX.feat[a.feat].name + "»";
      out.push({ ...f, title: t, src: c.name, asi: true }); return;
    }
    out.push({ ...f, src: c.name });
  });
  // subclass features not covered by placeholders (safety)
  if (d.sub) d.sub.features.forEach(sf => { if (sf.level <= L && !out.some(o => o.sub && o.title === sf.title && o.level === sf.level)) out.push({ ...sf, src: d.sub.name, sub: true }); });
  out.sort((a, b) => a.level - b.level);
  return out;
}

// ---- валидация: validate()/todos() — в rules.js
function speciesSpecText(s) {
  if (s.type === "variant") return s.label === "Наследие исчадий" ? s.label : "Разновидность";
  if (s.type === "size") return "Размер";
  if (s.type === "ability") return "Заклинательная характеристика вида";
  if (s.type === "skill") { const m = s.label.match(/^(.*?)\s*\((\d+\/\d+)\)$/); return "Навык «" + (m ? m[1] : s.label) + "»" + (m ? " " + m[2] : ""); }
  if (s.type === "tool") return "Инструмент «" + s.label.replace(/:\s*инструмент$/, "") + "»";
  if (s.type === "originFeat") return "Черта происхождения";
  return s.label;
}
// выборы внутри черт: те же, что показывает featBlock
function featPath(fe) { return fe.level ? "asi." + fe.level + ".ch" : "featCh." + fe.key; }
function featMiList(fe, fc) { const fixed = /(Жрец)/.test(fe.note || "") ? "cleric" : /(Друид)/.test(fe.note || "") ? "druid" : /(Волшебник)/.test(fe.note || "") ? "wizard" : null; return { fixed, list: fixed || fc.list }; }
function featChoiceReqs(ch, fe) {
  const f = fe.feat; const fc = (fe.level ? ((ch.asi[fe.level] || {}).ch) : ch.featCh[fe.key]) || {};
  const en = (f.en || "").toLowerCase(); const out = []; const k = "feat:" + fe.key + ":"; const nm = f.name;
  const one = (sub, text, done) => out.push({ key: k + sub, text: nm + ": " + text, done: !!done });
  const many = (sub, text, arr, max) => out.push({ key: k + sub, text: nm + ": " + text, done: (arr || []).length === max, over: (arr || []).length > max, n: (arr || []).length, max });
  if (f.asi) one("ab", "+1 к характеристике", fc.ab);
  if (en === "magic initiate") {
    const mi = featMiList(fe, fc);
    if (!mi.fixed) one("list", "список заклинаний", fc.list);
    if (mi.list) { many("cantrips", "заговоры", fc.cantrips, 2); many("spells", "заклинание 1-го уровня", fc.spells, 1); one("spAb", "заклинательная характеристика", fc.spAb); }
  }
  if (en === "skilled") many("picks", "навыки или инструменты", fc.picks, 3);
  if (en === "crafter" || en === "musician") many("tools", "инструменты", fc.tools, 3);
  if (en === "skill expert") { one("skill", "владение навыком", fc.skill); one("exp", "экспертность", fc.exp); }
  if (/заклинание 1-го уровня школы [А-ЯЁа-яё]+ или [А-ЯЁа-яё]+/.test(stripTags(f.html))) many("spells", "заклинание 1-го уровня", fc.spells, 1);
  return out;
}

// structured class/feat choices that live on the "features" step
function choiceSpecs(ch) {
  const specs = []; const c = IDX.cls[ch.classId]; if (!c) return specs; const L = ch.level; const m = c.meta;
  if (m.order) specs.push({ key: "order", label: m.order.feature, single: true, value: ch.order });
  if (m.style && L >= m.style.level) specs.push({ key: "style", label: "Боевой стиль", single: true, value: ch.style });
  if (m.style && m.style.alt && ch.style === m.style.alt.id && L >= m.style.level) specs.push({ key: "altCantrips", label: m.style.alt.name + ": заговоры", count: m.style.alt.n, value: ch.altCantrips, step: "spells" });
  const mc = masteryCount(ch); if (mc) specs.push({ key: "masteries", label: "Оружейное мастерство", count: mc, value: ch.masteries });
  if (m.tools && m.tools.choose) specs.push({ key: "classTools", label: "Инструменты класса", count: m.tools.choose.n, value: ch.classTools });
  const bg = IDX.bg[ch.bgId]; if (bg && bg.toolChoice) specs.push({ key: "bgTool", label: "Инструмент предыстории", single: true, value: ch.bgTool, step: "background" });
  if (m.expertise) Object.keys(m.expertise).forEach(l => { if (L >= +l) specs.push({ key: "expertise:" + l, label: "Экспертность (" + l + " ур.)", count: m.expertise[l], value: ch.expertise[l] || [] }); });
  if (m.scholar && L >= m.scholar.level) specs.push({ key: "expertise:scholar", label: "Академические знания (экспертность)", count: 1, value: ch.expertise.scholar || [] });
  const ls = langSlots(ch); if (ls) specs.push({ key: "langExtra", label: "Дополнительные языки класса", count: ls, value: ch.langExtra });
  if (m.invocations) { const n = tableNum(c, L, m.invocations.col); if (n) specs.push({ key: "invocations", label: "Таинственные воззвания", count: n, value: ch.invocations }); }
  if (m.metamagic) { let n = 0; for (const l in m.metamagic) if (L >= +l) n += m.metamagic[l]; if (n) specs.push({ key: "metamagic", label: "Метамагия", count: n, value: ch.metamagic }); }
  if (ch.subclassId === "battlemaster" && L >= 3) { const n = 3 + (L >= 7 ? 2 : 0) + (L >= 10 ? 2 : 0) + (L >= 15 ? 2 : 0); specs.push({ key: "maneuvers", label: "Боевые приёмы", count: n, value: ch.maneuvers }); }
  [...c.asiLevels, c.epicLevel].filter(l => l <= L).forEach(l => { const a = ch.asi[l]; const aType = a && (a.type || (l === c.epicLevel ? "feat" : "asi")); const ok = a && ((aType === "asi" && a.a1 && ((a.mode || "2") !== "11" || (a.a2 && a.a2 !== a.a1))) || (aType === "feat" && a.feat)); specs.push({ key: "asi:" + l, label: (l === c.epicLevel ? "Эпический дар" : "Увеличение характеристик") + " (" + l + " ур.)", single: true, value: ok ? 1 : null }); });
  return specs;
}
function masteryCount(ch) {
  const c = IDX.cls[ch.classId]; if (!c || !c.meta.mastery) return 0;
  if (c.meta.mastery.col) return tableNum(c, ch.level, c.meta.mastery.col);
  return c.meta.mastery.n || 0;
}
