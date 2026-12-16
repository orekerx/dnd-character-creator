// ===== UI framework & first steps =====
let CH = null;
let STEP = "home";
let UI = { showAllFeatures: false, bgFilter: "fit", bgSearch: "", spSearch: "", spellSearch: "", spellLvl: "all", rareLang: false, shopSearch: "", sideOpen: false, featSearch: {} };
const STEPS = [
  { id: "class", title: "Класс" },
  { id: "background", title: "Предыстория" },
  { id: "species", title: "Вид" },
  { id: "abilities", title: "Характеристики" },
  { id: "features", title: "Умения и черты" },
  { id: "spells", title: "Заклинания" },
  { id: "equipment", title: "Снаряжение" },
  { id: "details", title: "Личность" },
  { id: "sheet", title: "Лист персонажа" },
];
const $ = (s, r = document) => r.querySelector(s);
// ---------- что не выбрано (пересчитывается при каждой отрисовке)
let NEEDS = [];
const needOn = k => NEEDS.some(n => n.key === k);
const needTag = k => `<span class="need-tag" data-tag="${k}"${needOn(k) ? "" : " hidden"}>нужно выбрать</span>`;
const reqAttr = (k, cls = "") => `class="req ${needOn(k) ? "need" : ""} ${cls}" data-need="${k}"`;
const needCnt = n => n.max != null ? ` <span class="n">${n.n}/${n.max}</span>` : "";
const MAIN_NEED = { class: "class", background: "bg", species: "species" };
function needBarInner(step) {
  const items = NEEDS.filter(n => n.step === step && n.key !== MAIN_NEED[step]);
  if (!items.length) return "";
  return `<div class="need-bar"><span class="lbl">${icon("info")}Нужно выбрать:</span>${items.map(n => `<span class="need-link" data-act="need" data-step="${step}" data-k="${esc(n.key)}">${esc(n.text)}${needCnt(n)}</span>`).join("")}</div>`;
}
const needBar = step => `<div data-needbar="${step}">${needBarInner(step)}</div>`;
// строка внизу шага: что ещё осталось именно здесь
function footStatus(id) {
  const items = NEEDS.filter(n => n.step === id);
  if (!items.length) return `<div class="foot-status ok" data-foot="${id}">${icon("check")}<span>На этом шаге всё выбрано</span></div>`;
  const links = items.slice(0, 4).map(n => `<a data-act="need" data-step="${id}" data-k="${esc(n.key)}">${esc(n.text)}</a>`).join(", ");
  return `<div class="foot-status need" data-foot="${id}">${icon("info")}<span>На этом шаге осталось выбрать: ${links}${items.length > 4 ? ` и ещё ${items.length - 4}` : ""}</span></div>`;
}
// быстрое обновление подсветки без полной перерисовки (пока человек печатает)
function refreshNeeds() {
  if (!CH || STEP === "home") return;
  NEEDS = todos(CH);
  const side = $(".side"); if (side) side.innerHTML = sideHtml();
  const st = $(".stepper"); if (st) { const x = st.scrollLeft; st.outerHTML = stepperHtml(); const ns = $(".stepper"); if (ns) ns.scrollLeft = x; }
  document.querySelectorAll(".req[data-need]").forEach(el => el.classList.toggle("need", needOn(el.dataset.need)));
  document.querySelectorAll(".need-tag[data-tag]").forEach(el => { el.hidden = !needOn(el.dataset.tag); });
  document.querySelectorAll("[data-needbar]").forEach(el => { el.innerHTML = needBarInner(el.dataset.needbar); });
  document.querySelectorAll("[data-foot]").forEach(el => { el.outerHTML = footStatus(el.dataset.foot); });
}
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pick = a => a[Math.floor(rnd() * a.length)];
const shuffle = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const srcBadge = s => s ? `<span class="src ${s}" title="${esc(DATA.sources[s] || s)}">${s === "PH24" ? "PHB" : s}</span>` : "";
const srcOn = s => (CH && CH.sources ? CH.sources : SETTINGS.sources).includes(s);

let SETTINGS = { sources: ["PH24"] };
function loadSettings() { try { SETTINGS = Object.assign(SETTINGS, JSON.parse(localStorage.getItem("dndgen.settings") || "{}")); } catch (e) { } }
function saveSettings() { try { localStorage.setItem("dndgen.settings", JSON.stringify(SETTINGS)); } catch (e) { } }
// ---------- хранилище: localStorage с запасным вариантом в памяти, резервной копией перед миграцией и защитой от порчи
const MEM_STORE = {}; let STORE_OK = true;
function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { STORE_OK = false; return MEM_STORE[k] ?? null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { MEM_STORE[k] = v; if (STORE_OK) { STORE_OK = false; } throw e; } }
function allChars() {
  const raw = lsGet("dndgen.chars"); if (!raw) return {};
  try { const o = JSON.parse(raw); return o && typeof o === "object" && !Array.isArray(o) ? o : {}; }
  catch (e) { // повреждённые данные не удаляем: откладываем копию и начинаем с пустого списка
    try { if (!lsGet("dndgen.corrupt")) lsSet("dndgen.corrupt", raw); } catch (e2) { }
    return {};
  }
}
// перед первым запуском новой версии — резервная копия всех персонажей (персонажи не удаляются никогда)
function backupBeforeMigration() {
  try {
    const raw = lsGet("dndgen.chars"); if (!raw) return;
    const all = allChars(); const old = Object.values(all).some(c => c && c.v !== SAVE_VERSION);
    if (old && !lsGet("dndgen.backup.v1")) lsSet("dndgen.backup.v1", raw);
  } catch (e) { }
}
let saveTimer = null; let SAVED_AT = 0;
function save(now) {
  if (!CH) return; clearTimeout(saveTimer);
  const run = () => {
    try { CH.v = SAVE_VERSION; const all = allChars(); all[CH.id] = CH; lsSet("dndgen.chars", JSON.stringify(all)); lsSet("dndgen.current", CH.id); SAVED_AT = Date.now(); }
    catch (e) { toast(STORE_OK ? "Не удалось сохранить: хранилище браузера переполнено. Сохраните персонажа файлом (кнопка «Сохранить файл»)." : "Браузер не даёт сохранять данные (приватный режим?). Персонаж хранится, пока открыта вкладка — сохраните его файлом."); }
  };
  if (now) run(); else saveTimer = setTimeout(run, 250);
}
// изменение в другой вкладке: обновляем список, а открытого персонажа не трогаем молча
window.addEventListener("storage", e => {
  if (e.key !== "dndgen.chars" || !CH) { if (e.key === "dndgen.chars" && STEP === "home") render(); return; }
  const other = allChars()[CH.id];
  if (other && other.updated > (CH.updated || 0) + 1000) toast("Этот персонаж изменён в другой вкладке. Последнее сохранение будет из той вкладки, где вы правили последней.");
  if (STEP === "home") render();
});
// ---------- отмена последнего изменения
const UNDO = [];
function pushUndo(snap) { UNDO.push(snap); if (UNDO.length > 40) UNDO.shift(); }
function undo() { if (!UNDO.length) return toast("Отменять нечего"); const prev = JSON.parse(UNDO.pop()); if (CH && prev.id !== CH.id) { UNDO.length = 0; return; } CH = prev; save(); render(); toast("Последнее изменение отменено"); }
// ---------- подтверждения в стиле сайта
function askConfirm({ title, html = "", yes = "Да", no = "Отмена", danger = false, onYes }) {
  UI.pendingYes = onYes;
  openModal(esc(title), html + `<div class="btn-row" style="margin-top:16px;justify-content:flex-end"><button class="btn ghost" data-act="closeModal">${esc(no)}</button><button class="btn ${danger ? "danger-solid" : "primary"}" data-act="confirmYes">${esc(yes)}</button></div>`);
  setTimeout(() => { const b = document.querySelector('#modal [data-act="confirmYes"]'); if (b) b.focus(); }, 0);
}
// маленькое подтверждение прямо над кнопкой
function popConfirm(anchor, { text, yes, no = "Нет", onYes }) {
  closePop();
  const p = document.createElement("div"); p.className = "pop-confirm"; p.id = "popc"; p.setAttribute("role", "alertdialog");
  p.innerHTML = `<div class="pc-t">${esc(text)}</div><div class="pc-b"><button class="btn sm danger-solid" data-act="popYes">${esc(yes)}</button><button class="btn sm ghost" data-act="popNo">${esc(no)}</button></div>`;
  document.body.appendChild(p); UI.popYes = onYes;
  const r = anchor.getBoundingClientRect(); const w = p.offsetWidth; const h = p.offsetHeight;
  let left = r.right - w; if (left < 8) left = 8; if (left + w > innerWidth - 8) left = innerWidth - 8 - w;
  let top = r.top - h - 10; const below = top < 8; if (below) top = r.bottom + 10;
  p.style.left = left + scrollX + "px"; p.style.top = top + scrollY + "px"; p.classList.toggle("below", below);
  p.style.setProperty("--ax", Math.min(w - 16, Math.max(16, r.left + r.width / 2 - left)) + "px");
  setTimeout(() => { const b = p.querySelector('[data-act="popNo"]'); if (b) b.focus(); }, 0);
}
function closePop() { const p = document.getElementById("popc"); if (p) p.remove(); UI.popYes = null; }
function toast(msg) { const t = document.createElement("div"); t.className = "toast"; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2600); }
// любое изменение персонажа: снимок для отмены → изменение → нормализация (недопустимое уходит в отложенные) → сохранение
function update(fn, opts = {}) {
  const before = JSON.stringify(CH);
  if (fn) fn(CH);
  normalize(CH);
  if (JSON.stringify(CH) !== before) { pushUndo(before); CH.updated = Date.now(); save(); }
  render(opts);
}
function go(step) { STEP = step; UI.sideOpen = false; render(); window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" }); }

// ---------- render root
function render() {
  const app = $("#app");
  const isHome = STEP === "home" || !CH;
  const sheet = STEP === "sheet";
  NEEDS = CH ? todos(CH) : [];
  app.innerHTML = `
  <header class="topbar"><div class="topbar-in">
    <a class="logo" data-act="home" title="На главную"><span class="logo-t">Свиток героя</span><span class="logo-s">${isHome ? "Создание персонажа D&amp;D 2024" : esc((STEPS.find(s => s.id === STEP) || {}).title || "")}</span></a>
    <div class="top-actions">
      ${!isHome ? `<label class="lvl-pick" title="Уровень персонажа"><span>Уровень</span><select data-bind="level">${Array.from({ length: 20 }, (_, i) => `<option value="${i + 1}" ${CH.level === i + 1 ? "selected" : ""}>${i + 1}</option>`).join("")}</select></label>` : ""}
      ${!isHome && UNDO.length ? `<button class="btn sm ghost" data-act="undo" title="Отменить последнее изменение (Ctrl+Z)" aria-label="Отменить">${icon("arrowL")} <span class="hide-m">Отменить</span></button>` : ""}
      ${!isHome ? `<button class="btn sm ghost hide-m" data-act="sources">${icon("book")} Книги</button>` : ""}
      ${!isHome ? `<button class="btn sm" data-act="go" data-step="sheet">${icon("scroll")} <span class="hide-m">Лист</span></button>` : ""}
    </div>
  </div>
  ${!isHome ? stepperHtml() : ""}
  </header>
  <div class="wrap ${isHome ? "full" : ""}">
    <main class="main">${isHome ? viewHome() : viewStep()}</main>
    ${isHome ? "" : `<aside class="side ${UI.sideOpen ? "open" : ""}">${sideHtml()}</aside>`}
  </div>`;
  const st = app.querySelector(".stepper"), act = st && st.querySelector(".step.active");
  if (act && st.scrollWidth > st.clientWidth) st.scrollLeft = act.offsetLeft - (st.clientWidth - act.offsetWidth) / 2;
}
// шаг «Заклинания» показывается только тем, кому есть что выбирать
const visibleSteps = () => STEPS.filter(s => s.id !== "spells" || STEP === "spells" || (CH && needsSpellStep(CH)));
function stepperHtml() {
  const vis = CH.visited || []; const list = visibleSteps();
  // шаги, которые вы уже прошли (были на них или ушли дальше), подсвечиваются, если там что-то не выбрано
  const furthest = Math.max(list.findIndex(s => s.id === STEP), ...vis.map(id => list.findIndex(s => s.id === id)));
  return `<nav class="stepper">${list.map((s, i) => {
    const items = NEEDS.filter(t => t.step === s.id); const cnt = items.length;
    const visited = vis.includes(s.id); const passed = visited || i < furthest; const cur = s.id === STEP;
    const cls = cur ? "active" : cnt ? (passed ? "warn" : "") : (passed || s.id === "sheet" ? "done" : "");
    const tip = cnt ? "Не выбрано: " + items.map(t => t.text + (t.max != null ? " " + t.n + "/" + t.max : "")).join(", ") : "";
    return `<div class="step ${cls}" data-act="go" data-step="${s.id}"${tip ? ` title="${esc(tip)}"` : ""}><span class="n">${cnt || !(passed || cur) ? i + 1 : icon("check")}</span>${s.title}${cnt && (passed || cur) ? `<span class="cnt-b">${cnt}</span>` : ""}</div>`;
  }).join("")}</nav>`;
}
function needsSpellStep(ch) {
  if (castInfo(ch)) return true;
  const c = IDX.cls[ch.classId]; if (c && c.meta.style && c.meta.style.alt && ch.style === c.meta.style.alt.id && ch.level >= c.meta.style.level) return true;
  return false;
}
function viewStep() {
  if (!CH.visited) CH.visited = [];
  if (!CH.visited.includes(STEP)) { CH.visited.push(STEP); save(); }
  const map = { class: viewClass, background: viewBackground, species: viewSpecies, abilities: viewAbilities, features: viewFeatures, spells: viewSpells, equipment: viewEquipment, details: viewDetails, sheet: viewSheet };
  return (map[STEP] || viewClass)();
}
function stepHead(id, title, sub) {
  const list = visibleSteps(); const i = list.findIndex(s => s.id === id);
  return `<div class="step-head"><div><div class="step-num">Шаг ${i + 1} из ${list.length}</div><h2>${title}</h2>${sub ? `<div class="sub">${sub}</div>` : ""}</div></div>${needBar(id)}`;
}
function navFoot(id, extra = "") {
  const vis = visibleSteps();
  const i = vis.findIndex(s => s.id === id);
  const prev = vis[i - 1], next = vis[i + 1];
  return `<div class="nav-foot">${footStatus(id)}
    ${prev ? `<button class="btn" data-act="go" data-step="${prev.id}">${icon("arrowL")} ${prev.title}</button>` : `<button class="btn ghost" data-act="home">${icon("arrowL")} На главную</button>`}
    <div class="btn-row">${extra}
    ${next ? `<button class="btn primary" data-act="go" data-step="${next.id}">${next.title} ${icon("arrowR")}</button>` : ""}</div>
  </div>`;
}
function autoBtn(step, label = "Выбрать за меня") { return `<button class="btn ghost" data-act="auto" data-step="${step}" title="Заполнить невыбранное на этом шаге рекомендуемыми вариантами">${icon("wand")} ${label}</button>`; }

// ---------- sidebar
function sideHtml() {
  const d = derive(CH); const c = d.cls; const td = NEEDS;
  const groups = STEPS.map(s => ({ s, items: td.filter(t => t.step === s.id) })).filter(g => g.items.length);
  const sub = [c ? c.name + (d.sub ? " (" + d.sub.name + ")" : "") : null, d.sp ? d.sp.name : null, d.bg ? d.bg.name : null].filter(Boolean).join(" · ");
  const av = CH.details.portrait ? `style="background-image:url('${CH.details.portrait}')"` : "";
  const initial = CH.details.portrait ? "" : esc((CH.name || (c ? c.name : "?"))[0] || "?");
  return `<div class="sum">
    <div class="mob-bar" data-act="side">${icon("user")} ${esc(CH.name || "Ваш персонаж")} · ${td.length ? `осталось ${td.length}` : "заполнен"} <span class="chev">${icon("chevU")}</span></div>
    <div class="sum-head"><div class="avatar" ${av}>${initial}</div><div><div class="sum-name">${esc(CH.name || "Безымянный герой")}</div><div class="sum-sub">${sub || "Начните с выбора класса"}</div><div class="sum-sub muted">${CH.level}-й уровень</div></div></div>
    <div class="sum-stats">
      <div><div class="v">${c ? d.ac : "—"}</div><div class="l">КЗ</div></div>
      <div><div class="v">${d.hp || "—"}</div><div class="l">Хиты</div></div>
      <div><div class="v">${d.S.dex != null ? fmt(d.init) : "—"}</div><div class="l">Иниц.</div></div>
      <div><div class="v">${d.speed}</div><div class="l">Скор.</div></div>
    </div>
    <div class="sum-ab">${ABILITIES.map(a => `<div><div class="l">${a.short}</div><div class="v">${d.S[a.id] == null ? "—" : fmt(d.M[a.id])}</div><div class="s">${d.S[a.id] ?? ""}</div></div>`).join("")}</div>
    <div class="sum-todo"><h4>${td.length ? `Осталось выбрать <span class="todo-total">${td.length}</span>` : "Проверка"}</h4>
      ${td.length ? groups.map(g => `<div class="todo-g ${g.s.id === STEP ? "cur" : ""}"><div class="todo-st" data-act="go" data-step="${g.s.id}">${g.s.title}</div>${g.items.map(t => `<div class="todo" data-act="need" data-step="${t.step}" data-k="${esc(t.key)}"><span>${esc(t.text)}</span>${t.max != null ? `<span class="todo-n">${t.n}/${t.max}</span>` : ""}</div>`).join("")}</div>`).join("") : `<div class="todo-ok">${icon("check")} Персонаж заполнен корректно</div>${(() => { const a = automationStatus(derive(CH)); const n = a ? a.manual.length : 0, w = n % 10 === 1 && n % 100 !== 11 ? "умение" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? "умения" : "умений"; return a && !a.full ? `<div class="small muted" style="margin-top:4px">Автоматизация частичная${n ? ": " + n + " " + w + " вручную" : " (не сверено с первоисточником)"} — подробности на листе</div>` : ""; })()}`}
    </div>
    <div class="sum-foot">
      ${td.length ? `<button class="btn sm" data-act="autoall" title="Заполнить всё, что не выбрано">${icon("wand")} Доделать за меня</button>` : ""}
      <button class="btn sm primary" data-act="go" data-step="sheet">${icon("scroll")} Лист</button>
    </div>
  </div>`;
}

// ---------- HOME
function viewHome() {
  const all = Object.values(allChars()).sort((a, b) => b.updated - a.updated);
  return `
  <section class="hero">
    <div class="step-num">Правила D&amp;D редакции 2024 · данные dnd.su</div>
    <h1>Создайте своего героя <em>без Мастера</em> — шаг за шагом</h1>
    <p>Выбирайте класс, предысторию и вид, распределяйте характеристики, подбирайте заклинания и снаряжение. Всё считается автоматически, а подсказки объяснят каждое решение. В конце — красивый лист персонажа для печати.</p>
    <div class="btn-row" style="margin-top:18px">
      <button class="btn primary lg" data-act="new">${icon("feather")} Создать персонажа</button>
      <button class="btn lg" data-act="random">${icon("dice")} Случайный герой</button>
      ${all[0] ? `<button class="btn lg ghost" data-act="open" data-id="${all[0].id}">${icon("arrowR")} Продолжить: ${esc(all[0].name || "без имени")}</button>` : ""}
    </div>
    <div class="fgrid home-opts" style="max-width:600px;margin-top:22px">
      <div style="grid-column:1/-1"><label class="f">Как подбирать «Случайного героя» и «Доделать автоматически»</label><div class="seg" role="radiogroup">${[["beginner", "Для новичка", "понятные и надёжные варианты"], ["optimized", "Оптимизированный", "сильнее по числам"], ["random", "Случайный", "любые допустимые варианты"]].map(([v, n, h]) => `<button class="seg-b ${AUTO.mode === v ? "on" : ""}" role="radio" aria-checked="${AUTO.mode === v}" data-act="automode" data-v="${v}" title="${h}">${n}</button>`).join("")}</div></div>
      <div><label class="f">Уровень нового персонажа</label><select class="inp" data-bind="homeLevel">${Array.from({ length: 20 }, (_, i) => `<option value="${i + 1}" ${(SETTINGS.level || 1) === i + 1 ? "selected" : ""}>${i + 1}-й уровень${i === 0 ? " — для новичков" : ""}</option>`).join("")}</select></div>
      <div><label class="f">Книги</label><button class="btn" style="width:100%" data-act="sources">${icon("book")} ${SETTINGS.sources.length === 1 ? "Только Книга игрока" : SETTINGS.sources.length + (SETTINGS.sources.length < 5 ? " книги" : " книг")}</button></div>
    </div>
  </section>
  <div class="home-grid">
    <div class="panel"><div class="how"><div class="n">1</div><div><h4>Класс и происхождение</h4><div class="muted">13 классов, ${DATA.backgrounds.length} предысторий и ${DATA.species.length} видов с полным описанием умений и особенностей.</div></div></div></div>
    <div class="panel"><div class="how"><div class="n">2</div><div><h4>Характеристики и умения</h4><div class="muted">Стандартный набор, покупка очков или броски 4к6. Навыки, черты, ${DATA.spells.length} заклинаний.</div></div></div></div>
    <div class="panel"><div class="how"><div class="n">3</div><div><h4>Готовый лист</h4><div class="muted">КЗ, хиты, атаки, спасброски и ячейки заклинаний считаются сами. Печать в PDF и сохранение.</div></div></div></div>
  </div>
  <div class="panel" style="margin-top:18px">
    <div class="section-t" style="margin-top:0"><h3>Мои персонажи</h3><div class="cnt btn-row"><label class="btn sm">${icon("upload")} Импорт JSON<input type="file" accept=".json,application/json" data-act="import" hidden></label></div></div>
    ${all.length ? all.map(ch => { const c = IDX.cls[ch.classId]; const s = IDX.sp[ch.speciesId]; return `<div class="saved"><div class="avatar" ${ch.details && ch.details.portrait ? `style="background-image:url('${ch.details.portrait}')"` : ""}>${ch.details && ch.details.portrait ? "" : esc((ch.name || "?")[0])}</div><div class="t"><b>${esc(ch.name || "Без имени")}</b><span class="muted small">${[c && c.name, s && s.name, ch.level + "-й уровень"].filter(Boolean).join(" · ")} · изменён ${new Date(ch.updated).toLocaleDateString("ru-RU")}</span></div><button class="btn sm" data-act="open" data-id="${ch.id}">Открыть</button><button class="btn sm ghost" data-act="opensheet" data-id="${ch.id}" title="Лист персонажа">${icon("scroll")}</button><button class="btn sm ghost danger" data-act="del" data-id="${ch.id}" title="Удалить">${icon("trash")}</button></div>`; }).join("") : `<div class="muted">Здесь появятся созданные вами персонажи. Они хранятся только в этом браузере.</div>`}
  </div>
  <div class="tiny home-foot">Тексты правил, умений, черт и заклинаний — с сайта <a href="https://next.dnd.su" target="_blank" rel="noopener">next.dnd.su</a> (перевод D&amp;D 2024). Dungeons &amp; Dragons — торговая марка Wizards of the Coast. Неофициальный фанатский инструмент.</div>`;
}

// ---------- CLASS
function diffDots(d) { const n = { "Низкая": 1, "Средняя": 2, "Высокая": 3 }[d] || 2; return `<span class="diff" title="Сложность: ${d}">${[1, 2, 3].map(i => `<i class="${i <= n ? "on" : ""}"></i>`).join("")}</span>`; }
function classIcon(c, size = 48) { return `<div class="cls-ico" style="width:${size}px;height:${size}px">${icon(c.id)}</div>`; }
function shade(hex, p) { const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255; const f = v => Math.max(0, Math.min(255, Math.round(v + v * p / 100))); return "#" + [f(r), f(g), f(b)].map(x => x.toString(16).padStart(2, "0")).join(""); }
function viewClass() {
  const sel = IDX.cls[CH.classId];
  const cards = CLASS_ORDER.map(id => IDX.cls[id]).filter(Boolean).map(c => {
    const m = c.meta; const avail = srcOn(c.source);
    return `<div class="card cls-card ${CH.classId === c.id ? "sel" : ""} ${avail ? "" : "dis"}" data-act="${avail ? "setClass" : "needSrc"}" data-id="${c.id}" data-src="${c.source}">
      ${classIcon(c)}<h4>${c.name}</h4><div class="en">${c.en}</div>
      <p>${esc(m.theme)} · ${c.primary.map(a => AB[a].name).join(c.id === "fighter" ? " или " : " и ")}</p>
      <div class="cls-meta">${diffDots(m.difficulty)} <span class="badge">к${c.hd}</span>${c.source !== "PH24" ? srcBadge(c.source) : ""}</div></div>`;
  }).join("");
  return `<div class="panel">
    ${stepHead("class", "Выберите класс", "Класс — главное решение: он определяет, как ваш герой сражается, какой магией владеет и какую роль играет в группе.")}
    <div class="hint gold">${icon("info")}<div>Впервые играете? Начните с класса <b>низкой сложности</b>: <b>Воин</b> или <b>Плут</b>. Классическая группа — Воин, Волшебник, Жрец и Плут, но можно играть любым сочетанием. Точки на карточках показывают сложность освоения.</div></div>
    <div ${reqAttr("class")}><div class="grid g-cards">${cards}</div></div>
    ${sel ? classDetail(sel) : ""}
    ${navFoot("class")}
  </div>`;
}
function classDetail(c) {
  const m = c.meta; const L = CH.level;
  const T = k => c.traits[k] || "";
  const rows = [["Основная характеристика", T("Основная характеристика")], ["Кость хитов", T("Кость хитов")], ["Хиты за уровень", T("Хиты за уровень")], ["Спасброски", T("Владение спасбросками")], ["Навыки", T("Владение навыками")], ["Оружие", T("Владение оружием")], ["Доспехи", T("Тренированность с доспехами")], ["Инструменты", T("Владение инструментами")]].filter(r => r[1]);
  const subs = c.subclasses.filter(s => srcOn(s.source));
  const sub = c.subclasses.find(s => s.id === CH.subclassId);
  const feats = c.features.filter(f => UI.showAllFeatures || f.level <= Math.max(L, 1));
  return `<div class="detail">
    <div class="detail-head">${classIcon(c, 64)}<div><h2 style="margin:0">${c.name} <span class="muted small" style="font-family:var(--ff)">${c.en}</span></h2><div class="muted">${esc(c.tagline)}</div></div></div>
    <p style="font-size:1.05rem">${esc(m.blurb || "")}</p>
    <div class="kv">${rows.map(r => `<div class="k">${r[0]}</div><div class="v rich">${r[1]}</div>`).join("")}</div>
    <div ${reqAttr("subclass")}><div class="section-t"><h3>Подкласс</h3>${needTag("subclass")}<span class="cnt muted small">выбирается на ${c.subLevel}-м уровне</span></div>
    ${L < c.subLevel ? `<div class="hint">${icon("info")}<div>На ${L}-м уровне подкласс ещё не выбирается — он открывается на <b>${c.subLevel}-м уровне</b>. Ниже можно заранее посмотреть варианты, а выбрать — когда повысите уровень (переключатель уровня наверху).</div></div>` : ""}
    <div class="grid g-cards-sm">${subs.map(s => `<div class="card ${CH.subclassId === s.id ? "sel" : ""}" data-act="setSub" data-id="${s.id}"><h4 style="font-size:1.1rem;padding-right:24px">${s.name}</h4><div>${srcBadge(s.source)}</div><p class="small">${esc(subTagline(s))}</p></div>`).join("")}</div></div>
    ${sub ? `<div class="panel" style="margin-top:12px;background:var(--card2)"><h3>${sub.name} ${srcBadge(sub.source)}</h3><div class="rich">${sub.desc}</div>${sub.features.map(f => featDetails(f, f.level <= L)).join("")}</div>` : ""}
    <div class="section-t"><h3>Умения класса</h3><div class="cnt btn-row"><button class="btn sm ghost" data-act="toggleAllFeat">${UI.showAllFeatures ? "Только до " + L + "-го уровня" : "Показать все уровни 1–20"}</button></div></div>
    ${feats.map(f => featDetails(f, false, f.subclassPlace)).join("")}
    <details class="feat"><summary>Таблица умений класса</summary><div class="body rich">${classTableHtml(c)}</div></details>
  </div>`;
}
function subTagline(s) { const m = (s.desc || "").match(/<i>([\s\S]*?)<\/i>/); if (m) return stripTags(m[1]); const t = stripTags(s.desc); return t.split(/(?<=[.!?])\s/)[0] || ""; }
function featDetails(f, open = false, muted = false) {
  return `<details class="feat" ${open ? "open" : ""}><summary><span class="lv">${f.level} ур.</span><span ${muted ? 'class="muted"' : ""}>${esc(f.title)}</span></summary><div class="body rich">${f.html}</div></details>`;
}
function classTableHtml(c) {
  if (!c.table) return "";
  return `<table><tr>${c.table.cols.map(n => `<td>${esc(n.replace("Ячейки заклинаний на уровень заклинаний ", "Яч. "))}</td>`).join("")}</tr>${c.table.rows.map((r, i) => `<tr${i + 1 === CH.level ? ' class="cur"' : ""}>${r.map((v, j) => `<td>${j === c.col["Классовые умения"] ? esc(c.features.filter(f => f.level === i + 1).map(f => f.title).join(", ")) : esc(v)}</td>`).join("")}</tr>`).join("")}</table>`;
}

// ---------- BACKGROUND
function viewBackground() {
  const c = IDX.cls[CH.classId]; const prim = c ? c.primary : [];
  let list = DATA.backgrounds.filter(b => srcOn(b.source));
  const q = UI.bgSearch.trim().toLowerCase();
  if (q) list = list.filter(b => (b.name + " " + b.en + " " + b.feat.name).toLowerCase().includes(q));
  const fits = b => prim.some(a => b.abilities.includes(a));
  if (UI.bgFilter === "fit" && c) list = list.filter(fits);
  const sel = IDX.bg[CH.bgId];
  return `<div class="panel">
    ${stepHead("background", "Выберите предысторию", "Предыстория — чем ваш герой занимался до приключений. Она даёт увеличение трёх характеристик, черту происхождения, два навыка, инструмент и стартовое снаряжение.")}
    <div class="hint gold">${icon("info")}<div>${c ? `Совет: возьмите предысторию, которая увеличивает основную характеристику вашего класса — <b>${prim.map(a => AB[a].name).join(" или ")}</b>. Такие помечены значком «подходит».` : "Сначала лучше выбрать класс — тогда мы подсветим подходящие предыстории."}</div></div>
    <div class="btn-row" style="margin-bottom:12px">
      <div class="search" style="flex:1;min-width:200px">${icon("sparkle")}<input class="inp" placeholder="Поиск предыстории…" value="${esc(UI.bgSearch)}" data-bind="ui.bgSearch"></div>
      ${c ? `<div class="tabs" style="margin:0"><div class="tab ${UI.bgFilter === "fit" ? "on" : ""}" data-act="ui" data-k="bgFilter" data-v="fit">Подходящие классу</div><div class="tab ${UI.bgFilter === "all" ? "on" : ""}" data-act="ui" data-k="bgFilter" data-v="all">Все</div></div>` : ""}
    </div>
    <div ${reqAttr("bg")}><div class="grid g-cards">${list.map(b => `<div class="card ${CH.bgId === b.id ? "sel" : ""}" data-act="setBg" data-id="${b.id}">
      <h4 style="padding-right:24px">${b.name}</h4><div class="en">${b.en} ${b.source !== "PH24" ? srcBadge(b.source) : ""}</div>
      <div class="chips" style="gap:4px;margin-top:8px">${b.abilities.map(a => `<span class="badge ${prim.includes(a) ? "gold" : ""}">${AB[a].short}</span>`).join("")}${c && fits(b) ? `<span class="badge green">подходит</span>` : ""}</div>
      <p class="small"><b>Черта:</b> ${esc(b.feat.name)}<br><b>Навыки:</b> ${b.skills.map(s => SKILLS[s].name).join(", ")}</p></div>`).join("") || `<div class="muted">Ничего не найдено.</div>`}</div></div>
    ${sel ? bgDetail(sel) : ""}
    ${navFoot("background", autoBtn("background"))}
  </div>`;
}
function bgDetail(b) {
  const f = IDX.feat[b.feat.id || CH.bgFeat];
  return `<div class="detail">
    <h2>${b.name} <span class="muted small" style="font-family:var(--ff)">${b.en}</span> ${srcBadge(b.source)}</h2>
    <div class="rich">${b.desc}</div>
    <div class="kv">
      <div class="k">Характеристики</div><div class="v">${b.abilities.map(a => AB[a].name).join(", ")} <span class="muted small">— распределите +2/+1 или +1/+1/+1 на шаге «Характеристики»</span></div>
      <div class="k">Черта ${needTag("bgFeat")}</div><div class="v rich">${b.feat.html}${b.featCat ? `<div ${reqAttr("bgFeat")} style="margin-top:6px"><select class="inp" data-bind="bgFeat"><option value="">— выберите черту —</option>${DATA.feats.filter(f => f.cat === b.featCat && srcOn(f.source)).map(f => `<option value="${f.id}" ${+CH.bgFeat === f.id ? "selected" : ""}>${esc(f.name)}${f.name === b.featRec ? " (рекомендуется)" : ""}</option>`).join("")}</select></div>` : ""}</div>
      <div class="k">Навыки</div><div class="v">${b.skills.map(s => SKILLS[s].name).join(" и ")}</div>
      <div class="k">Инструменты ${b.toolChoice ? needTag("bgTool") : ""}</div><div class="v rich">${b.tools.html}${b.toolChoice ? `<div ${reqAttr("bgTool")} style="margin-top:6px">${toolSelect("bgTool", CH.bgTool, toolOptions(b.toolChoice.from))}</div>` : ""}</div>
      <div class="k">Снаряжение</div><div class="v rich">${b.equipmentHtml} <span class="muted small">(выбор — на шаге «Снаряжение»)</span></div>
    </div>
    ${f ? `<details class="feat" open><summary>${icon("star")} Черта «${esc(f.name)}» <span class="tag badge">${esc(f.catName || "")}</span></summary><div class="body rich">${f.html}</div></details>` : ""}
  </div>`;
}
function toolSelect(bind, val, opts) { return `<select class="inp" data-bind="${bind}"><option value="">— выберите —</option>${opts.map(o => `<option ${o === val ? "selected" : ""}>${esc(o)}</option>`).join("")}</select>`; }

// ---------- SPECIES
function viewSpecies() {
  let list = DATA.species.filter(s => srcOn(s.source));
  const sel = IDX.sp[CH.speciesId];
  return `<div class="panel">
    ${stepHead("species", "Выберите вид", "Вид (раньше «раса») определяет размер, скорость и врождённые особенности: тёмное зрение, сопротивления, врождённую магию. В редакции 2024 года вид <b>не влияет</b> на характеристики — их даёт предыстория.")}
    <div ${reqAttr("species")}><div class="grid g-cards-sm">${list.map(s => `<div class="card ${CH.speciesId === s.id ? "sel" : ""}" data-act="setSpecies" data-id="${s.id}">
      <h4 style="padding-right:24px">${s.name}</h4><div class="en">${s.en} ${s.source !== "PH24" ? srcBadge(s.source) : ""}</div>
      <p class="small">${s.sizes.map(z => SIZE_NAMES[z]).join(" / ")} · ${s.speed} фт.${s.variants.length ? ` · ${s.variants.filter(v => srcOn(v.source)).length} разн.` : ""}</p></div>`).join("")}</div></div>
    ${sel ? speciesDetail(sel) : ""}
    ${languagesBlock()}
    ${navFoot("species", autoBtn("species"))}
  </div>`;
}
function speciesDetail(s) {
  const specs = speciesChoiceSpecs(s, CH.sp.variant);
  const traits = parseTraits(speciesTraitsHtml(s, CH.sp.variant));
  const choiceHtml = specs.map(sp => {
    let inner = "";
    if (sp.type === "variant") inner = `<div class="grid g-cards-sm">${s.variants.filter(v => srcOn(v.source)).map(v => `<div class="card ${CH.sp.variant === v.id ? "sel" : ""}" data-act="spSet" data-k="variant" data-v="${v.id}"><h4 style="font-size:1.1rem;padding-right:24px">${v.name}</h4>${v.source !== "PH24" ? srcBadge(v.source) : ""}<p class="small">${esc(variantHint(v))}</p></div>`).join("")}</div>`;
    else if (sp.type === "size") inner = chipsHtml(s.sizes.map(z => ({ id: z, name: SIZE_NAMES[z] })), CH.sp.size, "spSet", "size");
    else if (sp.type === "ability") inner = chipsHtml(sp.options.map(a => ({ id: a, name: AB[a].name })), CH.sp.spAbility, "spSet", "spAbility");
    else if (sp.type === "skill") { const profs = skillProfsExcept(CH, sp.key); inner = chipsHtml(sp.options.map(k => ({ id: k, name: SKILLS[k].name, dis: profs[k] && CH.sp[sp.key] !== k, sub: profs[k] ? "уже есть" : "" })), CH.sp[sp.key], "spSet", sp.key); }
    else if (sp.type === "tool") inner = toolSelect("sp.tool", CH.sp.tool, ALL_TOOLS);
    else if (sp.type === "list") inner = chipsHtml(sp.options.map(o => ({ id: o.id, name: o.name, sub: o.hint })), CH.sp[sp.key], "spSet", sp.key);
    else if (sp.type === "originFeat") { const opts = DATA.feats.filter(f => f.cat === "origin" && srcOn(f.source)); inner = `<select class="inp" data-bind="sp.originFeat"><option value="">— выберите черту —</option>${opts.map(f => `<option value="${f.id}" ${+CH.sp.originFeat === f.id ? "selected" : ""}>${esc(f.name)}${f.en === "Skilled" ? " (рекомендуется)" : ""}</option>`).join("")}</select>${CH.sp.originFeat && IDX.feat[CH.sp.originFeat] ? `<div class="muted small" style="margin-top:6px">Детали черты настраиваются на шаге «Умения и черты».</div>` : ""}`; }
    return `<div ${reqAttr("sp:" + sp.key)} style="margin:12px 0"><label class="f">${esc(sp.label)} ${sp.oneOf ? '<span class="small muted">— только одно: навык или инструмент</span> ' : ""}${needTag("sp:" + sp.key)}</label>${inner}</div>`;
  }).join("");
  return `<div class="detail">
    <h2>${s.name} <span class="muted small" style="font-family:var(--ff)">${s.en}</span> ${srcBadge(s.source)}</h2>
    <div class="kv"><div class="k">Тип существа</div><div class="v">${esc(s.type)}</div><div class="k">Размер</div><div class="v">${esc(s.sizeText)}</div><div class="k">Скорость</div><div class="v">${speciesSpeed(s, CH.sp.variant)} футов</div></div>
    ${choiceHtml}
    ${traits.length ? `<div class="section-t"><h3>Особенности вида</h3></div>${traits.map(t => `<details class="feat" open><summary>${esc(t.name || "Особенность")}</summary><div class="body rich">${t.html}</div></details>`).join("")}` : (s.variants.length ? `<div class="hint">${icon("info")}<div>Выберите разновидность выше, чтобы увидеть особенности.</div></div>` : "")}
    ${s.loreHtml ? `<details class="feat"><summary>О виде: история и облик</summary><div class="body rich">${s.loreHtml}</div></details>` : ""}
  </div>`;
}
function variantHint(v) { const t = parseTraits(v.html).find(x => /род|наследие|Наследие|Род/i.test(x.name)); const txt = stripTags(t ? t.html : v.html); return txt.slice(0, 110) + (txt.length > 110 ? "…" : ""); }
function chipsHtml(opts, val, act, key, multi = false) {
  return `<div class="chips">${opts.map(o => { const on = multi ? (val || []).includes(o.id) : val === o.id; return `<span class="chip ${on ? "on" : ""} ${o.dis ? "dis" : ""} ${o.fixed ? "fixed" : ""}" data-act="${o.dis || o.fixed ? "" : act}" data-k="${esc(key)}" data-v="${esc(o.id)}">${esc(o.name)}${o.sub ? ` <span class="sub">${esc(o.sub)}</span>` : ""}</span>`; }).join("")}</div>`;
}
function skillProfsExcept(ch, key) { const tmp = JSON.parse(JSON.stringify(ch)); if (key.startsWith("skill_")) delete tmp.sp[key]; return skillProfs(tmp).prof; }
function languagesBlock() {
  const chosen = CH.languages.filter(Boolean);
  const opts = [...LANG_COMMON, ...(UI.rareLang ? LANG_RARE : [])];
  return `<div ${reqAttr("languages")}><div class="section-t"><h3>Языки</h3><span class="cnt counter ${chosen.length === 2 ? "ok" : chosen.length > 2 ? "over" : "need"}">${chosen.length}/2</span></div>
    <div class="hint">${icon("info")}<div>Ваш персонаж знает <b>Общий</b> язык и ещё <b>два</b> языка из таблицы «Обычные языки». Редкие языки — только с разрешения Мастера.</div></div>
    <div class="chips"><span class="chip fixed">Общий</span>${opts.map(l => `<span class="chip ${chosen.includes(l) ? "on" : ""}" data-act="lang" data-v="${esc(l)}">${esc(l)}${LANG_RARE.includes(l) ? ' <span class="sub">редкий</span>' : ""}</span>`).join("")}</div>
    <div style="margin-top:8px"><button class="btn sm ghost" data-act="ui" data-k="rareLang" data-v="${UI.rareLang ? "" : "1"}">${UI.rareLang ? "Скрыть редкие языки" : "Показать редкие языки"}</button></div></div>`;
}

// ---------- ABILITIES
function viewAbilities() {
  const c = IDX.cls[CH.classId]; const prim = c ? c.primary : []; const ab = abilityScores(CH); const bg = IDX.bg[CH.bgId];
  const method = CH.abilityMethod;
  const tabs = [["standard", "Стандартный набор"], ["pointbuy", "Распределение очков"], ["roll", "Броски кубиков"]];
  let pool = method === "standard" ? STANDARD_ARRAY : CH.rolls.map(r => r.total);
  const used = {}; Object.values(CH.base).forEach(v => { if (v != null) used[v] = (used[v] || 0) + 1; });
  const poolCount = {}; pool.forEach(v => poolCount[v] = (poolCount[v] || 0) + 1);
  const tiles = ABILITIES.map(a => {
    const fin = ab.scores[a.id]; const base = ab.base[a.id];
    let ctrl = "";
    if (method === "pointbuy") {
      const v = CH.pointBuy[a.id];
      ctrl = `<div class="pb-ctrl"><button data-act="pb" data-k="${a.id}" data-v="-1">−</button><b style="min-width:26px">${v}</b><button data-act="pb" data-k="${a.id}" data-v="1">+</button></div><div class="pb-ctrl"><span class="cost">стоимость ${POINT_COST[v]}</span></div>`;
    } else if (pool.length) {
      const opts = [...new Set(pool)].sort((x, y) => y - x);
      ctrl = `<select class="inp" data-bind="base.${a.id}"><option value="">—</option>${opts.map(v => { const free = (poolCount[v] || 0) - (used[v] || 0) + (base === v ? 1 : 0); return `<option value="${v}" ${base === v ? "selected" : ""} ${free <= 0 ? "disabled" : ""}>${v}</option>`; }).join("")}</select>`;
    }
    return `<div class="ab-tile ${prim.includes(a.id) ? "primary" : ""} ${base == null && method !== "pointbuy" ? "empty" : ""}">${prim.includes(a.id) ? `<span class="star" title="Основная характеристика класса">${icon("star")}</span>` : ""}
      <div class="nm">${a.name}</div><div class="sh">${a.short}</div>
      <div class="score">${fin ?? "—"}</div><div class="md">${fin != null ? fmt(mod(fin)) : "—"}</div>
      <div class="bon">${ab.bonus[a.id] ? `база ${base ?? "—"} ${fmt(ab.bonus[a.id])}` : "&nbsp;"}</div>${ctrl}</div>`;
  }).join("");
  const spent = pointsSpent(CH.pointBuy);
  let methodBody = "";
  if (method === "standard") methodBody = `<div class="hint">${icon("info")}<div>Распределите числа <b>15, 14, 13, 12, 10, 8</b> между характеристиками — каждое по одному разу. Самые высокие значения отдайте основным характеристикам класса (отмечены звездой).</div></div>`;
  if (method === "pointbuy") methodBody = `<div class="hint">${icon("info")}<div>У вас <b>27 очков</b>. Все характеристики начинаются с 8; значение 14 стоит 7 очков, 15 — 9 очков. Максимум до бонусов — 15.</div></div><div style="margin-bottom:10px"><span class="counter ${spent === 27 ? "ok" : spent > 27 ? "over" : ""}">Потрачено ${spent} из 27 · осталось ${27 - spent}</span></div>`;
  if (method === "roll") methodBody = `<div class="hint">${icon("info")}<div>Бросьте <b>4к6</b> шесть раз: в каждом броске отбрасывается наименьший кубик. Затем распределите результаты. Перебрасывать без разрешения Мастера не принято.</div></div>
    <div class="btn-row"><button class="btn primary" data-act="roll">${icon("dice")} ${CH.rolls.length ? "Бросить заново" : "Бросить 4к6 × 6"}</button>${CH.rolls.length ? `<span class="muted small">Сумма: ${CH.rolls.reduce((s, r) => s + r.total, 0)}</span>` : ""}</div>
    ${CH.rolls.length ? `<div class="dice-row">${CH.rolls.map((r, i) => `<div class="die ${UI.justRolled ? "anim" : ""}" style="animation-delay:${i * 70}ms">${r.total}<small>${r.dice.map((d, j) => j === r.drop ? `<s>${d}</s>` : d).join(" ")}</small></div>`).join("")}</div>` : ""}`;
  UI.justRolled = false;
  const bgBlock = bg ? `<div ${reqAttr("bgBonus")}><div class="section-t"><h3>Бонусы предыстории «${bg.name}»</h3>${needTag("bgBonus")}</div>
    <div class="tabs"><div class="tab ${CH.bgMode === "21" ? "on" : ""}" data-act="bgMode" data-v="21">+2 и +1</div><div class="tab ${CH.bgMode === "111" ? "on" : ""}" data-act="bgMode" data-v="111">+1 / +1 / +1</div></div>
    ${CH.bgMode === "21" ? `<div class="g-2 grid"><div><label class="f">+2 к характеристике</label>${chipsHtml(bg.abilities.map(a => ({ id: a, name: AB[a].name, sub: prim.includes(a) ? "основная" : "" })), CH.bgPlus2, "bgPlus", "2")}</div><div><label class="f">+1 к другой характеристике</label>${chipsHtml(bg.abilities.map(a => ({ id: a, name: AB[a].name, dis: a === CH.bgPlus2 })), CH.bgPlus1, "bgPlus", "1")}</div></div>` : `<div class="muted">Каждая из характеристик ${bg.abilities.map(a => AB[a].name).join(", ")} увеличивается на 1.</div>`}
    <div class="muted small" style="margin-top:6px">Никакое увеличение не может поднять значение выше 20.</div></div>`
    : `<div class="hint gold">${icon("info")}<div>Выберите предысторию — она даст +2/+1 к характеристикам.</div></div>`;
  const desc = descriptorHint(ab.scores);
  return `<div class="panel">
    ${stepHead("abilities", "Определите характеристики", "Шесть характеристик описывают способности героя. Модификатор (число под значением) прибавляется к броскам кубика.")}
    <div class="tabs">${tabs.map(t => `<div class="tab ${method === t[0] ? "on" : ""}" data-act="method" data-v="${t[0]}">${t[1]}</div>`).join("")}</div>
    ${methodBody}
    <div ${reqAttr("scores")}><div class="ab-grid">${tiles}</div></div>
    <div class="btn-row" style="margin-top:12px">${c ? `<button class="btn sm" data-act="recArray">${icon("wand")} Рекомендуемое распределение для класса «${c.name}»</button>` : ""}<button class="btn sm ghost" data-act="clearAb">Сбросить</button></div>
    ${bgBlock}
    ${desc ? `<div class="section-t"><h3>Что это говорит о герое</h3></div><div class="rich">${desc}</div>` : ""}
    <details class="feat"><summary>Что означает каждая характеристика</summary><div class="body">${ABILITIES.map(a => `<p><b>${a.name}.</b> <span class="muted">${a.desc}</span></p>`).join("")}</div></details>
    ${navFoot("abilities", autoBtn("abilities"))}
  </div>`;
}
function descriptorHint(S) {
  const vals = ABILITIES.filter(a => S[a.id] != null).map(a => ({ a: a.id, v: S[a.id] }));
  if (vals.length < 6) return "";
  vals.sort((x, y) => y.v - x.v);
  const hi = vals.slice(0, 2).filter(x => x.v >= 12), lo = vals.slice(-1).filter(x => x.v <= 9);
  const words = [...hi.map(x => `<b>${AB_DESCRIPTORS[x.a].hi.join(", ")}</b> <span class="muted">(высокая ${AB[x.a].name.toLowerCase()})</span>`), ...lo.map(x => `<b>${AB_DESCRIPTORS[x.a].lo.join(", ")}</b> <span class="muted">(низкая ${AB[x.a].name.toLowerCase()})</span>`)];
  return words.length ? `<p>Подумайте, как значения характеристик отражаются на внешности и поведении. Подойдут слова: ${words.join("; ")}.</p>` : "";
}
