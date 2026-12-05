import { createStore } from "./createStore";

export interface Toast {
  id: number;
  message: string;
  tone: "info" | "success";
}

const TOAST_DURATION_MS = 3200;
let nextId = 1;

export const toastStore = createStore<Toast[]>([]);

export function showToast(message: string, tone: Toast["tone"] = "info") {
  const id = nextId++;
  toastStore.set((toasts) => [...toasts.slice(-2), { id, message, tone }]);
  window.setTimeout(() => dismissToast(id), TOAST_DURATION_MS);
}

export function dismissToast(id: number) {
  toastStore.set((toasts) => toasts.filter((t) => t.id !== id));
}
