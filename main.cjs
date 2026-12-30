const { app, BrowserWindow, ipcMain, shell } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const { ChatGPTConnector } = require("./src/providers/chatgpt.cjs");
const { ClaudeConnector } = require("./src/providers/claude.cjs");
const { AntigravityConnector } = require("./src/providers/antigravity.cjs");

const providers = [
  { id: "openai-chatgpt", name: "ChatGPT / Codex", kind: "web", usageUrl: "https://chatgpt.com/settings/usage?tab=overview", connector: new ChatGPTConnector() },
  { id: "claude", name: "Claude", kind: "web", usageUrl: "https://claude.ai/settings/usage", connector: new ClaudeConnector() },
  { id: "antigravity", name: "Google Antigravity", kind: "cli", connector: new AntigravityConnector() }
];
const byId = new Map(providers.map((provider) => [provider.id, provider]));
const providerWindows = new Map();
const refreshTimers = new Map();
let widget;
let stateFile;
let state = { providers: {} };

function persist() {
  try { fs.writeFileSync(stateFile, JSON.stringify(state, null, 2)); } catch (error) { console.error("Unable to save usage state", error); }
}
function loadState() {
  try {
    const parsed = JSON.parse(fs.readFileSync(stateFile, "utf8"));
    state = parsed.providers ? parsed : { providers: { "openai-chatgpt": { connected: !!parsed.connected, snapshot: parsed.snapshot || null } } };
  } catch { state = { providers: {} }; }
  for (const provider of providers) state.providers[provider.id] ||= { connected: false, snapshot: null };
}
function broadcast() {
  if (widget && !widget.isDestroyed()) widget.webContents.send("providers-state", state.providers);
}
function getWebWindow(provider, show = false) {
  let win = providerWindows.get(provider.id);
  if (win && !win.isDestroyed()) {
    if (show) { win.show(); win.focus(); }
    return win;
  }
  win = new BrowserWindow({
    width: 920, height: 760, show,
    title: `${provider.name} Usage`,
    webPreferences: { partition: `persist:ai-usage-${provider.id}`, contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  providerWindows.set(provider.id, win);
  win.on("closed", () => providerWindows.delete(provider.id));
  win.webContents.on("did-finish-load", () => {
    setTimeout(() => {
      if (!win.isDestroyed()) checkProvider(provider.id, { show: win.isVisible() });
    }, 350);
  });
  win.loadURL(provider.usageUrl);
  if (!show) win.once("ready-to-show", () => { if (!win.isDestroyed()) win.hide(); });
  return win;
}
function collectPageData(win) {
  return win.webContents.executeJavaScript(`({url:location.href,text:document.body?.innerText||"",bars:[...document.querySelectorAll('[role="progressbar"]')].map((e)=>({label:e.getAttribute('aria-label')||e.parentElement?.innerText||"",value:e.getAttribute('aria-valuenow')||e.getAttribute('aria-valuetext')||"",valueText:e.innerText||""}))})`, true);
}
async function checkProvider(id, { show = false } = {}) {
  const provider = byId.get(id);
  if (!provider) return;
  const entry = state.providers[id];
  try {
    if (provider.kind === "cli") {
      const snapshot = await provider.connector.readUsage();
      entry.snapshot = snapshot;
      entry.connected = snapshot.status === "connected";
    } else {
      let win = getWebWindow(provider, show);
      if (!win.webContents.isLoading()) {
        const data = await collectPageData(win);
        const snapshot = provider.connector.parsePage(data);
        if (snapshot) {
          entry.snapshot = snapshot;
          entry.connected = snapshot.status === "connected";
          if (entry.connected && !show) win.hide();
        } else if (!entry.snapshot) {
          entry.snapshot = { providerId: id, accountLabel: provider.name, windows: [], updatedAt: new Date().toISOString(), status: "waiting", message: `Open ${provider.name} Usage and sign in if asked.` };
        }
        if (show && entry.connected) win.hide();
      }
    }
  } catch (error) {
    entry.snapshot = { providerId: id, accountLabel: provider.name, windows: [], updatedAt: new Date().toISOString(), status: "error", message: error.message };
  }
  persist(); broadcast();
  return entry.snapshot;
}
function scheduleProvider(provider) {
  clearInterval(refreshTimers.get(provider.id));
  refreshTimers.set(provider.id, setInterval(() => {
    if (state.providers[provider.id]?.connected) checkProvider(provider.id);
  }, 30000));
}
function createWidget() {
  widget = new BrowserWindow({ width: 490, height: 700, minWidth: 430, minHeight: 570, resizable: true, frame: false, transparent: false, backgroundColor: "#101720", alwaysOnTop: true, show: false, webPreferences: { preload: path.join(__dirname, "preload.cjs"), contextIsolation: true, nodeIntegration: false, sandbox: false } });
  widget.loadFile(path.join(__dirname, "renderer", "index.html"));
  widget.once("ready-to-show", () => widget.show());
  widget.on("closed", () => { widget = null; });
}

app.whenReady().then(() => {
  stateFile = path.join(app.getPath("userData"), "usage-state.json");
  loadState();
  createWidget();
  for (const provider of providers) {
    scheduleProvider(provider);
    if (provider.kind === "cli") {
      checkProvider(provider.id);
    } else if (state.providers[provider.id].connected) {
      if (provider.kind === "web") getWebWindow(provider, false);
      checkProvider(provider.id);
    }
  }
  app.on("activate", () => { if (!widget) createWidget(); });
});

ipcMain.handle("get-state", () => ({ providers: state.providers }));
ipcMain.handle("connect-provider", async (_event, id) => {
  const provider = byId.get(id);
  if (!provider) return null;
  if (provider.kind === "web") getWebWindow(provider, true);
  return checkProvider(id, { show: true });
});
ipcMain.handle("check-provider", (_event, id) => checkProvider(id));
ipcMain.handle("open-provider-page", async (_event, id) => {
  const provider = byId.get(id);
  if (!provider) return;
  if (provider.kind === "web") {
    const win = getWebWindow(provider, true);
    if (!win.webContents.getURL().startsWith(provider.usageUrl)) await win.loadURL(provider.usageUrl);
  }
  else await shell.openExternal("https://antigravity.google/docs/getting-started/?app=antigravity&tab=cli");
});
ipcMain.on("minimize-widget", () => widget?.minimize());
ipcMain.on("close-widget", () => widget?.hide());
ipcMain.on("set-always-on-top", (_event, enabled) => widget?.setAlwaysOnTop(!!enabled, "floating"));
app.on("window-all-closed", (event) => { event.preventDefault?.(); });
