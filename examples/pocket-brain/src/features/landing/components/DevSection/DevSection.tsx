import { useState } from "react";
import { GitHubIcon } from "~assets/icons";
import { GITHUB_URL } from "../../data/links";
import { CheckIcon, CopyIcon } from "../icons";
import { tokenize } from "./highlight";
import shared from "../../styles/shared.module.css";
import styles from "./DevSection.module.css";

const INSTALL_COMMAND = "npm install runinbrowser-ai";

const SNIPPET = `import { useChat, useMLCEngine } from "runinbrowser-ai";
import type { ToolDefinition } from "runinbrowser-ai";

const tools: ToolDefinition[] = [
  {
    name: "get_current_time",
    description: "Get the local time on the user's device.",
    parameters: { type: "object", properties: {} },
    execute: () => ({ time: new Date().toLocaleTimeString() }),
  },
];

export function Chat() {
  // Downloads the model once, then runs it on WebGPU
  const { engine } = useMLCEngine({
    modelId: "Qwen3.5-0.8B-q4f16_1-MLC",
  });

  // Streams replies and runs tool calls in the browser
  const { messages, send } = useChat({ engine, tools });

  return <Thread messages={messages} onSend={send} />;
}`;

const TOKENS = tokenize(SNIPPET);

const POINTS = [
  "React hooks for loading models, streaming chat and structured output",
  "Tool calling that works with any model trained on the <tool_call> convention",
  "Bring your own MLC build next to the prebuilt catalog",
];

export function DevSection() {
  const [copied, setCopied] = useState(false);

  const copyInstall = async () => {
    try {
      await navigator.clipboard.writeText(INSTALL_COMMAND);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard access can be denied; the command is still selectable
    }
  };

  return (
    <div id="developers" className={shared.section}>
      <div className={`${shared.container} ${styles.layout}`}>
        <div className={styles.intro}>
          <span className={shared.eyebrow}>For developers</span>
          <h2 className={shared.title}>Built with runinbrowser-ai</h2>
          <p className={shared.lede}>
            Pocket Brain is the showcase for an open-source React library. The same hooks that power
            this app put an on-device model in yours.
          </p>

          <ul className={styles.points}>
            {POINTS.map((point) => (
              <li key={point}>
                <CheckIcon />
                {point}
              </li>
            ))}
          </ul>

          <div className={styles.install}>
            <code>
              <span className={styles.prompt}>$</span> {INSTALL_COMMAND}
            </code>
            <button
              type="button"
              className={styles.copyButton}
              onClick={() => void copyInstall()}
              aria-label={copied ? "Copied" : "Copy install command"}
              title={copied ? "Copied" : "Copy"}
            >
              {copied ? <CheckIcon /> : <CopyIcon />}
            </button>
          </div>

          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={`${shared.btn} ${shared.btnSecondary}`}
          >
            <GitHubIcon />
            Read the docs on GitHub
          </a>
        </div>

        <figure className={styles.code}>
          <figcaption className={styles.codeHeader}>
            <span className={styles.fileName}>Chat.tsx</span>
            <span className={styles.lang}>TypeScript</span>
          </figcaption>
          <pre className={styles.pre}>
            <code>
              {TOKENS.map((token, index) =>
                token.kind === "plain" ? (
                  token.text
                ) : (
                  <span key={index} className={styles[token.kind]}>
                    {token.text}
                  </span>
                ),
              )}
            </code>
          </pre>
        </figure>
      </div>
    </div>
  );
}
