const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("wireguard", {
  getServers: () => ipcRenderer.invoke("wg:getServers"),
  getStatus: () => ipcRenderer.invoke("wg:getStatus"),
  isElevated: () => ipcRenderer.invoke("wg:isElevated"),
  connect: (serverId) => ipcRenderer.invoke("wg:connect", serverId),
  disconnect: () => ipcRenderer.invoke("wg:disconnect"),
});
