// E2E: node tests/e2e/drv.js tests/e2e/e2e.js  (собранный сайт: /workspace/dnd-character-creator.html или $SITE)
const fs = require("fs"); const path = require("path");
const OUT = path.join(__dirname, "..", "out"); fs.mkdirSync(path.join(OUT, "pdf"), { recursive: true }); fs.mkdirSync(path.join(OUT, "shots"), { recursive: true });
const URL0 = process.env.SITE || "file:///workspace/dnd-character-creator.html";
const results = []; const ok = (name, cond, info = "") => { results.push({ name, ok: !!cond, info }); console.log((cond ? "PASS " : "FAIL ") + name + (info ? " — " + info : "")); };
module.exports = async p => {
  const load = async () => { await p.goto(URL0); for (let i = 0; i < 40 && !(await p.eval("typeof DATA!=='undefined'&&!!DATA&&!!document.querySelector('.topbar')")); i++) await p.sleep(200); };
  await load();
  ok("загрузка без ошибок JS", p.errors.length === 0, p.errors.join("; "));
  // ---- BUG-001 через интерфейс
  await p.eval(`(()=>{CH=randomCharacter(1,{classId:"ranger",seed:11});save(true);go("sheet")})()`); await p.sleep(300);
  const setLevel = v => p.eval(`(()=>{const s=document.querySelector('select[data-bind="level"]');s.value="${v}";s.dispatchEvent(new Event("change",{bubbles:true}))})()`);
  await setLevel(5); await p.sleep(200);
  await p.eval(`document.querySelector('[data-act="autoall"]')&&document.querySelector('[data-act="autoall"]').click()`); await p.sleep(300);
  ok("5 ур.: персонаж готов после «Доделать»", await p.eval(`todos(CH).length===0&&CH.spells.length===6`));
  await setLevel(1); await p.sleep(250);
  const modal = await p.eval(`(document.querySelector('#modal')||{}).innerText||""`);
  ok("понижение уровня: подтверждение со списком сбрасываемого", /Понизить уровень/.test(modal) && /Подготовленные заклинания/.test(modal), modal.slice(0, 120).replace(/\n/g, " "));
  await p.shot(path.join(OUT, "shots", "level-down-confirm.png"), { w: 1200, h: 800 });
  await p.click('#modal [data-act="confirmYes"]'); await p.sleep(300);
  ok("после понижения: 2 заклинания 1 круга, нет доп. языков, без ошибок", await p.eval(`CH.level===1&&CH.spells.length===2&&CH.spells.every(id=>IDX.spell[id].level===1)&&CH.langExtra.length===0&&todos(CH).length===0`));
  await p.sleep(400); await load();
  ok("после перезагрузки состояние то же", await p.eval(`CH&&CH.level===1&&CH.spells.length===2&&todos(CH).length===0`));
  await p.eval(`go("sheet")`); await setLevel(5); await p.sleep(250);
  ok("повышение обратно возвращает отложенные выборы", await p.eval(`CH.level===5&&CH.spells.length===6&&CH.langExtra.length===2`));
  await p.click('[data-act="undo"]'); await p.sleep(200);
  ok("кнопка «Отменить» возвращает предыдущий уровень", await p.eval(`CH.level===1`));
  // ---- черновик: ошибки → статус и предупреждение при экспорте
  await p.eval(`(()=>{CH.level=5;CH.spells=[];save(true);render()})()`); await p.sleep(200);
  ok("при ошибках нет статуса «Персонаж заполнен корректно», есть «Черновик»", await p.eval(`!document.body.innerText.includes("Персонаж заполнен корректно")&&!!document.querySelector(".draft-badge")`));
  await p.eval(`window.saveBlob=(b,n)=>{window.__pdf=b;window.__n=n};window.__pdf=null;document.querySelector('[data-act="pdf"]').click()`); await p.sleep(200);
  ok("экспорт с ошибками — явное предупреждение", await p.eval(`/В персонаже есть ошибки/.test((document.querySelector('#modal')||{}).innerText||"")`));
  await p.click('#modal [data-act="confirmYes"]'); for (let i = 0; i < 120 && !(await p.eval("!!window.__pdf")); i++) await p.sleep(250);
  ok("черновик PDF помечен в имени файла", await p.eval(`/черновик/.test(window.__n||"")`), await p.eval("window.__n"));
  // ---- удаление через подсказку
  await p.eval(`go("home")`); await p.sleep(200);
  const n0 = await p.eval(`Object.keys(allChars()).length`);
  await p.click('[data-act="del"]'); await p.sleep(150);
  ok("удаление: подсказка в стиле сайта над кнопкой", await p.eval(`!!document.getElementById("popc")&&/Точно удалить/.test(document.getElementById("popc").innerText)`));
  await p.click('#popc [data-act="popNo"]'); await p.sleep(100);
  ok("«Нет» ничего не удаляет", await p.eval(`!document.getElementById("popc")&&Object.keys(allChars()).length===${n0}`));
  await p.click('[data-act="del"]'); await p.sleep(100); await p.click('#popc [data-act="popYes"]'); await p.sleep(200);
  ok("«Да» удаляет персонажа", await p.eval(`Object.keys(allChars()).length===${n0 - 1}`));
  // ---- импорт / экспорт / ссылка
  const json = await p.eval(`JSON.stringify(randomCharacter(7,{classId:"cleric",seed:5}))`);
  await p.eval(`(()=>{const inp=document.querySelector('input[data-act="import"]');const dt=new DataTransfer();dt.items.add(new File([${JSON.stringify(json)}],"x.json",{type:"application/json"}));inp.files=dt.files;inp.dispatchEvent(new Event("change",{bubbles:true}))})()`); await p.sleep(600);
  ok("импорт JSON → лист, пересчёт, без ошибок", await p.eval(`STEP==="sheet"&&CH.classId==="cleric"&&CH.level===7&&todos(CH).length===0`));
  await p.eval(`(()=>{const inp=document.querySelector('input[data-act="import"]');if(!inp)return;})()`);
  const code = await p.eval(`packChar(CH)`); const hp = await p.eval(`derive(CH).hp`);
  await p.goto(URL0 + "#c=" + code); await p.sleep(1500);
  ok("ссылка на персонажа открывает того же героя", await p.eval(`STEP==="sheet"&&derive(CH).hp===${hp}&&CH.classId==="cleric"`));
  await p.eval(`(()=>{const inp=document.createElement("input");})()`);
  // повреждённый файл
  await p.eval(`go("home")`); await p.sleep(200);
  await p.eval(`(()=>{const inp=document.querySelector('input[data-act="import"]');const dt=new DataTransfer();dt.items.add(new File(["{oops"],"bad.json"));inp.files=dt.files;inp.dispatchEvent(new Event("change",{bubbles:true}))})()`); await p.sleep(400);
  ok("повреждённый файл — понятная ошибка, без падения", await p.eval(`[...document.querySelectorAll(".toast")].some(t=>/Не удалось прочитать файл/.test(t.textContent))`));
  // ---- копия
  await p.eval(`(()=>{CH=randomCharacter(3,{classId:"bard",seed:8});save(true);go("sheet")})()`); await p.sleep(200);
  const id0 = await p.eval("CH.id"); await p.click('[data-act="dup"]'); await p.sleep(400);
  await p.eval(`(()=>{CH.name="Изменённая копия";save(true)})()`); await p.sleep(100);
  ok("копия независима от оригинала", await p.eval(`CH.id!=="${id0}"&&allChars()["${id0}"].name!=="Изменённая копия"`));
  // ---- BUG-028/031: Ctrl+Z, ссылка и импорт после понижения уровня (отложенные выборы не теряются)
  const canon = `(c=>{const o=JSON.parse(JSON.stringify(c));delete o.updated;delete o.created;delete o.id;return JSON.stringify(o)})`;
  const sameChoices = orig => `(o=>{const c=CH;return c.level===5&&["prepared","spells","cantrips","subOpt","maneuvers","classSkills","expertise"].every(k=>JSON.stringify(c[k])===JSON.stringify(o[k]))})(${orig})`;
  const confirmIf = async () => { if (await p.eval(`!!document.querySelector('#modal [data-act="confirmYes"]')`)) await p.click('#modal [data-act="confirmYes"]'); await p.sleep(250); };
  for (const [cid, sub, seed] of [["wizard", "", 5], ["fighter", "battlemaster", 6]]) {
    const orig = await p.eval(`(()=>{CH=randomCharacter(5,{classId:"${cid}",${sub ? `subclassId:"${sub}",` : ""}seed:${seed}});UNDO.length=0;save(true);go("sheet");return ${canon}(CH)})()`); await p.sleep(250);
    await setLevel(1); await p.sleep(250); await confirmIf();
    ok(`${cid}: 5→1 применилось`, await p.eval(`CH.level===1`));
    await p.eval(`document.dispatchEvent(new KeyboardEvent("keydown",{key:"z",ctrlKey:true,bubbles:true}))`); await p.sleep(250);
    ok(`${cid}: Ctrl+Z после понижения возвращает персонажа целиком`, await p.eval(`${canon}(CH)===${JSON.stringify(orig)}`));
    await setLevel(1); await p.sleep(250); await confirmIf();
    const code = await p.eval(`packChar(CH)`); const json = await p.eval(`JSON.stringify(CH)`);
    // ссылка на персонажа 1 ур. → открыть → 5 ур.
    await p.goto(URL0 + "#c=" + code); for (let i = 0; i < 40 && !(await p.eval("typeof CH!=='undefined'&&!!CH&&!!document.querySelector('.sheet')")); i++) await p.sleep(200);
    await setLevel(5); await p.sleep(300);
    ok(`${cid}: ссылка (1 ур.) → 5 ур. возвращает все выборы`, await p.eval(sameChoices(orig)));
    // перезагрузка страницы на 1 ур. → 5 ур.
    await setLevel(1); await p.sleep(250); await confirmIf(); await p.sleep(400); await load(); await p.eval(`go("sheet")`); await p.sleep(200);
    await setLevel(5); await p.sleep(300);
    ok(`${cid}: перезагрузка (1 ур.) → 5 ур. возвращает все выборы`, await p.eval(sameChoices(orig)));
    // импорт JSON-файла персонажа 1 ур. → 5 ур.
    await p.eval(`go("home")`); await p.sleep(200);
    await p.eval(`(()=>{const inp=document.querySelector('input[data-act="import"]');const dt=new DataTransfer();dt.items.add(new File([${JSON.stringify(json)}],"hero.json",{type:"application/json"}));inp.files=dt.files;inp.dispatchEvent(new Event("change",{bubbles:true}))})()`); await p.sleep(600);
    await setLevel(5); await p.sleep(300);
    ok(`${cid}: импорт JSON (1 ур.) → 5 ур. возвращает все выборы`, await p.eval(sameChoices(orig)));
  }
  // ---- ширины экрана: без горизонтальной прокрутки
  for (const [step, setup] of [["home", `go("home")`], ["class", `go("class")`], ["features", `go("features")`], ["spells", `go("spells")`], ["sheet", `go("sheet")`]]) {
    await p.eval(`(()=>{CH=randomCharacter(9,{classId:"wizard",seed:4});CH.name="Аэлинор Звездолист-Сианнодель";save(true);${setup}})()`);
    for (const w of [320, 375, 390, 430, 768, 1024, 1366, 1920]) {
      await p.size(w, 900, w < 800); await p.sleep(120);
      const ov = await p.eval(`document.documentElement.scrollWidth-innerWidth`);
      ok(`ширина ${w}px, ${step}: нет горизонтальной прокрутки`, ov <= 1, "лишние " + ov + "px");
      if ((w === 320 || w === 1366) && ["home", "sheet", "features"].includes(step)) await p.shot(path.join(OUT, "shots", `${step}-${w}.png`), { w, h: 900, mobile: w < 800 });
    }
  }
  await p.size(1400, 1000);
  // ---- PDF во всех режимах
  const chars = [["wizard", 5, "wizard-5"], ["fighter", 4, "fighter-4"], ["ranger", 5, "ranger-fey-5"], ["barbarian", 1, "barbarian-1"]];
  for (const [cid, L, nm] of chars) {
    await p.eval(`(()=>{CH=randomCharacter(${L},{classId:"${cid}",${cid === "ranger" ? 'subclassId:"fey-wanderer",' : ""}seed:21});save(true);go("sheet")})()`); await p.sleep(300);
    const modes = nm === "wizard-5" ? ["compact", "full", "cards", "guide", "eco"] : ["guide"];
    for (const m of modes) {
      await p.eval(`(()=>{UI.exportMode="${m}";window.saveBlob=(b,n)=>{window.__pdf=b;window.__n=n};window.__pdf=null;document.querySelector('[data-act="pdf"]').click()})()`);
      for (let i = 0; i < 240 && !(await p.eval("!!window.__pdf")); i++) await p.sleep(250);
      const b64 = await p.eval(`window.__pdf?new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result.split(",")[1]);f.readAsDataURL(window.__pdf)}):""`);
      const file = path.join(OUT, "pdf", `${nm}-${m}.pdf`); if (b64) fs.writeFileSync(file, Buffer.from(b64, "base64"));
      const s = b64 ? Buffer.from(b64, "base64").toString("latin1") : ""; const pages = (s.match(/\/Type \/Page\b/g) || []).length;
      ok(`PDF ${nm} режим ${m}`, b64 && s.startsWith("%PDF-1.4") && /%%EOF\s*$/.test(s) && pages > 0 && /MediaBox \[0 0 595.28 841.89\]/.test(s), pages + " стр., " + Math.round((b64.length * 0.75) / 1024) + " КБ");
    }
  }
  // ---- недоступный localStorage
  await p.eval(`localStorage.clear()`);
  await p.send("Page.addScriptToEvaluateOnNewDocument", { source: `Object.defineProperty(window,"localStorage",{get(){throw new Error("denied")}})` });
  await load();
  ok("localStorage недоступен: сайт работает", await p.eval(`!!document.querySelector(".hero")`) && !p.errors.some(e => /denied/.test(e)), p.errors.slice(-2).join("; "));
  await p.eval(`(()=>{CH=randomCharacter(2,{seed:1});save(true);go("sheet")})()`); await p.sleep(300);
  ok("без хранилища — лист строится, есть предупреждение", await p.eval(`!!document.querySelector(".sheet")&&[...document.querySelectorAll(".toast")].some(t=>/сохран/i.test(t.textContent))`));
  fs.writeFileSync(path.join(OUT, "e2e-results.json"), JSON.stringify(results, null, 1));
  const fail = results.filter(r => !r.ok).length; console.log(`E2E: ${results.length - fail}/${results.length} прошло`);
  if (p.errors.length) console.log("JS errors:", p.errors.join("\n"));
  if (fail) throw new Error(fail + " E2E-проверок не прошло");
};
