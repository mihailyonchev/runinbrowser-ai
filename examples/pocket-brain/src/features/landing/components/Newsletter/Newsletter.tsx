import type { FormEvent } from "react";
import { CheckIcon } from "../icons";
import shared from "../../styles/shared.module.css";
import styles from "./Newsletter.module.css";

interface NewsletterProps {
  email: string;
  setEmail: (email: string) => void;
  isSubmitting: boolean;
  submitStatus: "idle" | "success" | "error";
  onSubmit: (e: FormEvent) => void;
}

export function Newsletter({
  email,
  setEmail,
  isSubmitting,
  submitStatus,
  onSubmit,
}: NewsletterProps) {
  return (
    <div id="blue-paper-section" className={`${shared.section} ${shared.sectionTight}`}>
      <div className={shared.container}>
        <div className={styles.card}>
          <div className={styles.copy}>
            <span className={shared.eyebrow}>Free research</span>
            <h2 className={styles.title}>Get the blue paper</h2>
            <p className={styles.text}>
              State of the Art in In-Browser AI Model Execution: the research document behind Pocket
              Brain, plus occasional updates on privacy-focused AI.
            </p>
          </div>

          <div className={styles.formColumn}>
            {submitStatus === "success" ? (
              <p className={styles.success} role="status">
                <span className={styles.successIcon}>
                  <CheckIcon />
                </span>
                You&apos;ll get the Blue Paper in your inbox in the next 24 hours.
              </p>
            ) : (
              <form onSubmit={onSubmit} className={styles.form}>
                <label htmlFor="newsletter-email" className={styles.srOnly}>
                  Email address
                </label>
                <input
                  id="newsletter-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  required
                  disabled={isSubmitting}
                  className={`${styles.input} ${submitStatus === "error" ? styles.inputError : ""}`}
                />
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={`${shared.btn} ${shared.btnPrimary}`}
                >
                  {isSubmitting ? "Sending…" : "Send it to me"}
                </button>
              </form>
            )}
            {submitStatus === "error" && (
              <p className={styles.error} role="alert">
                Something went wrong. Please try again.
              </p>
            )}
            <p className={styles.note}>No spam, unsubscribe anytime.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
