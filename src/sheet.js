// ===== Character sheet =====
function viewSheet() {
  const d = derive(CH); const vr = validate(CH); const td = todos(CH); const warns = vr.filter(i => i.sev === "warning"); const infos = vr.filter(i => i.sev === "info");
  return `<div class="sheet-wrap">
    <div class="sheet-tools no-print">
      <button class="btn primary" data-act="pdf" title="Скачать лист персонажа файлом PDF (A4)">${icon("download")} Скачать PDF</button>
      <button class="btn" data-act="print">${icon("print")} Печать</button>
      <label class="print-full" title="Что войдёт в PDF и в печать">Вариант <select class="inp sm" id="exportMode" data-bind="ui.exportMode">${EXPORT_MODES.map(m => `<option value="${m.id}" ${(UI.exportMode || "cards") === m.id ? "selected" : ""}>${m.name}</option>`).join("")}</select></label>
      <button class="btn" data-act="export" title="Файл персонажа (.json), чтобы потом открыть его на этом сайте">${icon("save")} Сохранить файл</button>
      <button class="btn" data-act="sharelink">${icon("link")} Ссылка на персонажа</button>
      <button class="btn ghost" data-act="go" data-step="class">${icon("feather")} Редактировать</button>
      <button class="btn ghost" data-act="dup">Копия</button>
      ${td.length ? `<span class="small draft-badge" title="Есть ошибки — лист будет помечен как черновик">Черновик</span>` : `<span class="small" style="margin-left:auto;display:inline-flex;align-items:center;gap:5px;color:var(--jade)">${icon("check")} Персонаж заполнен корректно</span>`}
    </div>
    ${td.length ? sheetNeedHtml(td) : ""}
    ${warns.length || infos.length ? `<details class="sheet-warn no-print" ${warns.length ? "open" : ""}><summary>${icon("info")} ${warns.length ? "Предупреждения: " + warns.length : ""}${warns.length && infos.length ? " · " : ""}${infos.length ? "Пояснения: " + infos.length : ""}</summary>${[...warns, ...infos].map(i => `<div class="sw-i ${i.sev}"><b>${esc(i.title)}</b>${i.reason ? " — " + esc(i.reason) : ""}${i.cur != null && i.cur !== "" ? ` <span class="muted">(сейчас: ${esc(i.cur)}${i.allowed != null ? ", нужно: " + esc(i.allowed) : ""})</span>` : ""}${i.key && i.step !== "sheet" ? ` <a class="need-link sm" data-act="need" data-step="${i.step}" data-k="${esc(i.key)}">перейти</a>` : ""}</div>`).join("")}</details>` : ""}
    ${autoStatusHtml(d)}
    ${explainHtml(d)}
    ${sheetHtml(d)}
  </div>`;
}
// второй показатель: насколько механики персонажа автоматизированы (не путать с корректностью заполнения)
function autoStatusHtml(d) {
  const a = automationStatus(d); if (!a) return "";
  const head = a.full ? "Все механики персонажа автоматизированы" : "Автоматизация частичная" + (a.manual.length ? " — вручную: " + a.manual.length : "");
  return `<details class="sheet-warn auto-st no-print"><summary>${icon(a.full ? "check" : "info")} ${head}${a.unconfirmed ? " · не сверено с первоисточником (" + esc(a.src) + ")" : ""}</summary>
    <div class="small" style="margin:6px 0">Это отдельный показатель: персонаж может быть заполнен корректно, но часть умений сайт только описывает — их числа и эффекты учитывайте сами по тексту умения.${a.unconfirmed ? " Класс или подкласс не из Книги игрока 2024: перенос правил не сверен, проверяйте по книге." : ""}</div>
    ${a.manual.length ? a.manual.map(m => `<div class="sw-i info"><b>${esc(m.name)}</b> <span class="small">${esc(m.from)}, ур. ${m.lv} — только описание</span></div>`).join("") : '<div class="small">Все умения класса и подкласса посчитаны в листе.</div>'}
  </details>`;
}
// что ещё не выбрано — над листом (не печатается)
function sheetNeedHtml(td) {
  const groups = STEPS.map(s => ({ s, items: td.filter(t => t.step === s.id) })).filter(g => g.items.length);
  return `<div class="sheet-need no-print">
    ${(() => { const bad = td.filter(t => t.kind !== "missing"); const miss = td.length - bad.length; return `<div class="sn-head">${icon("info")}<div><b>${bad.length ? "Ошибки: " + bad.length + (miss ? " · не выбрано: " + miss : "") : "Лист заполнен не полностью — не выбрано: " + td.length}</b><div class="small">Нажмите на пункт, чтобы перейти к нему. ${bad.length ? "«Исправить» уберёт недопустимое и лишнее (оно сохранится и вернётся, когда снова станет доступно) и дозаполнит недостающее." : "Или заполните недостающее рекомендуемыми вариантами."}</div></div>${bad.length ? `<button class="btn sm" data-act="fixall">${icon("wand")} Исправить</button>` : `<button class="btn sm" data-act="autoall">${icon("wand")} Доделать автоматически</button>`}</div>`; })()}
    <div class="sn-list">${groups.map(g => `<div class="sn-g"><span class="sn-st" data-act="go" data-step="${g.s.id}">${g.s.title}</span><div class="sn-items">${g.items.map(t => `<span class="need-link" data-act="need" data-step="${t.step}" data-k="${esc(t.key)}">${esc(t.text)}${t.max != null ? ` <span class="n ${t.kind === "excess" || t.kind === "invalid" ? "over" : ""}">${t.n}/${t.max}</span>` : ""}</span>`).join("")}</div></div>`).join("")}</div>
  </div>`;
}
// варианты экспорта PDF / печати
const EXPORT_MODES = [
  { id: "compact", name: "Компактный (1 лист + магия)", parts: ["main", "spells"] },
  { id: "full", name: "Полный лист", parts: ["main", "features", "spells", "creatures", "gear"] },
  { id: "cards", name: "Лист + карточки умений и заклинаний", parts: ["main", "features", "spells", "creatures", "gear", "cards"] },
  { id: "guide", name: "Лист + памятка новичка + карточки", parts: ["main", "features", "spells", "creatures", "gear", "guide", "cards"] },
  { id: "eco", name: "Экономичный ч/б (лист + карточки)", parts: ["main", "features", "spells", "creatures", "gear", "cards"], eco: true },
];
const exportMode = () => EXPORT_MODES.find(m => m.id === (UI.exportMode || "cards")) || EXPORT_MODES[2];
function parseWeight(w) { const m = String(w || "").replace(",", ".").match(/([\d.]+)\s*фнт/); return m ? +m[1] : 0; }
// «Как посчитано» — пояснения к числам (только на экране)
function explainHtml(d) {
  if (!d.cls) return "";
  const row = (t, v, how) => `<tr><td>${esc(t)}</td><td class="num"><b>${esc(v)}</b></td><td class="small">${esc(how)}</td></tr>`;
  const sk = SKILL_IDS.map(k => row(SKILLS[k].name, fmt(d.skills[k].val), partsText(d.skills[k].parts))).join("");
  return `<details class="sheet-explain no-print"><summary>${icon("info")} Как посчитаны числа</summary><table class="sh-table">
    ${row("Класс Защиты", d.ac, d.acBest.how + (d.acOpts.length > 1 ? " · другие варианты: " + d.acOpts.filter(o => o !== d.acBest && !o.untrained).map(o => o.ac + " (" + o.how + ")").join("; ") : "") + (d.acNotes.length ? " · " + d.acNotes.join("; ") : ""))}
    ${d.hp ? row("Хиты", d.hp, d.hpParts.join("; ")) : ""}
    ${row("Инициатива", fmt(d.init), partsText(d.initParts))}
    ${row("Скорость", d.speed + " фт.", ["вид: " + speciesSpeed(d.sp, d.ch.sp.variant), ...d.speedNotes].join("; "))}
    ${row("Бонус владения", fmt(d.pb), "по уровню: +2 на 1–4, +3 на 5–8, +4 на 9–12, +5 на 13–16, +6 на 17–20")}
    ${d.cast ? row("Сл заклинаний", d.spellDC, "8 + бонус владения " + fmt(d.pb) + " + " + AB[d.cast.ab].name + " " + fmt(d.spellMod)) + row("Атака заклинанием", fmt(d.spellAtk), "бонус владения " + fmt(d.pb) + " + " + AB[d.cast.ab].name + " " + fmt(d.spellMod)) : ""}
    ${ABILITIES.map(a => row("Спасбросок: " + a.name, fmt(d.saves[a.id].val), partsText(d.saves[a.id].parts))).join("")}
    ${sk}
    ${row("Пассивное восприятие", d.passive, "10 + Восприятие " + fmt(d.skills.perception.val))}
  </table></details>`;
}
function sheetHtml(d) {
  const ch = d.ch; const c = d.cls; const D = ch.details;
  const al = ALIGNMENTS.find(a => a.id === D.alignment);
  const head = `<div class="sh-head">
    <div class="sh-portrait" style="${D.portrait ? `background-image:url('${D.portrait}')` : ""}">${D.portrait ? "" : esc((ch.name || "?")[0])}</div>
    <div><div class="sh-name${(ch.name || "").length > 44 ? " vlong" : (ch.name || "").length > 26 ? " long" : ""}">${esc(ch.name || "Безымянный герой")}</div>
      <div class="sh-line">
        <span><b>Класс</b>${c ? esc(c.name) : "—"}${d.sub ? " · " + esc(d.sub.name) : ""}</span>
        <span><b>Вид</b>${d.sp ? esc(d.sp.name) + (ch.sp.variant && d.sp.variants.length ? " (" + esc((d.sp.variants.find(v => v.id === ch.sp.variant) || {}).name || "") + ")" : "") : "—"}</span>
        <span><b>Предыстория</b>${d.bg ? esc(d.bg.name) : "—"}</span>
        <span><b>Мировоззрение</b>${al ? esc(al.name) : "—"}</span>
        <span><b>Размер</b>${SIZE_NAMES[d.size] || "—"}</span>
        <span><b>Опыт</b>${XP_BY_LEVEL[ch.level].toLocaleString("ru-RU")}${ch.level < 20 ? " / " + XP_BY_LEVEL[ch.level + 1].toLocaleString("ru-RU") : ""}</span>
      </div></div>
    <div class="sh-lvl"><div class="l">Уровень</div><div class="v">${ch.level}</div></div>
  </div>`;
  const combat = `<div class="sh-combat">
    <div class="stat-box shield-box"><div class="l">Класс Защиты</div><div class="v">${c ? d.ac : "—"}</div><div class="n">${esc(d.acBest.how)}</div></div>
    <div class="stat-box big"><div class="l">Хиты (макс.)</div><div class="v">${d.hp || "—"}</div><div class="n">${d.hpParts ? esc(d.hpParts.slice(1).join(", ")) : ""}</div></div>
    <div class="stat-box"><div class="l">Кости хитов</div><div class="v">${d.hitDice || "—"}</div><div class="n">потрачено: ____</div></div>
    <div class="stat-box"><div class="l">Инициатива</div><div class="v">${fmt(d.init)}</div></div>
    <div class="stat-box"><div class="l">Скорость</div><div class="v">${d.speed}</div><div class="n">футов${Object.keys(d.speeds || {}).length ? "; " + Object.entries(d.speeds).map(([k, v]) => SPEED_NAMES[k] + " " + v).join(", ") : ""}${d.speedNotes.length ? "; " + esc(d.speedNotes.join(", ")) : ""}</div></div>
    <div class="stat-box"><div class="l">Бонус владения</div><div class="v">${fmt(d.pb)}</div></div>
    <div class="stat-box"><div class="l">Пасс. восприятие</div><div class="v">${d.passive}</div></div>
    <div class="stat-box"><div class="l">Героич. вдохновение</div><div class="v"><span class="inspo"></span></div></div>
  </div>
  <div class="sh-track">
    <div class="trk"><div class="l">Текущие хиты</div><div class="wr"></div></div>
    <div class="trk"><div class="l">Временные хиты</div><div class="wr"></div></div>
    <div class="trk ds"><div class="l">Спасброски от смерти</div><div class="dsr"><span>успех</span>${"<i></i>".repeat(3)}</div><div class="dsr"><span>провал</span>${"<i></i>".repeat(3)}</div></div>
  </div>`;
  const abs = `<div class="sh-abs">${ABILITIES.map(a => {
    const sc = d.S[a.id]; const sv = d.saves[a.id]; const chk = d.checks[a.id];
    const skills = SKILL_IDS.filter(k => SKILLS[k].ab === a.id);
    return `<div class="sh-ab"><div class="sh-ab-h"><span class="nm">${a.name}</span><span class="sc">${sc ?? "—"}</span><span class="md">${sc != null ? fmt(d.M[a.id]) : "—"}</span></div>
      <div class="sh-sk"><div class="sh-sk-r save" title="${esc(partsText(sv.parts))}"><span class="dot ${sv.prof ? "on" : ""}"></span><span class="val">${fmt(sv.val)}</span><span>Спасбросок</span></div>
      ${chk.val !== d.M[a.id] ? `<div class="sh-sk-r" title="${esc(partsText(chk.parts))}"><span class="dot"></span><span class="val">${fmt(chk.val)}</span><span>Проверка ${a.gen}</span><span class="nt">${esc(chk.parts.slice(1).map(p => p.t).join(", "))}</span></div>` : ""}
      ${skills.map(k => { const s = d.skills[k]; const dis = k === "stealth" && d.acBest.armor && d.acBest.armor.stealthDis; return `<div class="sh-sk-r" title="${esc(partsText(s.parts))}"><span class="dot ${s.exp ? "exp" : s.prof ? "on" : ""}"></span><span class="val">${fmt(s.val)}</span><span>${SKILLS[k].name}</span>${s.note.length || dis ? `<span class="nt">${esc([...s.note, dis ? "помеха в доспехе" : ""].filter(Boolean).join(", "))}</span>` : ""}</div>`; }).join("")}</div></div>`;
  }).join("")}
  <div class="sh-box"><h4>Пассивные проверки</h4><div class="small">Восприятие <b>${d.passive}</b> · Расследование <b>${d.passiveInv}</b> · Проницательность <b>${d.passiveIns}</b></div><div class="tiny muted legend"><span class="dot"></span> нет владения <span class="dot on"></span> владение <span class="dot exp"></span> экспертность</div></div>
  </div>`;
  const atk = `<div class="sh-box"><h4>Оружие и атакующие заговоры</h4><table class="sh-table"><tr><th>Название</th><th>Атака / Сл</th><th>Урон</th><th>Заметки</th></tr>
    ${d.attacks.map(a => `<tr><td><b>${a.spell ? `<span style="cursor:pointer" data-act="spell" data-id="${a.spell.id}">${esc(a.name)}</span>` : esc(a.name)}</b>${a.prof === false ? ' <span class="muted tiny">(без владения)</span>' : ""}</td><td class="num">${a.atk != null ? fmt(a.atk) : ""}${a.dc ? (a.atk != null ? " / " : "") + "Сл " + a.dc : ""}</td><td class="mono">${esc(a.dmg)} ${esc((a.type || "").toLowerCase())}</td><td class="small">${[a.mastery ? "Мастерство: " + a.mastery : "", ...(a.props || []), ...(a.notes || [])].filter(Boolean).map(esc).join(", ")}</td></tr>`).join("")}</table></div>`;
  const res = d.resources.length ? `<div class="sh-box sh-res"><h4>Ресурсы класса</h4><div class="sh-tags">${d.resources.map(r => { const n = parseInt(r.val, 10); return `<span class="sh-tag"><b>${esc(r.name)}:</b> ${esc(r.val)}${n > 0 && n <= 10 && /^\d+$/.test(String(r.val)) ? ` <span class="cbxs">${'<span class="cbx"></span>'.repeat(n)}</span>` : ""}</span>`; }).join("")}</div></div>` : "";
  const at = [...d.armorTraining].map(x => ARMOR_NAMES[x]);
  const wpn = [...d.weaponProf].map(x => WEAPON_NAMES[x]);
  const masteries = (ch.masteries || []).map(id => IDX.eq[id]).filter(Boolean).map(e => `${e.name} (${e.mastery})`);
  const defs = [["Сопротивления", d.resist], ["Сопротивления при условии", (d.condResist || []).map(x => x.type + " — " + x.cond + " (" + x.src + ")")], ["Иммунитеты", d.condImm], ["Чувства", d.senses], ["Сл умений", (d.classDCs || []).map(x => x.name + " " + x.dc)], ["Ситуативно", d.situational]].filter(x => x[1] && x[1].length);
  const prof = `<div class="sh-box sh-prof"><h4>Владения, языки и защиты</h4><table class="sh-table">
    <tr><td style="width:150px"><b>Доспехи</b></td><td>${at.join(", ") || "нет"}</td></tr>
    <tr><td><b>Оружие</b></td><td>${wpn.join(", ") || "—"}</td></tr>
    ${masteries.length ? `<tr><td><b>Оружейное мастерство</b></td><td>${esc(masteries.join(", "))}</td></tr>` : ""}
    <tr><td><b>Инструменты</b></td><td>${esc(compactTools(d.tools) || "—")}</td></tr>
    <tr><td><b>Языки</b></td><td>${esc(d.languages.join(", "))}</td></tr>
    ${defs.map(([t, v]) => `<tr><td><b>${t}</b></td><td>${esc(v.join("; "))}</td></tr>`).join("")}</table></div>`;
  // способности
  const featList = d.features.map(f => `<details class="sh-feat"><summary><span class="lv">${f.level}</span>${esc(f.title)}<span class="s">${esc(f.src)}</span></summary><div class="rich">${f.html}</div></details>`).join("");
  const spTraits = d.spTraits.map(t => `<details class="sh-feat ${t.active ? "" : "inactive"}"><summary>${t.active ? "" : `<span class="lv" title="Станет доступно на ${t.minLevel}-м уровне">${t.minLevel}</span>`}${esc(t.name)}${t.active ? "" : ` <span class="muted tiny">— с ${t.minLevel}-го уровня, пока недоступно</span>`}<span class="s">${esc(d.sp.name)}</span></summary><div class="rich">${t.html}</div></details>`).join("");
  const feats = d.feats.map(f => `<details class="sh-feat"><summary>${esc(f.feat.name)}${featChoiceSummary(ch, f)}<span class="s">${esc([f.feat.catName, f.from].filter((x, i, arr) => x && arr.indexOf(x) === i).join(" · "))}</span></summary><div class="rich">${f.feat.html}</div></details>`).join("");
  const extraOpts = [
    ...(ch.invocations || []).map(n => ({ n, list: DATA.special["warlock/invocations"], t: "Воззвание" })),
    ...(ch.metamagic || []).map(n => ({ n, list: DATA.special["sorcerer/metamagic"], t: "Метамагия" })),
    ...(ch.maneuvers || []).map(n => ({ n, list: DATA.special["fighter/maneuvers"], t: "Приём" })),
  ].map(o => { const it = (o.list || []).find(x => x.name === o.n); return it ? `<details class="sh-feat"><summary>${esc(it.name)}<span class="s">${o.t}</span></summary><div class="rich">${it.req ? `<p><i>${esc(it.req)}</i></p>` : ""}${it.html}</div></details>` : ""; }).join("");
  const order = c && c.meta.order && c.meta.order.options.find(o => o.id === ch.order);
  const subLine = subChoiceSpecs(ch).map(s => { const v = (ch.subOpt || {})[s.key]; if (v == null || (Array.isArray(v) && !v.length)) return ""; const txt = s.type === "single" ? (s.options.find(o => o.id === String(v)) || {}).name : (v || []).map(x => s.optName ? s.optName(x) : (SKILLS[x] || {}).name || x).join(", "); return `<div class="sh-feat"><b>${esc(s.label)}:</b> ${esc(txt || "—")}</div>`; }).join("");
  // снаряжение
  const inv = d.inv; let wt = 0; inv.items.forEach(i => { const e = i.id && IDX.eq[i.id]; wt += (e ? parseWeight(e.weight) : 0) * (i.qty || 1); });
  const cap = (d.S.str || 0) * 15 * (d.size === "L" ? 2 : 1);
  const equip = `<div class="sh-box"><h4>Снаряжение</h4>${inv.items.length ? `<div class="small inv-cols">${inv.items.map(i => { const e = i.id && IDX.eq[i.id]; const worn = e && (d.acBest.armor === e || (e.group === "shield" && d.acBest.shield)); return `<div><span class="cbx ${worn ? "on" : ""}"></span>${i.qty > 1 ? i.qty + " × " : ""}${esc(i.name)}${worn ? ' <span class="muted">(надето)</span>' : ""}${i.note ? ` <span class="muted">(${esc(i.note)})</span>` : ""}${e && e.weight ? ` <span class="muted tiny">${esc(e.weight)}</span>` : ""}</div>`; }).join("")}</div>` : `<div class="muted small">—</div>`}
    <div class="small" style="margin-top:6px">Вес: <b>${Math.round(wt * 10) / 10}</b> фнт. · Грузоподъёмность: <b>${cap}</b> фнт. (Сила × 15) · Толкать/тянуть/поднимать: ${cap * 2} фнт.</div>
    <div class="coins" style="margin-top:10px">${[["ММ", 0], ["СМ", 0], ["ЭМ", 0], ["ЗМ", Math.floor(inv.gold)], ["ПМ", 0]].map(([l, v]) => `<div class="coin"><div class="l">${l}</div><div class="v">${l === "СМ" ? Math.round((inv.gold % 1) * 10) || "" : v || ""}</div></div>`).join("")}</div>
    <div class="sh-lines" style="margin-top:8px">${'<div class="ln"></div>'.repeat(4)}</div></div>`;
  const pers = [["Черты характера", D.personality], ["Идеалы", D.ideals], ["Привязанности", D.bonds], ["Слабости", D.flaws]];
  const looks = [["Пол", D.gender], ["Возраст", D.age], ["Рост", D.height], ["Вес", D.weight], ["Глаза", D.eyes], ["Волосы", D.hair], ["Кожа", D.skin], ["Вера", D.faith]].filter(x => x[1]);
  const answers = BACKSTORY_Q.map((q, i) => (D.answers || {})[i] ? `<p><b>${esc(q)}</b> ${esc(D.answers[i])}</p>` : "").join("");
  const pMain = `<div class="page" data-part="main">${head}${combat}<div class="sh-cols">${abs}<div>${atk}${res}${prof}</div></div></div>`;
  const pFeat = `<div class="page" data-part="features"><h2 class="pg-t">Способности и особенности</h2>${abilitiesBox(d)}<div class="sh-cols eq"><div>
      <div class="sh-box"><h4>Умения класса${d.sub ? " и подкласса" : ""}</h4>${order ? `<div class="sh-feat"><b>${esc(c.meta.order.feature)}: ${esc(order.name)}</b> <span class="muted small">— ${esc(order.short)}</span></div>` : ""}${subLine}${featList || '<div class="muted small">—</div>'}${extraOpts}</div></div><div>
      <div class="sh-box"><h4>Особенности вида</h4>${speciesChoiceLine(ch, d)}${spTraits || '<div class="muted small">—</div>'}</div>
      <div class="sh-box"><h4>Черты</h4>${feats || '<div class="muted small">—</div>'}</div></div></div></div>`;
  const pGear = `<div class="page" data-part="gear"><h2 class="pg-t">Снаряжение и личность</h2><div class="sh-2"><div>${equip}
      <div class="sh-box"><h4>Внешность</h4>${looks.length ? `<div class="sh-tags" style="margin-bottom:8px">${looks.map(l => `<span class="sh-tag"><b>${l[0]}:</b> ${esc(l[1])}</span>`).join("")}</div>` : ""}<div class="sh-note">${esc(D.appearance || "")}</div></div>
      ${pers.map(p => `<div class="sh-box"><h4>${p[0]}</h4><div class="sh-note">${esc(p[1] || "")}</div></div>`).join("")}
    </div><div>
      <div class="sh-box"><h4>Предыстория: ${d.bg ? esc(d.bg.name) : ""}</h4>${d.bg ? `<div class="rich small">${d.bg.desc}</div>` : ""}${answers ? `<div class="small" style="margin-top:8px">${answers}</div>` : ""}<div class="sh-note" style="margin-top:8px">${esc(D.backstory || "")}</div></div>
      <div class="sh-box"><h4>Заметки</h4><div class="sh-note">${esc(D.notes || "")}</div><div class="sh-lines">${'<div class="ln"></div>'.repeat(8)}</div></div>
    </div></div>
    <div class="foot">Создано в «Свитке героя» · правила D&amp;D 2024 · тексты: next.dnd.su</div></div>`;
  return `<div class="sheet">${pMain}${pFeat}${spellPage(d)}${creaturesPage(d)}${pGear}${guideHtml(d)}${cardsHtml(d)}</div>`;
}

// ---------- карточки для PDF и печати: одинаковые карты 62×87 мм, по 9 на лист A4
// cardsHtml даёт «исходники» карт (.pc-src); раскладку по картам и листам делает layoutCards (src/pdf.js),
// длинный текст переносится на следующую карту с пометкой «2/3».
function cardsHtml(d) {
  const ch = d.ch; const ab = [], sp = [];
  const who = esc((ch.name || "Персонаж") + ", " + ch.level + " ур.");
  const card = o => `<div class="pc-src" data-k="${o.k}"><div class="pcard-h"><div class="pcard-type">${esc(o.type)}</div><div class="pcard-name">${esc(o.name)}</div>${o.lv != null ? `<div class="pcard-lv">${o.lv}</div>` : ""}</div>${o.st ? `<div class="pcard-st">${o.st}</div>` : ""}<div class="pcard-b rich">${o.html || ""}</div><div class="pcard-f"><span>${o.foot || who}</span><span class="pcard-n"></span></div></div>`;
  const cell = (label, val, full) => `<div class="${full ? "full" : ""}"><i>${label}</i><b>${esc(val)}</b></div>`;
  const has = h => stripTags(h || "").trim();
  d.features.filter(f => has(f.html)).forEach(f => ab.push(card({ k: "class", type: "Умение · " + (f.src || "класс"), name: f.title, lv: f.level, html: f.html })));
  if (d.sp) d.spTraits.filter(t => t.active && has(t.html)).forEach(t => ab.push(card({ k: "species", type: "Особенность вида · " + d.sp.name, name: t.name || "Особенность", html: t.html })));
  d.feats.forEach(f => {
    const fc = fch(ch, f); const chosen = [];
    if (fc.ab) chosen.push("+1 " + AB[fc.ab].name);
    (fc.picks || []).forEach(x => chosen.push(SKILLS[x] ? SKILLS[x].name : x));
    (fc.tools || []).forEach(x => chosen.push(x.replace(/^[^:]+:\s*/, "")));
    if (fc.skill) chosen.push(SKILLS[fc.skill].name); if (fc.exp) chosen.push("экспертность: " + SKILLS[fc.exp].name);
    const cat = f.feat.catName || ""; const from = f.from && f.from !== cat ? f.from : "";
    const st = (from ? cell("Получено", from, 1) : "") + (f.feat.req ? cell("Требования", f.feat.req.replace(/^Требования:\s*/, ""), 1) : "") + (chosen.length ? cell("Выбрано", chosen.join(", "), 1) : "");
    ab.push(card({ k: "feat", type: /черт/i.test(cat) ? cat : "Черта" + (cat ? " · " + cat : ""), name: f.feat.name, st, html: f.feat.html }));
  });
  [...(ch.invocations || []).map(n => ({ n, list: DATA.special["warlock/invocations"], t: "Таинственное воззвание" })),
   ...(ch.metamagic || []).map(n => ({ n, list: DATA.special["sorcerer/metamagic"], t: "Метамагия" })),
   ...(ch.maneuvers || []).map(n => ({ n, list: DATA.special["fighter/maneuvers"], t: "Боевой приём" }))].forEach(o => {
    const it = (o.list || []).find(x => x.name === o.n); if (!it) return;
    ab.push(card({ k: "option", type: o.t, name: it.name, st: it.req ? cell("Требования", it.req.replace(/^Требования:\s*/, ""), 1) : "", html: it.html }));
  });
  const byM = {}; (ch.masteries || []).map(id => IDX.eq[id]).filter(e => e && e.mastery).forEach(e => (byM[e.mastery] = byM[e.mastery] || []).push(e.name));
  Object.keys(byM).forEach(mn => {
    const re = /<p><b>Мастерство:?<\/b>:?\s*[^.<]*\.\s*([\s\S]*?)<\/p>|<p><b>Мастерство: [^<]*<\/b>\.?\s*([\s\S]*?)<\/p>/; const src = Object.values(IDX.eq).find(e => e.mastery === mn && re.test(e.html || "")); const mm = src && src.html.match(re); const m = mm && [0, mm[1] || mm[2]];
    ab.push(card({ k: "mastery", type: "Оружейное мастерство", name: mn, st: cell("Оружие", byM[mn].join(", "), 1), html: m ? `<p>${m[1]}</p>` : "" }));
  });
  d.spellsKnown.slice().sort((a, b) => a.spell.level - b.spell.level || a.spell.name.localeCompare(b.spell.name, "ru")).forEach(k => {
    const s = k.spell; const a = k.ab || (d.cast && d.cast.ab);
    const mat = (s.components || "").match(/^(.*?)\s*\((.+)\)\s*$/);
    const st = cell("Время", (s.castTime || "—") + (s.ritual ? " или ритуал" : "")) + cell("Дистанция", s.range || "—") + cell("Компоненты", mat ? mat[1] : (s.components || "—")) + cell("Длительность", s.duration || "—");
    const prep = s.level === 0 ? "" : k.always ? "всегда подготовлено" : k.book && !k.prepared ? "в книге" : "подготовлено";
    const nums = a && d.M[a] != null ? `${AB[a].short} · Сл ${8 + d.pb + d.M[a]} · атака ${fmt(d.pb + d.M[a])}` : "";
    sp.push(card({ k: "spell", type: (s.level ? s.level + " уровень" : "Заговор") + " · " + s.school + (s.conc ? " · К" : "") + (s.ritual ? " · Р" : ""), name: s.name, lv: s.level || "0", st,
      html: (mat ? `<p class="pcard-mat">М: ${esc(mat[2])}</p>` : "") + s.html, foot: esc([k.src, prep, nums].filter(Boolean).join(" · ")) }));
  });
  const sec = (id, title, items) => items.length ? `<div class="pc-sec" data-cap="${esc(title)}" data-who="${who}">${items.join("")}</div>` : "";
  return `<div class="cards-wrap">${sec("ab", "Карточки умений", ab)}${sec("sp", "Карточки заклинаний", sp)}</div>`;
}
function speciesChoiceLine(ch, d) { const p = []; if (ch.sp.ancestry) p.push("Наследие: " + ch.sp.ancestry); if (ch.sp.spAbility) p.push("Заклинательная хар-ка: " + AB[ch.sp.spAbility].name); Object.keys(ch.sp).filter(k => k.startsWith("skill_") && ch.sp[k]).forEach(k => p.push("Навык: " + SKILLS[ch.sp[k]].name)); return p.length ? `<div class="small muted" style="margin-bottom:4px">${esc(p.join(" · "))}</div>` : ""; }
function choiceNote(ch) { const p = []; if (ch.sp.ancestry) p.push(ch.sp.ancestry); if (ch.sp.spAbility) p.push("закл. хар-ка: " + AB[ch.sp.spAbility].name); return p.length ? " · " + esc(p.join(", ")) : ""; }
function compactTools(list) { // "Музыкальный инструмент: Лютня, Музыкальный инструмент: Флейта" -> "Музыкальные инструменты: Лютня, Флейта"
  const groups = {}; const order = [];
  list.forEach(t => { const m = t.match(/^([^:]+):\s*(.+)$/); const k = m ? m[1] : t; if (!groups[k]) { groups[k] = []; order.push(k); } if (m) groups[k].push(m[2]); });
  const plural = { "Музыкальный инструмент": "Музыкальные инструменты", "Игровой набор": "Игровые наборы" };
  return order.map(k => groups[k].length ? (groups[k].length > 1 ? (plural[k] || k) : k) + ": " + groups[k].join(", ") : k).join("; ");
}
function featChoiceSummary(ch, f) {
  const fc = fch(ch, f); const p = [];
  if (fc.ab) p.push("+1 " + AB[fc.ab].short);
  if (fc.picks && fc.picks.length) p.push(fc.picks.map(x => SKILLS[x] ? SKILLS[x].name : x).join(", "));
  if (fc.tools && fc.tools.length) p.push(fc.tools.map(x => x.replace(/^[^:]+:\s*/, "")).join(", "));
  if (fc.skill) p.push(SKILLS[fc.skill].name); if (fc.exp) p.push("эксп.: " + SKILLS[fc.exp].name);
  return p.length ? ` <span class="muted small" style="font-weight:500">(${esc(p.join("; "))})</span>` : "";
}
function spellShort(s) { const t = stripTags(s.html).replace(/^М:[^.]*\.\s*/, ""); const m = t.match(/^(.{40,170}?[.!?])(\s|$)/); return m ? m[1] : t.slice(0, 150) + (t.length > 150 ? "…" : ""); }
function spellScales(s) { return /Улучшение заговора|Использование ячейки более высокого уровня|ячейки (?:заклинаний )?более высокого уровня/i.test(stripTags(s.html)); }
function spellFree(k) { return k.spell.level > 0 && (k.species || k.feat) ? "1 раз за Долгий отдых без ячейки" : ""; }
function spellPage(d) {
  const ch = d.ch; const ci = d.cast; const list = d.spellsKnown;
  if (!ci && !list.length) return "";
  const byLv = {}; list.forEach(k => (byLv[k.spell.level] = byLv[k.spell.level] || []).push(k));
  const slots = ci ? (ci.pact ? `<div class="slot"><div class="l">Договор · ${ci.pact.level} ур. <span class="tiny">(короткий отдых)</span></div><div class="c">${"<i></i>".repeat(ci.pact.n)}</div></div>${(ci.arcanum || []).map(l => `<div class="slot"><div class="l">Арканум ${l} ур.</div><div class="c"><i></i></div></div>`).join("")}` : ci.slots.map((v, i) => v ? `<div class="slot"><div class="l">${i + 1} уровень</div><div class="c">${"<i></i>".repeat(v)}</div></div>` : "").join("")) : "";
  const abs = [...new Set(list.map(k => k.ab).filter(Boolean))].filter(a => !ci || a !== ci.ab);
  const head = ci ? `<div class="sh-combat" style="grid-template-columns:repeat(4,1fr)">
    <div class="stat-box"><div class="l">Заклинательная хар-ка</div><div class="v" style="font-size:1.4rem">${AB[ci.ab].name}</div></div>
    <div class="stat-box"><div class="l">Модификатор</div><div class="v">${fmt(d.spellMod)}</div></div>
    <div class="stat-box big"><div class="l">Сл спасброска</div><div class="v">${d.spellDC}</div></div>
    <div class="stat-box big"><div class="l">Бонус атаки</div><div class="v">${fmt(d.spellAtk)}</div></div></div>` : "";
  const other = abs.length ? `<div class="small" style="margin:4px 0 8px">Заклинания из других источников: ${abs.map(a => `${AB[a].name} — Сл <b>${8 + d.pb + d.M[a]}</b>, атака <b>${fmt(d.pb + d.M[a])}</b>`).join("; ")}</div>` : "";
  return `<div class="page" data-part="spells"><h2 class="pg-t">Магия</h2>${head}${other}
    ${slots ? `<div class="sh-box"><h4>Ячейки заклинаний <span class="tiny muted">— отмечайте потраченные; восстанавливаются после ${ci.pact ? "Короткого или Долгого" : "Долгого"} отдыха</span></h4><div class="slots">${slots}</div><div class="conc-box">Концентрация на: <span class="wr"></span></div></div>` : ""}
    <div class="sh-box"><h4>Заклинания</h4><div class="muted tiny" style="margin-bottom:6px">● — подготовлено / всегда доступно · ○ — в книге, не подготовлено · К — концентрация · Р — ритуал · ↑ — усиливается с уровнем ячейки или персонажа</div>
    ${Object.keys(byLv).sort((a, b) => a - b).map(lv => `<div class="sh-spell-lv">${lv == 0 ? "Заговоры" : lv + "-й уровень"}</div>${byLv[lv].sort((a, b) => a.spell.name.localeCompare(b.spell.name, "ru")).map(k => { const s = k.spell; const prep = s.level === 0 || k.prepared || k.always; const free = spellFree(k); const ab = k.ab && ci && k.ab !== ci.ab ? AB[k.ab].short : ""; return `<div class="sh-spell"><span class="dot ${prep ? "on" : ""}"></span><div><span class="nm" data-act="spell" data-id="${s.id}">${esc(s.name)}</span> <span class="mt">${esc(s.castTime)} · ${esc(s.range)} · ${esc(s.components.split("(")[0].trim())} · ${esc(s.duration)}</span><div class="sd">${esc(spellShort(s))}</div><div class="mt">${esc([k.src, k.always ? "всегда подготовлено, не входит в лимит" : "", ab ? "хар-ка " + ab : "", free].filter(Boolean).join(" · "))}${free ? ` <span class="cbx"></span>` : ""}</div></div><span class="flags">${s.conc ? "<i>К</i>" : ""}${s.ritual ? "<i>Р</i>" : ""}${spellScales(s) ? "<i>↑</i>" : ""}</span></div>`; }).join("")}`).join("")}</div>
    <details class="sh-box no-print-open"><summary style="cursor:pointer;font-weight:800">Полные описания заклинаний</summary>${list.slice().sort((a, b) => a.spell.level - b.spell.level || a.spell.name.localeCompare(b.spell.name, "ru")).map(k => { const s = k.spell; return `<div class="sh-feat" style="padding:8px 0"><b>${esc(s.name)}</b> <span class="muted small">(${s.level ? s.level + " ур." : "заговор"}, ${esc(s.school)}; ${esc(s.castTime)}; ${esc(s.range)}; ${esc(s.components)}; ${esc(s.duration)})</span><div class="rich">${s.html}</div></div>`; }).join("")}</details>
  </div>`;
}
// ---------- памятка новичка: что я могу делать за ход (по умениям, заклинаниям и чертам этого персонажа)
function guideItems(d) {
  const A = { action: [], bonus: [], reaction: [], passive: [], short: [], long: [] };
  const firstSent = h => { const t = stripTags(h); const m = t.match(/^(.{20,140}?[.!?])(\s|$)/); return m ? m[1] : t.slice(0, 120) + "…"; };
  const classify = (name, html, src) => {
    const t = stripTags(html); const it = { name, src, text: firstSent(html) };
    if (/Бонусным действием|Бонусное действие/i.test(t)) A.bonus.push(it);
    else if (/Реакцией|Реакция\b|реакцию/i.test(t)) A.reaction.push(it);
    else if (/действием Магия|действие Магия|Действием |совершаете действие|действие Атака/i.test(t)) A.action.push(it);
    else A.passive.push(it);
    if (/Коротк\S* или Долг\S* отдых/i.test(t)) A.short.push(name); else if (/Долг\S* отдых/i.test(t) && /восстанавлива|потраченн|использовани/i.test(t)) A.long.push(name);
  };
  d.features.filter(f => !f.asi && !f.placeholder && !/^Сотворение заклинаний|^Магия договора|^Подкласс|^Увеличение характеристик|^Эпический дар/.test(f.title)).forEach(f => classify(f.title, f.html, f.src));
  d.spTraits.filter(t => t.active).forEach(t => classify(t.name, t.html, d.sp.name));
  d.feats.forEach(f => classify(f.feat.name, f.feat.html, "черта"));
  (d.ch.maneuvers || []).forEach(n => { const it = (DATA.special["fighter/maneuvers"] || []).find(x => x.name === n); if (it) classify(it.name, it.html, "приём"); });
  return A;
}
function guideHtml(d) {
  if (!d.cls) return "";
  const A = guideItems(d); const sp = d.spellsKnown;
  const spBy = re => sp.filter(k => re.test(k.spell.castTime || "") && (k.spell.level === 0 || k.prepared || k.always)).map(k => k.spell.name);
  const li = arr => arr.map(i => `<li><b>${esc(i.name)}</b> <span class="muted">(${esc(i.src)})</span> — ${esc(i.text)}</li>`).join("");
  const atk = d.attacks.filter(a => !a.cantrip).slice(0, 3).map(a => `${a.name} ${a.atk != null ? fmt(a.atk) : ""} (${a.dmg})`).join("; ");
  const extra = d.cls.features.some(f => f.level <= d.L && /^Дополнительная атака/.test(f.title));
  const box = (t, body) => `<div class="sh-box"><h4>${t}</h4>${body}</div>`;
  return `<div class="page guide" data-part="guide"><h2 class="pg-t">Памятка: что я могу делать за ход</h2>
    <div class="small muted" style="margin-bottom:8px">В свой ход: <b>одно действие</b>, <b>одно бонусное действие</b> (только если оно у вас есть), <b>перемещение</b> до ${d.speed} футов и одно бесплатное взаимодействие с предметом. <b>Реакция</b> — одна за раунд, в том числе в чужой ход.</div>
    <div class="sh-2"><div>
      ${box("Действие", `<ul class="g-list"><li><b>Атака</b>${extra ? " (несколько атак — Дополнительная атака)" : ""}: ${esc(atk || "безоружный удар")}</li>${spBy(/^Действие/).length ? `<li><b>Магия</b>: ${esc(spBy(/^Действие/).join(", "))}</li>` : ""}<li><b>Рывок</b>, <b>Отход</b>, <b>Уклонение</b>, <b>Помощь</b>, <b>Засада</b> (Скрытность), <b>Поиск</b>, <b>Изучение</b>, <b>Влияние</b>, <b>Подготовка</b>, <b>Использование</b> предмета</li>${li(A.action)}</ul>`)}
      ${box("Бонусное действие", A.bonus.length || spBy(/Бонусное/).length ? `<ul class="g-list">${spBy(/Бонусное/).length ? `<li><b>Заклинания</b>: ${esc(spBy(/Бонусное/).join(", "))}</li>` : ""}${li(A.bonus)}</ul>` : `<div class="muted small">Своих бонусных действий пока нет (например, атака вторым лёгким оружием — по правилу свойства «Лёгкое»).</div>`)}
      ${box("Реакция", `<ul class="g-list"><li><b>Провоцированная атака</b> — когда враг уходит из вашей досягаемости</li>${spBy(/Реакция/).length ? `<li><b>Заклинания</b>: ${esc(spBy(/Реакция/).join(", "))}</li>` : ""}${li(A.reaction)}</ul>`)}
    </div><div>
      ${box("Пассивно и всегда", A.passive.length ? `<ul class="g-list">${A.passive.slice(0, 10).map(i => `<li><b>${esc(i.name)}</b> <span class="muted">(${esc(i.src)})</span></li>`).join("")}${A.passive.length > 10 ? `<li class="muted">и ещё ${A.passive.length - 10} — см. страницу «Способности»</li>` : ""}</ul>` : `<div class="muted small">—</div>`)}
      ${box("Расходуемые ресурсы", d.resources.length ? `<ul class="g-list">${d.resources.map(r => `<li><b>${esc(r.name)}</b>: ${esc(r.val)}</li>`).join("")}${d.cast ? `<li><b>Ячейки заклинаний</b> — см. страницу «Магия»</li>` : ""}</ul>` : `<div class="muted small">—</div>`)}
      ${box("Отдых", `<div class="small"><b>Короткий отдых</b> (1 час): можно потратить Кости хитов (${esc(d.hitDice || "")}) на лечение${d.cast && d.cast.pact ? "; восстанавливаются ячейки Магии договора" : ""}${A.short.length ? "; восстанавливаются: " + esc([...new Set(A.short)].join(", ")) : ""}.</div><div class="small" style="margin-top:6px"><b>Долгий отдых</b> (8 часов): все хиты и все Кости хитов${d.cast ? ", все ячейки заклинаний" : ""}${A.long.length ? "; " + esc([...new Set(A.long)].join(", ")) : ""}; можно сменить подготовленные заклинания.</div>`)}
    </div></div></div>`;
}

// ---------- способности: как и когда применять (единое структурированное представление, src/abilities.js)
const SPEED_NAMES = { walk: "ходьба", fly: "полёт", swim: "плавание", climb: "лазание", burrow: "копание" };
function abilitiesBox(d) {
  const rows = (d.abilities || []).filter(a => a.kind !== "passive" || a.uses != null || a.choice || /учтено/.test(a.fx) === false);
  if (!rows.length) return "";
  const cbx = n => n > 0 && n <= 12 ? ` <span class="cbxs">${'<span class="cbx"></span>'.repeat(n)}</span>` : "";
  return `<div class="sh-box sh-abil"><h4>Способности: как применять</h4><table class="sh-table abil-t">
    <tr><th>Способность</th><th>Чем / когда</th><th>Применения</th><th>Эффект</th></tr>
    ${rows.map(a => `<tr><td><b>${esc(a.name)}</b> <span class="muted tiny">${a.lv} ур.${a.src === "подкласс" ? ", подкласс" : ""}</span></td>
      <td class="small">${esc(a.act || "")}${a.cond ? `<div class="tiny muted">условие: ${esc(a.cond)}</div>` : ""}${a.dur ? `<div class="tiny muted">длится: ${esc(a.dur)}</div>` : ""}</td>
      <td class="small">${a.uses != null ? `<b>${a.uses}</b>${a.uses <= 12 ? cbx(a.uses) : ""}<div class="tiny muted">${esc(a.usesF || "")}${a.rest ? "; восст.: " + esc(a.rest) : ""}</div>` : '<span class="muted">—</span>'}</td>
      <td class="small">${esc(a.fx || "")}${a.scale ? `<div class="tiny muted">рост: ${esc(a.scale)}</div>` : ""}</td></tr>`).join("")}
  </table></div>`;
}
// ---------- существа: отдельная страница с блоками статистики
function creatureCard(x, d) {
  const v = creatureView(x.c, d, x.extra); const c = x.c; const A = c.abilities || {};
  const sp = c.speed ? Object.entries(c.speed).filter(([k, n]) => n && k !== "hover").map(([k, n]) => (k === "walk" ? "" : SPEED_NAMES[k] + " ") + n + " фт.").join(", ") : (c.speedText || "—");
  const ab = ABILITIES.map(a => `<div class="cr-ab"><div class="l">${a.short}</div><div class="v">${A[a.id] ?? "—"}</div><div class="m">${A[a.id] != null ? fmt(mod(A[a.id])) : ""}</div></div>`).join("");
  const list = (t, arr) => arr && arr.length ? `<div class="cr-sec"><div class="cr-h">${t}</div>${arr.map(a => `<p><b>${esc(a.name)}.</b> ${esc(a.text)}</p>`).join("")}</div>` : "";
  const skills = c.skills ? Object.entries(c.skills).map(([k, n]) => k + " " + fmt(n)).join(", ") : "";
  return `<div class="cr-card"><div class="cr-top"><div><div class="cr-role">${esc(x.role)}</div><div class="cr-name">${esc(c.name)}</div><div class="tiny muted">${esc(c.sizeTypeText || "")}</div></div>
    <div class="cr-nums"><div><span class="l">КЗ</span><b>${v.ac ?? "—"}</b></div><div><span class="l">Хиты</span><b>${v.hp ?? "—"}</b></div><div><span class="l">ПО</span><b>${c.cr ?? "—"}</b></div></div></div>
    ${v.acNote ? `<div class="tiny muted">КЗ: ${esc(v.acNote)}</div>` : ""}${v.hpNote ? `<div class="tiny muted">Хиты: ${esc(v.hpNote)}</div>` : c.hpFormula ? `<div class="tiny muted">Хиты: ${esc(c.hpFormula)}</div>` : ""}
    <div class="small"><b>Скорость</b> ${esc(sp)}</div>
    <div class="cr-abs">${ab}</div>
    ${skills ? `<div class="small"><b>Навыки</b> ${esc(skills)}</div>` : ""}${c.resist ? `<div class="small"><b>Сопротивления</b> ${esc([].concat(c.resist).join(", "))}</div>` : ""}${c.immune ? `<div class="small"><b>Иммунитеты</b> ${esc([].concat(c.immune).join(", "))}</div>` : ""}
    <div class="small"><b>Чувства</b> ${esc(c.senses || "—")}${c.languages ? ` · <b>Языки</b> ${esc(c.languages)}` : ""}</div>
    ${v.atk.length ? `<div class="cr-sec"><div class="cr-h">Атаки с вашими числами</div>${v.atk.map(a => `<p><b>${esc(a.name)}:</b> ${a.hit != null ? "попадание " + fmt(a.hit) : ""}${a.dc != null ? " Сл " + a.dc : ""}${a.dmg ? ", урон " + esc(a.dmg) : ""}</p>`).join("")}</div>` : ""}
    ${list("Особенности", c.traits)}${list("Действия", c.actions)}${list("Бонусные действия", c.bonus)}${list("Реакции", c.reactions)}
    ${x.note ? `<div class="tiny muted" style="margin-top:4px">${esc(x.note)}</div>` : ""}
    <div class="tiny muted">Источник: ${esc(c.sourceShort || c.source || "")}${(c.missing || []).length ? " · в источнике нет: " + esc(c.missing.join(", ")) : ""}</div></div>`;
}
function creaturesPage(d) {
  const list = characterCreatures(d); if (!list.length) return "";
  return `<div class="page" data-part="creatures"><h2 class="pg-t">Существа</h2><div class="cr-grid">${list.map(x => creatureCard(x, d)).join("")}</div></div>`;
}
