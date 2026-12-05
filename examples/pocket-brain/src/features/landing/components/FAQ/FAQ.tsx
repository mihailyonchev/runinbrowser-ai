import { useState } from "react";
import { faqItems } from "../../data/faqData";
import { ChevronIcon } from "../icons";
import shared from "../../styles/shared.module.css";
import styles from "./FAQ.module.css";

export function FAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div id="faq" className={shared.section}>
      <div className={`${shared.container} ${styles.layout}`}>
        <div className={styles.intro}>
          <span className={shared.eyebrow}>FAQ</span>
          <h2 className={shared.title}>Questions, answered</h2>
          <p className={shared.lede}>
            The short version: it is a real model, it runs on your hardware, and nobody else sees
            what you type.
          </p>
        </div>

        <div className={styles.list}>
          {faqItems.map((item, index) => {
            const isOpen = openIndex === index;
            return (
              <div key={item.question} className={`${styles.item} ${isOpen ? styles.open : ""}`}>
                <h3 className={styles.heading}>
                  <button
                    type="button"
                    id={`faq-button-${index}`}
                    className={styles.button}
                    aria-expanded={isOpen}
                    aria-controls={`faq-panel-${index}`}
                    onClick={() => setOpenIndex(isOpen ? null : index)}
                  >
                    {item.question}
                    <ChevronIcon className={styles.chevron} />
                  </button>
                </h3>
                <div
                  id={`faq-panel-${index}`}
                  role="region"
                  aria-labelledby={`faq-button-${index}`}
                  className={styles.panel}
                  inert={!isOpen}
                >
                  <div className={styles.panelInner}>
                    <p className={styles.answer}>{item.answer}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
