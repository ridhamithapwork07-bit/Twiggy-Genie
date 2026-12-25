import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { authApi, getStoredToken, setStoredToken } from "../api/client";
import type { DietType, User } from "../types";

const LOC_CITY_KEY = "twiggy_genie_selected_city";
const LOC_LOCALITY_KEY = "twiggy_genie_selected_locality";

interface AuthContextValue {
  user: User | null;
  token: string | null;
  loading: boolean;
  selectedCity: string;
  selectedLocality: string;
  setLocation: (city: string, locality?: string, coords?: { lat: number; lng: number }) => Promise<void>;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    city: string;
    diet: DietType;
    allergens: string[];
    default_budget: number;
  }) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateProfile: (payload: {
    name?: string;
    address?: string;
    city?: string;
    lat?: number;
    lng?: number;
    diet?: DietType;
    allergens?: string[];
    default_budget?: number;
    onboarding_completed?: boolean;
  }) => Promise<User>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedCity, setSelectedCity] = useState<string>(
    () => localStorage.getItem(LOC_CITY_KEY) || "Bengaluru"
  );
  const [selectedLocality, setSelectedLocality] = useState<string>(
    () => localStorage.getItem(LOC_LOCALITY_KEY) || ""
  );

  const syncLocationFromUser = useCallback((me: User) => {
    const savedCity = localStorage.getItem(LOC_CITY_KEY);
    if (savedCity) {
      setSelectedCity(savedCity);
      setSelectedLocality(localStorage.getItem(LOC_LOCALITY_KEY) || "");
    } else if (me.profile?.city) {
      setSelectedCity(me.profile.city);
      localStorage.setItem(LOC_CITY_KEY, me.profile.city);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const t = getStoredToken();
    if (!t) {
      setUser(null);
      setToken(null);
      setLoading(false);
      return;
    }
    try {
      const me = await authApi.me();
      setUser(me);
      setToken(t);
      syncLocationFromUser(me);
    } catch {
      setStoredToken(null);
      setUser(null);
      setToken(null);
    } finally {
      setLoading(false);
    }
  }, [syncLocationFromUser]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email: string, password: string) => {
    const res = await authApi.login({ email, password });
    setStoredToken(res.token);
    setToken(res.token);
    setUser(res.user);
    if (!localStorage.getItem(LOC_CITY_KEY) && res.user.profile?.city) {
      setSelectedCity(res.user.profile.city);
      localStorage.setItem(LOC_CITY_KEY, res.user.profile.city);
    }
    return res.user;
  };

  const register = async (payload: {
    name: string;
    email: string;
    password: string;
    city: string;
    diet: DietType;
    allergens: string[];
    default_budget: number;
  }) => {
    const res = await authApi.register(payload);
    setStoredToken(res.token);
    setToken(res.token);
    setUser(res.user);
    setSelectedCity(payload.city);
    setSelectedLocality("");
    localStorage.setItem(LOC_CITY_KEY, payload.city);
    localStorage.removeItem(LOC_LOCALITY_KEY);
    return res.user;
  };

  const logout = async () => {
    await authApi.logout();
    setStoredToken(null);
    setToken(null);
    setUser(null);
  };

  const updateProfile = async (payload: {
    name?: string;
    address?: string;
    city?: string;
    lat?: number;
    lng?: number;
    diet?: DietType;
    allergens?: string[];
    default_budget?: number;
    onboarding_completed?: boolean;
  }) => {
    const updated = await authApi.updateProfile(payload);
    setUser(updated);
    if (payload.city) {
      setSelectedCity(payload.city);
      localStorage.setItem(LOC_CITY_KEY, payload.city);
    }
    return updated;
  };

  const setLocation = async (
    city: string,
    locality = "",
    coords?: { lat: number; lng: number }
  ) => {
    setSelectedCity(city);
    setSelectedLocality(locality);
    localStorage.setItem(LOC_CITY_KEY, city);
    if (locality) {
      localStorage.setItem(LOC_LOCALITY_KEY, locality);
    } else {
      localStorage.removeItem(LOC_LOCALITY_KEY);
    }
    if (user) {
      const updated = await authApi.updateProfile({
        city,
        address: locality ? `${locality}, ${city}` : `Central ${city}, India`,
        ...(coords ? { lat: coords.lat, lng: coords.lng } : {}),
      });
      setUser(updated);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        selectedCity,
        selectedLocality,
        setLocation,
        login,
        register,
        logout,
        refreshUser,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
