import React from "react";
import { useVpn } from "../hooks/useVpn";

export const VpnCard: React.FC = () => {
  const {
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
    isSignedIn,
  } = useVpn();

  const selectedServer = servers.find((s) => s.id === selectedServerId);

  return (
    <div
      className="card"
      style={{
        marginTop: "2rem",
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Decorative top accent line */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: "3px",
          background: "var(--accent-gradient)",
        }}
      />

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexWrap: "wrap",
          gap: "1rem",
          marginBottom: "1rem",
        }}
      >
        <div>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.5rem",
              marginBottom: "0.35rem",
            }}
          >
            <span style={{ fontSize: "1.25rem" }}>🛡️</span>
            <h2 style={{ fontSize: "1.25rem", fontWeight: 700 }}>
              VisMrit WireGuard VPN
            </h2>
          </div>
          <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem" }}>
            Connect instantly with our high-speed desktop app or export your private tunnel configuration.
          </p>
        </div>

        <span
          className="badge badge-success"
          style={{ fontSize: "0.75rem", padding: "0.25rem 0.65rem" }}
        >
          Secure Tunnel Active
        </span>
      </div>

      {error && (
        <div
          className="badge-warning"
          style={{
            padding: "0.75rem 1rem",
            borderRadius: "var(--radius-sm)",
            marginBottom: "1rem",
            fontSize: "0.875rem",
            color: "var(--warning)",
          }}
          role="alert"
        >
          {error}
        </div>
      )}

      {message && (
        <div
          className="badge-success"
          style={{
            padding: "0.75rem 1rem",
            borderRadius: "var(--radius-sm)",
            marginBottom: "1rem",
            fontSize: "0.875rem",
            color: "var(--success)",
          }}
          role="status"
        >
          {message}
        </div>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
          gap: "1rem",
          alignItems: "flex-end",
          marginTop: "1.25rem",
        }}
      >
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label
            className="form-label"
            htmlFor="vpn-server-select"
            style={{ fontSize: "0.85rem", fontWeight: 600 }}
          >
            Select Server Location
          </label>
          <select
            id="vpn-server-select"
            className="form-select"
            value={selectedServerId}
            onChange={(e) => setSelectedServerId(e.target.value)}
            disabled={loading}
          >
            {servers.map((server) => (
              <option key={server.id} value={server.id}>
                {server.flag ? `${server.flag} ` : ""}
                {server.name} — {server.location}
              </option>
            ))}
          </select>
        </div>

        {/* Primary Action: Direct Desktop App Redirect & Launch */}
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => connectInDesktopApp()}
          disabled={loading}
          style={{
            height: "42px",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "0.5rem",
            fontWeight: 600,
          }}
        >
          {loading ? (
            "Opening Desktop App..."
          ) : (
            <>
              <span>⚡</span> Connect in VisMrit VPN Desktop
            </>
          )}
        </button>
      </div>

      {/* Desktop App Launched Feedback Card */}
      {desktopToken && (
        <div
          style={{
            marginTop: "1.5rem",
            padding: "1rem",
            background: "rgba(59, 130, 246, 0.08)",
            border: "1px solid rgba(59, 130, 246, 0.25)",
            borderRadius: "var(--radius-md)",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "0.75rem",
              marginBottom: "0.75rem",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <span style={{ fontSize: "1.1rem" }}>🚀</span>
              <strong style={{ fontSize: "0.95rem" }}>
                VisMrit VPN Desktop Launched for {selectedServer?.name || selectedServerId}
              </strong>
            </div>

            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
              {deepLinkUrl && (
                <a
                  href={deepLinkUrl}
                  className="btn btn-sm btn-primary"
                  style={{ textDecoration: "none", fontSize: "0.8rem", padding: "0.35rem 0.75rem" }}
                >
                  Launch App Again
                </a>
              )}
              <button
                type="button"
                className="btn btn-sm"
                onClick={copyDesktopToken}
                style={{
                  fontSize: "0.8rem",
                  padding: "0.35rem 0.75rem",
                  background: copiedToken ? "var(--success)" : "rgba(255, 255, 255, 0.1)",
                  color: "#fff",
                  border: "1px solid var(--border-color)",
                }}
              >
                {copiedToken ? "✓ Token Copied" : "📋 Copy Session Token"}
              </button>
            </div>
          </div>

          <p style={{ fontSize: "0.825rem", color: "var(--text-secondary)", margin: 0 }}>
            The desktop client will automatically configure and establish your encrypted tunnel. If the app didn&apos;t launch automatically, click <strong>Launch App Again</strong> or copy the session token and paste it inside the desktop app.
          </p>
        </div>
      )}

      {/* Manual / Fallback Download Options */}
      <div
        style={{
          marginTop: "1.5rem",
          paddingTop: "1rem",
          borderTop: "1px solid var(--border-color)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "0.75rem",
          fontSize: "0.85rem",
          color: "var(--text-muted)",
        }}
      >
        <span>
          Prefer standard WireGuard client?{" "}
          <button
            type="button"
            onClick={() => downloadConfig()}
            disabled={loading}
            style={{
              background: "none",
              border: "none",
              color: "var(--accent-primary)",
              textDecoration: "underline",
              cursor: "pointer",
              padding: 0,
              fontSize: "0.85rem",
            }}
          >
            Download WireGuard Config (.conf)
          </button>
        </span>

        {!isSignedIn && (
          <span style={{ color: "var(--warning)", fontWeight: 500 }}>
            Sign in required to request peer
          </span>
        )}
      </div>
    </div>
  );
};

export default VpnCard;
