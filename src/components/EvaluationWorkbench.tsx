"use client";

import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Cloud,
  CloudOff,
  Loader2,
  Lock,
  Maximize2,
  Square,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EvaluatorNav } from "@/components/EvaluatorNav";
import { MOST_VG_CHOICES, PANELS, RUBRIC, type MostVgChoice, type PanelLabel, type ScoreValue } from "@/lib/constants";
import type { EvaluationItemDTO, EvaluationResponseDTO } from "@/lib/types";
import { isResponseComplete, isResponseTouched } from "@/lib/validation";

function emptyResponse(itemId: string): EvaluationResponseDTO {
  return {
    item_id: itemId,
    a_vg_style_0_3: null,
    b_vg_style_0_3: null,
    c_vg_style_0_3: null,
    d_vg_style_0_3: null,
    a_subject_0_3: null,
    b_subject_0_3: null,
    c_subject_0_3: null,
    d_subject_0_3: null,
    a_artifacts_0_3: null,
    b_artifacts_0_3: null,
    c_artifacts_0_3: null,
    d_artifacts_0_3: null,
    most_vg_panel: null,
    notes: "",
  };
}

type SaveState = "idle" | "saving" | "saved" | "error";

const PANEL_KEY_MAP = {
  A: {
    vg: "a_vg_style_0_3",
    sub: "a_subject_0_3",
    art: "a_artifacts_0_3",
  },
  B: {
    vg: "b_vg_style_0_3",
    sub: "b_subject_0_3",
    art: "b_artifacts_0_3",
  },
  C: {
    vg: "c_vg_style_0_3",
    sub: "c_subject_0_3",
    art: "c_artifacts_0_3",
  },
  D: {
    vg: "d_vg_style_0_3",
    sub: "d_subject_0_3",
    art: "d_artifacts_0_3",
  },
} as const;

export function EvaluationWorkbench({
  fullName,
  isSubmitted,
  initialIndex,
  items,
  initialResponses,
}: {
  fullName: string;
  isSubmitted: boolean;
  initialIndex: number;
  items: EvaluationItemDTO[];
  initialResponses: EvaluationResponseDTO[];
}) {
  const router = useRouter();
  const total = items.length;
  const clampedInitial = Math.min(Math.max(1, initialIndex), Math.max(1, total));
  const [currentIndex, setCurrentIndex] = useState(clampedInitial);

  const [responsesMap, setResponsesMap] = useState<Record<string, EvaluationResponseDTO>>(() => {
    const m: Record<string, EvaluationResponseDTO> = {};
    for (const r of initialResponses) {
      m[r.item_id] = r;
    }
    return m;
  });

  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [saveError, setSaveError] = useState("");
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxZoom, setLightboxZoom] = useState(1);
  const [tileZoomPanel, setTileZoomPanel] = useState<PanelLabel | null>(null);
  const [imgError, setImgError] = useState(false);

  const imgContainerRef = useRef<HTMLDivElement | null>(null);
  const notesTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestPayloadRef = useRef<EvaluationResponseDTO | null>(null);

  const currentItem = items[currentIndex - 1];
  const currentResponse: EvaluationResponseDTO = useMemo(() => {
    if (!currentItem) return emptyResponse("");
    return responsesMap[currentItem.item_id] || emptyResponse(currentItem.item_id);
  }, [currentItem, responsesMap]);

  const completedCount = useMemo(
    () => items.filter((item) => {
      const r = responsesMap[item.item_id];
      return r ? isResponseComplete(r) : false;
    }).length,
    [items, responsesMap]
  );

  const currentComplete = isResponseComplete(currentResponse);
  const panelUrl = currentItem ? `/api/panels/${encodeURIComponent(currentItem.item_id)}` : "";

  useEffect(() => {
    setImgError(false);
  }, [currentItem?.item_id]);

  // Keep URL synced when moving between quartets without full SSR roundtrip
  const navigateTo = useCallback(
    (targetIdx: number) => {
      const clamped = Math.min(Math.max(1, targetIdx), total);
      setCurrentIndex(clamped);
      window.history.replaceState(null, "", `/evaluate/${clamped}`);
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [total]
  );

  // Close lightbox on Escape
  useEffect(() => {
    if (!lightboxOpen && !tileZoomPanel) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLightboxOpen(false);
        setTileZoomPanel(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxOpen, tileZoomPanel]);

  const persistResponse = useCallback(
    async (payload: EvaluationResponseDTO) => {
      if (isSubmitted) return;
      latestPayloadRef.current = payload;
      setSaveState("saving");
      setSaveError("");

      try {
        const res = await fetch("/api/evaluator/responses", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            item_id: payload.item_id,
            a_vg_style_0_3: payload.a_vg_style_0_3,
            b_vg_style_0_3: payload.b_vg_style_0_3,
            c_vg_style_0_3: payload.c_vg_style_0_3,
            d_vg_style_0_3: payload.d_vg_style_0_3,
            a_subject_0_3: payload.a_subject_0_3,
            b_subject_0_3: payload.b_subject_0_3,
            c_subject_0_3: payload.c_subject_0_3,
            d_subject_0_3: payload.d_subject_0_3,
            a_artifacts_0_3: payload.a_artifacts_0_3,
            b_artifacts_0_3: payload.b_artifacts_0_3,
            c_artifacts_0_3: payload.c_artifacts_0_3,
            d_artifacts_0_3: payload.d_artifacts_0_3,
            most_vg_panel: payload.most_vg_panel,
            notes: payload.notes ?? "",
          }),
        });

        const data = await res.json().catch(() => ({}));
        if (res.status === 401) {
          router.push("/login");
          return;
        }
        if (!res.ok) {
          setSaveState("error");
          setSaveError(data.error || "Could not save response. Please retry.");
          return;
        }

        if (latestPayloadRef.current?.item_id === payload.item_id) {
          setSaveState("saved");
        }
      } catch {
        setSaveState("error");
        setSaveError("Network error while saving. Click Retry.");
      }
    },
    [isSubmitted, router]
  );

  const updateCurrentField = useCallback(
    (patch: Partial<EvaluationResponseDTO>, debounce = false) => {
      if (!currentItem || isSubmitted) return;
      const next: EvaluationResponseDTO = {
        ...currentResponse,
        ...patch,
        item_id: currentItem.item_id,
      };
      setResponsesMap((prev) => ({ ...prev, [currentItem.item_id]: next }));

      if (notesTimerRef.current) {
        clearTimeout(notesTimerRef.current);
        notesTimerRef.current = null;
      }

      if (debounce) {
        setSaveState("saving");
        notesTimerRef.current = setTimeout(() => {
          void persistResponse(next);
        }, 550);
      } else {
        void persistResponse(next);
      }
    },
    [currentItem, currentResponse, isSubmitted, persistResponse]
  );

  function markPanelBlackFrame(panel: PanelLabel) {
    if (isSubmitted) return;
    const keys = PANEL_KEY_MAP[panel];
    const existingNotes = (currentResponse.notes || "").trim();
    const hasBlackNote = existingNotes.toLowerCase().includes("black frame");
    const nextNotes = hasBlackNote
      ? existingNotes
      : existingNotes
        ? `${existingNotes}; Panel ${panel}: black frame`
        : `black frame (Panel ${panel})`;

    updateCurrentField({
      [keys.vg]: 0 as ScoreValue,
      [keys.sub]: 0 as ScoreValue,
      [keys.art]: 3 as ScoreValue,
      notes: nextNotes,
      ...(currentResponse.most_vg_panel === panel ? { most_vg_panel: null } : {}),
    } as Partial<EvaluationResponseDTO>);
  }

  async function requestFullscreen() {
    const el = imgContainerRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (el.requestFullscreen) {
        await el.requestFullscreen();
      }
    } catch {
      // Fallback to lightbox
      setLightboxZoom(1);
      setLightboxOpen(true);
    }
  }

  if (!currentItem) {
    return (
      <div className="min-h-screen flex flex-col bg-slate-50">
        <EvaluatorNav fullName={fullName} activePage="evaluate" />
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white rounded-xl border border-slate-200 p-8 text-center shadow-sm">
            <AlertCircle className="w-10 h-10 text-amber-500 mx-auto mb-3" />
            <h1 className="text-lg font-semibold text-navy-900">No Evaluation Items Loaded</h1>
            <p className="text-sm text-slate-600 mt-2">
              Please ask the administrator to run the evaluation item import script before starting.
            </p>
            <Link
              href="/dashboard"
              className="inline-block mt-5 px-4 py-2 rounded-lg bg-accent-600 text-white text-sm font-medium"
            >
              Back to Dashboard
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <EvaluatorNav
        fullName={fullName}
        completedCount={completedCount}
        totalCount={total}
        activePage="evaluate"
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-4">
        {/* Top Progress & Save Status Header */}
        <section className="bg-white rounded-xl border border-slate-200 px-4 py-3.5 shadow-sm flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <h1 className="text-base sm:text-lg font-bold text-navy-900 tracking-tight">
                Evaluation {String(currentIndex).padStart(2, "0")} / {total}
              </h1>
              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-mono text-xs">
                {currentItem.item_id}
              </span>
              {currentComplete ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Complete
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-xs font-medium">
                  Incomplete
                </span>
              )}
              {isSubmitted && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-navy-900 text-white text-xs font-medium">
                  <Lock className="w-3 h-3" />
                  Read-only
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 text-xs font-medium">
              {saveState === "saving" && (
                <span className="inline-flex items-center gap-1.5 text-accent-600">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Saving...
                </span>
              )}
              {saveState === "saved" && (
                <span className="inline-flex items-center gap-1.5 text-emerald-700">
                  <Cloud className="w-3.5 h-3.5" />
                  Saved to cloud
                </span>
              )}
              {saveState === "error" && (
                <button
                  type="button"
                  onClick={() => void persistResponse(currentResponse)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-red-50 border border-red-200 text-red-700 hover:bg-red-100"
                >
                  <CloudOff className="w-3.5 h-3.5" />
                  {saveError || "Retry save"}
                </button>
              )}
              {saveState === "idle" && !isSubmitted && (
                <span className="inline-flex items-center gap-1.5 text-slate-400">
                  <Cloud className="w-3.5 h-3.5" />
                  Auto-save active
                </span>
              )}
            </div>
          </div>

          {/* 60-Quartet Quick Jump Strip */}
          <div className="flex items-center gap-1 overflow-x-auto thin-scroll pb-1">
            {items.map((item) => {
              const r = responsesMap[item.item_id];
              const done = r ? isResponseComplete(r) : false;
              const touched = r ? isResponseTouched(r) : false;
              const active = item.sort_order === currentIndex;
              return (
                <button
                  key={item.item_id}
                  type="button"
                  onClick={() => navigateTo(item.sort_order)}
                  title={`Quartet ${item.sort_order} (${item.item_id}) — ${
                    done ? "Complete" : touched ? "In progress" : "Not started"
                  }`}
                  className={`min-w-[26px] h-6 px-1 rounded text-[11px] font-semibold transition-all shrink-0 ${
                    active
                      ? "bg-navy-900 text-white ring-2 ring-accent-500 ring-offset-1"
                      : done
                        ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                        : touched
                          ? "bg-amber-100 text-amber-800 hover:bg-amber-200"
                          : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                  }`}
                >
                  {item.sort_order}
                </button>
              );
            })}
          </div>
        </section>

        {/* Approved Blinded Prompt Context */}
        {(currentItem.prompt_text || currentItem.subject_text) && (
          <section className="bg-white rounded-xl border border-slate-200 px-4 py-3 shadow-sm flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-5 text-sm">
            {currentItem.task_type && (
              <span className="inline-flex self-start sm:self-center shrink-0 px-2.5 py-0.5 rounded-md bg-navy-50 border border-navy-100 text-navy-800 text-xs font-semibold">
                {currentItem.task_type}
              </span>
            )}
            <div className="space-y-0.5 flex-1 min-w-0">
              {currentItem.subject_text && (
                <p className="text-slate-700">
                  <span className="font-semibold text-navy-900">Base Scene / Subject:</span>{" "}
                  {currentItem.subject_text}
                </p>
              )}
              {currentItem.prompt_text && (
                <p className="text-slate-700">
                  <span className="font-semibold text-navy-900">Requested Description:</span>{" "}
                  &ldquo;{currentItem.prompt_text}&rdquo;
                </p>
              )}
              {currentItem.prompt_note && (
                <p className="text-xs text-slate-500">{currentItem.prompt_note}</p>
              )}
            </div>
          </section>
        )}

        {/* Quartet Image Viewer (Original Unmodified PNG) */}
        <section className="bg-white rounded-xl border border-slate-200 p-3 sm:p-4 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-medium text-slate-600">
              Inspect panels <strong>A, B, C, and D</strong> carefully. Original quartet image (1536 × 412).
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {PANELS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setTileZoomPanel(p)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-accent-50 hover:border-accent-300 text-xs font-medium text-slate-700 transition-colors"
                >
                  <ZoomIn className="w-3 h-3" />
                  Zoom {p}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setLightboxZoom(1);
                  setLightboxOpen(true);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-navy-900 transition-colors"
              >
                <ZoomIn className="w-3.5 h-3.5" />
                Enlarge
              </button>
              <button
                type="button"
                onClick={() => void requestFullscreen()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-navy-900 hover:bg-navy-800 text-xs font-semibold text-white transition-colors"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                Full Screen
              </button>
            </div>
          </div>

          <div
            ref={imgContainerRef}
            className="w-full rounded-lg overflow-hidden border border-slate-200 bg-slate-900 flex items-center justify-center cursor-zoom-in"
            onClick={() => {
              setLightboxZoom(1);
              setLightboxOpen(true);
            }}
          >
            {imgError ? (
              <div className="py-16 px-4 text-center text-slate-200 text-sm space-y-2">
                <AlertCircle className="w-7 h-7 text-amber-400 mx-auto" />
                <p>Unable to load quartet image for {currentItem.item_id}.</p>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setImgError(false);
                  }}
                  className="px-3 py-1 rounded bg-accent-600 text-white text-xs"
                >
                  Retry
                </button>
              </div>
            ) : (
              <img
                key={currentItem.item_id}
                src={panelUrl}
                alt={`Blinded evaluation quartet ${currentIndex} (${currentItem.item_id}) containing panels A, B, C, and D`}
                className="w-full h-auto block select-none"
                style={{ aspectRatio: "1536 / 412" }}
                onError={() => setImgError(true)}
                draggable={false}
              />
            )}
          </div>
        </section>

        {/* 4-Panel Rating Cards (12 Individual Clickable Ratings) */}
        <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {PANELS.map((panel) => {
            const keys = PANEL_KEY_MAP[panel];
            const vgVal = currentResponse[keys.vg];
            const subVal = currentResponse[keys.sub];
            const artVal = currentResponse[keys.art];
            const panelDone = vgVal !== null && subVal !== null && artVal !== null;

            return (
              <div
                key={panel}
                className={`rounded-xl bg-white border p-4 shadow-sm space-y-4 transition-colors ${
                  panelDone ? "border-emerald-300" : "border-slate-200"
                }`}
              >
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-navy-900 text-white text-sm font-bold flex items-center justify-center">
                      {panel}
                    </span>
                    <span className="font-semibold text-sm text-navy-900">Panel {panel}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {panelDone && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                    <button
                      type="button"
                      disabled={isSubmitted}
                      onClick={() => markPanelBlackFrame(panel)}
                      title="Set Style=0, Subject=0, Artifacts=3 and add 'black frame' note"
                      className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 bg-slate-50 hover:bg-amber-50 hover:border-amber-300 text-[11px] font-medium text-slate-600 disabled:opacity-40"
                    >
                      <Square className="w-2.5 h-2.5 fill-slate-900 text-slate-900" />
                      Black frame
                    </button>
                  </div>
                </div>

                {/* Criterion 1: Van Gogh Style */}
                <ScoreSelector
                  label="1. Van Gogh Style"
                  hint="Brushstrokes, colour, texture, patterns"
                  options={RUBRIC.vgStyle.options}
                  value={vgVal}
                  disabled={isSubmitted}
                  tone="blue"
                  onChange={(val) =>
                    updateCurrentField({ [keys.vg]: val } as Partial<EvaluationResponseDTO>)
                  }
                />

                {/* Criterion 2: Subject / Prompt Adherence */}
                <ScoreSelector
                  label="2. Subject / Prompt"
                  hint="Accuracy & coherence of subject"
                  options={RUBRIC.subject.options}
                  value={subVal}
                  disabled={isSubmitted}
                  tone="indigo"
                  onChange={(val) =>
                    updateCurrentField({ [keys.sub]: val } as Partial<EvaluationResponseDTO>)
                  }
                />

                {/* Criterion 3: Artifacts */}
                <ScoreSelector
                  label="3. Artifacts"
                  hint="0 = none (clean), 3 = severe"
                  options={RUBRIC.artifacts.options}
                  value={artVal}
                  disabled={isSubmitted}
                  tone="amber"
                  onChange={(val) =>
                    updateCurrentField({ [keys.art]: val } as Partial<EvaluationResponseDTO>)
                  }
                />
              </div>
            );
          })}
        </section>

        {/* Forced Choice + Notes */}
        <section className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-sm grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-3">
            <div>
              <h2 className="text-sm font-bold text-navy-900">
                Forced-Choice: Which image most closely resembles Van Gogh&apos;s artistic style?
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Choose TIE if no panel shows noticeable Van Gogh style or if top panels are equal.
              </p>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {MOST_VG_CHOICES.map((choice: MostVgChoice) => {
                const selected = currentResponse.most_vg_panel === choice;
                return (
                  <button
                    key={choice}
                    type="button"
                    disabled={isSubmitted}
                    onClick={() => updateCurrentField({ most_vg_panel: choice })}
                    aria-pressed={selected}
                    className={`py-2.5 rounded-lg text-sm font-bold border transition-all disabled:opacity-60 ${
                      selected
                        ? "bg-accent-600 text-white border-accent-700 shadow-sm"
                        : "bg-slate-50 text-slate-800 border-slate-200 hover:bg-accent-50 hover:border-accent-300"
                    }`}
                  >
                    {choice}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="quartet-notes" className="block text-sm font-bold text-navy-900">
              Additional Notes <span className="font-normal text-slate-500">(optional)</span>
            </label>
            <textarea
              id="quartet-notes"
              rows={2}
              disabled={isSubmitted}
              value={currentResponse.notes || ""}
              onChange={(e) => updateCurrentField({ notes: e.target.value }, true)}
              placeholder="Flag edge cases (e.g., black frame, subtle brushwork, very close B vs D)..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 disabled:bg-slate-100"
            />
          </div>
        </section>

        {/* Navigation Footer */}
        <section className="flex flex-wrap items-center justify-between gap-3 pt-1 pb-6">
          <button
            type="button"
            disabled={currentIndex <= 1}
            onClick={() => navigateTo(currentIndex - 1)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-800 disabled:opacity-40"
          >
            <ChevronLeft className="w-4 h-4" />
            Previous
          </button>

          <Link
            href="/review"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-accent-200 bg-accent-50 hover:bg-accent-100 text-sm font-semibold text-accent-800"
          >
            <ClipboardCheck className="w-4 h-4" />
            Review All ({completedCount}/{total})
          </Link>

          {currentIndex < total ? (
            <button
              type="button"
              onClick={() => navigateTo(currentIndex + 1)}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-accent-600 hover:bg-accent-700 text-sm font-semibold text-white"
            >
              Next Quartet
              <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <Link
              href="/review"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-sm font-semibold text-white"
            >
              Finish &amp; Review
              <ChevronRight className="w-4 h-4" />
            </Link>
          )}
        </section>
      </main>

      {/* Full-Image Zoom Lightbox */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 z-50 bg-navy-950/95 flex flex-col"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxOpen(false)}
        >
          <div
            className="flex items-center justify-between px-4 py-3 bg-navy-900 text-white border-b border-navy-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-sm font-semibold">
              Quartet {String(currentIndex).padStart(2, "0")} / {total} — {currentItem.item_id}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setLightboxZoom((z) => Math.max(1, +(z - 0.5).toFixed(1)))}
                className="p-1.5 rounded bg-navy-800 hover:bg-navy-700"
                aria-label="Zoom out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="text-xs font-mono w-12 text-center">
                {Math.round(lightboxZoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setLightboxZoom((z) => Math.min(3, +(z + 0.5).toFixed(1)))}
                className="p-1.5 rounded bg-navy-800 hover:bg-navy-700"
                aria-label="Zoom in"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                className="p-1.5 rounded bg-white/10 hover:bg-white/20 ml-2"
                aria-label="Close enlarged view"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div
            className="flex-1 overflow-auto flex items-center justify-center p-4 thin-scroll"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={panelUrl}
              alt={`Enlarged quartet ${currentItem.item_id}`}
              style={{ width: `${lightboxZoom * 100}%`, maxWidth: lightboxZoom === 1 ? "1536px" : "none" }}
              className="h-auto rounded shadow-2xl transition-all"
            />
          </div>
        </div>
      )}

      {/* Individual Panel Tile Magnifier (crops A, B, C, or D at 4x width from the original PNG) */}
      {tileZoomPanel && (
        <div
          className="fixed inset-0 z-50 bg-navy-950/90 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setTileZoomPanel(null)}
        >
          <div
            className="bg-white rounded-xl overflow-hidden shadow-2xl max-w-xl w-full border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 bg-navy-900 text-white">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-sm">
                  Close-Up View — Panel {tileZoomPanel} ({currentItem.item_id})
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                {PANELS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setTileZoomPanel(p)}
                    className={`w-7 h-7 rounded text-xs font-bold ${
                      tileZoomPanel === p
                        ? "bg-accent-600 text-white"
                        : "bg-navy-800 text-navy-200 hover:bg-navy-700"
                    }`}
                  >
                    {p}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setTileZoomPanel(null)}
                  className="p-1.5 rounded hover:bg-white/10 ml-1"
                  aria-label="Close zoom modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="bg-slate-900 p-4 flex items-center justify-center">
              <div className="w-full max-w-[460px] overflow-hidden rounded-lg relative" style={{ aspectRatio: "384 / 412" }}>
                <img
                  src={panelUrl}
                  alt={`Close-up of Panel ${tileZoomPanel}`}
                  className="absolute top-0 h-full max-w-none"
                  style={{
                    width: "400%",
                    left: `${-PANELS.indexOf(tileZoomPanel) * 100}%`,
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ScoreSelector({
  label,
  hint,
  options,
  value,
  disabled,
  tone,
  onChange,
}: {
  label: string;
  hint: string;
  options: readonly { value: ScoreValue; label: string; detail: string }[];
  value: ScoreValue | null;
  disabled: boolean;
  tone: "blue" | "indigo" | "amber";
  onChange: (val: ScoreValue) => void;
}) {
  const activeClass =
    tone === "amber"
      ? "bg-amber-600 text-white border-amber-700 shadow-sm"
      : tone === "indigo"
        ? "bg-indigo-600 text-white border-indigo-700 shadow-sm"
        : "bg-accent-600 text-white border-accent-700 shadow-sm";

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-bold text-slate-800">{label}</span>
      </div>
      <p className="text-[11px] text-slate-500 leading-tight">{hint}</p>
      <div className="grid grid-cols-2 gap-1.5 pt-0.5">
        {options.map((opt) => {
          const selected = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              disabled={disabled}
              title={opt.detail}
              aria-pressed={selected}
              onClick={() => onChange(opt.value)}
              className={`flex items-center gap-1.5 px-2 py-2 rounded-lg border text-left transition-all disabled:opacity-60 ${
                selected
                  ? activeClass
                  : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 hover:border-slate-300"
              }`}
            >
              <span
                className={`w-5 h-5 rounded text-[11px] font-bold flex items-center justify-center shrink-0 ${
                  selected ? "bg-white/25 text-white" : "bg-white text-navy-900 border border-slate-200"
                }`}
              >
                {opt.value}
              </span>
              <span className="text-[11px] font-medium leading-tight truncate">{opt.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
