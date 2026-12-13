// ===== Events & init =====
// переход к невыбранному пункту: открыть нужный шаг, прокрутить к блоку и мигнуть им
function openNeed(step, k) {
  if (step && step !== STEP) go(step);
  else if (UI.sideOpen) { UI.sideOpen = false; const s = $(".side"); if (s) s.classList.remove("open"); }
  requestAnimationFrame(() => focusNeed(k));
}
function focusNeed(k) {
  if (!k) return;
  const el = document.querySelector(`.req[data-need="${CSS.escape(k)}"]`); if (!el) return;
  for (let p = el.parentElement; p; p = p.parentElement) if (p.tagName === "DETAILS") p.open = true;
  const bar = $(".topbar"); const off = (bar ? bar.offsetHeight : 0) + 14;
  window.scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + window.scrollY - off), behavior: "smooth" });
  el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
  clearTimeout(focusNeed.t); focusNeed.t = setTimeout(() => el.classList.remove("flash"), 1900);
}
const ACTIONS = {
  home: () => { STEP = "home"; render(); window.scrollTo(0, 0); },
  go: el => go(el.dataset.step),
  need: el => openNeed(el.dataset.step, el.dataset.k),
  new: () => { CH = newChar(); CH.level = SETTINGS.level || 1; CH.sources = SETTINGS.sources.slice(); save(); go("class"); },
  random: () => { CH = randomCharacter(); save(); go("sheet"); toast("Случайный герой готов! Его можно отредактировать."); },
  open: el => { const c = allChars()[el.dataset.id]; if (c) { CH = migrate(c); go("class"); } },
  opensheet: el => { const c = allChars()[el.dataset.id]; if (c) { CH = migrate(c); go("sheet"); } },
  del: el => { const all = allChars(); const c = all[el.dataset.id]; if (!c) return; if (!confirm(`Удалить персонажа «${c.name || "без имени"}»?`)) return; delete all[el.dataset.id]; localStorage.setItem("dndgen.chars", JSON.stringify(all)); if (CH && CH.id === el.dataset.id) CH = null; render(); },
  dup: () => { const c = JSON.parse(JSON.stringify(CH)); c.id = uid(); c.name = (c.name || "Герой") + " (копия)"; c.updated = Date.now(); CH = c; save(); toast("Создана копия персонажа"); render(); },
  sources: () => sourcesModal(),
  srcToggle: el => {
    const k = el.dataset.v; const list = CH ? (CH.sources = CH.sources || SETTINGS.sources.slice()) : SETTINGS.sources;
    const i = list.indexOf(k); if (i >= 0) { if (list.length === 1) return toast("Нужна хотя бы одна книга"); list.splice(i, 1); } else list.push(k);
    if (!CH) SETTINGS.sources = list; else SETTINGS.sources = list.slice();
    saveSettings(); if (CH) save(); sourcesModal(); render();
  },
  needSrc: el => { toast("Этот класс из книги «" + (DATA.sources[el.dataset.src] || el.dataset.src) + "». Включите её в разделе «Книги»."); sourcesModal(); },
  setClass: el => update(ch => { if (ch.classId !== el.dataset.id) { ch.classId = el.dataset.id; ch.subclassId = null; ch.classSkills = []; ch.expertise = {}; ch.masteries = []; ch.style = null; ch.order = null; ch.invocations = []; ch.metamagic = []; ch.maneuvers = []; ch.classTools = []; ch.cantrips = []; ch.spells = []; ch.prepared = []; ch.altCantrips = []; ch.equipClass = null; ch.asi = {}; ch.langExtra = []; if (ch.abilityMethod === "standard" && Object.values(ch.base).every(v => v == null)) { } } }),
  setSub: el => update(ch => { ch.subclassId = ch.subclassId === el.dataset.id ? null : el.dataset.id; if (ch.subclassId !== "battlemaster") ch.maneuvers = []; if (!THIRD_CASTERS[ch.subclassId] && !IDX.cls[ch.classId].meta.cast) { ch.cantrips = []; ch.spells = []; } }),
  toggleAllFeat: () => { UI.showAllFeatures = !UI.showAllFeatures; render(); },
  setBg: el => update(ch => { const id = +el.dataset.id; if (ch.bgId !== id) { ch.bgId = id; ch.bgFeat = null; ch.bgPlus2 = null; ch.bgPlus1 = null; ch.bgTool = null; ch.equipBg = null; ch.featCh.bg = {}; } }),
  setSpecies: el => update(ch => { if (ch.speciesId !== el.dataset.id) { ch.speciesId = el.dataset.id; const keepFeat = null; ch.sp = {}; ch.featCh.versatile = {}; const s = IDX.sp[ch.speciesId]; if (s.sizes.length === 1) ch.sp.size = s.sizes[0]; } }),
  spSet: el => update(ch => { const k = el.dataset.k; const v = el.dataset.v; if (k === "variant" && ch.sp.variant !== v) { const keep = { size: ch.sp.size }; ch.sp = keep; } ch.sp[k] = ch.sp[k] === v && k !== "variant" ? null : v; }),
  lang: el => update(ch => { const v = el.dataset.v; const l = ch.languages.filter(Boolean); const i = l.indexOf(v); if (i >= 0) l.splice(i, 1); else { if (l.length >= 2) l.shift(); l.push(v); } ch.languages = l; }),
  ui: el => { const v = el.dataset.v; UI[el.dataset.k] = v === "" ? false : v; render(); },
  method: el => update(ch => { ch.abilityMethod = el.dataset.v; if (el.dataset.v !== "pointbuy") ch.base = { str: null, dex: null, con: null, int: null, wis: null, cha: null }; }),
  pb: el => update(ch => { const a = el.dataset.k; const v = ch.pointBuy[a] + +el.dataset.v; if (v < 8 || v > 15) return; const tmp = { ...ch.pointBuy, [a]: v }; if (pointsSpent(tmp) > 27) return toast("Недостаточно очков"); ch.pointBuy = tmp; }),
  roll: () => update(ch => { ch.rolls = Array.from({ length: 6 }, () => { const dice = Array.from({ length: 4 }, () => 1 + Math.floor(Math.random() * 6)); const min = Math.min(...dice); const drop = dice.indexOf(min); return { dice, drop, total: dice.reduce((s, x) => s + x, 0) - min }; }); ch.base = { str: null, dex: null, con: null, int: null, wis: null, cha: null }; UI.justRolled = true; }),
  recArray: () => update(ch => { const c = IDX.cls[ch.classId]; if (!c) return; const arr = c.meta.array; if (ch.abilityMethod === "pointbuy") { const pbArr = { 15: 15, 14: 14, 13: 13, 12: 12, 10: 10, 8: 8 }; ch.pointBuy = Object.fromEntries(Object.entries(arr).map(([k, v]) => [k, pbArr[v] || 8])); } else if (ch.abilityMethod === "roll" && ch.rolls.length === 6) assignRolled(ch); else { ch.abilityMethod = "standard"; ch.base = { ...arr }; } }),
  clearAb: () => update(ch => { ch.base = { str: null, dex: null, con: null, int: null, wis: null, cha: null }; ch.pointBuy = { str: 8, dex: 8, con: 8, int: 8, wis: 8, cha: 8 }; }),
  bgMode: el => update(ch => { ch.bgMode = el.dataset.v; }),
  bgPlus: el => update(ch => { const v = el.dataset.v; if (el.dataset.k === "2") { ch.bgPlus2 = ch.bgPlus2 === v ? null : v; if (ch.bgPlus1 === ch.bgPlus2) ch.bgPlus1 = null; } else ch.bgPlus1 = ch.bgPlus1 === v ? null : v; }),
  multi: el => update(ch => {
    const path = el.dataset.k; const max = +el.dataset.max || 99; let v = el.dataset.v; if (el.dataset.num) v = +v;
    let arr = (getPath(ch, path) || []).slice(); const i = arr.indexOf(v);
    if (i >= 0) arr.splice(i, 1); else { if (arr.length >= max) { if (max === 1) arr = []; else { toast(`Можно выбрать только ${max}. Снимите один из выбранных вариантов.`); return; } } arr.push(v); }
    setPath(ch, path, arr);
    if (path === "spells") ch.prepared = ch.prepared.filter(id => arr.includes(id));
  }),
  setv: el => update(ch => { const path = el.dataset.k; let v = el.dataset.v; if (/^\d+$/.test(v) && (path === "style")) v = +v; const cur = getPath(ch, path); setPath(ch, path, String(cur) === String(v) && !/^equip|^details\.alignment/.test(path) ? null : v); if (path === "style") ch.altCantrips = []; }),
  asiType: el => update(ch => { const l = el.dataset.l; ch.asi[l] = { type: el.dataset.v, mode: "2" }; }),
  asiMode: el => update(ch => { const l = el.dataset.l; const a = ch.asi[l] || (ch.asi[l] = { type: "asi" }); a.mode = el.dataset.v; a.a2 = null; }),
  asiFeat: el => update(ch => { const l = el.dataset.l; const id = +el.dataset.v; const a = ch.asi[l] || (ch.asi[l] = { type: "feat" }); a.type = "feat"; if (a.feat === id) { a.feat = null; a.ch = {}; } else { a.feat = id; a.ch = {}; } }),
  spell: (el, e) => { e.stopPropagation(); spellModal(+el.dataset.id); },
  feat: el => featModal(+el.dataset.id),
  closeModal: () => closeModal(),
  auto: el => { update(ch => { autoStep(ch, el.dataset.step); if (el.dataset.step === "features") autoStep(ch, "spells"); }); toast("Готово! Проверьте и измените, если хотите."); },
  autoall: () => { update(ch => { autoStep(ch, "all"); autoStep(ch, "all"); }); toast("Всё недостающее заполнено автоматически"); },
  side: () => { UI.sideOpen = !UI.sideOpen; const s = $(".side"); if (s) s.classList.toggle("open", UI.sideOpen); },
  rname: el => update(ch => { ch.name = randomName(ch, el.dataset.g); if (!ch.details.gender) ch.details.gender = el.dataset.g === "f" ? "женский" : "мужской"; }),
  addTrait: el => update(ch => { const p = ch.details.personality || ""; ch.details.personality = p ? (p.replace(/[.\s]+$/, "") + ", " + el.dataset.v.toLowerCase() + ".") : el.dataset.v + "."; }),
  noportrait: () => update(ch => { ch.details.portrait = ""; }),
  shopToggle: (el, e) => { e.preventDefault(); UI.shopOpen = !UI.shopOpen; render(); },
  buy: el => update(ch => { const e = IDX.eq[el.dataset.id]; if (!e) return; (ch.extraItems = ch.extraItems || []).push({ uid: uid(), id: e.id, name: e.name, qty: 1, paid: costGp(e.cost) }); toast("Куплено: " + e.name); }),
  unbuy: el => update(ch => { const i = +el.dataset.i; if (i >= 0) ch.extraItems.splice(i, 1); }),
  pdf: async el => {
    if (UI.pdfBusy) return; UI.pdfBusy = true; if (el) el.disabled = true;
    try { const full = !!(document.getElementById("printFull") || {}).checked; const blob = await sheetToPdf(full); saveBlob(blob, pdfName()); busy(null); toast("PDF готов: " + pdfName()); }
    catch (e) { console.error(e); busy(null); toast("Не получилось сделать PDF. Попробуйте кнопку «Печать»."); }
    finally { UI.pdfBusy = false; if (el) el.disabled = false; }
  },
  print: () => {
    const full = document.getElementById("printFull") && document.getElementById("printFull").checked;
    const ds = [...document.querySelectorAll(".sheet details")]; const was = ds.map(d => d.open);
    if (full) ds.forEach(d => d.open = true);
    const restore = () => { ds.forEach((d, i) => d.open = was[i]); window.removeEventListener("afterprint", restore); };
    window.addEventListener("afterprint", restore); window.print();
  },
  export: () => { const blob = new Blob([JSON.stringify(CH, null, 1)], { type: "application/json" }); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = (CH.name || "персонаж").replace(/[^\wа-яё -]/gi, "") + ".json"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); },
  sharelink: async () => {
    const c = JSON.parse(JSON.stringify(CH)); c.details.portrait = ""; const code = await packChar(c);
    const url = location.href.split("#")[0] + "#c=" + code;
    try { await navigator.clipboard.writeText(url); toast("Ссылка скопирована в буфер обмена"); } catch (e) { prompt("Скопируйте ссылку:", url); }
  },
};
function migrate(c) { const n = newChar(); const out = Object.assign(n, c); out.details = Object.assign(newChar().details, c.details || {}); out.sp = c.sp || {}; out.featCh = c.featCh || {}; out.asi = c.asi || {}; out.expertise = c.expertise || {}; if (!out.sources) out.sources = SETTINGS.sources.slice(); return out; }

document.addEventListener("click", e => {
  const a = e.target.closest("a[data-spell]"); if (a) { e.preventDefault(); spellModal(+a.dataset.spell); return; }
  const f = e.target.closest("a[data-feat]"); if (f) { e.preventDefault(); featModal(+f.dataset.feat); return; }
  const el = e.target.closest("[data-act]"); if (!el || !el.dataset.act) return;
  if (el.tagName === "INPUT") return;
  const fn = ACTIONS[el.dataset.act]; if (fn) { if (el.tagName === "A") e.preventDefault(); fn(el, e); }
});
document.addEventListener("keydown", e => { if (e.key === "Escape") closeModal(); });
document.addEventListener("change", e => {
  const el = e.target;
  if (el.dataset.act === "import" && el.files[0]) { const r = new FileReader(); r.onload = () => { try { const c = JSON.parse(r.result); if (!c || !c.v) throw 0; c.id = c.id || uid(); CH = migrate(c); save(); go("sheet"); toast("Персонаж загружен"); } catch (err) { toast("Не удалось прочитать файл"); } }; r.readAsText(el.files[0]); return; }
  if (el.dataset.act === "portrait" && el.files[0]) { resizeImage(el.files[0], 320).then(url => update(ch => { ch.details.portrait = url; })); return; }
  const b = el.dataset.bind; if (!b || el.dataset.live) return;
  applyBind(b, el.value, true);
});
let liveTimer = null;
document.addEventListener("input", e => {
  const el = e.target; const b = el.dataset.bind; if (!b) return;
  if (el.dataset.live) { applyBind(b, el.value, false); clearTimeout(liveTimer); liveTimer = setTimeout(refreshNeeds, 300); return; }
  if (b.startsWith("ui.")) { applyBind(b, el.value, true); }
});
function applyBind(b, val, rerender) {
  if (b === "homeLevel") { SETTINGS.level = +val; saveSettings(); return; }
  if (b.startsWith("ui.")) {
    setPath(UI, b.slice(3), val);
    const pos = document.activeElement && document.activeElement.selectionStart;
    render(); const inp = document.querySelector(`[data-bind="${b}"]`); if (inp) { inp.focus(); try { inp.setSelectionRange(pos, pos); } catch (e) { } }
    return;
  }
  if (!CH) return;
  let v = val;
  if (b === "level") v = +val;
  else if (b.startsWith("base.")) v = val === "" ? null : +val;
  else if (b === "sp.originFeat" || b === "bgFeat") v = val ? +val : null;
  if (b === "level") { CH.level = v; }
  else setPath(CH, b, v);
  CH.updated = Date.now(); save();
  if (rerender) render();
}
function resizeImage(file, max) {
  return new Promise(res => { const img = new Image(); const r = new FileReader(); r.onload = () => { img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)); const cv = document.createElement("canvas"); cv.width = img.width * k; cv.height = img.height * k; cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height); res(cv.toDataURL("image/jpeg", 0.85)); }; img.src = r.result; }; r.readAsDataURL(file); });
}
// compression helpers
async function gzipB64(str) { const cs = new CompressionStream("gzip"); const w = cs.writable.getWriter(); w.write(new TextEncoder().encode(str)); w.close(); const buf = await new Response(cs.readable).arrayBuffer(); let s = ""; const b = new Uint8Array(buf); for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
async function gunzipB64(b64) { b64 = b64.replace(/-/g, "+").replace(/_/g, "/"); const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); const ds = new DecompressionStream("gzip"); const w = ds.writable.getWriter(); w.write(u); w.close(); return await new Response(ds.readable).text(); }
async function packChar(c) { return gzipB64(JSON.stringify(c)); }

async function init() {
  loadSettings();
  const raw = document.getElementById("data").textContent.trim();
  try { DATA = JSON.parse(await gunzipB64(raw)); }
  catch (e) { $("#app").innerHTML = `<div style="padding:40px;text-align:center">Ваш браузер не поддерживает распаковку данных. Откройте страницу в свежей версии Chrome, Edge, Firefox или Safari.</div>`; return; }
  buildIndexes();
  const hash = location.hash.match(/#c=([\w-]+)/);
  if (hash) { try { const c = JSON.parse(await gunzipB64(hash[1])); c.id = uid(); CH = migrate(c); save(); STEP = "sheet"; history.replaceState(null, "", location.pathname + location.search); } catch (e) { toast("Не удалось открыть ссылку"); } }
  if (!CH) { const cur = localStorage.getItem("dndgen.current"); const all = allChars(); if (cur && all[cur]) CH = migrate(all[cur]); }
  render();
}
init();
