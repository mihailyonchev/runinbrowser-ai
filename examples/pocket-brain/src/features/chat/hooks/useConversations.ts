import { useCallback, useState } from "react";
import type { ChatMessage } from "runinbrowser-ai";
import { getQuestion } from "../documents/prompt";

const STORAGE_KEY = "pocket-brain:conversations:v1";
const MAX_CONVERSATIONS = 50;
const TITLE_MAX_LENGTH = 48;

export interface Conversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
  /** Pinned chats stay at the top of the list. */
  pinned?: boolean;
  /** Set once the user renames a chat, so the title is no longer derived from its content. */
  customTitle?: boolean;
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
  const text = getQuestion(firstUser?.content ?? "New chat")
    .replace(/\s+/g, " ")
    .trim();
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
        const all = [saved, ...prev.filter((c) => c.id !== id)];
        if (all.length <= MAX_CONVERSATIONS) return all;
        // Over the limit: drop the oldest chats that are not pinned
        let excess = all.length - MAX_CONVERSATIONS;
        return all
          .slice()
          .reverse()
          .filter((c) => c.pinned || c.id === id || excess-- <= 0)
          .reverse();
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

  const renameConversation = useCallback(
    (id: string, title: string) => {
      const next = title.replace(/\s+/g, " ").trim().slice(0, 80);
      if (!next) return;
      update((prev) =>
        prev.map((c) => (c.id === id ? { ...c, title: next, customTitle: true } : c)),
      );
    },
    [update],
  );

  const togglePinned = useCallback(
    (id: string) => {
      update((prev) => prev.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c)));
    },
    [update],
  );

  const clearAll = useCallback(() => {
    update(() => []);
    setActiveId(null);
  }, [update]);

  return {
    conversations,
    activeId,
    setActiveId,
    saveMessages,
    deleteConversation,
    renameConversation,
    togglePinned,
    clearAll,
  };
}
