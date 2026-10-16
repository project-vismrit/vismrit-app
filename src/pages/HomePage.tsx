import React from "react";
import { Link } from "react-router-dom";

export const HomePage: React.FC = () => {
  return (
    <div style={{ maxWidth: "720px", margin: "2rem auto" }}>
      <h1 style={{ fontSize: "2.25rem", marginBottom: "0.75rem" }}>
        React + TypeScript + Vite + Convex
      </h1>
      <p style={{ color: "var(--text-secondary)", marginBottom: "1.5rem" }}>
        Boilerplate is ready. Connect Convex with <code>npm run convex:dev</code> and write your code.
      </p>

      <div style={{ display: "flex", gap: "1rem" }}>
        <Link to="/users" className="btn btn-primary">
          Users Example &rarr;
        </Link>
      </div>
    </div>
  );
};
