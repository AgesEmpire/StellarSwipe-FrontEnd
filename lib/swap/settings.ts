export interface SwapSettings {
  slippage: number;
  deadline: number;
}

export const SLIPPAGE_PRESETS = [0.1, 0.5, 1.0] as const;

export const MIN_SLIPPAGE = 0.01;

export const MAX_SLIPPAGE = 50;

export const SLIPPAGE_WARNING_THRESHOLD = 5;

export const DEFAULT_DEADLINE = 20;

export const DEFAULT_SWAP_SETTINGS: SwapSettings = {
  slippage: 0.5,
  deadline: DEFAULT_DEADLINE,
};

const STORAGE_KEY = "swap-settings";

export function isValidSlippage(value: number): boolean {
  return Number.isFinite(value) && value >= MIN_SLIPPAGE && value <= MAX_SLIPPAGE;
}

export function shouldWarnSlippage(value: number): boolean {
  return Number.isFinite(value) && value > SLIPPAGE_WARNING_THRESHOLD;
}

export function isValidDeadline(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

export function loadSwapSettings(): SwapSettings {
  if (typeof window === "undefined") {
    return { ...DEFAULT_SWAP_SETTINGS };
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_SWAP_SETTINGS };
    }

    const parsed = JSON.parse(raw) as Partial<SwapSettings>;
    const slippage =
      typeof parsed.slippage === "number" && isValidSlippage(parsed.slippage)
        ? parsed.slippage
        : DEFAULT_SWAP_SETTINGS.slippage;
    const deadline =
      typeof parsed.deadline === "number" && isValidDeadline(parsed.deadline)
        ? parsed.deadline
        : DEFAULT_SWAP_SETTINGS.deadline;

    return { slippage, deadline };
  } catch {
    return { ...DEFAULT_SWAP_SETTINGS };
  }
}

export function saveSwapSettings(settings: SwapSettings): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage failures (e.g. private mode or quota exceeded).
  }
}
