import { Link } from "react-router-dom";
import { RoutePath } from "~config/routes";
import { GitHubIcon } from "~assets/icons";
import { GITHUB_URL } from "../../data/links";
import { DemoWindow } from "../DemoWindow/DemoWindow";
import { ArrowRightIcon } from "../icons";
import shared from "../../styles/shared.module.css";
import styles from "./Hero.module.css";

export function Hero() {
  return (
    <div id="top" className={styles.hero}>
      <div className={styles.glow} aria-hidden="true" />
      <div className={`${shared.container} ${styles.inner}`}>
        <a href="#tools" className={styles.badge}>
          <span className={styles.badgeTag}>New</span>
          Tool calling with QVAC BotPsy
          <ArrowRightIcon />
        </a>

        <h1 className={styles.title}>
          Run AI in your browser.
          <br />
          <span className={styles.titleGradient}>Even at 30,000 feet.</span>
        </h1>

        <p className={styles.description}>
          Pocket Brain downloads an open model once, then runs it on your own GPU. Chat, let it use
          tools, and keep every conversation on your device. No account, no server, no connection
          needed.
        </p>

        <div className={styles.buttons}>
          <Link to={RoutePath.CHAT} className={`${shared.btn} ${shared.btnPrimary}`}>
            Launch Pocket Brain
            <ArrowRightIcon />
          </Link>
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={`${shared.btn} ${shared.btnSecondary}`}
          >
            <GitHubIcon />
            View on GitHub
          </a>
        </div>

        <p className={styles.poweredBy}>
          Free and open source. Powered by{" "}
          <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer">
            runinbrowser-ai
          </a>
          .
        </p>

        <div className={styles.demo}>
          <DemoWindow />
        </div>
      </div>
    </div>
  );
}
