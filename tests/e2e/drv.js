// Минимальный драйвер Chromium через DevTools Protocol (без зависимостей): node tests/e2e/drv.js <script.js>
// Скрипт экспортирует async (page) => {...}. Страница: goto, eval, click, shot, send, sleep, errors.
const { spawn } = require("child_process"); const fs = require("fs"); const os = require("os"); const path = require("path");
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function launch() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cdp-"));
  const bin = process.env.CHROME || ["chromium", "chromium-browser", "google-chrome"].find(b => { try { require("child_process").execSync("which " + b, { stdio: "ignore" }); return true; } catch (e) { return false; } });
  const pr = spawn(bin, ["--headless=new", "--no-sandbox", "--disable-gpu", "--remote-debugging-port=0", "--user-data-dir=" + dir, "--font-render-hinting=none", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const wsUrl = await new Promise((res, rej) => { let buf = ""; pr.stderr.on("data", d => { buf += d; const m = buf.match(/DevTools listening on (ws:\/\/\S+)/); if (m) res(m[1]); }); setTimeout(() => rej(new Error("chromium не запустился")), 20000); });
  const port = new URL(wsUrl).port;
  const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const target = list.find(t => t.type === "page");
  const ws = new WebSocket(target.webSocketDebuggerUrl); await new Promise(r => ws.addEventListener("open", r));
  let id = 0; const pend = {}; const errors = [];
  ws.addEventListener("message", ev => { const m = JSON.parse(ev.data); if (m.id && pend[m.id]) { pend[m.id](m); delete pend[m.id]; }
    if (m.method === "Runtime.exceptionThrown") errors.push("EXC " + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
    if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") errors.push("console.error " + m.params.args.map(a => a.value ?? a.description).join(" ")); });
  const send = (method, params = {}) => new Promise(r => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
  await send("Runtime.enable"); await send("Page.enable");
  const page = {
    send, sleep, errors,
    async goto(url) { await send("Page.navigate", { url }); await sleep(900); },
    async eval(expr) { const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || JSON.stringify(r.result.exceptionDetails)); return r.result.result.value; },
    async click(sel) { return page.eval(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)throw new Error("нет элемента ${sel.replace(/"/g, "'")}");e.click();return true})()`); },
    async size(w, h, mobile = false) { await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile }); await sleep(250); },
    async shot(file, { w = 1400, h = 1000, mobile = false, full = false } = {}) { await page.size(w, h, mobile); let clip; if (full) { const H = await page.eval("document.documentElement.scrollHeight"); clip = { x: 0, y: 0, width: w, height: Math.min(H, 12000), scale: 1 }; } const r = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: !!full, ...(clip ? { clip } : {}) }); fs.writeFileSync(file, Buffer.from(r.result.data, "base64")); return file; },
  };
  await page.size(1400, 1000);
  return { page, close: async () => { try { ws.close(); } catch (e) { } pr.kill("SIGKILL"); await sleep(300); try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { } } };
}
module.exports = { launch };
if (require.main === module) {
  (async () => { const { page, close } = await launch(); let code = 0; try { await require(path.resolve(process.argv[2]))(page); } catch (e) { console.log("SCRIPT ERROR", e.message); code = 1; } finally { if (page.errors.length) console.log(page.errors.join("\n")); await close(); process.exit(code); } })();
}
