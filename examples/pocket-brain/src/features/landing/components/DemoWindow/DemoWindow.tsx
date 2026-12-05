import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import {
  BulbIcon,
  CalculatorIcon,
  CheckIcon,
  ClockIcon,
  NoteIcon,
  PlusIcon,
  SendArrowIcon,
  WrenchIcon,
} from "../icons";
import styles from "./DemoWindow.module.css";

/**
 * A scripted, looping preview of the chat app. Nothing here talks to a model or the network:
 * it only replays a fixed exchange so visitors can see tool calling before downloading anything.
 */

interface DemoTool {
  icon: ReactNode;
  label: string;
  args: string;
}

interface DemoScene {
  prompt: string;
  tools: DemoTool[];
  answer: string;
}

interface ToolState extends DemoTool {
  done: boolean;
}

type DemoMessage =
  | { id: number; role: "user"; text: string }
  | { id: number; role: "assistant"; tools: ToolState[]; text: string; streaming: boolean };

interface DemoState {
  messages: DemoMessage[];
  composer: string;
}

function buildScenes(): DemoScene[] {
  const weekday = new Date().toLocaleDateString("en-US", { weekday: "long" });
  return [
    {
      prompt: "What's an 18% tip on a $64.50 dinner?",
      tools: [{ icon: <CalculatorIcon />, label: "Calculator", args: "64.50 * 18%" }],
      answer: "An 18% tip on a $64.50 dinner is $11.61, which brings the total to $76.11.",
    },
    {
      prompt: "Save a note: buy oat milk. And what day is it?",
      tools: [
        { icon: <NoteIcon />, label: "Save note", args: "buy oat milk" },
        { icon: <ClockIcon />, label: "Date & time", args: "" },
      ],
      answer: `Saved to your notes. Today is ${weekday}.`,
    },
  ];
}

function finalState(scenes: DemoScene[]): DemoState {
  const messages: DemoMessage[] = [];
  scenes.forEach((scene, index) => {
    messages.push({ id: index * 2, role: "user", text: scene.prompt });
    messages.push({
      id: index * 2 + 1,
      role: "assistant",
      tools: scene.tools.map((tool) => ({ ...tool, done: true })),
      text: scene.answer,
      streaming: false,
    });
  });
  return { messages, composer: "" };
}

const EMPTY: DemoState = { messages: [], composer: "" };

const HISTORY = ["Tip on a $64.50 dinner", "Packing list for Lisbon", "Explain WebGPU simply"];

export function DemoWindow() {
  const [scenes] = useState(buildScenes);
  const [reducedMotion] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [state, setState] = useState<DemoState>(() => (reducedMotion ? finalState(scenes) : EMPTY));

  useEffect(() => {
    if (reducedMotion) return undefined;

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const sleep = (ms: number) =>
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, ms);
      });

    /** Update the assistant message that is currently being built (always the last one). */
    const updateLast = (
      change: (message: Extract<DemoMessage, { role: "assistant" }>) => DemoMessage,
    ) => {
      setState((prev) => {
        const last = prev.messages[prev.messages.length - 1];
        if (last?.role !== "assistant") return prev;
        return { ...prev, messages: [...prev.messages.slice(0, -1), change(last)] };
      });
    };

    const run = async () => {
      let nextId = 0;
      while (!cancelled) {
        setState(EMPTY);
        await sleep(900);

        for (const scene of scenes) {
          // Type the prompt into the composer
          for (let i = 1; i <= scene.prompt.length; i++) {
            if (cancelled) return;
            setState((prev) => ({ ...prev, composer: scene.prompt.slice(0, i) }));
            await sleep(26 + (i % 5) * 7);
          }
          await sleep(450);
          if (cancelled) return;

          // Send it
          const userId = nextId++;
          const assistantId = nextId++;
          setState((prev) => ({
            composer: "",
            messages: [
              ...prev.messages,
              { id: userId, role: "user", text: scene.prompt },
              { id: assistantId, role: "assistant", tools: [], text: "", streaming: true },
            ],
          }));
          await sleep(800);

          // Tool calls run one after the other
          for (let t = 0; t < scene.tools.length; t++) {
            if (cancelled) return;
            const tool = scene.tools[t]!;
            updateLast((m) => ({ ...m, tools: [...m.tools, { ...tool, done: false }] }));
            await sleep(750);
            updateLast((m) => ({
              ...m,
              tools: m.tools.map((item, index) => (index === t ? { ...item, done: true } : item)),
            }));
            await sleep(350);
          }

          // Stream the answer word by word
          const words = scene.answer.split(" ");
          for (let w = 1; w <= words.length; w++) {
            if (cancelled) return;
            updateLast((m) => ({ ...m, text: words.slice(0, w).join(" ") }));
            await sleep(55);
          }
          updateLast((m) => ({ ...m, streaming: false }));
          await sleep(1900);
        }

        await sleep(2600);
      }
    };

    void run();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [scenes, reducedMotion]);

  return (
    <div
      className={styles.window}
      role="img"
      aria-label="Preview of Pocket Brain: the assistant uses a calculator tool to work out an 18% tip, then saves a note and checks the date."
    >
      <div className={styles.titlebar} aria-hidden="true">
        <span className={styles.dots}>
          <i />
          <i />
          <i />
        </span>
        <span className={styles.address}>
          <span className={styles.addressDot} />
          Running locally · WebGPU
        </span>
      </div>

      <div className={styles.body} aria-hidden="true">
        <aside className={styles.sidebar}>
          <div className={styles.newChat}>
            <PlusIcon />
            New chat
          </div>
          <div className={styles.groupLabel}>Today</div>
          {HISTORY.map((title, index) => (
            <div
              key={title}
              className={`${styles.historyItem} ${index === 0 ? styles.historyItemActive : ""}`}
            >
              {title}
            </div>
          ))}
          <div className={styles.sidebarFooter}>Stored on this device only</div>
        </aside>

        <div className={styles.main}>
          <div className={styles.messages}>
            {state.messages.length === 0 && (
              <div className={styles.empty}>
                <div className={styles.emptyTitle}>Ask me to do something</div>
                <div className={styles.emptyText}>Tools are on. Everything runs in this tab.</div>
              </div>
            )}
            {state.messages.map((message) =>
              message.role === "user" ? (
                <div key={message.id} className={styles.user}>
                  {message.text}
                </div>
              ) : (
                <div key={message.id} className={styles.assistant}>
                  {message.tools.map((tool) => (
                    <div key={tool.label} className={styles.tool}>
                      <span className={styles.toolIcon}>{tool.icon}</span>
                      <span className={styles.toolLabel}>{tool.label}</span>
                      {tool.args && <code className={styles.toolArgs}>{tool.args}</code>}
                      <span className={`${styles.toolStatus} ${tool.done ? styles.toolDone : ""}`}>
                        {tool.done ? (
                          <>
                            <CheckIcon /> Done
                          </>
                        ) : (
                          "Running"
                        )}
                      </span>
                    </div>
                  ))}
                  {message.text ? (
                    <p className={styles.answer}>
                      {message.text}
                      {message.streaming && <span className={styles.caret} />}
                    </p>
                  ) : (
                    message.streaming &&
                    message.tools.length === 0 && (
                      <div className={styles.typing}>
                        <span />
                        <span />
                        <span />
                      </div>
                    )
                  )}
                </div>
              ),
            )}
          </div>

          <div className={styles.composer}>
            <div className={styles.composerText}>
              {state.composer ? (
                <>
                  {state.composer}
                  <span className={styles.caret} />
                </>
              ) : (
                <span className={styles.placeholder}>Message Pocket Brain…</span>
              )}
            </div>
            <div className={styles.composerBar}>
              <span className={styles.modelChip}>
                BotPsy-0.8B
                <span className={styles.modelDot} />
              </span>
              <span className={`${styles.chip} ${styles.chipActive}`}>
                <WrenchIcon />
                Tools
              </span>
              <span className={styles.chip}>
                <BulbIcon />
                Think
              </span>
              <span className={`${styles.send} ${state.composer ? styles.sendActive : ""}`}>
                <SendArrowIcon />
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
