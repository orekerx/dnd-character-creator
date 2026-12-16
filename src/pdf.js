// ===== Скачать лист персонажа в PDF =====
// Лист рисуется в скрытом блоке шириной 190 мм (A4 без полей), режется на страницы между строками
// и небольшими блоками, каждая страница превращается в картинку (html2canvas встроена в файл)
// и собирается в PDF прямо в браузере — без сторонних сервисов.
const PDF_W = 720;                                // 190 мм в CSS-пикселях
const PDF_H = Math.floor(PDF_W * 277 / 190);      // высота страницы A4 без полей (277 мм)
const PDF_BODY = PDF_H - 18;                       // внизу каждой страницы — строка с номером страницы
let H2C_LOAD = null;
function loadH2C() {
  if (window.html2canvas) return Promise.resolve(window.html2canvas);
  if (!H2C_LOAD) H2C_LOAD = (async () => {
    const code = await gunzipB64(document.getElementById("h2c").textContent.trim());
    const s = document.createElement("script"); s.textContent = code; document.head.appendChild(s);
    if (!window.html2canvas) throw new Error("html2canvas не загрузился");
    return window.html2canvas;
  })().catch(e => { H2C_LOAD = null; throw e; });
  return H2C_LOAD;
}
function busy(msg) {
  let b = document.getElementById("busy");
  if (!msg) { if (b) b.remove(); return; }
  if (!b) { b = document.createElement("div"); b.id = "busy"; b.className = "toast busy"; document.body.appendChild(b); }
  b.textContent = msg;
}
// границы страниц: каждая .page с новой страницы, длинные — режутся там, где не задета ни одна строка
function pdfSlices(box) {
  const base = box.getBoundingClientRect().top;
  const rect = el => { const r = el.getBoundingClientRect(); return [r.top - base, r.bottom - base]; };
  const lines = []; const rng = document.createRange();
  const tw = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    if (!n.nodeValue.trim()) continue;
    rng.selectNodeContents(n);
    for (const r of rng.getClientRects()) if (r.height > 0 && r.width > 0) lines.push([r.top - base, r.bottom - base]);
  }
  // заголовок не остаётся внизу страницы без текста: держим его вместе с началом блока
  const heads = [...box.querySelectorAll("h2,h3,h4,summary,.sh-spell-lv")].map(h => { const r = rect(h); const p = h.closest(".sh-box"); const pt = p ? rect(p)[0] : r[0];
    // заголовок держится вместе с первым пунктом после него (строка заклинания ~50px), а не с 24px пустоты
    const nx = h.classList.contains("sh-spell-lv") && h.nextElementSibling ? rect(h.nextElementSibling)[1] : r[1] + 24;
    return [r[0] - pt < 40 ? pt : r[0], Math.min(nx, r[1] + 90)]; });
  box.querySelectorAll(".dot,.cbx,svg,img,.lv").forEach(el => lines.push(rect(el)));   // значки тоже не режем
  const atoms = [...[...box.querySelectorAll(".sh-head,.stat-box,.sh-ab,.sh-spell,.sh-feat,.coins,.sh-tag,.pc,.pc-h,.pc-m,tr,li")].map(rect), ...heads]
    .filter(([a, b]) => b - a > 0 && b - a < PDF_BODY * 0.7);
  // объединяем занятые полосы по высоте (перекрытие > 1px); резать можно в просвете или ровно на стыке соседних блоков
  const merge = iv => { const m = []; iv.filter(([a, b]) => b > a).sort((p, q) => p[0] - q[0]).forEach(([a, b]) => { const L = m[m.length - 1]; if (L && a < L[1] - 1) L[1] = Math.max(L[1], b); else m.push([a, b]); }); return m; };
  const mAll = merge([...lines, ...atoms]), mLines = merge(lines);
  const gapCut = (m, lo, lim) => {
    let best = null;
    for (let i = 0; i <= m.length; i++) {
      const g0 = i ? m[i - 1][1] : -Infinity, g1 = i < m.length ? m[i][0] : Infinity;
      if (g0 > lim) break;
      const a = Math.max(g0, lo), b = Math.min(g1, lim);
      if (a <= b) best = Math.min(b, Math.max(a, (g0 + g1) / 2));
    }
    return best;
  };
  // сначала — не разрывая блоки (если страница заполнена хотя бы на 3/4), иначе — между строками
  const cut = (y, lim) => gapCut(mAll, y + PDF_BODY * 0.75, lim) ?? gapCut(mLines, y + PDF_BODY * 0.4, lim) ?? lim;
  const pg = [...box.querySelectorAll(".page")].map(p => rect(p));
  const end = box.getBoundingClientRect().height; const out = [];
  (pg.length ? pg : [[0, end]]).forEach(([t, bt], i, arr) => {
    // страница кончается своим нижним краем (а не верхом следующей — иначе в кадр попадает рамка следующего листа)
    let y = i === 0 ? 0 : t; const r1 = i + 1 < arr.length ? Math.min(Math.floor(bt) - 1, arr[i + 1][0]) : end;
    while (r1 - y > 4) {
      if (r1 - y <= PDF_BODY) { out.push([y, r1]); break; }
      const c = cut(y, y + PDF_BODY); out.push([y, c]); y = c;
    }
  });
  return out;
}
// mode — один из EXPORT_MODES; draft — пометить страницы как черновик (в персонаже есть ошибки)
async function sheetToPdf(mode = exportMode(), draft = false) {
  const src = document.querySelector(".sheet"); if (!src) throw new Error("Лист не найден");
  const box = document.createElement("div"); box.className = "pdf-mode" + (mode.eco ? " eco" : "");
  const sh = src.cloneNode(true);
  sh.querySelectorAll(".no-print").forEach(e => e.remove());
  sh.querySelectorAll(".foot").forEach(e => e.remove());   // подпись «Создано в…» рисуется в строке номера страницы — не переносится на отдельный лист
  sh.querySelectorAll(".page[data-part]").forEach(p => { if (!mode.parts.includes(p.dataset.part)) p.remove(); });
  if (!mode.parts.includes("cards")) sh.querySelectorAll(".cards-wrap").forEach(e => e.remove());
  // основной лист — ровно одна страница A4: ресурсы и владения переезжают на страницу способностей
  const featPg = sh.querySelector('.page[data-part="features"]');
  if (featPg) { const t = featPg.querySelector(".pg-t"); const wrap = document.createElement("div"); wrap.className = "sh-2 moved"; sh.querySelectorAll('.page[data-part="main"] .sh-res, .page[data-part="main"] .sh-prof').forEach(b => wrap.appendChild(b)); if (wrap.children.length) t.after(wrap); }
  sh.querySelectorAll("details").forEach(d => {
    if (d.open) return;
    if (!d.classList.contains("sh-feat")) { d.remove(); return; }   // свёрнутые служебные блоки в PDF не нужны
    [...d.children].forEach(ch => { if (ch.tagName !== "SUMMARY") ch.remove(); });
  });
  // щит КЗ: clip-path картинкой не рисуется — подкладываем фигуру щита
  sh.querySelectorAll(".shield-box").forEach(b => b.insertAdjacentHTML("afterbegin", `<svg class="shield-bg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polygon points="50,1 99,12 99,60 50,99 1,60 1,12" fill="${mode.eco ? "#fff" : "#58190e"}" stroke="#000" stroke-width="${mode.eco ? 1.5 : 0}" vector-effect="non-scaling-stroke"/></svg>`));
  box.appendChild(sh); document.body.appendChild(box);
  try {
    busy("Готовлю PDF…");
    const h2c = await loadH2C();
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    await prepareCards(box);
    pdfFitPages(sh);
    // хвост страницы (< 15% листа) после нарезки — уплотняем эту страницу и режем заново (до 2 ступеней)
    for (let k = 0; k < 2; k++) {
      const sl = pdfSlices(box), top = box.getBoundingClientRect().top; let changed = false;
      [...sh.querySelectorAll(".page")].forEach(pg => {
        if (pg.querySelector(".cards-wrap") || pg.classList.contains("pc-page")) return;
        const r = pg.getBoundingClientRect(), t = r.top - top, b = r.bottom - top;
        const mine = sl.filter(([y0, y1]) => y0 >= t - 2 && y0 < b - 2);
        const last = mine[mine.length - 1];
        if (mine.length > 1 && last && last[1] - last[0] < PDF_BODY * 0.15) { const lv = pg.classList.contains("tight1") ? "tight2" : "tight1"; if (!pg.classList.contains(lv)) { pg.classList.add(lv); changed = true; } }
      });
      if (!changed) break;
    }
    const slices = pdfSlices(box); const pages = []; const total = slices.length;
    if (!total) throw new Error("Пустой лист");
    for (let i = 0; i < total; i++) {
      busy(`Готовлю PDF: страница ${i + 1} из ${total}…`);
      const [y0, y1] = slices[i];
      const cv = await h2c(box, { x: 0, y: y0, width: PDF_W, height: Math.ceil(y1 - y0), scale: 2, backgroundColor: "#ffffff", logging: false,
        ignoreElements: el => el.id === "app" || el.id === "busy" || (el.classList && el.classList.contains("toast")) });
      // страница A4 целиком: содержимое сверху, внизу — номер страницы (и пометка черновика)
      const pg = document.createElement("canvas"); pg.width = cv.width; pg.height = PDF_H * 2;
      const g = pg.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, pg.width, pg.height); g.drawImage(cv, 0, 0);
      if (mode.eco) { const im = g.getImageData(0, 0, pg.width, pg.height); const p = im.data; for (let j = 0; j < p.length; j += 4) { const y = 0.299 * p[j] + 0.587 * p[j + 1] + 0.114 * p[j + 2]; p[j] = p[j + 1] = p[j + 2] = y; } g.putImageData(im, 0, 0); }
      g.font = "20px Geist, Arial, sans-serif"; g.fillStyle = "#6b6b6b"; g.textBaseline = "bottom";
      // слева — пометка черновика или (на последней странице) подпись сайта; справа — имя и номер; имя сокращается, чтобы они не наложились
      const leftTxt = draft ? "ЧЕРНОВИК — в персонаже есть ошибки" : i === total - 1 ? "Создано в «Свитке героя» · правила D&D 2024 · тексты: next.dnd.su" : "";
      g.font = (draft ? "bold " : "") + "20px Geist, Arial, sans-serif"; const leftW = leftTxt ? g.measureText(leftTxt).width + 30 : 0;
      g.font = "20px Geist, Arial, sans-serif";
      const tail = " · стр. " + (i + 1) + " из " + total; let nm = CH.name || "Персонаж";
      while (nm.length > 4 && g.measureText(nm + tail).width > pg.width - 8 - leftW) nm = nm.slice(0, -2).trimEnd() + "…";
      g.textAlign = "right"; g.fillText(nm + tail, pg.width - 4, pg.height - 4);
      if (leftTxt && !draft) { g.textAlign = "left"; g.fillText(leftTxt, 4, pg.height - 4); }
      if (draft) { g.textAlign = "left"; g.fillStyle = "#b3261e"; g.font = "bold 20px Geist, Arial, sans-serif"; g.fillText("ЧЕРНОВИК — в персонаже есть ошибки", 4, pg.height - 4); }
      const blob = await new Promise((res, rej) => pg.toBlob(b => b ? res(b) : rej(new Error("Не удалось сохранить страницу")), "image/jpeg", 0.88));
      pages.push({ jpeg: new Uint8Array(await blob.arrayBuffer()), w: pg.width, h: pg.height });
    }
    return pdfFromJpegs(pages, (CH.name || "Персонаж") + (draft ? " (черновик)" : ""));
  } finally { box.remove(); }
}
// Раскладка перед нарезкой: основной лист — ровно одна страница, хвосты страниц (< 15% листа) убираются уплотнением
function pdfFitPages(sh) {
  const H = el => el.getBoundingClientRect().height;
  // 1) лишние строки таблицы атак переезжают в продолжение таблицы на следующей странице
  const main = sh.querySelector('.page[data-part="main"]');
  const tb = main && main.querySelector(".sh-table");
  if (main && tb && H(main) > PDF_BODY) {
    const rows = [...tb.querySelectorAll("tr")].slice(1);
    const box = document.createElement("div"); box.className = "sh-box atk-more"; box.innerHTML = '<h4>Оружие и атакующие заговоры (продолжение)</h4><table class="sh-table"></table>';
    const t2 = box.querySelector("table"); t2.appendChild(tb.querySelector("tr").cloneNode(true));
    const note = document.createElement("tr"); tb.appendChild(note); note.innerHTML = '<td colspan="4" class="tiny muted">Продолжение — на следующей странице</td>';
    const moved = [];
    while (H(main) > PDF_BODY && rows.length > 3) { const r = rows.pop(); moved.unshift(r); r.remove(); }
    if (!moved.length) note.remove();
    else {
      moved.forEach(r => t2.appendChild(r));
      note.firstChild.textContent = "Ещё " + moved.length + " — в продолжении таблицы на следующей странице";
      const next = main.nextElementSibling && main.nextElementSibling.classList.contains("page") ? main.nextElementSibling : null;
      if (next && next.dataset.part === "features") { const t = next.querySelector(".pg-t"); (t || next.firstChild).after(box); }
      else { const pg = document.createElement("div"); pg.className = "page"; pg.dataset.part = "main"; pg.appendChild(box); main.after(pg); }
    }
  }
  // 2) очень длинная биография: две колонки разной длины дают листы, заполненные наполовину, — текст идёт в одну колонку
  const gear = sh.querySelector('.page[data-part="gear"]');
  if (gear && H(gear) > PDF_BODY * 1.6) gear.querySelectorAll(":scope > .sh-2").forEach(x => x.classList.add("one-col"));
  // 3) страница переливается на следующий лист совсем чуть-чуть — уплотняем её (отступы, межстрочный интервал)
  sh.querySelectorAll(".page").forEach(pg => {
    if (pg.querySelector(".cards-wrap")) return;
    for (const lv of ["tight1", "tight2"]) {
      const h = H(pg); const rest = h - Math.floor(h / PDF_BODY) * PDF_BODY;
      if (h <= PDF_BODY || rest > PDF_BODY * 0.15) break;
      pg.classList.add(lv);
    }
  });
}
function pdfFromJpegs(pages, title) {
  const enc = new TextEncoder(); const parts = []; let len = 0; const off = [];
  const put = d => { const b = typeof d === "string" ? enc.encode(d) : d; parts.push(b); len += b.length; };
  const obj = (n, f) => { off[n] = len; put(n + " 0 obj\n"); f(); put("\nendobj\n"); };
  const utf16 = s => "<FEFF" + [...s].map(ch => { const c = ch.codePointAt(0); return c > 0xffff ? [0xd800 + ((c - 0x10000) >> 10), 0xdc00 + ((c - 0x10000) & 0x3ff)] : [c]; }).flat().map(c => c.toString(16).padStart(4, "0")).join("").toUpperCase() + ">";
  const W = 595.28, H = 841.89, M = 28.35, DW = W - 2 * M;
  const n = pages.length, size = 4 + 3 * n;
  put("%PDF-1.4\n%âãÏÓ\n");
  obj(1, () => put("<< /Type /Catalog /Pages 2 0 R >>"));
  obj(2, () => put(`<< /Type /Pages /Kids [${pages.map((_, i) => (4 + 3 * i) + " 0 R").join(" ")}] /Count ${n} >>`));
  obj(3, () => put(`<< /Title ${utf16(title)} /Creator (Svitok geroya) /Producer (Svitok geroya) >>`));
  pages.forEach((p, i) => {
    const pg = 4 + 3 * i, cs = pg + 1, im = pg + 2; const dh = DW * p.h / p.w;
    const ops = `q ${DW.toFixed(2)} 0 0 ${dh.toFixed(2)} ${M.toFixed(2)} ${(H - M - dh).toFixed(2)} cm /Im0 Do Q`;
    obj(pg, () => put(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 ${im} 0 R >> >> /Contents ${cs} 0 R >>`));
    obj(cs, () => put(`<< /Length ${ops.length} >>\nstream\n${ops}\nendstream`));
    obj(im, () => { put(`<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`); put(p.jpeg); put("\nendstream"); });
  });
  const xref = len;
  put(`xref\n0 ${size}\n0000000000 65535 f \n` + off.slice(1, size).map(o => String(o).padStart(10, "0") + " 00000 n \n").join(""));
  put(`trailer\n<< /Size ${size} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: "application/pdf" });
}
function pdfName(draft) {
  const c = IDX.cls[CH.classId];
  return [CH.name || "Персонаж", c ? c.name + " " + CH.level + " ур" : ""].filter(Boolean).join(" — ").replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim() + (draft ? " (черновик)" : "") + ".pdf";
}
function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob); const a = document.createElement("a");
  a.href = url; a.download = name; a.rel = "noopener"; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
// ---------- раскладка карточек: одинаковые карты, длинный текст переносится на следующую
// Работает на видимом блоке шириной 190 мм (в PDF — скрытая копия листа, при печати — временно показанный блок).
function layoutCards(wrap) {
  if (!wrap || wrap.dataset.laid) return;
  // разделы идут подряд: новый раздел продолжает свободные места листа (без листов с 1–2 картами), подпись листа перечисляет разделы
  let grid = null, count = 0, pageNo = 0;
  wrap.querySelectorAll(".pc-sec").forEach(sec => {
    const cap = sec.dataset.cap || "", who = sec.dataset.who || "";
    const newPage = () => {
      const pg = document.createElement("div"); pg.className = "page pc-page";
      pg.innerHTML = `<div class="pc-cap"><span><span class="pc-t">${esc(cap)}</span>${who ? " · " + esc(who) : ""}</span><span>${++pageNo}</span></div><div class="pc-grid"></div>`;
      wrap.insertBefore(pg, sec); grid = pg.lastChild; count = 0;
    };
    if (grid && count < 9) { const s = grid.parentNode.querySelector(".pc-cap .pc-t"); if (cap && !s.textContent.split(" · ").includes(cap)) s.textContent += " · " + cap; }
    [...sec.querySelectorAll(".pc-src")].forEach(src => {
      const queue = normBlocks(src.querySelector(".pcard-b")); const cards = [];
      do {
        if (!grid || count === 9) newPage();
        const c = document.createElement("div"); c.className = "pcard k-" + src.dataset.k;
        const h = src.querySelector(".pcard-h").cloneNode(true);
        if (cards.length) { h.querySelector(".pcard-type").textContent += " · продолжение"; }
        c.appendChild(h);
        const st = src.querySelector(".pcard-st"); if (st && !cards.length) c.appendChild(st.cloneNode(true));
        const body = document.createElement("div"); body.className = "pcard-b rich"; c.appendChild(body);
        c.appendChild(src.querySelector(".pcard-f").cloneNode(true));
        grid.appendChild(c); count++; cards.push(c);
        const ty = h.querySelector(".pcard-type");
        if (cards.length > 1 && ty.scrollWidth > ty.clientWidth + 1) ty.textContent = ty.textContent.split(" · ")[0] + " · продолжение";
        fillCard(body, queue);
      } while (queue.length);
      if (cards.length > 1) cards.forEach((c, i) => { c.querySelector(".pcard-n").textContent = (i + 1) + "/" + cards.length; });
    });
    sec.remove();
  });
  wrap.dataset.laid = "1";
}
// текст карточки → список блоков (строчный текст вне абзацев собирается в <p>)
function normBlocks(b) {
  const out = []; let p = null;
  [...b.childNodes].forEach(n => {
    const inline = n.nodeType === 3 || (n.nodeType === 1 && /^(A|B|I|EM|STRONG|SPAN|SMALL|BR|SUP|SUB|U)$/.test(n.tagName));
    if (inline) { if (n.nodeType === 3 && !n.nodeValue.trim() && !p) return; if (!p) { p = document.createElement("p"); out.push(p); } p.appendChild(n); }
    else if (n.nodeType === 1) { p = null; out.push(n); }
  });
  return out;
}
// кладём блоки в тело карты, пока помещаются; не поместившийся блок режем по словам
function fillCard(body, queue) {
  const limit = () => { const r = body.getBoundingClientRect(); return r.bottom - parseFloat(getComputedStyle(body).paddingBottom) + 0.5; };
  const fits = el => el.getBoundingClientRect().bottom <= limit();
  let placed = 0;
  while (queue.length) {
    const n = queue[0]; body.appendChild(n);
    if (fits(n)) { queue.shift(); placed++; continue; }
    const rest = splitBlock(n, limit() - 1);
    if (rest === null) {                     // ни слова не влезло
      if (placed) { body.removeChild(n); }   // начнём с новой карты
      else { queue.shift(); }                // на пустой карте всё равно оставляем (обрежется)
      return;
    }
    if (rest === "ALL") { queue.shift(); placed++; continue; }
    queue[0] = rest; return;
  }
}
// режет блок по границе слов: в n остаётся то, что выше limit; возвращает остаток (или null, если не влезло ничего)
function splitBlock(n, limit) {
  const pts = []; const tw = document.createTreeWalker(n, NodeFilter.SHOW_TEXT);
  for (let t = tw.nextNode(); t; t = tw.nextNode()) { const re = /\S+/g; let m; while ((m = re.exec(t.nodeValue))) pts.push([t, m.index + m[0].length]); }
  if (!pts.length) return null;
  const r = document.createRange();
  const ok = i => { r.setStart(n, 0); r.setEnd(pts[i][0], pts[i][1]); const rs = r.getClientRects(); return rs.length && rs[rs.length - 1].bottom <= limit; };
  let lo = -1, hi = pts.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (ok(mid)) lo = mid; else hi = mid - 1; }
  if (lo < 0) return null;
  if (lo === pts.length - 1) return "ALL";   // весь текст влез, вылезает только отступ — оставляем как есть
  const r2 = document.createRange(); r2.setStart(pts[lo][0], pts[lo][1]); r2.setEnd(n, n.childNodes.length);
  const rest = n.cloneNode(false); rest.appendChild(r2.extractContents());
  const tw2 = document.createTreeWalker(rest, NodeFilter.SHOW_TEXT); const f = tw2.nextNode(); if (f) f.nodeValue = f.nodeValue.replace(/^\s+/, "");
  if (rest.tagName === "OL") rest.setAttribute("start", String((n.querySelectorAll(":scope>li").length) + (+n.getAttribute("start") || 1) - 1));
  return rest;
}
async function prepareCards(root) {
  const w = root.querySelector(".cards-wrap"); if (!w || w.dataset.laid) return;
  if (document.fonts && document.fonts.ready) await document.fonts.ready;
  const live = !w.closest(".pdf-mode"); if (live) w.classList.add("laying");
  try { layoutCards(w); } finally { if (live) w.classList.remove("laying"); }
}
