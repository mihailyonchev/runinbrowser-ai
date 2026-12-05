import styles from "./SuggestedActions.module.css";

type SuggestedActionsProps = {
  onSelect: (text: string) => void;
  disabled?: boolean;
  /** Prompts to offer. Falls back to the default set. */
  actions?: string[] | undefined;
};

const DEFAULT_ACTIONS = [
  "Explain artificial intelligence in 3 sentences",
  "Pitch a ridiculous startup idea",
  "Plan a surprise gift for my girlfriend",
  "Explain turbulence in airplanes in 3 sentences",
];

export function SuggestedActions({
  onSelect,
  disabled = false,
  actions = DEFAULT_ACTIONS,
}: SuggestedActionsProps) {
  return (
    <div className={styles.container} data-testid="suggested-actions">
      {actions.map((text) => (
        <button
          key={text}
          className={styles.pill}
          onClick={() => onSelect(text)}
          type="button"
          disabled={disabled}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

export default SuggestedActions;
