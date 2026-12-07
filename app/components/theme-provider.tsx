"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { Sun, Moon, Monitor } from "lucide-react";

type Theme = "light" | "dark" | "system";

type ThemeContextType = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  resolvedTheme: "light" | "dark";
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("spendwise-theme") as Theme | null;
      if (saved && ["light", "dark", "system"].includes(saved)) {
        return saved;
      }
    }
    return "system";
  });

  const [resolvedTheme, setResolvedTheme] = useState<"light" | "dark">("dark");

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove("light", "dark");
    root.removeAttribute("data-theme");

    let targetTheme: "light" | "dark" = "dark";

    if (theme === "system") {
      const systemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      targetTheme = systemDark ? "dark" : "light";
    } else {
      targetTheme = theme;
    }

    root.classList.add(targetTheme);
    root.setAttribute("data-theme", targetTheme);
    localStorage.setItem("spendwise-theme", theme);
  }, [theme]);

  const setTheme = (newTheme: Theme) => {
    setThemeState(newTheme);
    let targetTheme: "light" | "dark" = "dark";
    if (newTheme === "system") {
      targetTheme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    } else {
      targetTheme = newTheme;
    }
    setResolvedTheme(targetTheme);
  };

  return (
    <ThemeContext.Provider value={{ theme, setTheme, resolvedTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();

  return (
    <div className="relative inline-flex items-center gap-1.5 rounded-2xl bg-[var(--bg-secondary)]/50 backdrop-blur-xl border border-[var(--border-color)]/60 p-1.5 shadow-lg shadow-black/5 dark:shadow-black/30 transition-all duration-300">
      {/* Light Mode Button (3D Sun) */}
      <button
        type="button"
        onClick={() => setTheme("light")}
        aria-label="Light mode"
        className={`relative group flex items-center justify-center w-9 h-9 rounded-xl transition-all duration-300 overflow-hidden ${
          theme === "light"
            ? "bg-gradient-to-br from-[#E89B5B] to-[#D46743] text-white shadow-lg shadow-[#D46743]/30 scale-105 ring-2 ring-white/20"
            : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/40 dark:hover:bg-white/10"
        }`}
      >
        <Sun
          className={`w-4 h-4 transition-transform duration-500 ${
            theme === "light"
              ? "rotate-90 scale-110 drop-shadow-[0_2px_6px_rgba(255,255,255,0.6)] animate-spin-slow"
              : "group-hover:rotate-45 group-hover:scale-110"
          }`}
        />
        {theme === "light" && (
          <span className="absolute inset-0 rounded-xl bg-gradient-to-t from-white/0 via-white/30 to-white/0 animate-pulse pointer-events-none" />
        )}
      </button>

      {/* Dark Mode Button (3D Moon) */}
      <button
        type="button"
        onClick={() => setTheme("dark")}
        aria-label="Dark mode"
        className={`relative group flex items-center justify-center w-9 h-9 rounded-xl transition-all duration-300 overflow-hidden ${
          theme === "dark"
            ? "bg-gradient-to-br from-[#1F2630] to-[#12151A] text-[#E89B5B] shadow-lg shadow-black/50 scale-105 ring-2 ring-[#E89B5B]/30 border border-white/10"
            : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/40 dark:hover:bg-white/10"
        }`}
      >
        <Moon
          className={`w-4 h-4 transition-transform duration-500 ${
            theme === "dark"
              ? "-rotate-12 scale-110 drop-shadow-[0_2px_8px_rgba(232,155,91,0.6)] animate-float-gentle"
              : "group-hover:-rotate-12 group-hover:scale-110"
          }`}
        />
        {theme === "dark" && (
          <span className="absolute inset-0 rounded-xl bg-gradient-to-t from-[#E89B5B]/0 via-[#E89B5B]/15 to-[#E89B5B]/0 animate-pulse pointer-events-none" />
        )}
      </button>

      {/* System Mode Button */}
      <button
        type="button"
        onClick={() => setTheme("system")}
        aria-label="System preference"
        className={`relative group flex items-center justify-center w-9 h-9 rounded-xl transition-all duration-300 overflow-hidden ${
          theme === "system"
            ? "bg-gradient-to-br from-[#0E626B] to-[#155E75] text-white shadow-lg shadow-[#0E626B]/30 scale-105 ring-2 ring-white/20"
            : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/40 dark:hover:bg-white/10"
        }`}
      >
        <Monitor
          className={`w-4 h-4 transition-transform duration-300 ${
            theme === "system" ? "scale-110 drop-shadow-[0_2px_4px_rgba(255,255,255,0.4)]" : "group-hover:scale-110"
          }`}
        />
      </button>
    </div>
  );
}

