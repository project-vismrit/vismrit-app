const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("wireguard", {
  getServers: () => ipcRenderer.invoke("wg:getServers"),
  getStatus: () => ipcRenderer.invoke("wg:getStatus"),
  isElevated: () => ipcRenderer.invoke("wg:isElevated"),
  connect: (serverId) => ipcRenderer.invoke("wg:connect", serverId),
  disconnect: () => ipcRenderer.invoke("wg:disconnect"),
  importConfig: (serverId, configContent) =>
    ipcRenderer.invoke("wg:importConfig", serverId, configContent),
  connectWithToken: (tokenOrCode) =>
    ipcRenderer.invoke("wg:connectWithToken", tokenOrCode),
  onConnectRequest: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on("vpn:connect-request", handler);
    return () => ipcRenderer.removeListener("vpn:connect-request", handler);
  },
});
