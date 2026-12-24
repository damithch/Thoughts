import Link from "next/link";

import { Toast } from "@/app/components/toast";

export const dynamic = "force-dynamic";

type ResetPasswordPageProps = {
  searchParams?: Promise<{
    token?: string;
    toast?: string;
    type?: "success" | "error" | "info";
  }>;
};

const resetMessages: Record<string, string> = {
  invalid_link: "The password reset link is invalid.",
  invalid_password: "Use a password with at least 8 characters and ensure both entries match.",
  invalid_or_expired: "This password reset link is invalid, expired, or already used.",
};

export default async function ResetPasswordPage({ searchParams }: ResetPasswordPageProps) {
  const params = await searchParams;
  const token = params?.token?.trim() ?? "";
  const toastCode = params?.toast;
  const toastMessage = toastCode ? resetMessages[toastCode] : undefined;

  return (
    <main className="auth-garden min-h-screen px-4 py-8 text-stone-900 sm:px-6 sm:py-12">
      {toastMessage ? <Toast message={toastMessage} tone={params?.type ?? "error"} /> : null}
      <div className="auth-card mx-auto max-w-md bg-white px-6 pb-7 sm:px-8 sm:pb-8">
        <p className="text-sm font-semibold text-emerald-700">Password reset</p>
        <h1 className="mt-1 font-[family:var(--font-display)] text-3xl font-bold leading-tight text-stone-900">Set a new password.</h1>
        <p className="mt-2 text-sm leading-6 text-stone-600">
          Choose a new password with at least 8 characters.
        </p>

        {token ? (
          <form action="/api/auth/reset-password" method="post" className="mt-6 grid gap-4">
            <input type="hidden" name="token" value={token} />

            <label className="grid gap-2 text-sm text-stone-700">
              <span className="font-medium text-stone-700">New password</span>
              <input
                type="password"
                name="password"
                minLength={8}
                required
                className="rounded-2xl border border-stone-900/10 bg-[#F6F3EA] px-4 py-3 outline-none transition focus:border-[#2F7A4A] focus:ring-2 focus:ring-[#57B374]/30"
              />
            </label>

            <label className="grid gap-2 text-sm text-stone-700">
              <span className="font-medium text-stone-700">Confirm password</span>
              <input
                type="password"
                name="confirmPassword"
                minLength={8}
                required
                className="rounded-2xl border border-stone-900/10 bg-[#F6F3EA] px-4 py-3 outline-none transition focus:border-[#2F7A4A] focus:ring-2 focus:ring-[#57B374]/30"
              />
            </label>

            <button
              type="submit"
              className="mt-2 rounded-full bg-[#1F3A2A] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#2F7A4A]"
            >
              Update Password
            </button>
          </form>
        ) : (
          <p className="mt-8 rounded-2xl border border-amber-600/20 bg-amber-50/70 px-4 py-3 text-sm text-amber-900">
            This reset link is incomplete. Request a new password reset email.
          </p>
        )}

        <p className="mt-6 text-sm text-stone-600">
          Need a new link?{" "}
          <Link href="/forgot-password" className="font-medium text-emerald-950">
            Request password reset
          </Link>
        </p>
      </div>
    </main>
  );
}
