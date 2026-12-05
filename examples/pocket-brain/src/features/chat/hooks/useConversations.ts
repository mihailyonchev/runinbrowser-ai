import { useCallback, useState } from "react";
import type { ChatMessage } from "runinbrowser-ai";

const STORAGE_KEY = "pocket-brain:conversations:v1";
const MAX_CONVERSATIONS = 50;
const TITLE_MAX_LENGTH = 48;

export interface Conversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
}

function loadConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as Conversation[]) : [];
  } catch {
    return [];
  }
}

function persist(conversations: Conversation[]) {
  let toStore = conversations;
  // If storage is full, drop the oldest chats until the rest fits
  while (toStore.length > 0) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(toStore));
      return;
    } catch {
      toStore = toStore.slice(0, -1);
    }
  }
}

function deriveTitle(messages: ChatMessage[]): string {
  const firstUser = messages.find((m) => m.role === "user");
  const text = (firstUser?.content ?? "New chat").replace(/\s+/g, " ").trim();
  return text.length > TITLE_MAX_LENGTH ? `${text.slice(0, TITLE_MAX_LENGTH - 1)}…` : text;
}

/**
 * Chat history kept in localStorage, newest first. Nothing leaves the device.
 */
export function useConversations() {
  const [conversations, setConversations] = useState<Conversation[]>(loadConversations);
  const [activeId, setActiveId] = useState<string | null>(null);

  const update = useCallback((updater: (prev: Conversation[]) => Conversation[]) => {
    setConversations((prev) => {
      const next = updater(prev);
      persist(next);
      return next;
    });
  }, []);

  /** Save messages into the conversation with `id`, creating it if needed. */
  const saveMessages = useCallback(
    (id: string, messages: ChatMessage[]) => {
      const now = Date.now();
      update((prev) => {
        const existing = prev.find((c) => c.id === id);
        // Opening a saved chat hands back the stored array: nothing to save
        if (existing?.messages === messages) return prev;
        const saved: Conversation = existing
          ? { ...existing, messages, updatedAt: now }
          : { id, title: deriveTitle(messages), createdAt: now, updatedAt: now, messages };
        return [saved, ...prev.filter((c) => c.id !== id)].slice(0, MAX_CONVERSATIONS);
      });
    },
    [update],
  );

  const deleteConversation = useCallback(
    (id: string) => {
      update((prev) => prev.filter((c) => c.id !== id));
      setActiveId((current) => (current === id ? null : current));
    },
    [update],
  );

  const clearAll = useCallback(() => {
    update(() => []);
    setActiveId(null);
  }, [update]);

  return { conversations, activeId, setActiveId, saveMessages, deleteConversation, clearAll };
}
