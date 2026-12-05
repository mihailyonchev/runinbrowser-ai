import shared from "../../styles/shared.module.css";
import styles from "./Models.module.css";

const ROW_ONE = [
  { name: "Qwen 3.5", maker: "Alibaba" },
  { name: "QVAC BotPsy", maker: "Tether AI Research" },
  { name: "Gemma", maker: "Google" },
  { name: "Llama 3.2", maker: "Meta" },
  { name: "Phi-4 mini", maker: "Microsoft" },
  { name: "SmolLM3", maker: "Hugging Face" },
];

const ROW_TWO = [
  { name: "LFM 2.5", maker: "Liquid AI" },
  { name: "DeepSeek R1", maker: "DeepSeek" },
  { name: "Ministral 3", maker: "Mistral AI" },
  { name: "Qwen 3", maker: "Alibaba" },
  { name: "Hermes 3", maker: "Nous Research" },
  { name: "MiniCPM", maker: "OpenBMB" },
];

function Row({ items, reverse = false }: { items: typeof ROW_ONE; reverse?: boolean }) {
  return (
    <div className={styles.row}>
      <ul className={`${styles.track} ${reverse ? styles.trackReverse : ""}`}>
        {/* Repeated so the marquee loops without a gap, even on very wide screens */}
        {[0, 1, 2, 3].map((copy) =>
          items.map((model) => (
            <li
              key={`${copy}-${model.name}`}
              className={styles.chip}
              aria-hidden={copy > 0 ? true : undefined}
            >
              <span className={styles.name}>{model.name}</span>
              <span className={styles.maker}>{model.maker}</span>
            </li>
          )),
        )}
      </ul>
    </div>
  );
}

export function Models() {
  return (
    <div id="models" className={`${shared.section} ${shared.sectionAlt}`}>
      <div className={shared.container}>
        <div className={`${shared.header} ${shared.headerCenter}`}>
          <span className={shared.eyebrow}>Models</span>
          <h2 className={shared.title}>Pick a brain that fits your device</h2>
          <p className={shared.lede}>
            Nearly 70 open models across a dozen families, from tiny ones that load on a phone to
            larger ones for a laptop with a capable GPU. Switch whenever you like.
          </p>
        </div>
      </div>

      <div className={styles.wall}>
        <Row items={ROW_ONE} />
        <Row items={ROW_TWO} reverse />
      </div>
    </div>
  );
}
