import { Id } from "../../../convex/_generated/dataModel";

export interface ActiveUser {
  id: Id<"users">;
  name: string;
  email: string;
  phoneNumber?: string;
}

export const AUTH_SESSION_KEY = "vismrit_current_auth_user_id";
export const USER_UPDATED_EVENT = "vismrit_user_updated";

/**
 * Get current authenticated account ID (from Clerk session)
 */
export function getCurrentAuthUserId(): string | null {
  try {
    return localStorage.getItem(AUTH_SESSION_KEY);
  } catch {
    return null;
  }
}

/**
 * Synchronize the authenticated Clerk user ID into storage
 */
export function syncAuthSession(userId: string | null) {
  try {
    const current = getCurrentAuthUserId();
    if (userId) {
      if (current !== userId) {
        localStorage.setItem(AUTH_SESSION_KEY, userId);
        window.dispatchEvent(new CustomEvent(USER_UPDATED_EVENT, { detail: null }));
      }
    } else {
      if (current !== null) {
        localStorage.removeItem(AUTH_SESSION_KEY);
        window.dispatchEvent(new CustomEvent(USER_UPDATED_EVENT, { detail: null }));
      }
    }
  } catch {
    // Ignore storage errors
  }
}

function getScopedKey(baseKey: string, specificUserId?: string | null): string {
  const uid = specificUserId !== undefined ? specificUserId : getCurrentAuthUserId();
  return uid ? `vismrit_${uid}_${baseKey}` : `vismrit_guest_${baseKey}`;
}

export function getActiveUser(targetUserId?: string | null): ActiveUser | null {
  try {
    const uid = targetUserId !== undefined ? targetUserId : getCurrentAuthUserId();
    const key = uid ? `vismrit_${uid}_active_user` : `vismrit_guest_active_user`;
    let raw = localStorage.getItem(key);

    // Auto-migrate legacy un-scoped storage to current authenticated account
    if (!raw && uid) {
      const legacyRaw = localStorage.getItem("vismrit_active_user");
      if (legacyRaw) {
        try {
          const parsed = JSON.parse(legacyRaw) as ActiveUser;
          if (parsed && (parsed.name || parsed.email)) {
            localStorage.setItem(key, legacyRaw);
            raw = legacyRaw;

            const vKey = `vismrit_${uid}_verified_users`;
            if (!localStorage.getItem(vKey)) {
              const legacyVRaw = localStorage.getItem("vismrit_verified_users");
              if (legacyVRaw) {
                localStorage.setItem(vKey, legacyVRaw);
              }
            }

            const scanKey = `vismrit_${uid}_latest_broker_scan`;
            if (!localStorage.getItem(scanKey)) {
              const legacyScan = localStorage.getItem("vismrit_latest_broker_scan");
              if (legacyScan) {
                localStorage.setItem(scanKey, legacyScan);
              }
            }

            // Remove un-scoped legacy storage to prevent leaking across accounts
            localStorage.removeItem("vismrit_active_user");
            localStorage.removeItem("vismrit_verified_users");
          }
        } catch {}
      }
    }

    if (!raw) return null;
    const user = JSON.parse(raw) as ActiveUser;

    // Auto-heal missing phoneNumber from verified users or latest scan scoped to this account
    if (user && !user.phoneNumber) {
      const vKey = getScopedKey("verified_users", targetUserId);
      const vRaw = localStorage.getItem(vKey);
      if (vRaw) {
        try {
          const list = JSON.parse(vRaw) as ActiveUser[];
          const match = list.find(
            (u) =>
              (u.id && u.id === user.id) ||
              (u.email && user.email && u.email.toLowerCase() === user.email.toLowerCase())
          );
          if (match?.phoneNumber) {
            user.phoneNumber = match.phoneNumber;
            localStorage.setItem(key, JSON.stringify(user));
            return user;
          }
        } catch {}
      }

      const scanKey = getScopedKey("latest_broker_scan", targetUserId);
      const scanRaw = localStorage.getItem(scanKey);
      if (scanRaw) {
        try {
          const scan = JSON.parse(scanRaw);
          if (scan.phone && typeof scan.phone === "string") {
            const digits = scan.phone.replace(/\D/g, "");
            const clean = digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : digits.slice(-10);
            if (clean.length === 10) {
              user.phoneNumber = clean;
              localStorage.setItem(key, JSON.stringify(user));
              return user;
            }
          }
        } catch {}
      }
    }

    return user;
  } catch {
    return null;
  }
}

export function getVerifiedUsers(targetUserId?: string | null): ActiveUser[] {
  try {
    const key = getScopedKey("verified_users", targetUserId);
    const raw = localStorage.getItem(key);
    const list: ActiveUser[] = raw ? (JSON.parse(raw) as ActiveUser[]) : [];
    const active = getActiveUser(targetUserId);
    if (
      active &&
      !list.some((u) => u.email.toLowerCase() === active.email.toLowerCase())
    ) {
      list.unshift(active);
    }
    return list;
  } catch {
    const active = getActiveUser(targetUserId);
    return active ? [active] : [];
  }
}

export function saveVerifiedUser(user: ActiveUser, targetUserId?: string | null) {
  try {
    const key = getScopedKey("verified_users", targetUserId);
    const list = getVerifiedUsers(targetUserId);
    const filtered = list.filter(
      (u) => u.email.toLowerCase() !== user.email.toLowerCase()
    );
    filtered.unshift(user);
    localStorage.setItem(key, JSON.stringify(filtered));
  } catch {
    // Ignore storage errors
  }
}

export function removeVerifiedUser(id: string, targetUserId?: string | null) {
  try {
    const key = getScopedKey("verified_users", targetUserId);
    const list = getVerifiedUsers(targetUserId);
    const filtered = list.filter((u) => u.id !== id);
    localStorage.setItem(key, JSON.stringify(filtered));
  } catch {
    // Ignore storage errors
  }
}

export function setActiveUser(user: ActiveUser | null, targetUserId?: string | null) {
  try {
    const key = getScopedKey("active_user", targetUserId);
    if (user) {
      localStorage.setItem(key, JSON.stringify(user));
      saveVerifiedUser(user, targetUserId);
    } else {
      localStorage.removeItem(key);
    }
    window.dispatchEvent(new CustomEvent(USER_UPDATED_EVENT, { detail: user }));
  } catch {
    // Ignore storage errors
  }
}
