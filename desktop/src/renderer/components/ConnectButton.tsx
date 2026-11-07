import React from "react";

interface ConnectButtonProps {
  state: "disconnected" | "connecting" | "connected" | "disconnecting" | "error";
  onConnect: () => void;
  onDisconnect: () => void;
  disabled?: boolean;
}

export const ConnectButton: React.FC<ConnectButtonProps> = ({
  state,
  onConnect,
  onDisconnect,
  disabled,
}) => {
  const isConnected = state === "connected";
  const isLoading = state === "connecting" || state === "disconnecting";

  return (
    <button
      onClick={isConnected ? onDisconnect : onConnect}
      disabled={disabled || isLoading}
      className={`w-36 h-36 rounded-full flex flex-col items-center justify-center transition-all duration-300 shadow-xl select-none ${
        isConnected
          ? "bg-gradient-to-tr from-emerald-600 to-teal-400 text-white shadow-emerald-500/20 hover:scale-105 active:scale-95"
          : isLoading
          ? "bg-slate-800 text-slate-400 cursor-wait animate-pulse"
          : "bg-gradient-to-tr from-indigo-600 to-blue-500 text-white shadow-indigo-500/20 hover:scale-105 active:scale-95"
      }`}
    >
      <div className="text-3xl mb-1">
        {isConnected ? "🛡️" : isLoading ? "⏳" : "⚡"}
      </div>
      <span className="text-sm font-bold uppercase tracking-wider">
        {isConnected ? "Disconnect" : isLoading ? "Working..." : "Connect"}
      </span>
    </button>
  );
};
