import { useEffect, useState } from "react";
import { CloseIcon, TimerIcon } from "~assets/icons";
import { cancelTimer, formatRemaining, timerStore } from "../../stores/timers";
import styles from "./TimerBar.module.css";

/** Countdown chips for timers started by the `set_timer` tool. */
export function TimerBar() {
  const timers = timerStore.use();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (timers.length === 0) return;
    const interval = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(interval);
  }, [timers.length]);

  if (timers.length === 0) return null;

  return (
    <div className={styles.bar} role="status">
      {timers.map((timer) => {
        const remaining = Math.max(0, timer.endsAt - now);
        const progress = 1 - remaining / timer.durationMs;
        return (
          <div key={timer.id} className={styles.timer}>
            <span
              className={styles.fill}
              style={{ transform: `scaleX(${Math.min(1, Math.max(0, progress))})` }}
            />
            <TimerIcon />
            <span className={styles.label}>{timer.label}</span>
            <span className={styles.time}>{formatRemaining(remaining)}</span>
            <button
              type="button"
              className={styles.cancel}
              onClick={() => cancelTimer(timer.id)}
              aria-label={`Cancel timer: ${timer.label}`}
              title="Cancel timer"
            >
              <CloseIcon />
            </button>
          </div>
        );
      })}
    </div>
  );
}

export default TimerBar;
