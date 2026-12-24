import Link from "next/link";

import { Toast } from "@/app/components/toast";

export const dynamic = "force-dynamic";

type ForgotPasswordPageProps = {
  searchParams?: Promise<{
    toast?: string;
    type?: "success" | "error" | "info";
  }>;
};

const forgotMessages: Record<string, string> = {
  requested:
    "If an account exists for that email, you will receive password reset instructions shortly.",
};

export default async function ForgotPasswordPage({ searchParams }: ForgotPasswordPageProps) {
  const params = await searchParams;
  const toastCode = params?.toast;
  const toastMessage = toastCode ? forgotMessages[toastCode] : undefined;

  return (
    <main className="auth-garden min-h-screen px-4 py-8 text-stone-900 sm:px-6 sm:py-12">
      {toastMessage ? <Toast message={toastMessage} tone={params?.type ?? "info"} /> : null}
      <div className="auth-card mx-auto max-w-md bg-white px-6 pb-7 sm:px-8 sm:pb-8">
        <p className="text-sm font-semibold text-emerald-700">Password reset</p>
        <h1 className="mt-1 font-[family:var(--font-display)] text-3xl font-bold leading-tight text-stone-900">Forgot password?</h1>
        <p className="mt-2 text-sm leading-6 text-stone-600">
          Enter your account email and we&apos;ll send a reset link if the address is registered.
        </p>

        <form action="/api/auth/forgot-password" method="post" className="mt-6 grid gap-4">
          <label className="grid gap-2 text-sm text-stone-700">
            <span className="font-medium text-stone-700">Email</span>
            <input
              type="email"
              name="email"
              required
              className="rounded-2xl border border-stone-900/10 bg-[#F6F3EA] px-4 py-3 outline-none transition focus:border-[#2F7A4A] focus:ring-2 focus:ring-[#57B374]/30"
            />
          </label>

          <button
            type="submit"
            className="mt-2 rounded-full bg-[#1F3A2A] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#2F7A4A]"
          >
            Send Reset Link
          </button>
        </form>

        <p className="mt-6 text-sm text-stone-600">
          Remembered your password?{" "}
          <Link href="/login" className="font-medium text-emerald-950">
            Back to login
          </Link>
        </p>
      </div>
    </main>
  );
}
