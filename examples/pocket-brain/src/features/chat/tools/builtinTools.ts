import type { ToolDefinition } from "runinbrowser-ai";
import { evaluateExpression } from "./calculator";
import { convertUnits } from "./units";
import { MAX_TIMER_SECONDS, formatRemaining, startTimer } from "../stores/timers";

/**
 * Tools the model can call. Everything runs locally in the browser tab: no tool makes a
 * network request, so chats stay private and keep working offline.
 */

const NOTES_STORAGE_KEY = "pocket-brain:notes:v1";
/** Fired on `window` whenever the notebook changes, so open views can refresh. */
export const NOTES_CHANGED_EVENT = "pocket-brain:notes-changed";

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

export function saveNotes(notes: Note[]) {
  localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(notes));
  window.dispatchEvent(new Event(NOTES_CHANGED_EVENT));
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
    name: "convert_units",
    label: "Unit converter",
    icon: "📐",
    description:
      "Convert a quantity from one unit to another. Covers length, mass, volume, temperature, speed, time, area and data sizes. Use this instead of converting in your head.",
    parameters: {
      type: "object",
      properties: {
        value: { type: "number", description: "The amount to convert" },
        from: { type: "string", description: 'Unit to convert from, e.g. "km", "lb", "F"' },
        to: { type: "string", description: 'Unit to convert to, e.g. "mi", "kg", "C"' },
      },
      required: ["value", "from", "to"],
    },
    execute: (args) => {
      const value = Number(args.value);
      const from = String(args.from ?? "");
      const to = String(args.to ?? "");
      return { value, from, to, result: convertUnits(value, from, to) };
    },
  },
  {
    name: "count_letters",
    label: "Letter counter",
    icon: "🔤",
    description:
      "Count how many times a letter appears in a word or sentence. Always use this instead of counting letters yourself.",
    parameters: {
      type: "object",
      properties: {
        text: { type: "string", description: "The word or sentence to search" },
        letter: { type: "string", description: "The single letter to count" },
      },
      required: ["text", "letter"],
    },
    execute: (args) => {
      const text = String(args.text ?? "");
      const letter = String(args.letter ?? "").trim();
      if (!text) throw new Error("text is empty");
      if (!letter) throw new Error("letter is empty");
      // Case-insensitive, and by whole characters so emoji and accents are not split
      const haystack = [...text.toLowerCase()];
      const needle = [...letter.toLowerCase()];
      const positions: number[] = [];
      for (let i = 0; i + needle.length <= haystack.length; i++) {
        if (needle.every((char, offset) => haystack[i + offset] === char)) positions.push(i + 1);
      }
      return { text, letter, count: positions.length, positions, length: haystack.length };
    },
  },
  {
    name: "set_timer",
    label: "Timer",
    icon: "⏱️",
    description:
      "Start a countdown timer on the user's device. It shows above the message box and alerts the user when it ends. Use this when the user asks for a timer or to be reminded in a number of seconds or minutes.",
    parameters: {
      type: "object",
      properties: {
        seconds: {
          type: "number",
          description: "Length of the timer in seconds. 5 minutes is 300.",
        },
        label: { type: "string", description: 'What the timer is for, e.g. "tea"' },
      },
      required: ["seconds"],
    },
    execute: (args) => {
      const seconds = Number(args.seconds);
      if (!Number.isFinite(seconds) || seconds <= 0) {
        throw new Error("seconds must be a positive number");
      }
      if (seconds > MAX_TIMER_SECONDS) throw new Error("Timers can run for at most 24 hours");
      const label = String(args.label ?? "").trim() || "Timer";
      const timer = startTimer(seconds, label);
      return {
        started: true,
        label,
        duration: formatRemaining(timer.durationMs),
        ends_at: new Date(timer.endsAt).toLocaleTimeString("en-GB"),
      };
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

export interface Suggestion {
  icon: string;
  title: string;
  prompt: string;
  /** Drawn with a subtle highlight. A joke is a quick way to get a feel for a model. */
  featured?: boolean;
}

export const TOOL_SUGGESTIONS: Suggestion[] = [
  {
    icon: "😄",
    title: "Tell me a joke",
    prompt: "Tell me a joke",
    featured: true,
  },
  { icon: "🧮", title: "Do the math", prompt: "What's an 18% tip on a $64.50 dinner?" },
  {
    icon: "📝",
    title: "Remember something",
    prompt: "Save a note: buy oat milk and call the dentist",
  },
  { icon: "🔤", title: "Count the R's", prompt: "How many r's are in strawberry?" },
];

/** Shown once a file is attached. */
export const DOCUMENT_SUGGESTIONS: Suggestion[] = [
  { icon: "📋", title: "Summarize it", prompt: "Summarize this document in a few bullet points" },
  { icon: "📅", title: "Find the dates", prompt: "Which dates and deadlines are mentioned?" },
  { icon: "💰", title: "Find the costs", prompt: "Which costs and fees are mentioned?" },
  { icon: "🔎", title: "Spot the catch", prompt: "What should I watch out for in this document?" },
];

export const CHAT_SUGGESTIONS: Suggestion[] = [
  {
    icon: "😄",
    title: "Tell me a joke",
    prompt: "Tell me a joke",
    featured: true,
  },
  {
    icon: "💡",
    title: "Explain a concept",
    prompt: "Explain how WebGPU lets a browser run AI models, in 3 sentences",
  },
  {
    icon: "✍️",
    title: "Draft something",
    prompt: "Write a short, friendly out-of-office email for next week",
  },
  {
    icon: "🧑‍💻",
    title: "Write code",
    prompt: "Write a JavaScript function that debounces another function, with a short explanation",
  },
];
