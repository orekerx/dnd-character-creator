// 10 контрольных PDF (раздел 7 аудита): node tests/e2e/drv.js tests/e2e/pdf10.js
// Сохраняет tests/out/pdf10/*.pdf и tests/out/pdf10/report.json (заполненность каждой страницы по разрезам листа).
const fs = require("fs"), path = require("path");
const OUT = path.join(__dirname, "..", "out", "pdf10"); fs.mkdirSync(OUT, { recursive: true });
const URL0 = process.env.SITE || "file:///workspace/dnd-character-creator.html";
const LONG = "Очень длинная история героя. ".repeat(10);
const CASES = [
  ["fighter-1", `randomCharacter(1,{classId:"fighter",seed:31})`],
  ["rogue-3", `randomCharacter(3,{classId:"rogue",seed:32})`],
  ["ranger-5", `randomCharacter(5,{classId:"ranger",subclassId:"beastmaster",seed:33})`],
  ["druid-8", `randomCharacter(8,{classId:"druid",subclassId:"moon",seed:34})`],
  ["warlock-10", `randomCharacter(10,{classId:"warlock",seed:35})`],
  ["cleric-15", `randomCharacter(15,{classId:"cleric",seed:36})`],
  ["wizard-20", `randomCharacter(20,{classId:"wizard",seed:37})`],
  ["druid-20", `randomCharacter(20,{classId:"druid",seed:38})`],
  ["max-bio", `(()=>{const c=randomCharacter(6,{classId:"bard",seed:39});const L=k=>("${LONG}"+k+". ").repeat(Math.ceil(BIO_MAX/300)).slice(0,BIO_MAX);for(const k of ["appearance","personality","ideals","bonds","flaws","backstory","notes"])c.details[k]=L(k);c.name="Бард с длиннейшей биографией";return c})()`],
  ["long-names-inv", `(()=>{const c=randomCharacter(7,{classId:"paladin",seed:40});c.name="Аэлинор Звездолист-Сианнодель из Дома Серебряных Ветров Предрассветных";const eq=Object.values(DATA.equipment).filter(e=>e.cost).slice(0,60);c.extraItems=eq.map(e=>({uid:uid(),id:e.id,name:e.name+" (подписанный именной экземпляр)",qty:1+(e.id%3),paid:0}));return c})()`],
];
module.exports = async p => {
  await p.goto(URL0); for (let i = 0; i < 40 && !(await p.eval("typeof DATA!=='undefined'&&!!DATA")); i++) await p.sleep(200);
  await p.eval(`(()=>{const f=pdfSlices;window.pdfSlices=pdfSlices=function(box){const s=f(box);window.__sl=s.map(([a,b])=>{const parts=[...box.querySelectorAll(".page[data-part]")].filter(pg=>{const r=pg.getBoundingClientRect(),t=box.getBoundingClientRect().top;return r.top-t<b&&r.bottom-t>a}).map(pg=>pg.dataset.part);const top=box.getBoundingClientRect().top;const lone=[...box.querySelectorAll("h2,h3,h4,.sh-spell-lv,.pg-t")].filter(h=>{const r=h.getBoundingClientRect();const hb=r.bottom-top;if(!(r.top-top>=a&&hb<=b))return false;const nx=h.nextElementSibling;return nx&&nx.getBoundingClientRect().top-top>=b-1}).map(h=>h.textContent.trim().slice(0,30));const clip=[...box.querySelectorAll(".sh-box,.cr-card,.pcard,tr,.sh-spell")].filter(e=>{const r=e.getBoundingClientRect();const t0=r.top-top,t1=r.bottom-top;return t0<b-2&&t1>b+2&&t1-t0<PDF_BODY*0.25&&!e.querySelector(".sh-box,tr")}).map(e=>e.className+":"+e.textContent.trim().slice(0,25));return{h:Math.round(b-a),fill:+((b-a)/PDF_BODY).toFixed(2),parts,lone,clip}});return s}})()`);
  const rep = [];
  for (const [nm, expr] of CASES.filter(c => !process.env.ONLY || process.env.ONLY.split(",").includes(c[0]))) {
    await p.eval(`(()=>{CH=${expr};save(true);UI.exportMode="${process.env.MODE || "cards"}";go("sheet")})()`); await p.sleep(400);
    const todo = await p.eval(`todos(CH).map(t=>t.text)`);
    await p.eval(`(()=>{window.saveBlob=(b,n)=>{window.__pdf=b;window.__n=n};window.__pdf=null;document.querySelector('[data-act="pdf"]').click()})()`); await p.sleep(300);
    if (await p.eval(`!!document.querySelector('#modal [data-act="confirmYes"]')`)) await p.click('#modal [data-act="confirmYes"]');
    for (let i = 0; i < 400 && !(await p.eval("!!window.__pdf")); i++) await p.sleep(250);
    const b64 = await p.eval(`window.__pdf?new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result.split(",")[1]);f.readAsDataURL(window.__pdf)}):""`);
    fs.writeFileSync(path.join(OUT, nm + ".pdf"), Buffer.from(b64, "base64"));
    const sl = await p.eval("window.__sl"); rep.push({ nm, todo, pages: sl });
    console.log(nm, sl.length + " стр.", todo.length ? "TODO: " + todo.join("; ") : "", sl.map(s => s.fill + "[" + s.parts.join(",") + "]" + (s.lone.length ? "{ОДИНОКИЙ:" + s.lone.join("|") + "}" : "") + (s.clip.length ? "{РАЗРЕЗ:" + s.clip.join("|") + "}" : "")).join(" "));
  }
  fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(rep, null, 1));
  const bad = rep.flatMap(r => r.pages.map((s, i) => ({ r: r.nm, i: i + 1, s })).filter(x => x.s.fill < 0.12 || x.s.lone.length || x.s.clip.length));
  bad.forEach(x => console.log("ПРОБЛЕМА", x.r, "стр.", x.i, JSON.stringify(x.s)));
  console.log("PDF10: " + rep.length + " PDF, " + rep.reduce((a, r) => a + r.pages.length, 0) + " страниц, проблем: " + bad.length);
  if (p.errors.length) console.log("JS errors:", p.errors.join("\n"));
  if (bad.length || p.errors.length) throw new Error("PDF: проблемы раскладки");
};
