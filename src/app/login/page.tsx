"use client";

import { ArrowLeft, Eye, KeyRound, User } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export default function EvaluatorLoginPage() {
  const router = useRouter();
  const [userId, setUserId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: userId.trim(), password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Unable to sign in. Please check your credentials.");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <header className="bg-navy-900 text-white border-b border-navy-800">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 text-sm text-navy-100 hover:text-white">
            <ArrowLeft className="w-4 h-4" />
            Portal Home
          </Link>
          <Link href="/admin/login" className="text-xs text-navy-200 hover:text-white">
            Administrator Login →
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-lg overflow-hidden">
          <div className="bg-navy-900 text-white px-7 py-6">
            <div className="w-10 h-10 rounded-lg bg-accent-600 flex items-center justify-center mb-3">
              <Eye className="w-5 h-5" />
            </div>
            <h1 className="font-serif text-2xl font-semibold">Evaluator Login</h1>
            <p className="text-sm text-navy-200 mt-1">
              Sign in with the User ID and password provided by the study administrator.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="p-7 space-y-5">
            {error && (
              <div
                role="alert"
                className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="user_id" className="block text-sm font-medium text-slate-700">
                Assigned User ID
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="user_id"
                  name="user_id"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  value={userId}
                  onChange={(e) => setUserId(e.target.value)}
                  placeholder="e.g. rahul_kumar_4821"
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-300 text-sm focus:border-accent-500"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="password" className="block text-sm font-medium text-slate-700">
                Password / Access Code
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your assigned password"
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-300 text-sm focus:border-accent-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-lg bg-accent-600 hover:bg-accent-700 text-white font-semibold text-sm transition-colors disabled:opacity-60"
            >
              {loading ? "Signing in..." : "Sign In to Evaluation"}
            </button>

            <p className="text-xs text-slate-500 text-center leading-relaxed">
              Accounts are issued exclusively by the research administrator. If you need assistance
              or a password reset, please contact the study lead.
            </p>
          </form>
        </div>
      </main>
    </div>
  );
}
