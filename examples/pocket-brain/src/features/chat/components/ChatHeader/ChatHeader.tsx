import { useNavigate } from "react-router-dom";
import { useIsOnline } from "../../../shared/hooks/useIsOnline";
import styles from "./ChatHeader.module.css";
import { HelpCircleIcon, NewChatIcon, SearchIcon, SettingsIcon, SidebarIcon } from "~assets/icons";

export type ModelStatus = "ready" | "loading" | "idle";

export interface ChatHeaderProps {
  modelName: string;
  modelStatus: ModelStatus;
  /** 0 to 1 while loading, when known. */
  loadProgress?: number | null | undefined;
  /** Whether the weights are already on this device. */
  modelCached: boolean;
  /** Whether the app itself is saved on this device, so it opens without a connection. */
  appSaved: boolean;
  onSettingsClick: () => void;
  onSupportClick: () => void;
  onFAQClick: () => void;
  onMenuClick: () => void;
  onNewChatClick: () => void;
  onPaletteClick: () => void;
}

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

export function ChatHeader({
  modelName,
  modelStatus,
  loadProgress,
  modelCached,
  appSaved,
  onSettingsClick,
  onSupportClick,
  onFAQClick,
  onMenuClick,
  onNewChatClick,
  onPaletteClick,
}: ChatHeaderProps) {
  const navigate = useNavigate();
  const isOnline = useIsOnline();
  const worksOffline = appSaved && modelCached;
  const statusText =
    modelStatus === "ready"
      ? worksOffline
        ? "Ready, works offline"
        : "Ready"
      : modelStatus === "loading"
        ? loadProgress != null
          ? `Loading ${Math.round(loadProgress * 100)}%`
          : "Loading"
        : modelCached
          ? worksOffline
            ? "Works offline"
            : "On device"
          : isOnline
            ? "Downloads on first message"
            : "Needs a connection to download";

  return (
    <header className={styles.header}>
      <div className={styles.left}>
        <button
          type="button"
          className={styles.iconButton}
          aria-label="Toggle sidebar"
          title={`Toggle sidebar (${isMac ? "⌘" : "Ctrl+"}B)`}
          onClick={onMenuClick}
        >
          <SidebarIcon />
        </button>
        <button
          type="button"
          className={`${styles.iconButton} ${styles.mobileOnly}`}
          aria-label="New chat"
          onClick={onNewChatClick}
        >
          <NewChatIcon />
        </button>
        <button type="button" className={styles.brand} onClick={() => navigate("/")}>
          Pocket Brain
        </button>
        <div
          className={styles.status}
          data-status={modelStatus}
          title={`${modelName}: ${statusText}`}
        >
          <span className={styles.statusDot} />
          <span className={styles.statusModel}>{modelName}</span>
          <span className={styles.statusText}>{statusText}</span>
        </div>
      </div>

      <div className={styles.right}>
        <button
          type="button"
          className={styles.paletteButton}
          onClick={onPaletteClick}
          aria-label="Open command palette"
        >
          <SearchIcon />
          <span className={styles.paletteLabel}>Search or run a command</span>
          <kbd>{isMac ? "⌘K" : "Ctrl K"}</kbd>
        </button>
        <button type="button" className={styles.supportButton} onClick={onSupportClick}>
          Support
        </button>
        <button type="button" className={styles.iconButton} aria-label="FAQ" onClick={onFAQClick}>
          <HelpCircleIcon />
        </button>
        <button
          type="button"
          className={styles.iconButton}
          aria-label="Settings"
          onClick={onSettingsClick}
        >
          <SettingsIcon />
        </button>
      </div>
    </header>
  );
}

export default ChatHeader;
