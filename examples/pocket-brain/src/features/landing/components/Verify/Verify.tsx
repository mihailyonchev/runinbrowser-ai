import { GITHUB_URL } from "../../data/links";
import { CheckIcon, CrossIcon } from "../icons";
import shared from "../../styles/shared.module.css";
import styles from "./Verify.module.css";

const CHECKS = [
  {
    title: "Watch the network",
    text: "Open your browser's developer tools, switch to the Network tab and send a message. Once the model has loaded, no request goes out.",
  },
  {
    title: "Pull the plug",
    text: "Load a model, turn off Wi-Fi, and keep chatting. A cloud service cannot do that.",
  },
  {
    title: "Read the code",
    text: "The app and the library behind it are open source under the MIT licence. Every line that touches your text is public.",
  },
];

const GOOD_FIT = [
  "Quick questions, explanations and brainstorming",
  "Drafting and rewriting short texts",
  "Sums, conversions, timers and notes, done with tools",
  "Anything you would rather not paste into a cloud service",
];

const NOT_YET = [
  "Long documents: small models hold a few pages of context",
  "Current events: there is no web access",
  "Hard reasoning or large coding tasks, where the biggest cloud models still lead",
];

export function Verify() {
  return (
    <div className={`${shared.section} ${shared.sectionAlt}`}>
      <div className={shared.container}>
        <div className={shared.header}>
          <span className={shared.eyebrow}>Don&apos;t take our word for it</span>
          <h2 className={shared.title}>Three ways to check the privacy claim yourself</h2>
          <p className={shared.lede}>
            Every AI product says it respects your privacy. This one lets you prove it in two
            minutes.
          </p>
        </div>

        <ol className={styles.checks}>
          {CHECKS.map((check, index) => (
            <li key={check.title} className={styles.check}>
              <span className={styles.index}>{String(index + 1).padStart(2, "0")}</span>
              <div>
                <h3 className={styles.checkTitle}>{check.title}</h3>
                <p className={styles.checkText}>{check.text}</p>
              </div>
            </li>
          ))}
        </ol>

        <p className={styles.fine}>
          The site counts anonymous page views so we know whether anyone visits. Your messages and
          the model&apos;s answers are never part of that.{" "}
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={shared.textLink}
          >
            See the source
          </a>
        </p>

        <div className={styles.fit}>
          <div className={styles.fitColumn}>
            <h3 className={styles.fitTitle}>What it is good at</h3>
            <ul className={styles.fitList}>
              {GOOD_FIT.map((item) => (
                <li key={item}>
                  <CheckIcon className={styles.yes} />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className={styles.fitColumn}>
            <h3 className={styles.fitTitle}>Where a cloud model is still the better choice</h3>
            <ul className={styles.fitList}>
              {NOT_YET.map((item) => (
                <li key={item}>
                  <CrossIcon className={styles.no} />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
