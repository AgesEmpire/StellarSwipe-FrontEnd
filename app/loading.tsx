import { LoadingState } from "@/components/ui/loading-state";

// Root-level route fallback. Next.js wraps each route segment's page in a
// Suspense boundary using the nearest loading.tsx, so every route that does
// not define its own loading.tsx (e.g. app/app/loading.tsx) shows this
// fallback while its lazily-loaded route chunk is fetched.
export default function RootLoading() {
  return <LoadingState label="Loading page…" />;
}
