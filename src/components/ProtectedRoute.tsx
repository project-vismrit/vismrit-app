import { useAuth } from "@clerk/react";
import React from "react";
import { Navigate } from "react-router-dom";
import { Logo } from "./Logo";

interface ProtectedRouteProps {
  children: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const { isLoaded, isSignedIn } = useAuth();

  if (!isLoaded) {
    return (
      <div className="auth-loading-screen">
        <Logo className="non-login-logo" />
        <p className="auth-loading-text">Verifying Session...</p>
      </div>
    );
  }

  if (!isSignedIn) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;
