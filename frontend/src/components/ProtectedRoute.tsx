import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { UtensilsCrossed } from "lucide-react";

export const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-ivory text-navy gap-3">
        <div className="w-12 h-12 rounded-2xl bg-coral text-white flex items-center justify-center animate-pulse shadow-soft">
          <UtensilsCrossed className="w-6 h-6" />
        </div>
        <p className="text-sm font-semibold text-muted">Loading Twiggy Genie...</p>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
};
