import { useAuth } from "@clerk/react";
import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { VpnConfigResponse, VpnServer } from "../types";

const FALLBACK_SERVERS: VpnServer[] = [
  { id: "india-1", name: "India", location: "Mumbai", flag: "🇮🇳" },
  { id: "singapore-1", name: "Singapore", location: "Singapore", flag: "🇸🇬" },
  { id: "germany-1", name: "Germany", location: "Frankfurt", flag: "🇩🇪" },
];

export function useVpn() {
  const { getToken, isSignedIn, userId } = useAuth();
  const [selectedServerId, setSelectedServerId] = useState("india-1");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [lastConfig, setLastConfig] = useState<string | null>(null);

  // Fetch servers from Convex
  const convexServers = useQuery(api.vpn.listServers);
  const recordPeer = useMutation(api.vpn.recordPeer);

  const servers: VpnServer[] = convexServers && convexServers.length > 0
    ? convexServers
    : FALLBACK_SERVERS;

  async function downloadConfig(targetServerId?: string) {
    const serverId = targetServerId || selectedServerId;
    setError(null);
    setMessage(null);

    if (!isSignedIn) {
      setError("Please sign in to generate and download a WireGuard VPN configuration.");
      return;
    }

    setLoading(true);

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
          Authorization: `Bearer ${token}`,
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

      if (
        !result.config ||
        !result.config.includes("[Interface]") ||
        !result.config.includes("[Peer]")
      ) {
        throw new Error("The VPN server returned an invalid WireGuard configuration.");
      }

      setLastConfig(result.config);

      // Record peer in Convex if user is identified
      if (userId && result.clientIp) {
        recordPeer({
          userId,
          serverId,
          allocatedIp: result.clientIp,
          clientPublicKey: "allocated-via-api",
          createdAt: Date.now(),
        }).catch(() => {
          // Non-blocking telemetry record
        });
      }

      // Trigger automatic file download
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

  return {
    servers,
    selectedServerId,
    setSelectedServerId,
    downloadConfig,
    loading,
    error,
    message,
    lastConfig,
    isSignedIn,
  };
}
