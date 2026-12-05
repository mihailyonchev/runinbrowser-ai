import { Link } from "react-router-dom";
import { RoutePath } from "~config/routes";
import { GitHubIcon } from "~assets/icons";
import { GITHUB_URL } from "../../data/links";
import { DemoWindow } from "../DemoWindow/DemoWindow";
import { ArrowRightIcon, CheckIcon } from "../icons";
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
          A private AI assistant that lives in a browser tab. It downloads an open model once, then
          runs it on your own GPU, so what you type never leaves your device and it keeps working
          with the Wi-Fi off.
        </p>

        <div className={styles.buttons}>
          <Link to={RoutePath.CHAT} className={`${shared.btn} ${shared.btnPrimary}`}>
            Try it free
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

        <ul className={styles.assurances}>
          <li>
            <CheckIcon />
            No account
          </li>
          <li>
            <CheckIcon />
            Nothing to install
          </li>
          <li>
            <CheckIcon />
            Free and open source
          </li>
        </ul>

        <div className={styles.demo}>
          <DemoWindow />
        </div>
      </div>
    </div>
  );
}
