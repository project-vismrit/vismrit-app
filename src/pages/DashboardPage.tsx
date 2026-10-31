import React from "react";
import { useNavigate } from "react-router-dom";

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();

  const handleBack = () => {
    if (window.history.state && window.history.state.idx > 0) {
      navigate(-1);
    } else {
      navigate("/");
    }
  };

  return (
    <div
      style={{
        minHeight: "75vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#000000",
        borderRadius: "var(--radius-lg, 16px)",
        padding: "3rem 1.5rem",
        border: "1px solid rgba(255, 255, 255, 0.08)",
      }}
    >
      <button
        className="button-49 button-49-dashboard"
        role="button"
        data-text="BACK"
        onClick={handleBack}
      >
        Back
      </button>
    </div>
  );
};

export default DashboardPage;
