import React, { useState } from "react";
import { UserForm } from "../features/users/components/UserForm";
import { UserList } from "../features/users/components/UserList";

export const UsersPage: React.FC = () => {
  const [refreshKey, setRefreshKey] = useState(0);

  return (
    <div style={{ maxWidth: "600px", margin: "2rem auto" }}>
      <h1 style={{ fontSize: "1.75rem", marginBottom: "1.5rem" }}>Users</h1>

      <div style={{ marginBottom: "2rem" }}>
        <UserForm onUserAdded={() => setRefreshKey((k) => k + 1)} />
      </div>

      <div>
        <h2 style={{ fontSize: "1.25rem", marginBottom: "1rem" }}>All Users</h2>
        <UserList key={refreshKey} />
      </div>
    </div>
  );
};
