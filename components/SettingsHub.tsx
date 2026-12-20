"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { BellRing, ChevronRight, ShieldCheck, Trash2, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { AccountDeletionDialog } from "@/components/AccountDeletionDialog";
import { AnalyticsConsentToggle } from "@/components/AnalyticsConsentToggle";
import { useWalletStore } from "@/store/useWalletStore";
import {
  NOTIFICATION_CHANNELS,
  type ChannelPreferences,
  type FieldErrors,
  type NotificationChannel,
  type NotificationPreferences,
} from "@/lib/notificationPreferences";

const CHANNEL_LABELS: Record<NotificationChannel, string> = {
  push: "Push notifications",
  email: "Email",
  inApp: "In-app alerts",
};

interface SectionHeaderProps {
  icon: ReactNode;
  title: string;
  description: string;
}

function SectionHeader({ icon, title, description }: SectionHeaderProps) {
  return (
    <CardHeader>
      <div className="flex items-center gap-2">
        {icon}
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
      </div>
      <p className="text-xs text-foreground-muted">{description}</p>
    </CardHeader>
  );
}

/**
 * Settings page: account, notification preferences, privacy controls and
 * account deletion. Notification preferences are loaded from and saved to
 * `/api/preferences/notifications`; account deletion goes through
 * `AccountDeletionDialog`, which requires an explicit typed confirmation.
 */
export function SettingsHub() {
  const publicKey = useWalletStore((s) => s.publicKey);
  const disconnect = useWalletStore((s) => s.disconnect);
  const [showDeletion, setShowDeletion] = useState(false);

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 px-4 py-8 sm:px-6">
      <header>
        <h1 className="text-xl font-bold text-foreground">Settings</h1>
        <p className="mt-1 text-sm text-foreground-muted">
          Manage your account, notifications, privacy, and account deletion.
        </p>
      </header>

      {/* Account */}
      <Card>
        <SectionHeader
          icon={<UserRound size={16} className="text-blue-400" aria-hidden="true" />}
          title="Account"
          description="The wallet your StellarSwipe account is tied to."
        />
        <CardContent className="space-y-4 px-5 pb-5">
          <div className="space-y-1">
            <p className="text-xs font-medium text-foreground">Wallet address</p>
            {publicKey ? (
              <code className="block break-all text-xs text-foreground-muted">
                {publicKey}
              </code>
            ) : (
              <p className="text-xs text-foreground-muted">No wallet connected.</p>
            )}
          </div>
          <Button size="sm" variant="outline" asChild className="gap-1.5">
            <Link href="/security">
              Manage security <ChevronRight size={13} aria-hidden="true" className="rtl-flip" />
            </Link>
          </Button>
        </CardContent>
      </Card>

      {/* Notifications */}
      <NotificationSection publicKey={publicKey} />

      {/* Privacy */}
      <Card>
        <SectionHeader
          icon={<ShieldCheck size={16} className="text-blue-400" aria-hidden="true" />}
          title="Privacy"
          description="Control how your usage data is collected."
        />
        <CardContent className="space-y-4 px-5 pb-5">
          <AnalyticsConsentToggle />
          <Button size="sm" variant="outline" asChild className="gap-1.5">
            <Link href="/security/data-export">
              Request account data export <ChevronRight size={13} aria-hidden="true" className="rtl-flip" />
            </Link>
          </Button>
        </CardContent>
      </Card>

      {/* Account deletion */}
      <Card className="border-red-500/30">
        <SectionHeader
          icon={<Trash2 size={15} className="text-red-400" aria-hidden="true" />}
          title="Delete account"
          description="Actions in this section are irreversible."
        />
        <CardContent className="space-y-4 px-5 pb-5">
          <div className="flex flex-col gap-3 rounded-xl border border-red-500/20 bg-red-500/5 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-0.5">
              <p className="text-sm font-medium text-foreground">Delete Account</p>
              <p className="text-xs text-foreground-muted">
                Permanently deactivate your account. Financial and audit records
                are anonymised and retained per our 7-year retention policy.
              </p>
            </div>
            <Button
              size="sm"
              variant="destructive"
              onClick={() => setShowDeletion(true)}
              disabled={!publicKey}
              aria-label="Open account deletion dialog"
              className="shrink-0 gap-1.5"
            >
              <Trash2 size={13} aria-hidden="true" />
              Delete Account
            </Button>
          </div>
          {!publicKey && (
            <p className="text-xs text-yellow-400" role="note">
              You must connect your Freighter wallet before you can delete your account.
            </p>
          )}
        </CardContent>
      </Card>

      <AccountDeletionDialog
        open={showDeletion}
        publicKey={publicKey ?? ""}
        onClose={() => setShowDeletion(false)}
        onDeleted={() => {
          disconnect();
          setShowDeletion(false);
        }}
      />
    </div>
  );
}

function NotificationSection({ publicKey }: { publicKey: string | null }) {
  const [prefs, setPrefs] = useState<NotificationPreferences | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    setPrefs(null);
    setLoadError(null);
    setSaveMessage(null);
    if (!publicKey) return;

    const controller = new AbortController();
    fetch("/api/preferences/notifications", {
      headers: { "x-user-id": publicKey },
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) throw new Error("load failed");
        const data = (await res.json()) as { preferences: NotificationPreferences };
        setPrefs(data.preferences);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setLoadError("Could not load notification preferences. Please refresh to try again.");
        }
      });

    return () => controller.abort();
  }, [publicKey]);

  function updateChannel(channel: NotificationChannel, enabled: boolean) {
    setPrefs((p) => p && { ...p, channels: { ...p.channels, [channel]: enabled } as ChannelPreferences });
    setSaveMessage(null);
  }

  function updateQuietHours(enabled: boolean) {
    setPrefs((p) => p && { ...p, quietHours: { ...p.quietHours, enabled } });
    setSaveMessage(null);
  }

  async function handleSave() {
    if (!publicKey || !prefs) return;
    setSaving(true);
    setSaveMessage(null);
    try {
      const res = await fetch("/api/preferences/notifications", {
        method: "PUT",
        headers: { "Content-Type": "application/json", "x-user-id": publicKey },
        body: JSON.stringify(prefs),
      });
      const data = (await res.json().catch(() => null)) as {
        preferences?: NotificationPreferences;
        error?: string | { message?: string };
        fields?: FieldErrors;
      } | null;

      if (!res.ok || !data?.preferences) {
        const fieldText = data?.fields ? Object.values(data.fields).join(" ") : "";
        const base =
          typeof data?.error === "string"
            ? data.error
            : data?.error?.message ?? "Could not save notification preferences.";
        setSaveMessage({ tone: "error", text: [base, fieldText].filter(Boolean).join(" ") });
        return;
      }

      setPrefs(data.preferences);
      setSaveMessage({ tone: "success", text: "Notification preferences saved." });
    } catch {
      setSaveMessage({ tone: "error", text: "Network error — check your connection and try again." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <SectionHeader
        icon={<BellRing size={16} className="text-blue-400" aria-hidden="true" />}
        title="Notification preferences"
        description="Choose how and when StellarSwipe notifies you."
      />
      <CardContent className="space-y-4 px-5 pb-5">
        {!publicKey && (
          <p className="text-xs text-foreground-muted">
            Connect your wallet to manage notification preferences.
          </p>
        )}
        {publicKey && loadError && (
          <p role="alert" className="text-xs text-accent-danger">
            {loadError}
          </p>
        )}
        {publicKey && !loadError && !prefs && (
          <p className="text-xs text-foreground-muted">Loading notification preferences…</p>
        )}

        {publicKey && prefs && (
          <>
            <fieldset className="space-y-3">
              <legend className="mb-2 text-xs font-semibold text-foreground">Channels</legend>
              {NOTIFICATION_CHANNELS.map((channel) => (
                <label key={channel} className="flex items-center justify-between gap-4">
                  <span className="text-sm text-foreground">{CHANNEL_LABELS[channel]}</span>
                  <input
                    type="checkbox"
                    checked={prefs.channels[channel]}
                    onChange={(e) => updateChannel(channel, e.target.checked)}
                    className="h-4 w-4 rounded border-gray-300 text-blue-500 focus:ring-blue-500 accent-blue-500"
                  />
                </label>
              ))}
            </fieldset>

            <label className="flex items-center justify-between gap-4 border-t border-border pt-4">
              <span>
                <span className="block text-sm text-foreground">Quiet hours</span>
                <span className="block text-[11px] text-foreground-muted">
                  Defer non-critical notifications during your quiet-hour windows.
                </span>
              </span>
              <input
                type="checkbox"
                checked={prefs.quietHours.enabled}
                onChange={(e) => updateQuietHours(e.target.checked)}
                className="h-4 w-4 rounded border-gray-300 text-blue-500 focus:ring-blue-500 accent-blue-500"
              />
            </label>

            <p className="text-xs text-foreground-muted">Time zone: {prefs.timeZone}</p>

            <div className="flex items-center gap-3">
              <Button size="sm" onClick={handleSave} disabled={saving}>
                {saving ? "Saving…" : "Save notification preferences"}
              </Button>
              {saveMessage && (
                <p
                  role={saveMessage.tone === "error" ? "alert" : "status"}
                  className={`text-xs ${
                    saveMessage.tone === "error" ? "text-accent-danger" : "text-accent-success"
                  }`}
                >
                  {saveMessage.text}
                </p>
              )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
