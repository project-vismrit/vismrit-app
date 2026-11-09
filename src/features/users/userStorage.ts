import { Id } from "../../../convex/_generated/dataModel";

export interface ActiveUser {
  id: Id<"users">;
  name: string;
  email: string;
  phoneNumber?: string;
}

export const ACTIVE_USER_STORAGE_KEY = "vismrit_active_user";
export const VERIFIED_USERS_STORAGE_KEY = "vismrit_verified_users";
export const USER_UPDATED_EVENT = "vismrit_user_updated";

export function getActiveUser(): ActiveUser | null {
  try {
    const raw = localStorage.getItem(ACTIVE_USER_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as ActiveUser) : null;
  } catch {
    return null;
  }
}

export function getVerifiedUsers(): ActiveUser[] {
  try {
    const raw = localStorage.getItem(VERIFIED_USERS_STORAGE_KEY);
    const list: ActiveUser[] = raw ? (JSON.parse(raw) as ActiveUser[]) : [];
    const active = getActiveUser();
    if (
      active &&
      !list.some((u) => u.email.toLowerCase() === active.email.toLowerCase())
    ) {
      list.unshift(active);
    }
    return list;
  } catch {
    const active = getActiveUser();
    return active ? [active] : [];
  }
}

export function saveVerifiedUser(user: ActiveUser) {
  try {
    const list = getVerifiedUsers();
    const filtered = list.filter(
      (u) => u.email.toLowerCase() !== user.email.toLowerCase()
    );
    filtered.unshift(user);
    localStorage.setItem(VERIFIED_USERS_STORAGE_KEY, JSON.stringify(filtered));
  } catch {
    // Ignore storage errors
  }
}

export function removeVerifiedUser(id: string) {
  try {
    const list = getVerifiedUsers();
    const filtered = list.filter((u) => u.id !== id);
    localStorage.setItem(VERIFIED_USERS_STORAGE_KEY, JSON.stringify(filtered));
  } catch {
    // Ignore storage errors
  }
}

export function setActiveUser(user: ActiveUser | null) {
  try {
    if (user) {
      localStorage.setItem(ACTIVE_USER_STORAGE_KEY, JSON.stringify(user));
      saveVerifiedUser(user);
    } else {
      localStorage.removeItem(ACTIVE_USER_STORAGE_KEY);
    }
    window.dispatchEvent(new CustomEvent(USER_UPDATED_EVENT, { detail: user }));
  } catch {
    // Ignore storage errors
  }
}
