"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { Button } from "@/components/ui/button";
import { useChatThread } from "@/hooks/useChatThread";
import type { ChatMessage } from "@/lib/chat";
import {
  TIMESTAMP_FALLBACK,
  getUserLocale,
  getUserTimezone,
  toDate,
} from "@/lib/timestampUtils";
import { cn } from "@/lib/utils";

interface ChatThreadProps {
  threadId: string;
  /** Messages whose `senderId` matches this id render as sent by the user. */
  currentUserId: string;
  className?: string;
}

function formatMessageTime(value: string): string {
  const date = toDate(value);
  if (!date) return TIMESTAMP_FALLBACK;
  return date.toLocaleTimeString(getUserLocale(), {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: getUserTimezone(),
  });
}

function MessageBubble({
  message,
  isSent,
}: {
  message: ChatMessage;
  isSent: boolean;
}) {
  return (
    <div className={cn("flex", isSent ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "flex max-w-[75%] flex-col gap-1",
          isSent ? "items-end" : "items-start"
        )}
      >
        <div
          className={cn(
            "whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm",
            isSent
              ? "rounded-br-sm bg-primary text-primary-foreground"
              : "rounded-bl-sm bg-muted text-foreground"
          )}
        >
          {message.body}
        </div>
        <time dateTime={message.sentAt} className="text-xs text-muted-foreground">
          {formatMessageTime(message.sentAt)}
        </time>
      </div>
    </div>
  );
}

/**
 * Chat thread view: message bubbles in chronological order, live updates via
 * polling, and an input that sends on Enter (Shift+Enter inserts a newline).
 */
export function ChatThread({ threadId, currentUserId, className }: ChatThreadProps) {
  const { messages, isLoading, loadError, send } = useChatThread(threadId);
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Keep the newest message in view as the thread updates.
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages.length]);

  const submit = async () => {
    const body = draft.trim();
    if (!body || isSending) return;

    setIsSending(true);
    setSendError(null);
    try {
      await send(body);
      // Clear only if the user has not typed something new while sending.
      setDraft((current) => (current.trim() === body ? "" : current));
    } catch (error) {
      setSendError(
        error instanceof Error ? error.message : "Message could not be sent."
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void submit();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void submit();
    }
  };

  return (
    <section
      className={cn("flex min-h-0 flex-col gap-3", className)}
      aria-label="Chat"
    >
      <div
        ref={listRef}
        role="log"
        aria-live="polite"
        aria-label="Messages"
        className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3"
      >
        {isLoading && messages.length === 0 && (
          <p className="text-center text-sm text-muted-foreground">Loading messages…</p>
        )}
        {loadError && messages.length === 0 && (
          <p role="alert" className="text-center text-sm text-destructive">
            {loadError.message}
          </p>
        )}
        {messages.map((message) => (
          <MessageBubble
            key={message.id}
            message={message}
            isSent={message.senderId === currentUserId}
          />
        ))}
      </div>

      {sendError && (
        <p role="alert" className="px-3 text-sm text-destructive">
          {sendError}
        </p>
      )}

      <form onSubmit={handleSubmit} className="flex items-end gap-2 p-3">
        <textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={handleKeyDown}
          rows={1}
          aria-label="Message"
          placeholder="Type a message"
          className="max-h-40 min-h-9 flex-1 resize-none rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <Button type="submit" disabled={!draft.trim() || isSending}>
          Send
        </Button>
      </form>
    </section>
  );
}
