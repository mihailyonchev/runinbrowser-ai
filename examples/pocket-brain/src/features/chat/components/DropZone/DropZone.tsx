import { useRef, useState } from "react";
import type { DragEvent, ReactNode } from "react";
import { PaperclipIcon } from "~assets/icons";
import styles from "./DropZone.module.css";

export interface DropZoneProps {
  className?: string | undefined;
  onFiles: (files: File[]) => void;
  children: ReactNode;
}

const hasFiles = (event: DragEvent) => event.dataTransfer.types.includes("Files");

/** Accepts files dropped anywhere on its content. */
export function DropZone({ className, onFiles, children }: DropZoneProps) {
  const [isOver, setIsOver] = useState(false);
  // Enter and leave also fire for every child element, so count them
  const depth = useRef(0);

  return (
    <div
      className={`${styles.zone} ${className ?? ""}`}
      onDragEnter={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        depth.current += 1;
        setIsOver(true);
      }}
      onDragOver={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
      }}
      onDragLeave={(event) => {
        if (!hasFiles(event)) return;
        depth.current = Math.max(0, depth.current - 1);
        if (depth.current === 0) setIsOver(false);
      }}
      onDrop={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        depth.current = 0;
        setIsOver(false);
        onFiles([...event.dataTransfer.files]);
      }}
    >
      {children}
      {isOver && (
        <div className={styles.overlay}>
          <div className={styles.message}>
            <PaperclipIcon />
            <strong>Drop to ask about it</strong>
            <span>PDF or text. The file stays on this device.</span>
          </div>
        </div>
      )}
    </div>
  );
}
