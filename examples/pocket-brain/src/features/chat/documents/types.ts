/** A stretch of a document, small enough to put a few of them in a prompt. */
export interface Chunk {
  text: string;
  /** 1-based page number, for formats that have pages. */
  page?: number;
}

export interface StoredDocument {
  id: string;
  conversationId: string;
  name: string;
  addedAt: number;
  /** Page count, for formats that have pages. */
  pages?: number;
  chunks: Chunk[];
}

export interface Passage extends Chunk {
  document: string;
}

/**
 * How the passages were chosen:
 * - full: everything fits, so the model gets the whole text
 * - search: the best matches for the question
 * - overview: an even sample, for "summarize this" or when nothing matched
 */
export type PassageKind = "full" | "search" | "overview";

export interface PassageSet {
  kind: PassageKind;
  items: Passage[];
}
