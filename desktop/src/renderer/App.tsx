import React, { useEffect, useState } from "react";
import { ConnectButton } from "./components/ConnectButton";
import { ConnectionStatus } from "./components/ConnectionStatus";

declare global {
  interface Window {
    vismritVpn?: {
      takeLaunchToken: () => Promise<string | null>;
      getStatus: () => Promise<{ status: string }>;
      connect: () => Promise<{ status: string }>;
      disconnect: () => Promise<{ status: string }>;
    };
  }
}

export default function App() {
  const [status, setStatus] = useState("Disconnected");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    async function initialize() {
      try {
        if (!window.vismritVpn) return;
        const token = await window.vismritVpn.takeLaunchToken();

        if (token) {
          // The main process must redeem this token with
          // the provisioning API before connecting.
          setStatus("Authorizing connection...");
        } else {
          const result = await window.vismritVpn.getStatus();
          setStatus(result.status);
        }
      } catch {
        setError("Unable to initialize Vismrit VPN.");
      }
    }

    initialize();
  }, []);

  const handleConnect = async () => {
    setError("");
    setLoading(true);
    try {
      if (!window.vismritVpn) throw new Error("VPN interface not available");
      const result = await window.vismritVpn.connect();
      setStatus(result.status);
    } catch {
      setError("Could not connect. Check the VPN setup.");
    } finally {
      setLoading(false);
    }
  };

  const handleDisconnect = async () => {
    setError("");
    setLoading(true);
    try {
      if (!window.vismritVpn) throw new Error("VPN interface not available");
      const result = await window.vismritVpn.disconnect();
      setStatus(result.status);
    } catch {
      setError("Could not disconnect cleanly.");
    } finally {
      setLoading(false);
    }
  };

  const isConnected = status.toLowerCase() === "connected";
  const stateNormalized = isConnected
    ? "connected"
    : status.toLowerCase().includes("authorizing") || loading
    ? "connecting"
    : error
    ? "error"
    : "disconnected";

  return (
    <main
      style={{
        minHeight: "100vh",
        backgroundColor: "#070b13",
        color: "#f8fafc",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "24px 20px",
        boxSizing: "border-box",
        fontFamily: "system-ui, -apple-system, sans-serif",
      }}
    >
      {/* Header */}
      <div
        style={{
          width: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderBottom: "1px solid rgba(255,255,255,0.08)",
          paddingBottom: "14px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <div
            style={{
              width: "32px",
              height: "32px",
              borderRadius: "8px",
              background: "linear-space(135deg, #10b981, #06b6d4)",
              backgroundColor: "#10b981",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: 800,
              fontSize: "14px",
              color: "#fff",
            }}
          >
            V
          </div>
          <h1
            style={{
              fontSize: "18px",
              fontWeight: 700,
              margin: 0,
              letterSpacing: "-0.02em",
            }}
          >
            Vismrit VPN
          </h1>
        </div>
        <span
          style={{
            fontSize: "11px",
            padding: "3px 8px",
            borderRadius: "6px",
            backgroundColor: "rgba(255,255,255,0.06)",
            color: "#94a3b8",
            fontFamily: "monospace",
          }}
        >
          v0.1.0
        </span>
      </div>

      {/* Center Interactive Section */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "20px",
          width: "100%",
          maxWidth: "320px",
        }}
      >
        <ConnectButton
          state={stateNormalized}
          onConnect={handleConnect}
          onDisconnect={handleDisconnect}
          disabled={loading}
        />

        <p
          style={{
            fontSize: "15px",
            fontWeight: 600,
            color: isConnected ? "#34d399" : "#94a3b8",
            margin: 0,
            textAlign: "center",
          }}
        >
          {status}
        </p>

        {error && (
          <p
            role="alert"
            style={{
              fontSize: "12px",
              color: "#f87171",
              backgroundColor: "rgba(239, 68, 68, 0.12)",
              border: "1px solid rgba(239, 68, 68, 0.25)",
              padding: "8px 14px",
              borderRadius: "8px",
              margin: 0,
              width: "100%",
              textAlign: "center",
              boxSizing: "border-box",
            }}
          >
            {error}
          </p>
        )}
      </div>

      {/* Bottom Panel */}
      <div style={{ width: "100%", maxWidth: "340px" }}>
        <ConnectionStatus
          state={stateNormalized}
          serverName={isConnected ? "India - Mumbai" : undefined}
          assignedIp={isConnected ? "10.8.0.2" : undefined}
          error={error || undefined}
        />

        <div
          style={{
            display: "flex",
            gap: "10px",
            marginTop: "16px",
            width: "100%",
          }}
        >
          <button
            onClick={handleConnect}
            disabled={loading || isConnected}
            style={{
              flex: 1,
              padding: "10px",
              borderRadius: "8px",
              backgroundColor: isConnected ? "#1e293b" : "#2563eb",
              color: "#fff",
              border: "none",
              fontWeight: 600,
              cursor: isConnected ? "not-allowed" : "pointer",
              fontSize: "13px",
              opacity: isConnected ? 0.5 : 1,
            }}
          >
            Connect
          </button>

          <button
            onClick={handleDisconnect}
            disabled={loading || !isConnected}
            style={{
              flex: 1,
              padding: "10px",
              borderRadius: "8px",
              backgroundColor: isConnected ? "#dc2626" : "#1e293b",
              color: "#fff",
              border: "none",
              fontWeight: 600,
              cursor: !isConnected ? "not-allowed" : "pointer",
              fontSize: "13px",
              opacity: !isConnected ? 0.5 : 1,
            }}
          >
            Disconnect
          </button>
        </div>
      </div>
    </main>
  );
}
