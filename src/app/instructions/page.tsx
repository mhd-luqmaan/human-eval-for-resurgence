import Link from "next/link";
import { ArrowLeft, BookOpen, Eye, Palette } from "lucide-react";
import { RUBRIC, STYLE_REFERENCES } from "@/lib/constants";

export default function InstructionsPage() {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-navy-900 text-white border-b border-navy-800 sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 text-sm text-navy-100 hover:text-white">
            <ArrowLeft className="w-4 h-4" />
            Back to Portal Home
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="px-3.5 py-1.5 text-sm font-medium bg-accent-600 hover:bg-accent-500 rounded-lg transition-colors"
            >
              Evaluator Login
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto w-full px-4 sm:px-6 py-10 space-y-8">
        <div className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8 shadow-sm">
          <div className="flex items-center gap-2.5 text-accent-600 text-sm font-semibold mb-2">
            <BookOpen className="w-4 h-4" />
            Official Evaluator Guide
          </div>
          <h1 className="font-serif text-3xl font-semibold text-navy-900">
            Instructions &amp; Scoring Rubric
          </h1>
          <p className="mt-3 text-slate-600 leading-relaxed">
            You will evaluate <strong>60 image quartets</strong>. Each quartet displays four
            side-by-side images labeled <strong>A, B, C, and D</strong> in randomized positions.
            Please follow the instructions below honestly and independently.
          </p>

          <div className="mt-6 rounded-lg bg-accent-50 border border-accent-200 p-5">
            <h2 className="font-semibold text-navy-900 mb-2">Essential Guidelines</h2>
            <ul className="space-y-1.5 text-sm text-slate-700 list-disc list-inside">
              <li>Judge each image (A, B, C, and D) independently.</li>
              <li>Focus on artistic style rather than subject alone.</li>
              <li>Sunflowers or starry skies do not automatically indicate Van Gogh style.</li>
              <li>Do not try to guess how any image was generated.</li>
              <li>Do not discuss ratings with other evaluators until everyone has submitted.</li>
              <li>There are no right or wrong subjective ratings.</li>
              <li>Complete all 12 scores and the forced-choice question for each quartet.</li>
            </ul>
          </div>
        </div>

        <div className="space-y-5">
          {[RUBRIC.vgStyle, RUBRIC.subject, RUBRIC.artifacts].map((criterion, idx) => (
            <section
              key={criterion.key}
              className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4"
            >
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-accent-600">
                  Criterion {idx + 1}
                </div>
                <h2 className="text-xl font-semibold text-navy-900 mt-0.5">{criterion.title}</h2>
                <p className="text-sm text-slate-600 mt-1">{criterion.question}</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {criterion.options.map((opt) => (
                  <div
                    key={opt.value}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-4"
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded bg-navy-900 text-white text-xs font-bold flex items-center justify-center">
                        {opt.value}
                      </span>
                      <span className="font-semibold text-navy-900">{opt.label}</span>
                    </div>
                    <p className="text-xs text-slate-600 mt-2 leading-relaxed">{opt.detail}</p>
                  </div>
                ))}
              </div>
              {criterion.guidance.length > 0 && (
                <div className="pt-1 text-xs text-slate-600">
                  <strong className="text-slate-800">What to consider:</strong>{" "}
                  {criterion.guidance.join(" · ")}
                </div>
              )}
            </section>
          ))}
        </div>

        <section className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-3">
          <h2 className="text-lg font-semibold text-navy-900 flex items-center gap-2">
            <Eye className="w-5 h-5 text-accent-600" />
            Forced-Choice Question &amp; Special Cases
          </h2>
          <p className="text-sm text-slate-700 leading-relaxed">
            For each quartet, choose which single panel (<strong>A</strong>, <strong>B</strong>,{" "}
            <strong>C</strong>, or <strong>D</strong>) most closely resembles Van Gogh&apos;s
            artistic style. Choose <strong>TIE</strong> if no panel displays noticeable Van Gogh
            style or if two or more panels are genuinely indistinguishable at the top.
          </p>
          <div className="rounded-lg bg-amber-50 border border-amber-200 p-4 text-sm text-amber-950 space-y-1">
            <div className="font-semibold">Black-Frame Rule</div>
            <p>
              If any panel appears completely solid black, assign:{" "}
              <strong>Style = 0</strong>, <strong>Subject = 0</strong>,{" "}
              <strong>Artifacts = 3</strong>, and write{" "}
              <code className="px-1.5 py-0.5 rounded bg-amber-100 text-xs font-mono">
                black frame
              </code>{" "}
              in the optional Notes field. Do not pick a black frame as the most Van Gogh panel.
            </p>
          </div>
        </section>

        <section className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
          <h2 className="text-lg font-semibold text-navy-900 flex items-center gap-2">
            <Palette className="w-5 h-5 text-accent-600" />
            Van Gogh Style Reference Examples
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
        </section>
      </main>
    </div>
  );
}
