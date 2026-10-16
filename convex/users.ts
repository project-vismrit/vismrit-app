import { v } from "convex/values";
import { internalMutation, internalQuery } from "./_generated/server";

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
