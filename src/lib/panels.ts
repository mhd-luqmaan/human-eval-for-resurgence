import "server-only";
import fs from "node:fs";
import path from "node:path";
import { getSupabaseAdmin } from "./supabase-admin";

/**
 * Fetch an approved blinded panel PNG buffer.
 * Primary source: PRIVATE Supabase Storage bucket (`eval-panels`).
 * Optional dev-only fallback: `LOCAL_PANELS_DIR` (strictly path-traversal guarded).
 *
 * Caller MUST verify authenticated evaluator or admin session BEFORE calling this.
 */
export async function fetchPanelPng(itemId: string): Promise<{ buffer: Buffer; filename: string } | null> {
  if (!/^item_[a-zA-Z0-9_-]{4,40}$/.test(itemId)) return null;

  const supabase = getSupabaseAdmin();
  const { data: item, error } = await supabase
    .from("evaluation_items")
    .select("item_id, storage_path, panel_file")
    .eq("item_id", itemId)
    .maybeSingle();

  if (error || !item) return null;

  const safeName = path.posix.basename(item.storage_path || item.panel_file);
  if (!/^[a-zA-Z0-9_-]+\.png$/.test(safeName)) return null;

  const bucket = process.env.SUPABASE_PANELS_BUCKET || "eval-panels";
  const { data: blob, error: dlErr } = await supabase.storage.from(bucket).download(safeName);

  if (!dlErr && blob) {
    const ab = await blob.arrayBuffer();
    return { buffer: Buffer.from(ab), filename: safeName };
  }

  // Optional local fallback for offline development only (never enabled in Vercel prod)
  const localDir = process.env.LOCAL_PANELS_DIR;
  if (localDir && process.env.NODE_ENV !== "production") {
    const resolvedDir = path.resolve(localDir);
    const fullPath = path.resolve(resolvedDir, safeName);
    if (fullPath.startsWith(resolvedDir + path.sep) && fs.existsSync(fullPath)) {
      return { buffer: fs.readFileSync(fullPath), filename: safeName };
    }
  }

  return null;
}
