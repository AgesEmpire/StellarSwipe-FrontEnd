import { create } from "zustand";

export type NotificationType = "signal" | "trade" | "system";

export interface Notification {
  id: string;
  title: string;
  message: string;
  read: boolean;
  /** Drives the icon shown in the bell dropdown. Defaults to "system". */
  type?: NotificationType;
  /** ISO 8601 timestamp of when the notification was created. */
  createdAt?: string;
  /** Related signal — notifications sharing it are grouped (#898). */
  signalId?: string;
  signalLabel?: string;
  /** Related provider — used for grouping when no signal is set. */
  providerId?: string;
  providerName?: string;
  /** Destination opened when the notification is selected. */
  href?: string;
}

interface NotificationState {
  notifications: Notification[];
  /** True while a markAllAsRead API call is in flight. */
  isMarkingAllRead: boolean;
  /** Count of notifications with read === false. */
  unreadCount: () => number;
  /** Replace the full notification list (e.g. after a fetch). */
  setNotifications: (notifications: Notification[]) => void;
  /** Prepend a newly arrived notification; it counts as unread until read. */
  addNotification: (notification: Notification) => void;
  /** Mark a single notification as read. */
  markAsRead: (id: string) => void;
  /**
   * Optimistically mark every unread notification as read.
   *
   * Accepts an optional async `persist` callback that mirrors the change to a
   * backend.  If `persist` throws, the store is rolled back to its pre-call
   * state and the error is re-thrown so callers can surface it.
   *
   * When no `persist` is supplied the update is applied locally only.
   */
  markAllAsRead: (persist?: () => Promise<void>) => Promise<void>;
  /** Remove all notifications from the list. */
  clearAll: () => void;
}

export const useNotificationStore = create<NotificationState>()((set, get) => ({
  notifications: [
    {
      id: "1",
      title: "XLM/USDC",
      message: "New BUY signal — high confidence",
      read: false,
      type: "signal",
      createdAt: new Date().toISOString(),
    },
    {
      id: "2",
      title: "BTC/XLM",
      message: "New SELL signal — momentum reversal",
      read: false,
      type: "signal",
      createdAt: new Date().toISOString(),
    },
  ],

  isMarkingAllRead: false,

  unreadCount: () => get().notifications.filter((n) => !n.read).length,

  setNotifications: (notifications) => set({ notifications }),

  addNotification: (notification) =>
    set((state) => ({
      notifications: [notification, ...state.notifications],
    })),

  markAsRead: (id) =>
    set((state) => ({
      notifications: state.notifications.map((n) =>
        n.id === id ? { ...n, read: true } : n
      ),
    })),

  markAllAsRead: async (persist) => {
    const previous = get().notifications;

    // Optimistic update
    set({
      isMarkingAllRead: true,
      notifications: previous.map((n) => ({ ...n, read: true })),
    });

    if (persist) {
      try {
        await persist();
      } catch (err) {
        // Rollback on failure
        set({ notifications: previous, isMarkingAllRead: false });
        throw err;
      }
    }

    set({ isMarkingAllRead: false });
  },

  clearAll: () => set({ notifications: [] }),
}));
