import { useAuth } from "@clerk/react";
import React, { useEffect, useState } from "react";
import { UserForm } from "../features/users/components/UserForm";
import { UserList } from "../features/users/components/UserList";
import {
  ActiveUser,
  getActiveUser,
  USER_UPDATED_EVENT,
} from "../features/users/userStorage";

export const UsersPage: React.FC = () => {
  const { userId: clerkUserId } = useAuth();
  const [refreshKey, setRefreshKey] = useState(0);
  const [activeUser, setActiveUser] = useState<ActiveUser | null>(() => getActiveUser(clerkUserId));

  useEffect(() => {
    setActiveUser(getActiveUser(clerkUserId));

    const handleSync = () => {
      setActiveUser(getActiveUser(clerkUserId));
    };

    window.addEventListener(USER_UPDATED_EVENT, handleSync);
    window.addEventListener("storage", handleSync);

    return () => {
      window.removeEventListener(USER_UPDATED_EVENT, handleSync);
      window.removeEventListener("storage", handleSync);
    };
  }, [clerkUserId]);

  return (
    <div style={{ maxWidth: "720px", margin: "2rem auto", padding: "0 1rem" }}>
      <div style={{ marginBottom: "2rem" }}>
        <h1 style={{ fontSize: "2rem", fontWeight: 800, marginBottom: "0.5rem" }}>
          VisMrit User Identities
        </h1>
        <p style={{ color: "var(--text-secondary)", fontSize: "0.95rem" }}>
          All user records are end-to-end encrypted with AES-256-GCM. Adding or
          selecting a user here automatically syncs with your active{" "}
          <strong>VisMrit-ME</strong> session.
        </p>
      </div>

      {activeUser && (
        <div
          style={{
            padding: "1rem 1.25rem",
            borderRadius: "var(--radius-md)",
            background: "rgba(0, 230, 246, 0.08)",
            border: "1px solid rgba(0, 230, 246, 0.3)",
            marginBottom: "2rem",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "0.75rem",
          }}
        >
          <div>
            <div
              style={{
                fontSize: "0.75rem",
                color: "#00e6f6",
                fontWeight: 700,
                letterSpacing: "1px",
                textTransform: "uppercase",
              }}
            >
              Current Active VisMrit-ME Identity
            </div>
            <div style={{ fontWeight: 600, fontSize: "1.05rem", marginTop: "0.2rem" }}>
              {activeUser.name}{" "}
              <span style={{ color: "var(--text-secondary)", fontSize: "0.9rem", fontWeight: 400 }}>
                ({activeUser.email})
              </span>
            </div>
          </div>
          <span className="badge badge-success">Synced</span>
        </div>
      )}

      <div className="card" style={{ marginBottom: "2.5rem" }}>
        <h2 style={{ fontSize: "1.25rem", fontWeight: 700, marginBottom: "1rem" }}>
          Add New VisMrit-ME Identity
        </h2>
        <UserForm onUserAdded={() => setRefreshKey((k) => k + 1)} />
      </div>

      <div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "1rem",
          }}
        >
          <h2 style={{ fontSize: "1.25rem", fontWeight: 700 }}>
            Stored Encrypted Identities
          </h2>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setRefreshKey((k) => k + 1)}
          >
            Refresh List
          </button>
        </div>
        <UserList key={refreshKey} />
      </div>
    </div>
  );
};

export default UsersPage;
