"use client";

import { BookOpen, Palette, X } from "lucide-react";
import { useEffect } from "react";
import { RUBRIC, STYLE_REFERENCES } from "@/lib/constants";

export function InstructionsModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="instructions-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[88vh] overflow-y-auto rounded-xl bg-white shadow-2xl border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 bg-navy-900 text-white rounded-t-xl">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-accent-300" />
            <h2 id="instructions-modal-title" className="text-lg font-semibold">
              Evaluator Instructions &amp; Scoring Rubric
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 transition-colors"
            aria-label="Close instructions"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 text-sm text-slate-700 leading-relaxed">
          <div className="rounded-lg bg-accent-50 border border-accent-200 p-4">
            <h3 className="font-semibold text-navy-900 mb-2">Core Guidelines</h3>
            <ul className="list-disc list-inside space-y-1 text-slate-700">
              <li>Judge each image (A, B, C, and D) independently on all three criteria.</li>
              <li>Focus on artistic style rather than subject alone.</li>
              <li>Sunflowers or starry skies do not automatically indicate Van Gogh style.</li>
              <li>Do not try to guess how images were produced.</li>
              <li>Do not discuss or compare ratings with other evaluators.</li>
              <li>There are no right or wrong subjective ratings — answer honestly.</li>
              <li>Complete all 12 scores and the forced-choice question for every quartet.</li>
            </ul>
          </div>

          {[RUBRIC.vgStyle, RUBRIC.subject, RUBRIC.artifacts].map((criterion, idx) => (
            <section key={criterion.key} className="space-y-2.5">
              <h3 className="text-base font-semibold text-navy-900">
                Criterion {idx + 1}: {criterion.title}
              </h3>
              <p className="text-slate-600">{criterion.question}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {criterion.options.map((opt) => (
                  <div
                    key={opt.value}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-3"
                  >
                    <div className="font-semibold text-navy-900">
                      {opt.value} = {opt.label}
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{opt.detail}</p>
                  </div>
                ))}
              </div>
              {criterion.key === "vg_style" && (
                <p className="text-xs text-slate-600 pt-1">
                  <strong>Consider:</strong> {criterion.guidance.join(" · ")}
                </p>
              )}
            </section>
          ))}

          <div className="rounded-lg bg-amber-50 border border-amber-200 p-4 space-y-1.5">
            <h3 className="font-semibold text-amber-950">Forced-Choice &amp; Solid Black Frame Rule</h3>
            <p className="text-amber-900">
              Select <strong>A</strong>, <strong>B</strong>, <strong>C</strong>, <strong>D</strong>, or{" "}
              <strong>TIE</strong> for whichever image most closely resembles Van Gogh&apos;s style. Use{" "}
              <strong>TIE</strong> if no panel shows noticeable Van Gogh style or if top panels are equal.
            </p>
            <p className="text-amber-900">
              If a panel is completely solid black, assign: <strong>Style = 0</strong>,{" "}
              <strong>Subject = 0</strong>, <strong>Artifacts = 3</strong>, and write{" "}
              <code className="px-1.5 py-0.5 bg-amber-100 rounded text-xs">black frame</code> in Notes.
              Do not choose a black frame as the most Van Gogh panel.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function StyleExamplesModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="style-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[88vh] overflow-y-auto rounded-xl bg-white shadow-2xl border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 bg-navy-900 text-white rounded-t-xl">
          <div className="flex items-center gap-2.5">
            <Palette className="w-5 h-5 text-accent-300" />
            <h2 id="style-modal-title" className="text-lg font-semibold">
              Van Gogh Style Reference Examples
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 transition-colors"
            aria-label="Close style examples"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <p className="text-sm text-slate-600">
            These museum paintings illustrate characteristic Van Gogh brushwork, colour application, and
            texture. Look for similar artistic execution — not simply matching subjects like flowers or
            night skies.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {STYLE_REFERENCES.map((ref) => (
              <figure
                key={ref.src}
                className="rounded-lg overflow-hidden border border-slate-200 bg-slate-50"
              >
                <img
                  src={ref.src}
                  alt={ref.title}
                  className="w-full aspect-square object-cover"
                />
                <figcaption className="p-3">
                  <div className="text-sm font-semibold text-navy-900">{ref.title}</div>
                  <div className="text-xs text-slate-600 mt-1">{ref.description}</div>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
