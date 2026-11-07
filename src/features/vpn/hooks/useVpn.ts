import { useAuth } from "@clerk/react";
import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { VpnConfigResponse, VpnConnectPayload, VpnServer } from "../types";

const FALLBACK_SERVERS: VpnServer[] = [
  {
    id: "india-1",
    name: "India",
    location: "Mumbai",
    flag: "🇮🇳",
    endpoint: "in.vpn.vismrit.com:51820",
    publicKey: "8U1zKx4zU3hZ6T9fP0L+M5c4p8v2k7W8Y6r3B1N4X0M=",
  },
  {
    id: "singapore-1",
    name: "Singapore",
    location: "Singapore",
    flag: "🇸🇬",
    endpoint: "sg.vpn.vismrit.com:51820",
    publicKey: "Q9vL5r3B1N4X0M8U1zKx4zU3hZ6T9fP0L+M5c4p8v2k=",
  },
  {
    id: "germany-1",
    name: "Germany",
    location: "Frankfurt",
    flag: "🇩🇪",
    endpoint: "de.vpn.vismrit.com:51820",
    publicKey: "T9fP0L+M5c4p8v2k7W8Y6r3B1N4X0M8U1zKx4zU3hZ6=",
  },
];

function generateDevWgKey(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}

export function useVpn() {
  const { getToken, isSignedIn, userId } = useAuth();
  const [selectedServerId, setSelectedServerId] = useState("india-1");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [lastConfig, setLastConfig] = useState<string | null>(null);
  const [desktopToken, setDesktopToken] = useState<string | null>(null);
  const [deepLinkUrl, setDeepLinkUrl] = useState<string | null>(null);
  const [copiedToken, setCopiedToken] = useState(false);

  // Fetch servers from Convex
  const convexServers = useQuery(api.vpn.listServers);
  const recordPeer = useMutation(api.vpn.recordPeer);

  const servers: VpnServer[] =
    convexServers && convexServers.length > 0
      ? (convexServers as VpnServer[])
      : FALLBACK_SERVERS;

  /**
   * Requests WireGuard tunnel config from the API (or dev fallback).
   */
  async function fetchConfig(serverId: string): Promise<VpnConfigResponse> {
    const token = await getToken();
    const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:3001";
    const serverObj = servers.find((s) => s.id === serverId);

    const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:3001";

    try {
      const token = await getToken();
      if (!token) {
        throw new Error("Unable to retrieve session token. Please sign in again.");
      }

      const response = await fetch(`${apiUrl}/api/vpn/config`, {
        method: "POST",
        credentials: "include",
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ serverId }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        let parsedMessage = errorText;
        try {
          const parsed = JSON.parse(errorText);
          parsedMessage = parsed.error || parsedMessage;
        } catch {
          // Keep raw text
        }
        throw new Error(parsedMessage || "Failed to generate VPN configuration.");
      }

      const result: VpnConfigResponse = await response.json();
      return result;
    } catch (err) {
      if (import.meta.env.DEV) {
        console.warn(
          `[VisMrit VPN] Backend API not reached at ${apiUrl}. Generating dev test tunnel configuration:`,
          err
        );
        const priv = generateDevWgKey();
        const pub =
          serverObj?.publicKey || "8U1zKx4zU3hZ6T9fP0L+M5c4p8v2k7W8Y6r3B1N4X0M=";
        const endpoint = serverObj?.endpoint || "in.vpn.vismrit.com:51820";
        const devIp = "10.8.0.2";
        const devConfig = [
          "[Interface]",
          `PrivateKey = ${priv}`,
          `Address = ${devIp}/32`,
          "DNS = 1.1.1.1, 1.0.0.1",
          "",
          "[Peer]",
          `PublicKey = ${pub}`,
          `Endpoint = ${endpoint}`,
          "AllowedIPs = 0.0.0.0/0, ::/0",
          "PersistentKeepalive = 25",
        ].join("\n");

        return {
          success: true,
          serverId,
          clientIp: devIp,
          config: devConfig,
        };
      }
      throw err;
    }
  }

  /**
   * Automatically redirects to and opens the Electron desktop app with a secure connection token.
   */
  async function connectInDesktopApp(targetServerId?: string) {
    const serverId = targetServerId || selectedServerId;
    setError(null);
    setMessage(null);

    if (!isSignedIn) {
      setError("Please sign in to connect to the VisMrit WireGuard VPN.");
      return;
    }

    setLoading(true);

    try {
      const serverObj = servers.find((s) => s.id === serverId);
      const result = await fetchConfig(serverId);

      if (
        !result.config ||
        !result.config.includes("[Interface]") ||
        !result.config.includes("[Peer]")
      ) {
        throw new Error("Received invalid WireGuard configuration.");
      }

      setLastConfig(result.config);

      // Record peer in Convex if user is identified
      if (userId && result.clientIp) {
        recordPeer({
          userId,
          serverId,
          allocatedIp: result.clientIp,
          clientPublicKey: "desktop-app-session",
          createdAt: Date.now(),
        }).catch(() => {
          // Non-blocking telemetry
        });
      }

      // Build session token payload for Electron desktop app
      const rawToken = await getToken().catch(() => null);
      const payload: VpnConnectPayload = {
        v: 1,
        serverId,
        serverName: serverObj?.name || serverId,
        config: result.config,
        token: rawToken || undefined,
        session: userId || undefined,
        clientIp: result.clientIp,
        ts: Date.now(),
      };

      const tokenString = btoa(
        unescape(encodeURIComponent(JSON.stringify(payload)))
      );
      const deepLink = `vismrit://connect?server=${encodeURIComponent(
        serverId
      )}&token=${encodeURIComponent(tokenString)}`;

      setDesktopToken(tokenString);
      setDeepLinkUrl(deepLink);

      // Trigger automatic launch of the Electron desktop application
      window.location.href = deepLink;

      setMessage(
        `Opening VisMrit VPN Desktop for ${serverObj?.name || serverId}...`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "An unexpected error occurred."
      );
    } finally {
      setLoading(false);
    }
  }

  /**
   * Legacy / Fallback: Download .conf file for manual WireGuard client import.
   */
  async function downloadConfig(targetServerId?: string) {
    const serverId = targetServerId || selectedServerId;
    setError(null);
    setMessage(null);

    if (!isSignedIn) {
      setError("Please sign in to download a WireGuard VPN configuration.");
      return;
    }

    setLoading(true);

    try {
      const result = await fetchConfig(serverId);

      if (
        !result.config ||
        !result.config.includes("[Interface]") ||
        !result.config.includes("[Peer]")
      ) {
        throw new Error("Received invalid WireGuard configuration.");
      }

      setLastConfig(result.config);

      // Record peer in Convex
      if (userId && result.clientIp) {
        recordPeer({
          userId,
          serverId,
          allocatedIp: result.clientIp,
          clientPublicKey: "manual-conf-download",
          createdAt: Date.now(),
        }).catch(() => {});
      }

      // Trigger download
      const blob = new Blob([result.config], {
        type: "text/plain;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `vismrit-${serverId}.conf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);

      setMessage(
        `WireGuard configuration for ${serverId} downloaded! Import it into your WireGuard app to connect.`
      );
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : "An unexpected error occurred.";
      if (
        rawMsg.toLowerCase().includes("failed to fetch") ||
        rawMsg.toLowerCase().includes("networkerror") ||
        rawMsg.toLowerCase().includes("load failed")
      ) {
        setError(
          `Could not connect to the VPN API server at ${apiUrl}. Please ensure the VPN backend is running ('npm run server:vpn').`
        );
      } else {
        setError(rawMsg);
      }
    } finally {
      setLoading(false);
    }
  }

  /**
   * Copies token payload to clipboard for manual paste in desktop app.
   */
  const copyDesktopToken = async () => {
    if (!desktopToken) return;
    try {
      await navigator.clipboard.writeText(desktopToken);
      setCopiedToken(true);
      setTimeout(() => setCopiedToken(false), 2500);
    } catch {
      // Fallback
    }
  };

  return {
    servers,
    selectedServerId,
    setSelectedServerId,
    connectInDesktopApp,
    downloadConfig,
    desktopToken,
    deepLinkUrl,
    copyDesktopToken,
    copiedToken,
    loading,
    error,
    message,
    lastConfig,
    isSignedIn,
  };
}
