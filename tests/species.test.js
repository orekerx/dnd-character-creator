// Целостность структурированных правил видов + правило «одно из» (кхоравар)
const test = require("node:test"), assert = require("node:assert");
const { execFileSync } = require("child_process"), path = require("path");
const { makeEnv } = require("./env.js");
test("species_check: правила видов целостны", () => { execFileSync("node", [path.join(__dirname, "species_check.js")], { stdio: "pipe" }); });
test("кхоравар: ровно одно — навык или инструмент", () => {
  const T = makeEnv(); const ch = T.newChar(); ch.classId = "fighter"; ch.speciesId = "khoravar";
  T.autoStep(ch, "species");
  const sp = () => T.validate(ch).filter(i => /^sp:(skill_2|tool)$/.test(i.key));
  assert.equal(!!ch.sp.skill_2 + !!ch.sp.tool, 1, "автозаполнение выбирает одно");
  assert.equal(sp().length, 0);
  ch.sp.skill_2 = "insight"; ch.sp.tool = "x"; assert.equal(sp()[0].kind, "excess");
  ch.sp.skill_2 = null; ch.sp.tool = null; assert.equal(sp()[0].kind, "missing");
});
test("каждый вид: скорость, тёмное зрение и выборы из структурированных данных", () => {
  const T = makeEnv();
  T.DATA.species.forEach(s => { const R = T.speciesRules(s); assert.ok(R, s.id); assert.ok(R.speed >= 25, s.id); assert.ok(Array.isArray(R.choices), s.id); });
});
