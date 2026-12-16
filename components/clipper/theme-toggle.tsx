"use client";

import { Moon, Sun } from "lucide-react";

import { cn } from "@/lib/utils";

export const THEME_STORAGE_KEY = "clipper-theme";

// Runs in <head> before first paint so the page never flashes the wrong theme.
// With no saved choice it follows the OS setting, including live changes.
export const themeInitScript = `(function(){try{var k=${JSON.stringify(THEME_STORAGE_KEY)};var m=window.matchMedia("(prefers-color-scheme: dark)");var a=function(){var t=localStorage.getItem(k);document.documentElement.classList.toggle("dark",t?t==="dark":m.matches)};a();m.addEventListener("change",a)}catch(e){}})()`;

export function ThemeToggle({ className }: { className?: string }) {
  function toggle() {
    const isDark = document.documentElement.classList.toggle("dark");
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDark ? "dark" : "light");
    } catch {
      // Storage can be unavailable (private mode); the toggle still works for this page.
    }
  }

  // Both icons render and CSS picks one, so server and client markup always match.
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Toggle dark mode"
      title="Toggle dark mode"
      className={cn(
        "inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface/80 text-ink backdrop-blur transition-colors hover:text-brand-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
        className,
      )}
    >
      <Moon aria-hidden="true" className="size-4 dark:hidden" />
      <Sun aria-hidden="true" className="hidden size-4 dark:block" />
    </button>
  );
}
