import { ClerkProvider, useAuth } from "@clerk/react";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import React from "react";
import { BrowserRouter } from "react-router-dom";
import { convex } from "./lib/convex";
import { AppRoutes } from "./routes/AppRoutes";

const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

export const App: React.FC = () => {
  return (
    <ClerkProvider publishableKey={PUBLISHABLE_KEY} afterSignOutUrl="/">
      <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </ConvexProviderWithClerk>
    </ClerkProvider>
  );
};

export default App;
