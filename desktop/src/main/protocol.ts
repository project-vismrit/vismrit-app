import { app } from "electron";
import path from "node:path";

const PROTOCOL_SCHEME = "vismrit";

/**
 * Registers the custom protocol vismrit:// with the OS
 */
export function registerProtocol() {
  if (process.defaultApp) {
    if (process.argv.length >= 2) {
      app.setAsDefaultProtocolClient(PROTOCOL_SCHEME, process.execPath, [
        path.resolve(process.argv[1]),
      ]);
    }
  } else {
    app.setAsDefaultProtocolClient(PROTOCOL_SCHEME);
  }
}

/**
 * Parses deep link URL parameters from vismrit://...
 */
export function parseProtocolUrl(url: string): { action?: string; token?: string; serverId?: string } {
  try {
    const parsed = new URL(url);
    const action = parsed.hostname || parsed.pathname.replace(/^\/\//, "");
    const token = parsed.searchParams.get("token") || undefined;
    const serverId = parsed.searchParams.get("serverId") || undefined;
    return { action, token, serverId };
  } catch {
    return {};
  }
}
