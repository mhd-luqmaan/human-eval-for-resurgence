import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { RUBRIC, TOTAL_QUARTETS } from "@/lib/constants";

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-white">
      {/* Dark Navy Top Navigation */}
      <header className="bg-navy-900 text-white border-b border-navy-800 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-8 h-8 rounded-lg bg-accent-600 flex items-center justify-center shrink-0">
              <Eye className="w-4 h-4 text-white" />
            </div>
            <div className="leading-tight">
              <div className="font-semibold text-sm sm:text-base tracking-tight">
                Human Evaluation Portal
              </div>
              <div className="text-[11px] text-navy-200 hidden sm:block">
                Academic Research Study
              </div>
            </div>
          </Link>

          <nav className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/instructions"
              className="px-3 py-1.5 text-sm text-navy-100 hover:text-white rounded-lg hover:bg-white/10 transition-colors hidden sm:inline-flex items-center gap-1.5"
            >
              <BookOpen className="w-4 h-4" />
              Instructions
            </Link>
            <Link
              href="/login"
              className="px-3.5 py-1.5 text-sm font-medium bg-accent-600 hover:bg-accent-500 text-white rounded-lg transition-colors"
            >
              Evaluator Login
            </Link>
            <Link
              href="/admin/login"
              className="px-3 py-1.5 text-sm font-medium border border-navy-600 text-navy-100 hover:bg-white/10 hover:text-white rounded-lg transition-colors"
            >
              Admin Login
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="bg-gradient-to-b from-navy-900 via-navy-800 to-navy-900 text-white">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 py-16 sm:py-24 text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-medium text-accent-200 mb-6">
              <ShieldCheck className="w-3.5 h-3.5" />
              Blinded Independent Human Evaluation
            </div>
            <h1 className="font-serif text-3xl sm:text-5xl font-semibold tracking-tight leading-tight">
              Human Evaluation Portal
            </h1>
            <p className="mt-3 text-lg sm:text-2xl text-navy-100 font-light">
              Visual Style and Image Quality Assessment
            </p>
            <p className="mt-6 max-w-2xl mx-auto text-sm sm:text-base text-navy-200 leading-relaxed">
              Thank you for participating in this postgraduate academic study. You will review{" "}
              <strong className="text-white">{TOTAL_QUARTETS} image quartets</strong> (four
              side-by-side images labeled A, B, C, and D) and rate each image independently for
              artistic style fidelity, subject adherence, and visual artifacts. All ratings are
              automatically saved to the cloud so you can pause and resume at any time.
            </p>

            <div className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-3.5">
              <Link
                href="/login"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-accent-600 hover:bg-accent-500 text-white font-semibold shadow-lg shadow-accent-950/30 transition-colors"
              >
                Evaluator Login
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/admin/login"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg border border-navy-500 bg-navy-800/60 hover:bg-navy-700 text-white font-medium transition-colors"
              >
                <Lock className="w-4 h-4 text-navy-200" />
                Admin Login
              </Link>
            </div>

            <div className="mt-10 grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-3xl mx-auto text-left">
              {[
                { label: "Image Quartets", value: `${TOTAL_QUARTETS}` },
                { label: "Total Images", value: `${TOTAL_QUARTETS * 4}` },
                { label: "Estimated Time", value: "25–35 min" },
                { label: "Progress Saving", value: "Automatic" },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-lg bg-white/5 border border-white/10 px-4 py-3"
                >
                  <div className="text-xl font-semibold text-white">{stat.value}</div>
                  <div className="text-xs text-navy-200 mt-0.5">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Evaluation Overview */}
        <section className="max-w-5xl mx-auto px-4 sm:px-6 py-16">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-navy-900">
              How the Evaluation Works
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-600">
              No prior technical or AI background is required. Please use your assigned User ID and
              temporary password provided by the study administrator to begin.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                icon: Eye,
                step: "Step 1",
                title: "Inspect Each Quartet",
                desc: "Examine all four side-by-side panels (A, B, C, and D) carefully. Use zoom, tile magnification, or full-screen mode to inspect fine brushwork and visual details.",
              },
              {
                icon: ClipboardCheck,
                step: "Step 2",
                title: "Rate Three Criteria (0–3)",
                desc: "Score each image independently for Van Gogh Style Fidelity, Subject / Prompt Adherence, and Artifacts, then pick the image that most closely matches Van Gogh's style (or TIE).",
              },
              {
                icon: CheckCircle2,
                step: "Step 3",
                title: "Save, Review & Submit",
                desc: "Every click is saved securely to the cloud. Resume from any device after logging back in, review all 60 quartets, and confirm your final submission.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-6 flex flex-col gap-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="w-10 h-10 rounded-lg bg-accent-50 border border-accent-100 text-accent-700 flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </span>
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="text-base font-semibold text-navy-900">{item.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Scoring Criteria Summary */}
        <section className="bg-slate-50 border-t border-slate-200">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 py-16">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <h2 className="font-serif text-2xl font-semibold text-navy-900">
                  Scoring Rubric Overview
                </h2>
                <p className="mt-1.5 text-sm text-slate-600">
                  Every panel A, B, C, and D is rated on a 0–3 whole-integer scale.
                </p>
              </div>
              <Link
                href="/instructions"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent-600 hover:text-accent-700"
              >
                Read full instructions
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {[RUBRIC.vgStyle, RUBRIC.subject, RUBRIC.artifacts].map((crit, idx) => (
                <div
                  key={crit.key}
                  className="rounded-xl bg-white border border-slate-200 p-5 shadow-sm"
                >
                  <div className="text-xs font-semibold text-accent-600 uppercase tracking-wide">
                    Criterion {idx + 1}
                  </div>
                  <h3 className="text-base font-semibold text-navy-900 mt-1">{crit.title}</h3>
                  <ul className="mt-4 space-y-2 text-xs text-slate-600">
                    {crit.options.map((opt) => (
                      <li key={opt.value} className="flex items-start gap-2">
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-navy-900 text-white font-semibold shrink-0 text-[11px]">
                          {opt.value}
                        </span>
                        <span>
                          <strong className="text-slate-900">{opt.label}</strong>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <div className="mt-8 rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-semibold text-navy-900 mb-2">
                Important Blinding &amp; Independence Reminders
              </h3>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-1.5 text-sm text-slate-600 list-disc list-inside">
                <li>Judge each image independently on its visual merits.</li>
                <li>Focus on artistic brushwork and texture, not subject alone.</li>
                <li>Do not discuss ratings with other evaluators.</li>
                <li>There are no right or wrong subjective ratings.</li>
              </ul>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-navy-950 text-navy-300 border-t border-navy-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <span>Human Evaluation Portal — Postgraduate AI Research Study</span>
          <div className="flex items-center gap-4">
            <Link href="/instructions" className="hover:text-white transition-colors">
              Instructions
            </Link>
            <Link href="/login" className="hover:text-white transition-colors">
              Evaluator Login
            </Link>
            <Link href="/admin/login" className="hover:text-white transition-colors">
              Admin Login
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
