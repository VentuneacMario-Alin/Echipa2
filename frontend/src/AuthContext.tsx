import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, setUnauthorizedHandler } from "./api.ts";
import type { User } from "./types";

interface AuthContextValue {
  user: User | null;
  checking: boolean;
  isEditor: boolean;
  isAdmin: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (name: string, email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const STORAGE_KEY = "rrm-user";

function readStoredUser(): User | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<User | null>(readStoredUser);
  const [checking, setChecking] = useState<boolean>(() => Boolean(readStoredUser()));

  const setUser = useCallback((next: User | null) => {
    setUserState(next);
    if (next) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    else sessionStorage.removeItem(STORAGE_KEY);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => setUser(null));
  }, [setUser]);

  // Verifica ca sesiunea (cookie-ul) stocata este inca valida.
  useEffect(() => {
    if (!readStoredUser()) return;
    api<User>("/auth/me")
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setChecking(false));
  }, [setUser]);

  const login = useCallback(
    async (email: string, password: string): Promise<User> => {
      const loggedIn = await api<User>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: email.trim(), password }),
      });
      setUser(loggedIn);
      return loggedIn;
    },
    [setUser]
  );

  const register = useCallback(
    async (name: string, email: string, password: string): Promise<User> => {
      await api<User>("/auth/register", {
        method: "POST",
        body: JSON.stringify({ name: name.trim(), email: email.trim(), password }),
      });
      // Inregistrarea nu seteaza cookie-ul, deci autentificam imediat utilizatorul.
      return login(email, password);
    },
    [login]
  );

  const logout = useCallback(async () => {
    try {
      await api<null>("/auth/logout", { method: "POST" });
    } catch {
      // Elimina sesiunea locala chiar daca serverul nu raspunde.
    }
    setUser(null);
  }, [setUser]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      checking,
      login,
      register,
      logout,
      isEditor: Boolean(user && (user.role === "admin" || user.role === "editor")),
      isAdmin: user?.role === "admin",
    }),
    [user, checking, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth trebuie folosit în interiorul AuthProvider.");
  return ctx;
}
