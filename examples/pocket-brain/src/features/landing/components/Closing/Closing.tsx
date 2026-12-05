import { Link } from "react-router-dom";
import { RoutePath } from "~config/routes";
import { GitHubIcon, YouTubeIcon } from "~assets/icons";
import { AUTHOR_URL, GITHUB_URL, YOUTUBE_URL } from "../../data/links";
import { ArrowRightIcon } from "../icons";
import shared from "../../styles/shared.module.css";
import styles from "./Closing.module.css";

export function Closing() {
  return (
    <>
      <div className={styles.cta}>
        <div className={styles.glow} aria-hidden="true" />
        <div className={`${shared.container} ${styles.ctaInner}`}>
          <h2 className={styles.title}>See it run on your own machine</h2>
          <p className={styles.text}>
            It takes about a minute and costs nothing. Open the app, ask for a joke, and watch a
            model answer from your own GPU. If it is not for you, close the tab: there is no account
            to delete.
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
              Star on GitHub
            </a>
          </div>
          <p className={styles.fine}>No sign-up · Works offline · 100% on-device</p>
        </div>
      </div>

      <footer className={styles.footer}>
        <div className={`${shared.container} ${styles.footerInner}`}>
          <div className={styles.brand}>
            <span className={styles.wordmark}>
              <span className={styles.mark} aria-hidden="true" />
              Pocket Brain
            </span>
            <p className={styles.support}>
              Free and open source under the MIT licence. The best way to support the project is to
              star it on GitHub or subscribe on YouTube, where the build is documented.
            </p>
          </div>

          <nav className={styles.footerLinks} aria-label="Footer">
            <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer">
              <GitHubIcon />
              GitHub
            </a>
            <a href={YOUTUBE_URL} target="_blank" rel="noopener noreferrer">
              <YouTubeIcon />
              YouTube
            </a>
            <a href="#faq">FAQ</a>
            <Link to={RoutePath.CHAT}>Launch app</Link>
          </nav>
        </div>

        <div className={`${shared.container} ${styles.legal}`}>
          <span>
            Built by{" "}
            <a href={AUTHOR_URL} target="_blank" rel="noopener noreferrer">
              Mihail Yonchev
            </a>
          </span>
          <span>Models belong to their respective authors and licences.</span>
        </div>
      </footer>
    </>
  );
}
