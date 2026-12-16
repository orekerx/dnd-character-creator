// Тестовое окружение: загружает исходники сайта (кроме main.js) в изолированный контекст Node
// с минимальными заглушками браузера и данными из data/app_data.json.
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.join(__dirname, "..");
const FILES = ["meta", "engine", "rules", "species_rules", "abilities", "abilities_sub_a", "abilities_sub_b", "abilities_sub_c", "creatures", "ui", "ui2", "sheet", "pdf", "auto"];
let DATA_JSON = null;
function makeEnv() {
  const store = {};
  const localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; }, key: i => Object.keys(store)[i] ?? null, get length() { return Object.keys(store).length; }, _store: store };
  const el = () => ({ style: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, appendChild() {}, remove() {}, querySelector: () => null, querySelectorAll: () => [], setAttribute() {}, addEventListener() {} });
  const ctx = {
    console, setTimeout: (f) => 0, clearTimeout() {}, requestAnimationFrame() {}, structuredClone,
    localStorage, location: { href: "http://test/", hash: "", pathname: "/", search: "" },
    document: { querySelector: () => null, querySelectorAll: () => [], createElement: el, body: el(), addEventListener() {}, getElementById: () => null },
    window: { addEventListener() {}, scrollTo() {} }, navigator: {}, CSS: { escape: s => s },
    confirm: () => true, alert() {}, prompt() {},
  };
  ctx.window.localStorage = localStorage; ctx.globalThis = ctx;
  vm.createContext(ctx);
  const src = FILES.filter(f => fs.existsSync(path.join(ROOT, "src", f + ".js"))).map(f => fs.readFileSync(path.join(ROOT, "src", f + ".js"), "utf8")).join("\n;\n");
  // let/const верхнего уровня не попадают в контекст — отдаём их через объект T
  const names = [...new Set([...src.matchAll(/^(?:async\s+)?(?:function\s+([A-Za-z_$][\w$]*)|(?:const|let|var)\s+([A-Za-z_$][\w$]*))/gm)].map(m => m[1] || m[2]))];
  vm.runInContext(src + "\n;globalThis.T={" + names.map(n => `get ${n}(){return ${n}},set ${n}(v){${n}=v}`).join(",") + "};", ctx, { filename: "site.js" });
  const T = ctx.T;
  if (!DATA_JSON) DATA_JSON = fs.readFileSync(path.join(ROOT, "data", "app_data.json"), "utf8");
  T.DATA = JSON.parse(DATA_JSON); T.buildIndexes();
  T.SETTINGS.sources = ["PH24"];
  T.ctx = ctx;
  return T;
}
module.exports = { makeEnv };
