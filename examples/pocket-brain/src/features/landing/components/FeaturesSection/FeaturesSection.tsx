import React from "react";
import styles from "./FeaturesSection.module.css";

const features = [
  {
    icon: "📡",
    title: "No internet? No problem.",
    description: "Works completely offline after the initial model download.",
  },
  {
    icon: "🔒",
    title: "Your words never leave your device.",
    description: "Complete privacy with zero data collection or tracking.",
  },
  {
    icon: "🔌",
    title: "Zero setup",
    description: "No installs or drivers. Open the app and you're ready.",
  },
  {
    icon: "🛠️",
    title: "An assistant that can act",
    description:
      "Tool-calling models like QVAC BotPsy can calculate, check the date, read your device status and keep notes, all on-device.",
  },
  {
    icon: "🧠",
    title: "Nearly 70 open models",
    description:
      "Qwen 3.5, Gemma, Llama, Phi, SmolLM, LFM and more. Pick one that fits your device and switch any time.",
  },
  {
    icon: "🗂️",
    title: "Your chats, saved locally",
    description:
      "Conversation history lives in your browser's storage. Come back to any chat, or wipe everything in one click.",
  },
];

export const FeaturesSection: React.FC = () => {
  return (
    <section className={styles.featuresSection}>
      <div className={`container ${styles.container}`}>
        <div className={styles.header}>
          <h2 className={styles.title}>This shouldn't be possible</h2>
          <p className={styles.subtitle}>
            But here we are, Brain Pocket makes the impossible feel inevitable
          </p>
        </div>

        <div className={styles.grid}>
          {features.map((feature, index) => (
            <div key={index} className={`feature-card ${styles.featureCard}`}>
              <div className={styles.icon}>{feature.icon}</div>
              <h3 className={styles.featureTitle}>{feature.title}</h3>
              <p className={styles.featureDescription}>{feature.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
