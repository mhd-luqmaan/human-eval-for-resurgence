import { NextResponse } from "next/server";
import { requireApiEvaluator } from "@/lib/auth";
import { TOTAL_QUARTETS } from "@/lib/constants";
import { getAllEvaluationItems, getEvaluatorResponses } from "@/lib/data-access";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { submitEvaluationSchema } from "@/lib/validation";

export async function POST(req: Request) {
  const auth = await requireApiEvaluator();
  if (auth.errorResponse) return auth.errorResponse;

  if (auth.session.isSubmitted) {
    return NextResponse.json({ ok: true, already_submitted: true });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = submitEvaluationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Confirmation checkbox is required to submit." }, { status: 400 });
  }

  const [items, responses] = await Promise.all([
    getAllEvaluationItems(),
    getEvaluatorResponses(auth.session.evaluatorProfileId!),
  ]);

  const expectedCount = items.length > 0 ? items.length : TOTAL_QUARTETS;
  const completeById = new Set(responses.filter((r) => Boolean(r.is_complete)).map((r) => r.item_id));
  const missingItems = items.filter((item) => !completeById.has(item.item_id)).map((i) => ({
    sort_order: i.sort_order,
    item_id: i.item_id,
  }));

  if (missingItems.length > 0 || completeById.size < expectedCount) {
    return NextResponse.json(
      {
        error: `Cannot submit yet: ${missingItems.length} quartet(s) are still incomplete.`,
        missing_count: missingItems.length,
        missing_items: missingItems.slice(0, 15),
      },
      { status: 400 }
    );
  }

  const nowIso = new Date().toISOString();
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from("evaluator_profiles")
    .update({
      is_submitted: true,
      submitted_at: nowIso,
      last_activity_at: nowIso,
    })
    .eq("id", auth.session.evaluatorProfileId!);

  if (error) {
    return NextResponse.json({ error: `Failed to submit evaluation: ${error.message}` }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    is_submitted: true,
    submitted_at: nowIso,
  });
}
