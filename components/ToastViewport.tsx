import { Toaster } from "sonner";

/**
 * ToastViewport — mounts the global sonner toast renderer.
 *
 * Components fire toasts via `import { toast } from "sonner"`, but sonner
 * only renders them when a <Toaster /> is mounted somewhere in the tree.
 * This component is that single mount point (rendered once in the root
 * layout).
 *
 * Positioning keeps queued messages below the fixed navbar and above the
 * mobile nav / primary form actions so they never cover navigation or
 * submit buttons.
 *
 * Behavior:
 * - Bottom-right corner with slide-in animation.
 * - Variants: success (green), error (red), warning (yellow), info (blue).
 * - Auto-dismisses after 5 seconds with a visible countdown bar.
 * - Manual dismiss via close button.
 * - Maximum 3 toasts visible simultaneously; older ones queue.
 */
export function ToastViewport() {
  return (
    <Toaster
      position="bottom-right"
      offset={{ top: 72, bottom: 96, right: 16 }}
      gap={8}
      duration={5000}
      visibleToasts={3}
      closeButton
      richColors
      expand={false}
      toastOptions={{
        classNames: {
          toast: "rounded-xl border border-border bg-popover text-foreground",
          success: "border-green-500/40",
          error: "border-red-500/40",
          warning: "border-yellow-500/40",
          info: "border-blue-500/40",
        },
      }}
    />
  );
}