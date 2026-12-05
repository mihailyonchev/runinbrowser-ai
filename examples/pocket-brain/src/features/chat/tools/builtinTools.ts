import type { ToolDefinition } from "runinbrowser-ai";
import { evaluateExpression } from "./calculator";

/**
 * Tools the model can call. Everything runs locally in the browser tab: no tool makes a
 * network request, so chats stay private and keep working offline.
 */

const NOTES_STORAGE_KEY = "pocket-brain:notes:v1";

export interface Note {
  id: number;
  text: string;
  createdAt: string;
}

export function loadNotes(): Note[] {
  try {
    const raw = localStorage.getItem(NOTES_STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as Note[]) : [];
  } catch {
    return [];
  }
}

function saveNotes(notes: Note[]) {
  localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(notes));
}

interface BatteryManagerLike {
  level: number;
  charging: boolean;
}

export interface BuiltinTool extends ToolDefinition {
  /** Short label for the UI. */
  label: string;
  icon: string;
}

export const builtinTools: BuiltinTool[] = [
  {
    name: "calculate",
    label: "Calculator",
    icon: "🧮",
    description:
      'Evaluate a math expression and return the exact numeric result. Use this for any arithmetic instead of computing in your head. Supports + - * / ^, parentheses, and functions such as sqrt, round, min, max, sin, cos, log, ln. Write a percentage with its % sign: 18% of 64.50 is "64.50 * 18%".',
    parameters: {
      type: "object",
      properties: {
        expression: {
          type: "string",
          description: 'The expression to evaluate, e.g. "250 * 15%" or "sqrt(2) * (3 + 4)"',
        },
      },
      required: ["expression"],
    },
    execute: (args) => {
      const expression = String(args.expression ?? "");
      return { expression, result: evaluateExpression(expression) };
    },
  },
  {
    name: "get_current_datetime",
    label: "Date & time",
    icon: "🕒",
    description:
      "Get the current local date, time, weekday and time zone of the user's device. Use this whenever the answer depends on today's date or the current time.",
    parameters: { type: "object", properties: {} },
    execute: () => {
      const now = new Date();
      return {
        date: now.toLocaleDateString("en-CA"),
        time: now.toLocaleTimeString("en-GB"),
        weekday: now.toLocaleDateString("en-US", { weekday: "long" }),
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        iso: now.toISOString(),
      };
    },
  },
  {
    name: "save_note",
    label: "Save note",
    icon: "📝",
    description:
      "Save a short note to the user's private notebook, stored only on this device. Use this when the user asks you to remember, note down or save something.",
    parameters: {
      type: "object",
      properties: {
        text: { type: "string", description: "The note to save" },
      },
      required: ["text"],
    },
    execute: (args) => {
      const text = String(args.text ?? "").trim();
      if (!text) throw new Error("The note text is empty");
      const notes = loadNotes();
      const note: Note = {
        id: notes.reduce((max, n) => Math.max(max, n.id), 0) + 1,
        text,
        createdAt: new Date().toISOString(),
      };
      saveNotes([...notes, note]);
      return { saved: true, id: note.id, total_notes: notes.length + 1 };
    },
  },
  {
    name: "list_notes",
    label: "Read notes",
    icon: "📒",
    description:
      "List the notes saved in the user's private notebook. Use this when the user asks what they saved, or asks about something they told you to remember earlier.",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Optional text to filter notes by. Leave out to list all notes.",
        },
      },
    },
    execute: (args) => {
      const query = String(args.query ?? "")
        .trim()
        .toLowerCase();
      const notes = loadNotes().filter((n) => !query || n.text.toLowerCase().includes(query));
      return {
        count: notes.length,
        notes: notes.map((n) => ({ id: n.id, text: n.text, saved_on: n.createdAt.slice(0, 10) })),
      };
    },
  },
  {
    name: "delete_note",
    label: "Delete note",
    icon: "🗑️",
    description:
      "Delete one note from the user's notebook by its id. Call list_notes first to find the id.",
    parameters: {
      type: "object",
      properties: {
        id: { type: "integer", description: "The id of the note to delete" },
      },
      required: ["id"],
    },
    execute: (args) => {
      const id = Number(args.id);
      const notes = loadNotes();
      if (!notes.some((n) => n.id === id)) throw new Error(`No note with id ${String(args.id)}`);
      saveNotes(notes.filter((n) => n.id !== id));
      return { deleted: true, id, total_notes: notes.length - 1 };
    },
  },
  {
    name: "get_device_status",
    label: "Device status",
    icon: "📱",
    description:
      "Get the status of the user's device: whether it is online, battery level, language, platform and screen size.",
    parameters: { type: "object", properties: {} },
    execute: async () => {
      const nav = navigator as Navigator & {
        getBattery?: () => Promise<BatteryManagerLike>;
        deviceMemory?: number;
      };
      let battery: { level_percent: number; charging: boolean } | "unavailable" = "unavailable";
      try {
        const manager = await nav.getBattery?.();
        if (manager) {
          battery = { level_percent: Math.round(manager.level * 100), charging: manager.charging };
        }
      } catch {
        // Battery API is not available in every browser
      }
      return {
        online: nav.onLine,
        battery,
        language: nav.language,
        platform: nav.platform,
        cpu_cores: nav.hardwareConcurrency,
        ...(nav.deviceMemory !== undefined && { memory_gb: nav.deviceMemory }),
        screen: `${window.screen.width}x${window.screen.height}`,
      };
    },
  },
];

export const TOOL_SUGGESTIONS = [
  "What's an 18% tip on a $64.50 dinner?",
  "Save a note: buy oat milk and call the dentist",
  "What day of the week is it today?",
  "How much battery do I have left?",
];
