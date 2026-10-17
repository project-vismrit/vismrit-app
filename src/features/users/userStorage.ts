import { Id } from "../../../convex/_generated/dataModel";

export interface ActiveUser {
  id: Id<"users">;
  name: string;
  email: string;
}

export const ACTIVE_USER_STORAGE_KEY = "vismrit_active_user";
export const USER_UPDATED_EVENT = "vismrit_user_updated";

export function getActiveUser(): ActiveUser | null {
  try {
    const raw = localStorage.getItem(ACTIVE_USER_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as ActiveUser) : null;
  } catch {
    return null;
  }
}

export function setActiveUser(user: ActiveUser | null) {
  try {
    if (user) {
      localStorage.setItem(ACTIVE_USER_STORAGE_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(ACTIVE_USER_STORAGE_KEY);
    }
    window.dispatchEvent(new CustomEvent(USER_UPDATED_EVENT, { detail: user }));
  } catch {
    // Ignore storage errors
  }
}
