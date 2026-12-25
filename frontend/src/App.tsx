import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { AuthProvider } from "./context/AuthContext";
import { CartProvider } from "./context/CartContext";
import { CartPage } from "./pages/CartPage";
import { DashboardPage } from "./pages/DashboardPage";
import { DiscoveryPage } from "./pages/DiscoveryPage";
import { GenieChatPage } from "./pages/GenieChatPage";
import { LandingPage } from "./pages/LandingPage";
import { LoginPage } from "./pages/LoginPage";
import { OffersPage } from "./pages/OffersPage";
import { OnboardingPage } from "./pages/OnboardingPage";
import { OrderConfirmationPage } from "./pages/OrderConfirmationPage";
import { OrderHistoryPage } from "./pages/OrderHistoryPage";
import { OrderTrackingPage } from "./pages/OrderTrackingPage";
import { ProfilePage } from "./pages/ProfilePage";
import { RestaurantDetailPage } from "./pages/RestaurantDetailPage";
import { SettingsPage } from "./pages/SettingsPage";
import { SignupPage } from "./pages/SignupPage";

function ProtectedLayout({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute>
      <Layout>{children}</Layout>
    </ProtectedRoute>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CartProvider>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route
              path="/onboarding"
              element={
                <ProtectedRoute>
                  <OnboardingPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard"
              element={
                <ProtectedLayout>
                  <DashboardPage />
                </ProtectedLayout>
              }
            />
            <Route
              path="/genie"
              element={
                <ProtectedLayout>
                  <GenieChatPage />
                </ProtectedLayout>
              }
            />
            <Route
              path="/discover"
              element={
                <ProtectedLayout>
                  <DiscoveryPage />
                </ProtectedLayout>
              }
            />
            <Route
              path="/offers"
              element={
                <ProtectedLayout>
                  <OffersPage />
                </ProtectedLayout>
              }
            />
            <Route
              path="/restaurants/:id"
              element={
                <ProtectedLayout>
                  <RestaurantDetailPage />
                </ProtectedLayout>
              }
            />
            <Route
              path="/cart"
              element={
                <ProtectedLayout>
                  <CartPage />
                </ProtectedLayout>
              }
            />
            <Route
              path="/order-confirmation"
              element={
                <ProtectedLayout>
                  <OrderConfirmationPage />
                </ProtectedLayout>
              }
            />
            <Route
              path="/orders"
              element={
                <ProtectedLayout>
                  <OrderHistoryPage />
                </ProtectedLayout>
              }
            />
            <Route
              path="/orders/:orderId"
              element={
                <ProtectedLayout>
                  <OrderTrackingPage />
                </ProtectedLayout>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedLayout>
                  <ProfilePage />
                </ProtectedLayout>
              }
            />
            <Route
              path="/settings"
              element={
                <ProtectedLayout>
                  <SettingsPage />
                </ProtectedLayout>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
