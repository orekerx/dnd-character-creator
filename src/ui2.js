// ===== Steps: features, spells, equipment, details + modals =====
function getPath(obj, path) { return path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj); }
function setPath(obj, path, val) {
  const ks = path.split("."); let o = obj;
  for (let i = 0; i < ks.length - 1; i++) { if (o[ks[i]] == null || typeof o[ks[i]] !== "object") o[ks[i]] = {}; o = o[ks[i]]; }
  o[ks[ks.length - 1]] = val;
}
function counter(n, max) { return `<span class="cnt counter ${n === max ? "ok" : n > max ? "over" : "need"}">${n}/${max}</span>`; }
const reqBox = (k, html) => `<div ${reqAttr(k)}>${html}</div>`;
const noSkillsHint = () => `<div class="muted small">Экспертность берётся в навыке, которым вы уже владеете. Пока таких нет — сначала выберите навыки класса и предысторию.</div>`;
const toolChip = t => ({ id: t, name: t.replace(/^(Музыкальный инструмент|Игровой набор): /, ""), sub: /^Музыкальный инструмент/.test(t) ? "музыкальный" : /^Игровой набор/.test(t) ? "игровой набор" : "" });
function multiChips(path, opts, max) {
  const val = getPath(CH, path) || [];
  return `<div class="chips">${opts.map(o => { const on = val.includes(o.id); return `<span class="chip ${on ? "on" : ""} ${o.fixed ? "fixed" : ""} ${o.dis && !on ? "dis" : ""}" data-act="${o.fixed || (o.dis && !on) ? "" : "multi"}" data-k="${esc(path)}" data-v="${esc(o.id)}" data-max="${max}" data-num="${typeof o.id === "number" ? 1 : ""}">${esc(o.name)}${o.sub ? ` <span class="sub">${esc(o.sub)}</span>` : ""}</span>`; }).join("")}</div>`;
}
function optionCards(path, items, single = true, max = 1) {
  const val = getPath(CH, path);
  return `<div class="grid g-2">${items.map(it => {
    const on = single ? String(val) === String(it.id) : (val || []).includes(it.id);
    return `<div class="card ${on ? "sel" : ""} ${it.dis && !on ? "dis" : ""}" data-act="${single ? "setv" : "multi"}" data-k="${esc(path)}" data-v="${esc(it.id)}" data-max="${max}" data-num="${typeof it.id === "number" ? 1 : ""}">
      <h4 style="font-size:1.1rem;padding-right:26px">${esc(it.name)} ${it.src ? srcBadge(it.src) : ""}</h4>${it.req ? `<div class="tiny" style="color:var(--gold2)">${esc(it.req)}</div>` : ""}
      ${it.short ? `<p class="small">${esc(it.short)}</p>` : ""}${it.extra || ""}${it.html ? `<details class="feat" style="margin:8px 0 0;background:transparent" onclick="event.stopPropagation()"><summary class="small">Подробнее</summary><div class="body rich small">${it.html}</div></details>` : ""}</div>`;
  }).join("")}</div>`;
}

// ---------- FEATURES
function viewFeatures() {
  const c = IDX.cls[CH.classId];
  if (!c) return `<div class="panel">${stepHead("features", "Умения и черты")}<div class="hint gold">${icon("info")}<div>Сначала выберите класс.</div></div>${navFoot("features")}</div>`;
  const L = CH.level; const m = c.meta; const sk = skillProfs(CH); const out = [];
  // class skills
  const classOpts = c.skills.from === "any" ? SKILL_IDS : c.skills.from;
  const otherProf = k => sk.prof[k] && !CH.classSkills.includes(k);
  out.push(reqBox("classSkills", `<div class="section-t"><h3>Навыки класса</h3>${counter(CH.classSkills.length, c.skills.n)}</div>
    <div class="muted small" style="margin-bottom:8px">Выберите ${c.skills.n} из списка класса. Навыки от предыстории и вида уже отмечены зелёным — выбирать их повторно не нужно.</div>
    ${multiChips("classSkills", classOpts.map(k => ({ id: k, name: SKILLS[k].name, sub: AB[SKILLS[k].ab].short, fixed: otherProf(k) })), c.skills.n)}`));
  // выборы подкласса (навык Странника фей, местность Круга земли, «Изучающий войну»…)
  subChoiceSpecs(CH).forEach(s => {
    const path = "subOpt." + s.key; const key = "sub:" + s.key;
    if (s.type === "single" && s.options.length > 8) { const cur = String((CH.subOpt || {})[s.key] ?? ""); out.push(reqBox(key, `<div class="section-t"><h3>${esc(s.label)}</h3>${s.optional ? "" : needTag(key)}</div><div class="chips">${s.options.map(o => `<span class="chip ${cur === String(o.id) ? "on" : ""}" data-act="setv" data-k="subOpt.${esc(s.key)}" data-v="${esc(o.id)}">${esc(o.name)}${o.hint ? ` <span class="sub">${esc(o.hint)}</span>` : ""}</span>`).join("")}</div>`)); return; }
    if (s.type === "single") { out.push(reqBox(key, `<div class="section-t"><h3>${esc(s.label)}</h3>${needTag(key)}</div>${optionCards(path, s.options.map(o => ({ id: o.id, name: o.name, short: o.hint })))}`)); return; }
    const val = (CH.subOpt || {})[s.key] || [];
    const pr = skillProfs({ ...CH, subOpt: { ...(CH.subOpt || {}), [s.key]: [] } }).prof;
    const opts = s.type === "skill" ? s.options.map(k => ({ id: k, name: SKILLS[k].name, sub: AB[SKILLS[k].ab].short, dis: pr[k] })) : s.type === "tool" ? s.options.map(toolChip) : s.options.map(v => ({ id: v, name: s.optName ? s.optName(v) : String(v), sub: s.optSub ? s.optSub(v) : "" }));
    if (!opts.length) { out.push(reqBox(key, `<div class="section-t"><h3>${esc(s.label)}</h3>${counter(val.length, s.n)}</div><div class="hint gold">${icon("info")}<div>${s.type === "spell" ? "В книге заклинаний нет подходящих заклинаний — добавьте их на шаге «Заклинания»." : "Нет доступных вариантов."}</div></div>`)); return; }
    out.push(reqBox(key, `<div class="section-t"><h3>${esc(s.label)}</h3>${counter(val.length, s.n)}</div><div class="muted small" style="margin-bottom:8px">Умение подкласса «${esc((IDX.cls[CH.classId].subclasses.find(x => x.id === CH.subclassId) || {}).name || "")}».${s.type === "skill" ? " Навыки, которыми вы уже владеете, недоступны — второе владение ничего не даёт." : ""}</div>${multiChips(path, opts, s.n)}`));
  });
  // expertise
  if (m.expertise) Object.keys(m.expertise).forEach(l => {
    if (L < +l) return; const n = m.expertise[l]; const path = "expertise." + l; const val = CH.expertise[l] || [];
    const taken = new Set(Object.entries(CH.expertise).filter(([k]) => k !== l).flatMap(([, v]) => v));
    out.push(reqBox("expertise:" + l, `<div class="section-t"><h3>Экспертность (${l}-й уровень)</h3>${counter(val.length, n)}</div><div class="muted small" style="margin-bottom:8px">Бонус владения удваивается для выбранных навыков. Доступны только навыки, которыми вы владеете.</div>
      ${SKILL_IDS.some(k => sk.prof[k]) ? multiChips(path, SKILL_IDS.filter(k => sk.prof[k]).map(k => ({ id: k, name: SKILLS[k].name, dis: taken.has(k) })), n) : noSkillsHint()}`));
  });
  if (m.scholar && L >= m.scholar.level) {
    const val = CH.expertise.scholar || [];
    out.push(reqBox("expertise:scholar", `<div class="section-t"><h3>Академические знания</h3>${counter(val.length, 1)}</div><div class="muted small" style="margin-bottom:8px">Экспертность в одном навыке, которым вы владеете.</div>${multiChips("expertise.scholar", m.scholar.skills.map(k => ({ id: k, name: SKILLS[k].name, dis: !sk.prof[k], sub: sk.prof[k] ? "" : "нет владения" })), 1)}`));
  }
  // tools
  if (m.tools) {
    const fixed = (m.tools.fixed || []).map(t => `<span class="chip fixed">${esc(t)}</span>`).join("");
    out.push(reqBox("classTools", `<div class="section-t"><h3>Инструменты</h3>${m.tools.choose ? counter((CH.classTools || []).length, m.tools.choose.n) : ""}</div><div class="chips" style="margin-bottom:8px">${fixed}</div>
      ${m.tools.choose ? multiChips("classTools", toolOptions(m.tools.choose.from).map(toolChip), m.tools.choose.n) : ""}`));
  }
  const bg = IDX.bg[CH.bgId];
  // order
  if (m.order) {
    const f = c.features.find(x => x.title === m.order.feature);
    out.push(reqBox("order", `<div class="section-t"><h3>${m.order.feature}</h3>${needTag("order")}</div>${optionCards("order", m.order.options.map(o => ({ id: o.id, name: o.name, short: o.short })))}${f ? `<details class="feat"><summary>Полный текст умения</summary><div class="body rich">${f.html}</div></details>` : ""}`));
  }
  // fighting style
  if (m.style && L >= m.style.level) {
    const styles = DATA.feats.filter(f => f.cat === "fighting" && srcOn(f.source)).map(f => ({ id: f.id, name: f.name, html: f.html, src: f.source !== "PH24" ? f.source : "", short: stripTags(f.html).replace(/^Вы получаете следующие преимущества:?\s*/, "").slice(0, 120) + "…" }));
    if (m.style.alt) { const ff = c.features.find(x => x.title === "Боевой стиль"); styles.push({ id: m.style.alt.id, name: m.style.alt.name, short: `Вместо черты: два заговора (${m.style.alt.cls === "cleric" ? "Жреца" : "Друида"}). Выберите их на шаге «Заклинания».` }); }
    out.push(reqBox("style", `<div class="section-t"><h3>Боевой стиль</h3>${needTag("style")}<span class="cnt muted small">${m.style.level}-й уровень</span></div>${optionCards("style", styles)}`));
  }
  // weapon mastery
  const mc = masteryCount(CH);
  if (mc) {
    const wp = weaponProf(CH);
    let weapons = Object.values(IDX.eq).filter(e => /weapon/.test(e.group) && e.mastery && isProfWeapon(CH, e, wp));
    if (m.mastery.filter === "melee") weapons = weapons.filter(e => /melee/.test(e.group));
    weapons.sort((a, b) => a.name.localeCompare(b.name, "ru"));
    const inv = new Set(inventory(CH).items.map(i => i.id));
    out.push(reqBox("masteries", `<div class="section-t"><h3>Оружейное мастерство</h3>${counter(CH.masteries.length, mc)}</div><div class="muted small" style="margin-bottom:8px">Выберите виды оружия, чьё свойство мастерства вы сможете использовать. Пометка «есть в снаряжении» — оружие из вашего стартового набора.</div>
      ${multiChips("masteries", weapons.map(e => ({ id: e.id, name: e.name, sub: e.mastery + (inv.has(e.id) ? " · есть в снаряжении" : "") })), mc)}
      <details class="feat"><summary>Что дают свойства мастерства</summary><div class="body rich">${masteryHelp()}</div></details>`));
  }
  // invocations
  if (m.invocations) {
    const n = tableNum(c, L, m.invocations.col);
    const list = (DATA.special["warlock/invocations"] || []).filter(i => (i.level || 0) <= L && srcList(CH).includes(i.source));
    const why = i => { const q = invocationReq(i); if (q.inv && !CH.invocations.includes(q.inv)) return "сначала нужно воззвание «" + q.inv + "»"; if (q.cantrip && !warlockDmgCantrips(CH, q.attack).length) return "нужен известный заговор Колдуна, наносящий урон" + (q.attack ? " броском атаки" : ""); return ""; };
    const cnt = nm => CH.invocations.filter(x => x === nm).length;
    out.push(reqBox("invocations", `<div class="section-t"><h3>Таинственные воззвания</h3>${counter(CH.invocations.length, n)}</div><div class="muted small" style="margin-bottom:8px">Показаны воззвания, доступные на ${L}-м уровне. Требования проверяются: недоступные отмечены причиной. Повторяемые воззвания (Мучительный взрыв, Мистическое копьё, Отталкивающий заряд, Уроки древних) можно взять несколько раз — кнопкой «ещё раз».</div>
      ${optionCards("invocations", list.map(i => { const w = why(i); const c = cnt(i.name); const cap = invocationCap(CH, i.name); return { id: i.name, name: i.name + (c > 1 ? " ×" + c : ""), req: i.req.replace(/^Требования:\s*/, "Треб.: ") + (w ? " — " + w : ""), dis: !!w, html: i.html, extra: c >= 1 && cap > c && CH.invocations.length < n ? `<button class="btn small" style="margin-top:8px" data-act="invAgain" data-v="${esc(i.name)}">Взять ещё раз</button>` : "" }; }), false, n)}`));
  }
  if (m.metamagic) {
    let n = 0; for (const l in m.metamagic) if (L >= +l) n += m.metamagic[l];
    if (n) out.push(reqBox("metamagic", `<div class="section-t"><h3>Метамагия</h3>${counter(CH.metamagic.length, n)}</div>${optionCards("metamagic", (DATA.special["sorcerer/metamagic"] || []).map(i => ({ id: i.name, name: i.name, req: i.req, html: i.html })), false, n)}`));
  }
  if (CH.subclassId === "battlemaster" && L >= 3) {
    const n = 3 + (L >= 7 ? 2 : 0) + (L >= 10 ? 2 : 0) + (L >= 15 ? 2 : 0);
    out.push(reqBox("maneuvers", `<div class="section-t"><h3>Боевые приёмы</h3>${counter(CH.maneuvers.length, n)}</div>${optionCards("maneuvers", (DATA.special["fighter/maneuvers"] || []).map(i => ({ id: i.name, name: i.name, html: i.html })), false, n)}`));
  }
  const ls = langSlots(CH);
  if (ls) out.push(reqBox("langExtra", `<div class="section-t"><h3>Языки класса</h3>${counter((CH.langExtra || []).length, ls)}</div>${multiChips("langExtra", [...LANG_COMMON, ...LANG_RARE].filter(l => !CH.languages.includes(l) && !(c.meta.languages || []).includes(l)).map(l => ({ id: l, name: l })), ls)}`));
  // feats
  out.push(`<div class="section-t"><h3>Черты</h3></div>`);
  const bgFeatId = bg && (bg.feat.id || (bg.featCat && CH.bgFeat));
  if (bg && bgFeatId && IDX.feat[bgFeatId]) out.push(featBlock({ key: "bg", feat: IDX.feat[bgFeatId], from: "Черта предыстории «" + bg.name + "»", note: bg.feat.name }, "featCh.bg"));
  else if (bg && bg.featCat) out.push(`<div class="hint gold">${icon("info")}<div>Черту предыстории «${esc(bg.name)}» нужно выбрать на шаге <a class="need-a" data-act="need" data-step="background" data-k="bgFeat">«Предыстория»</a>.</div></div>`);
  else out.push(`<div class="muted">Черта происхождения появится после выбора предыстории.</div>`);
  if (CH.sp.originFeat && IDX.feat[CH.sp.originFeat]) out.push(featBlock({ key: "versatile", feat: IDX.feat[CH.sp.originFeat], from: "Черта вида" }, "featCh.versatile"));
  if (m.style && ch_isFeatStyle()) out.push(featBlock({ key: "style", feat: IDX.feat[CH.style], from: "Боевой стиль" }, "featCh.style", true));
  // ASI levels
  const asiLv = [...c.asiLevels, c.epicLevel].filter(l => l <= L);
  if (asiLv.length) asiLv.forEach(l => out.push(asiBlock(c, l)));
  else out.push(`<div class="hint">${icon("info")}<div>На 4-м уровне (и далее каждые несколько уровней) вы получите <b>Увеличение характеристик</b> или новую черту. Поменяйте уровень наверху, чтобы создать более опытного героя.</div></div>`);
  // extra skills
  out.push(`<details class="feat" style="margin-top:18px"><summary>Дополнительные владения навыками (от подкласса, черты и т. п.)</summary><div class="body"><div class="muted small" style="margin-bottom:8px">Если умение подкласса или другая особенность дают владение навыком, отметьте его здесь — бонусы на листе пересчитаются.</div>${multiChips("extraSkills", SKILL_IDS.map(k => ({ id: k, name: SKILLS[k].name, fixed: sk.prof[k] && !(CH.extraSkills || []).includes(k) })), 18)}</div></details>`);
  return `<div class="panel">${stepHead("features", "Умения и черты", "Выберите навыки, особенности класса и черты. Всё, что требует выбора на вашем уровне, собрано здесь.")}
    ${out.join("")}${navFoot("features", autoBtn("features"))}</div>`;
}
function ch_isFeatStyle() { return CH.style && IDX.feat[CH.style] && CH.level >= ((IDX.cls[CH.classId].meta.style || {}).level || 99); }
let MASTERY_HELP = null;
function masteryHelp() {
  if (MASTERY_HELP) return MASTERY_HELP; const seen = {};
  Object.values(IDX.eq).forEach(e => { if (!e.mastery || seen[e.mastery]) return; const m = (e.html || "").match(/<p><b>Мастерство: [^<]*<\/b>\.?\s*([\s\S]*?)<\/p>/); if (m) seen[e.mastery] = m[1]; });
  MASTERY_HELP = Object.entries(seen).sort().map(([k, v]) => `<p><b>${esc(k)}.</b> ${v}</p>`).join("");
  return MASTERY_HELP;
}
const SCHOOL_GEN = { "Прорицания": "Прорицание", "Очарования": "Очарование", "Иллюзии": "Иллюзия", "Некромантии": "Некромантия", "Воплощения": "Воплощение", "Вызова": "Вызов", "Ограждения": "Ограждение", "Преобразования": "Преобразование" };
function featReqOk(f, S) {
  const r = f.req || ""; const m = r.match(/((?:Сила|Ловкость|Телосложение|Интеллект|Мудрость|Харизма)(?:(?:,\s*|\s+или\s+)(?:Сила|Ловкость|Телосложение|Интеллект|Мудрость|Харизма))*)\s*13\+/);
  if (!m) return true; const abs = m[1].split(/,\s*|\s+или\s+/).map(n => ABILITIES.find(a => a.name === n.trim())).filter(Boolean);
  return abs.some(a => (S[a.id] || 0) >= 13);
}
function featBlock(fe, path, compact = false) {
  const f = fe.feat; const fc = getPath(CH, path) || {}; const en = (f.en || "").toLowerCase(); const parts = [];
  const K = "feat:" + fe.key + ":"; const P = (sub, html) => parts.push(`<div ${reqAttr(K + sub)}>${html}</div>`);
  if (f.asi) { const opts = f.asi.any ? ABILITIES.map(a => a.id) : f.asi.from; P("ab", `<label class="f">Увеличение характеристики +1 ${needTag(K + "ab")}</label>${chipsHtml(opts.map(a => ({ id: a, name: AB[a].name })), fc.ab, "setv", path + ".ab")}`); }
  if (en === "magic initiate") {
    const fixedList = /(Жрец)/.test(fe.note || "") ? "cleric" : /(Друид)/.test(fe.note || "") ? "druid" : /(Волшебник)/.test(fe.note || "") ? "wizard" : null;
    const list = fixedList || fc.list;
    if (!fixedList) P("list", `<label class="f">Список заклинаний ${needTag(K + "list")}</label>${chipsHtml([["cleric", "Жрец"], ["druid", "Друид"], ["wizard", "Волшебник"]].map(([id, name]) => ({ id, name })), fc.list, "setv", path + ".list")}`);
    if (list) {
      const can = spellListFor(list, 0, CH.sources || SETTINGS.sources); const lv1 = spellListFor(list, 1, CH.sources || SETTINGS.sources, 1);
      P("cantrips", `<label class="f">Два заговора (${{ cleric: "Жрец", druid: "Друид", wizard: "Волшебник" }[list]}) ${counter((fc.cantrips || []).length, 2)}</label>${spellChips(path + ".cantrips", can, 2)}`);
      P("spells", `<label class="f">Заклинание 1-го уровня ${counter((fc.spells || []).length, 1)}</label>${spellChips(path + ".spells", lv1, 1)}`);
      P("spAb", `<label class="f">Заклинательная характеристика ${needTag(K + "spAb")}</label>${chipsHtml(["int", "wis", "cha"].map(a => ({ id: a, name: AB[a].name })), fc.spAb, "setv", path + ".spAb")}`);
    }
  }
  if (en === "skilled") { const sk0 = skillProfs(CH); const pk = fc.picks || []; P("picks", `<label class="f">Три навыка или инструмента ${counter(pk.length, 3)}</label>${multiChips(path + ".picks", SKILL_IDS.map(k => ({ id: k, name: SKILLS[k].name, dis: sk0.prof[k] && !pk.includes(k), sub: sk0.prof[k] && !pk.includes(k) ? "уже есть" : "" })), 3)}<details class="feat" ${pk.some(p => !SKILLS[p]) ? "open" : ""}><summary class="small">Инструменты вместо навыков</summary><div class="body">${multiChips(path + ".picks", ALL_TOOLS.map(toolChip), 3)}</div></details>`); }
  if (en === "crafter") P("tools", `<label class="f">Три вида ремесленных инструментов ${counter((fc.tools || []).length, 3)}</label>${multiChips(path + ".tools", ARTISAN_TOOLS.map(t => ({ id: t, name: t })), 3)}`);
  if (en === "musician") P("tools", `<label class="f">Три музыкальных инструмента ${counter((fc.tools || []).length, 3)}</label>${multiChips(path + ".tools", INSTRUMENTS.map(t => ({ id: "Музыкальный инструмент: " + t, name: t })), 3)}`);
  if (en === "skill expert") { const sk = skillProfs(CH); P("skill", `<label class="f">Владение навыком ${needTag(K + "skill")}</label>${chipsHtml(SKILL_IDS.map(k => ({ id: k, name: SKILLS[k].name, dis: sk.prof[k] && fc.skill !== k })), fc.skill, "setv", path + ".skill")}`); P("exp", `<label class="f" style="margin-top:8px">Экспертность ${needTag(K + "exp")}</label>${SKILL_IDS.some(k => sk.prof[k]) ? chipsHtml(SKILL_IDS.filter(k => sk.prof[k]).map(k => ({ id: k, name: SKILLS[k].name })), fc.exp, "setv", path + ".exp") : noSkillsHint()}`); }
  const schoolM = stripTags(f.html).match(/заклинание 1-го уровня школы ([А-ЯЁа-яё]+) или ([А-ЯЁа-яё]+)/);
  if (schoolM) { const schools = [SCHOOL_GEN[schoolM[1]], SCHOOL_GEN[schoolM[2]]]; const list = DATA.spells.filter(s => s.level === 1 && schools.includes(s.school) && srcOn(s.source)); P("spells", `<label class="f">Заклинание 1-го уровня (${schools.join(" или ")}) ${counter((fc.spells || []).length, 1)}</label>${spellChips(path + ".spells", list, 1)}`); }
  return `<div class="panel" style="background:var(--card2);margin-top:10px;padding:16px"><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><h4 style="margin:0">${icon("star")} ${esc(f.name)}</h4><span class="badge">${esc(f.catName || "")}</span>${srcBadge(f.source)}<span class="muted small" style="margin-left:auto">${esc(fe.from)}</span></div>
    ${parts.length ? `<div style="margin-top:10px;display:grid;gap:6px">${parts.join("")}</div>` : ""}
    <details class="feat" ${compact ? "" : ""}><summary class="small">Описание черты</summary><div class="body rich">${f.html}</div></details></div>`;
}
function spellChips(path, list, max) { return multiChips(path, list.map(s => ({ id: s.id, name: s.name, sub: s.level ? s.level + " ур." : "" })), max); }
function asiBlock(c, l) {
  const a = CH.asi[l] || {}; const isEpic = l === c.epicLevel; const S = abilityScores(CH).scores;
  const type = a.type || (isEpic ? "feat" : "asi");
  let body = "";
  if (type === "asi") {
    const mode = a.mode || "2";
    body = `<div class="tabs"><div class="tab ${mode === "2" ? "on" : ""}" data-act="asiMode" data-l="${l}" data-v="2">+2 к одной</div><div class="tab ${mode === "11" ? "on" : ""}" data-act="asiMode" data-l="${l}" data-v="11">+1 к двум</div></div>
      ${mode === "2" ? chipsHtml(ABILITIES.map(x => ({ id: x.id, name: x.name, sub: S[x.id] != null ? S[x.id] : "" })), a.a1, "setv", `asi.${l}.a1`)
        : `<label class="f">Первая (+1)</label>${chipsHtml(ABILITIES.map(x => ({ id: x.id, name: x.name, sub: S[x.id] ?? "" })), a.a1, "setv", `asi.${l}.a1`)}<label class="f" style="margin-top:8px">Вторая (+1)</label>${chipsHtml(ABILITIES.map(x => ({ id: x.id, name: x.name, dis: x.id === a.a1, sub: S[x.id] ?? "" })), a.a2, "setv", `asi.${l}.a2`)}`}
      <div class="muted small" style="margin-top:6px">Значение не может превысить 20.</div>`;
  } else {
    const q = (UI.featSearch[l] || "").toLowerCase();
    const cats = isEpic ? ["epic", "general"] : ["general"].concat(c.meta.style ? ["fighting"] : []);
    let feats = DATA.feats.filter(f => cats.includes(f.cat) && srcOn(f.source) && (f.minLevel || 0) <= CH.level && f.en !== "Ability Score Improvement");
    feats.sort((x, y) => (cats.indexOf(x.cat) - cats.indexOf(y.cat)) || x.name.localeCompare(y.name, "ru"));
    if (q) feats = feats.filter(f => (f.name + " " + f.en).toLowerCase().includes(q));
    const sel = IDX.feat[a.feat];
    body = `<div class="search" style="margin-bottom:8px">${icon("sparkle")}<input class="inp" placeholder="Поиск черты…" value="${esc(UI.featSearch[l] || "")}" data-bind="ui.featSearch.${l}"></div>
      <div class="chips" style="max-height:260px;overflow:auto;padding:2px">${feats.map(f => { const ok = featReqOk(f, S); return `<span class="chip ${a.feat === f.id ? "on" : ""}" data-act="asiFeat" data-l="${l}" data-v="${f.id}" title="${esc(f.req || "")}">${esc(f.name)}${f.cat === "epic" ? ' <span class="sub">эпич.</span>' : f.cat === "fighting" ? ' <span class="sub">стиль</span>' : ""}${!ok ? ' <span class="sub bad">треб.</span>' : ""}${f.source !== "PH24" ? ` <span class="sub">${f.source}</span>` : ""}</span>`; }).join("")}</div>
      ${sel ? `<div class="muted small" style="margin-top:8px">${esc(sel.sub)}</div>${featBlock({ key: "asi" + l, feat: sel, from: l + "-й уровень", level: l }, `asi.${l}.ch`)}` : ""}`;
  }
  return `<div ${reqAttr("asi:" + l)}><div class="panel" style="background:var(--card2);margin-top:10px;padding:16px">
    <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:8px"><h4 style="margin:0">${l}-й уровень: ${isEpic ? "Эпический дар" : "Увеличение характеристик"}</h4>${needTag("asi:" + l)}
    <div class="tabs" style="margin:0 0 0 auto"><div class="tab ${type === "asi" ? "on" : ""}" data-act="asiType" data-l="${l}" data-v="asi">Увеличить характеристики</div><div class="tab ${type === "feat" ? "on" : ""}" data-act="asiType" data-l="${l}" data-v="feat">${isEpic ? "Эпический дар / черта" : "Взять черту"}</div></div></div>${body}</div></div>`;
}

// ---------- SPELLS
const REC_SPELLS = {
  cantrip: { wizard: ["Fire Bolt", "Mage Hand", "Prestidigitation", "Light", "Minor Illusion", "Ray of Frost"], sorcerer: ["Fire Bolt", "Prestidigitation", "Light", "Mage Hand", "Shocking Grasp", "Ray of Frost"], warlock: ["Eldritch Blast", "Prestidigitation", "Minor Illusion", "Mage Hand"], bard: ["Vicious Mockery", "Prestidigitation", "Minor Illusion", "Light"], cleric: ["Sacred Flame", "Guidance", "Light", "Toll the Dead", "Thaumaturgy"], druid: ["Produce Flame", "Guidance", "Shillelagh", "Druidcraft", "Starry Wisp"], artificer: ["Fire Bolt", "Mending", "Guidance", "Mage Hand"] },
  spell: { wizard: ["Magic Missile", "Shield", "Sleep", "Detect Magic", "Mage Armor", "Find Familiar", "Misty Step", "Scorching Ray", "Fireball", "Counterspell", "Polymorph", "Wall of Force"], sorcerer: ["Magic Missile", "Shield", "Chromatic Orb", "Sleep", "Misty Step", "Scorching Ray", "Fireball", "Haste", "Polymorph"], warlock: ["Hex", "Armor of Agathys", "Hellish Rebuke", "Misty Step", "Hold Person", "Hunger of Hadar", "Counterspell"], bard: ["Healing Word", "Dissonant Whispers", "Charm Person", "Faerie Fire", "Heroism", "Shatter", "Invisibility", "Hypnotic Pattern"], cleric: ["Cure Wounds", "Bless", "Guiding Bolt", "Healing Word", "Shield of Faith", "Spiritual Weapon", "Aid", "Lesser Restoration", "Spirit Guardians", "Revivify"], druid: ["Cure Wounds", "Entangle", "Healing Word", "Thunderwave", "Goodberry", "Moonbeam", "Pass without Trace", "Call Lightning"], paladin: ["Bless", "Cure Wounds", "Divine Smite", "Shield of Faith", "Heroism", "Aid", "Find Steed", "Revivify"], ranger: ["Cure Wounds", "Goodberry", "Ensnaring Strike", "Fog Cloud", "Pass without Trace", "Spike Growth", "Conjure Animals"], artificer: ["Cure Wounds", "Faerie Fire", "Detect Magic", "Grease", "Heroism", "Aid"] },
};
function viewSpells() {
  const ci = castInfo(CH); const c = IDX.cls[CH.classId]; const d = derive(CH); const out = []; const srcs = CH.sources || SETTINGS.sources;
  if (!c) return `<div class="panel">${stepHead("spells", "Заклинания")}<div class="hint gold">${icon("info")}<div>Сначала выберите класс.</div></div>${navFoot("spells")}</div>`;
  if (ci) {
    out.push(`<div class="grid g-3" style="margin-bottom:12px">
      <div class="panel" style="padding:12px;background:var(--card2);text-align:center"><div class="muted small">Заклинательная характеристика</div><div style="font-size:1.4rem;font-weight:800">${AB[ci.ab].name} ${fmt(d.M[ci.ab])}</div></div>
      <div class="panel" style="padding:12px;background:var(--card2);text-align:center;margin:0"><div class="muted small">Сл спасброска</div><div style="font-size:1.4rem;font-weight:800">${d.spellDC}</div></div>
      <div class="panel" style="padding:12px;background:var(--card2);text-align:center;margin:0"><div class="muted small">Бонус атаки заклинанием</div><div style="font-size:1.4rem;font-weight:800">${fmt(d.spellAtk)}</div></div></div>
      <div class="muted small">${ci.pact ? `Ячейки Магии договора: <b>${ci.pact.n}</b> × ${ci.pact.level}-го уровня (восстанавливаются после короткого отдыха).` : `Ячейки: ${ci.slots.map((v, i) => v ? `<b>${i + 1}</b> ур. × ${v}` : "").filter(Boolean).join(", ") || "нет"}`}</div>`);
    const q = UI.spellSearch.trim().toLowerCase(); const flt = s => !q || (s.name + " " + s.en).toLowerCase().includes(q);
    out.push(`<div class="search" style="margin:14px 0 4px">${icon("sparkle")}<input class="inp" placeholder="Поиск заклинания…" value="${esc(UI.spellSearch)}" data-bind="ui.spellSearch"></div>`);
    if (ci.cantrips) {
      const list = spellListFor(ci.list, 0, srcs).filter(flt);
      out.push(reqBox("cantrips", `<div class="section-t"><h3>Заговоры</h3>${counter(CH.cantrips.length, ci.cantrips)}</div><div class="muted small">Заговоры можно творить сколько угодно раз, без ячеек.</div>${spellGrid("cantrips", list, ci.cantrips)}`));
    }
    if (ci.maxLevel > 0) {
      const list = spellListFor(ci.list, ci.maxLevel, srcs, 1).filter(flt);
      if (ci.spellbook) {
        out.push(reqBox("spellbook", `<div class="section-t"><h3>Книга заклинаний</h3>${counter(CH.spells.length, ci.bookSize)}</div><div class="muted small">Волшебник записывает заклинания в книгу (6 на 1-м уровне и по 2 за каждый следующий). Из них каждый день готовятся <b>${ci.prepared}</b> — отметьте подготовленные в разделе «Подготовленные» ниже.</div>${spellGrid("spells", list, ci.bookSize)}`));
        const book = CH.spells.map(id => IDX.spell[id]).filter(Boolean).sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, "ru"));
        out.push(reqBox("prepared", `<div class="section-t"><h3>Подготовленные</h3>${counter(CH.prepared.length, ci.prepared)}</div>${book.length ? `<div class="spell-list">${book.map(s => { const on = CH.prepared.includes(s.id); return `<div class="spell ${on ? "on" : ""}" data-act="multi" data-k="prepared" data-v="${s.id}" data-max="${ci.prepared}" data-num="1"><span class="box"></span><div><div class="nm">${esc(s.name)}</div><div class="mt">${s.level} ур. · ${esc(s.school)}</div></div><span class="info" data-act="spell" data-id="${s.id}">${icon("info")}</span></div>`; }).join("")}</div>` : `<div class="muted">Сначала запишите заклинания в книгу.</div>`}`));
      } else {
        out.push(reqBox("spells", `<div class="section-t"><h3>Подготовленные заклинания</h3>${counter(CH.spells.length, ci.prepared)}</div><div class="muted small">Вы можете сотворять подготовленные заклинания, тратя ячейки. Доступны заклинания до <b>${ci.maxLevel}-го</b> уровня. Список можно менять после долгого отдыха.</div>${spellGrid("spells", list, ci.prepared)}`));
      }
    }
  }
  const alt = c.meta.style && c.meta.style.alt;
  if (alt && CH.style === alt.id && CH.level >= c.meta.style.level) {
    const list = spellListFor(alt.cls, 0, srcs);
    out.push(reqBox("altCantrips", `<div class="section-t"><h3>${alt.name}: заговоры</h3>${counter(CH.altCantrips.length, alt.n)}</div>${spellGrid("altCantrips", list, alt.n)}`));
  }
  const always = d.spellsKnown.filter(k => k.always || k.feat);
  if (always.length) out.push(`<div class="section-t"><h3>Всегда подготовлены и другие источники</h3></div><div class="spell-list">${always.map(k => `<div class="spell" data-act="spell" data-id="${k.id}"><div><div class="nm">${esc(k.spell.name)}</div><div class="mt">${k.spell.level ? k.spell.level + " ур." : "заговор"} · ${esc(k.src)}</div></div><span class="info">${icon("info")}</span></div>`).join("")}</div>`);
  if (!out.length) out.push(`<div class="hint">${icon("info")}<div>На этом уровне вашему классу не нужно выбирать заклинания.</div></div>`);
  return `<div class="panel">${stepHead("spells", "Выберите заклинания", "Нажмите на заклинание, чтобы выбрать его, или на значок «i» справа — чтобы прочитать описание.")}${out.join("")}${navFoot("spells", autoBtn("spells", "Подобрать за меня"))}</div>`;
}
function spellGrid(path, list, max) {
  const val = getPath(CH, path) || []; const byLv = {};
  list.forEach(s => (byLv[s.level] = byLv[s.level] || []).push(s));
  const extra = val.map(id => IDX.spell[id]).filter(s => s && !list.includes(s));
  return Object.keys(byLv).map(lv => `${Object.keys(byLv).length > 1 ? `<div class="lvl-t">${lv == 0 ? "Заговоры" : lv + "-й уровень"}</div>` : ""}<div class="spell-list">${byLv[lv].map(s => spellItem(s, path, max, val.includes(s.id))).join("")}</div>`).join("")
    + (extra.length ? `<div class="lvl-t">Выбраны ранее (не подходят по уровню/фильтру)</div><div class="spell-list">${extra.map(s => spellItem(s, path, max, true)).join("")}</div>` : "")
    || `<div class="muted">Ничего не найдено.</div>`;
}
function spellItem(s, path, max, on) {
  const flags = [s.conc ? "К" : "", s.ritual ? "Р" : ""].filter(Boolean).join(" ");
  return `<div class="spell ${on ? "on" : ""}" data-act="multi" data-k="${path}" data-v="${s.id}" data-max="${max}" data-num="1"><span class="box"></span><div><div class="nm">${esc(s.name)}</div><div class="mt">${esc(s.school)}${flags ? " · " + flags : ""}${s.source !== "PH24" ? " · " + s.source : ""}</div></div><span class="info" data-act="spell" data-id="${s.id}" title="Описание">${icon("info")}</span></div>`;
}

// ---------- EQUIPMENT
function viewEquipment() {
  const c = IDX.cls[CH.classId]; const bg = IDX.bg[CH.bgId]; const d = derive(CH);
  const optCard = (o, path, cur) => `<div class="card ${cur === o.letter ? "sel" : ""}" data-act="setv" data-k="${path}" data-v="${o.letter}"><h4 style="padding-right:26px">Вариант ${o.letter}</h4>
    ${o.items.length ? `<ul class="small" style="margin:6px 0;padding-left:18px;color:var(--ink2)">${o.items.map(i => `<li>${i.qty > 1 ? i.qty + " × " : ""}${esc(i.name)}${i.note ? ` <span class="muted">(${esc(i.note)})</span>` : ""}</li>`).join("")}</ul>` : `<p class="small">Только деньги — купите снаряжение сами.</p>`}
    <div class="badge gold">${o.gold} ЗМ</div></div>`;
  const shop = shopHtml();
  return `<div class="panel">${stepHead("equipment", "Выберите снаряжение", "Класс и предыстория дают стартовое снаряжение. Можно взять готовый набор или золото, чтобы купить всё самому.")}
    <div class="hint gold">${icon("info")}<div>Новичкам советуем <b>вариант А</b> — в нём уже подобрано всё необходимое для класса.</div></div>
    ${c ? reqBox("equipClass", `<div class="section-t"><h3>Снаряжение класса «${c.name}»</h3>${needTag("equipClass")}</div><div class="grid g-3">${c.equipment.map(o => optCard(o, "equipClass", CH.equipClass)).join("")}</div>`) : ""}
    ${bg ? reqBox("equipBg", `<div class="section-t"><h3>Снаряжение предыстории «${bg.name}»</h3>${needTag("equipBg")}</div><div class="grid g-3">${bg.equipment.map(o => optCard(o, "equipBg", CH.equipBg)).join("")}</div>`) : ""}
    <div class="section-t"><h3>Итог</h3><span class="cnt counter ok">${d.inv.gold} ЗМ</span></div>
    <div class="grid g-2">
      <div class="panel" style="background:var(--card2);margin:0"><h4>${icon("shield")} Класс Защиты: ${d.ac}</h4><div class="muted small">${esc(d.acBest.how)}</div>${d.acOpts.filter(o => o.untrained).map(o => `<div class="small bad-t" style="margin-top:4px">${esc(o.armor.name)}: нет тренированности — носить нельзя без штрафов</div>`).join("")}
        <h4 style="margin-top:14px">Атаки</h4>${d.attacks.filter(a => !a.cantrip).map(a => `<div class="small" style="display:flex;gap:8px;justify-content:space-between;border-bottom:1px dashed var(--line);padding:4px 0"><span>${esc(a.name)}${a.mastery ? ` <span class="badge blue">${esc(a.mastery)}</span>` : ""}</span><span><b>${fmt(a.atk)}</b> · ${esc(a.dmg)} ${esc(a.type.toLowerCase())}</span></div>`).join("")}</div>
      <div class="panel" style="background:var(--card2);margin:0"><h4>${icon("bag")} Инвентарь</h4>${d.inv.items.length ? `<ul class="small" style="padding-left:18px;margin:0">${d.inv.items.map((i, idx) => `<li>${i.qty > 1 ? i.qty + " × " : ""}${esc(i.name)}${i.note ? ` <span class="muted">(${esc(i.note)})</span>` : ""} <span class="muted tiny">— ${i.from}</span>${i.from === "куплено" ? ` <a class="unbuy" title="Убрать покупку и вернуть золото" data-act="unbuy" data-i="${(CH.extraItems || []).indexOf((CH.extraItems || []).find(x => x.uid === i.uid))}">${icon("x")}</a>` : ""}</li>`).join("")}</ul>` : `<div class="muted small">Пока пусто — выберите варианты выше.</div>`}</div>
    </div>
    <details class="feat" style="margin-top:16px" ${UI.shopOpen ? "open" : ""}><summary data-act="shopToggle">${icon("bag")} Лавка: докупить снаряжение за золото</summary><div class="body">${shop}</div></details>
    ${navFoot("equipment", autoBtn("equipment"))}</div>`;
}
function costGp(cost) { if (!cost) return 0; const m = String(cost).replace(/\s/g, "").match(/([\d,.]+)(ЗМ|СМ|ММ|ЭМ|ПМ)/); if (!m) return 0; const n = parseFloat(m[1].replace(",", ".")); return n * ({ "ЗМ": 1, "СМ": 0.1, "ММ": 0.01, "ЭМ": 0.5, "ПМ": 10 }[m[2]] || 1); }
const GROUP_NAMES = { melee_simple_weapon: "Простое рукопашное оружие", ranged_simple_weapon: "Простое дальнобойное оружие", melee_martial_weapon: "Воинское рукопашное оружие", ranged_martial_weapon: "Воинское дальнобойное оружие", ammunition: "Боеприпасы", light_armor: "Лёгкие доспехи", medium_armor: "Средние доспехи", heavy_armor: "Тяжёлые доспехи", shield: "Щиты", item_pack: "Наборы снаряжения", spellcasting_focus: "Заклинательные фокусировки", equipment: "Снаряжение", toolkit: "Инструменты", artisan_tool: "Ремесленные инструменты" };
function shopHtml() {
  if (!UI.shopOpen) return "";
  const q = UI.shopSearch.trim().toLowerCase(); const gold = inventory(CH).gold;
  let items = Object.values(IDX.eq).filter(e => e.cost && (!q || (e.name + " " + (e.en || "")).toLowerCase().includes(q)));
  const groups = {}; items.forEach(e => (groups[e.group] = groups[e.group] || []).push(e));
  return `<div class="search" style="margin-bottom:10px">${icon("sparkle")}<input class="inp" placeholder="Поиск предмета…" value="${esc(UI.shopSearch)}" data-bind="ui.shopSearch"></div><div class="muted small" style="margin-bottom:8px">Золото: <b>${gold} ЗМ</b>. Нажмите «+», чтобы купить (стоимость спишется).</div>
    ${Object.keys(GROUP_NAMES).filter(g => groups[g]).map(g => `<div class="lvl-t">${GROUP_NAMES[g]}</div><div class="spell-list">${groups[g].sort((a, b) => a.name.localeCompare(b.name, "ru")).map(e => `<div class="spell" style="cursor:default"><div><div class="nm">${esc(e.name)}</div><div class="mt">${esc(e.cost)}${e.dmg ? " · " + esc(e.dmg) + " " + esc((e.dmgType || "").toLowerCase()) : ""}${e.ac ? " · КЗ " + (e.group === "shield" ? "+" : "") + e.ac : ""}${e.weight ? " · " + esc(e.weight) : ""}</div></div><button class="btn sm" style="margin-left:auto" data-act="buy" data-id="${e.id}" ${costGp(e.cost) > gold ? "disabled" : ""}>+</button></div>`).join("")}</div>`).join("")}`;
}

// ---------- DETAILS
function viewDetails() {
  const D = CH.details; const S = abilityScores(CH).scores;
  const f = (k, label, ph = "") => `<div><label class="f">${label}</label><input class="inp" data-bind="details.${k}" data-live="1" value="${esc(D[k] || "")}" placeholder="${esc(ph)}"></div>`;
  const ta = (k, label, ph = "") => `<div style="margin-top:12px"><label class="f">${label}</label><textarea class="inp" data-bind="details.${k}" data-live="1" maxlength="${BIO_MAX}" placeholder="${esc(ph)}">${esc(D[k] || "")}</textarea><div class="small muted" style="text-align:right">до ${BIO_MAX} знаков</div></div>`;
  const sugg = [];
  ABILITIES.forEach(a => { const v = S[a.id]; if (v == null) return; if (v >= 14) sugg.push(...AB_DESCRIPTORS[a.id].hi.slice(0, 2)); if (v <= 9) sugg.push(...AB_DESCRIPTORS[a.id].lo.slice(0, 2)); });
  const al = D.alignment || ""; if (/Д$/.test(al) || al === "НД" || al === "ХД" || al === "ПД") sugg.push(...ALIGN_TRAITS.good.slice(0, 2)); if (/^П/.test(al)) sugg.push(...ALIGN_TRAITS.lawful.slice(0, 2)); if (/^Х/.test(al)) sugg.push(...ALIGN_TRAITS.chaotic.slice(0, 2)); if (al === "Н" || /Н$/.test(al)) sugg.push(...ALIGN_TRAITS.neutral.slice(0, 2));
  return `<div class="panel">${stepHead("details", "Личность и внешность", "Придумайте, кто ваш герой: имя, мировоззрение, внешность и история. Здесь нет правильных ответов — только ваша фантазия.")}
    <div class="det-top">
      <div class="det-ava"><div class="avatar" style="width:120px;height:120px;font-size:3rem;border-radius:20px;${D.portrait ? `background-image:url('${D.portrait}')` : ""}">${D.portrait ? "" : esc((CH.name || "?")[0])}</div>
        <label class="btn sm" style="margin-top:8px">${icon("upload")} Портрет<input type="file" accept="image/*" data-act="portrait" hidden></label>${D.portrait ? `<div><button class="btn sm ghost" style="margin-top:6px" data-act="noportrait">Убрать</button></div>` : ""}</div>
      <div><div ${reqAttr("name")}><label class="f">Имя персонажа ${needTag("name")}</label><div class="btn-row"><input class="inp" style="flex:1;min-width:200px;font-size:1.2rem;font-family:var(--ff-head);font-weight:700" data-bind="name" data-live="1" value="${esc(CH.name)}" placeholder="Например, Арден Чернолес"><button class="btn" data-act="rname" data-g="m">${icon("dice")} Мужское</button><button class="btn" data-act="rname" data-g="f">${icon("dice")} Женское</button></div></div>
        <div class="fgrid" style="margin-top:12px">${f("gender", "Пол / местоимения")}${f("age", "Возраст")}${f("height", "Рост")}${f("weight", "Вес")}${f("eyes", "Глаза")}${f("hair", "Волосы")}${f("skin", "Кожа")}${f("faith", "Вера / божество")}</div></div>
    </div>
    <div class="section-t"><h3>Мировоззрение</h3></div>
    <div class="grid g-3">${ALIGNMENTS.map(a => `<div class="card ${D.alignment === a.id ? "sel" : ""}" data-act="setv" data-k="details.alignment" data-v="${a.id}"><h4 style="font-size:1.05rem;padding-right:26px">${a.name} <span class="muted small">(${a.id})</span></h4><p class="small">${esc(a.d)}</p></div>`).join("")}</div>
    <div class="section-t"><h3>Характер</h3></div>
    ${sugg.length ? `<div class="muted small" style="margin-bottom:6px">Подсказки по вашим характеристикам и мировоззрению (нажмите, чтобы добавить):</div><div class="chips">${[...new Set(sugg)].map(w => `<span class="chip" data-act="addTrait" data-v="${esc(w)}">${esc(w)}</span>`).join("")}</div>` : ""}
    ${ta("personality", "Черты характера", "Как ведёт себя ваш герой? Что о нём скажут другие?")}
    <div class="grid g-3" style="margin-top:0">${ta("ideals", "Идеалы", "Во что верит?")}${ta("bonds", "Привязанности", "Кто или что ему дорого?")}${ta("flaws", "Слабости", "Что может его погубить?")}</div>
    ${ta("appearance", "Внешность", "Особые приметы, одежда, манеры…")}
    <div class="section-t"><h3>Предыстория героя</h3></div>
    <div class="hint">${icon("info")}<div>Ответьте на вопросы — так проще придумать прошлое героя. Подумайте, как с ним связаны ваша предыстория${IDX.bg[CH.bgId] ? ` («${IDX.bg[CH.bgId].name}»)` : ""} и вид.</div></div>
    <div class="grid g-2">${BACKSTORY_Q.map((q, i) => `<div><label class="f">${esc(q)}</label><input class="inp" data-bind="details.answers.${i}" data-live="1" value="${esc((D.answers || {})[i] || "")}"></div>`).join("")}</div>
    ${ta("backstory", "История персонажа", "Расскажите своими словами…")}
    ${ta("notes", "Заметки", "Союзники, враги, цели, сокровища…")}
    ${navFoot("details", autoBtn("details", "Придумать за меня"))}</div>`;
}

// ---------- modal
function openModal(title, body, sub = "") {
  closeModal();
  const bgEl = document.createElement("div"); bgEl.className = "modal-bg"; bgEl.id = "modal";
  bgEl.innerHTML = `<div class="modal" role="dialog"><button class="btn icon-btn ghost modal-x" data-act="closeModal">${icon("x")}</button><div class="modal-h"><h3>${title}</h3>${sub ? `<div class="muted small">${sub}</div>` : ""}</div><div class="modal-b">${body}</div></div>`;
  bgEl.addEventListener("click", e => { if (e.target === bgEl) closeModal(); });
  document.body.appendChild(bgEl);
}
function closeModal() { const m = $("#modal"); if (m) m.remove(); }
const CLASS_GEN = { artificer: "Артефактор", bard: "Бард", cleric: "Жрец", druid: "Друид", paladin: "Паладин", ranger: "Следопыт", sorcerer: "Чародей", warlock: "Колдун", wizard: "Волшебник" };
function spellModal(id) {
  const s = IDX.spell[id]; if (!s) return;
  openModal(esc(s.name) + ` <span class="muted small" style="font-family:var(--ff)">${esc(s.en)}</span>`, `
    <div class="spell-meta"><div><b>Время сотворения:</b> ${esc(s.castTime)}</div><div><b>Дистанция:</b> ${esc(s.range)}</div><div><b>Компоненты:</b> ${esc(s.components)}</div><div><b>Длительность:</b> ${esc(s.duration)}</div><div style="grid-column:1/-1"><b>Классы:</b> ${s.classes.map(c => CLASS_GEN[c] || c).join(", ")}${s.subclasses ? `; <b>подклассы:</b> ${esc(s.subclasses)}` : ""}</div></div>
    <div class="rich">${s.html || "<p class='muted'>Описание недоступно.</p>"}</div>
    <div class="tiny muted" style="margin-top:12px">${srcBadge(s.source)} ${esc(DATA.sources[s.source] || "")}</div>`,
    `${s.level ? s.level + "-й уровень" : "Заговор"}, ${esc(s.school)}${s.conc ? " · концентрация" : ""}${s.ritual ? " · ритуал" : ""}`);
}
function featModal(id) {
  const f = IDX.feat[id]; if (!f) return;
  openModal(esc(f.name) + ` <span class="muted small" style="font-family:var(--ff)">${esc(f.en)}</span>`, `<div class="rich">${f.html}</div><div class="tiny muted" style="margin-top:12px">${srcBadge(f.source)} ${esc(DATA.sources[f.source] || "")}</div>`, esc(f.sub || f.catName || ""));
}
function sourcesModal() {
  const cur = CH ? (CH.sources || SETTINGS.sources) : SETTINGS.sources;
  openModal("Книги и источники", `<div class="hint">${icon("info")}<div>По умолчанию используется только <b>Книга игрока 2024</b> — этого более чем достаточно для первой игры. Другие официальные книги добавляют подклассы, предыстории, виды, черты и заклинания. Спросите Мастера, что разрешено в вашей игре.</div></div>
    ${Object.entries(DATA.sources).map(([k, v]) => `<div class="src-toggle ${cur.includes(k) ? "on" : ""}" data-act="srcToggle" data-v="${k}"><span class="sw"></span><div><b>${esc(v)}</b> ${srcBadge(k)}<div class="muted small">${srcCount(k)}</div></div></div>`).join("")}`);
}
function srcCount(k) {
  const n = (a) => a.filter(x => x.source === k).length;
  const subs = DATA.classes.reduce((s, c) => s + c.subclasses.filter(x => x.source === k).length, 0);
  return [subs && subs + " подкл.", n(DATA.species) && n(DATA.species) + " видов", n(DATA.backgrounds) && n(DATA.backgrounds) + " предыст.", n(DATA.feats) && n(DATA.feats) + " черт", n(DATA.spells) && n(DATA.spells) + " закл.", k === "EFA" && "класс Артефактор"].filter(Boolean).join(" · ");
}
