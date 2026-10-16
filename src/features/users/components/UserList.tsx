import { useAction } from "convex/react";
import React, { useEffect, useState } from "react";
import { api } from "../../../../convex/_generated/api";

interface DecryptedUser {
  _id: string;
  name: string;
  email: string;
  phoneNumber: string;
  pinCode: string;
  state: string;
  city: string;
}

export const UserList: React.FC = () => {
  const getUsers = useAction(api.encryption.getUsers);
  const [users, setUsers] = useState<DecryptedUser[] | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    getUsers()
      .then((data) => {
        if (isMounted) setUsers(data);
      })
      .catch((err) => {
        if (isMounted) {
          setError(err instanceof Error ? err.message : "Failed to load users");
        }
      });

    return () => {
      isMounted = false;
    };
  }, [getUsers]);

  if (error) {
    return <p style={{ color: "var(--danger)" }}>{error}</p>;
  }

  if (users === undefined) {
    return <p>Loading users...</p>;
  }

  if (users.length === 0) {
    return (
      <p style={{ color: "var(--text-secondary)" }}>
        No users yet. Add your first user above.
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
      {users.map((user) => (
        <li
          key={user._id}
          style={{
            padding: "1rem",
            background: "rgba(255, 255, 255, 0.04)",
            border: "1px solid var(--border-color)",
            borderRadius: "var(--radius-sm)",
          }}
        >
          <strong>{user.name}</strong>

          <div>Email: {user.email}</div>
          <div>Phone: {user.phoneNumber || "Not provided"}</div>

          <div>
            Location:{" "}
            {user.city && user.state
              ? `${user.city}, ${user.state}`
              : "Not provided"}
          </div>

          <div>PIN Code: {user.pinCode || "Not provided"}</div>
        </li>
      ))}
    </ul>
  );
};
