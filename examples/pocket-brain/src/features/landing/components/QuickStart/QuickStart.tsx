import { Link } from "react-router-dom";
import { RoutePath } from "~config/routes";
import { ArrowRightIcon } from "../icons";
import shared from "../../styles/shared.module.css";
import styles from "./QuickStart.module.css";

const STEPS = [
  {
    title: "Open the app",
    text: "It is a web page. There is no installer, no account and no API key.",
    time: "5 seconds",
  },
  {
    title: "Send your first message",
    text: "The model downloads once and is saved on your device. Small ones are a few hundred megabytes.",
    time: "about a minute, once",
  },
  {
    title: "Keep it",
    text: "Next time it loads from your device. Close the laptop lid, board the plane, carry on.",
    time: "from then on",
  },
];

export function QuickStart() {
  return (
    <div className={shared.section}>
      <div className={shared.container}>
        <div className={`${shared.header} ${shared.headerCenter}`}>
          <span className={shared.eyebrow}>Get started</span>
          <h2 className={shared.title}>From this page to your first answer in about a minute</h2>
        </div>

        <ol className={styles.steps}>
          {STEPS.map((step, index) => (
            <li key={step.title} className={styles.step}>
              <span className={styles.number}>{index + 1}</span>
              <h3 className={styles.stepTitle}>{step.title}</h3>
              <p className={styles.stepText}>{step.text}</p>
              <span className={styles.time}>{step.time}</span>
            </li>
          ))}
        </ol>

        <div className={styles.cta}>
          <Link to={RoutePath.CHAT} className={`${shared.btn} ${shared.btnPrimary}`}>
            Open Pocket Brain
            <ArrowRightIcon />
          </Link>
          <span className={styles.note}>Needs a browser with WebGPU: Chrome, Edge or Safari.</span>
        </div>
      </div>
    </div>
  );
}
