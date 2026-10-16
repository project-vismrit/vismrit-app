import React from "react";
import { Link } from "react-router-dom";
import { Card } from "../components/Card";
import { Button } from "../components/Button";

export const NotFoundPage: React.FC = () => {
  return (
    <div style={{ maxWidth: "500px", margin: "4rem auto", textAlign: "center" }}>
      <Card>
        <h1 style={{ fontSize: "4rem", fontWeight: 800, color: "var(--accent-primary)" }}>404</h1>
        <h2 style={{ fontSize: "1.5rem", marginBottom: "1rem" }}>Page Not Found</h2>
        <p style={{ color: "var(--text-secondary)", marginBottom: "1.5rem" }}>
          The page you are looking for does not exist or has been moved.
        </p>
        <Link to="/">
          <Button variant="primary">Return Home</Button>
        </Link>
      </Card>
    </div>
  );
};
