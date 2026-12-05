import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { SearchIcon } from "~assets/icons";
import styles from "./CommandPalette.module.css";

export interface PaletteCommand {
  id: string;
  group: string;
  label: string;
  /** Secondary text on the right, e.g. a shortcut or a state. */
  hint?: string | undefined;
  /** Extra words to match against. */
  keywords?: string | undefined;
  icon?: ReactNode;
  /** Hidden until the user types, to keep the default list short. */
  searchOnly?: boolean | undefined;
  run: () => void;
}

export interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  commands: PaletteCommand[];
}

const MAX_PER_GROUP = 7;

function PaletteBody({ commands, onClose }: { commands: PaletteCommand[]; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  const groups = useMemo(() => {
    const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
    const visible = commands.filter((command) => {
      if (terms.length === 0) return !command.searchOnly;
      const haystack = `${command.label} ${command.group} ${command.keywords ?? ""}`.toLowerCase();
      return terms.every((term) => haystack.includes(term));
    });
    const byGroup = new Map<string, PaletteCommand[]>();
    for (const command of visible) {
      const items = byGroup.get(command.group) ?? [];
      if (items.length < MAX_PER_GROUP) items.push(command);
      byGroup.set(command.group, items);
    }
    return [...byGroup.entries()].map(([label, items]) => ({ label, items }));
  }, [commands, query]);

  const flat = useMemo(() => groups.flatMap((g) => g.items), [groups]);
  const active = Math.min(activeIndex, Math.max(0, flat.length - 1));

  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const runCommand = (command: PaletteCommand | undefined) => {
    if (!command) return;
    onClose();
    command.run();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex(flat.length ? (active + 1) % flat.length : 0);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex(flat.length ? (active - 1 + flat.length) % flat.length : 0);
    } else if (event.key === "Enter") {
      event.preventDefault();
      runCommand(flat[active]);
    }
  };

  let index = -1;

  return (
    <>
      <div className={styles.inputRow}>
        <SearchIcon />
        <input
          className={styles.input}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveIndex(0);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Search chats, models and commands"
          aria-label="Search chats, models and commands"
          autoFocus
          role="combobox"
          aria-expanded="true"
          aria-controls="command-palette-list"
          aria-activedescendant={flat[active] ? `palette-${flat[active].id}` : undefined}
        />
        <kbd className={styles.esc}>esc</kbd>
      </div>
      <div
        className={`${styles.list} custom-scrollbar`}
        ref={listRef}
        id="command-palette-list"
        role="listbox"
      >
        {flat.length === 0 ? (
          <div className={styles.empty}>Nothing matches “{query}”.</div>
        ) : (
          groups.map((group) => (
            <div key={group.label} role="group" aria-label={group.label}>
              <div className={styles.groupLabel}>{group.label}</div>
              {group.items.map((command) => {
                index += 1;
                const itemIndex = index;
                return (
                  <div
                    key={command.id}
                    id={`palette-${command.id}`}
                    role="option"
                    aria-selected={itemIndex === active}
                    data-index={itemIndex}
                    className={`${styles.item} ${itemIndex === active ? styles.itemActive : ""}`}
                    onMouseMove={() => setActiveIndex(itemIndex)}
                    onClick={() => runCommand(command)}
                  >
                    {command.icon && <span className={styles.itemIcon}>{command.icon}</span>}
                    <span className={styles.itemLabel}>{command.label}</span>
                    {command.hint && <span className={styles.itemHint}>{command.hint}</span>}
                  </div>
                );
              })}
            </div>
          ))
        )}
      </div>
      <div className={styles.footer}>
        <span>
          <kbd>↑</kbd>
          <kbd>↓</kbd> to move
        </span>
        <span>
          <kbd>↵</kbd> to run
        </span>
      </div>
    </>
  );
}

export function CommandPalette({ open, onOpenChange, commands }: CommandPaletteProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content className={styles.content} aria-describedby={undefined}>
          <Dialog.Title className={styles.srOnly}>Command palette</Dialog.Title>
          {/* Mounted only while open, so the query resets each time */}
          <PaletteBody commands={commands} onClose={() => onOpenChange(false)} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export default CommandPalette;
