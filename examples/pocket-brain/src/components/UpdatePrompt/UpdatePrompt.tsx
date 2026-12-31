import {
  applyUpdate,
  dismissUpdate,
  offlineAppStore,
} from "../../features/shared/offline/offlineApp";
import styles from "./UpdatePrompt.module.css";

/** The saved app keeps running its old version until a reload, so offer one. */
export function UpdatePrompt() {
  const { hasUpdate } = offlineAppStore.use();
  if (!hasUpdate) return null;
  return (
    <div className={styles.prompt} role="status">
      <span className={styles.text}>A new version is ready.</span>
      <button type="button" className={styles.later} onClick={dismissUpdate}>
        Later
      </button>
      <button type="button" className={styles.reload} onClick={applyUpdate}>
        Reload
      </button>
    </div>
  );
}
