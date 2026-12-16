// Массовые интеграционные тесты: все классы × уровни 1–20, все подклассы на уровнях их умений,
// N персонажей со случайным seed (MASS_N, по умолчанию 10000). Проверка — независимые инварианты + валидатор + JSON-цикл.
const test = require("node:test"); const assert = require("node:assert/strict");
const { makeEnv } = require("./env.js"); const { checkChar } = require("./invariants.js");
const T = makeEnv(); const ALL = Object.keys(T.DATA.sources);
const problems = (ch, tag) => {
  const out = checkChar(T, ch).map(e => tag + ": " + e);
  T.validate(ch).filter(i => i.sev === "error").forEach(i => out.push(tag + ": VALIDATE " + i.title + (i.cur != null ? " (" + i.cur + ")" : "")));
  // сохранение → загрузка → тот же лист; повторный пересчёт стабилен
  const re = T.migrateChar(JSON.parse(JSON.stringify(ch)));
  if (T.sheetHtml(T.derive(re)) !== T.sheetHtml(T.derive(ch))) out.push(tag + ": лист после загрузки отличается");
  const s = JSON.stringify(ch); T.normalize(ch); if (JSON.stringify(ch) !== s) out.push(tag + ": нормализация не идемпотентна");
  return out;
};
const report = (errs, n) => { const u = [...new Set(errs)]; if (u.length) console.log(u.slice(0, 40).join("\n")); assert.equal(u.length, 0, u.length + " проблем на " + n + " персонажах"); };

test("каждый класс на каждом уровне 1–20 (3 режима генерации, все книги и только PHB)", () => {
  const errs = []; let n = 0;
  for (const cid of T.CLASS_ORDER) for (let L = 1; L <= 20; L++) for (const mode of ["beginner", "optimized", "random"]) for (const src of [["PH24"], ALL]) {
    if (cid === "artificer" && src.length === 1) continue;
    const ch = T.randomCharacter(L, { classId: cid, mode, seed: L * 97 + n, sources: src }); n++;
    errs.push(...problems(ch, `${cid} L${L} ${mode} ${src.length}кн`));
  }
  console.log("классы × уровни: персонажей " + n); report(errs, n);
});
test("каждый подкласс на каждом уровне получения его умений", () => {
  const errs = []; let n = 0, subs = 0;
  for (const c of T.DATA.classes) for (const s of c.subclasses) {
    subs++; const lv = [...new Set([c.subLevel, ...s.features.map(f => f.level), 20])].filter(l => l >= c.subLevel && l <= 20);
    for (const L of lv) { const ch = T.randomCharacter(L, { classId: c.id, subclassId: s.id, seed: n + 1, sources: ALL }); n++; if (ch.subclassId !== s.id) errs.push(s.id + ": подкласс не сохранился"); errs.push(...problems(ch, `${c.id}/${s.id} L${L}`)); }
  }
  console.log("подклассов: " + subs + ", персонажей: " + n); report(errs, n);
});
test("случайные персонажи с разными seed (MASS_N)", () => {
  const N = +process.env.MASS_N || 10000; const errs = []; const modes = ["beginner", "optimized", "random"]; const t0 = Date.now();
  for (let i = 0; i < N; i++) {
    const L = 1 + (i * 7) % 20; const src = i % 3 === 0 ? ["PH24"] : ALL;
    const ch = T.randomCharacter(L, { mode: modes[i % 3], seed: 100000 + i, sources: src });
    errs.push(...problems(ch, `seed ${100000 + i} L${L} ${modes[i % 3]}`));
    if (errs.length > 200) break;
  }
  console.log("seed-персонажей: " + N + " за " + Math.round((Date.now() - t0) / 1000) + " с"); report(errs, N);
});
