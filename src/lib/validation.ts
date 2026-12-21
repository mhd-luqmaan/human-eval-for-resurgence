import { z } from "zod";

const nullableScore = z.number().int().min(0).max(3).nullable();

export const loginSchema = z.object({
  user_id: z
    .string()
    .trim()
    .min(3, "User ID must be at least 3 characters")
    .max(80, "User ID is too long"),
  password: z.string().min(1, "Password is required").max(200, "Password is too long"),
});

export const createEvaluatorSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(100, "Full name is too long"),
  admin_notes: z.string().trim().max(500).optional().default(""),
});

export const updateEvaluatorSchema = z.object({
  action: z.enum(["deactivate", "activate", "reset_password", "reopen", "update_notes"]),
  admin_notes: z.string().trim().max(500).optional(),
});

export const saveResponseSchema = z.object({
  item_id: z.string().trim().regex(/^item_[a-zA-Z0-9_-]{4,40}$/, "Invalid item ID"),
  a_vg_style_0_3: nullableScore,
  b_vg_style_0_3: nullableScore,
  c_vg_style_0_3: nullableScore,
  d_vg_style_0_3: nullableScore,
  a_subject_0_3: nullableScore,
  b_subject_0_3: nullableScore,
  c_subject_0_3: nullableScore,
  d_subject_0_3: nullableScore,
  a_artifacts_0_3: nullableScore,
  b_artifacts_0_3: nullableScore,
  c_artifacts_0_3: nullableScore,
  d_artifacts_0_3: nullableScore,
  most_vg_panel: z.enum(["A", "B", "C", "D", "TIE"]).nullable(),
  notes: z.string().max(2000).optional().default(""),
});

export const submitEvaluationSchema = z.object({
  confirmed: z.literal(true, {
    errorMap: () => ({ message: "Please confirm final submission before locking responses." }),
  }),
});

export const exportQuerySchema = z.object({
  format: z.enum(["csv", "xlsx", "zip"]).default("csv"),
  scope: z.enum(["all", "completed", "incomplete", "evaluator"]).default("all"),
  evaluator_id: z.string().uuid().optional(),
});

export const deleteResponseSchema = z.object({
  action: z.enum(["delete", "restore"]),
});

export const bulkDeleteResponsesSchema = z.object({
  evaluator_id: z.string().uuid(),
  action: z.enum(["delete_all", "restore_all"]),
  confirmed: z.literal(true),
});

export function isResponseComplete(r: {
  a_vg_style_0_3: number | null;
  b_vg_style_0_3: number | null;
  c_vg_style_0_3: number | null;
  d_vg_style_0_3: number | null;
  a_subject_0_3: number | null;
  b_subject_0_3: number | null;
  c_subject_0_3: number | null;
  d_subject_0_3: number | null;
  a_artifacts_0_3: number | null;
  b_artifacts_0_3: number | null;
  c_artifacts_0_3: number | null;
  d_artifacts_0_3: number | null;
  most_vg_panel: string | null;
}): boolean {
  const scores = [
    r.a_vg_style_0_3,
    r.b_vg_style_0_3,
    r.c_vg_style_0_3,
    r.d_vg_style_0_3,
    r.a_subject_0_3,
    r.b_subject_0_3,
    r.c_subject_0_3,
    r.d_subject_0_3,
    r.a_artifacts_0_3,
    r.b_artifacts_0_3,
    r.c_artifacts_0_3,
    r.d_artifacts_0_3,
  ];
  return (
    scores.every((v) => typeof v === "number" && v >= 0 && v <= 3) &&
    typeof r.most_vg_panel === "string" &&
    ["A", "B", "C", "D", "TIE"].includes(r.most_vg_panel)
  );
}

export function isResponseTouched(r: {
  a_vg_style_0_3: number | null;
  b_vg_style_0_3: number | null;
  c_vg_style_0_3: number | null;
  d_vg_style_0_3: number | null;
  a_subject_0_3: number | null;
  b_subject_0_3: number | null;
  c_subject_0_3: number | null;
  d_subject_0_3: number | null;
  a_artifacts_0_3: number | null;
  b_artifacts_0_3: number | null;
  c_artifacts_0_3: number | null;
  d_artifacts_0_3: number | null;
  most_vg_panel: string | null;
  notes?: string;
}): boolean {
  const vals = [
    r.a_vg_style_0_3,
    r.b_vg_style_0_3,
    r.c_vg_style_0_3,
    r.d_vg_style_0_3,
    r.a_subject_0_3,
    r.b_subject_0_3,
    r.c_subject_0_3,
    r.d_subject_0_3,
    r.a_artifacts_0_3,
    r.b_artifacts_0_3,
    r.c_artifacts_0_3,
    r.d_artifacts_0_3,
    r.most_vg_panel,
  ];
  return vals.some((v) => v !== null && v !== undefined) || Boolean(r.notes && r.notes.trim().length > 0);
}
