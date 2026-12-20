"use client";

import * as React from "react";
import { Globe } from "lucide-react";
import { useI18n } from "@/hooks/useI18n";
import type { Locale } from "@/lib/i18n";

// Human-readable labels for each supported locale (#1215: language switcher).
const LOCALE_LABELS: Record<Locale, string> = {
  en: "English",
  es: "Español",
  fr: "Français",
  de: "Deutsch",
  zh: "中文",
  ar: "العربية",
  ng: "Yorùbá",
};

export function LanguageSwitcher({ className }: { className?: string }) {
  const { locale, setLocale, supportedLocales, isInitialized } = useI18n();

  if (!isInitialized) return null;

  return (
    <label
      className={`flex items-center gap-1.5 text-sm text-foreground-muted ${className ?? ""}`}
    >
      <Globe className="h-4 w-4" aria-hidden="true" />
      <span className="sr-only">Select language</span>
      <select
        aria-label="Select language"
        value={locale}
        onChange={(e) => setLocale(e.target.value as Locale)}
        className="rounded-md border border-border bg-background px-2 py-1 text-sm text-foreground"
      >
        {supportedLocales.map((code) => (
          <option key={code} value={code}>
            {LOCALE_LABELS[code] ?? code}
          </option>
        ))}
      </select>
    </label>
  );
}
