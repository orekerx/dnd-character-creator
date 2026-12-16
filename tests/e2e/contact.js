// Обзорные листы страниц PDF: node tests/e2e/drv.js tests/e2e/contact.js (после pdftoppm в tests/out/pdf10/png/<имя>/)
const fs = require("fs"), path = require("path");
const DIR = path.join(__dirname, "..", "out", "pdf10", "png");
module.exports = async p => {
  for (const nm of fs.readdirSync(DIR).filter(n => fs.statSync(path.join(DIR, n)).isDirectory())) {
    const files = fs.readdirSync(path.join(DIR, nm)).filter(f => f.endsWith(".png")).sort();
    const html = `<body style="margin:0;background:#888;display:flex;flex-wrap:wrap;gap:6px;padding:6px;width:1588px">${files.map((f, i) => `<div style="position:relative"><img src="data:image/png;base64,${fs.readFileSync(path.join(DIR, nm, f)).toString("base64")}" style="width:220px;border:1px solid #000;display:block"><b style="position:absolute;top:2px;left:4px;background:#ff0;font:14px sans-serif">${i + 1}</b></div>`).join("")}</body>`;
    const tmp = path.join(DIR, nm + ".html"); fs.writeFileSync(tmp, html);
    await p.goto("file://" + tmp); await p.sleep(500);
    await p.shot(path.join(DIR, "..", nm + "-all.png"), { w: 1600, h: 400, full: true });
  }
};
