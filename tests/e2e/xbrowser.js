// Кросс-браузерная проверка (Firefox, WebKit через Playwright; Chromium — основной E2E через CDP).
// Запуск: PW=/путь/к/node_modules/playwright node tests/e2e/xbrowser.js [firefox webkit chromium]
const pw = require(process.env.PW || "playwright");
const URL0 = process.env.SITE || "file:///workspace/dnd-character-creator.html";
(async () => {
  const names = process.argv.slice(2).length ? process.argv.slice(2) : ["firefox", "webkit"];
  let fails = 0;
  for (const name of names) {
    const br = await pw[name].launch(); const page = await br.newPage({ viewport: { width: 1366, height: 900 } });
    const errors = []; page.on("pageerror", e => errors.push(e.message)); page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
    const ok = (t, c, info = "") => { if (!c) fails++; console.log(`${c ? "PASS" : "FAIL"} [${name}] ${t}${info ? " — " + info : ""}`); };
    await page.goto(URL0); await page.waitForFunction(() => typeof DATA !== "undefined" && DATA && document.querySelector(".topbar"), null, { timeout: 30000 });
    ok("загрузка без ошибок JS", errors.length === 0, errors.join("; "));
    await page.evaluate(() => { CH = randomCharacter(5, { classId: "wizard", seed: 5 }); UNDO.length = 0; save(true); go("sheet"); });
    const orig = await page.evaluate(() => JSON.stringify(CH.prepared));
    ok("лист построен, нет undefined/NaN", await page.evaluate(() => !!document.querySelector(".sheet") && !/undefined|NaN/.test(document.querySelector(".sheet").innerText)));
    const setLevel = v => page.evaluate(v => { const s = document.querySelector('select[data-bind="level"]'); s.value = String(v); s.dispatchEvent(new Event("change", { bubbles: true })); }, v);
    await setLevel(1); await page.waitForTimeout(250);
    ok("понижение уровня: окно подтверждения", await page.evaluate(() => /Понизить уровень/.test((document.querySelector("#modal") || {}).innerText || "")));
    await page.click('#modal [data-act="confirmYes"]'); await page.waitForTimeout(250);
    await setLevel(5); await page.waitForTimeout(250);
    ok("5→1→5 возвращает подготовленные", await page.evaluate(o => JSON.stringify(CH.prepared) === o, orig));
    await page.keyboard.press("Control+z"); await page.waitForTimeout(200);
    ok("Ctrl+Z", await page.evaluate(() => CH.level === 1));
    const code = await page.evaluate(() => packChar(CH));
    await page.goto(URL0 + "#c=" + code); await page.waitForFunction(() => typeof CH !== "undefined" && CH && document.querySelector(".sheet"), null, { timeout: 30000 });
    ok("ссылка на персонажа открывается", await page.evaluate(() => CH.level === 1 && CH.classId === "wizard"));
    for (const w of [320, 768, 1920]) { await page.setViewportSize({ width: w, height: 900 }); await page.waitForTimeout(150); ok(`ширина ${w}: нет горизонтальной прокрутки`, await page.evaluate(() => document.documentElement.scrollWidth - innerWidth <= 1)); }
    await page.setViewportSize({ width: 1366, height: 900 });
    await page.evaluate(() => { CH = randomCharacter(8, { classId: "druid", subclassId: "moon", seed: 34 }); save(true); UI.exportMode = "full"; go("sheet"); window.saveBlob = (b, n) => { window.__pdf = b; }; window.__pdf = null; document.querySelector('[data-act="pdf"]').click(); });
    await page.waitForTimeout(300); if (await page.$('#modal [data-act="confirmYes"]')) await page.click('#modal [data-act="confirmYes"]');
    await page.waitForFunction(() => !!window.__pdf, null, { timeout: 180000 }).catch(() => { });
    const info = await page.evaluate(async () => { if (!window.__pdf) return null; const t = new TextDecoder("latin1").decode(await window.__pdf.arrayBuffer()); return { pages: (t.match(/\/Type \/Page\b/g) || []).length, head: t.slice(0, 8), kb: Math.round(window.__pdf.size / 1024) }; });
    ok("PDF (полный лист, друид 8 с существами)", info && info.head.startsWith("%PDF") && info.pages >= 5, info ? info.pages + " стр., " + info.kb + " КБ" : "нет файла");
    await page.screenshot({ path: `tests/out/shots/xb-${name}.png` });
    ok("нет ошибок JS за сессию", errors.length === 0, errors.slice(0, 3).join("; "));
    await br.close();
  }
  console.log(fails ? `FAIL: ${fails}` : "ALL PASS"); process.exit(fails ? 1 : 0);
})();
