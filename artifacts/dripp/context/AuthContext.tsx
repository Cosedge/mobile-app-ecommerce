import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { api } from "@/lib/api";

type User = {
  id: string;
  name?: string;
  phone?: string;
};

type AuthContextType = {
  user: User | null;
  isGuest: boolean;
  isLoading: boolean;
  sendOtp: (phone: string) => Promise<void>;
  verifyOtp: (phone: string, otp: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isGuest, setIsGuest] = useState(true);
  const [isLoading, setIsLoading] = useState(true);

  const init = useCallback(async () => {
    try {
      const userToken = await AsyncStorage.getItem("userToken");
      if (userToken) {
        try {
          const me = await api.get<User>("/users/me");
          setUser(me);
          setIsGuest(false);
        } catch {
          await AsyncStorage.removeItem("userToken");
        }
      } else {
        let guestToken = await AsyncStorage.getItem("guestToken");
        if (!guestToken) {
          const res = await api.post<{ guestToken: string }>("/auth/guest");
          guestToken = res.guestToken;
          await AsyncStorage.setItem("guestToken", guestToken);
        }
        setIsGuest(true);
        setUser(null);
      }
    } catch (e) {
      console.error("Auth init error", e);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    init();
  }, [init]);

  const sendOtp = async (phone: string) => {
    await api.post("/auth/send-otp", { phone });
  };

  const verifyOtp = async (phone: string, otp: string) => {
    const res = await api.post<{ userToken: string }>("/auth/verify-otp", {
      phone,
      otp,
    });
    await AsyncStorage.setItem("userToken", res.userToken);
    await AsyncStorage.removeItem("guestToken");
    const me = await api.get<User>("/users/me");
    setUser(me);
    setIsGuest(false);
  };

  const logout = async () => {
    try {
      await api.post("/auth/logout");
    } catch {}
    await AsyncStorage.removeItem("userToken");
    const res = await api.post<{ guestToken: string }>("/auth/guest");
    await AsyncStorage.setItem("guestToken", res.guestToken);
    setUser(null);
    setIsGuest(true);
  };

  const refreshUser = async () => {
    try {
      const me = await api.get<User>("/users/me");
      setUser(me);
    } catch {}
  };

  return (
    <AuthContext.Provider
      value={{ user, isGuest, isLoading, sendOtp, verifyOtp, logout, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
