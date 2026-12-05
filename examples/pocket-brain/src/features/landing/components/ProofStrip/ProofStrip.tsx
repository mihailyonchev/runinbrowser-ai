import shared from "../../styles/shared.module.css";
import styles from "./ProofStrip.module.css";

const STATS = [
  { value: "~70", label: "open models to choose from" },
  { value: "0", label: "servers between you and the model" },
  { value: "~30 tok/s", label: "BotPsy-0.8B, measured on an M2 Pro Mac" },
  { value: "Offline", label: "once the model is downloaded" },
];

export function ProofStrip() {
  return (
    <div className={styles.strip}>
      <dl className={`${shared.container} ${styles.grid}`}>
        {STATS.map((stat) => (
          <div key={stat.label} className={styles.stat}>
            <dt className={styles.label}>{stat.label}</dt>
            <dd className={styles.value}>{stat.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
