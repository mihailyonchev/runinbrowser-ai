import type { Passage, PassageSet, StoredDocument } from "./types";

/**
 * Picks the passages to show the model. Small models have small context windows, so a document
 * rarely fits whole. This is plain keyword ranking (BM25): instant, and nothing to download.
 */

const STOP_WORDS = new Set(
  (
    "a an and any are as at be been but by can could did do does for from had has have how i if in " +
    "into is it its me my of on or our please should so tell than that the their them there these " +
    "they this those to was we were what when where which who why will with would you your about " +
    "document file pdf text say says mention mentioned"
  ).split(" "),
);

/** Questions about the document as a whole, where keyword matches mean nothing. */
const OVERVIEW_QUESTION =
  /\b(summar\w*|overview|tl;?dr|gist|(key|main) (points?|ideas?|takeaways?)|what('s| is) (this|it)( \w+)? about|watch out)\b/i;

export const isOverviewQuestion = (question: string) => OVERVIEW_QUESTION.test(question);

/** Matches scoring below this share of the best one mostly distract small models. */
const MIN_RELATIVE_SCORE = 0.35;

/** Lets "how much do I pay?" find an amount, and "when is it due?" find a date or a time limit. */
const CONCEPTS = [
  {
    token: "#money",
    asked: /\b(how much|costs?|pric(e|es|ing)|pay|paid|payments?|fees?|amounts?|money)\b/i,
    found: /[$€£¥₹]\s?\d|\d\s?(€|£|usd|eur|gbp|dollars|euros|pounds)(?!\p{L})/iu,
  },
  {
    token: "#date",
    asked: /\b(when|dates?|deadlines?|due|expir\w+)\b/i,
    found:
      /\b(\d{4}-\d{2}-\d{2}|\d{1,2}[/.]\d{1,2}[/.]\d{2,4}|(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? \d{1,4}|\d{1,2} (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*|\d+ (hours?|days?|weeks?|months?))\b/i,
  },
];

const WORD = /[\p{L}\p{N}]+/gu;

/** Crude stemming, enough to match "terminate" with "termination" and "pets" with "pet". */
export function stem(word: string): string {
  const lower = word.toLowerCase();
  const base = lower.replace(/(ations?|ating|ated|ates?|ings?|ed|es|s|e|ly)$/, "");
  return base.length >= 3 ? base : lower;
}

export function questionTerms(question: string): Set<string> {
  const words = question.toLowerCase().match(WORD) ?? [];
  return new Set(words.filter((w) => w.length > 1 && !STOP_WORDS.has(w)).map(stem));
}

interface IndexedChunk {
  passage: Passage;
  counts: Map<string, number>;
  length: number;
}

const indexCache = new WeakMap<StoredDocument, IndexedChunk[]>();

function indexDocument(doc: StoredDocument): IndexedChunk[] {
  const cached = indexCache.get(doc);
  if (cached) return cached;
  const index = doc.chunks.map((chunk) => {
    const tokens = (chunk.text.match(WORD) ?? []).map(stem);
    for (const { token, found } of CONCEPTS) if (found.test(chunk.text)) tokens.push(token);
    const counts = new Map<string, number>();
    for (const token of tokens) counts.set(token, (counts.get(token) ?? 0) + 1);
    return { passage: { ...chunk, document: doc.name }, counts, length: tokens.length };
  });
  indexCache.set(doc, index);
  return index;
}

/** Every chunk with a match, best first. Values are positions in `index`. */
function rank(index: IndexedChunk[], terms: Set<string>): number[] {
  const averageLength = index.reduce((sum, c) => sum + c.length, 0) / index.length || 1;
  const scores = new Array<number>(index.length).fill(0);
  for (const term of terms) {
    const containing = index.filter((c) => c.counts.has(term)).length;
    if (containing === 0) continue;
    const idf = Math.log(1 + (index.length - containing + 0.5) / (containing + 0.5));
    index.forEach((chunk, i) => {
      const tf = chunk.counts.get(term) ?? 0;
      const norm = 1.2 * (0.25 + (0.75 * chunk.length) / averageLength);
      scores[i] = (scores[i] ?? 0) + (idf * tf * 2.2) / (tf + norm);
    });
  }
  const cutoff = scores.reduce((a, b) => Math.max(a, b), 0) * MIN_RELATIVE_SCORE;
  return scores
    .map((score, i) => ({ score, i }))
    .filter((entry) => entry.score > 0 && entry.score >= cutoff)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.i);
}

/** Positions spread evenly over each document, always including its opening. */
function sample(documents: IndexedChunk[][], count: number): number[] {
  const perDocument = Math.max(1, Math.floor(count / documents.length));
  const picks: number[] = [];
  let offset = 0;
  for (const chunks of documents) {
    const take = Math.min(perDocument, chunks.length);
    for (let i = 0; i < take; i++) picks.push(offset + Math.floor((i * chunks.length) / take));
    offset += chunks.length;
  }
  return picks;
}

export function findPassages(
  documents: StoredDocument[],
  question: string,
  maxChars: number,
  previousQuestion = "",
): PassageSet {
  const indexed = documents.map(indexDocument);
  const index = indexed.flat();
  const totalChars = index.reduce((sum, c) => sum + c.passage.text.length, 0);
  if (totalChars <= maxChars) return { kind: "full", items: index.map((c) => c.passage) };

  let ranked: number[] = [];
  if (!isOverviewQuestion(question)) {
    const terms = questionTerms(question);
    // "And for pets?" only makes sense together with the question before it
    if (terms.size < 2) for (const term of questionTerms(previousQuestion)) terms.add(term);
    for (const { token, asked } of CONCEPTS) if (asked.test(question)) terms.add(token);
    ranked = rank(index, terms);
  }

  const kind = ranked.length > 0 ? "search" : "overview";
  if (kind === "overview") {
    const averageChars = totalChars / index.length;
    ranked = sample(indexed, Math.max(1, Math.floor(maxChars / averageChars)));
  }

  const picks: number[] = [];
  let used = 0;
  for (const i of ranked) {
    const length = index[i]?.passage.text.length ?? 0;
    if (picks.length > 0 && used + length > maxChars) continue;
    picks.push(i);
    used += length;
  }
  // Reading order is easier to follow, for the model and for the person checking it
  picks.sort((a, b) => a - b);
  return { kind, items: picks.flatMap((i) => index[i]?.passage ?? []) };
}
