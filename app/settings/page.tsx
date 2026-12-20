import type { Metadata } from "next";
import { SettingsHub } from "@/components/SettingsHub";

export const metadata: Metadata = {
  title: "Settings · StellarSwipe",
  description:
    "Manage your account, notification preferences, privacy controls, and account deletion.",
};

export default function SettingsRoute() {
  return (
    <main aria-label="Settings">
      <SettingsHub />
    </main>
  );
}
