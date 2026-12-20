"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AvatarImage } from "@/components/AvatarImage";
import { Button } from "@/components/ui/button";
import { useWallet } from "@/hooks/useWallet";
import { cn } from "@/lib/utils";
import {
  BIO_MAX_LENGTH,
  DISPLAY_NAME_MAX_LENGTH,
  type ProfileFieldErrors,
  type UserProfile as UserProfileData,
  type UserProfileFields,
} from "@/lib/userProfile";

async function fetchProfile(
  userId: string,
  signal?: AbortSignal
): Promise<UserProfileData> {
  const res = await fetch("/api/profile", {
    headers: { "x-user-id": userId },
    signal,
  });
  if (!res.ok) throw new Error("Failed to load profile");
  return res.json() as Promise<UserProfileData>;
}

class ProfileSaveError extends Error {
  constructor(
    message: string,
    public readonly fields?: ProfileFieldErrors
  ) {
    super(message);
    this.name = "ProfileSaveError";
  }
}

async function saveProfile(
  userId: string,
  fields: UserProfileFields
): Promise<UserProfileData> {
  const res = await fetch("/api/profile", {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      "x-user-id": userId,
    },
    body: JSON.stringify(fields),
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as {
      fields?: ProfileFieldErrors;
    };
    throw new ProfileSaveError(
      res.status === 400
        ? "Please fix the highlighted fields."
        : "Could not save your profile. Please try again.",
      body.fields
    );
  }
  return res.json() as Promise<UserProfileData>;
}

interface EditFormState {
  displayName: string;
  bio: string;
  avatarUrl: string;
}

function formatMemberSince(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
  });
}

/**
 * UserProfile — view and edit the connected wallet's profile.
 *
 * Loads from `GET /api/profile`, switches to an inline edit form, and saves
 * via `PUT /api/profile`. On success the cached profile is replaced with the
 * server response so the page reflects the change immediately.
 */
export function UserProfile() {
  const { publicKey, truncatedPublicKey } = useWallet();
  const queryClient = useQueryClient();
  const queryKey = ["profile", publicKey];

  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState<EditFormState>({
    displayName: "",
    bio: "",
    avatarUrl: "",
  });
  const [fieldErrors, setFieldErrors] = useState<ProfileFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey,
    enabled: !!publicKey,
    queryFn: ({ signal }) => fetchProfile(publicKey as string, signal),
  });

  const { mutate, isPending } = useMutation({
    mutationFn: (fields: UserProfileFields) =>
      saveProfile(publicKey as string, fields),
    onSuccess: (saved) => {
      queryClient.setQueryData(queryKey, saved);
      setIsEditing(false);
      setFieldErrors({});
      setFormError(null);
    },
    onError: (error) => {
      if (error instanceof ProfileSaveError && error.fields) {
        setFieldErrors(error.fields);
      }
      setFormError(
        error instanceof Error
          ? error.message
          : "Could not save your profile. Please try again."
      );
    },
  });

  if (!publicKey) {
    return (
      <p className="text-sm text-foreground-muted">
        Connect a wallet to view and edit your profile.
      </p>
    );
  }

  if (isLoading) {
    return (
      <p className="text-sm text-foreground-muted">Loading profile…</p>
    );
  }

  if (isError || !data) {
    return (
      <div className="space-y-3">
        <p role="alert" className="text-sm text-destructive">
          Failed to load your profile.
        </p>
        <Button variant="outline" size="sm" onClick={() => refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  const { profile, stats } = data;
  const shownName = profile.displayName ?? truncatedPublicKey ?? "";

  function startEditing() {
    setForm({
      displayName: profile.displayName ?? "",
      bio: profile.bio,
      avatarUrl: profile.avatarUrl ?? "",
    });
    setFieldErrors({});
    setFormError(null);
    setIsEditing(true);
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFieldErrors({});
    setFormError(null);
    mutate({
      displayName: form.displayName,
      bio: form.bio,
      avatarUrl: form.avatarUrl,
    });
  }

  function updateField(name: keyof EditFormState, value: string) {
    setForm((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  }

  if (isEditing) {
    return (
      <form
        onSubmit={handleSubmit}
        aria-label="Edit profile"
        className="space-y-5"
        noValidate
      >
        <div className="flex items-center gap-4">
          <AvatarImage
            src={form.avatarUrl || null}
            name={form.displayName || shownName}
            size={64}
          />
          <p className="text-xs text-foreground-muted">
            Preview. Avatars must be https images from an approved host.
          </p>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="profile-display-name" className="text-sm font-medium">
            Display name
          </label>
          <input
            id="profile-display-name"
            type="text"
            value={form.displayName}
            maxLength={DISPLAY_NAME_MAX_LENGTH}
            placeholder={truncatedPublicKey ?? ""}
            onChange={(e) => updateField("displayName", e.target.value)}
            aria-invalid={fieldErrors.displayName ? "true" : undefined}
            aria-describedby={
              fieldErrors.displayName ? "profile-display-name-error" : undefined
            }
            className={cn(
              "w-full min-w-0 rounded-md border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
              fieldErrors.displayName && "border-destructive"
            )}
          />
          {fieldErrors.displayName && (
            <p id="profile-display-name-error" className="text-xs text-destructive">
              {fieldErrors.displayName}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="profile-bio" className="text-sm font-medium">
            Bio
          </label>
          <textarea
            id="profile-bio"
            rows={4}
            value={form.bio}
            maxLength={BIO_MAX_LENGTH}
            onChange={(e) => updateField("bio", e.target.value)}
            aria-invalid={fieldErrors.bio ? "true" : undefined}
            aria-describedby={fieldErrors.bio ? "profile-bio-error" : undefined}
            className={cn(
              "w-full min-w-0 rounded-md border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
              fieldErrors.bio && "border-destructive"
            )}
          />
          <p className="text-xs text-foreground-muted">
            {form.bio.length}/{BIO_MAX_LENGTH}
          </p>
          {fieldErrors.bio && (
            <p id="profile-bio-error" className="text-xs text-destructive">
              {fieldErrors.bio}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="profile-avatar-url" className="text-sm font-medium">
            Avatar URL
          </label>
          <input
            id="profile-avatar-url"
            type="url"
            inputMode="url"
            value={form.avatarUrl}
            placeholder="https://…"
            onChange={(e) => updateField("avatarUrl", e.target.value)}
            aria-invalid={fieldErrors.avatarUrl ? "true" : undefined}
            aria-describedby={
              fieldErrors.avatarUrl ? "profile-avatar-url-error" : undefined
            }
            className={cn(
              "w-full min-w-0 rounded-md border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
              fieldErrors.avatarUrl && "border-destructive"
            )}
          />
          {fieldErrors.avatarUrl && (
            <p id="profile-avatar-url-error" className="text-xs text-destructive">
              {fieldErrors.avatarUrl}
            </p>
          )}
        </div>

        {formError && (
          <p role="alert" className="text-sm text-destructive">
            {formError}
          </p>
        )}

        <div className="flex gap-2">
          <Button type="submit" disabled={isPending}>
            {isPending ? "Saving…" : "Save profile"}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={() => setIsEditing(false)}
          >
            Cancel
          </Button>
        </div>
      </form>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-4">
        <AvatarImage src={profile.avatarUrl} name={shownName} size={64} />
        <div className="min-w-0">
          <h2 className="truncate text-lg font-semibold text-foreground">
            {shownName}
          </h2>
          {profile.displayName && truncatedPublicKey && (
            <p className="truncate text-xs text-foreground-muted">
              {truncatedPublicKey}
            </p>
          )}
        </div>
      </div>

      <p className="whitespace-pre-line text-sm text-foreground">
        {profile.bio || (
          <span className="text-foreground-muted">No bio yet.</span>
        )}
      </p>

      <dl className="grid grid-cols-2 gap-4 text-sm">
        <div>
          <dt className="text-xs text-foreground-muted">Following</dt>
          <dd className="font-semibold text-foreground">{stats.followingCount}</dd>
        </div>
        <div>
          <dt className="text-xs text-foreground-muted">Member since</dt>
          <dd className="font-semibold text-foreground">
            {stats.memberSince ? formatMemberSince(stats.memberSince) : "—"}
          </dd>
        </div>
      </dl>

      <Button variant="outline" onClick={startEditing}>
        Edit profile
      </Button>
    </div>
  );
}
