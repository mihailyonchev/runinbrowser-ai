import shared from "../../styles/shared.module.css";
import styles from "./Process.module.css";

const STEPS = [
  {
    title: "Load on device",
    text: "The model streams into your browser once and is cached locally.",
  },
  {
    title: "Process your prompt",
    text: "Your words are tokenized and prepared entirely in the tab.",
  },
  {
    title: "Generate tokens",
    text: "WebGPU runs the model in real time. Tool calls run as plain JavaScript beside it.",
  },
  {
    title: "Answer privately",
    text: "The reply renders as it streams. Nothing leaves your device.",
  },
];

const ROADMAP = [
  {
    stage: "Today",
    title: "Chat and tools in your browser",
    text: "On-device chat with real-time streaming, saved conversations, reasoning models, and tool calling with QVAC BotPsy and Qwen 3.5.",
    active: true,
  },
  {
    stage: "Next",
    title: "Vision, more tools and engines",
    text: "Image understanding with small vision models such as QVAC VisionPsy2, more built-in tools, and additional inference engines such as transformers.js.",
    active: false,
  },
  {
    stage: "Later",
    title: "A browser AI ecosystem",
    text: "We are exploring where this goes. Pocket Brain could be a first step towards browser AI that is free, open source and privacy-first.",
    active: false,
  },
];

export function Process() {
  return (
    <div id="how-it-works" className={`${shared.section} ${shared.sectionAlt}`}>
      <div className={shared.container}>
        <div className={shared.header}>
          <span className={shared.eyebrow}>How it works</span>
          <h2 className={shared.title}>Four steps, all of them on your machine</h2>
        </div>

        <ol className={styles.steps}>
          {STEPS.map((step, index) => (
            <li key={step.title} className={styles.step}>
              <span className={styles.number}>{String(index + 1).padStart(2, "0")}</span>
              <h3 className={styles.stepTitle}>{step.title}</h3>
              <p className={styles.stepText}>{step.text}</p>
            </li>
          ))}
        </ol>

        <div className={styles.roadmapHeader}>
          <h3 className={styles.roadmapTitle}>Where it is heading</h3>
          <p className={styles.roadmapNote}>A tentative roadmap, shaped by what people ask for.</p>
        </div>

        <ol className={styles.roadmap}>
          {ROADMAP.map((item) => (
            <li
              key={item.stage}
              className={`${styles.roadmapItem} ${item.active ? styles.roadmapActive : ""}`}
            >
              <span className={styles.stage}>
                <span className={styles.stageDot} />
                {item.stage}
              </span>
              <h4 className={styles.itemTitle}>{item.title}</h4>
              <p className={styles.itemText}>{item.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
