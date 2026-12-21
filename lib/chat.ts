/**
 * Client for the real-time chat thread endpoints.
 *
 * Messages are fetched by polling `/api/chat/threads/:threadId/messages`.
 * The send endpoint accepts `{ body }` and returns the stored message.
 */

import { NetworkError, ServerError } from "@/lib/api";

export interface ChatMessage {
  id: string;
  threadId: string;
  senderId: string;
  body: string;
  /** ISO timestamp set by the server when the message was stored */
  sentAt: string;
}

interface ChatMessagesResponse {
  messages: ChatMessage[];
}

function messagesUrl(threadId: string): string {
  return `/api/chat/threads/${encodeURIComponent(threadId)}/messages`;
}

async function chatFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch (error) {
    // Caller-initiated aborts are not network failures; rethrow untouched.
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }
    throw new NetworkError();
  }
  if (!res.ok) throw new ServerError(res.status);
  return res.json() as Promise<T>;
}

/**
 * Fetch all messages in a thread, oldest first.
 *
 * @example
 * const messages = await fetchChatMessages("thread-1", controller.signal);
 */
export async function fetchChatMessages(
  threadId: string,
  signal?: AbortSignal
): Promise<ChatMessage[]> {
  const { messages } = await chatFetch<ChatMessagesResponse>(
    messagesUrl(threadId),
    { signal }
  );
  return messages;
}

/**
 * Send a message to a thread and return the stored message.
 *
 * @example
 * const message = await sendChatMessage("thread-1", "Hello");
 */
export async function sendChatMessage(
  threadId: string,
  body: string
): Promise<ChatMessage> {
  return chatFetch<ChatMessage>(messagesUrl(threadId), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ body }),
  });
}
