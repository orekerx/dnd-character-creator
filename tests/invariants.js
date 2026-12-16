// Независимая проверка персонажа: лимиты берутся напрямую из таблиц классов и эталонных значений правил 2024,
// а не из choiceLimits()/validate() — чтобы не проверять валидатор им же самим.
const EXP = { // экспертность: уровень → сколько навыков (PHB 2024)
  rogue: { 1: 2, 6: 2 }, bard: { 2: 2, 9: 2 }, ranger: { 2: 1, 9: 2 },
};
const LANG = { ranger: L => (L >= 2 ? 2 : 0), rogue: () => 1 }; // Ловкий исследователь (2 языка), Воровской жаргон + 1 язык
const MASTERY = { fighter: L => (L >= 16 ? 6 : L >= 10 ? 5 : L >= 4 ? 4 : 3), barbarian: L => (L >= 10 ? 4 : L >= 4 ? 3 : 2), paladin: () => 2, ranger: () => 2, rogue: () => 2 };
const SKILLN = { bard: 3, ranger: 3, rogue: 4 };
function checkChar(T, ch) {
  const errs = []; const e = m => errs.push(m); const L = ch.level; const c = T.IDX.cls[ch.classId];
  const d = T.derive(ch);
  if (!c) { e("нет класса"); return errs; }
  // числа
  const nums = [d.ac, d.init, d.speed, d.pb, d.passive, d.hp, ...Object.values(d.skills).map(s => s.val), ...Object.values(d.saves).map(s => s.val)];
  if (nums.some(n => typeof n !== "number" || !Number.isFinite(n))) e("некорректное число в листе");
  if (d.pb !== Math.ceil(L / 4) + 1) e("бонус владения");
  // хиты: 1-й ур. максимум кости, далее среднее (hd/2+1); минимум 1 за уровень + бонусы
  const con = Math.floor((d.S.con - 10) / 2); let hp = Math.max(1, c.hd + con); for (let i = 2; i <= L; i++) hp += Math.max(1, c.hd / 2 + 1 + con);
  if (d.hp < hp) e("хиты меньше базовой формулы: " + d.hp + " < " + hp);
  // характеристики
  Object.values(d.S).forEach(v => { if (v != null && (v < 3 || v > 30)) e("характеристика вне диапазона " + v); });
  if (!(ch.classId === "barbarian" && L >= 20) && !Object.values(ch.asi || {}).some(a => a && a.type === "feat")) Object.values(d.S).forEach(v => { if (v > 20) e("характеристика > 20 без эпического дара"); });
  // навыки класса
  const sn = SKILLN[c.id] || 2; if (ch.classSkills.length !== sn) e("навыков класса " + ch.classSkills.length + " ≠ " + sn);
  // экспертность
  const ex = EXP[c.id] || {}; Object.keys(ch.expertise || {}).filter(k => k !== "scholar").forEach(l => { const want = L >= +l ? (ex[l] || 0) : 0; if ((ch.expertise[l] || []).length !== want) e("экспертность " + l + ": " + (ch.expertise[l] || []).length + " ≠ " + want); });
  Object.keys(ex).forEach(l => { if (L >= +l && (ch.expertise[l] || []).length !== ex[l]) e("экспертность " + l + " не выбрана"); });
  const allExp = Object.values(ch.expertise || {}).flat(); allExp.forEach(k => { if (!d.skillProf.prof[k]) e("экспертность без владения: " + k); });
  if (new Set(allExp).size !== allExp.length) e("экспертность в одном навыке дважды");
  if (c.id === "wizard") { if ((ch.expertise.scholar || []).length !== (L >= 2 ? 1 : 0)) e("Академические знания"); }
  // языки
  if (ch.languages.length !== 2) e("языков при создании " + ch.languages.length);
  const ln = LANG[c.id] ? LANG[c.id](L) : 0; if ((ch.langExtra || []).length !== ln) e("доп. языков " + (ch.langExtra || []).length + " ≠ " + ln);
  // мастерство
  const mn = MASTERY[c.id] ? MASTERY[c.id](L) : 0; if ((ch.masteries || []).length !== mn) e("мастерство " + (ch.masteries || []).length + " ≠ " + mn);
  // заклинания: лимиты прямо из таблицы класса / таблицы третьих заклинателей
  const col = n => T.tableNum(c, L, n);
  let cant = 0, prep = 0, maxLv = 0;
  if (c.meta.cast) {
    cant = col("Заговоры") + ((c.meta.order && (c.meta.order.options.find(o => o.id === ch.order) || {}).cantrip) || 0); prep = col("Подготовленные заклинания");
    if (c.meta.cast.kind === "pact") maxLv = col("Уровень ячеек"); else for (let i = 1; i <= 9; i++) if (col("Ячейки заклинаний на уровень заклинаний " + i) > 0) maxLv = i;
  } else if (T.THIRD_CASTERS[ch.subclassId] && L >= 3) { const r = T.THIRD_TABLE[L]; cant = r[0]; prep = r[1]; maxLv = r[2].length; }
  if (ch.cantrips.length !== cant) e("заговоров " + ch.cantrips.length + " ≠ " + cant);
  const book = c.meta.cast && c.meta.cast.spellbook;
  const nSp = book ? 6 + 2 * (L - 1) : (maxLv ? prep : 0);
  if (ch.spells.length !== nSp) e((book ? "в книге " : "подготовлено ") + ch.spells.length + " ≠ " + nSp);
  if (book && ch.prepared.length !== Math.min(prep, ch.spells.length)) e("подготовлено волшебником " + ch.prepared.length + " ≠ " + prep);
  if (book && ch.prepared.some(id => !ch.spells.includes(id))) e("подготовлено не из книги");
  const list = c.meta.cast ? c.id : (T.THIRD_CASTERS[ch.subclassId] || {}).list;
  [...ch.spells, ...ch.prepared].forEach(id => { const s = T.IDX.spell[id]; if (!s) e("неизвестное заклинание"); else { if (s.level < 1 || s.level > maxLv) e("заклинание " + s.name + " " + s.level + " круга при максимуме " + maxLv); if (!s.classes.includes(list)) e("заклинание не из списка класса: " + s.name); } });
  ch.cantrips.forEach(id => { const s = T.IDX.spell[id]; if (!s || s.level !== 0 || !s.classes.includes(list)) e("неверный заговор"); });
  if (new Set(ch.spells).size !== ch.spells.length || new Set(ch.cantrips).size !== ch.cantrips.length) e("повтор заклинания");
  // умения не выше уровня
  d.features.forEach(f => { if (f.level > L) e("умение выше уровня: " + f.title); });
  // подкласс
  if (L >= c.subLevel && !ch.subclassId) e("нет подкласса");
  if (d.sub && L < c.subLevel) e("подкласс активен раньше времени");
  // особенности вида по уровню
  (d.spTraits || []).forEach(t => { if (t.active && t.minLevel > L) e("особенность вида раньше уровня: " + t.name); });
  // увеличения характеристик / черты на каждом положенном уровне
  [...c.asiLevels, c.epicLevel].filter(l => l <= L).forEach(l => { const a = ch.asi[l]; if (!a || !(a.feat || a.a1)) e("пропущено повышение на " + l); });
  // воззвания / метамагия / приёмы
  if (c.id === "warlock" && ch.invocations.length !== col("Таинственные воззвания")) e("воззваний " + ch.invocations.length);
  if (c.id === "sorcerer" && ch.metamagic.length !== (L >= 17 ? 6 : L >= 10 ? 4 : L >= 2 ? 2 : 0)) e("метамагия " + ch.metamagic.length);
  if (ch.subclassId === "battlemaster" && L >= 3 && ch.maneuvers.length !== 3 + (L >= 7) * 2 + (L >= 10) * 2 + (L >= 15) * 2) e("приёмов " + ch.maneuvers.length);
  if (ch.subclassId !== "battlemaster" && ch.maneuvers.length) e("приёмы без Мастера боевых искусств");
  // HTML листа без мусора
  const h = T.sheetHtml(d).replace(/data-[a-z]+="[^"]*"/g, ""); if (/undefined|NaN|\[object/.test(h)) e("мусор в листе: " + (h.match(/.{30}(undefined|NaN|\[object).{20}/) || [""])[0]);
  return errs;
}
module.exports = { checkChar };
