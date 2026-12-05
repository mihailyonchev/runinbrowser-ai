import type { Conversation } from "../../hooks/useConversations";
import { CloseIcon, PlusIcon, TrashIcon } from "~assets/icons";
import styles from "./Sidebar.module.css";

export interface SidebarProps {
  open: boolean;
  onClose: () => void;
  conversations: Conversation[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onNewChat: () => void;
  onDelete: (id: string) => void;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function groupLabel(timestamp: number): string {
  const startOfToday = new Date().setHours(0, 0, 0, 0);
  if (timestamp >= startOfToday) return "Today";
  if (timestamp >= startOfToday - DAY_MS) return "Yesterday";
  if (timestamp >= startOfToday - 7 * DAY_MS) return "Previous 7 days";
  return "Older";
}

export function Sidebar({
  open,
  onClose,
  conversations,
  activeId,
  onSelect,
  onNewChat,
  onDelete,
}: SidebarProps) {
  // Conversations arrive newest first, so consecutive items share a group label
  const groups: Array<{ label: string; items: Conversation[] }> = [];
  for (const conversation of conversations) {
    const label = groupLabel(conversation.updatedAt);
    const last = groups[groups.length - 1];
    if (last?.label === label) last.items.push(conversation);
    else groups.push({ label, items: [conversation] });
  }

  return (
    <>
      <div
        className={`${styles.backdrop} ${open ? styles.backdropVisible : ""}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={`${styles.sidebar} ${open ? styles.sidebarOpen : ""}`}
        aria-label="Chat history"
        aria-hidden={!open}
        inert={!open}
      >
        <div className={styles.top}>
          <button type="button" className={styles.newChatButton} onClick={onNewChat}>
            <PlusIcon />
            New chat
          </button>
          <button
            type="button"
            className={styles.closeButton}
            onClick={onClose}
            aria-label="Close chat history"
          >
            <CloseIcon />
          </button>
        </div>

        <nav className={`${styles.list} custom-scrollbar`}>
          {conversations.length === 0 ? (
            <p className={styles.empty}>
              Your chats will show up here. They are stored only in this browser.
            </p>
          ) : (
            groups.map((group) => (
              <div key={group.label} className={styles.group}>
                <div className={styles.groupLabel}>{group.label}</div>
                {group.items.map((conversation) => (
                  <div
                    key={conversation.id}
                    className={`${styles.item} ${conversation.id === activeId ? styles.itemActive : ""}`}
                  >
                    <button
                      type="button"
                      className={styles.itemButton}
                      onClick={() => onSelect(conversation.id)}
                      title={conversation.title}
                    >
                      {conversation.title}
                    </button>
                    <button
                      type="button"
                      className={styles.deleteButton}
                      onClick={() => onDelete(conversation.id)}
                      aria-label={`Delete chat: ${conversation.title}`}
                      title="Delete chat"
                    >
                      <TrashIcon />
                    </button>
                  </div>
                ))}
              </div>
            ))
          )}
        </nav>

        <div className={styles.footer}>🔒 Stored on this device only</div>
      </aside>
    </>
  );
}

export default Sidebar;
