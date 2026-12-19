"use client";

import type { ReactNode } from "react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { hasStoredTheme, readStoredTheme } from "@/shared/theme-init";

const STORAGE_KEY = "theme";

type Theme = "light" | "dark";

interface ThemeContextValue {
  resolvedTheme: Theme | undefined;
  setTheme: (theme: Theme | string) => void;
  theme: Theme | undefined;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

function applyResolvedTheme(resolved: Theme) {
  const root = document.documentElement;
  root.classList.remove("light", "dark");
  root.classList.add(resolved);
  root.style.colorScheme = resolved;
}

export function ThemeProvider({
  children,
  defaultTheme = "light",
}: {
  children: ReactNode;
  defaultTheme?: Theme;
}) {
  const [theme, setThemeState] = useState<Theme | undefined>(undefined);
  // Mutable box avoids noUnnecessaryConditions false-positives on RefObject.current
  const manualTheme = useRef<{ pinned: boolean }>({ pinned: false }).current;

  useEffect(() => {
    const sync = () => {
      let resolved: Theme = defaultTheme;
      try {
        resolved = readStoredTheme(defaultTheme);
      } catch {
        // ignore
      }
      setThemeState(resolved);
      applyResolvedTheme(resolved);
    };
    sync();

    // With no saved choice the site tracks the OS, including live switches.
    const query = window.matchMedia?.("(prefers-color-scheme: dark)");
    const handleChange = () => {
      if (manualTheme.pinned) {
        return;
      }
      let pinned = false;
      try {
        pinned = hasStoredTheme();
      } catch {
        // ignore
      }
      if (!pinned) {
        sync();
      }
    };
    query?.addEventListener("change", handleChange);
    return () => query?.removeEventListener("change", handleChange);
  }, [defaultTheme, manualTheme]);

  const setTheme = useCallback(
    (next: Theme | string) => {
      const value: Theme = next === "dark" ? "dark" : "light";
      manualTheme.pinned = true;
      try {
        localStorage.setItem(STORAGE_KEY, value);
      } catch {
        // ignore
      }
      setThemeState(value);
      applyResolvedTheme(value);
    },
    [manualTheme]
  );

  const value = useMemo(
    () => ({ resolvedTheme: theme, setTheme, theme }),
    [setTheme, theme]
  );

  return <ThemeContext value={value}>{children}</ThemeContext>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    return {
      resolvedTheme: undefined,
      setTheme: () => {
        // no-op outside provider
      },
      theme: undefined,
    };
  }
  return ctx;
}
