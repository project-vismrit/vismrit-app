"use node";

import { v } from "convex/values";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { action } from "./_generated/server";

type UserData = {
  name: string;
  email: string;
  phoneNumber: string;
  pinCode: string;
  state: string;
  city: string;
};

type DecryptedUser = UserData & {
  _id: Id<"users">;
};

function getEncryptionKey(): Buffer {
  const key = process.env.USER_DATA_ENCRYPTION_KEY;

  if (!key) {
    throw new Error("USER_DATA_ENCRYPTION_KEY is not configured.");
  }

  const decoded = Buffer.from(key, "base64");

  if (decoded.length !== 32) {
    throw new Error("Encryption key must decode to exactly 32 bytes.");
  }

  return decoded;
}

function encryptData(data: UserData): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getEncryptionKey(), iv);

  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(data), "utf8"),
    cipher.final(),
  ]);

  return JSON.stringify({
    version: 1,
    iv: iv.toString("base64"),
    authTag: cipher.getAuthTag().toString("base64"),
    ciphertext: ciphertext.toString("base64"),
  });
}

function decryptData(encryptedData: string): UserData {
  const payload: unknown = JSON.parse(encryptedData);

  if (
    typeof payload !== "object" ||
    payload === null ||
    !("version" in payload) ||
    !("iv" in payload) ||
    !("authTag" in payload) ||
    !("ciphertext" in payload) ||
    payload.version !== 1 ||
    typeof payload.iv !== "string" ||
    typeof payload.authTag !== "string" ||
    typeof payload.ciphertext !== "string"
  ) {
    throw new Error("Invalid encrypted payload.");
  }

  const iv = Buffer.from(payload.iv, "base64");
  const authTag = Buffer.from(payload.authTag, "base64");
  const ciphertext = Buffer.from(payload.ciphertext, "base64");

  if (iv.length !== 12 || authTag.length !== 16) {
    throw new Error("Invalid encryption payload.");
  }

  const decipher = createDecipheriv("aes-256-gcm", getEncryptionKey(), iv);

  decipher.setAuthTag(authTag);

  const plaintext = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]).toString("utf8");

  const data: unknown = JSON.parse(plaintext);

  if (
    typeof data !== "object" ||
    data === null ||
    !("name" in data) ||
    !("email" in data) ||
    !("phoneNumber" in data) ||
    !("pinCode" in data) ||
    !("state" in data) ||
    !("city" in data) ||
    ![
      data.name,
      data.email,
      data.phoneNumber,
      data.pinCode,
      data.state,
      data.city,
    ].every((value) => typeof value === "string")
  ) {
    throw new Error("Invalid decrypted user data.");
  }

  return data as UserData;
}

// Encrypt and store a new user
export const createUser = action({
  args: {
    ownerId: v.optional(v.string()),
    name: v.string(),
    email: v.string(),
    phoneNumber: v.string(),
    pinCode: v.string(),
    state: v.string(),
    city: v.string(),
  },

  handler: async (ctx, args): Promise<Id<"users">> => {
    const identity = await ctx.auth.getUserIdentity();
    const ownerId = identity?.subject || args.ownerId;

    if (!ownerId) {
      throw new Error("Authentication required: Cannot create identity without an owner account.");
    }

    const data: UserData = {
      name: args.name.trim(),
      email: args.email.trim(),
      phoneNumber: args.phoneNumber.trim(),
      pinCode: args.pinCode.trim(),
      state: args.state.trim(),
      city: args.city.trim(),
    };

    if (Object.values(data).some((value) => !value)) {
      throw new Error("All fields are required.");
    }

    const encryptedData = encryptData(data);

    return await ctx.runMutation(internal.users.storeEncryptedUser, {
      ownerId,
      encryptedData,
    });
  },
});

// Retrieve and decrypt users
export const getUsers = action({
  args: {
    ownerId: v.optional(v.string()),
  },

  handler: async (ctx, args): Promise<DecryptedUser[]> => {
    const identity = await ctx.auth.getUserIdentity();
    const ownerId = identity?.subject || args.ownerId;

    if (!ownerId) {
      return [];
    }

    const records: Doc<"users">[] = await ctx.runQuery(
      internal.users.getEncryptedUsers,
      { ownerId },
    );

    return records.map((record): DecryptedUser => ({
      _id: record._id,
      ...decryptData(record.encryptedData),
    }));
  },
});
