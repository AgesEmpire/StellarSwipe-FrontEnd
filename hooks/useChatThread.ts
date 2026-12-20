import { useCallback, useEffect, useState } from "react";
import {
  fetchChatMessages,
  sendChatMessage,
  type ChatMessage,
} from "@/lib/chat";

/** How often the open thread is re-fetched for new messages. */
const POLL_INTERVAL_MS = 3_000;

function sortByTime(messages: ChatMessage[]): ChatMessage[] {
  return [...messages].sort(
    (a, b) =>
      Date.parse(a.sentAt) - Date.parse(b.sentAt) || a.id.localeCompare(b.id)
  );
}

/** Merge by id so a message sent mid-poll is never dropped by a stale poll. */
function mergeById(prev: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  const byId = new Map<string, ChatMessage>();
  for (const message of prev) byId.set(message.id, message);
  for (const message of incoming) byId.set(message.id, message);
  return sortByTime([...byId.values()]);
}

/**
 * Keeps a chat thread's messages in sync by polling the server, and exposes
 * `send` for posting new messages.
 *
 * @param threadId - The thread to load and post to. Changing it resets state.
 */
export function useChatThread(threadId: string) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<Error | null>(null);

  useEffect(() => {
    let active = true;
    let controller: AbortController | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;

    setMessages([]);
    setIsLoading(true);
    setLoadError(null);

    const poll = async () => {
      controller = new AbortController();
      try {
        const next = await fetchChatMessages(threadId, controller.signal);
        if (!active) return;
        setMessages((prev) => mergeById(prev, next));
        setLoadError(null);
      } catch (error) {
        if (!active) return;
        if (error instanceof DOMException && error.name === "AbortError") return;
        setLoadError(error instanceof Error ? error : new Error(String(error)));
      } finally {
        if (active) {
          setIsLoading(false);
          timer = setTimeout(poll, POLL_INTERVAL_MS);
        }
      }
    };

    void poll();

    return () => {
      active = false;
      clearTimeout(timer);
      controller?.abort();
    };
  }, [threadId]);

  const send = useCallback(
    async (body: string) => {
      const created = await sendChatMessage(threadId, body);
      setMessages((prev) => mergeById(prev, [created]));
    },
    [threadId]
  );

  return { messages, isLoading, loadError, send };
}
