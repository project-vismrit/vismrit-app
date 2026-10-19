const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("vismritVpn", {
  takeLaunchToken: () => ipcRenderer.invoke("vpn:take-launch-token"),

  getStatus: () => ipcRenderer.invoke("vpn:get-status"),

  connect: () => ipcRenderer.invoke("vpn:connect"),

  disconnect: () => ipcRenderer.invoke("vpn:disconnect"),
});
