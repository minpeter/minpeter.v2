"use client";

import { SunIcon } from "@radix-ui/react-icons";
import { Toggle } from "@ui-sdk/react/toggle";
import { useCallback } from "react";
import { FiMoon } from "react-icons/fi";

import { useTheme } from "@/components/theme-provider";

export function ModeToggle({ label }: { label: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  const handlePressedChange = useCallback(
    (nextDark: boolean) => {
      if (resolvedTheme === undefined) {
        const currentlyDark =
          document.documentElement.classList.contains("dark");
        setTheme(currentlyDark ? "light" : "dark");
        return;
      }
      setTheme(nextDark ? "dark" : "light");
    },
    [resolvedTheme, setTheme]
  );

  return (
    <Toggle
      aria-label={label}
      className="tap-target focus-visible:ring-ring relative ml-1 flex h-6 w-6 items-center justify-center rounded focus-visible:ring-2 focus-visible:outline-none pointer-coarse:ml-3.5"
      data-theme-toggle=""
      onPressedChange={handlePressedChange}
      pressed={isDark}
    >
      <SunIcon
        aria-hidden="true"
        className="absolute h-3 w-3 scale-100 rotate-0 opacity-100 transition-[rotate,scale,opacity] dark:scale-[0.01] dark:-rotate-90 dark:opacity-0"
      />
      <FiMoon
        aria-hidden="true"
        className="absolute h-3 w-3 scale-[0.01] rotate-90 opacity-0 transition-[rotate,scale,opacity] dark:scale-100 dark:rotate-0 dark:opacity-100"
      />
      <span className="sr-only">{label}</span>
    </Toggle>
  );
}
