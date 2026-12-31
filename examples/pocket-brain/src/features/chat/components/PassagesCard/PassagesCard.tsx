import { Fragment, useState } from "react";
import type { PassageSet } from "../../documents/types";
import { questionTerms, stem } from "../../documents/search";
import { ChevronRightIcon, NoteIcon } from "~assets/icons";
import styles from "./PassagesCard.module.css";

export interface PassagesCardProps {
  passages: PassageSet;
  question: string;
}

function describe({ kind, items }: PassageSet): string {
  if (kind === "full") return "whole text";
  const count = `${items.length} ${items.length === 1 ? "passage" : "passages"}`;
  return kind === "search" ? count : `${count} from across the text`;
}

const ACTION = { full: "Read", search: "Searched", overview: "Skimmed" } as const;

function Highlighted({ text, terms }: { text: string; terms: Set<string> }) {
  // Splitting on a capture group puts the words at odd positions
  return text
    .split(/([\p{L}\p{N}]+)/u)
    .map((part, i) =>
      i % 2 === 1 && terms.has(stem(part)) ? (
        <mark key={i}>{part}</mark>
      ) : (
        <Fragment key={i}>{part}</Fragment>
      ),
    );
}

/** What the model was given to answer from, so the answer can be checked against it. */
export function PassagesCard({ passages, question }: PassagesCardProps) {
  const [isOpen, setIsOpen] = useState(false);
  const names = [...new Set(passages.items.map((p) => p.document))];
  const terms = questionTerms(question);

  return (
    <div className={styles.card}>
      <button
        type="button"
        className={styles.header}
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        title="See exactly what the model was given"
      >
        <NoteIcon className={styles.icon} />
        <span className={styles.title}>
          {ACTION[passages.kind]} <strong>{names.join(", ")}</strong>
        </span>
        <span className={styles.count}>{describe(passages)}</span>
        <ChevronRightIcon className={`${styles.chevron} ${isOpen ? styles.chevronOpen : ""}`} />
      </button>
      {isOpen && (
        <ol className={`${styles.passages} custom-scrollbar`}>
          {passages.items.map((passage, i) => (
            <li key={i} className={styles.passage}>
              {(names.length > 1 || passage.page !== undefined) && (
                <div className={styles.origin}>
                  {[
                    names.length > 1 && passage.document,
                    passage.page !== undefined && `Page ${passage.page}`,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </div>
              )}
              <Highlighted text={passage.text} terms={terms} />
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
