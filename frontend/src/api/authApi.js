import { useEffect, useState } from "react";
import { apiRequest, getAuthToken, setAuthToken } from "./httpClient.js";

const listeners = new Set();
let currentUserState = null;
let sessionChecked = false;

function notifyAuthChange(user) {
  currentUserState = user || null;
  listeners.forEach(listener => listener(currentUserState));
}

export const authApi = {
  getCurrentUser() {
    return currentUserState;
  },

  async fetchMe() {
    const token = getAuthToken();
    if (!token) {
      sessionChecked = true;
      notifyAuthChange(null);
      return null;
    }
    try {
      const data = await apiRequest("/api/auth/me");
      sessionChecked = true;
      notifyAuthChange(data.user || null);
      return data.user || null;
    } catch {
      setAuthToken("");
      sessionChecked = true;
      notifyAuthChange(null);
      return null;
    }
  },

  async signIn({ email, password }) {
    const data = await apiRequest("/api/auth/login", {
      method: "POST",
      body: { email, password },
    });
    setAuthToken(data.token || "");
    sessionChecked = true;
    notifyAuthChange(data.user || null);
    return data.user;
  },

  async signUp({ displayName, email, password }) {
    const data = await apiRequest("/api/auth/register", {
      method: "POST",
      body: { displayName, email, password },
    });
    setAuthToken(data.token || "");
    sessionChecked = true;
    notifyAuthChange(data.user || null);
    return data.user;
  },

  async signOut() {
    try {
      await apiRequest("/api/auth/logout", { method: "POST" });
    } catch {
      // Vẫn xóa phiên cục bộ ngay cả khi máy chủ không phản hồi
    }
    setAuthToken("");
    notifyAuthChange(null);
  },

  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

export function useAuth() {
  const [currentUser, setCurrentUser] = useState(currentUserState);
  const [ready, setReady] = useState(sessionChecked);

  useEffect(() => {
    const unsubscribe = authApi.subscribe(setCurrentUser);
    if (!sessionChecked) {
      authApi.fetchMe().finally(() => setReady(true));
    }
    return unsubscribe;
  }, []);

  return {
    currentUser,
    ready,
    isAuthenticated: Boolean(currentUser),
    isAdmin: currentUser?.role === "admin",
    signIn: payload => authApi.signIn(payload),
    signUp: payload => authApi.signUp(payload),
    signOut: () => authApi.signOut(),
  };
}
