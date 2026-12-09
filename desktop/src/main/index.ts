const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("node:path");
const { vpnManager } = require("./vpn-manager");

const PROTOCOL = "vismrit-vpn";

let mainWindow = null;
let pendingLaunchUrl = null;

function handleProtocolUrl(rawUrl) {
  try {
    const url = new URL(rawUrl);

    if (
      (url.protocol !== "vismrit-vpn:" && url.protocol !== "vismrit:") ||
      (url.hostname !== "connect" && !url.pathname.includes("connect"))
    ) {
      return;
    }

    const token = url.searchParams.get("token");

    if (!token || token.length > 2048) return;

    // Hold the token until the local UI is ready.
    // Redeem it on the backend; never trust the URL itself.
    pendingLaunchUrl = token;

    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
      mainWindow.webContents.send("protocol:launch-token-available", token);
    }
  } catch {
    // Ignore malformed external protocol URLs.
  }
}

if (process.platform === "win32" && !app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", (_event, argv) => {
    const protocolUrl = argv.find(
      (arg) => arg.startsWith(`${PROTOCOL}://`) || arg.startsWith("vismrit://")
    );

    if (protocolUrl) handleProtocolUrl(protocolUrl);
  });

  app.whenReady().then(async () => {
    app.setAsDefaultProtocolClient("vismrit-vpn");
    app.setAsDefaultProtocolClient("vismrit");

    mainWindow = new BrowserWindow({
      width: 420,
      height: 620,
      minWidth: 380,
      minHeight: 520,
      backgroundColor: "#090d16",
      webPreferences: {
        preload: path.join(__dirname, "../preload/index.js"),
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: true,
      },
    });

    const devServerUrl = process.env.VITE_DEV_SERVER_URL || "http://127.0.0.1:5173";
    if (process.env.NODE_ENV === "development") {
      mainWindow.loadURL(devServerUrl).catch(() => {
        mainWindow.loadFile(path.join(__dirname, "../renderer/index.html"));
      });
    } else {
      await mainWindow.loadFile(path.join(__dirname, "../renderer/index.html"));
    }

    ipcMain.handle("vpn:take-launch-token", (event) => {
      if (event.sender !== mainWindow.webContents) {
        throw new Error("Unauthorized IPC sender");
      }

      const token = pendingLaunchUrl;
      pendingLaunchUrl = null;
      return token;
    });

    ipcMain.handle("vpn:get-status", async () => {
      const vpnState = vpnManager ? vpnManager.getStatus().state : "disconnected";
      const statusLabel = vpnState === "connected" ? "Connected" : "Disconnected";
      return { status: statusLabel };
    });

    ipcMain.handle("vpn:connect", async () => {
      try {
        if (vpnManager) {
          await vpnManager.connect(
            "[Interface]\nPrivateKey = mock\nAddress = 10.8.0.2/32\n[Peer]\nPublicKey = mock\nEndpoint = in.vpn.vismrit.com:51820\nAllowedIPs = 0.0.0.0/0",
            "india-1",
            "India"
          );
        }
        return { status: "Connected" };
      } catch (err) {
        throw new Error(err instanceof Error ? err.message : "Failed to connect");
      }
    });

    ipcMain.handle("vpn:disconnect", async () => {
      try {
        if (vpnManager) {
          await vpnManager.disconnect();
        }
        return { status: "Disconnected" };
      } catch (err) {
        throw new Error(err instanceof Error ? err.message : "Failed to disconnect");
      }
    });
  });

  // Handle launch when the app was not already running.
  const initialUrl = process.argv.find(
    (arg) => arg.startsWith(`${PROTOCOL}://`)
  );

  if (initialUrl) handleProtocolUrl(initialUrl);
}
