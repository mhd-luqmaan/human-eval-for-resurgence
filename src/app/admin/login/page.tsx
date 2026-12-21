"use client";

import { ArrowLeft, KeyRound, Shield, User } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export default function AdminLoginPage() {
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
      const res = await fetch("/api/auth/admin-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: userId.trim(), password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Invalid administrator credentials.");
        return;
      }
      router.push("/admin");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-100">
      <header className="bg-navy-950 text-white border-b border-navy-800">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 text-sm text-navy-200 hover:text-white">
            <ArrowLeft className="w-4 h-4" />
            Portal Home
          </Link>
          <span className="text-xs font-medium text-amber-300 bg-amber-500/10 border border-amber-400/20 px-2.5 py-1 rounded-full">
            Restricted Access
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden">
          <div className="bg-navy-950 text-white px-7 py-6">
            <div className="w-10 h-10 rounded-lg bg-navy-700 border border-navy-600 flex items-center justify-center mb-3">
              <Shield className="w-5 h-5 text-accent-300" />
            </div>
            <h1 className="font-serif text-2xl font-semibold">Administrator Login</h1>
            <p className="text-sm text-navy-300 mt-1">
              Authorized study investigators only. All sign-ins are audit logged.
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
              <label htmlFor="admin_user_id" className="block text-sm font-medium text-slate-700">
                Administrator ID
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="admin_user_id"
                  name="user_id"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  value={userId}
                  onChange={(e) => setUserId(e.target.value)}
                  placeholder="Enter admin user ID"
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-300 text-sm focus:border-accent-500"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="admin_password" className="block text-sm font-medium text-slate-700">
                Administrator Password
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="admin_password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter admin password"
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-300 text-sm focus:border-accent-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-lg bg-navy-900 hover:bg-navy-800 text-white font-semibold text-sm transition-colors disabled:opacity-60"
            >
              {loading ? "Authenticating..." : "Sign In to Admin Dashboard"}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
