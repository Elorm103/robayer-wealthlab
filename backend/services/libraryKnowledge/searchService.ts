/**
 * Private library retrieval — Digital Library Phase 7C (AI Reading
 * Assistant). Mirrors services/knowledge/searchService.ts's own
 * structure closely on purpose (embed the query -> query Vectorize ->
 * join D1 for the real text/metadata -> rerank -> confidence-bucket),
 * reusing chunking/ranking.ts's scoring functions unmodified. The one
 * real difference: this search is scoped to exactly ONE resource
 * (documentId), never the whole private index.
 *
 * SECURITY: this function does not decide whether the caller may see
 * this resource — that decision (checkEntitlement) must already have
 * happened before this is ever called; see answerService.ts. What this
 * function DOES guarantee, independently, is that even if it were
 * somehow called with a documentId the caller shouldn't have, it can
 * only ever return chunks belonging to that exact document — the D1
 * WHERE clause below is scoped by document_id, not just "closest
 * vectors in the whole private index." Vectorize's own topK query
 * returns candidates from across every indexed resource; the D1 join
 * is what actually enforces "chunks from THIS book only," the same
 * "Vectorize answers nearest, D1 answers who may see it" split the
 * public Knowledge Base already established.
 *
 * Phase 4 (Robayer AI chapter-context architecture) addition:
 * resolveCurrentChapter() / getChapterChunks() below give LEVEL 1
 * (current chapter) of answerService.ts's 5-level hierarchy a real,
 * exact identity instead of leaving "which chapter is this?" to
 * whatever vector similarity happens to surface. Both are scoped by
 * document_id exactly like searchLibraryResource() above — a caller
 * cannot widen the query to another book by supplying a different page
 * number or chapter href; a wrong value only ever selects a different,
 * still-authorized chapter of the SAME entitled document, never
 * escapes it (see answerService.ts's own header comment on the
 * authorization chain, and Section F of this phase's brief on why that
 * bound is exactly what's required — not that the client's reading-
 * position fields be trusted for anything beyond that selection).
 */

import type { Env } from '../../worker/env';
import type { Logger } from '../../utils/logger';
import { embedText } from '../ai/aiGateway';
import { computeRankingSignals, scoreToConfidence, type RetrievalConfidence } from '../knowledge/ranking';

const EMBEDDING_FEATURE = 'library.embed';
/** How many pages away from the reader's current page still counts as "nearby" for the retrieval-biasing boost below — informational only, see this file's own header comment on why it can never be a security signal. */
const PAGE_PROXIMITY_WINDOW = 2;
const PAGE_PROXIMITY_BOOST_WEIGHT = 0.1;

export interface LibrarySearchRequest {
  query: string;
  documentId: number;
  bookTitle: string;
  /** The reader's current page when the question was asked — used ONLY to bias which chunks rank higher among results ALREADY scoped to this document; never widens or narrows which document is searched. */
  currentPage?: number | null;
  limit?: number;
}

export interface LibrarySearchResult {
  chunkId: number;
  chunkText: string;
  pageNumber: number | null;
  chapterTitle: string | null;
  /** EPUB only — the chapter file's own href (e.g. "ch01.xhtml"), stored in the reserved `cfi` column; NULL for PDF. See indexingService.ts's own comment on why this is a real href, not a byte-precise CFI. */
  cfi: string | null;
  vectorSimilarity: number;
  pageProximityBoost: number;
  score: number;
  confidence: RetrievalConfidence;
}

export interface LibrarySearchResponse {
  results: LibrarySearchResult[];
  latencyMs: number;
}

interface ChunkJoinRow {
  chunk_id: number;
  chunk_text: string;
  page_number: number | null;
  chapter_title: string | null;
  cfi: string | null;
  vector_id: string;
}

export interface OutlineChunk {
  chunkId: number;
  chunkText: string;
  chapterTitle: string | null;
}

/** The most any one chapter puts into an outline, and the most the whole outline may hold, chapter names included. A book with many chapters gets shorter extracts, never missing chapters. 13,000 keeps the question inside the gateway's default per-request cost cap. */
const OUTLINE_CHARS_PER_CHAPTER = 700;
const OUTLINE_CHARS_TOTAL = 13_000;

/**
 * The opening of every chapter (or every page, for a PDF without chapter
 * names), in reading order. Similarity search can only
 * ever return a handful of passages, which is why "summarize the book" used
 * to be refused; this gives the assistant the whole shape of the book.
 */
export async function getBookOutline(env: Env, documentId: number): Promise<OutlineChunk[]> {
  const { results } = await env.DB.prepare(
    `SELECT id AS chunkId, substr(chunk_text, 1, ${OUTLINE_CHARS_PER_CHAPTER}) AS chunkText, chapter_title AS chapterTitle
     FROM library_knowledge_chunks
     WHERE document_id = ?1
       AND chunk_index IN (
         SELECT MIN(chunk_index) FROM library_knowledge_chunks WHERE document_id = ?1
         GROUP BY COALESCE(chapter_title, cfi, page_number)
       )
     ORDER BY chunk_index`
  )
    .bind(documentId)
    .all<OutlineChunk>();
  const names = results.reduce((sum, part) => sum + (part.chapterTitle?.length ?? 8) + 10, 0); // 10: the "[12] …:" around each name
  const share = Math.max(0, Math.floor((OUTLINE_CHARS_TOTAL - names) / Math.max(1, results.length)));
  return results.map((part) => ({ ...part, chunkText: part.chunkText.slice(0, share) }));
}

export async function searchLibraryResource(env: Env, logger: Logger, request: LibrarySearchRequest): Promise<LibrarySearchResponse> {
  const startedAt = Date.now();
  const limit = Math.min(10, Math.max(1, request.limit ?? 5));

  const embedded = await embedText(env, logger, {
    feature: EMBEDDING_FEATURE,
    actorType: 'customer',
    actorId: null,
    classification: 'CONFIDENTIAL',
    texts: [request.query],
  });
  const queryVector = embedded.embeddings[0];

  // Over-fetch, same reasoning as the public search: some Vectorize
  // matches will belong to OTHER resources (the private index holds
  // every purchased resource's chunks, not just this one) and get
  // filtered out by the document_id-scoped D1 join below.
  const matches = await env.LIBRARY_KNOWLEDGE_INDEX.query(queryVector, { topK: limit * 6, returnMetadata: 'none' });

  let results: LibrarySearchResult[] = [];
  if (matches.matches.length > 0) {
    const vectorIds = matches.matches.map((m) => m.id);
    const scoreByVectorId = new Map(matches.matches.map((m) => [m.id, m.score]));
    const placeholders = vectorIds.map(() => '?').join(', ');

    // document_id in the WHERE clause is the real enforcement point —
    // see this file's own header comment.
    const rows = await env.DB.prepare(
      `SELECT id AS chunk_id, chunk_text, page_number, chapter_title, cfi, vector_id
       FROM library_knowledge_chunks
       WHERE document_id = ? AND vector_id IN (${placeholders})`
    )
      .bind(request.documentId, ...vectorIds)
      .all<ChunkJoinRow>();

    results = rows.results
      .map((r) => {
        const vectorSimilarity = scoreByVectorId.get(r.vector_id) ?? 0;
        const signals = computeRankingSignals(request.query, vectorSimilarity, request.bookTitle, r.chunk_text, 'PDF');
        const pageProximityBoost =
          request.currentPage != null && r.page_number != null && Math.abs(r.page_number - request.currentPage) <= PAGE_PROXIMITY_WINDOW
            ? PAGE_PROXIMITY_BOOST_WEIGHT
            : 0;
        return {
          chunkId: r.chunk_id,
          chunkText: r.chunk_text,
          pageNumber: r.page_number,
          chapterTitle: r.chapter_title,
          cfi: r.cfi,
          vectorSimilarity,
          pageProximityBoost,
          score: Math.min(1, signals.finalScore + pageProximityBoost),
          confidence: scoreToConfidence(Math.min(1, signals.finalScore + pageProximityBoost)),
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
  }

  return { results, latencyMs: Date.now() - startedAt };
}

export interface ChapterIdentity {
  chapterTitle: string | null;
  /** EPUB only — the section href the caller reports it is currently reading; PDF has none. */
  cfi: string | null;
}

/**
 * Resolves "which chapter is the reader currently in" from whichever
 * position signal this format actually has — PDF: the current page
 * number, looked up against the real per-page chapter_title
 * pdfExtraction.ts's outline-walk already assigned at indexing time.
 * EPUB: the section href IS the chapter identity directly (cfi column
 * stores it exactly, see indexingService.ts), so this only needs to
 * confirm that href genuinely belongs to this document and fetch its
 * title for display — it never trusts an href the client supplies
 * beyond that same document_id-scoped lookup.
 */
export async function resolveCurrentChapter(env: Env, documentId: number, position: { currentPage?: number | null; currentHref?: string | null }): Promise<ChapterIdentity | null> {
  if (position.currentHref) {
    const row = await env.DB.prepare(`SELECT chapter_title, cfi FROM library_knowledge_chunks WHERE document_id = ? AND cfi = ? LIMIT 1`)
      .bind(documentId, position.currentHref)
      .first<{ chapter_title: string | null; cfi: string | null }>();
    if (row) return { chapterTitle: row.chapter_title, cfi: row.cfi };
    return null;
  }
  if (position.currentPage != null) {
    const row = await env.DB.prepare(`SELECT chapter_title FROM library_knowledge_chunks WHERE document_id = ? AND page_number = ? LIMIT 1`)
      .bind(documentId, position.currentPage)
      .first<{ chapter_title: string | null }>();
    if (row && row.chapter_title) return { chapterTitle: row.chapter_title, cfi: null };
    return null;
  }
  return null;
}

export interface ChapterChunk {
  chunkId: number;
  chunkIndex: number;
  chunkText: string;
  pageNumber: number | null;
  cfi: string | null;
}

/** Keeps a whole-chapter prompt section within a sane size regardless of chapter length — real chapters in the production book run well under this; this is a bound for the rare long chapter, not a normal-path truncation. */
const CHAPTER_CONTEXT_CHAR_BUDGET = 12000;

/**
 * Returns EVERY chunk belonging to one real, resolved chapter (by
 * chapter_title for PDF, by cfi for EPUB — never a similarity top-K),
 * in reading order (chunk_index), up to a character budget. This is
 * what makes "summarize this chapter" retrieve the actual chapter
 * instead of whatever few passages happen to vector-match the literal
 * word "summarize" — the failure mode this phase's brief specifically
 * calls out.
 */
export async function getChapterChunks(env: Env, documentId: number, chapter: ChapterIdentity): Promise<ChapterChunk[]> {
  const rows = chapter.cfi
    ? await env.DB.prepare(`SELECT id AS chunk_id, chunk_index, chunk_text, page_number, cfi FROM library_knowledge_chunks WHERE document_id = ? AND cfi = ? ORDER BY chunk_index ASC`)
        .bind(documentId, chapter.cfi)
        .all<{ chunk_id: number; chunk_index: number; chunk_text: string; page_number: number | null; cfi: string | null }>()
    : chapter.chapterTitle
      ? await env.DB.prepare(`SELECT id AS chunk_id, chunk_index, chunk_text, page_number, cfi FROM library_knowledge_chunks WHERE document_id = ? AND chapter_title = ? ORDER BY chunk_index ASC`)
          .bind(documentId, chapter.chapterTitle)
          .all<{ chunk_id: number; chunk_index: number; chunk_text: string; page_number: number | null; cfi: string | null }>()
      : null;
  if (!rows) return [];

  const chunks: ChapterChunk[] = [];
  let totalChars = 0;
  for (const r of rows.results) {
    if (totalChars >= CHAPTER_CONTEXT_CHAR_BUDGET) break;
    chunks.push({ chunkId: r.chunk_id, chunkIndex: r.chunk_index, chunkText: r.chunk_text, pageNumber: r.page_number, cfi: r.cfi });
    totalChars += r.chunk_text.length;
  }
  return chunks;
}
