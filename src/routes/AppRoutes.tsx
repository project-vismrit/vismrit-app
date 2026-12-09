import { useAuth } from "@clerk/react";
import React, { useEffect } from "react";
import { Outlet, Route, Routes } from "react-router-dom";
import { Footer } from "../components/Footer";
import { Header } from "../components/Header";
import { Logo } from "../components/Logo";
import { ProtectedRoute } from "../components/ProtectedRoute";
import VpnPage from "../features/vpn/VpnPage";
import { DashboardPage } from "../pages/DashboardPage";
import { HomePage } from "../pages/HomePage";
import { LandingPage } from "../pages/LandingPage";
import { NotFoundPage } from "../pages/NotFoundPage";
import { UsersPage } from "../pages/UsersPage";
import { BreachCheckPage } from "../pages/BreachCheckPage";
import { AlertSMSBombing } from "../pages/AlertSMSBombing";
import { EraseMePage } from "../pages/EraseMePage";
import { syncAuthSession } from "../features/users/userStorage";

/**
 * Root Layout wrapper with sticky navigation and footer.
 */
const MainLayout: React.FC = () => {
  return (
    <div className="app-container">
      <Header />
      <main className="main-content">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
};

export const AppRoutes: React.FC = () => {
  const { isLoaded, isSignedIn, userId } = useAuth();

  // Sync isolated user storage whenever Clerk account changes
  useEffect(() => {
    if (isLoaded) {
      syncAuthSession(isSignedIn ? userId : null);
    }
  }, [isLoaded, isSignedIn, userId]);

  if (!isLoaded) {
    return (
      <div className="app-container">
        <Header />
        <main className="main-content">
          <div className="auth-loading-screen">
            <Logo className="non-login-logo" />
            <p className="auth-loading-text">Verifying Session...</p>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <Routes>
      <Route element={<MainLayout />}>
        {/* If signed in, show HomePage; if signed out, show minimal LandingPage */}
        <Route
          path="/"
          element={isSignedIn ? <HomePage /> : <LandingPage />}
        />

        {/* Feature routes strictly protected behind authentication */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <DashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/users"
          element={
            <ProtectedRoute>
              <UsersPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/vpn"
          element={
            <ProtectedRoute>
              <VpnPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/breach-check"
          element={
            <ProtectedRoute>
              <BreachCheckPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/alerts"
          element={
            <ProtectedRoute>
              <AlertSMSBombing />
            </ProtectedRoute>
          }
        />
        <Route
          path="/alert-sms-bombing"
          element={
            <ProtectedRoute>
              <AlertSMSBombing />
            </ProtectedRoute>
          }
        />
        <Route
          path="/erase-me"
          element={
            <ProtectedRoute>
              <EraseMePage />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
};

export default AppRoutes;
