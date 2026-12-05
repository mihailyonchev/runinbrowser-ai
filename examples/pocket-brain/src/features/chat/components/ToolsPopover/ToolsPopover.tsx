import { useEffect, useRef, useState } from "react";
import { WrenchIcon } from "~assets/icons";
import type { BuiltinTool } from "../../tools/builtinTools";
import styles from "./ToolsPopover.module.css";

export interface ToolsPopoverProps {
  /** Whether the selected model was trained for tool calling. */
  supported: boolean;
  enabled: boolean;
  onEnabledChange: (enabled: boolean) => void;
  tools: BuiltinTool[];
  disabledTools: ReadonlySet<string>;
  onToggleTool: (name: string) => void;
  disabled?: boolean;
}

export function ToolsPopover({
  supported,
  enabled,
  onEnabledChange,
  tools,
  disabledTools,
  onToggleTool,
  disabled = false,
}: ToolsPopoverProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const active = supported && enabled;
  const activeCount = tools.filter((t) => !disabledTools.has(t.name)).length;

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div className={styles.root} ref={rootRef}>
      <button
        type="button"
        className={`${styles.chip} ${active ? styles.chipActive : ""}`}
        onClick={() => setOpen((o) => !o)}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        title={supported ? "Choose which tools the model can use" : "This model cannot use tools"}
      >
        <WrenchIcon />
        <span className={styles.chipLabel}>Tools</span>
        {active && <span className={styles.count}>{activeCount}</span>}
      </button>

      {open && (
        <div className={styles.popover} role="dialog" aria-label="Tools">
          <div className={styles.head}>
            <div>
              <div className={styles.title}>Tools</div>
              <div className={styles.subtitle}>
                {supported
                  ? "Run in this tab. No network requests."
                  : "This model was not trained for tool calling. Pick one tagged “tools”, such as BotPsy."}
              </div>
            </div>
            <label className={styles.switch}>
              <input
                type="checkbox"
                checked={active}
                disabled={!supported}
                onChange={(e) => onEnabledChange(e.target.checked)}
                aria-label="Enable tools"
              />
              <span />
            </label>
          </div>
          <ul className={`${styles.list} ${active ? "" : styles.listOff}`}>
            {tools.map((tool) => {
              const on = !disabledTools.has(tool.name);
              return (
                <li key={tool.name}>
                  <label className={styles.item}>
                    <span className={styles.itemIcon} aria-hidden="true">
                      {tool.icon}
                    </span>
                    <span className={styles.itemLabel}>{tool.label}</span>
                    <input
                      type="checkbox"
                      checked={on}
                      disabled={!active}
                      onChange={() => onToggleTool(tool.name)}
                    />
                  </label>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

export default ToolsPopover;
