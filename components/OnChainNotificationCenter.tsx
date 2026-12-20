"use client";

import * as React from "react";
import { Check, Filter, Radio, Trash2 } from "lucide-react";
import { useNotificationStore, type Notification } from "@/store/useNotificationStore";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * #1219 — Notification Center for On-Chain Event Alerts.
 *
 * A dedicated full-panel view (distinct from the quick NotificationBell
 * dropdown) for browsing on-chain event alerts: fills/swaps, signal
 * triggers, and provider updates. Supports filtering by read state and
 * bulk/individual mark-as-read, intended for a settings/activity page
 * route rather than the header dropdown.
 */

type ReadFilter = "all" | "unread" | "read";

export function OnChainNotificationCenter() {
  const notifications = useNotificationStore((s) => s.notifications);
  const markAsRead = useNotificationStore((s) => s.markAsRead);
  const markAllAsRead = useNotificationStore((s) => s.markAllAsRead);
  const clearAll = useNotificationStore((s) => s.clearAll);
  const isMarkingAllRead = useNotificationStore((s) => s.isMarkingAllRead);

  const [filter, setFilter] = React.useState<ReadFilter>("all");

  const filtered = React.useMemo(() => {
    if (filter === "unread") return notifications.filter((n) => !n.read);
    if (filter === "read") return notifications.filter((n) => n.read);
    return notifications;
  }, [notifications, filter]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <section
      aria-labelledby="onchain-notification-center-title"
      data-testid="onchain-notification-center"
      className="rounded-xl border bg-card"
    >
      <header className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
        <div className="flex items-center gap-2">
          <Radio size={16} className="text-blue-500" aria-hidden="true" />
          <h2 id="onchain-notification-center-title" className="text-sm font-semibold">
            On-chain alerts
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => markAllAsRead().catch(() => {})}
            disabled={unreadCount === 0 || isMarkingAllRead}
          >
            <Check size={12} className="mr-1" aria-hidden="true" />
            Mark all read
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={clearAll}
            disabled={notifications.length === 0}
          >
            <Trash2 size={12} className="mr-1" aria-hidden="true" />
            Clear
          </Button>
        </div>
      </header>

      <div
        role="tablist"
        aria-label="Filter alerts"
        className="flex items-center gap-1 border-b px-4 py-2"
      >
        <Filter size={12} className="mr-1 text-muted-foreground" aria-hidden="true" />
        {(["all", "unread", "read"] as const).map((f) => (
          <button
            key={f}
            role="tab"
            aria-selected={filter === f}
            onClick={() => setFilter(f)}
            className={cn(
              "rounded-full px-3 py-1 text-xs font-medium capitalize transition-colors",
              filter === f
                ? "bg-blue-500 text-white"
                : "text-muted-foreground hover:bg-accent"
            )}
          >
            {f}
            {f === "unread" && unreadCount > 0 && ` (${unreadCount})`}
          </button>
        ))}
      </div>

      <ul role="list" aria-label="On-chain alert list" className="divide-y">
        {filtered.length === 0 ? (
          <li className="p-4">
            <EmptyState
              title="No alerts to show"
              description={
                filter === "all"
                  ? "On-chain event alerts will appear here as they happen."
                  : `No ${filter} alerts right now.`
              }
              className="rounded-xl bg-transparent py-8"
            />
          </li>
        ) : (
          filtered.map((n) => <AlertRow key={n.id} notification={n} onMarkAsRead={markAsRead} />)
        )}
      </ul>
    </section>
  );
}

function AlertRow({
  notification: n,
  onMarkAsRead,
}: {
  notification: Notification;
  onMarkAsRead: (id: string) => void;
}) {
  return (
    <li
      data-testid={`onchain-alert-${n.id}`}
      data-read={n.read ? "true" : "false"}
      className={cn("flex items-start gap-3 px-4 py-3", !n.read && "bg-blue-500/5")}
    >
      <span
        className={cn(
          "mt-1.5 h-2 w-2 shrink-0 rounded-full",
          n.read ? "bg-transparent" : "bg-red-500"
        )}
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium leading-snug">{n.title}</p>
        <p className="text-xs text-muted-foreground">{n.message}</p>
      </div>
      {!n.read && (
        <button
          type="button"
          onClick={() => onMarkAsRead(n.id)}
          aria-label={`Mark "${n.title}" as read`}
          className="shrink-0 rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <Check size={12} aria-hidden="true" />
        </button>
      )}
    </li>
  );
}
