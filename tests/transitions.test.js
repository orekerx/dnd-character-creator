// Переходы уровней существующего персонажа: после возвращения на исходный уровень персонаж
// должен совпасть с исходным по всем значимым полям (конкретные выбранные элементы, а не только их количество).
// Сравнение — независимое: глубокое сравнение JSON с игнорированием только технических полей и порядка элементов в наборах.
const test = require("node:test"); const assert = require("node:assert/strict");
const { makeEnv } = require("./env.js");
const T = makeEnv();
const ALL = Object.keys(T.DATA.sources);

const clone = o => JSON.parse(JSON.stringify(o));
// один переход так, как его делает интерфейс: копия → новый уровень → нормализация с возвратом отложенного
const lv = (ch, L) => T.previewChange(ch, c => { c.level = L; }).after;
const lvFast = (ch, L) => { const c = clone(ch); c.level = L; T.normalize(c, { restore: true }); return c; };
const TECH = new Set(["updated", "created"]);
function canon(o) {
  if (Array.isArray(o)) return o.map(canon).map(x => JSON.stringify(x)).sort();
  if (o && typeof o === "object") return Object.fromEntries(Object.keys(o).filter(k => !TECH.has(k)).sort().map(k => [k, canon(o[k])]));
  return o;
}
function diff(a, b, p = "") {
  const A = canon(a), B = canon(b); const out = [];
  (function walk(x, y, path) {
    if (JSON.stringify(x) === JSON.stringify(y)) return;
    if (x && y && typeof x === "object" && typeof y === "object" && !Array.isArray(x)) { new Set([...Object.keys(x), ...Object.keys(y)]).forEach(k => walk(x[k], y[k], path + "." + k)); return; }
    out.push(path + ": " + JSON.stringify(x) + " → " + JSON.stringify(y));
  })(A, B, p);
  return out;
}
// сохранение / импорт / ссылка / перезагрузка: всё это JSON + migrateChar
const roundtrip = ch => { const c = T.migrateChar(JSON.parse(JSON.stringify(ch))); return c; };
const errs = ch => T.validate(ch).filter(i => i.sev === "error");

function run(start, path, opts = {}) {
  let ch = clone(start);
  for (let i = 0; i < path.length; i++) {
    ch = (opts.fast ? lvFast : lv)(ch, path[i]);
    if (opts.persist) ch = roundtrip(ch); // между шагами — сохранение и загрузка
    // идемпотентность: повторная нормализация корректно нормализованного персонажа ничего не меняет
    const again = clone(ch); const chg = T.normalize(again, { restore: true });
    if (chg.length || JSON.stringify(again) !== JSON.stringify(ch)) throw new Error("normalize не идемпотентен на " + path.slice(0, i + 1).join("→") + ": " + JSON.stringify(chg).slice(0, 300));
  }
  return ch;
}

const SEQ = {
  "1→5→1": [1, [5, 1]], "5→1→5": [5, [1, 5]], "10→1→10": [10, [1, 10]], "20→1→20": [20, [1, 20]], "20→3→20": [20, [3, 20]],
  "20→19→…→1→…→20": [20, [...Array.from({ length: 19 }, (_, i) => 19 - i), ...Array.from({ length: 19 }, (_, i) => i + 2)]],
};
const subjects = [];
T.DATA.classes.forEach(c => c.subclasses.forEach(s => subjects.push([c.id, s.id])));

test("BUG-028: волшебник 5→1→5 сохраняет все подготовленные (seed 1–30)", () => {
  for (let s = 1; s <= 30; s++) {
    const a = T.randomCharacter(5, { classId: "wizard", seed: s });
    const b = lv(a, 1); const c = lv(b, 5);
    assert.deepEqual(JSON.stringify([...c.prepared].sort()), JSON.stringify([...a.prepared].sort()), "seed " + s);
    assert.equal(errs(c).length, 0, "seed " + s + ": " + errs(c).map(i => i.title).join("; "));
  }
});
test("BUG-029: Странник фей 5→1→5 сохраняет навык подкласса (seed 1–30)", () => {
  for (let s = 1; s <= 30; s++) {
    const a = T.randomCharacter(5, { classId: "ranger", subclassId: "fey-wanderer", seed: s });
    assert.equal(a.subOpt.glamourSkill.length, 1);
    const c = lv(lv(a, 1), 5); assert.deepEqual(c.subOpt.glamourSkill, a.subOpt.glamourSkill, "seed " + s);
  }
});
test("BUG-030: Коллегия знаний 5→1→5 сохраняет 3 навыка (seed 12)", () => {
  const a = T.randomCharacter(5, { classId: "bard", subclassId: "lore", seed: 12 });
  const b = lv(a, 1); assert.equal((b.subOpt.loreSkills || []).length, 0, "на 1 ур. выбор подкласса неактивен");
  const c = lv(b, 5); assert.equal(JSON.stringify([...c.subOpt.loreSkills].sort()), JSON.stringify([...a.subOpt.loreSkills].sort()));
});
test("BUG-031: Мастер боевых искусств 5→1→5 сохраняет навык и инструмент (seed 7)", () => {
  const a = T.randomCharacter(5, { classId: "fighter", subclassId: "battlemaster", seed: 7 });
  const c = lv(lv(a, 1), 5);
  assert.deepEqual(c.subOpt.studentSkill, a.subOpt.studentSkill); assert.deepEqual(c.subOpt.studentTool, a.subOpt.studentTool);
  assert.deepEqual([...c.maneuvers].sort(), [...a.maneuvers].sort());
});
test("BUG-032: Домен войны 5→1 — нехватка подготовленных видна ДО подтверждения; 5→1→5 — всё восстанавливается", () => {
  const a = T.randomCharacter(5, { classId: "cleric", subclassId: "war-domain", seed: 7 });
  const p = T.previewChange(a, c => { c.level = 1; });
  const need = p.need.map(i => i.key);
  const short = errs(p.after).filter(i => i.kind === "missing").map(i => i.key);
  assert.deepEqual(need.sort(), short.sort(), "каждая нехватка после изменения заранее показана в need");
  // всегда подготовленные заклинания домена не попадают в обычные
  const always = T.alwaysSpellIds(a); assert.ok(a.spells.every(id => !always.has(+id)));
  const c = lv(p.after, 5); assert.deepEqual(diff(a, c), []);
});

test("переходы уровней: каждый подкласс × 6 сценариев — исходный персонаж восстанавливается полностью", () => {
  const fails = []; let n = 0;
  for (const [cid, sid] of subjects) {
    for (const [name, [L0, path]] of Object.entries(SEQ)) {
      const start = T.randomCharacter(L0, { classId: cid, subclassId: sid, seed: 500 + n, sources: ALL }); n++;
      let end; try { end = run(start, path); } catch (e) { fails.push(cid + "/" + sid + " " + name + ": " + e.message); continue; }
      const d = diff(start, end); if (d.length) fails.push(cid + "/" + sid + " " + name + ": " + d.slice(0, 3).join(" | "));
    }
  }
  console.log("# сценариев переходов по подклассам: " + n);
  assert.deepEqual(fails, []);
});

test("переходы с сохранением/загрузкой (импорт, ссылка, перезагрузка) и копией между шагами", () => {
  const fails = []; let n = 0;
  for (const [cid, sid] of subjects) {
    const start = T.randomCharacter(20, { classId: cid, subclassId: sid, seed: 900 + n, sources: ALL }); n++;
    let end; try { end = run(start, [3, 1, 10, 20], { persist: true }); } catch (e) { fails.push(cid + "/" + sid + ": " + e.message); continue; }
    // копия: всё, кроме id, совпадает, и копия независима от оригинала
    const copy = roundtrip(end); copy.id = "copy"; copy.spells.push(-1);
    if (end.spells.includes(-1)) fails.push(cid + "/" + sid + ": копия не независима");
    const d = diff(start, end); if (d.length) fails.push(cid + "/" + sid + ": " + d.slice(0, 3).join(" | "));
  }
  console.log("# сценариев с сохранением между шагами: " + n);
  assert.deepEqual(fails, []);
});

test("массовые переходы: 10 000 сценариев с фиксированными seed (L → M → L)", () => {
  const N = +process.env.TRANS_N || 10000; const fails = []; const t0 = Date.now();
  const all = T.DATA.classes.map(c => c.id);
  for (let i = 0; i < N; i++) {
    T.setSeed(777000 + i); const cid = all[Math.floor(T.rnd() * all.length)]; const L = 1 + Math.floor(T.rnd() * 20); let M = 1 + Math.floor(T.rnd() * 20); if (M === L) M = L === 1 ? 2 : 1;
    T.setSeed(null);
    const start = T.randomCharacter(L, { classId: cid, seed: 1000000 + i, sources: i % 2 ? ALL : ["PH24", ...(cid === "artificer" ? ["EFA"] : [])] });
    let end; try { end = run(start, [M, L], { fast: true }); } catch (e) { fails.push(i + " " + cid + " " + L + "→" + M + ": " + e.message); continue; }
    const d = diff(start, end); if (d.length) fails.push(i + " " + cid + " " + L + "→" + M + "→" + L + ": " + d.slice(0, 2).join(" | "));
    if (fails.length > 20) break;
  }
  console.log("# массовых сценариев переходов: " + N + " за " + Math.round((Date.now() - t0) / 1000) + " с");
  assert.deepEqual(fails, []);
});
