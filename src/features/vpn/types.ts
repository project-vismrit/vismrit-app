export interface VpnServer {
  id: string;
  name: string;
  location: string;
  enabled?: boolean;
  flag?: string;
  endpoint?: string;
  publicKey?: string;
}

export interface VpnConfigResponse {
  success: boolean;
  serverId: string;
  clientIp: string;
  config: string;
}

export interface VpnConnectPayload {
  v: number;
  serverId: string;
  serverName: string;
  config: string;
  token?: string;
  session?: string;
  clientIp?: string;
  ts: number;
}

export type VpnStatus = "idle" | "loading" | "success" | "error";
