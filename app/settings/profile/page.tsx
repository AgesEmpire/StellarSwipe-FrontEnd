import type { Metadata } from "next";
import { UserProfile } from "@/components/UserProfile";

export const metadata: Metadata = {
  title: "Profile · StellarSwipe",
  description: "View and edit your display name, bio, and avatar.",
};

export default function ProfileSettingsPage() {
  return (
    <main className="mx-auto max-w-lg px-4 py-12">
      <h1 className="mb-6 text-2xl font-semibold text-foreground">Profile</h1>
      <UserProfile />
    </main>
  );
}
