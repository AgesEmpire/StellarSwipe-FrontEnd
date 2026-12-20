"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Camera, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  useProfileOnboardingStore,
  useProfileOnboardingHydrated,
  PROFILE_BIO_MIN_LENGTH,
  PROFILE_BIO_MAX_LENGTH,
  PROFILE_MAX_INTERESTS,
  PROFILE_INTERESTS,
  PROFILE_ONBOARDING_TOTAL_STEPS,
} from "@/store/useProfileOnboardingStore";

const STEP_TITLES = ["Profile photo", "About you", "Your interests"] as const;
const ALLOWED_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

function validatePhotoFile(file: File): string | null {
  if (!ALLOWED_PHOTO_TYPES.includes(file.type)) {
    return "Photo must be a JPEG, PNG, or WebP image.";
  }
  if (file.size > MAX_PHOTO_BYTES) {
    return "Photo must be 2 MB or smaller.";
  }
  return null;
}

export function ProfileOnboardingWizard() {
  const router = useRouter();
  const isHydrated = useProfileOnboardingHydrated();
  const bio = useProfileOnboardingStore((s) => s.bio);
  const interests = useProfileOnboardingStore((s) => s.interests);
  const setBio = useProfileOnboardingStore((s) => s.setBio);
  const toggleInterest = useProfileOnboardingStore((s) => s.toggleInterest);
  const setCompleted = useProfileOnboardingStore((s) => s.setCompleted);

  const [step, setStep] = useState(0);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isHydrated) return null;

  const trimmedBioLength = bio.trim().length;
  const isFirst = step === 0;
  const isLast = step === PROFILE_ONBOARDING_TOTAL_STEPS - 1;
  const progressPercent = Math.round(((step + 1) / PROFILE_ONBOARDING_TOTAL_STEPS) * 100);

  function validateStep(index: number): string | null {
    if (index === 0) {
      return photoPreview ? null : "Add a profile photo to continue.";
    }
    if (index === 1) {
      if (trimmedBioLength < PROFILE_BIO_MIN_LENGTH) {
        return `Write at least ${PROFILE_BIO_MIN_LENGTH} characters about yourself.`;
      }
      return null;
    }
    if (interests.length === 0) {
      return "Pick at least one interest to continue.";
    }
    return null;
  }

  function handlePhotoChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const fileError = validatePhotoFile(file);
    if (fileError) {
      setError(fileError);
      setPhotoPreview(null);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setPhotoPreview(typeof reader.result === "string" ? reader.result : null);
      setError(null);
    };
    reader.onerror = () => {
      setError("Could not read that photo. Please try another file.");
    };
    reader.readAsDataURL(file);
  }

  function handleNext() {
    const message = validateStep(step);
    if (message) {
      setError(message);
      return;
    }
    setError(null);

    if (isLast) {
      setCompleted();
      router.push("/app");
    } else {
      setStep(step + 1);
    }
  }

  function handleBack() {
    if (isFirst) return;
    setError(null);
    setStep(step - 1);
  }

  return (
    <main
      aria-label="Profile setup"
      className="flex min-h-screen items-center justify-center bg-background p-3 text-foreground sm:p-4"
    >
      <div className="w-full max-w-sm rounded-3xl border border-white/10 bg-slate-950 p-4 shadow-2xl shadow-black/50 sm:p-6">
        <ol aria-label="Profile setup progress" className="mb-4 flex items-center gap-1.5">
          {STEP_TITLES.map((title, i) => {
            const status = i < step ? "completed" : i === step ? "current" : "upcoming";
            return (
              <li key={title} className="flex-1" aria-current={i === step ? "step" : undefined}>
                <span className="sr-only">
                  Step {i + 1}: {title} ({status})
                </span>
                <div
                  aria-hidden="true"
                  className={`h-1 rounded-full transition-all duration-200 ${
                    i <= step ? "bg-sky-500" : "bg-white/10"
                  }`}
                />
              </li>
            );
          })}
        </ol>

        <p className="mb-4 text-xs text-foreground-muted" aria-live="polite">
          Step {step + 1} of {PROFILE_ONBOARDING_TOTAL_STEPS} · {progressPercent}% complete
        </p>

        <h1 className="mb-4 text-lg font-semibold text-white">{STEP_TITLES[step]}</h1>

        {step === 0 && (
          <div className="mb-5 flex flex-col items-center gap-4 sm:mb-6">
            <div className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-full border border-dashed border-white/20 bg-white/5 text-slate-500">
              {photoPreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photoPreview} alt="Your profile photo preview" className="h-full w-full object-cover" />
              ) : (
                <Camera size={28} aria-hidden="true" />
              )}
            </div>
            <input
              ref={fileInputRef}
              id="profile-photo"
              type="file"
              accept={ALLOWED_PHOTO_TYPES.join(",")}
              onChange={handlePhotoChange}
              className="sr-only"
            />
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-10 px-4"
            >
              {photoPreview ? "Choose a different photo" : "Choose a photo"}
            </Button>
            <p className="text-xs text-slate-500">JPEG, PNG, or WebP · up to 2 MB</p>
          </div>
        )}

        {step === 1 && (
          <div className="mb-5 space-y-2 sm:mb-6">
            <label htmlFor="profile-bio" className="text-sm text-slate-400">
              Tell other traders a bit about yourself
            </label>
            <textarea
              id="profile-bio"
              value={bio}
              onChange={(e) => {
                setBio(e.target.value);
                setError(null);
              }}
              maxLength={PROFILE_BIO_MAX_LENGTH}
              rows={4}
              aria-describedby="profile-bio-count"
              className="w-full resize-none rounded-2xl border border-white/10 bg-white/5 p-3 text-sm text-white placeholder:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
              placeholder="e.g. Swing trader focused on majors"
            />
            <p id="profile-bio-count" className="text-right text-xs text-slate-500">
              {trimmedBioLength}/{PROFILE_BIO_MAX_LENGTH}
            </p>
          </div>
        )}

        {step === 2 && (
          <div className="mb-5 sm:mb-6">
            <p className="mb-3 text-sm text-slate-400">
              Choose up to {PROFILE_MAX_INTERESTS} ({interests.length}/{PROFILE_MAX_INTERESTS} selected)
            </p>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Interests">
              {PROFILE_INTERESTS.map((interest) => {
                const selected = interests.includes(interest);
                const atLimit = !selected && interests.length >= PROFILE_MAX_INTERESTS;
                return (
                  <button
                    key={interest}
                    type="button"
                    aria-pressed={selected}
                    disabled={atLimit}
                    onClick={() => {
                      toggleInterest(interest);
                      setError(null);
                    }}
                    className={`flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 disabled:cursor-not-allowed disabled:opacity-40 ${
                      selected
                        ? "border-sky-500 bg-sky-500/15 text-sky-300"
                        : "border-white/10 text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {selected && <Check size={12} aria-hidden="true" />}
                    {interest}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {error && (
          <p role="alert" className="mb-4 text-xs text-red-400">
            {error}
          </p>
        )}

        <div className="flex items-center justify-between gap-2">
          {!isFirst ? (
            <Button
              onClick={handleBack}
              size="sm"
              variant="ghost"
              className="flex min-h-10 items-center justify-center gap-1.5 px-3"
            >
              <ChevronLeft size={14} aria-hidden="true" />
              Back
            </Button>
          ) : (
            <span />
          )}
          <Button
            onClick={handleNext}
            size="sm"
            className="flex min-h-10 items-center justify-center gap-1.5 px-4"
          >
            {isLast ? "Finish" : "Next"}
            <ChevronRight size={14} aria-hidden="true" />
          </Button>
        </div>
      </div>
    </main>
  );
}
