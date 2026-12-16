// Unit- и регрессионные тесты: формулы, эталонные персонажи, баги BUG-001…BUG-007, зависимости, сохранения.
const test = require("node:test"); const assert = require("node:assert/strict");
const { makeEnv } = require("./env.js"); const { checkChar } = require("./invariants.js");
const T = makeEnv();
const errors = ch => T.validate(ch).filter(i => i.sev === "error");
const mk = (o = {}) => { const ch = T.newChar(); ch.sources = ["PH24"]; Object.assign(ch, o); return ch; };
const full = (o, seed = 1) => { T.setSeed(seed); const ch = mk(o); T.completeCharacter(ch); T.setSeed(null); return ch; };
const byEn = en => T.DATA.spells.find(s => s.en === en).id;

test("модификатор характеристики: округление вниз, отрицательные", () => {
  assert.deepEqual([1, 3, 8, 9, 10, 11, 12, 15, 20, 30].map(T.mod), [-5, -4, -1, -1, 0, 0, 1, 2, 5, 10]);
});
test("бонус владения по уровням 1–20", () => {
  assert.deepEqual(Array.from({ length: 20 }, (_, i) => T.profBonus(i + 1)), [2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 6, 6, 6, 6]);
});
test("эталон: воин 1 ур., ТЕЛ 14 — хиты 12; 5 ур. — 44", () => {
  const ch = full({ classId: "fighter", level: 1 }); ch.abilityMethod = "standard"; ch.base = { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 }; ch.bgPlus2 = null; ch.bgMode = "111";
  const bg = T.IDX.bg[ch.bgId]; const conBonus = bg.abilities.includes("con") ? 1 : 0; const con = 14 + conBonus; const cm = T.mod(con);
  ch.speciesId = "human"; ch.sp = {}; T.completeCharacter(ch);
  let d = T.derive(ch); assert.equal(d.hp, 10 + cm + (T.hasFeatEn(ch, "Tough") ? 2 : 0));
  ch.level = 5; T.completeCharacter(ch); d = T.derive(ch);
  const cm5 = T.mod(d.S.con); const tough = T.hasFeatEn(ch, "Tough") ? 10 : 0;
  assert.equal(d.hp, 10 + cm5 + 4 * (6 + cm5) + tough, "повышение ТЕЛ пересчитывает хиты всех прошлых уровней");
});
test("минимальный прирост хитов — 1 за уровень (ТЕЛ 3)", () => {
  const ch = full({ classId: "wizard", level: 4 }); ch.abilityMethod = "roll"; ch.rolls = []; ch.base = { str: 8, dex: 10, con: 3, int: 15, wis: 10, cha: 10 }; ch.bgMode = "111";
  const d = T.derive(ch); const cm = T.mod(d.S.con); assert.ok(cm <= -3);
  assert.equal(d.hp, Math.max(1, 6 + cm) + 3 * Math.max(1, 4 + cm));
});
test("КЗ: тяжёлый доспех не берёт Ловкость (в т. ч. отрицательную), средний — максимум +2, щит +2", () => {
  const ch = full({ classId: "fighter", level: 1 }); ch.equipClass = ch.equipClass;
  const chain = Object.values(T.IDX.eq).find(e => e.en === "Chain Mail"); const half = Object.values(T.IDX.eq).find(e => e.en === "Half Plate Armor" || e.en === "Half Plate");
  const shield = Object.values(T.IDX.eq).find(e => e.group === "shield");
  ch.extraItems = [{ id: chain.id, name: chain.name, qty: 1, paid: 0 }]; ch.base = { str: 15, dex: 8, con: 14, int: 10, wis: 12, cha: 13 }; ch.abilityMethod = "standard"; ch.bgMode = "111"; ch.equipClass = "В";
  let d = T.derive(ch); const opt = d.acOpts.find(o => o.armor === chain); assert.equal(opt.ac - (T.hasFeatEn(ch, "Defense") ? 1 : 0), 16, "кольчуга 16 без штрафа Ловкости");
  if (half) { ch.base.dex = 18; ch.extraItems = [{ id: half.id, name: half.name, qty: 1, paid: 0 }, { id: shield.id, name: shield.name, qty: 1, paid: 0 }]; d = T.derive(ch); const o = d.acOpts.find(x => x.armor === half); assert.equal(o.ac - (T.hasFeatEn(ch, "Defense") ? 1 : 0), 15 + 2 + 2, "полулаты 15 + ЛОВ(макс 2) + щит 2"); }
});
test("КЗ: альтернативные формулы не складываются (варвар: Защита без доспехов vs доспех)", () => {
  const ch = full({ classId: "barbarian", level: 3 }); const d = T.derive(ch);
  assert.equal(d.ac, Math.max(...d.acOpts.filter(o => !o.untrained).map(o => o.ac)));
  const ub = d.acOpts.find(o => /Защита без доспехов/.test(o.how)); assert.ok(ub);
  assert.equal(ub.ac, 10 + d.M.dex + d.M.con + (ub.shield ? 2 : 0));
});
test("монах: Защита без доспехов 10+ЛОВ+МДР и без щита; Движение без доспехов", () => {
  const ch = full({ classId: "monk", level: 6 }); const d = T.derive(ch);
  const ub = d.acOpts.find(o => /МДР/.test(o.how)); assert.equal(ub.ac, 10 + d.M.dex + d.M.wis);
  assert.ok(d.speedNotes.some(n => /Движение без доспехов \+15/.test(n)), d.speedNotes.join());
});
test("инициатива = ЛОВ (+ Бдительный); «Мастер на все руки» 2024 к ней не добавляется", () => {
  const ch = full({ classId: "bard", level: 2 }); const d = T.derive(ch);
  assert.equal(d.init, d.M.dex + (T.hasFeatEn(ch, "Alert") ? d.pb : 0));
  assert.equal(d.checks.dex.val, d.M.dex, "проверка ЛОВ без навыка — без половины БМ");
  const k = Object.keys(T.SKILLS).find(s => !d.skillProf.prof[s]);
  assert.equal(d.skills[k].val, d.M[T.SKILLS[k].ab] + Math.floor(d.pb / 2), "навык без владения — +½ БМ");
});
test("навыки: экспертность удваивает бонус владения; пассивные проверки = 10 + навык", () => {
  const ch = full({ classId: "rogue", level: 1 }); const d = T.derive(ch); const k = ch.expertise[1][0];
  assert.equal(d.skills[k].val, d.M[T.SKILLS[k].ab] + 2 * d.pb);
  assert.equal(T.partsText(d.skills[k].parts).includes("Экспертность"), true);
  assert.equal(d.passive, 10 + d.skills.perception.val); assert.equal(d.passiveInv, 10 + d.skills.investigation.val); assert.equal(d.passiveIns, 10 + d.skills.insight.val);
});
test("Сл и атака заклинаний = 8 + БВ + мод / БВ + мод", () => {
  const ch = full({ classId: "wizard", level: 9 }); const d = T.derive(ch);
  assert.equal(d.spellDC, 8 + 4 + d.M.int); assert.equal(d.spellAtk, 4 + d.M.int);
});
test("масштабирование заговоров: 1/2/3/4 кости на 1/5/11/17 уровнях", () => {
  [[1, 1], [5, 2], [11, 3], [17, 4]].forEach(([L, n]) => {
    const ch = full({ classId: "wizard", level: L }); ch.cantrips = [byEn("Fire Bolt")]; const d = T.derive(ch);
    const a = d.attacks.find(x => x.spell && x.spell.en === "Fire Bolt"); assert.ok(a.dmg.startsWith(n + "к10"), L + ": " + a.dmg);
  });
});
test("ячейки и подготовленные: волшебник 5 ур. — 4/3/2, 9 подготовленных, книга 14", () => {
  const ch = full({ classId: "wizard", level: 5 }); const ci = T.castInfo(ch);
  assert.equal(JSON.stringify(ci.slots.slice(0, 3)), "[4,3,2]"); assert.equal(ci.prepared, 9); assert.equal(ci.bookSize, 14); assert.equal(ci.cantrips, 4);
});
test("колдун 11 ур.: 3 ячейки 5-го уровня + Таинственный арканум 6", () => {
  const ch = full({ classId: "warlock", level: 11 }); const ci = T.castInfo(ch);
  assert.equal(JSON.stringify(ci.pact), '{"n":3,"level":5}'); assert.equal(JSON.stringify(ci.arcanum), "[6]");
});

// ---------- регрессии
test("BUG-001: следопыт 1→5→(доделать)→1 — нет лишних заклинаний, кругов и языков; персонаж не «готов» с ошибками", () => {
  const ch = full({ classId: "ranger", level: 1 });
  assert.equal(errors(ch).length, 0);
  ch.level = 5; T.completeCharacter(ch); assert.equal(errors(ch).length, 0); assert.equal(ch.spells.length, 6, "следопыт 5 ур.: 6 подготовленных");
  const L5 = JSON.stringify({ s: ch.spells, l: ch.langExtra });
  // как в интерфейсе: смена уровня → нормализация с откладыванием
  const p = T.previewChange(ch, t => { t.level = 1; }); const after = p.after;
  assert.ok(p.changes.some(c => c.path === "spells" && c.removed.length), "в подтверждении перечислены убираемые заклинания");
  assert.equal(after.spells.length, 2, "подготовлено 2/2");
  assert.ok(after.spells.every(id => T.IDX.spell[id].level === 1), "нет заклинаний 2-го круга");
  assert.equal(after.langExtra.length, 0, "нет языков 2-го уровня");
  assert.equal(checkChar(T, after).join("; "), ""); assert.equal(errors(after).length, 0);
  // и сохраняется: после JSON (перезагрузки) состояние то же
  const re = T.migrateChar(JSON.parse(JSON.stringify(after))); assert.equal(errors(re).length, 0);
  // возвращение уровня восстанавливает прежние выборы
  const back = T.previewChange(after, t => { t.level = 5; }).after; assert.equal(JSON.stringify({ s: back.spells, l: back.langExtra }), L5);
});
test("BUG-002: избыточный выбор — ошибка (6/2, 4/3), статус «готов» запрещён", () => {
  const ch = full({ classId: "ranger", level: 5 }); ch.level = 1; // без нормализации (старое сохранение)
  const e = errors(ch); assert.ok(e.some(i => i.kind === "excess" || i.kind === "invalid"));
  assert.ok(T.todos(ch).length > 0);
  const w = full({ classId: "wizard", level: 3 }); w.cantrips = [...w.cantrips, T.spellListFor("wizard", 0, ["PH24"]).find(s => !w.cantrips.includes(s.id)).id];
  assert.ok(errors(w).some(i => i.kind === "excess" && i.key === "cantrips" && i.n === 4 && i.max === 3));
  T.autoFix(ch); assert.equal(errors(ch).length, 0, "«Исправить» убирает ошибки");
});
test("BUG-003: Странник фей — +МДР (мин. +1) к проверкам Харизмы, но не к спасброску; навык от подкласса", () => {
  const ch = full({ classId: "ranger", subclassId: "fey-wanderer", level: 5 });
  ch.abilityMethod = "standard"; ch.base = { str: 12, dex: 14, con: 13, int: 8, wis: 15, cha: 10 }; ch.bgMode = "111";
  const bg = T.IDX.bg[ch.bgId]; ch.bgId = T.DATA.backgrounds.find(b => !b.abilities.includes("wis") && !b.abilities.includes("cha") && b.source === "PH24").id; ch.bgTool = null; ch.bgFeat = null; T.completeCharacter(ch);
  const d = T.derive(ch); assert.equal(d.S.wis, 15); assert.equal(d.S.cha, 10); assert.equal(d.pb, 3);
  assert.equal(d.checks.cha.val, 2, "проверка Харизмы без владения +2");
  const sk = ch.subOpt.glamourSkill[0]; assert.ok(["deception", "performance", "persuasion"].includes(sk));
  assert.equal(d.skills[sk].val, 5, "навык с владением +5"); assert.equal(d.saves.cha.val, 0, "спасбросок без бонуса");
  const other = ["deception", "performance", "persuasion", "intimidation"].find(k => !d.skillProf.prof[k]); assert.equal(d.skills[other].val, 2);
  ch.subOpt.glamourSkill = []; assert.ok(errors(ch).some(i => i.key === "sub:glamourSkill"), "без выбора навыка — ошибка");
});
test("BUG-004: мастерство оружия берётся для оружия из снаряжения", () => {
  for (let s = 1; s <= 30; s++) {
    const ch = full({ classId: "ranger", level: 3 }, s); const inv = T.inventory(ch).items.map(i => i.id);
    const okW = T.masteryWeapons(ch).map(e => e.id).filter(id => inv.includes(id));
    assert.ok(ch.masteries.every(id => inv.includes(id)) || okW.length < 2, "seed " + s + ": " + ch.masteries.map(id => T.IDX.eq[id].name));
  }
  const ch = full({ classId: "ranger", level: 3 }); const sickle = Object.values(T.IDX.eq).find(e => e.en === "Sickle");
  ch.masteries = [sickle.id, ch.masteries[0]]; T.normalize(ch); assert.ok(ch.masteries.includes(sickle.id), "ручной выбор другого оружия сохраняется");
});
test("BUG-005: воин СИЛ 12 / ЛОВ 17 не получает кольчугу со штрафом Скорости", () => {
  const ch = mk({ classId: "fighter", level: 1, speciesId: "elf" }); T.setSeed(5); T.autoStep(ch, "background"); T.autoStep(ch, "species");
  ch.abilityMethod = "pointbuy"; ch.pointBuy = { str: 12, dex: 15, con: 14, int: 8, wis: 12, cha: 8 }; ch.base = { ...ch.pointBuy }; ch.bgMode = "21";
  const bg = T.IDX.bg[ch.bgId]; ch.bgPlus2 = bg.abilities.includes("dex") ? "dex" : bg.abilities[0]; ch.bgPlus1 = bg.abilities.find(a => a !== ch.bgPlus2 && a !== "str") || bg.abilities.find(a => a !== ch.bgPlus2);
  T.completeCharacter(ch); T.setSeed(null); const d = T.derive(ch);
  assert.ok(!d.speedNotes.some(n => /требует Силы/.test(n)), "нет штрафа скорости: " + d.acBest.how);
  assert.equal(d.speed, T.speciesSpeed(d.sp, ch.sp.variant));
  // ручной выбор кольчуги разрешён и даёт предупреждение
  ch.equipClass = T.IDX.cls.fighter.equipment[0].letter; const v = T.validate(ch);
  if (T.derive(ch).acBest.armor && T.derive(ch).acBest.armor.strReq > T.derive(ch).S.str) assert.ok(v.some(i => i.sev === "warning" && /Силы/.test(i.title)));
});
test("BUG-006: Большая форма голиафа неактивна до 5-го уровня", () => {
  const ch = full({ classId: "fighter", level: 1, speciesId: "goliath" }); let d = T.derive(ch);
  const big = d.spTraits.find(t => /Большая форма/.test(t.name)); assert.equal(big.minLevel, 5); assert.equal(big.active, false);
  assert.ok(!T.cardsHtml(d).includes("Большая форма")); assert.ok(/inactive/.test(T.sheetHtml(d).match(/<details class="sh-feat[^"]*"><summary>[^]*?Большая форма/)[0]));
  ch.level = 5; T.completeCharacter(ch); d = T.derive(ch); assert.equal(d.spTraits.find(t => /Большая форма/.test(t.name)).active, true);
});
test("BUG-007: единые термины (Расследование, Класс Защиты)", () => {
  const ch = full({ classId: "wizard", level: 3 }); const h = T.sheetHtml(T.derive(ch));
  assert.ok(!/Анализ/.test(h)); assert.ok(/Расследование/.test(h)); assert.ok(!/Класс доспеха|>КД</.test(h)); assert.ok(/Класс Защиты/.test(h));
});
test("Круг земли: заклинания только выбранной местности", () => {
  const ch = full({ classId: "druid", subclassId: "land", level: 5 }); const d = T.derive(ch);
  const land = d.spellsKnown.filter(k => k.always && /земли/i.test(k.src)); assert.equal(land.length, 4, land.map(k => k.spell.name).join());
  ch.subOpt.land = null; assert.ok(errors(ch).some(i => i.key === "sub:land"));
});
test("Мистический рыцарь не получает «всегда подготовленные» заклинания из таблицы ячеек", () => {
  const ch = full({ classId: "fighter", subclassId: "eldritch-knight", level: 20 }); const d = T.derive(ch);
  assert.equal(d.spellsKnown.filter(k => k.always).length, 0);
});
test("Кара паладина и Верный скакун — всегда подготовлены, не в лимите", () => {
  const ch = full({ classId: "paladin", level: 5 }); const d = T.derive(ch);
  const al = d.spellsKnown.filter(k => k.always).map(k => k.spell.en); assert.ok(al.includes("Divine Smite") && al.includes("Find Steed"), al.join());
  assert.equal(ch.spells.length, 6);
});
test("Сумрачный охотник: +МДР к инициативе, тёмное зрение +60, спасброски МДР с 7 ур.", () => {
  const ch = full({ classId: "ranger", subclassId: "gloom-stalker", level: 7 }); const d = T.derive(ch);
  assert.equal(d.init, d.M.dex + d.M.wis + (T.hasFeatEn(ch, "Alert") ? d.pb : 0)); assert.ok(d.darkvision >= 60); assert.equal(d.saves.wis.prof, true);
});
test("Следопыт 6 ур.: Вездеходность +10 к скорости без тяжёлого доспеха", () => {
  const ch = full({ classId: "ranger", level: 6 }); const d = T.derive(ch); assert.ok(d.speedNotes.some(n => /Вездеходность/.test(n)));
});

// ---------- зависимости и смена параметров
const SCEN = [[1, 5, 1], [1, 20, 1], [20, 3, 10, 1]];
for (const cid of ["ranger", "wizard", "bard", "fighter", "warlock", "rogue", "paladin", "cleric", "sorcerer", "druid", "monk", "barbarian"]) {
  test("сценарии уровней " + SCEN.map(s => s.join("→")).join(", ") + ": " + cid, () => {
    for (const path of SCEN) {
      let ch = full({ classId: cid, level: path[0] });
      for (const L of path.slice(1)) {
        ch = T.previewChange(ch, t => { t.level = L; }).after; T.completeCharacter(ch);
        assert.equal(checkChar(T, ch).join("; "), "", cid + " " + path.join("→") + " на " + L);
        assert.equal(errors(ch).length, 0, cid + " " + L + ": " + errors(ch).map(i => i.title).join("; "));
      }
    }
  });
}
test("смена класса на каждый другой: нет остатков прежнего класса, возврат восстанавливает выборы", () => {
  for (const a of T.CLASS_ORDER.filter(x => x !== "artificer")) for (const b of T.CLASS_ORDER.filter(x => x !== "artificer" && x !== a)) {
    const ch = full({ classId: a, level: 6 }); const saved = JSON.stringify({ s: ch.spells, k: ch.classSkills, sub: ch.subclassId });
    T.switchClass(ch, b); T.completeCharacter(ch);
    assert.equal(checkChar(T, ch).join("; "), "", a + "→" + b); assert.equal(errors(ch).length, 0);
    T.switchClass(ch, a); assert.equal(JSON.stringify({ s: ch.spells, k: ch.classSkills, sub: ch.subclassId }), saved, "возврат " + b + "→" + a);
  }
});
test("смена подкласса, вида, предыстории, книг и характеристик — персонаж остаётся корректным после «Доделать»", () => {
  const ch = full({ classId: "fighter", level: 5 });
  for (const s of T.IDX.cls.fighter.subclasses.filter(s => s.source === "PH24")) { ch.subclassId = s.id; T.normalize(ch); T.completeCharacter(ch); assert.equal(checkChar(T, ch).join("; "), ""); assert.equal(errors(ch).length, 0, s.id); }
  for (const sp of T.DATA.species.filter(s => s.source === "PH24")) { ch.speciesId = sp.id; ch.sp = {}; T.completeCharacter(ch); assert.equal(errors(ch).length, 0, sp.id + ": " + errors(ch).map(i => i.title)); }
  for (const bg of T.DATA.backgrounds.filter(b => b.source === "PH24")) { ch.bgId = bg.id; ch.bgFeat = null; ch.bgTool = null; ch.bgPlus2 = ch.bgPlus1 = null; ch.equipBg = null; T.completeCharacter(ch); assert.equal(errors(ch).length, 0, bg.name + ": " + errors(ch).map(i => i.title)); }
  const w = full({ classId: "wizard", level: 9 }); w.sources = ["PH24", "AU", "FRHoF"]; w.spells = []; w.prepared = []; T.completeCharacter(w);
  w.sources = ["PH24"]; T.normalize(w); assert.ok(w.spells.every(id => T.IDX.spell[id].source === "PH24")); T.completeCharacter(w); assert.equal(errors(w).length, 0);
  w.abilityMethod = "pointbuy"; w.pointBuy = { str: 15, dex: 15, con: 15, int: 15, wis: 8, cha: 8 }; w.base = { ...w.pointBuy }; assert.ok(errors(w).some(i => /27 очков/.test(i.title)));
});
test("повторное автозаполнение сохраняет корректные выборы пользователя", () => {
  const ch = full({ classId: "bard", level: 6 }); const before = JSON.stringify(ch); T.completeCharacter(ch); assert.equal(JSON.stringify(ch), before);
  const sk = T.SKILL_IDS.find(k => !T.derive(ch).skillProf.prof[k]); ch.classSkills[0] = sk; T.normalize(ch); T.completeCharacter(ch); assert.ok(ch.classSkills.includes(sk));
});
test("идемпотентность: повторный пересчёт и нормализация ничего не меняют", () => {
  for (const cid of T.CLASS_ORDER) { const ch = full({ classId: cid, level: 11, sources: ["PH24", "EFA"] }); const a = JSON.stringify(T.derive(ch).skills) + T.derive(ch).ac + T.derive(ch).hp; const s1 = JSON.stringify(ch); T.normalize(ch); T.normalize(ch); assert.equal(JSON.stringify(ch), s1); assert.equal(JSON.stringify(T.derive(ch).skills) + T.derive(ch).ac + T.derive(ch).hp, a); }
});
test("нет двойного применения бонуса: экспертность не складывается, владение из двух источников даёт один бонус", () => {
  const ch = full({ classId: "rogue", level: 6 }); const k = ch.classSkills[0]; ch.extraSkills = [k]; const d = T.derive(ch);
  const exp = d.skillProf.exp[k] ? 2 : 1; assert.equal(d.skills[k].val, d.M[T.SKILLS[k].ab] + exp * d.pb);
});

// ---------- сохранения
test("сохранение/загрузка/импорт: миграция старого формата, повреждённые данные, вычисляемые значения не доверяются", () => {
  const ch = full({ classId: "cleric", level: 4 }); const d1 = T.derive(ch);
  const old = JSON.parse(JSON.stringify(ch)); old.v = 1; delete old.subOpt; old.hp = 999; old.ac = 99; old.level = "4";
  const m = T.migrateChar(old); assert.equal(m.v, T.SAVE_VERSION); assert.equal(T.derive(m).hp, d1.hp); assert.equal(T.derive(m).ac, d1.ac);
  assert.throws(() => T.migrateChar(null));
  const broken = T.migrateChar({ v: 1, level: 99, classId: "nope", languages: "x", asi: [] }); assert.equal(broken.level, 20); assert.equal(broken.classId, null); assert.equal(JSON.stringify(broken.languages), "[]");
  // экспорт → импорт даёт тот же лист
  const re = T.migrateChar(JSON.parse(JSON.stringify(ch))); assert.equal(T.sheetHtml(T.derive(re)), T.sheetHtml(T.derive(ch)));
});
test("хранилище: повреждённый JSON не удаляется, а откладывается; переполнение не роняет приложение", () => {
  const E = makeEnv(); E.ctx.localStorage.setItem("dndgen.chars", "{broken"); assert.equal(JSON.stringify(E.allChars()), "{}"); assert.equal(E.ctx.localStorage.getItem("dndgen.corrupt"), "{broken");
  const E2 = makeEnv(); E2.CH = E2.randomCharacter(3, { seed: 2 }); E2.save(true); const all = E2.allChars(); assert.ok(all[E2.CH.id]);
  E2.ctx.localStorage.setItem = () => { throw new Error("QuotaExceeded"); }; let msg = ""; E2.toast = m => { msg = m; }; E2.ctx.document.body.appendChild = () => { };
  assert.doesNotThrow(() => E2.save(true));
});
test("резервная копия перед миграцией старых сохранений", () => {
  const E = makeEnv(); const c = E.randomCharacter(2, { seed: 3 }); c.v = 1; E.ctx.localStorage.setItem("dndgen.chars", JSON.stringify({ [c.id]: c }));
  E.backupBeforeMigration(); assert.ok(E.ctx.localStorage.getItem("dndgen.backup.v1"));
});
test("воспроизводимость: одинаковый seed — одинаковый персонаж", () => {
  const a = T.randomCharacter(7, { seed: 42 }), b = T.randomCharacter(7, { seed: 42 });
  ["id", "created", "updated"].forEach(k => { delete a[k]; delete b[k]; }); assert.equal(JSON.stringify(a), JSON.stringify(b));
});
test("Аура защиты паладина: с 6 ур. +ХАР (мин. +1) ко всем своим спасброскам, на 5 ур. — нет", () => {
  const ch = full({ classId: "paladin", level: 5 }, 7);
  const d5 = T.derive(ch); const pb5 = T.profBonus(5);
  for (const a of ["str", "dex", "con", "int", "wis", "cha"]) assert.equal(d5.saves[a].val, d5.M[a] + (d5.saves[a].prof ? pb5 : 0));
  ch.level = 6; T.completeCharacter(ch); const d = T.derive(ch); const aura = Math.max(1, d.M.cha);
  for (const a of ["str", "dex", "con", "int", "wis", "cha"]) assert.equal(d.saves[a].val, d.M[a] + (d.saves[a].prof ? T.profBonus(6) : 0) + aura);
  assert.equal(T.derive(ch).saves.wis.val, d.saves.wis.val, "повторный пересчёт не удваивает бонус");
});
