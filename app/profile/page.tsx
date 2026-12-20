import type { Metadata } from "next";
import { AvatarUploader } from "@/components/AvatarUploader";

export const metadata: Metadata = {
  title: "Profile · StellarSwipe",
  description: "Update your profile photo.",
};

export default function ProfileRoute() {
  return (
    <main aria-label="Profile">
      <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6">
        <header>
          <h1 className="text-xl font-bold text-foreground">Profile</h1>
          <p className="mt-1 text-sm text-foreground-muted">
            Choose a photo, frame it, then save. JPEG, PNG or WebP up to 2 MB.
          </p>
        </header>
        <section
          aria-labelledby="profile-photo-title"
          className="rounded-2xl border border-border bg-surface/40 p-5"
        >
          <h2 id="profile-photo-title" className="mb-4 text-sm font-semibold text-foreground">
            Profile photo
          </h2>
          <AvatarUploader />
        </section>
      </div>
    </main>
  );
}
