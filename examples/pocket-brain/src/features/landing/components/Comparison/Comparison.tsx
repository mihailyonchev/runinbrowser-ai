import { comparisonRows } from "../../data/comparisonData";
import { CheckIcon, CrossIcon } from "../icons";
import shared from "../../styles/shared.module.css";
import styles from "./Comparison.module.css";

function Cell({ label, text, good }: { label: string; text: string; good: boolean }) {
  return (
    <div className={`${styles.cell} ${good ? styles.good : styles.bad}`} role="cell">
      <span className={styles.cellLabel}>{label}</span>
      <span className={styles.mark}>{good ? <CheckIcon /> : <CrossIcon />}</span>
      <span>{text}</span>
    </div>
  );
}

export function Comparison() {
  return (
    <div className={shared.section}>
      <div className={shared.container}>
        <div className={`${shared.header} ${shared.headerCenter}`}>
          <span className={shared.eyebrow}>Compare</span>
          <h2 className={shared.title}>Browser AI vs cloud AI</h2>
          <p className={shared.lede}>
            An honest side-by-side. Cloud models are bigger; everything else is a trade you can now
            choose not to make.
          </p>
        </div>

        <div className={styles.table} role="table" aria-label="Pocket Brain compared to cloud AI">
          <div className={`${styles.row} ${styles.head}`} role="row">
            <div role="columnheader" />
            <div role="columnheader" className={styles.ours}>
              Pocket Brain
            </div>
            <div role="columnheader">Cloud AI</div>
          </div>
          {comparisonRows.map((row) => (
            <div key={row.criteria} className={styles.row} role="row">
              <div className={styles.criteria} role="rowheader">
                {row.criteria}
              </div>
              <Cell label="Pocket Brain" text={row.browser} good={row.advantage === "browser"} />
              <Cell label="Cloud AI" text={row.cloud} good={row.advantage === "cloud"} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
