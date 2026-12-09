import { useAuth } from "@clerk/react";
import { useAction, useMutation } from "convex/react";
import React, { useEffect, useState, useCallback } from "react";
import { api } from "../../../../convex/_generated/api";
import { Id } from "../../../../convex/_generated/dataModel";
import {
  ActiveUser,
  getActiveUser,
  setActiveUser,
  USER_UPDATED_EVENT,
} from "../userStorage";

interface DecryptedUser {
  _id: Id<"users">;
  name: string;
  email: string;
  phoneNumber: string;
  pinCode: string;
  state: string;
  city: string;
}

export const UserList: React.FC = () => {
  const { userId: clerkUserId } = useAuth();
  const getUsers = useAction(api.encryption.getUsers);
  const deleteUser = useMutation(api.users.deleteUser);

  const [users, setUsers] = useState<DecryptedUser[] | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [activeUser, setActiveUserState] = useState<ActiveUser | null>(() => getActiveUser(clerkUserId));
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Sync active user state
  useEffect(() => {
    const handleUpdate = () => {
      setActiveUserState(getActiveUser(clerkUserId));
    };

    window.addEventListener(USER_UPDATED_EVENT, handleUpdate);
    window.addEventListener("storage", handleUpdate);

    return () => {
      window.removeEventListener(USER_UPDATED_EVENT, handleUpdate);
      window.removeEventListener("storage", handleUpdate);
    };
  }, [clerkUserId]);

  const loadUsers = useCallback(() => {
    if (!clerkUserId) {
      setUsers([]);
      return;
    }
    getUsers({ ownerId: clerkUserId })
      .then((data) => {
        const list = data as DecryptedUser[];
        setUsers(list);
        const currentActive = getActiveUser(clerkUserId);
        if (!currentActive && list.length > 0) {
          const first = list[0];
          setActiveUser(
            {
              id: first._id,
              name: first.name,
              email: first.email,
              phoneNumber: first.phoneNumber,
            },
            clerkUserId
          );
        }
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Failed to load users");
      });
  }, [getUsers, clerkUserId]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleDelete = async (user: DecryptedUser) => {
    if (!window.confirm(`Permanently delete and forget data for ${user.name}?`)) {
      return;
    }

    try {
      setDeletingId(user._id);
      await deleteUser({ id: user._id, ownerId: clerkUserId || undefined });

      // If deleted user was active VisMrit identity, clear it
      if (activeUser?.id === user._id) {
        setActiveUser(null, clerkUserId);
      }

      // Refresh list
      loadUsers();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to delete user.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleSetActive = (user: DecryptedUser) => {
    setActiveUser(
      {
        id: user._id,
        name: user.name,
        email: user.email,
        phoneNumber: user.phoneNumber,
      },
      clerkUserId
    );
  };

  if (error) {
    return <p style={{ color: "var(--danger)" }}>{error}</p>;
  }

  if (users === undefined) {
    return <p>Loading users...</p>;
  }

  if (users.length === 0) {
    return (
      <p style={{ color: "var(--text-secondary)" }}>
        No encrypted user identities found. Add a user above or via VisMrit-ME.
      </p>
    );
  }

  return (
    <ul
      style={{
        listStyle: "none",
        padding: 0,
        margin: 0,
        display: "flex",
        flexDirection: "column",
        gap: "0.75rem",
      }}
    >
      {users.map((user) => {
        const isActive = activeUser?.id === user._id;

        return (
          <li
            key={user._id}
            style={{
              padding: "1.25rem",
              background: isActive
                ? "rgba(0, 230, 246, 0.06)"
                : "rgba(255, 255, 255, 0.04)",
              border: isActive
                ? "1px solid rgba(0, 230, 246, 0.4)"
                : "1px solid var(--border-color)",
              borderRadius: "var(--radius-sm)",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              flexWrap: "wrap",
              gap: "1rem",
              transition: "border-color 0.2s ease",
            }}
          >
            <div style={{ flex: 1, minWidth: "220px" }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.5rem",
                  marginBottom: "0.35rem",
                }}
              >
                <strong style={{ fontSize: "1.05rem" }}>{user.name}</strong>
                {isActive && (
                  <span
                    className="badge badge-success"
                    style={{ fontSize: "0.65rem", padding: "0.15rem 0.5rem" }}
                  >
                    Active VisMrit-ME
                  </span>
                )}
              </div>

              <div style={{ color: "var(--text-secondary)", fontSize: "0.9rem" }}>
                Email: {user.email}
              </div>
              <div style={{ color: "var(--text-secondary)", fontSize: "0.85rem" }}>
                Phone: {user.phoneNumber || "Not provided"}
              </div>

              <div style={{ color: "var(--text-secondary)", fontSize: "0.85rem" }}>
                Location:{" "}
                {user.city && user.state
                  ? `${user.city}, ${user.state} (PIN: ${user.pinCode || "N/A"})`
                  : "Not provided"}
              </div>

              <div
                style={{
                  fontFamily: "monospace",
                  fontSize: "0.72rem",
                  color: "var(--text-muted)",
                  marginTop: "0.35rem",
                }}
              >
                ID: {user._id}
              </div>
            </div>

            <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
              {!isActive && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => handleSetActive(user)}
                >
                  Set as VisMrit-ME
                </button>
              )}
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => handleDelete(user)}
                disabled={deletingId === user._id}
              >
                {deletingId === user._id ? "Deleting..." : "Forget / Delete"}
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
};
