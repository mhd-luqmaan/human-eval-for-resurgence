"use client";

import { BookOpen, ClipboardCheck, Eye, Palette } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { InstructionsModal, StyleExamplesModal } from "./InstructionsModal";
import { LogoutButton } from "./LogoutButton";

export function EvaluatorNav({
  fullName,
  completedCount,
  totalCount,
  activePage,
}: {
  fullName: string;
  completedCount?: number;
  totalCount?: number;
  activePage: "dashboard" | "evaluate" | "review";
}) {
  const [showInstructions, setShowInstructions] = useState(false);
  const [showStyleGuide, setShowStyleGuide] = useState(false);

  return (
    <>
      <header className="bg-navy-900 text-white border-b border-navy-800 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/dashboard" className="flex items-center gap-2 shrink-0">
              <div className="w-7 h-7 rounded-md bg-accent-600 flex items-center justify-center">
                <Eye className="w-4 h-4 text-white" />
              </div>
              <span className="font-semibold text-sm hidden md:inline">
                Human Evaluation Portal
              </span>
            </Link>
            <span className="hidden sm:inline text-navy-600">|</span>
            <span className="text-xs text-navy-200 truncate hidden sm:inline">{fullName}</span>
          </div>

          <nav className="flex items-center gap-1 sm:gap-2">
            {typeof completedCount === "number" && typeof totalCount === "number" && (
              <span className="hidden lg:inline-flex items-center px-2.5 py-1 rounded-full bg-navy-800 border border-navy-700 text-xs text-accent-200 font-medium mr-1">
                {completedCount} / {totalCount} done
              </span>
            )}
            <Link
              href="/dashboard"
              className={`px-2.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                activePage === "dashboard"
                  ? "bg-white/15 text-white"
                  : "text-navy-200 hover:bg-white/10 hover:text-white"
              }`}
            >
              Dashboard
            </Link>
            <Link
              href="/evaluate"
              className={`px-2.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                activePage === "evaluate"
                  ? "bg-white/15 text-white"
                  : "text-navy-200 hover:bg-white/10 hover:text-white"
              }`}
            >
              Evaluate
            </Link>
            <Link
              href="/review"
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                activePage === "review"
                  ? "bg-accent-600 text-white"
                  : "text-navy-200 hover:bg-white/10 hover:text-white"
              }`}
            >
              <ClipboardCheck className="w-3.5 h-3.5 hidden sm:inline" />
              Review
            </Link>
            <button
              type="button"
              onClick={() => setShowStyleGuide(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs sm:text-sm text-navy-200 hover:bg-white/10 hover:text-white transition-colors"
              title="View Van Gogh style reference examples"
            >
              <Palette className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Style Guide</span>
            </button>
            <button
              type="button"
              onClick={() => setShowInstructions(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs sm:text-sm text-navy-200 hover:bg-white/10 hover:text-white transition-colors"
              title="Open Instructions & Rubric"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Instructions</span>
            </button>
            <div className="pl-1 border-l border-navy-700 ml-1">
              <LogoutButton
                redirectTo="/login"
                className="px-2 py-1.5 rounded-lg text-navy-200 hover:text-white hover:bg-white/10 text-xs sm:text-sm"
                label=""
              />
            </div>
          </nav>
        </div>
      </header>

      <InstructionsModal open={showInstructions} onClose={() => setShowInstructions(false)} />
      <StyleExamplesModal open={showStyleGuide} onClose={() => setShowStyleGuide(false)} />
    </>
  );
}
