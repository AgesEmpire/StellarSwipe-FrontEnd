import { useCallback, useEffect, useState } from 'react';

export const SLIPPAGE_PRESETS = [0.1, 0.5, 1.0] as const;
export const MIN_SLIPPAGE = 0.01;
export const MAX_SLIPPAGE = 50;
export const SLIPPAGE_WARNING_THRESHOLD = 5;
export const DEFAULT_SLIPPAGE = 0.5;
export const DEFAULT_DEADLINE = 20;

const STORAGE_KEY = 'swap-settings';

export interface SwapSettings {
  slippage: number;
  deadline: number;
}

const DEFAULT_SETTINGS: SwapSettings = {
  slippage: DEFAULT_SLIPPAGE,
  deadline: DEFAULT_DEADLINE,
};

function isValidSlippage(value: number): boolean {
  return Number.isFinite(value) && value >= MIN_SLIPPAGE && value <= MAX_SLIPPAGE;
}

function isValidDeadline(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

function readSettings(): SwapSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<SwapSettings>;
    return {
      slippage:
        typeof parsed.slippage === 'number' && isValidSlippage(parsed.slippage)
          ? parsed.slippage
          : DEFAULT_SETTINGS.slippage,
      deadline:
        typeof parsed.deadline === 'number' && isValidDeadline(parsed.deadline)
          ? parsed.deadline
          : DEFAULT_SETTINGS.deadline,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function writeSettings(settings: SwapSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage failures (e.g. private mode / quota exceeded).
  }
}

export function useSwapSettings() {
  const [settings, setSettings] = useState<SwapSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    setSettings(readSettings());
  }, []);

  const updateSettings = useCallback((next: Partial<SwapSettings>) => {
    setSettings((prev) => {
      const merged: SwapSettings = {
        slippage:
          next.slippage !== undefined && isValidSlippage(next.slippage)
            ? next.slippage
            : prev.slippage,
        deadline:
          next.deadline !== undefined && isValidDeadline(next.deadline)
            ? next.deadline
            : prev.deadline,
      };
      writeSettings(merged);
      return merged;
    });
  }, []);

  const setSlippage = useCallback(
    (slippage: number) => updateSettings({ slippage }),
    [updateSettings],
  );

  const setDeadline = useCallback(
    (deadline: number) => updateSettings({ deadline }),
    [updateSettings],
  );

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    writeSettings(DEFAULT_SETTINGS);
  }, []);

  const slippageWarning = settings.slippage > SLIPPAGE_WARNING_THRESHOLD;

  return {
    settings,
    slippage: settings.slippage,
    deadline: settings.deadline,
    slippageWarning,
    setSlippage,
    setDeadline,
    updateSettings,
    resetSettings,
    isValidSlippage,
    isValidDeadline,
  };
}

export default useSwapSettings;
