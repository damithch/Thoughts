import { after } from "next/server";

import { pool } from "@/lib/db/client";

// Starts a search-index update for the user without blocking the request.
//
// On Vercel a bare promise can be cut off once the response is sent, so the work is handed to
// Next's `after()`, which keeps the function alive until it finishes. Outside a request (scripts,
// tests) `after()` throws, and the update simply runs in the background instead.
//
// If an update is already running, this one is skipped on purpose: the running update checks for
// entries saved while it worked and runs again to pick them up (see syncRagDocumentsForUser).
export function scheduleRagSync(userId: number) {
  const run = async () => {
    try {
      const rag = await import("./rag");
      await rag.syncRagDocumentsForUser(userId);
    } catch (error) {
      if (error instanceof Error && error.name === "RagSyncInProgressError") {
        return;
      }
      console.error("RAG sync failed:", error);
    }
  };

  try {
    after(run);
  } catch {
    void run();
  }
}

// Removes one document (and its embeddings) from the search index right away, so a deleted entry
// stops showing up in search without waiting for the next full update.
export async function removeRagDocument(userId: number, documentKey: string) {
  await pool.query(`DELETE FROM embeddings WHERE user_id = $1 AND document_key = $2`, [
    userId,
    documentKey,
  ]);
  await pool.query(`DELETE FROM rag_documents WHERE user_id = $1 AND document_key = $2`, [
    userId,
    documentKey,
  ]);
}
