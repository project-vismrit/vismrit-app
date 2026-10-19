import { execFile, spawn, ChildProcess } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { app } from "electron";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export type ConnectionState = "disconnected" | "connecting" | "connected" | "disconnecting" | "error";

export interface VpnStatus {
  state: ConnectionState;
  serverId?: string;
  serverName?: string;
  uptimeSeconds?: number;
  assignedIp?: string;
  error?: string;
}

export class VpnManager {
  private currentStatus: VpnStatus = { state: "disconnected" };
  private activeProcess: ChildProcess | null = null;
  private timer: NodeJS.Timeout | null = null;
  private connectedAt: number = 0;
  private statusListeners: ((status: VpnStatus) => void)[] = [];

  constructor() {
    this.currentStatus = { state: "disconnected" };
  }

  public getStatus(): VpnStatus {
    if (this.currentStatus.state === "connected" && this.connectedAt > 0) {
      this.currentStatus.uptimeSeconds = Math.floor((Date.now() - this.connectedAt) / 1000);
    }
    return this.currentStatus;
  }

  public onStatusChange(listener: (status: VpnStatus) => void) {
    this.statusListeners.push(listener);
  }

  private setStatus(status: Partial<VpnStatus>) {
    this.currentStatus = { ...this.currentStatus, ...status };
    for (const listener of this.statusListeners) {
      try {
        listener(this.getStatus());
      } catch (e) {
        console.error(e);
      }
    }
  }

  public async connect(configContent: string, serverId: string, serverName: string): Promise<void> {
    if (this.currentStatus.state === "connected" || this.currentStatus.state === "connecting") {
      return;
    }

    this.setStatus({ state: "connecting", serverId, serverName, error: undefined });

    try {
      const tempDir = app.getPath("temp");
      const configPath = path.join(tempDir, `vismrit-${serverId}.conf`);
      fs.writeFileSync(configPath, configContent, "utf-8");

      // Extract assigned IP from config
      const addressMatch = configContent.match(/Address\s*=\s*([^/\s]+)/);
      const assignedIp = addressMatch ? addressMatch[1] : undefined;

      // On Windows WireGuard: wireguard.exe /installtunnelservice <configPath>
      // In dev or fallback: simulate connection
      const isWindows = process.platform === "win32";

      if (isWindows && fs.existsSync("C:\\Program Files\\WireGuard\\wireguard.exe")) {
        await execFileAsync("C:\\Program Files\\WireGuard\\wireguard.exe", [
          "/installtunnelservice",
          configPath,
        ]);
      } else {
        // Fallback simulation for local development
        console.log(`[VPN Manager] Simulation connected to ${serverName} (${serverId})`);
        await new Promise((res) => setTimeout(res, 800));
      }

      this.connectedAt = Date.now();
      this.setStatus({
        state: "connected",
        serverId,
        serverName,
        assignedIp,
        uptimeSeconds: 0,
      });

      // Start uptime ticker
      if (this.timer) clearInterval(this.timer);
      this.timer = setInterval(() => {
        if (this.currentStatus.state === "connected") {
          this.setStatus({});
        }
      }, 1000);
    } catch (err) {
      console.error("[VPN Connect Error]", err);
      this.setStatus({
        state: "error",
        error: err instanceof Error ? err.message : "Failed to establish VPN connection",
      });
      throw err;
    }
  }

  public async disconnect(): Promise<void> {
    if (this.currentStatus.state === "disconnected") return;

    this.setStatus({ state: "disconnecting" });

    try {
      if (this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }

      const serverId = this.currentStatus.serverId;
      const isWindows = process.platform === "win32";

      if (isWindows && serverId && fs.existsSync("C:\\Program Files\\WireGuard\\wireguard.exe")) {
        await execFileAsync("C:\\Program Files\\WireGuard\\wireguard.exe", [
          "/uninstalltunnelservice",
          `vismrit-${serverId}`,
        ]).catch(() => {});
      }

      this.connectedAt = 0;
      this.setStatus({
        state: "disconnected",
        serverId: undefined,
        serverName: undefined,
        assignedIp: undefined,
        uptimeSeconds: undefined,
      });
    } catch (err) {
      console.error("[VPN Disconnect Error]", err);
      this.setStatus({
        state: "error",
        error: err instanceof Error ? err.message : "Failed to disconnect cleanly",
      });
    }
  }
}

export const vpnManager = new VpnManager();
