// ===== Auto-fill & random character =====
function srcList(ch) { return ch.sources || SETTINGS.sources; }
// Режимы автогенерации: beginner — рекомендованный для новичка (по умолчанию), optimized — сильнее по числам, random — случайный, но легальный
const AUTO = { mode: "beginner" };
const autoPref = p => AUTO.mode === "random" ? [] : p;
// Оптимизированный набор (покупка за очки, 27 очков): основная 15, Телосложение 15, вторая важная 15, остальные 8
const OPT_SECOND = { barbarian: "dex", bard: "dex", cleric: "con", druid: "con", fighter: "con", monk: "wis", paladin: "cha", ranger: "wis", rogue: "con", sorcerer: "con", warlock: "con", wizard: "con", artificer: "con" };
function autoStep(ch, step) {
  const S = srcList(ch); const on = s => S.includes(s);
  if (step === "class" || step === "all") {
    if (!ch.classId) ch.classId = pick(CLASS_ORDER.filter(id => IDX.cls[id] && on(IDX.cls[id].source)));
    const c = IDX.cls[ch.classId];
    if (c && ch.level >= c.subLevel && !ch.subclassId) { const subs = c.subclasses.filter(s => on(s.source)); const ph = AUTO.mode === "random" ? [] : subs.filter(s => s.source === "PH24"); const s = pick(ph.length ? ph : subs.length ? subs : c.subclasses); if (s) ch.subclassId = s.id; }
  }
  const c = IDX.cls[ch.classId];
  if (step === "background" || step === "all") {
    if (!ch.bgId) {
      let list = DATA.backgrounds.filter(b => on(b.source));
      if (c) { const fit = list.filter(b => c.primary.some(a => b.abilities.includes(a))); if (fit.length) list = fit; }
      ch.bgId = pick(list).id;
    }
    const bg = IDX.bg[ch.bgId];
    if (bg && bg.toolChoice && !ch.bgTool) ch.bgTool = pick(toolOptions(bg.toolChoice.from));
    if (bg && bg.featCat && !ch.bgFeat) { const list = DATA.feats.filter(f => f.cat === bg.featCat && S.includes(f.source)); const rec = list.find(f => f.name === bg.featRec); ch.bgFeat = (rec || pick(list) || {}).id || null; }
  }
  if (step === "species" || step === "all") {
    if (!ch.speciesId) { const list = DATA.species.filter(s => on(s.source)); ch.speciesId = pick(list).id; ch.sp = {}; }
    const sp = IDX.sp[ch.speciesId];
    for (let pass = 0; pass < 2; pass++) speciesChoiceSpecs(sp, ch.sp.variant).forEach(spec => {
      if (ch.sp[spec.key]) return;
      if (spec.oneOf && speciesChoiceSpecs(sp, ch.sp.variant).some(x => x.oneOf === spec.oneOf && ch.sp[x.key])) return; // «одно из»
      if (spec.type === "variant") ch.sp.variant = pick(sp.variants.filter(v => on(v.source))).id;
      else if (spec.type === "size") ch.sp.size = sp.sizes.includes("M") ? "M" : sp.sizes[0];
      else if (spec.type === "ability") { const ca = c && c.meta.cast && c.meta.cast.ab; ch.sp.spAbility = spec.options.includes(ca) ? ca : bestOf(ch, spec.options); }
      else if (spec.type === "skill") { const pr = skillProfs(ch).prof; const free = spec.options.filter(k => !pr[k]); ch.sp[spec.key] = pick(free.length ? free : spec.options); }
      else if (spec.type === "list") ch.sp[spec.key] = pick(spec.options).id;
      else if (spec.type === "tool") ch.sp.tool = pick(ALL_TOOLS);
      else if (spec.type === "originFeat") { const sk = DATA.feats.find(f => f.en === "Skilled"); ch.sp.originFeat = sk ? sk.id : pick(DATA.feats.filter(f => f.cat === "origin")).id; }
    });
    const langs = ch.languages.filter(Boolean);
    const pref = { elf: "Эльфийский", dwarf: "Дварфийский", halfling: "Язык полуросликов", gnome: "Гномий", orc: "Орочий", dragonborn: "Драконий", goliath: "Великаний", tiefling: "Инфернальный" }[ch.speciesId];
    if (pref && !langs.includes(pref) && langs.length < 2 && LANG_COMMON.includes(pref)) langs.push(pref);
    while (langs.length < 2) { const l = pick(LANG_COMMON.filter(x => !langs.includes(x))); langs.push(l); }
    ch.languages = langs;
  }
  if (step === "abilities" || step === "all") {
    const b = baseScores(ch);
    if (Object.values(b).some(v => v == null)) {
      if (ch.abilityMethod === "roll" && ch.rolls.length === 6) assignRolled(ch);
      else if (AUTO.mode === "random") { ch.abilityMethod = "standard"; const v = shuffle(STANDARD_ARRAY); ch.base = {}; ABILITIES.forEach((a, i) => ch.base[a.id] = v[i]); }
      else if (AUTO.mode === "optimized" && c) { ch.abilityMethod = "pointbuy"; const pb = { str: 8, dex: 8, con: 8, int: 8, wis: 8, cha: 8 }; const want = [...new Set([c.primary[0], "con", OPT_SECOND[c.id] || "dex", "dex", "wis"])].slice(0, 3); want.forEach(a => pb[a] = 15); ch.pointBuy = pb; ch.base = { ...pb }; }
      else { ch.abilityMethod = "standard"; ch.base = { ...(c ? c.meta.array : { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 }) }; }
    }
    if (ch.abilityMethod === "pointbuy" && pointsSpent(ch.pointBuy) > 27) ch.pointBuy = { str: 8, dex: 8, con: 8, int: 8, wis: 8, cha: 8 };
    const bg = IDX.bg[ch.bgId];
    if (bg && ch.bgMode === "21" && (!ch.bgPlus2 || !ch.bgPlus1)) {
      const base = baseScores(ch); const prim = c ? c.primary : [];
      const order = AUTO.mode === "random" ? shuffle(bg.abilities) : bg.abilities.slice().sort((x, y) => (prim.includes(y) - prim.includes(x)) || ((base[y] || 0) % 2 - (base[x] || 0) % 2) || ((base[y] || 0) - (base[x] || 0)));
      ch.bgPlus2 = order[0]; ch.bgPlus1 = order[1];
    }
  }
  // снаряжение выбираем до мастерства оружия: мастерство берётся для оружия, которое реально есть
  if (step === "equipment" || step === "all") {
    if (c && !ch.equipClass) ch.equipClass = bestEquipOption(ch);
    const bg = IDX.bg[ch.bgId]; if (bg && !ch.equipBg) ch.equipBg = AUTO.mode === "random" ? pick(bg.equipment).letter : bg.equipment[0].letter;
    if (step === "equipment") autoFeatures(ch, true);
  }
  if (step === "features" || step === "all") autoFeatures(ch);
  if (step === "spells" || step === "all") autoSpells(ch);
  if (step === "details" || step === "all") autoDetails(ch, step === "details");
  return ch;
}
function bestOf(ch, abs) { const S = abilityScores(ch).scores; return abs.slice().sort((a, b) => (S[b] || 0) - (S[a] || 0))[0]; }
function assignRolled(ch) {
  const c = IDX.cls[ch.classId]; const arr = c ? c.meta.array : { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 };
  const order = Object.keys(arr).sort((a, b) => arr[b] - arr[a]); const vals = ch.rolls.map(r => r.total).sort((a, b) => b - a);
  ch.base = {}; order.forEach((a, i) => ch.base[a] = vals[i]);
}
// воззвания: берутся только те, чьи требования выполнены (уровень, другое воззвание, заговор) — иначе нормализация их отложит и выбор окажется недобран
function fillInvocations(ch, n, options, prefer = []) {
  const out = (ch.invocations || []).filter(x => options.includes(x) && invocationOk(ch, x, ch.invocations)).slice(0, n);
  const order = [...autoPref(prefer).filter(p => options.includes(p)), ...shuffle(options.slice())];
  for (let pass = 0; pass < 3 && out.length < n; pass++)
    for (const v of order) { if (out.length >= n) break; const cap = invocationCap(ch, v); if (out.filter(x => x === v).length >= Math.min(cap, 1)) continue; if (invocationOk(ch, v, out)) out.push(v); }
  return out;
}
function fillMulti(arr, n, options, prefer = []) {
  prefer = autoPref(prefer);
  const out = [...new Set((arr || []).filter(x => options.includes(x)))].slice(0, n);
  for (const p of prefer) { if (out.length >= n) break; if (options.includes(p) && !out.includes(p)) out.push(p); }
  const rest = shuffle(options.filter(o => !out.includes(o)));
  while (out.length < n && rest.length) out.push(rest.shift());
  return out;
}
const SKILL_PREF = { barbarian: ["athletics", "perception", "survival", "intimidation"], bard: ["persuasion", "performance", "deception", "insight", "perception"], cleric: ["insight", "medicine", "religion", "persuasion"], druid: ["nature", "perception", "survival", "animalHandling", "medicine"], fighter: ["athletics", "perception", "intimidation", "survival"], monk: ["acrobatics", "stealth", "insight", "athletics"], paladin: ["athletics", "persuasion", "insight", "intimidation"], ranger: ["perception", "stealth", "survival", "nature", "investigation"], rogue: ["stealth", "sleightOfHand", "perception", "acrobatics", "deception", "investigation", "insight"], sorcerer: ["arcana", "persuasion", "deception", "insight"], warlock: ["arcana", "deception", "intimidation", "investigation"], wizard: ["arcana", "investigation", "history", "insight"], artificer: ["arcana", "investigation", "sleightOfHand", "perception"] };
function autoFeatures(ch, onlyMastery = false) {
  const c = IDX.cls[ch.classId]; if (!c) return; const m = c.meta; const L = ch.level;
  if (!onlyMastery) {
    const sk = skillProfs(ch); const opts = (c.skills.from === "any" ? SKILL_IDS : c.skills.from).filter(k => !sk.prof[k] || ch.classSkills.includes(k));
    ch.classSkills = fillMulti(ch.classSkills, c.skills.n, opts, SKILL_PREF[c.id] || []);
    if (m.order && !ch.order) ch.order = c.id === "cleric" ? (bestOf(ch, ["str", "wis"]) === "str" ? "protector" : "thaumaturge") : "magician";
    if (m.style && L >= m.style.level && !ch.style) {
      const S = abilityScores(ch).scores; const dexy = (S.dex || 0) > (S.str || 0);
      const want = c.id === "ranger" || (c.id === "fighter" && dexy) ? "Archery" : "Defense";
      const f = DATA.feats.find(x => x.en === want && x.cat === "fighting"); ch.style = f ? f.id : null;
    }
    if (m.tools && m.tools.choose) ch.classTools = fillMulti(ch.classTools, m.tools.choose.n, toolOptions(m.tools.choose.from));
    const bg = IDX.bg[ch.bgId]; if (bg && bg.toolChoice && !ch.bgTool) ch.bgTool = pick(toolOptions(bg.toolChoice.from));
    if (m.expertise) { const pr = skillProfs(ch).prof; const pref = { rogue: ["stealth", "sleightOfHand", "perception", "acrobatics"], bard: ["performance", "persuasion", "deception", "insight"], ranger: ["perception", "stealth", "survival"] }[c.id] || []; Object.keys(m.expertise).forEach(l => { if (L < +l) return; const taken = Object.entries(ch.expertise).filter(([k]) => k !== l).flatMap(([, v]) => v); ch.expertise[l] = fillMulti(ch.expertise[l], m.expertise[l], SKILL_IDS.filter(k => pr[k] && !taken.includes(k)), pref); }); }
    if (m.scholar && L >= m.scholar.level) { const pr = skillProfs(ch).prof; ch.expertise.scholar = fillMulti(ch.expertise.scholar, 1, m.scholar.skills.filter(k => pr[k]), ["arcana"]); }
    const ls = langSlots(ch); if (ls) ch.langExtra = fillMulti(ch.langExtra, ls, LANG_COMMON.filter(l => !ch.languages.includes(l)));
    if (m.invocations) { const n = tableNum(c, L, m.invocations.col); const list = (DATA.special["warlock/invocations"] || []).filter(i => (i.level || 0) <= L).map(i => i.name); ch.invocations = fillInvocations(ch, n, list, ["Мучительный взрыв", "Договор гримуара", "Мистическое копьё", "Договор клинка", "Маска многих лиц"]); }
    if (m.metamagic) { let n = 0; for (const l in m.metamagic) if (L >= +l) n += m.metamagic[l]; if (n) ch.metamagic = fillMulti(ch.metamagic, n, (DATA.special["sorcerer/metamagic"] || []).map(i => i.name), ["Ускоренное заклинание", "Неуловимое заклинание"]); }
    if (ch.subclassId === "battlemaster" && L >= 3) { const n = 3 + (L >= 7 ? 2 : 0) + (L >= 10 ? 2 : 0) + (L >= 15 ? 2 : 0); ch.maneuvers = fillMulti(ch.maneuvers, n, (DATA.special["fighter/maneuvers"] || []).map(i => i.name)); }
    // ASI
    [...c.asiLevels, c.epicLevel].filter(l => l <= L).forEach(l => {
      const a = ch.asi[l] || {}; const isEpic = l === c.epicLevel; const aType = a.type || (isEpic ? "feat" : "asi");
      if (aType === "feat" && a.feat) return;
      if (aType === "asi" && a.a1) {
        if ((a.mode || "2") === "11" && (!a.a2 || a.a2 === a.a1)) { const S = abilityScores(ch).scores; a.a2 = ["con", "dex", "wis", ...ABILITIES.map(x => x.id)].find(x => x !== a.a1 && (S[x] || 0) < 20) || null; }
        a.type = "asi"; ch.asi[l] = a; return;
      }
      if (isEpic) { const boon = DATA.feats.find(f => f.cat === "epic" && f.en === (c.meta.cast ? "Boon of Spell Recall" : "Boon of Combat Prowess")) || DATA.feats.find(f => f.cat === "epic"); ch.asi[l] = { type: "feat", feat: boon.id, ch: {} }; return; }
      const S = abilityScores(ch).scores; const prim = c.primary.slice().sort((x, y) => (S[y] || 0) - (S[x] || 0));
      const p = prim.find(x => (S[x] || 0) <= 18);
      if (p) ch.asi[l] = { type: "asi", mode: "2", a1: p };
      else { const two = ["con", "dex", "wis", ...ABILITIES.map(x => x.id)].filter(x => (S[x] || 0) < 20); ch.asi[l] = { type: "asi", mode: "11", a1: two[0], a2: two.find(x => x !== two[0]) }; }
    });
    // выборы подкласса
    subChoiceSpecs(ch).forEach(spec => {
      const so = subOpt(ch);
      if (spec.type === "single") { if (so[spec.key] == null && !spec.optional && spec.options.length) so[spec.key] = pick(spec.options).id; return; }
      if (spec.type === "creature") { const rec = ["Волк", "Ездовая лошадь", "Крыса", "Паук"].map(n => ((CR().beasts || []).find(b => b.name === n) || {}).id).filter(Boolean); so[spec.key] = fillMulti(so[spec.key], spec.n, spec.options, rec); return; }
      if (spec.key === "spellMastery") { // одно заклинание 1-го и одно 2-го уровня
        const cur = (so.spellMastery || []).filter(id => spec.options.includes(id)); const lv = id => (IDX.spell[id] || {}).level;
        [1, 2].forEach(l => { if (!cur.some(id => lv(id) === l)) { const o = spec.options.filter(id => lv(id) === l); if (o.length) cur.push(pick(o)); } });
        so.spellMastery = cur.slice(0, 2); return;
      }
      const pr = skillProfs({ ...ch, subOpt: { ...so, [spec.key]: [] } }).prof;
      const opts = spec.type === "skill" ? spec.options.filter(k => !pr[k]) : spec.options;
      so[spec.key] = fillMulti(so[spec.key], spec.n, opts.length >= spec.n ? opts : spec.options, spec.type === "skill" ? (SKILL_PREF[c.id] || []).concat(["persuasion", "perception", "insight"]) : []);
    });
    // feat choices
    charFeats(ch).forEach(fe => autoFeatChoices(ch, fe));
  }
  // masteries (after equipment chosen ideally)
  const mc = masteryCount(ch);
  if (mc) {
    const weapons = masteryWeapons(ch);
    // приоритет — оружие из снаряжения, лучшее для персонажа; ручной выбор другого оружия сохраняется
    const S = abilityScores(ch).scores; const dexy = (S.dex || 0) > (S.str || 0); const arch = hasFeatEn(ch, "Archery");
    const score = e => dieAvg(e.dmg) + ((/ranged/.test(e.group) || (e.props || []).includes("finesse")) === dexy ? 2 : 0) + (arch && /ranged/.test(e.group) ? 3 : 0);
    const invIds = [...new Set(inventory(ch).items.map(i => i.id).filter(id => weapons.some(w => w.id === id)))].sort((a, b) => score(IDX.eq[b]) - score(IDX.eq[a]));
    ch.masteries = fillMulti(ch.masteries, mc, weapons.map(w => w.id), AUTO.mode === "random" ? [] : invIds);
    if (AUTO.mode !== "random" && invIds.length) ch.masteries = fillMulti(ch.masteries, mc, weapons.map(w => w.id), invIds);
  }
}
function autoFeatChoices(ch, fe) {
  const f = fe.feat; const fc = fch(ch, fe); const en = (f.en || "").toLowerCase(); const c = IDX.cls[ch.classId];
  if (f.asi && !fc.ab) { const opts = f.asi.any ? ABILITIES.map(a => a.id) : f.asi.from; const S = abilityScores(ch).scores; const prim = c ? c.primary : []; fc.ab = opts.slice().sort((a, b) => ((prim.includes(b) && (S[b] || 0) < 20) - (prim.includes(a) && (S[a] || 0) < 20)) || (((S[b] || 0) % 2) - ((S[a] || 0) % 2)))[0]; }
  if (en === "magic initiate") {
    const fixed = /(Жрец)/.test(fe.note || "") ? "cleric" : /(Друид)/.test(fe.note || "") ? "druid" : /(Волшебник)/.test(fe.note || "") ? "wizard" : null;
    if (!fixed && !fc.list) fc.list = c && ["cleric", "druid", "wizard"].includes(c.id) ? c.id : "wizard";
    const list = fixed || fc.list;
    const can = spellListFor(list, 0, srcList(ch)).map(s => s.id); const l1 = spellListFor(list, 1, srcList(ch), 1).map(s => s.id);
    const rec = n => DATA.spells.filter(s => (REC_SPELLS.cantrip[list] || []).concat(REC_SPELLS.spell[list] || []).includes(s.en)).map(s => s.id);
    fc.cantrips = fillMulti(fc.cantrips, 2, can.filter(id => !ch.cantrips.includes(id)), rec());
    fc.spells = fillMulti(fc.spells, 1, l1.filter(id => !ch.spells.includes(id)), rec());
    if (!fc.spAb) fc.spAb = { cleric: "wis", druid: "wis", wizard: "int" }[list];
  }
  if (en === "skilled") { const pr = skillProfs(ch).prof; fc.picks = fillMulti(fc.picks, 3, SKILL_IDS.filter(k => !pr[k] || (fc.picks || []).includes(k)), ["perception", "stealth", "persuasion", "insight", "athletics"]); }
  if (en === "crafter") fc.tools = fillMulti(fc.tools, 3, ARTISAN_TOOLS);
  if (en === "musician") fc.tools = fillMulti(fc.tools, 3, INSTRUMENTS.map(i => "Музыкальный инструмент: " + i));
  if (en === "skill expert") { const pr = skillProfs(ch).prof; if (!fc.skill) fc.skill = pick(SKILL_IDS.filter(k => !pr[k])); if (!fc.exp) fc.exp = pick(SKILL_IDS.filter(k => pr[k] || k === fc.skill)); }
  const schoolM = stripTags(f.html).match(/заклинание 1-го уровня школы ([А-ЯЁа-яё]+) или ([А-ЯЁа-яё]+)/);
  if (schoolM && !(fc.spells || []).length) { const schools = [SCHOOL_GEN[schoolM[1]], SCHOOL_GEN[schoolM[2]]]; const list = DATA.spells.filter(s => s.level === 1 && schools.includes(s.school) && srcList(ch).includes(s.source)); if (list.length) fc.spells = [pick(list).id]; }
}
function autoSpells(ch) {
  const ci = castInfo(ch); const c = IDX.cls[ch.classId]; const S = srcList(ch); const always = alwaysSpellIds(ch);
  if (ci) {
    const recC = DATA.spells.filter(s => (REC_SPELLS.cantrip[ci.list] || []).includes(s.en)).sort((a, b) => REC_SPELLS.cantrip[ci.list].indexOf(a.en) - REC_SPELLS.cantrip[ci.list].indexOf(b.en)).map(s => s.id);
    const cans = spellListFor(ci.list, 0, S).map(s => s.id).filter(id => !always.has(id));
    if (ci.cantrips) ch.cantrips = fillMulti(ch.cantrips, ci.cantrips, cans, recC);
    // после заговоров могли стать доступны воззвания, требующие заговор с уроном — добираем недостающие
    if (ch.classId === "warlock") { const c0 = IDX.cls.warlock, n = tableNum(c0, ch.level, "Таинственные воззвания"); if ((ch.invocations || []).length < n) ch.invocations = fillInvocations(ch, n, (DATA.special["warlock/invocations"] || []).filter(i => (i.level || 0) <= ch.level && S.includes(i.source || "PH24")).map(i => i.name)); }
    if (ci.maxLevel > 0) {
      const recS = (REC_SPELLS.spell[ci.list] || []); const list = spellListFor(ci.list, ci.maxLevel, S, 1).filter(s => ci.spellbook || !always.has(s.id));
      const recIds = list.filter(s => recS.includes(s.en)).sort((a, b) => recS.indexOf(a.en) - recS.indexOf(b.en)).map(s => s.id);
      // spread across levels: prefer higher levels for the rest
      const byHigh = list.slice().sort((a, b) => b.level - a.level).map(s => s.id);
      const n = ci.spellbook ? ci.bookSize : ci.prepared;
      const cur = (ch.spells || []).filter(id => list.some(s => s.id === id));
      // книга волшебника должна позволять сделать обязательные выборы 18 и 20 ур. (Мастерство заклинателя, Фирменные заклинания)
      if (ci.spellbook && ch.classId === "wizard") {
        const isAct = s => /^Действие( или Ритуал)?$/i.test(s.castTime || ""); const cnt = f => cur.filter(id => { const s = IDX.spell[id]; return s && f(s); }).length;
        if (ch.level >= 18) [1, 2].forEach(l => { if (!cnt(s => s.level === l && isAct(s))) { const o = list.filter(s => s.level === l && isAct(s) && !cur.includes(s.id)); if (o.length) cur.push(pick(o).id); } });
        if (ch.level >= 20) while (cnt(s => s.level === 3) < 2) { const o = list.filter(s => s.level === 3 && !cur.includes(s.id)); if (!o.length) break; cur.push(pick(o).id); }
      }
      const out = fillMulti(cur, Math.min(n, recIds.length + cur.length), list.map(s => s.id), recIds);
      const rest = shuffle(byHigh.slice(0, Math.max(12, Math.ceil(byHigh.length / 2)))).filter(id => !out.includes(id));
      while (out.length < n && rest.length) out.push(rest.shift());
      const all = shuffle(list.map(s => s.id)).filter(id => !out.includes(id)); while (out.length < n && all.length) out.push(all.shift());
      ch.spells = out;
      if (ci.spellbook) { const canPrep = out.filter(id => !always.has(id)); ch.prepared = fillMulti(ch.prepared.filter(id => canPrep.includes(id)), Math.min(ci.prepared, canPrep.length), canPrep, recIds); }
    }
  }
  const alt = c && c.meta.style && c.meta.style.alt;
  if (alt && ch.style === alt.id && ch.level >= c.meta.style.level) ch.altCantrips = fillMulti(ch.altCantrips, alt.n, spellListFor(alt.cls, 0, S).map(s => s.id), DATA.spells.filter(s => ["Guidance", "Sacred Flame", "Starry Wisp"].includes(s.en)).map(s => s.id));
  charFeats(ch).forEach(fe => autoFeatChoices(ch, fe));
}
// лучший вариант стартового снаряжения: учитываем КЗ, штраф Скорости за Силу, тренированность и полезное оружие
function bestEquipOption(ch) {
  const c = IDX.cls[ch.classId]; const opts = c.equipment;
  if (AUTO.mode === "random") return pick(opts).letter;
  let best = opts[0].letter, bestScore = -1e9;
  opts.forEach(o => {
    const tmp = { ...ch, equipClass: o.letter, masteries: [] }; let d; try { d = derive(tmp); } catch (e) { return; }
    const items = o.items.map(i => i.id && IDX.eq[i.id]).filter(Boolean);
    const weapons = d.attacks.filter(a => a.eq && a.prof);
    const bestAtk = weapons.reduce((m, a) => Math.max(m, a.atk + dieAvg(a.dmg) / 2), 0);
    let sc = d.ac * 3 + (d.speed - 30) / 2 + bestAtk + (items.length ? 0 : -6);
    if (d.speedNotes.some(n => /требует Силы/.test(n))) sc -= 8;
    if (d.acOpts.some(x => x.untrained)) sc -= 4;
    if (sc > bestScore) { bestScore = sc; best = o.letter; }
  });
  return best;
}
function randomName(ch, g) {
  const key = { "aasimar": "aasimar", "dragonborn": "dragonborn", "dwarf": "dwarf", "elf": "elf", "gnome": "gnome", "goliath": "goliath", "halfling": "halfling", "human": "human", "orc": "orc", "tiefling": "tiefling" }[ch.speciesId] || "default";
  const L = NAMES[key] || NAMES.default; const first = pick(L[g] || L.m);
  if (key === "tiefling" && rnd() < 0.4) return pick(L.virtue);
  if (!(L.last && L.last.length)) return first;
  let last = pick(L.last);
  if (g === "f") last = last.replace(/([сц])кий$/, "$1кая").replace(/([^сц])(ый|ий)$/, "$1ая").replace(/(ов|ев|ёв|ин|ын)$/, "$1а");
  return first + " " + last;
}
function autoDetails(ch, force) {
  const D = ch.details; const S = abilityScores(ch).scores;
  if (!D.gender) D.gender = pick(["мужской", "женский"]);
  if (!ch.name) ch.name = randomName(ch, D.gender === "женский" ? "f" : "m");
  if (!D.alignment) D.alignment = pick(["ПД", "НД", "ХД", "ПН", "Н", "ХН", "НД", "ХД"]);
  if (!D.personality) {
    const w = []; const vals = ABILITIES.filter(a => S[a.id] != null).sort((a, b) => S[b.id] - S[a.id]);
    if (vals.length) { w.push(pick(AB_DESCRIPTORS[vals[0].id].hi), pick(AB_DESCRIPTORS[vals[1].id].hi)); if (S[vals[5].id] <= 9) w.push(pick(AB_DESCRIPTORS[vals[5].id].lo)); }
    const al = D.alignment; if (/Д/.test(al)) w.push(pick(ALIGN_TRAITS.good)); if (/^П/.test(al)) w.push(pick(ALIGN_TRAITS.lawful)); if (/^Х/.test(al)) w.push(pick(ALIGN_TRAITS.chaotic)); if (al === "Н" || al === "ПН" || al === "ХН") w.push(pick(ALIGN_TRAITS.neutral));
    D.personality = [...new Set(w)].join(", ") + ".";
  }
  if (force || !D.ideals) D.ideals = D.ideals || pick(["Свобода. Никто не должен жить в цепях.", "Честь. Я держу слово, чего бы это ни стоило.", "Знание. Истина стоит любого риска.", "Защита. Я стою между невинными и тьмой.", "Слава. Обо мне будут слагать песни.", "Семья. Ради близких я пойду на всё.", "Равновесие. Ни в чём не должно быть крайностей.", "Благо. Помогать нуждающимся — мой долг."]);
  if (force || !D.bonds) D.bonds = D.bonds || pick(["Наставник, научивший меня всему, пропал без вести.", "Я поклялся вернуть реликвию моей семьи.", "Мой родной город — всё, что у меня есть.", "Я в долгу перед тем, кто спас мне жизнь.", "Старый друг детства теперь служит моим врагам.", "Я ищу человека, который предал мою семью."]);
  if (force || !D.flaws) D.flaws = D.flaws || pick(["Не могу устоять перед азартной игрой.", "Слишком доверяю красивым словам.", "Вспыльчив и легко поддаюсь на провокации.", "Не умею держать язык за зубами.", "Боюсь признаться в своих ошибках.", "Жадность иногда берёт надо мной верх."]);
  if (!D.age) { const ages = { elf: [100, 400], dwarf: [50, 200], gnome: [40, 300], halfling: [20, 100], dragonborn: [15, 60], goliath: [18, 70], orc: [16, 50], aasimar: [18, 100], tiefling: [18, 90], human: [18, 55] }[ch.speciesId] || [18, 60]; D.age = String(ages[0] + Math.floor(rnd() * (ages[1] - ages[0]))); }
  if (!D.eyes) D.eyes = pick(["карие", "серые", "зелёные", "голубые", "янтарные", "чёрные", "золотистые"]);
  if (!D.hair) D.hair = pick(["чёрные", "русые", "рыжие", "седые", "каштановые", "светлые", "нет (бритая голова)"]);
}
// «Доделать автоматически»: сохраняем корректные выборы, дозаполняем недостающее и проверяем результат валидатором
function completeCharacter(ch, maxTries = 5) {
  normalize(ch, { restore: true });
  for (let i = 0; i < maxTries; i++) {
    autoStep(ch, "all"); normalize(ch);
    if (!validate(ch).some(x => x.sev === "error")) return { ok: true, tries: i + 1 };
  }
  return { ok: !validate(ch).some(x => x.sev === "error"), tries: maxTries };
}
function randomCharacter(level, opts = {}) {
  const prev = AUTO.mode; if (opts.mode) AUTO.mode = opts.mode; if (opts.seed != null) setSeed(opts.seed);
  try {
    const ch = newChar(); ch.level = level || SETTINGS.level || 1; ch.sources = (opts.sources || SETTINGS.sources).slice();
    if (opts.classId) ch.classId = opts.classId; if (opts.subclassId) ch.subclassId = opts.subclassId;
    completeCharacter(ch);
    ch.visited = STEPS.map(s => s.id);
    return ch;
  } finally { AUTO.mode = prev; if (opts.seed != null) setSeed(null); }
}
