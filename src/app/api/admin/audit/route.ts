import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export async function GET() {
  const auth = await requireApiAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("admin_audit_logs")
      .select("id, actor_user_id, action, target_type, target_id, metadata, created_at")
      .order("created_at", { ascending: false })
      .limit(200);

    if (error) throw new Error(error.message);
    return NextResponse.json({ logs: data || [] });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to fetch audit logs." },
      { status: 500 }
    );
  }
}
