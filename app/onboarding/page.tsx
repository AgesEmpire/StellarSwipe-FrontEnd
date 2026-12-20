import type { Metadata } from "next";
import { ProfileOnboardingWizard } from "@/components/ProfileOnboardingWizard";

export const metadata: Metadata = {
  title: "Set up your profile · StellarSwipe",
  description: "Add a photo, a short bio, and your trading interests to get started.",
};

export default function OnboardingPage() {
  return <ProfileOnboardingWizard />;
}
