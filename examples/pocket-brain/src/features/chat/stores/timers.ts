import { createStore } from "./createStore";
import { showToast } from "./toasts";

/** Timers started by the `set_timer` tool. They live in the tab: closing it cancels them. */
export interface Timer {
  id: number;
  label: string;
  endsAt: number;
  durationMs: number;
}

export const MAX_TIMER_SECONDS = 24 * 60 * 60;
let nextId = 1;
const handles = new Map<number, number>();

export const timerStore = createStore<Timer[]>([]);

/** Two short beeps. Audio is best-effort: browsers may block it without a recent user gesture. */
function chime() {
  try {
    const ctx = new AudioContext();
    [0, 0.22].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + offset);
      gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + offset + 0.18);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + offset);
      osc.stop(ctx.currentTime + offset + 0.2);
    });
    window.setTimeout(() => void ctx.close(), 800);
  } catch {
    // No audio available
  }
}

export function startTimer(seconds: number, label: string): Timer {
  const durationMs = Math.round(seconds * 1000);
  const timer: Timer = { id: nextId++, label, endsAt: Date.now() + durationMs, durationMs };
  timerStore.set((timers) => [...timers, timer]);
  handles.set(
    timer.id,
    window.setTimeout(() => {
      handles.delete(timer.id);
      timerStore.set((timers) => timers.filter((t) => t.id !== timer.id));
      showToast(`Timer done: ${label}`, "success");
      chime();
    }, durationMs),
  );
  return timer;
}

export function cancelTimer(id: number) {
  const handle = handles.get(id);
  if (handle !== undefined) window.clearTimeout(handle);
  handles.delete(id);
  timerStore.set((timers) => timers.filter((t) => t.id !== id));
}

export function formatRemaining(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}
