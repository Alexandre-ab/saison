"use client";

import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ThemeToggle() {
  function toggleTheme() {
    const isDark = document.documentElement.classList.toggle("dark");
    try {
      localStorage.setItem("saison-theme", isDark ? "dark" : "light");
    } catch {
      // Stockage indisponible (mode privé strict)
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      onClick={toggleTheme}
      aria-label="Basculer entre le thème clair et le thème sombre"
      title="Thème clair / sombre"
    >
      <Moon className="h-4 w-4 dark:hidden" strokeWidth={1.75} aria-hidden="true" />
      <Sun className="hidden h-4 w-4 dark:block" strokeWidth={1.75} aria-hidden="true" />
    </Button>
  );
}
