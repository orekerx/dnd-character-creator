// ===== Character sheet =====
function viewSheet() {
  const d = derive(CH); const td = todos(CH);
  return `<div class="sheet-wrap">
    <div class="sheet-tools no-print">
      <button class="btn primary" data-act="pdf" title="Скачать лист персонажа файлом PDF (A4)">${icon("download")} Скачать PDF</button>
      <button class="btn" data-act="print">${icon("print")} Печать</button>
      <label class="print-full" title="Добавить в PDF и при печати карточки: что делает каждое умение, черта и заклинание"><input type="checkbox" id="printFull" checked> карточки умений и заклинаний</label>
      <button class="btn" data-act="export" title="Файл персонажа (.json), чтобы потом открыть его на этом сайте">${icon("save")} Сохранить файл</button>
      <button class="btn" data-act="sharelink">${icon("link")} Ссылка на персонажа</button>
      <button class="btn ghost" data-act="go" data-step="class">${icon("feather")} Редактировать</button>
      <button class="btn ghost" data-act="dup">Копия</button>
      ${td.length ? "" : `<span class="small" style="margin-left:auto;display:inline-flex;align-items:center;gap:5px;color:var(--jade)">${icon("check")} Персонаж готов</span>`}
    </div>
    ${td.length ? sheetNeedHtml(td) : ""}
    ${sheetHtml(d)}
  </div>`;
}
// что ещё не выбрано — над листом (не печатается)
function sheetNeedHtml(td) {
  const groups = STEPS.map(s => ({ s, items: td.filter(t => t.step === s.id) })).filter(g => g.items.length);
  return `<div class="sheet-need no-print">
    <div class="sn-head">${icon("info")}<div><b>Лист заполнен не полностью — не выбрано: ${td.length}</b><div class="small">Нажмите на пункт, чтобы перейти к нему, или заполните недостающее рекомендуемыми вариантами.</div></div><button class="btn sm" data-act="autoall">${icon("wand")} Доделать автоматически</button></div>
    <div class="sn-list">${groups.map(g => `<div class="sn-g"><span class="sn-st" data-act="go" data-step="${g.s.id}">${g.s.title}</span><div class="sn-items">${g.items.map(t => `<span class="need-link" data-act="need" data-step="${t.step}" data-k="${esc(t.key)}">${esc(t.text)}${t.max != null ? ` <span class="n">${t.n}/${t.max}</span>` : ""}</span>`).join("")}</div></div>`).join("")}</div>
  </div>`;
}
function sheetHtml(d) {
  const ch = d.ch; const c = d.cls; const D = ch.details;
  const al = ALIGNMENTS.find(a => a.id === D.alignment);
  const head = `<div class="sh-head">
    <div class="sh-portrait" style="${D.portrait ? `background-image:url('${D.portrait}')` : ""}">${D.portrait ? "" : esc((ch.name || "?")[0])}</div>
    <div><div class="sh-name">${esc(ch.name || "Безымянный герой")}</div>
      <div class="sh-line">
        <span><b>Класс</b>${c ? esc(c.name) : "—"}${d.sub ? " · " + esc(d.sub.name) : ""}</span>
        <span><b>Вид</b>${d.sp ? esc(d.sp.name) + (ch.sp.variant && d.sp.variants.length ? " (" + esc((d.sp.variants.find(v => v.id === ch.sp.variant) || {}).name || "") + ")" : "") : "—"}</span>
        <span><b>Предыстория</b>${d.bg ? esc(d.bg.name) : "—"}</span>
        <span><b>Мировоззрение</b>${al ? esc(al.name) : "—"}</span>
        <span><b>Размер</b>${SIZE_NAMES[d.size] || "—"}</span>
        <span><b>Опыт</b>${XP_BY_LEVEL[ch.level].toLocaleString("ru-RU")}</span>
      </div></div>
    <div class="sh-lvl"><div class="l">Уровень</div><div class="v">${ch.level}</div></div>
  </div>`;
  const combat = `<div class="sh-combat">
    <div class="stat-box shield-box"><div class="l">Класс доспеха</div><div class="v">${c ? d.ac : "—"}</div><div class="n">${esc(d.acBest.how)}</div></div>
    <div class="stat-box big"><div class="l">Хиты (макс.)</div><div class="v">${d.hp || "—"}</div><div class="n">${d.hpParts ? esc(d.hpParts.slice(1).join(", ")) : ""}</div></div>
    <div class="stat-box"><div class="l">Кости хитов</div><div class="v">${d.hitDice || "—"}</div></div>
    <div class="stat-box"><div class="l">Инициатива</div><div class="v">${fmt(d.init)}</div></div>
    <div class="stat-box"><div class="l">Скорость</div><div class="v">${d.speed}</div><div class="n">футов${d.speedNotes.length ? "; " + esc(d.speedNotes.join(", ")) : ""}</div></div>
    <div class="stat-box"><div class="l">Бонус владения</div><div class="v">${fmt(d.pb)}</div></div>
    <div class="stat-box"><div class="l">Пасс. восприятие</div><div class="v">${d.passive}</div></div>
    <div class="stat-box"><div class="l">Героич. вдохновение</div><div class="v"><span class="inspo"></span></div><div class="n">${d.darkvision ? "Тёмное зрение " + d.darkvision + " фт." : ""}</div></div>
  </div>`;
  const abs = `<div class="sh-abs">${ABILITIES.map(a => {
    const sc = d.S[a.id]; const sv = d.saves[a.id];
    const skills = SKILL_IDS.filter(k => SKILLS[k].ab === a.id);
    return `<div class="sh-ab"><div class="sh-ab-h"><span class="nm">${a.name}</span><span class="sc">${sc ?? "—"}</span><span class="md">${sc != null ? fmt(d.M[a.id]) : "—"}</span></div>
      <div class="sh-sk"><div class="sh-sk-r save"><span class="dot ${sv.prof ? "on" : ""}"></span><span class="val">${fmt(sv.val)}</span><span>Спасбросок</span></div>
      ${skills.map(k => { const s = d.skills[k]; return `<div class="sh-sk-r"><span class="dot ${s.exp ? "exp" : s.prof ? "on" : ""}"></span><span class="val">${fmt(s.val)}</span><span>${SKILLS[k].name}</span>${s.note.length ? `<span class="nt">${esc(s.note.join(", "))}</span>` : ""}</div>`; }).join("")}</div></div>`;
  }).join("")}
  <div class="sh-box"><h4>Пассивные проверки</h4><div class="small">Восприятие <b>${d.passive}</b> · Анализ <b>${d.passiveInv}</b> · Проницательность <b>${d.passiveIns}</b></div></div>
  </div>`;
  // attacks
  const atk = `<div class="sh-box"><h4>Оружие и атакующие заговоры</h4><table class="sh-table"><tr><th>Название</th><th>Атака / Сл</th><th>Урон</th><th>Заметки</th></tr>
    ${d.attacks.map(a => `<tr><td><b>${a.spell ? `<span style="cursor:pointer" data-act="spell" data-id="${a.spell.id}">${esc(a.name)}</span>` : esc(a.name)}</b>${a.prof === false ? ' <span class="muted tiny">(без владения)</span>' : ""}</td><td class="num">${a.atk != null ? fmt(a.atk) : ""}${a.dc ? (a.atk != null ? " / " : "") + "Сл " + a.dc : ""}</td><td class="mono">${esc(a.dmg)} ${esc((a.type || "").toLowerCase())}</td><td class="small">${[a.mastery ? "Мастерство: " + a.mastery : "", ...(a.props || []), ...(a.notes || [])].filter(Boolean).map(esc).join(", ")}</td></tr>`).join("")}</table></div>`;
  // resources
  const res = d.resources.length ? `<div class="sh-box"><h4>Ресурсы класса</h4><div class="sh-tags">${d.resources.map(r => `<span class="sh-tag"><b>${esc(r.name)}:</b> ${esc(r.val)}</span>`).join("")}</div></div>` : "";
  // proficiencies
  const at = [...d.armorTraining].map(x => ARMOR_NAMES[x]);
  const wpn = [...d.weaponProf].map(x => WEAPON_NAMES[x]);
  const masteries = (ch.masteries || []).map(id => IDX.eq[id]).filter(Boolean).map(e => `${e.name} (${e.mastery})`);
  const prof = `<div class="sh-box"><h4>Владения и языки</h4><table class="sh-table">
    <tr><td style="width:150px"><b>Доспехи</b></td><td>${at.join(", ") || "нет"}</td></tr>
    <tr><td><b>Оружие</b></td><td>${wpn.join(", ") || "—"}</td></tr>
    ${masteries.length ? `<tr><td><b>Оружейное мастерство</b></td><td>${esc(masteries.join(", "))}</td></tr>` : ""}
    <tr><td><b>Инструменты</b></td><td>${esc(compactTools(d.tools) || "—")}</td></tr>
    <tr><td><b>Языки</b></td><td>${esc(d.languages.join(", "))}</td></tr></table></div>`;
  // features
  const featList = d.features.map(f => `<details class="sh-feat"><summary><span class="lv">${f.level}</span>${esc(f.title)}<span class="s">${esc(f.src)}</span></summary><div class="rich">${f.html}</div></details>`).join("");
  const spTraits = d.sp ? parseTraits(speciesTraitsHtml(d.sp, ch.sp.variant)).map(t => `<details class="sh-feat"><summary>${esc(t.name || "Особенность")}<span class="s">${esc(d.sp.name)}</span></summary><div class="rich">${t.html}</div></details>`).join("") : "";
  const feats = d.feats.map(f => `<details class="sh-feat"><summary>${esc(f.feat.name)}${featChoiceSummary(ch, f)}<span class="s">${esc([f.feat.catName, f.from].filter((x, i, arr) => x && arr.indexOf(x) === i).join(" · "))}</span></summary><div class="rich">${f.feat.html}</div></details>`).join("");
  const extraOpts = [
    ...(ch.invocations || []).map(n => ({ n, list: DATA.special["warlock/invocations"], t: "Воззвание" })),
    ...(ch.metamagic || []).map(n => ({ n, list: DATA.special["sorcerer/metamagic"], t: "Метамагия" })),
    ...(ch.maneuvers || []).map(n => ({ n, list: DATA.special["fighter/maneuvers"], t: "Приём" })),
  ].map(o => { const it = (o.list || []).find(x => x.name === o.n); return it ? `<details class="sh-feat"><summary>${esc(it.name)}<span class="s">${o.t}</span></summary><div class="rich">${it.req ? `<p><i>${esc(it.req)}</i></p>` : ""}${it.html}</div></details>` : ""; }).join("");
  const order = c && c.meta.order && c.meta.order.options.find(o => o.id === ch.order);
  // equipment
  const inv = d.inv;
  const equip = `<div class="sh-box"><h4>Снаряжение</h4>${inv.items.length ? `<div class="small" style="columns:2;column-gap:20px">${inv.items.map(i => `<div><span class="cbx"></span>${i.qty > 1 ? i.qty + " × " : ""}${esc(i.name)}${i.note ? ` <span class="muted">(${esc(i.note)})</span>` : ""}</div>`).join("")}</div>` : `<div class="muted small">—</div>`}
    <div class="coins" style="margin-top:10px">${[["ММ", 0], ["СМ", 0], ["ЭМ", 0], ["ЗМ", Math.floor(inv.gold)], ["ПМ", 0]].map(([l, v]) => `<div class="coin"><div class="l">${l}</div><div class="v">${l === "СМ" ? Math.round((inv.gold % 1) * 10) || 0 : v || ""}</div></div>`).join("")}</div></div>`;
  // personality
  const pers = [["Черты характера", D.personality], ["Идеалы", D.ideals], ["Привязанности", D.bonds], ["Слабости", D.flaws]];
  const looks = [["Пол", D.gender], ["Возраст", D.age], ["Рост", D.height], ["Вес", D.weight], ["Глаза", D.eyes], ["Волосы", D.hair], ["Кожа", D.skin], ["Вера", D.faith]].filter(x => x[1]);
  const answers = BACKSTORY_Q.map((q, i) => (D.answers || {})[i] ? `<p><b>${esc(q)}</b> ${esc(D.answers[i])}</p>` : "").join("");
  const page1 = `<div class="page">${head}${combat}<div class="sh-cols">${abs}<div>${atk}${res}${prof}
    <div class="sh-box"><h4>Умения класса</h4>${order ? `<div class="sh-feat"><b>${esc(c.meta.order.feature)}: ${esc(order.name)}</b> <span class="muted small">— ${esc(order.short)}</span></div>` : ""}${featList || '<div class="muted small">—</div>'}${extraOpts}</div>
    <div class="sh-2"><div class="sh-box"><h4>Особенности вида</h4>${speciesChoiceLine(ch, d)}${spTraits || '<div class="muted small">—</div>'}</div><div class="sh-box"><h4>Черты</h4>${feats || '<div class="muted small">—</div>'}</div></div>
    ${equip}</div></div></div>`;
  const page2 = spellPage(d);
  const page3 = `<div class="page"><div class="sh-2"><div>
      <div class="sh-box"><h4>Внешность</h4>${looks.length ? `<div class="sh-tags" style="margin-bottom:8px">${looks.map(l => `<span class="sh-tag"><b>${l[0]}:</b> ${esc(l[1])}</span>`).join("")}</div>` : ""}<div class="sh-note">${esc(D.appearance || "")}</div></div>
      ${pers.map(p => `<div class="sh-box"><h4>${p[0]}</h4><div class="sh-note">${esc(p[1] || "")}</div></div>`).join("")}
    </div><div>
      <div class="sh-box"><h4>Предыстория: ${d.bg ? esc(d.bg.name) : ""}</h4>${d.bg ? `<div class="rich small">${d.bg.desc}</div>` : ""}${answers ? `<div class="small" style="margin-top:8px">${answers}</div>` : ""}<div class="sh-note" style="margin-top:8px">${esc(D.backstory || "")}</div></div>
      <div class="sh-box"><h4>Заметки</h4><div class="sh-note">${esc(D.notes || "")}</div><div style="min-height:80px"></div></div>
    </div></div>
    <div class="foot">Создано в «Свитке героя» · правила D&amp;D 2024 · тексты: next.dnd.su</div></div>`;
  return `<div class="sheet">${page1}${page2}${page3}${cardsHtml(d)}</div>`;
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
  if (d.sp) parseTraits(speciesTraitsHtml(d.sp, ch.sp.variant)).filter(t => has(t.html)).forEach(t => ab.push(card({ k: "species", type: "Особенность вида · " + d.sp.name, name: t.name || "Особенность", html: t.html })));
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
  const sec = (id, title, items) => items.length ? `<div class="pc-sec" data-cap="${esc(title)} · ${who}">${items.join("")}</div>` : "";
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
function spellPage(d) {
  const ch = d.ch; const ci = d.cast; const list = d.spellsKnown;
  if (!ci && !list.length) return "";
  const byLv = {}; list.forEach(k => (byLv[k.spell.level] = byLv[k.spell.level] || []).push(k));
  const slots = ci ? (ci.pact ? `<div class="slot"><div class="l">Договор · ${ci.pact.level} ур.</div><div class="c">${"<i></i>".repeat(ci.pact.n)}</div></div>${(ci.arcanum || []).map(l => `<div class="slot"><div class="l">Арканум ${l} ур.</div><div class="c"><i></i></div></div>`).join("")}` : ci.slots.map((v, i) => v ? `<div class="slot"><div class="l">${i + 1} уровень</div><div class="c">${"<i></i>".repeat(v)}</div></div>` : "").join("")) : "";
  const head = ci ? `<div class="sh-combat" style="grid-template-columns:repeat(4,1fr)">
    <div class="stat-box"><div class="l">Заклинательная хар-ка</div><div class="v" style="font-size:1.4rem">${AB[ci.ab].name}</div></div>
    <div class="stat-box"><div class="l">Модификатор</div><div class="v">${fmt(d.spellMod)}</div></div>
    <div class="stat-box big"><div class="l">Сл спасброска</div><div class="v">${d.spellDC}</div></div>
    <div class="stat-box big"><div class="l">Бонус атаки</div><div class="v">${fmt(d.spellAtk)}</div></div></div>` : "";
  return `<div class="page"><h2 style="font-family:var(--ff-head);margin:0 0 6px">Заклинания</h2>${head}
    ${slots ? `<div class="sh-box"><h4>Ячейки заклинаний</h4><div class="slots">${slots}</div></div>` : ""}
    <div class="sh-box"><h4>Известные и подготовленные заклинания</h4><div class="muted tiny" style="margin-bottom:6px">● — подготовлено/всегда доступно · К — концентрация · Р — ритуал · Нажмите на название, чтобы прочитать описание.</div>
    ${Object.keys(byLv).sort((a, b) => a - b).map(lv => `<div class="sh-spell-lv">${lv == 0 ? "Заговоры" : lv + "-й уровень"}</div>${byLv[lv].sort((a, b) => a.spell.name.localeCompare(b.spell.name, "ru")).map(k => { const s = k.spell; const prep = s.level === 0 || k.prepared || k.always; return `<div class="sh-spell"><span class="dot ${prep ? "on" : ""}"></span><div><span class="nm" data-act="spell" data-id="${s.id}">${esc(s.name)}</span> <span class="mt">${esc(s.castTime)} · ${esc(s.range)} · ${esc(s.components.split("(")[0].trim())} · ${esc(s.duration)}</span>${k.src && (k.always || k.feat || k.species) ? ` <span class="mt">— ${esc(k.src)}</span>` : ""}</div><span class="flags">${s.conc ? "<i>К</i>" : ""}${s.ritual ? "<i>Р</i>" : ""}</span></div>`; }).join("")}`).join("")}</div>
    <details class="sh-box no-print-open"><summary style="cursor:pointer;font-weight:800">Полные описания заклинаний</summary>${list.slice().sort((a, b) => a.spell.level - b.spell.level || a.spell.name.localeCompare(b.spell.name, "ru")).map(k => { const s = k.spell; return `<div class="sh-feat" style="padding:8px 0"><b>${esc(s.name)}</b> <span class="muted small">(${s.level ? s.level + " ур." : "заговор"}, ${esc(s.school)}; ${esc(s.castTime)}; ${esc(s.range)}; ${esc(s.components)}; ${esc(s.duration)})</span><div class="rich">${s.html}</div></div>`; }).join("")}</details>
  </div>`;
}
