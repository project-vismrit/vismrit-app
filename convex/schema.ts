import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  users: defineTable({
    ownerId: v.optional(v.string()),
    encryptedData: v.string(),
  }).index("by_owner", ["ownerId"]),

  vpnServers: defineTable({
    id: v.string(),
    name: v.string(),
    location: v.string(),
    enabled: v.boolean(),
    flag: v.optional(v.string()),
    endpoint: v.string(),
    publicKey: v.string(),
  }).index("by_serverId", ["id"]),

  vpnPeers: defineTable({
    userId: v.string(),
    serverId: v.string(),
    allocatedIp: v.string(),
    clientPublicKey: v.string(),
    createdAt: v.number(),
  }).index("by_user", ["userId"]),
});
