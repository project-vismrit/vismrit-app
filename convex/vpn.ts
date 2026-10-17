import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

// Default VPN servers list
const DEFAULT_VPN_SERVERS = [
  {
    id: "india-1",
    name: "India",
    location: "Mumbai",
    enabled: true,
    flag: "🇮🇳",
    endpoint: "in.vpn.vismrit.com:51820",
    publicKey: "8U1zKx4zU3hZ6T9fP0L+M5c4p8v2k7W8Y6r3B1N4X0M=",
  },
  {
    id: "singapore-1",
    name: "Singapore",
    location: "Singapore",
    enabled: true,
    flag: "🇸🇬",
    endpoint: "sg.vpn.vismrit.com:51820",
    publicKey: "Q9vL5r3B1N4X0M8U1zKx4zU3hZ6T9fP0L+M5c4p8v2k=",
  },
  {
    id: "germany-1",
    name: "Germany",
    location: "Frankfurt",
    enabled: true,
    flag: "🇩🇪",
    endpoint: "de.vpn.vismrit.com:51820",
    publicKey: "T9fP0L+M5c4p8v2k7W8Y6r3B1N4X0M8U1zKx4zU3hZ6=",
  },
];

// Query: List available VPN servers
export const listServers = query({
  args: {},
  handler: async (ctx) => {
    const servers = await ctx.db
      .query("vpnServers")
      .take(20);

    if (servers.length === 0) {
      return DEFAULT_VPN_SERVERS;
    }

    return servers.filter((s) => s.enabled);
  },
});

// Query: Get specific VPN server metadata
export const getServer = query({
  args: {
    serverId: v.string(),
  },
  handler: async (ctx, args) => {
    const server = await ctx.db
      .query("vpnServers")
      .withIndex("by_serverId", (q) => q.eq("id", args.serverId))
      .first();

    if (!server) {
      return (
        DEFAULT_VPN_SERVERS.find((s) => s.id === args.serverId) || null
      );
    }

    return server.enabled ? server : null;
  },
});

// Query: Get current user's active VPN peer configuration
export const getUserPeer = query({
  args: {
    userId: v.string(),
  },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("vpnPeers")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .order("desc")
      .first();
  },
});

// Mutation: Record allocated peer in Convex
export const recordPeer = mutation({
  args: {
    userId: v.string(),
    serverId: v.string(),
    allocatedIp: v.string(),
    clientPublicKey: v.string(),
    createdAt: v.number(),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("vpnPeers", {
      userId: args.userId,
      serverId: args.serverId,
      allocatedIp: args.allocatedIp,
      clientPublicKey: args.clientPublicKey,
      createdAt: args.createdAt,
    });
  },
});
