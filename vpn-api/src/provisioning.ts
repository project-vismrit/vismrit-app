import { VpnServerConfig } from "./wireguard.js";

export const VPN_SERVERS: Record<string, VpnServerConfig> = {
  "india-1": {
    id: "india-1",
    name: "India",
    location: "Mumbai",
    enabled: true,
    endpoint: process.env.VPN_INDIA_ENDPOINT || "in.vpn.vismrit.com:51820",
    serverPublicKey:
      process.env.VPN_INDIA_PUBKEY ||
      "8U1zKx4zU3hZ6T9fP0L+M5c4p8v2k7W8Y6r3B1N4X0M=",
    subnetCidr: "10.8.0.0/24",
    ipPrefix: "10.8.0",
    dnsServers: "1.1.1.1, 1.0.0.1",
    interfaceName: process.env.VPN_INDIA_IFACE || "wg0",
    wanInterface: process.env.VPN_INDIA_WAN_IFACE || "eth0",
  },
  "singapore-1": {
    id: "singapore-1",
    name: "Singapore",
    location: "Singapore",
    enabled: true,
    endpoint: process.env.VPN_SG_ENDPOINT || "sg.vpn.vismrit.com:51820",
    serverPublicKey:
      process.env.VPN_SG_PUBKEY ||
      "Q9vL5r3B1N4X0M8U1zKx4zU3hZ6T9fP0L+M5c4p8v2k=",
    subnetCidr: "10.8.1.0/24",
    ipPrefix: "10.8.1",
    dnsServers: "1.1.1.1, 1.0.0.1",
    interfaceName: process.env.VPN_SG_IFACE || "wg0",
    wanInterface: process.env.VPN_SG_WAN_IFACE || "eth0",
  },
  "germany-1": {
    id: "germany-1",
    name: "Germany",
    location: "Frankfurt",
    enabled: true,
    endpoint: process.env.VPN_DE_ENDPOINT || "de.vpn.vismrit.com:51820",
    serverPublicKey:
      process.env.VPN_DE_PUBKEY ||
      "T9fP0L+M5c4p8v2k7W8Y6r3B1N4X0M8U1zKx4zU3hZ6=",
    subnetCidr: "10.8.2.0/24",
    ipPrefix: "10.8.2",
    dnsServers: "1.1.1.1, 1.0.0.1",
    interfaceName: process.env.VPN_DE_IFACE || "wg0",
    wanInterface: process.env.VPN_DE_WAN_IFACE || "eth0",
  },
};

export interface PeerAllocation {
  userId: string;
  clientPublicKey: string;
  allocatedIp: string;
  serverId: string;
  createdAt: string;
}

const allocatedIpPool = new Map<string, Map<number, PeerAllocation>>();

for (const serverId of Object.keys(VPN_SERVERS)) {
  allocatedIpPool.set(serverId, new Map());
}

/**
 * Allocates a non-conflicting tunnel IP for the user.
 */
export function allocateTunnelIp(
  serverId: string,
  userId: string,
  clientPublicKey: string
): string {
  const pool = allocatedIpPool.get(serverId);
  const server = VPN_SERVERS[serverId];

  if (!pool || !server) {
    throw new Error(`Invalid server pool for ${serverId}`);
  }

  // Gateway IP is always .1. Client range: .2 to .254
  for (let host = 2; host <= 254; host++) {
    if (!pool.has(host)) {
      const allocatedIp = `${server.ipPrefix}.${host}`;
      pool.set(host, {
        userId,
        clientPublicKey,
        allocatedIp,
        serverId,
        createdAt: new Date().toISOString(),
      });
      return allocatedIp;
    }
  }

  throw new Error(`Tunnel IP pool for ${server.name} is fully allocated.`);
}
