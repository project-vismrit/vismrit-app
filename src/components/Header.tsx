import React from "react";
import { Link, NavLink } from "react-router-dom";
import {
  SignInButton,
  SignUpButton,
  UserButton,
  Show,
} from "@clerk/react";
import { ThemeSwitcher } from "./ThemeSwitcher";
import { Logo } from "./Logo";

export const Header: React.FC = () => {
  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to="/" className="brand-link">
          <Logo className="brand-logo" />
          <span className="brand-text">Vismrit</span>
        </Link>

        <nav className="nav-links">
          <NavLink
            to="/"
            end
            className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
          >
            Home
          </NavLink>
          <Show when="signed-in">
            <NavLink
              to="/users"
              className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
            >
              Users
            </NavLink>
            <NavLink
              to="/vpn"
              className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
            >
              VPN
            </NavLink>
          </Show>

          <ThemeSwitcher />

          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginLeft: "0.25rem" }}>
            <Show when="signed-out">
              <SignInButton mode="modal">
                <button className="btn btn-secondary btn-sm">Sign In</button>
              </SignInButton>
              <SignUpButton mode="modal">
                <button className="btn btn-primary btn-sm">Sign Up</button>
              </SignUpButton>
            </Show>

            <Show when="signed-in">
              <UserButton />
            </Show>
          </div>
        </nav>
      </div>
    </header>
  );
};
