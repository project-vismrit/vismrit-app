import { v } from "convex/values";
import { internalMutation, internalQuery, mutation } from "./_generated/server";

export const storeEncryptedUser = internalMutation({
  args: {
    ownerId: v.string(),
    encryptedData: v.string(),
  },

  handler: async (ctx, args) => {
    return await ctx.db.insert("users", {
      ownerId: args.ownerId,
      encryptedData: args.encryptedData,
    });
  },
});

export const getEncryptedUsers = internalQuery({
  args: {
    ownerId: v.string(),
  },

  handler: async (ctx, args) => {
    return await ctx.db
      .query("users")
      .withIndex("by_owner", (q) => q.eq("ownerId", args.ownerId))
      .collect();
  },
});

export const deleteUser = mutation({
  args: {
    id: v.id("users"),
    ownerId: v.optional(v.string()),
  },

  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    const currentOwner = identity?.subject || args.ownerId;

    const existing = await ctx.db.get(args.id);
    if (!existing) {
      throw new Error("User record not found or already deleted.");
    }

    if (existing.ownerId && currentOwner && existing.ownerId !== currentOwner) {
      throw new Error("Unauthorized: You do not own this identity record.");
    }

    await ctx.db.delete(args.id);
    return { success: true };
  },
});
