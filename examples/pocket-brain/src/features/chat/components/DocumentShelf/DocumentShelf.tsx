import type { StoredDocument } from "../../documents/types";
import { CloseIcon, NoteIcon, SpinnerIcon } from "~assets/icons";
import styles from "./DocumentShelf.module.css";

/** Offered when the selected model is too small to answer from a document. */
export interface ModelUpgrade {
  currentName: string;
  suggestedName: string;
  /** E.g. "about 450 MB, once", or "already on this device". */
  cost: string;
  onSwitch: () => void;
}

export interface DocumentShelfProps {
  documents: StoredDocument[];
  reading: { id: string; name: string }[];
  onRemove: (id: string) => void;
  upgrade: ModelUpgrade | null;
  toolsPaused: boolean;
  disabled: boolean;
}

/** The files attached to this chat, shown inside the composer. */
export function DocumentShelf({
  documents,
  reading,
  onRemove,
  upgrade,
  toolsPaused,
  disabled,
}: DocumentShelfProps) {
  if (documents.length === 0 && reading.length === 0) return null;
  return (
    <div className={styles.shelf}>
      <ul className={styles.list} aria-label="Attached files">
        {documents.map((doc) => (
          <li key={doc.id} className={styles.document}>
            <NoteIcon className={styles.icon} />
            <span className={styles.name} title={doc.name}>
              {doc.name}
            </span>
            {doc.pages !== undefined && (
              <span className={styles.pages}>
                {doc.pages} {doc.pages === 1 ? "page" : "pages"}
              </span>
            )}
            <button
              type="button"
              className={styles.remove}
              onClick={() => onRemove(doc.id)}
              disabled={disabled}
              aria-label={`Remove ${doc.name}`}
              title="Remove from this chat"
            >
              <CloseIcon />
            </button>
          </li>
        ))}
        {reading.map((entry) => (
          <li key={entry.id} className={`${styles.document} ${styles.reading}`}>
            <SpinnerIcon className={styles.spinner} />
            <span className={styles.name}>{entry.name}</span>
            <span className={styles.pages}>Reading…</span>
          </li>
        ))}
      </ul>
      {toolsPaused && <p className={styles.note}>Tools are paused while a file is attached.</p>}
      {upgrade && (
        <div className={styles.upgrade}>
          <span>{upgrade.currentName} is too small to read documents well.</span>
          <button
            type="button"
            className={styles.upgradeButton}
            onClick={upgrade.onSwitch}
            disabled={disabled}
          >
            Use {upgrade.suggestedName}
          </button>
          <span className={styles.cost}>{upgrade.cost}</span>
        </div>
      )}
    </div>
  );
}
