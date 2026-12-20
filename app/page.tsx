"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { PoolListSkeleton, SwapCardSkeleton } from "@/components/skeletons";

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
  const [posts, setPosts] = useState<ForumPost[]>(INITIAL_POSTS);
  const [activeProvider, setActiveProvider] = useState<string>(PROVIDERS[0]);
  const [query, setQuery] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newBody, setNewBody] = useState("");
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setIsLoading(false), 600);
    return () => clearTimeout(timer);
  }, []);

  const visiblePosts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return posts
      .filter((p) => p.provider === activeProvider)
      .filter((p) =>
        q === ""
          ? true
          : p.title.toLowerCase().includes(q) || p.body.toLowerCase().includes(q)
      )
      .sort((a, b) => Number(b.pinned) - Number(a.pinned));
  }, [posts, activeProvider, query]);

  function createPost() {
    if (!newTitle.trim() || !newBody.trim()) return;
    const post: ForumPost = {
      id: `p${Date.now()}`,
      provider: activeProvider,
      title: newTitle.trim(),
      body: newBody.trim(),
      author: "you",
      likes: 0,
      pinned: false,
      comments: [],
    };
    setPosts((prev) => [post, ...prev]);
    setNewTitle("");
    setNewBody("");
  }

  function addComment(postId: string) {
    const draft = (commentDrafts[postId] ?? "").trim();
    if (!draft) return;
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? {
              ...p,
              comments: [
                ...p.comments,
                { id: `c${Date.now()}`, author: "you", body: draft },
              ],
            }
          : p
      )
    );
    setCommentDrafts((prev) => ({ ...prev, [postId]: "" }));
  }

  function likePost(postId: string) {
    setPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, likes: p.likes + 1 } : p))
    );
  }

  function togglePin(postId: string) {
    setPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, pinned: !p.pinned } : p))
    );
  }

  function deletePost(postId: string) {
    setPosts((prev) => prev.filter((p) => p.id !== postId));
  }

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

      <nav className="mb-4 flex flex-wrap gap-2">
        {PROVIDERS.map((provider) => (
          <button
            key={provider}
            onClick={() => setActiveProvider(provider)}
            className={`rounded-full px-3 py-1 text-sm ${
              activeProvider === provider
                ? "bg-blue-600 text-white"
                : "bg-gray-100 text-gray-700"
            }`}
          >
            {provider}
          </button>
        ))}
      </nav>

      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search posts..."
        className="mb-6 w-full rounded border p-2"
      />

      {isLoading ? (
        <div className="space-y-6" aria-busy="true" aria-live="polite">
          <SwapCardSkeleton />
          <PoolListSkeleton rows={3} />
        </div>
      ) : (
        <>
      <section className="mb-8 rounded border p-4">
        <h2 className="mb-2 font-semibold">Start a discussion</h2>
        <input
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="Title"
          className="mb-2 w-full rounded border p-2"
        />
        <textarea
          value={newBody}
          onChange={(e) => setNewBody(e.target.value)}
          placeholder="Share your insight..."
          rows={4}
          className="mb-2 w-full rounded border p-2"
        />
        <button
          onClick={createPost}
          className="rounded bg-blue-600 px-4 py-2 text-white"
        >
          Post
        </button>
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
