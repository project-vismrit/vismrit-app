const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("path");
const fs = require("fs");
const WireGuardManager = require("./wireguard");

const configsDir = path.join(__dirname, "..", "configs");
const wgManager = new WireGuardManager(configsDir);

let mainWindow = null;
let pendingConnectRequest = null;

// Register custom protocol for deep linking: vismrit:// and vismrit-vpn://
const PROTOCOL_PREFIX = "vismrit";
const appDir = path.resolve(__dirname, "..");
if (process.defaultApp || !app.isPackaged) {
  app.setAsDefaultProtocolClient(PROTOCOL_PREFIX, process.execPath, [appDir]);
  app.setAsDefaultProtocolClient("vismrit-vpn", process.execPath, [appDir]);
} else {
  app.setAsDefaultProtocolClient(PROTOCOL_PREFIX);
  app.setAsDefaultProtocolClient("vismrit-vpn");
}

/**
 * Parses deep link URL (vismrit://connect?token=...&server=...)
 */
function parseDeepLink(rawUrl) {
  try {
    if (!rawUrl) return null;
    const cleaned = String(rawUrl)
      .trim()
      .replace(/^["']|["']$/g, "");
    const match = cleaned.match(/vismrit(?:-vpn)?:\/\/[^\s"']+/i);
    const targetUrl = match ? match[0] : cleaned;
    const url = new URL(targetUrl);
    let token = url.searchParams.get("token") || "";
    let server = url.searchParams.get("server") || "";
    let config = url.searchParams.get("config") || "";
    let session = url.searchParams.get("session") || "";
    let serverName = url.searchParams.get("serverName") || "";

    // If token is a base64 encoded JSON payload, unpack it
    if (token) {
      try {
        const decoded = Buffer.from(token, "base64").toString("utf8");
        const parsed = JSON.parse(decoded);
        if (parsed && typeof parsed === "object") {
          server = parsed.serverId || parsed.server || server;
          serverName = parsed.serverName || serverName;
          config = parsed.config || config;
          session = parsed.session || parsed.sessionId || session;
        }
      } catch {
        // Token was a plain token string
      }
    }

    return { server, serverName, token, config, session };
  } catch (err) {
    console.error("Failed to parse deep link URL:", err);
    return null;
  }
}

/**
 * Handles incoming deep link URL and notifies renderer.
 */
async function handleDeepLinkUrl(rawUrl) {
  const data = parseDeepLink(rawUrl);
  if (!data || !data.server) return;

  try {
    if (data.config) {
      await wgManager.importConfig(data.server, data.config);
    }

    const payload = {
      serverId: data.server,
      serverName: data.serverName || data.server,
      token: data.token,
      session: data.session,
      autoConnect: true,
    };

    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
      mainWindow.webContents.send("vpn:connect-request", payload);
    } else {
      pendingConnectRequest = payload;
    }
  } catch (err) {
    console.error("Error handling deep link:", err);
  }
}

// Single instance lock to catch secondary launches (deep link redirects)
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on("second-instance", (_event, commandLine) => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
    const deepLinkUrl = commandLine.find(
      (arg) => arg.startsWith("vismrit://") || arg.startsWith("vismrit-vpn://"),
    );
    if (deepLinkUrl) {
      handleDeepLinkUrl(deepLinkUrl);
    }
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 420,
    height: 600,
    resizable: false,
    maximizable: false,
    title: "Vismrit VPN",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.setMenuBarVisibility(false);

  const distPath = path.join(__dirname, "..", "dist", "index.html");
  const devServerUrl = process.env.VITE_DEV_SERVER_URL;

  if (devServerUrl) {
    mainWindow.loadURL(devServerUrl);
  } else if (fs.existsSync(distPath)) {
    mainWindow.loadFile(distPath);
  } else {
    mainWindow.loadURL("http://localhost:5174");
  }

  mainWindow.webContents.on("did-finish-load", () => {
    // Check initial launch args
    const initialUrl = process.argv.find(
      (arg) => arg.startsWith("vismrit://") || arg.startsWith("vismrit-vpn://"),
    );
    if (initialUrl) {
      handleDeepLinkUrl(initialUrl);
    } else if (pendingConnectRequest) {
      mainWindow.webContents.send("vpn:connect-request", pendingConnectRequest);
      pendingConnectRequest = null;
    }
  });
}

// Secure IPC handlers
ipcMain.handle("wg:getServers", async () => {
  return await wgManager.listServers();
});

ipcMain.handle("wg:getStatus", async () => {
  return await wgManager.getRealStatus();
});

ipcMain.handle("wg:isElevated", async () => {
  return await wgManager.isElevated();
});

ipcMain.handle("wg:connect", async (_event, serverId) => {
  try {
    return await wgManager.connect(serverId);
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle("wg:disconnect", async () => {
  try {
    return await wgManager.disconnect();
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle("wg:importConfig", async (_event, serverId, configContent) => {
  try {
    return await wgManager.importConfig(serverId, configContent);
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle("wg:connectWithToken", async (_event, tokenOrCode) => {
  try {
    const raw = (tokenOrCode || "").trim();
    let serverId = "";
    let serverName = "";
    let config = "";
    let token = "";
    let session = "";

    if (raw.startsWith("vismrit://") || raw.startsWith("vismrit-vpn://")) {
      const parsed = parseDeepLink(raw);
      if (parsed) {
        serverId = parsed.server;
        serverName = parsed.serverName;
        config = parsed.config;
        token = parsed.token;
        session = parsed.session;
      }
    } else {
      try {
        const decoded = Buffer.from(raw, "base64").toString("utf8");
        const parsed = JSON.parse(decoded);
        serverId = parsed.serverId || parsed.server || "";
        serverName = parsed.serverName || serverId;
        config = parsed.config || "";
        token = parsed.token || "";
        session = parsed.session || parsed.sessionId || "";
      } catch {
        serverId = raw;
      }
    }

    if (!serverId) {
      throw new Error("Invalid token or connection code.");
    }

    if (config) {
      await wgManager.importConfig(serverId, config);
    }

    const connectRes = await wgManager.connect(serverId);
    return {
      success: true,
      serverId,
      serverName: serverName || serverId,
      token,
      session,
      ...connectRes,
    };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

app.whenReady().then(createWindow);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
