import React from "react";
import { useVpn } from "../hooks/useVpn";

export const VpnCard: React.FC = () => {
  const {
    servers,
    selectedServerId,
    setSelectedServerId,
    downloadConfig,
    loading,
    error,
    message,
    isSignedIn,
  } = useVpn();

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
            Generate and download encrypted tunnel configurations for WireGuard.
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

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => downloadConfig()}
          disabled={loading}
          style={{ height: "42px" }}
        >
          {loading ? "Allocating Tunnel..." : "Download WireGuard Config (.conf)"}
        </button>
      </div>

      <div
        style={{
          marginTop: "1.25rem",
          paddingTop: "1rem",
          borderTop: "1px solid var(--border-color)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "0.75rem",
          fontSize: "0.8rem",
          color: "var(--text-muted)",
        }}
      >
        <span>
          💡 Import into the official <strong>WireGuard</strong> client app (Windows, Mac, iOS, Android, Linux).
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
