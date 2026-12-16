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
  random: el => { if (UI.busyRandom) return; UI.busyRandom = true; try { CH = randomCharacter(null, { mode: (el && el.dataset.mode) || AUTO.mode }); UNDO.length = 0; save(); go("sheet"); toast("Герой готов! Его можно отредактировать."); } finally { UI.busyRandom = false; } },
  open: el => { const c = allChars()[el.dataset.id]; if (c) { try { CH = migrate(c); UNDO.length = 0; go("class"); } catch (e) { toast("Этот персонаж повреждён и не открывается"); } } },
  opensheet: el => { const c = allChars()[el.dataset.id]; if (c) { try { CH = migrate(c); UNDO.length = 0; go("sheet"); } catch (e) { toast("Этот персонаж повреждён и не открывается"); } } },
  del: el => { const id = el.dataset.id; const c = allChars()[id]; if (!c) return;
    popConfirm(el, { text: "Точно удалить «" + (c.name || "без имени") + "»?", yes: "Да, этот персонаж мне не нужен", no: "Нет", onYes: () => {
      const all = allChars(); delete all[id]; try { lsSet("dndgen.chars", JSON.stringify(all)); } catch (e) { } if (CH && CH.id === id) CH = null; render(); toast("Персонаж удалён"); } }); },
  popYes: () => { const f = UI.popYes; closePop(); if (f) f(); },
  popNo: () => closePop(),
  confirmYes: () => { const f = UI.pendingYes; UI.pendingYes = null; closeModal(); if (f) f(); },
  undo: () => undo(),
  fixall: () => { update(ch => autoFix(ch)); toast(todos(CH).length ? "Исправлено что можно — остальное отмечено в списке" : "Ошибки исправлены"); },
  automode: el => { AUTO.mode = el.dataset.v; SETTINGS.autoMode = AUTO.mode; saveSettings(); render(); },
  dup: () => { save(true); const c = JSON.parse(JSON.stringify(CH)); c.id = uid(); c.name = (c.name || "Герой") + " (копия)"; c.created = c.updated = Date.now(); CH = c; UNDO.length = 0; save(true); toast("Создана копия персонажа — вы редактируете копию"); render(); },
  sources: () => sourcesModal(),
  srcToggle: el => {
    const k = el.dataset.v; const list = CH ? (CH.sources = CH.sources || SETTINGS.sources.slice()) : SETTINGS.sources;
    const i = list.indexOf(k); if (i >= 0) { if (list.length === 1) return toast("Нужна хотя бы одна книга"); list.splice(i, 1); } else list.push(k);
    if (!CH) SETTINGS.sources = list; else SETTINGS.sources = list.slice();
    saveSettings(); if (CH) save(); sourcesModal(); render();
  },
  needSrc: el => { toast("Этот класс из книги «" + (DATA.sources[el.dataset.src] || el.dataset.src) + "». Включите её в разделе «Книги»."); sourcesModal(); },
  setClass: el => { const id = el.dataset.id; if (CH.classId === id) return;
    const doIt = () => { let back = false; update(ch => { back = switchClass(ch, id); }); if (back) toast("Возвращены прежние выборы для класса «" + IDX.cls[id].name + "»"); };
    const n = CH.classId ? classChangeSummary(CH) : 0;
    if (!n) return doIt();
    askConfirm({ title: "Сменить класс на «" + IDX.cls[id].name + "»?", html: `<p>Выборы класса «${esc(IDX.cls[CH.classId].name)}» (${n}: подкласс, навыки, заклинания, черты и т. п.) уберутся из листа. Они <b>сохранятся</b> и вернутся, если снова выбрать этот класс. Отменить смену можно кнопкой «Отменить».</p>`, yes: "Сменить класс", onYes: doIt });
  },
  setSub: el => update(ch => { ch.subclassId = ch.subclassId === el.dataset.id ? null : el.dataset.id; }),
  toggleAllFeat: () => { UI.showAllFeatures = !UI.showAllFeatures; render(); },
  setBg: el => update(ch => { const id = +el.dataset.id; if (ch.bgId !== id) { ch.bgId = id; ch.bgFeat = null; ch.bgPlus2 = null; ch.bgPlus1 = null; ch.bgTool = null; ch.equipBg = null; ch.featCh.bg = {}; } }),
  setSpecies: el => update(ch => { if (ch.speciesId !== el.dataset.id) { ch.speciesId = el.dataset.id; const keepFeat = null; ch.sp = {}; ch.featCh.versatile = {}; const s = IDX.sp[ch.speciesId]; if (s.sizes.length === 1) ch.sp.size = s.sizes[0]; } }),
  spSet: el => update(ch => { const k = el.dataset.k; const v = el.dataset.v; if (k === "variant" && ch.sp.variant !== v) { const keep = { size: ch.sp.size }; ch.sp = keep; } ch.sp[k] = ch.sp[k] === v && k !== "variant" ? null : v; const sp = IDX.sp[ch.speciesId]; const spec = sp && ch.sp[k] ? speciesChoiceSpecs(sp, ch.sp.variant).find(x => x.key === k) : null; if (spec && spec.oneOf) speciesChoiceSpecs(sp, ch.sp.variant).forEach(x => { if (x.oneOf === spec.oneOf && x.key !== k) ch.sp[x.key] = null; }); }),
  lang: el => update(ch => { const v = el.dataset.v; const l = ch.languages.filter(Boolean); const i = l.indexOf(v); if (i >= 0) l.splice(i, 1); else { if (l.length >= 2) l.shift(); l.push(v); } ch.languages = l; }),
  ui: el => { const v = el.dataset.v; UI[el.dataset.k] = v === "" ? false : v; render(); },
  method: el => update(ch => { ch.abilityMethod = el.dataset.v; if (el.dataset.v !== "pointbuy") ch.base = { str: null, dex: null, con: null, int: null, wis: null, cha: null }; }),
  pb: el => update(ch => { const a = el.dataset.k; const v = ch.pointBuy[a] + +el.dataset.v; if (v < 8 || v > 15) return; const tmp = { ...ch.pointBuy, [a]: v }; if (pointsSpent(tmp) > 27) return toast("Недостаточно очков"); ch.pointBuy = tmp; }),
  roll: () => update(ch => { ch.rolls = Array.from({ length: 6 }, () => { const dice = Array.from({ length: 4 }, () => 1 + Math.floor(Math.random() * 6)); const min = Math.min(...dice); const drop = dice.indexOf(min); return { dice, drop, total: dice.reduce((s, x) => s + x, 0) - min }; }); ch.base = { str: null, dex: null, con: null, int: null, wis: null, cha: null }; UI.justRolled = true; }),
  recArray: () => update(ch => { const c = IDX.cls[ch.classId]; if (!c) return; const arr = c.meta.array; if (ch.abilityMethod === "pointbuy") { const pbArr = { 15: 15, 14: 14, 13: 13, 12: 12, 10: 10, 8: 8 }; ch.pointBuy = Object.fromEntries(Object.entries(arr).map(([k, v]) => [k, pbArr[v] || 8])); } else if (ch.abilityMethod === "roll" && ch.rolls.length === 6) assignRolled(ch); else { ch.abilityMethod = "standard"; ch.base = { ...arr }; } }),
  clearAb: () => update(ch => { ch.base = { str: null, dex: null, con: null, int: null, wis: null, cha: null }; ch.pointBuy = { str: 8, dex: 8, con: 8, int: 8, wis: 8, cha: 8 }; }),
  bgMode: el => update(ch => { ch.bgMode = el.dataset.v; }),
  bgPlus: el => update(ch => { const v = el.dataset.v; if (el.dataset.k === "2") { ch.bgPlus2 = ch.bgPlus2 === v ? null : v; if (ch.bgPlus1 === ch.bgPlus2) ch.bgPlus1 = null; } else ch.bgPlus1 = ch.bgPlus1 === v ? null : v; }),
  invAgain: el => update(ch => { const v = el.dataset.v; const c = IDX.cls[ch.classId]; const n = tableNum(c, ch.level, c.meta.invocations.col); if (ch.invocations.length < n && ch.invocations.filter(x => x === v).length < invocationCap(ch, v)) ch.invocations.push(v); }),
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
  autoall: () => { let r; update(ch => { r = completeCharacter(ch); }); toast(r.ok ? "Всё недостающее заполнено автоматически" : "Заполнено что можно — проверьте отмеченные пункты"); },
  side: () => { UI.sideOpen = !UI.sideOpen; const s = $(".side"); if (s) s.classList.toggle("open", UI.sideOpen); },
  rname: el => update(ch => { ch.name = randomName(ch, el.dataset.g); if (!ch.details.gender) ch.details.gender = el.dataset.g === "f" ? "женский" : "мужской"; }),
  addTrait: el => update(ch => { const p = ch.details.personality || ""; ch.details.personality = p ? (p.replace(/[.\s]+$/, "") + ", " + el.dataset.v.toLowerCase() + ".") : el.dataset.v + "."; }),
  noportrait: () => update(ch => { ch.details.portrait = ""; }),
  shopToggle: (el, e) => { e.preventDefault(); UI.shopOpen = !UI.shopOpen; render(); },
  buy: el => update(ch => { const e = IDX.eq[el.dataset.id]; if (!e) return; (ch.extraItems = ch.extraItems || []).push({ uid: uid(), id: e.id, name: e.name, qty: 1, paid: costGp(e.cost) }); toast("Куплено: " + e.name); }),
  unbuy: el => update(ch => { const i = +el.dataset.i; if (i >= 0) ch.extraItems.splice(i, 1); }),
  // экспорт: при ошибках — явное предупреждение и пометка «черновик»
  pdf: el => withDraftCheck("PDF", async draft => {
    if (UI.pdfBusy) return; UI.pdfBusy = true; const btn = document.querySelector('[data-act="pdf"]'); if (btn) btn.disabled = true;
    try { const blob = await sheetToPdf(exportMode(), draft); saveBlob(blob, pdfName(draft)); busy(null); toast("PDF готов: " + pdfName(draft)); }
    catch (e) { console.error(e); busy(null); toast("Не получилось сделать PDF (" + (e && e.message || "ошибка") + "). Попробуйте ещё раз или кнопку «Печать»."); }
    finally { UI.pdfBusy = false; const b2 = document.querySelector('[data-act="pdf"]'); if (b2) b2.disabled = false; }
  }),
  print: () => withDraftCheck("печать", async draft => {
    const mode = exportMode(); const parts = ["main", "features", "spells", "gear", "guide", "cards"];
    if (mode.parts.includes("cards")) await prepareCards(document);
    const cls = ["printing", ...mode.parts.map(p => "pp-" + p), ...(mode.eco ? ["print-eco"] : []), ...(draft ? ["print-draft"] : [])];
    document.body.classList.add(...cls); if (mode.parts.includes("cards")) document.body.classList.add("print-cards");
    const restore = () => { document.body.classList.remove(...cls, "print-cards"); window.removeEventListener("afterprint", restore); };
    window.addEventListener("afterprint", restore); window.print();
  }),
  export: () => { const blob = new Blob([JSON.stringify(CH, null, 1)], { type: "application/json" }); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = (CH.name || "персонаж").replace(/[^\wа-яё -]/gi, "") + ".json"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); },
  sharelink: async () => {
    const c = JSON.parse(JSON.stringify(CH)); c.details.portrait = ""; const code = await packChar(c);
    const url = location.href.split("#")[0] + "#c=" + code;
    try { await navigator.clipboard.writeText(url); toast("Ссылка скопирована в буфер обмена"); } catch (e) { prompt("Скопируйте ссылку:", url); }
  },
};
function migrate(c) { return migrateChar(c); }
function withDraftCheck(what, run) {
  const errs = todos(CH);
  if (!errs.length) return run(false);
  askConfirm({ title: "В персонаже есть ошибки (" + errs.length + ")", yes: "Всё равно — как черновик", no: "Сначала исправлю",
    html: `<p>Лист может быть неверным: ${errs.slice(0, 5).map(t => esc(t.text)).join("; ")}${errs.length > 5 ? "…" : ""}.</p><p>Можно сделать ${esc(what)} как <b>черновик</b> — на страницах будет пометка «ЧЕРНОВИК».</p>`,
    onYes: () => run(true) });
}
// смена уровня: показываем, что уберётся, и откладываем это до возвращения уровня
function changeLevel(v) {
  if (!CH || v === CH.level) return;
  const { after, changes, need } = previewChange(CH, t => { t.level = v; });
  const rem = changes.filter(x => x.removed.length); const res = changes.filter(x => x.restored.length);
  const needHtml = need.length ? `<p style="margin-top:12px">После изменения <b>нужно будет выбрать</b> (отложенных подходящих вариантов нет):</p><ul class="chg-list">${need.map(i => `<li><b>${esc(i.title)}</b>${i.n != null ? ` — выбрано ${i.n} из ${i.max}` : ""}</li>`).join("")}</ul>` : "";
  const dropHtml = x => x.dropped && x.dropped.length ? ` <span class="muted">(удаляются окончательно как некорректные: ${x.dropped.map(r => esc(changeItemName(x.path, r))).join(", ")})</span>` : "";
  const apply = () => { pushUndo(JSON.stringify(CH)); CH = after; CH.updated = Date.now(); save(); render(); if (res.length) toast("Возвращены отложенные выборы: " + res.map(x => x.label).join(", ")); };
  // повышение без потерь — сразу (новые выборы видны в списке «что выбрать»); окно — только когда что-то убирается или уровень понижается
  if (!rem.length && (!need.length || v > CH.level)) return apply();
  askConfirm({ title: (v < CH.level ? "Понизить" : "Изменить") + " уровень до " + v + "?", yes: v < CH.level ? "Понизить уровень" : "Изменить уровень", no: "Оставить " + CH.level + "-й",
    html: (rem.length ? `<p>На ${v}-м уровне эти выборы недоступны. Они уберутся из листа, но <b>сохранятся</b> и вернутся, когда уровень снова повысится:</p><ul class="chg-list">${rem.map(x => `<li><b>${esc(x.label)}:</b> ${(x.stashed || x.removed).map(r => esc(changeItemName(x.path, r))).join(", ")}${dropHtml(x)}</li>`).join("")}</ul>` : "") + needHtml,
    onYes: apply });
  render(); // вернуть селектор уровня к текущему значению до подтверждения
}

document.addEventListener("click", e => {
  const a = e.target.closest("a[data-spell]"); if (a) { e.preventDefault(); spellModal(+a.dataset.spell); return; }
  const f = e.target.closest("a[data-feat]"); if (f) { e.preventDefault(); featModal(+f.dataset.feat); return; }
  const el = e.target.closest("[data-act]"); if (!el || !el.dataset.act) return;
  if (el.tagName === "INPUT") return;
  const fn = ACTIONS[el.dataset.act]; if (fn) { if (el.tagName === "A") e.preventDefault(); fn(el, e); }
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape") { closeModal(); closePop(); }
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z" && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target.tagName || "")) && CH) { e.preventDefault(); undo(); }
  // кнопки-«карточки» (div с data-act) нажимаются с клавиатуры
  if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches("[data-act][tabindex]:not(button):not(input)")) { e.preventDefault(); e.target.click(); }
});
document.addEventListener("click", e => { const p = document.getElementById("popc"); if (p && !p.contains(e.target) && !e.target.closest('[data-act="del"]')) closePop(); }, true);
document.addEventListener("change", e => {
  const el = e.target;
  if (el.dataset.act === "import" && el.files[0]) { const r = new FileReader(); r.onload = () => { try { if (r.result.length > 5e6) throw new Error("Файл слишком большой"); const c = JSON.parse(r.result); if (!c || typeof c !== "object" || !c.v) throw new Error("Это не файл персонажа"); if (allChars()[c.id]) c.id = uid(); CH = migrate(c); UNDO.length = 0; save(true); go("sheet"); const e = todos(CH).length; toast(e ? "Персонаж загружен — есть что исправить: " + e : "Персонаж загружен"); } catch (err) { toast("Не удалось прочитать файл: " + (err && err.message ? err.message : "повреждён")); }
      el.value = ""; }; r.readAsText(el.files[0]); return; }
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
  if (b === "level") { changeLevel(v); return; }
  const before = JSON.stringify(CH);
  setPath(CH, b, v);
  if (rerender) { normalize(CH); if (JSON.stringify(CH) !== before) pushUndo(before); }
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
  loadSettings(); if (SETTINGS.autoMode) AUTO.mode = SETTINGS.autoMode;
  const raw = document.getElementById("data").textContent.trim();
  try { DATA = JSON.parse(await gunzipB64(raw)); }
  catch (e) { $("#app").innerHTML = `<div style="padding:40px;text-align:center">Ваш браузер не поддерживает распаковку данных. Откройте страницу в свежей версии Chrome, Edge, Firefox или Safari.</div>`; return; }
  buildIndexes(); backupBeforeMigration();
  const hash = location.hash.match(/#c=([\w-]+)/);
  if (hash) { try { const c = JSON.parse(await gunzipB64(hash[1])); c.id = uid(); CH = migrate(c); save(); STEP = "sheet"; history.replaceState(null, "", location.pathname + location.search); } catch (e) { toast("Не удалось открыть ссылку"); } }
  if (!CH) { const cur = lsGet("dndgen.current"); const all = allChars(); if (cur && all[cur]) { try { CH = migrate(all[cur]); } catch (e) { CH = null; } } }
  render();
}
init();
