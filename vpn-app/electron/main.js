const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const WireGuardManager = require('./wireguard');

const isDev = process.env.NODE_ENV !== 'production' && !app.isPackaged;
const configsDir = path.join(__dirname, '..', 'configs');
const wgManager = new WireGuardManager(configsDir);

let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 420,
    height: 580,
    resizable: false,
    maximizable: false,
    title: 'Vismrit VPN',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  mainWindow.setMenuBarVisibility(false);

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }
}

// Secure IPC handlers
ipcMain.handle('wg:getServers', async () => {
  return await wgManager.listServers();
});

ipcMain.handle('wg:getStatus', async () => {
  return await wgManager.getRealStatus();
});

ipcMain.handle('wg:isElevated', async () => {
  return await wgManager.isElevated();
});

ipcMain.handle('wg:connect', async (_event, serverId) => {
  try {
    return await wgManager.connect(serverId);
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('wg:disconnect', async () => {
  try {
    return await wgManager.disconnect();
  } catch (error) {
    return { success: false, error: error.message };
  }
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
