import { useCallback, useEffect, useMemo, useState } from "react";
import { api, readSession, saveSession } from "../lib/api.js";
import { AuthContext } from "./auth-context.js";

export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => readSession());
  const [checking, setChecking] = useState(() => Boolean(readSession()?.token));

  useEffect(() => {
    const existing = readSession();

    if (!existing?.token) {
      return undefined;
    }

    let active = true;

    api
      .me()
      .then((identity) => {
        if (!active) return;
        setSession((current) => {
          if (!current) return null;
          const next = { ...current, user: { ...current.user, ...identity } };
          saveSession(next);
          return next;
        });
      })
      .catch(() => {
        if (!active) return;
        saveSession(null);
        setSession(null);
      })
      .finally(() => {
        if (active) setChecking(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email, password) => {
    const data = await api.login({ email, password });
    const next = { token: data.token, user: data.user };
    saveSession(next);
    setSession(next);
    return next.user;
  }, []);

  const register = useCallback(async (input) => {
    await api.register(input);
    const data = await api.login({
      email: input.email,
      password: input.password,
    });
    const next = { token: data.token, user: data.user };
    saveSession(next);
    setSession(next);
    return next.user;
  }, []);

  const logout = useCallback(() => {
    saveSession(null);
    setSession(null);
  }, []);

  const value = useMemo(
    () => ({
      user: session?.user ?? null,
      isAuthenticated: Boolean(session?.token),
      isAdmin: session?.user?.role === "ADMIN",
      checking,
      login,
      register,
      logout,
    }),
    [session, checking, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
