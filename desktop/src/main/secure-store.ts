import { safeStorage } from "electron";
import fs from "node:fs";
import path from "node:path";
import { app } from "electron";

function getStorePath(): string {
  const userData = app.getPath("userData");
  return path.join(userData, "vismrit_vault.enc");
}

export function saveSecret(key: string, value: string): void {
  try {
    const storePath = getStorePath();
    let store: Record<string, string> = {};

    if (fs.existsSync(storePath)) {
      try {
        const raw = fs.readFileSync(storePath);
        if (safeStorage.isEncryptionAvailable()) {
          const decrypted = safeStorage.decryptString(raw);
          store = JSON.parse(decrypted);
        }
      } catch {
        store = {};
      }
    }

    store[key] = value;

    if (safeStorage.isEncryptionAvailable()) {
      const encrypted = safeStorage.encryptString(JSON.stringify(store));
      fs.writeFileSync(storePath, encrypted);
    } else {
      fs.writeFileSync(storePath, Buffer.from(JSON.stringify(store), "utf-8"));
    }
  } catch (err) {
    console.error("[SecureStore Error]", err);
  }
}

export function getSecret(key: string): string | null {
  try {
    const storePath = getStorePath();
    if (!fs.existsSync(storePath)) return null;

    const raw = fs.readFileSync(storePath);
    let store: Record<string, string> = {};

    if (safeStorage.isEncryptionAvailable()) {
      const decrypted = safeStorage.decryptString(raw);
      store = JSON.parse(decrypted);
    } else {
      store = JSON.parse(raw.toString("utf-8"));
    }

    return store[key] || null;
  } catch (err) {
    console.error("[SecureStore Read Error]", err);
    return null;
  }
}

export function deleteSecret(key: string): void {
  try {
    const storePath = getStorePath();
    if (!fs.existsSync(storePath)) return;

    const raw = fs.readFileSync(storePath);
    let store: Record<string, string> = {};

    if (safeStorage.isEncryptionAvailable()) {
      const decrypted = safeStorage.decryptString(raw);
      store = JSON.parse(decrypted);
    } else {
      store = JSON.parse(raw.toString("utf-8"));
    }

    delete store[key];

    if (safeStorage.isEncryptionAvailable()) {
      const encrypted = safeStorage.encryptString(JSON.stringify(store));
      fs.writeFileSync(storePath, encrypted);
    } else {
      fs.writeFileSync(storePath, Buffer.from(JSON.stringify(store), "utf-8"));
    }
  } catch (err) {
    console.error("[SecureStore Delete Error]", err);
  }
}
