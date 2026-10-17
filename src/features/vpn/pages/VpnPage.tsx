import React from "react";
import { VpnCard } from "../components/VpnCard";
import { useVpn } from "../hooks/useVpn";

export const VpnPage: React.FC = () => {
  const { servers } = useVpn();

  return (
    <div style={{ maxWidth: "800px", margin: "2rem auto", padding: "0 1rem" }}>
      <div style={{ marginBottom: "2rem" }}>
        <h1 style={{ fontSize: "2rem", fontWeight: 800, marginBottom: "0.5rem" }}>
          VisMrit WireGuard VPN
        </h1>
        <p style={{ color: "var(--text-secondary)", fontSize: "1rem" }}>
          Provision and manage your private WireGuard tunnels. Your connection is
          isolated with unique client-side X25519 keys and non-conflicting dedicated tunnel IPs.
        </p>
      </div>

      <VpnCard />

      <div
        style={{
          marginTop: "2.5rem",
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: "1.25rem",
        }}
      >
        {servers.map((server) => (
          <div
            key={server.id}
            className="card"
            style={{ padding: "1.25rem" }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "0.5rem",
              }}
            >
              <span style={{ fontSize: "1.5rem" }}>{server.flag || "🌐"}</span>
              <span className="badge badge-success" style={{ fontSize: "0.7rem" }}>
                Online
              </span>
            </div>
            <h3 style={{ fontSize: "1.1rem", fontWeight: 700 }}>{server.name}</h3>
            <p style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>
              Location: {server.location}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};

export default VpnPage;
