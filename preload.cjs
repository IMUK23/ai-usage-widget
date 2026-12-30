const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("usageWidget", {
  getState: () => ipcRenderer.invoke("get-state"),
  connectProvider: (id) => ipcRenderer.invoke("connect-provider", id),
  checkProvider: (id) => ipcRenderer.invoke("check-provider", id),
  openProviderPage: (id) => ipcRenderer.invoke("open-provider-page", id),
  minimize: () => ipcRenderer.send("minimize-widget"),
  close: () => ipcRenderer.send("close-widget"),
  setAlwaysOnTop: (enabled) => ipcRenderer.send("set-always-on-top", enabled),
  onProvidersState: (callback) => ipcRenderer.on("providers-state", (_event, providers) => callback(providers))
});
