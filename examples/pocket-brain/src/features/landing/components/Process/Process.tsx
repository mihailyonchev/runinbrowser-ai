import shared from "../../styles/shared.module.css";
import styles from "./Process.module.css";

const ROADMAP = [
  {
    stage: "Today",
    title: "Chat, documents and tools in your browser",
    text: "On-device chat with real-time streaming, private questions about your PDFs and text files, saved conversations, reasoning models, and tool calling with QVAC BotPsy and Qwen 3.5.",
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
    <div id="roadmap" className={`${shared.section} ${shared.sectionAlt}`}>
      <div className={shared.container}>
        <div className={shared.header}>
          <span className={shared.eyebrow}>Roadmap</span>
          <h2 className={shared.title}>Where it is heading</h2>
          <p className={shared.lede}>A tentative roadmap, shaped by what people ask for.</p>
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
              <h3 className={styles.itemTitle}>{item.title}</h3>
              <p className={styles.itemText}>{item.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
