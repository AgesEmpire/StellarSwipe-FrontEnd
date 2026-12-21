import { useEffect, useRef, useState } from "react";

export interface SwapSettings {
  slippage: number;
  deadline: number;
}

const STORAGE_KEY = "swap-settings";
const DEFAULT_SETTINGS: SwapSettings = { slippage: 0.5, deadline: 20 };
const PRESETS = [0.1, 0.5, 1.0];
const MIN_SLIPPAGE = 0.01;
const MAX_SLIPPAGE = 50;
const WARN_SLIPPAGE = 5;

function loadSettings(): SwapSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<SwapSettings>;
    const slippage =
      typeof parsed.slippage === "number" &&
      parsed.slippage >= MIN_SLIPPAGE &&
      parsed.slippage <= MAX_SLIPPAGE
        ? parsed.slippage
        : DEFAULT_SETTINGS.slippage;
    const deadline =
      typeof parsed.deadline === "number" && parsed.deadline > 0
        ? parsed.deadline
        : DEFAULT_SETTINGS.deadline;
    return { slippage, deadline };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function saveSettings(settings: SwapSettings) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

export interface SwapSettingsPopoverProps {
  settings?: SwapSettings;
  onChange?: (settings: SwapSettings) => void;
}

export default function SwapSettingsPopover({
  settings: controlledSettings,
  onChange,
}: SwapSettingsPopoverProps) {
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState<SwapSettings>(() =>
    controlledSettings ?? loadSettings()
  );
  const [slippageInput, setSlippageInput] = useState<string>(
    String((controlledSettings ?? settings).slippage)
  );
  const [deadlineInput, setDeadlineInput] = useState<string>(
    String((controlledSettings ?? settings).deadline)
  );
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (controlledSettings) {
      setSettings(controlledSettings);
      setSlippageInput(String(controlledSettings.slippage));
      setDeadlineInput(String(controlledSettings.deadline));
    }
  }, [controlledSettings]);

  useEffect(() => {
    if (!open) return;
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  const updateSettings = (next: SwapSettings) => {
    setSettings(next);
    saveSettings(next);
    onChange?.(next);
  };

  const handlePreset = (value: number) => {
    setSlippageInput(String(value));
    updateSettings({ ...settings, slippage: value });
  };

  const handleSlippageChange = (value: string) => {
    setSlippageInput(value);
    const parsed = parseFloat(value);
    if (
      !Number.isNaN(parsed) &&
      parsed >= MIN_SLIPPAGE &&
      parsed <= MAX_SLIPPAGE
    ) {
      updateSettings({ ...settings, slippage: parsed });
    }
  };

  const handleDeadlineChange = (value: string) => {
    setDeadlineInput(value);
    const parsed = parseInt(value, 10);
    if (!Number.isNaN(parsed) && parsed > 0) {
      updateSettings({ ...settings, deadline: parsed });
    }
  };

  const parsedSlippage = parseFloat(slippageInput);
  const slippageInvalid =
    Number.isNaN(parsedSlippage) ||
    parsedSlippage < MIN_SLIPPAGE ||
    parsedSlippage > MAX_SLIPPAGE;
  const showHighSlippageWarning =
    !slippageInvalid && parsedSlippage > WARN_SLIPPAGE;

  return (
    <div className="relative inline-block" ref={containerRef}>
      <button
        type="button"
        aria-label="Swap settings"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="flex h-8 w-8 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 hover:text-gray-900"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-4 w-4"
        >
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Swap settings"
          className="absolute right-0 z-50 mt-2 w-72 rounded-xl border border-gray-200 bg-white p-4 shadow-lg"
        >
          <div className="mb-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-medium text-gray-900">
                Slippage tolerance
              </span>
              <span className="text-sm text-gray-500">
                {slippageInvalid ? "--" : `${parsedSlippage}%`}
              </span>
            </div>
            <div className="flex gap-2">
              {PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handlePreset(preset)}
                  className={`flex-1 rounded-lg border px-2 py-1.5 text-sm ${
                    !slippageInvalid && parsedSlippage === preset
                      ? "border-blue-500 bg-blue-50 text-blue-600"
                      : "border-gray-200 text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  {preset}%
                </button>
              ))}
            </div>
            <div className="mt-2">
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min={MIN_SLIPPAGE}
                max={MAX_SLIPPAGE}
                value={slippageInput}
                onChange={(e) => handleSlippageChange(e.target.value)}
                aria-label="Custom slippage tolerance"
                className={`w-full rounded-lg border px-3 py-1.5 text-sm outline-none ${
                  slippageInvalid
                    ? "border-red-400 focus:border-red-500"
                    : "border-gray-200 focus:border-blue-500"
                }`}
              />
              {slippageInvalid && (
                <p className="mt-1 text-xs text-red-500">
                  Enter a value between {MIN_SLIPPAGE}% and {MAX_SLIPPAGE}%.
                </p>
              )}
              {showHighSlippageWarning && (
                <p className="mt-1 text-xs text-amber-600">
                  High slippage may result in a less favorable trade.
                </p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="swap-deadline"
              className="mb-2 block text-sm font-medium text-gray-900"
            >
              Transaction deadline
            </label>
            <div className="flex items-center gap-2">
              <input
                id="swap-deadline"
                type="number"
                inputMode="numeric"
                min={1}
                value={deadlineInput}
                onChange={(e) => handleDeadlineChange(e.target.value)}
                className="w-full rounded-lg border border-gray-200 px-3 py-1.5 text-sm outline-none focus:border-blue-500"
              />
              <span className="text-sm text-gray-500">minutes</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
