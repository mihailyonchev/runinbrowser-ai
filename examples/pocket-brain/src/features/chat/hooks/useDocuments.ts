import { useCallback, useEffect, useRef, useState } from "react";
import { DocumentError, preloadPdfReader, readDocument } from "../documents/extract";
import {
  deleteAllDocuments,
  deleteDocument,
  deleteDocumentsOf,
  loadDocuments,
  saveDocument,
} from "../documents/storage";
import type { StoredDocument } from "../documents/types";
import { showToast } from "../stores/toasts";

const MAX_DOCUMENTS = 8;
const PRELOAD_DELAY_MS = 2500;

/** Files attached to the open chat. They are read and kept on this device. */
export function useDocuments(initialConversationId: string) {
  const conversationIdRef = useRef(initialConversationId);
  const [documents, setDocuments] = useState<StoredDocument[]>([]);
  /** Names of files being read, with the chat they were added to. */
  const [reading, setReading] = useState<{ id: string; name: string }[]>([]);
  const countRef = useRef(0);

  useEffect(() => {
    // After the first paint: nobody should wait for this
    const timer = window.setTimeout(preloadPdfReader, PRELOAD_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, []);

  /** Switch to the documents of another chat. */
  const openConversation = useCallback(async (conversationId: string) => {
    conversationIdRef.current = conversationId;
    countRef.current = 0;
    setDocuments([]);
    setReading([]);
    const stored = await loadDocuments(conversationId).catch(() => []);
    if (conversationIdRef.current !== conversationId) return;
    // Keep anything added while these were loading
    setDocuments((current) => [
      ...stored,
      ...current.filter((doc) => !stored.some((s) => s.id === doc.id)),
    ]);
    countRef.current += stored.length;
  }, []);

  const addFiles = useCallback(async (files: File[]) => {
    const conversationId = conversationIdRef.current;
    const isOpen = () => conversationIdRef.current === conversationId;
    for (const file of files) {
      if (isOpen() && countRef.current >= MAX_DOCUMENTS) {
        showToast(`A chat can hold up to ${MAX_DOCUMENTS} files`);
        return;
      }
      const id = crypto.randomUUID();
      countRef.current += 1;
      setReading((current) => [...current, { id, name: file.name }]);
      try {
        const content = await readDocument(file);
        const doc: StoredDocument = {
          id,
          conversationId,
          name: file.name,
          addedAt: Date.now(),
          ...content,
        };
        if (isOpen()) setDocuments((current) => [...current, doc]);
        await saveDocument(doc).catch(() =>
          showToast(`${file.name} works for now, but could not be saved for later`),
        );
      } catch (error) {
        if (isOpen()) countRef.current -= 1;
        const reason = error instanceof DocumentError ? error.message : "It could not be read.";
        showToast(`${file.name}: ${reason}`);
      } finally {
        setReading((current) => current.filter((entry) => entry.id !== id));
      }
    }
  }, []);

  const removeDocument = useCallback((id: string) => {
    countRef.current -= 1;
    setDocuments((current) => current.filter((doc) => doc.id !== id));
    void deleteDocument(id).catch(() => undefined);
  }, []);

  const forgetConversation = useCallback((conversationId: string) => {
    void deleteDocumentsOf(conversationId).catch(() => undefined);
  }, []);

  const clearDocuments = useCallback(async () => {
    countRef.current = 0;
    setDocuments([]);
    await deleteAllDocuments().catch(() => undefined);
  }, []);

  return {
    documents,
    reading,
    addFiles,
    removeDocument,
    openConversation,
    forgetConversation,
    clearDocuments,
  };
}
