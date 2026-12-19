// Starts the built VS Code's own web server with a throwaway profile and opens a text file in headless Chrome. The
// file holds the words alpine, alpaca and alphabet, which VS Code's word-based suggestions offer as you type. The
// check types on a new line, with real key events, and looks for the suggestion list.
//
//   node suggest.mjs stock   no setting: typing "a" shows the suggestions  (guard)
//   node suggest.mjs min     "editor.suggest.minWordLength": 3: after "a" and "al" no suggestions; after "alp" they
//                            show  (proof)
//   node suggest.mjs manual  the same setting: after "a" no suggestions, Ctrl+Space shows them  (proof)
//   node suggest.mjs live    the setting changed from 0 to 3 while the file is open: "a" no longer shows them,
//                            "alp" does  (proof)
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";

const mode = process.argv[2];
if (!["stock", "min", "manual", "live"].includes(mode)) {
  console.error("usage: node suggest.mjs stock|min|manual|live");
  process.exit(2);
}
const app = process.cwd();
const main = path.join(app, "out/server-main.js");
if (!fs.existsSync(main)) {
  console.error("no built VS Code in " + app + " (run the build first)");
  process.exit(2);
}
const browser = [
  process.env.CHROME,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser",
].find((c) => c && fs.existsSync(c));
if (!browser) {
  console.error("no Chrome/Chromium found; set CHROME");
  process.exit(2);
}

// inside the app's own ignored build folder: a short path, which the server needs for its sockets
fs.mkdirSync(path.join(app, ".build"), { recursive: true });
const dir = fs.mkdtempSync(path.join(app, ".build", "sg-"));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "sg-chrome-"));
const settings = path.join(dir, "data/data/Machine/settings.json");
// the folder and the shared settings beside it: in the temporary folder, outside the app
const root = fs.mkdtempSync(path.join(os.tmpdir(), "sg-ws-"));
const work = path.join(root, "work");
fs.mkdirSync(path.dirname(settings), { recursive: true });
fs.mkdirSync(work);
const json = (file, value) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(value, null, 2)); };
const base = {
  "workbench.startupEditor": "none", "telemetry.telemetryLevel": "off", "extensions.autoCheckUpdates": false,
  "workbench.secondarySideBar.defaultVisibility": "hidden", "chat.disableAIFeatures": true, "git.enabled": false,
  "security.workspace.trust.enabled": false, "window.title": "sg ${activeEditorShort}", "editor.quickSuggestionsDelay": 10, "editor.wordBasedSuggestions": "currentDocument",
};
const MODE_SETTINGS = {
  stock: {},
  min: { "editor.suggest.minWordLength": 3 },
  manual: { "editor.suggest.minWordLength": 3 },
  live: { "editor.suggest.minWordLength": 0 },
};
json(settings, { ...base, ...MODE_SETTINGS[mode] });
fs.writeFileSync(path.join(work, "words.txt"), "alpine alpaca alphabet\n");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let log = "";
const start = (command, args, env = {}) => {
  const child = spawn(command, args, { cwd: app, env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"] });
  child.stdout.on("data", (d) => (log += d));
  child.stderr.on("data", (d) => (log += d));
  return child;
};
const server = start(process.execPath, [main, "--host", "127.0.0.1", "--port", "0", "--without-connection-token", "--accept-server-license-terms", "--disable-workspace-trust",
  "--server-data-dir", path.join(dir, "data"), "--telemetry-level", "off"], { NODE_ENV: "development", VSCODE_DEV: "1" });
// --no-sandbox: a browser cannot start its own sandbox inside the operating-system sandbox this check runs in
const chrome = start(browser, ["--headless=new", "--no-sandbox", "--disable-gpu", "--disable-crash-reporter", "--disable-breakpad",
  "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--disable-background-networking", "--disable-sync",
  "--window-size=1280,800", "--user-data-dir=" + profile, "--remote-debugging-port=0", "about:blank"]);
const end = async (code) => {
  for (const child of [chrome, server]) { try { child.kill("SIGKILL"); } catch {} }
  await sleep(1500);
  for (const d of [dir, profile, root]) { try { fs.rmSync(d, { recursive: true, force: true, maxRetries: 5 }); } catch {} }
  process.exit(code);
};
const fail = (message) => { console.error("FAIL: " + message); return end(1); };
const until = async (what, seconds, f) => {
  for (let i = 0; i < seconds * 4; i++) { const v = await f().catch(() => null); if (v) return v; await sleep(250); }
  console.error(log.slice(-1500));
  await fail(what);
};

const web = await until("the VS Code server did not start", 60, async () => /Extension host agent listening on (\d+)/.exec(log)?.[1]);
const port = await until("the browser did not start", 60, async () => /DevTools listening on ws:\/\/[^:]+:(\d+)/.exec(log)?.[1]);
const page = await until("no browser page", 30, async () => (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page"));
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const waiting = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); waiting.get(d.id)?.(d.result ?? {}); waiting.delete(d.id); };
const send = (method, params = {}) => new Promise((r) => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const js = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true })).result?.value;
const file = "vscode-remote://127.0.0.1:" + web + path.join(work, "words.txt");
await send("Page.enable");
await send("Page.navigate", { url: `http://127.0.0.1:${web}/?folder=${encodeURIComponent(work)}&payload=${encodeURIComponent(JSON.stringify([["openFile", file]]))}` });
await send("DOM.enable");
await send("CSS.enable");
const box = (selector) => js(`(() => { const e = ${selector}; if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; })()`);
const mouse = async (type, x, y, button = "left", clickCount = 1) => send("Input.dispatchMouseEvent", { type, x, y, button, buttons: type === "mouseReleased" ? 0 : (button === "middle" ? 4 : 1), clickCount });
const click = async (b, { button = "left", count = 1 } = {}) => {
  const x = b.x + b.w / 2, y = b.y + b.h / 2;
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
  for (let c = 1; c <= count; c++) { await mouse("mousePressed", x, y, button, c); await mouse("mouseReleased", x, y, button, c); }
};

const title = () => js("document.title");
const key = async (k, code, kc, modifiers = 0) => { await send("Input.dispatchKeyEvent", { type: "rawKeyDown", key: k, code, windowsVirtualKeyCode: kc, modifiers }); await send("Input.dispatchKeyEvent", { type: "keyUp", key: k, code, windowsVirtualKeyCode: kc, modifiers }); await sleep(120); };
const typeKey = async (ch) => { await send("Input.dispatchKeyEvent", { type: "keyDown", key: ch, text: ch, unmodifiedText: ch }); await send("Input.dispatchKeyEvent", { type: "keyUp", key: ch }); await sleep(150); };
const enter = async () => { await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, text: "\r" }); await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 }); await sleep(200); };
// the suggestion list: visible, with the words it offers
const shown = () => js(`(() => { const w = document.querySelector(".monaco-editor .suggest-widget"); if (!w || !w.classList.contains("visible")) return null; return [...w.querySelectorAll(".monaco-list-row .label-name")].map(e => e.textContent).join(","); })()`);
// waits long enough for the list to appear (delay 10 ms); null when it did not
const settle = async () => { for (let i = 0; i < 12; i++) { const s = await shown(); if (s) return s; await sleep(150); } return null; };
// a new line at the end of the file, with nothing open
const freshLine = async () => { await key("Escape", "Escape", 27); await key("End", "End", 35); await key("ArrowDown", "ArrowDown", 40); await key("End", "End", 35); await enter(); await key("Escape", "Escape", 27); };
const type = async (s) => { for (const ch of s) await typeKey(ch); return settle(); };

await until("the file did not open", 90, async () => (await title())?.includes("words.txt"));
await sleep(2000);
await click(await box(`[...document.querySelectorAll(".monaco-editor .view-lines .view-line")].find(l => l.textContent.startsWith("alpine"))?.querySelector("span span")`));
await sleep(600);

if (mode === "stock") {
  await freshLine();
  const a = await type("a");
  if (!a || !a.includes("alpine")) await fail("without the setting, typing \"a\" should show the suggestions: " + a);
  console.log(`OK stock: without the setting, "a" shows the suggestions (${a})`);
  await end(0);
}
if (mode === "live") {
  await freshLine();
  const a = await type("a");
  if (!a) await fail("with minWordLength 0, typing \"a\" should show the suggestions");
  json(settings, { ...base, "editor.suggest.minWordLength": 3 });
  await sleep(2500);
  await freshLine();
  const a2 = await type("a");
  if (a2) await fail("minWordLength set to 3 while the file is open: \"a\" still shows the suggestions: " + a2);
  const alp = await type("lp");
  if (!alp || !alp.includes("alpine")) await fail("after \"alp\" the suggestions should show: " + alp);
  console.log(`OK live: minWordLength changed to 3 while open: "a" shows nothing, "alp" shows ${alp}`);
  await end(0);
}
await freshLine();
const a = await type("a");
if (a) await fail("with minWordLength 3, typing \"a\" should show no suggestions: " + a);
if (mode === "manual") {
  await key(" ", "Space", 32, 2);
  const m = await settle();
  if (!m || !m.includes("alpine")) await fail("Ctrl+Space after \"a\" should show the suggestions: " + m);
  console.log(`OK manual: with minWordLength 3, "a" shows nothing, Ctrl+Space shows ${m}`);
  await end(0);
}
const al = await type("l");
if (al) await fail("with minWordLength 3, \"al\" should show no suggestions: " + al);
const alp = await type("p");
if (!alp || !alp.includes("alpine")) await fail("with minWordLength 3, \"alp\" should show the suggestions: " + alp);
console.log(`OK min: with minWordLength 3, "a" and "al" show nothing, "alp" shows ${alp}`);
await end(0);
