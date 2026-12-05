import type { ReactNode } from "react";
import {
  ArchiveIcon,
  CalculatorIcon,
  ClockIcon,
  CodeIcon,
  LayersIcon,
  LockIcon,
  NoteIcon,
  PlaneIcon,
  WrenchIcon,
} from "../icons";
import shared from "../../styles/shared.module.css";
import styles from "./Bento.module.css";

function Tile({
  className = "",
  icon,
  title,
  children,
  visual,
}: {
  className?: string;
  icon: ReactNode;
  title: string;
  children: ReactNode;
  visual?: ReactNode;
}) {
  return (
    <article className={`${styles.tile} ${className}`}>
      <div className={styles.copy}>
        <span className={styles.icon}>{icon}</span>
        <h3 className={styles.tileTitle}>{title}</h3>
        <p className={styles.tileText}>{children}</p>
      </div>
      {visual && (
        <div className={styles.visual} aria-hidden="true">
          {visual}
        </div>
      )}
    </article>
  );
}

export function Bento() {
  return (
    <div id="features" className={shared.section}>
      <div className={shared.container}>
        <div className={shared.header}>
          <span className={shared.eyebrow}>Features</span>
          <h2 className={shared.title}>A capable assistant that never phones home</h2>
          <p className={shared.lede}>
            Cloud AI asks for your data, a subscription and your trust. Pocket Brain asks for a
            browser tab.
          </p>
        </div>

        <div className={styles.grid}>
          <Tile
            className={styles.wide}
            icon={<LockIcon />}
            title="Private by design"
            visual={
              <div className={styles.ledger}>
                <div className={styles.ledgerRow}>
                  <span>Prompts sent to a server</span>
                  <strong>0</strong>
                </div>
                <div className={styles.ledgerRow}>
                  <span>Accounts required</span>
                  <strong>0</strong>
                </div>
                <div className={styles.ledgerRow}>
                  <span>Chats used for training</span>
                  <strong>0</strong>
                </div>
              </div>
            }
          >
            The model runs inside your tab, so nothing you type and nothing it answers is sent
            anywhere. There is no account to create and no log to opt out of.
          </Tile>

          <Tile
            icon={<PlaneIcon />}
            title="Works offline"
            visual={
              <div className={styles.switchRow}>
                <span>Airplane mode</span>
                <span className={styles.switch}>
                  <i />
                </span>
              </div>
            }
          >
            After the first download the model is cached. Turn off Wi-Fi and keep chatting, on a
            plane or a train.
          </Tile>

          <Tile
            icon={<WrenchIcon />}
            title="An assistant that can act"
            visual={
              <div className={styles.pills}>
                <span>
                  <CalculatorIcon /> Calculator
                </span>
                <span>
                  <ClockIcon /> Date &amp; time
                </span>
                <span>
                  <NoteIcon /> Notes
                </span>
              </div>
            }
          >
            Tool-calling models compute, check the date and keep notes instead of guessing.
          </Tile>

          <Tile icon={<LayersIcon />} title="Nearly 70 open models">
            Qwen 3.5, Gemma, Llama, Phi, SmolLM, LFM and more. Start with one that fits a phone,
            switch to a larger one on a laptop.
          </Tile>

          <Tile icon={<ArchiveIcon />} title="Your chats, saved locally">
            History lives in your browser&apos;s storage. Return to any chat, export it as Markdown,
            or wipe everything in Settings.
          </Tile>

          <Tile
            className={styles.full}
            icon={<CodeIcon />}
            title="Open source, zero setup"
            visual={
              <div className={styles.keys}>
                <kbd>⌘</kbd>
                <kbd>K</kbd>
                <span>opens the command palette</span>
              </div>
            }
          >
            No install, no drivers, no API key. Open the link and it runs. Pocket Brain and the
            runinbrowser-ai library behind it are MIT licensed, with reasoning controls, code
            highlighting and a keyboard-first command palette built in.
          </Tile>
        </div>
      </div>
    </div>
  );
}
