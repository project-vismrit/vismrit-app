import { v } from "convex/values";
import { internalMutation, internalQuery, mutation } from "./_generated/server";

export const storeEncryptedUser = internalMutation({
  args: {
    encryptedData: v.string(),
  },

  handler: async (ctx, args) => {
    return await ctx.db.insert("users", {
      encryptedData: args.encryptedData,
    });
  },
});

export const getEncryptedUsers = internalQuery({
  args: {},

  handler: async (ctx) => {
    return await ctx.db.query("users").collect();
  },
});

export const deleteUser = mutation({
  args: {
    id: v.id("users"),
  },

  handler: async (ctx, args) => {
    const existing = await ctx.db.get(args.id);
    if (!existing) {
      throw new Error("User record not found or already deleted.");
    }
    await ctx.db.delete(args.id);
    return { success: true };
  },
});
