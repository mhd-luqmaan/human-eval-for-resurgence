import { NextResponse } from "next/server";
import { requireApiEvaluator } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { isResponseComplete, saveResponseSchema } from "@/lib/validation";

export async function PUT(req: Request) {
  const auth = await requireApiEvaluator();
  if (auth.errorResponse) return auth.errorResponse;

  if (auth.session.isSubmitted) {
    return NextResponse.json(
      { error: "Your evaluation has already been submitted and is locked against edits." },
      { status: 423 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = saveResponseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid rating values.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const evaluatorProfileId = auth.session.evaluatorProfileId!;
  const supabase = getSupabaseAdmin();

  // Verify item exists
  const { data: itemExists, error: itemErr } = await supabase
    .from("evaluation_items")
    .select("item_id")
    .eq("item_id", d.item_id)
    .maybeSingle();

  if (itemErr || !itemExists) {
    return NextResponse.json({ error: "Unknown evaluation item ID." }, { status: 404 });
  }

  const { data: existing } = await supabase
    .from("evaluation_responses")
    .select("id, version")
    .eq("evaluator_id", evaluatorProfileId)
    .eq("item_id", d.item_id)
    .is("deleted_at", null)
    .maybeSingle();

  const rowPayload = {
    a_vg_style_0_3: d.a_vg_style_0_3,
    b_vg_style_0_3: d.b_vg_style_0_3,
    c_vg_style_0_3: d.c_vg_style_0_3,
    d_vg_style_0_3: d.d_vg_style_0_3,
    a_subject_0_3: d.a_subject_0_3,
    b_subject_0_3: d.b_subject_0_3,
    c_subject_0_3: d.c_subject_0_3,
    d_subject_0_3: d.d_subject_0_3,
    a_artifacts_0_3: d.a_artifacts_0_3,
    b_artifacts_0_3: d.b_artifacts_0_3,
    c_artifacts_0_3: d.c_artifacts_0_3,
    d_artifacts_0_3: d.d_artifacts_0_3,
    most_vg_panel: d.most_vg_panel,
    notes: d.notes ?? "",
  };

  let savedRow;
  if (existing) {
    const { data, error } = await supabase
      .from("evaluation_responses")
      .update({
        ...rowPayload,
        version: (existing.version || 1) + 1,
      })
      .eq("id", existing.id)
      .eq("evaluator_id", evaluatorProfileId)
      .select(
        "id, item_id, a_vg_style_0_3, b_vg_style_0_3, c_vg_style_0_3, d_vg_style_0_3, a_subject_0_3, b_subject_0_3, c_subject_0_3, d_subject_0_3, a_artifacts_0_3, b_artifacts_0_3, c_artifacts_0_3, d_artifacts_0_3, most_vg_panel, notes, is_complete, updated_at"
      )
      .single();

    if (error) {
      return NextResponse.json({ error: `Failed to save rating: ${error.message}` }, { status: 500 });
    }
    savedRow = data;
  } else {
    const { data, error } = await supabase
      .from("evaluation_responses")
      .insert({
        evaluator_id: evaluatorProfileId,
        item_id: d.item_id,
        ...rowPayload,
      })
      .select(
        "id, item_id, a_vg_style_0_3, b_vg_style_0_3, c_vg_style_0_3, d_vg_style_0_3, a_subject_0_3, b_subject_0_3, c_subject_0_3, d_subject_0_3, a_artifacts_0_3, b_artifacts_0_3, c_artifacts_0_3, d_artifacts_0_3, most_vg_panel, notes, is_complete, updated_at"
      )
      .single();

    if (error) {
      return NextResponse.json({ error: `Failed to save rating: ${error.message}` }, { status: 500 });
    }
    savedRow = data;
  }

  // Update evaluator last activity timestamp
  await supabase
    .from("evaluator_profiles")
    .update({ last_activity_at: new Date().toISOString() })
    .eq("id", evaluatorProfileId);

  return NextResponse.json({
    ok: true,
    is_complete: isResponseComplete(d),
    response: savedRow,
  });
}
