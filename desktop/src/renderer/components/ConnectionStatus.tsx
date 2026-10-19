import React from "react";

interface ConnectionStatusProps {
  state: "disconnected" | "connecting" | "connected" | "disconnecting" | "error";
  serverName?: string;
  assignedIp?: string;
  uptimeSeconds?: number;
  error?: string;
}

function formatUptime(seconds?: number): string {
  if (!seconds) return "00:00:00";
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  return [hrs, mins, secs].map((v) => String(v).padStart(2, "0")).join(":");
}

export const ConnectionStatus: React.FC<ConnectionStatusProps> = ({
  state,
  serverName,
  assignedIp,
  uptimeSeconds,
  error,
}) => {
  const getBadgeStyle = () => {
    switch (state) {
      case "connected":
        return "bg-emerald-500/20 text-emerald-400 border-emerald-500/40";
      case "connecting":
      case "disconnecting":
        return "bg-amber-500/20 text-amber-400 border-amber-500/40 animate-pulse";
      case "error":
        return "bg-rose-500/20 text-rose-400 border-rose-500/40";
      default:
        return "bg-slate-800 text-slate-400 border-slate-700";
    }
  };

  return (
    <div className="flex flex-col items-center justify-center p-6 bg-slate-900/60 rounded-2xl border border-slate-800 text-center w-full">
      <div
        className={`px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider border mb-3 ${getBadgeStyle()}`}
      >
        {state}
      </div>

      <div className="text-xl font-bold text-white mb-1">
        {state === "connected" && serverName ? serverName : "Disconnected"}
      </div>

      {state === "connected" && (
        <div className="text-xs text-slate-400 space-y-1">
          {assignedIp && <div>Tunnel IP: <span className="text-emerald-400 font-mono">{assignedIp}</span></div>}
          <div>Uptime: <span className="font-mono text-slate-300">{formatUptime(uptimeSeconds)}</span></div>
        </div>
      )}

      {error && (
        <div className="text-xs text-rose-400 mt-2 bg-rose-950/30 border border-rose-900/40 p-2 rounded-lg">
          {error}
        </div>
      )}
    </div>
  );
};
