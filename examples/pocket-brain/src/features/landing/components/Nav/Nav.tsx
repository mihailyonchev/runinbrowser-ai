import { Link } from "react-router-dom";
import { RoutePath } from "~config/routes";
import { GitHubIcon } from "~assets/icons";
import { ThemeSwitch } from "../../../shared/components/ThemeSwitch";
import { GITHUB_URL } from "../../data/links";
import shared from "../../styles/shared.module.css";
import styles from "./Nav.module.css";

const LINKS = [
  { href: "#features", label: "Features" },
  { href: "#tools", label: "Tools" },
  { href: "#models", label: "Models" },
  { href: "#faq", label: "FAQ" },
];

export function Nav() {
  return (
    <header className={styles.nav}>
      <div className={`${shared.container} ${styles.inner}`}>
        <a href="#top" className={styles.wordmark}>
          <span className={styles.mark} aria-hidden="true" />
          Pocket Brain
        </a>

        <nav className={styles.links} aria-label="Sections">
          {LINKS.map((link) => (
            <a key={link.href} href={link.href} className={styles.link}>
              {link.label}
            </a>
          ))}
        </nav>

        <div className={styles.actions}>
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.iconLink}
            aria-label="runinbrowser-ai on GitHub"
            title="GitHub"
          >
            <GitHubIcon />
          </a>
          <span className={styles.iconLink}>
            <ThemeSwitch variant="icon" />
          </span>
          <Link
            to={RoutePath.CHAT}
            className={`${shared.btn} ${shared.btnSmall} ${shared.btnPrimary}`}
          >
            Launch app
          </Link>
        </div>
      </div>
    </header>
  );
}
