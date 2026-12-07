"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

const STORAGE_KEY = "our-space-theme";

type ThemeContextValue = {
  theme: ThemePreference;
  resolvedTheme: ResolvedTheme;
  ready: boolean;
  setTheme: (theme: ThemePreference) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function isThemePreference(value: string | null): value is ThemePreference {
  return value === "light" || value === "dark" || value === "system";
}

function applyResolvedTheme(theme: ResolvedTheme) {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "light" ? "#FFF8FA" : "#080508");
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemePreference>("light");
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>("light");
  const [ready, setReady] = useState(false);
  const preferenceRef = useRef<ThemePreference>("light");

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      preferenceRef.current = isThemePreference(stored) ? stored : "light";
    } catch {
      preferenceRef.current = "light";
    }

    const syncTheme = () => {
      const preference = preferenceRef.current;
      const resolved = preference === "system" ? (media.matches ? "dark" : "light") : preference;
      applyResolvedTheme(resolved);
      setThemeState(preference);
      setResolvedTheme(resolved);
    };
    const handleSystemChange = () => {
      if (preferenceRef.current === "system") syncTheme();
    };

    syncTheme();
    setReady(true);
    media.addEventListener("change", handleSystemChange);
    return () => media.removeEventListener("change", handleSystemChange);
  }, []);

  const setTheme = useCallback((preference: ThemePreference) => {
    preferenceRef.current = preference;
    setThemeState(preference);
    try {
      window.localStorage.setItem(STORAGE_KEY, preference);
    } catch {
      // Theme selection still applies for this session when storage is unavailable.
    }
    const systemIsDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const resolved = preference === "system" ? (systemIsDark ? "dark" : "light") : preference;
    applyResolvedTheme(resolved);
    setResolvedTheme(resolved);
  }, []);

  return <ThemeContext.Provider value={{ theme, resolvedTheme, ready, setTheme }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used within ThemeProvider.");
  return context;
}
