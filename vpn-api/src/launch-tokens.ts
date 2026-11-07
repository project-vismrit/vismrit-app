import crypto from "node:crypto";

export interface LaunchToken {
  token: string;
  userId: string;
  expiresAt: number;
}

// In-memory launch token store with 5-minute TTL
const launchTokenStore = new Map<string, LaunchToken>();

const TOKEN_TTL_MS = 5 * 60 * 1000; // 5 minutes

/**
 * Creates a one-time launch token for desktop app authentication.
 */
export function createLaunchToken(userId: string): string {
  const token = crypto.randomBytes(32).toString("hex");
  launchTokenStore.set(token, {
    token,
    userId,
    expiresAt: Date.now() + TOKEN_TTL_MS,
  });

  // Clean up expired tokens periodically
  for (const [key, val] of launchTokenStore.entries()) {
    if (Date.now() > val.expiresAt) {
      launchTokenStore.delete(key);
    }
  }

  return token;
}

/**
 * Validates and consumes a one-time launch token.
 */
export function consumeLaunchToken(token: string): string | null {
  const entry = launchTokenStore.get(token);
  if (!entry) return null;

  launchTokenStore.delete(token);

  if (Date.now() > entry.expiresAt) {
    return null;
  }

  return entry.userId;
}
