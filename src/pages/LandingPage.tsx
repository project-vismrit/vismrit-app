import { SignInButton, SignUpButton } from "@clerk/react";
import React from "react";
import { Logo } from "../components/Logo";
import "./LandingPage.css";

export const LandingPage: React.FC = () => {
  return (
    <div className="non-login-container">
      <div className="non-login-card">
        <Logo className="non-login-logo" />
        <h1 className="non-login-title">Login to Access</h1>
        <p className="non-login-subtitle">
          Please sign in to access VisMrit features and services.
        </p>

        <div className="non-login-actions">
          <SignInButton mode="modal">
            <button
              className="button-49 button-49-vismrit"
              role="button"
              data-text="SIGN IN"
            >
              Sign In
            </button>
          </SignInButton>

          <SignUpButton mode="modal">
            <button
              className="button-49 button-49-vpn"
              role="button"
              data-text="SIGN UP"
            >
              Sign Up
            </button>
          </SignUpButton>
        </div>
      </div>
    </div>
  );
};

export default LandingPage;
