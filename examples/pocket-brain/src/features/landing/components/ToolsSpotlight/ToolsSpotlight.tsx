import { CalculatorIcon, ClockIcon, DeviceIcon, NoteIcon, RulerIcon, TimerIcon } from "../icons";
import shared from "../../styles/shared.module.css";
import styles from "./ToolsSpotlight.module.css";

const TOOLS = [
  {
    icon: <CalculatorIcon />,
    name: "Calculator",
    example: "What's an 18% tip on a $64.50 dinner?",
  },
  { icon: <ClockIcon />, name: "Date & time", example: "What day of the week is it today?" },
  { icon: <NoteIcon />, name: "Notes", example: "Save a note: call the dentist on Monday" },
  { icon: <DeviceIcon />, name: "Device status", example: "How much battery do I have left?" },
  { icon: <RulerIcon />, name: "Unit converter", example: "How many kilometres is 26.2 miles?" },
  { icon: <TimerIcon />, name: "Timer", example: "Set a timer for 10 minutes" },
];

const FACTS = [
  { label: "Made by", value: "Tether AI Research (QVAC)" },
  { label: "Based on", value: "Qwen3.5-0.8B" },
  { label: "Download", value: "about 424 MB, once" },
  { label: "Licence", value: "Apache 2.0" },
];

export function ToolsSpotlight() {
  return (
    <div id="tools" className={`${shared.section} ${shared.sectionAlt}`}>
      <div className={`${shared.container} ${styles.layout}`}>
        <div className={styles.intro}>
          <span className={shared.eyebrow}>Tool calling</span>
          <h2 className={shared.title}>Meet BotPsy, a small model trained to use tools</h2>
          <p className={shared.lede}>
            QVAC BotPsy-0.8B is a fine-tune of Qwen3.5-0.8B built for tool calling. It is small
            enough for a recent phone, and it knows when to reach for a tool instead of making up a
            number.
          </p>

          <dl className={styles.facts}>
            {FACTS.map((fact) => (
              <div key={fact.label} className={styles.fact}>
                <dt>{fact.label}</dt>
                <dd>{fact.value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className={styles.panel}>
          <div className={styles.panelHeader}>
            <span>Built-in tools</span>
            <span className={styles.panelNote}>runs in your tab</span>
          </div>
          <ul className={styles.tools}>
            {TOOLS.map((tool) => (
              <li key={tool.name} className={styles.tool}>
                <span className={styles.toolIcon}>{tool.icon}</span>
                <span className={styles.toolBody}>
                  <span className={styles.toolName}>{tool.name}</span>
                  <span className={styles.toolExample}>“{tool.example}”</span>
                </span>
              </li>
            ))}
          </ul>
          <p className={styles.panelFooter}>
            Every tool is plain JavaScript in your tab. No network requests.
          </p>
        </div>
      </div>
    </div>
  );
}
