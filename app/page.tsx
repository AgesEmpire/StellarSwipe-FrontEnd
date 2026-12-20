"use client";

import Link from "next/link";

interface Feature {
  title: string;
  description: string;
  icon: string;
}

interface Step {
  title: string;
  description: string;
}

const FEATURES: Feature[] = [
  {
    title: "Verified Signal Providers",
    description:
      "Follow vetted trading signal providers with transparent, trackable performance history.",
    icon: "📈",
  },
  {
    title: "Community Discussions",
    description:
      "Ask questions, share insights, and learn from experienced traders in provider-specific forums.",
    icon: "💬",
  },
  {
    title: "Reputation & Trust",
    description:
      "Earn reputation through helpful contributions and surface the most valuable discussions.",
    icon: "⭐",
  },
];

const STEPS: Step[] = [
  {
    title: "Create your account",
    description: "Sign up in seconds and set up your trader profile.",
  },
  {
    title: "Follow providers",
    description: "Browse signal providers and follow the ones that match your strategy.",
  },
  {
    title: "Engage & grow",
    description: "Join discussions, share insights, and build your reputation.",
  },
];

function FeatureCards() {
  return (
    <section aria-labelledby="features-heading" className="bg-gray-50 py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <h2
          id="features-heading"
          className="text-center text-2xl font-bold text-gray-900 sm:text-3xl"
        >
          Everything you need to trade smarter
        </h2>
        <p className="mx-auto mt-3 max-w-2xl text-center text-base text-gray-600">
          A community-driven platform built for traders who want clarity and confidence.
        </p>
        <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => (
            <article
              key={feature.title}
              className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm transition-shadow hover:shadow-md"
            >
              <div className="text-3xl" aria-hidden="true">
                {feature.icon}
              </div>
              <h3 className="mt-4 text-lg font-semibold text-gray-900">{feature.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-gray-600">{feature.description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  return (
    <section aria-labelledby="how-it-works-heading" className="py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <h2
          id="how-it-works-heading"
          className="text-center text-2xl font-bold text-gray-900 sm:text-3xl"
        >
          How it works
        </h2>
        <ol className="mt-12 grid grid-cols-1 gap-8 sm:grid-cols-3">
          {STEPS.map((step, index) => (
            <li key={step.title} className="text-center sm:text-left">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 text-sm font-bold text-white sm:mx-0">
                {index + 1}
              </div>
              <h3 className="mt-4 text-lg font-semibold text-gray-900">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-gray-600">{step.description}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export default function Page() {
  return (
    <main className="min-h-screen bg-white text-gray-900">
      <header className="border-b border-gray-200">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <span className="text-lg font-bold">SignalHub</span>
          <nav className="flex items-center gap-3 sm:gap-4">
            <Link
              href="/login"
              className="rounded-md px-3 py-2 text-sm font-medium text-gray-700 hover:text-gray-900"
            >
              Log in
            </Link>
            <Link
              href="/signup"
              className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Sign up
            </Link>
          </nav>
        </div>
      </header>

      <section className="bg-gradient-to-b from-blue-50 to-white">
        <div className="mx-auto max-w-6xl px-4 py-16 text-center sm:px-6 sm:py-24 lg:px-8">
          <h1 className="mx-auto max-w-3xl text-3xl font-extrabold tracking-tight text-gray-900 sm:text-4xl lg:text-5xl">
            Follow trusted signals. Trade with confidence.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base text-gray-600 sm:text-lg">
            Discover verified signal providers, learn from a community of traders, and make
            informed decisions — all in one place.
          </p>
          <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4">
            <Link
              href="/signup"
              className="w-full rounded-md bg-blue-600 px-6 py-3 text-center text-base font-semibold text-white shadow-sm hover:bg-blue-700 sm:w-auto"
            >
              Get started — it&apos;s free
            </Link>
            <Link
              href="/login"
              className="w-full rounded-md border border-gray-300 bg-white px-6 py-3 text-center text-base font-semibold text-gray-900 hover:bg-gray-50 sm:w-auto"
            >
              Log in
            </Link>
          </div>
        </div>
      </section>

      <FeatureCards />

      <HowItWorks />

      <section aria-labelledby="cta-heading" className="bg-blue-600 py-16 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <h2 id="cta-heading" className="text-2xl font-bold text-white sm:text-3xl">
            Ready to join the community?
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-base text-blue-100">
            Create your free account today and start following the providers you trust.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4">
            <Link
              href="/signup"
              className="w-full rounded-md bg-white px-6 py-3 text-center text-base font-semibold text-blue-600 shadow-sm hover:bg-blue-50 sm:w-auto"
            >
              Sign up now
            </Link>
            <Link
              href="/login"
              className="w-full rounded-md border border-white/60 px-6 py-3 text-center text-base font-semibold text-white hover:bg-blue-700 sm:w-auto"
            >
              Log in
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-gray-200 py-8">
        <div className="mx-auto max-w-6xl px-4 text-center text-sm text-gray-500 sm:px-6 lg:px-8">
          © {new Date().getFullYear()} SignalHub. All rights reserved.
        </div>
      </footer>
    </main>
  );
}
