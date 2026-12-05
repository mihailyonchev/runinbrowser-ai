import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import type { Conversation } from "../../hooks/useConversations";
import { NOTES_CHANGED_EVENT, loadNotes, saveNotes } from "../../tools/builtinTools";
import type { Note } from "../../tools/builtinTools";
import { visibleText } from "../../utils/exportChat";
import {
  CloseIcon,
  DownloadIcon,
  LockIcon,
  NewChatIcon,
  PencilIcon,
  PinIcon,
  SearchIcon,
  TrashIcon,
} from "~assets/icons";
import styles from "./Sidebar.module.css";

export interface SidebarProps {
  open: boolean;
  onClose: () => void;
  conversations: Conversation[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onNewChat: () => void;
  onDelete: (id: string) => void;
  onRename: (id: string, title: string) => void;
  onTogglePinned: (id: string) => void;
  onExport: (id: string) => void;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function groupLabel(conversation: Conversation): string {
  if (conversation.pinned) return "Pinned";
  const startOfToday = new Date().setHours(0, 0, 0, 0);
  if (conversation.updatedAt >= startOfToday) return "Today";
  if (conversation.updatedAt >= startOfToday - DAY_MS) return "Yesterday";
  if (conversation.updatedAt >= startOfToday - 7 * DAY_MS) return "Previous 7 days";
  return "Older";
}

function matches(conversation: Conversation, query: string): boolean {
  if (conversation.title.toLowerCase().includes(query)) return true;
  return conversation.messages.some(
    (m) =>
      (m.role === "user" || m.role === "assistant") &&
      visibleText(m.content).toLowerCase().includes(query),
  );
}

function useNotes(): [Note[], (id: number) => void] {
  const [notes, setNotes] = useState<Note[]>(loadNotes);
  useEffect(() => {
    const refresh = () => setNotes(loadNotes());
    window.addEventListener(NOTES_CHANGED_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(NOTES_CHANGED_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);
  const remove = (id: number) => saveNotes(loadNotes().filter((n) => n.id !== id));
  return [notes, remove];
}

function ConversationItem({
  conversation,
  active,
  onSelect,
  onDelete,
  onRename,
  onTogglePinned,
  onExport,
}: {
  conversation: Conversation;
  active: boolean;
} & Pick<SidebarProps, "onSelect" | "onDelete" | "onRename" | "onTogglePinned" | "onExport">) {
  const [isRenaming, setIsRenaming] = useState(false);
  const [draft, setDraft] = useState(conversation.title);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isRenaming) inputRef.current?.select();
  }, [isRenaming]);

  const commit = () => {
    setIsRenaming(false);
    if (draft.trim() && draft.trim() !== conversation.title) onRename(conversation.id, draft);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") commit();
    else if (event.key === "Escape") {
      event.stopPropagation();
      setIsRenaming(false);
    }
  };

  if (isRenaming) {
    return (
      <div className={`${styles.item} ${styles.itemActive}`}>
        <input
          ref={inputRef}
          className={styles.renameInput}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={handleKeyDown}
          aria-label="Chat title"
          maxLength={80}
        />
      </div>
    );
  }

  return (
    <div className={`${styles.item} ${active ? styles.itemActive : ""}`}>
      <button
        type="button"
        className={styles.itemButton}
        onClick={() => onSelect(conversation.id)}
        onDoubleClick={() => {
          setDraft(conversation.title);
          setIsRenaming(true);
        }}
        title={conversation.title}
      >
        {conversation.title}
      </button>
      <div className={styles.itemActions}>
        <button
          type="button"
          className={`${styles.itemAction} ${conversation.pinned ? styles.itemActionOn : ""}`}
          onClick={() => onTogglePinned(conversation.id)}
          aria-label={conversation.pinned ? "Unpin chat" : "Pin chat"}
          title={conversation.pinned ? "Unpin" : "Pin"}
        >
          <PinIcon />
        </button>
        <button
          type="button"
          className={styles.itemAction}
          onClick={() => {
            setDraft(conversation.title);
            setIsRenaming(true);
          }}
          aria-label="Rename chat"
          title="Rename"
        >
          <PencilIcon />
        </button>
        <button
          type="button"
          className={styles.itemAction}
          onClick={() => onExport(conversation.id)}
          aria-label="Export chat as Markdown"
          title="Export as Markdown"
        >
          <DownloadIcon />
        </button>
        <button
          type="button"
          className={`${styles.itemAction} ${styles.itemActionDanger}`}
          onClick={() => onDelete(conversation.id)}
          aria-label="Delete chat"
          title="Delete"
        >
          <TrashIcon />
        </button>
      </div>
    </div>
  );
}

export function Sidebar({
  open,
  onClose,
  conversations,
  activeId,
  onSelect,
  onNewChat,
  onDelete,
  onRename,
  onTogglePinned,
  onExport,
}: SidebarProps) {
  const [tab, setTab] = useState<"chats" | "notes">("chats");
  const [query, setQuery] = useState("");
  const [notes, removeNote] = useNotes();

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q ? conversations.filter((c) => matches(c, q)) : conversations;
    // Pinned first; within each bucket the list is already newest first
    const ordered = [...filtered.filter((c) => c.pinned), ...filtered.filter((c) => !c.pinned)];
    const result: Array<{ label: string; items: Conversation[] }> = [];
    for (const conversation of ordered) {
      const label = groupLabel(conversation);
      const last = result[result.length - 1];
      if (last?.label === label) last.items.push(conversation);
      else result.push({ label, items: [conversation] });
    }
    return result;
  }, [conversations, query]);

  return (
    <>
      <div
        className={`${styles.backdrop} ${open ? styles.backdropVisible : ""}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={`${styles.sidebar} ${open ? styles.sidebarOpen : ""}`}
        aria-label="Chats and notes"
        aria-hidden={!open}
        inert={!open}
      >
        <div className={styles.inner}>
          <div className={styles.top}>
            <button type="button" className={styles.newChatButton} onClick={onNewChat}>
              <NewChatIcon />
              New chat
              <kbd className={styles.kbd}>⇧⌘O</kbd>
            </button>
            <button
              type="button"
              className={styles.closeButton}
              onClick={onClose}
              aria-label="Close sidebar"
            >
              <CloseIcon />
            </button>
          </div>

          <div className={styles.tabs} role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "chats"}
              className={`${styles.tab} ${tab === "chats" ? styles.tabActive : ""}`}
              onClick={() => setTab("chats")}
            >
              Chats
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "notes"}
              className={`${styles.tab} ${tab === "notes" ? styles.tabActive : ""}`}
              onClick={() => setTab("notes")}
            >
              Notes
              {notes.length > 0 && <span className={styles.tabCount}>{notes.length}</span>}
            </button>
          </div>

          {tab === "chats" ? (
            <>
              {conversations.length > 0 && (
                <label className={styles.search}>
                  <SearchIcon />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search chats"
                    aria-label="Search chats"
                  />
                </label>
              )}
              <nav className={`${styles.list} custom-scrollbar`}>
                {conversations.length === 0 ? (
                  <p className={styles.empty}>Your chats will show up here.</p>
                ) : groups.length === 0 ? (
                  <p className={styles.empty}>No chats match “{query.trim()}”.</p>
                ) : (
                  groups.map((group) => (
                    <div key={group.label} className={styles.group}>
                      <div className={styles.groupLabel}>{group.label}</div>
                      {group.items.map((conversation) => (
                        <ConversationItem
                          key={conversation.id}
                          conversation={conversation}
                          active={conversation.id === activeId}
                          onSelect={onSelect}
                          onDelete={onDelete}
                          onRename={onRename}
                          onTogglePinned={onTogglePinned}
                          onExport={onExport}
                        />
                      ))}
                    </div>
                  ))
                )}
              </nav>
            </>
          ) : (
            <div className={`${styles.list} custom-scrollbar`}>
              {notes.length === 0 ? (
                <p className={styles.empty}>
                  Notes the model saves for you appear here. Try “Save a note: call the dentist”
                  with a tool-calling model.
                </p>
              ) : (
                notes
                  .slice()
                  .reverse()
                  .map((note) => (
                    <div key={note.id} className={styles.note}>
                      <p className={styles.noteText}>{note.text}</p>
                      <div className={styles.noteMeta}>
                        <span>
                          {new Date(note.createdAt).toLocaleDateString(undefined, {
                            month: "short",
                            day: "numeric",
                          })}
                        </span>
                        <button
                          type="button"
                          className={`${styles.itemAction} ${styles.itemActionDanger}`}
                          onClick={() => removeNote(note.id)}
                          aria-label="Delete note"
                          title="Delete note"
                        >
                          <TrashIcon />
                        </button>
                      </div>
                    </div>
                  ))
              )}
            </div>
          )}

          <div className={styles.footer}>
            <LockIcon />
            Stored on this device only
          </div>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;
