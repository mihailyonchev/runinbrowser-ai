import { dismissToast, toastStore } from "../../stores/toasts";
import styles from "./Toaster.module.css";

export function Toaster() {
  const toasts = toastStore.use();
  return (
    <div className={styles.toaster} role="status" aria-live="polite">
      {toasts.map((toast) => (
        <button
          key={toast.id}
          type="button"
          className={`${styles.toast} ${toast.tone === "success" ? styles.success : ""}`}
          onClick={() => dismissToast(toast.id)}
        >
          {toast.message}
        </button>
      ))}
    </div>
  );
}

export default Toaster;
