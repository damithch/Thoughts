import Link from "next/link";

import { loginAction } from "@/app/actions";
import { Toast } from "@/app/components/toast";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

type LoginPageProps = {
  searchParams?: Promise<{
    error?: string;
    toast?: string;
    type?: "success" | "error" | "info";
  }>;
};

const loginMessages: Record<string, string> = {
  credentials: "Email or password is incorrect.",
  db: "The database is unavailable right now. Try again in a moment.",
  invalid: "Enter both email and password.",
  password_reset: "Your password was reset. Please sign in with your new password.",
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const currentUser = await getCurrentUser();

  if (currentUser) {
    return (
      <main className="auth-garden min-h-screen px-4 py-8 text-stone-900 sm:px-6 sm:py-12">
        <div className="auth-card mx-auto max-w-md bg-white px-6 pb-7 sm:px-8 sm:pb-8">
          <p className="text-sm font-semibold text-emerald-700">
            Already signed in
          </p>
          <h1 className="mt-1 font-[family:var(--font-display)] text-3xl font-bold leading-tight text-stone-900">
            Welcome back, {currentUser.name}.
          </h1>
          <p className="mt-2 text-sm leading-6 text-stone-600">
            Your session is active. Go back to the journal to add thoughts.
          </p>
          <Link
            href="/"
            className="mt-8 inline-flex rounded-full bg-[#1F3A2A] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#2F7A4A]"
          >
            Go to your garden
          </Link>
        </div>
      </main>
    );
  }

  const params = await searchParams;
  const toastCode = params?.toast ?? params?.error;
  const toastMessage = toastCode ? loginMessages[toastCode] : undefined;

  return (
    <main className="auth-garden min-h-screen px-4 py-8 text-stone-900 sm:px-6 sm:py-12">
      {toastMessage ? <Toast message={toastMessage} tone={params?.type ?? "error"} /> : null}
      <div className="auth-card mx-auto max-w-md bg-white px-6 pb-7 sm:px-8 sm:pb-8">
        <p className="text-sm font-semibold text-emerald-700">
          Welcome back
        </p>
        <h1 className="mt-1 font-[family:var(--font-display)] text-3xl font-bold leading-tight text-stone-900">
          Step back into your garden
        </h1>
        <p className="mt-2 text-sm leading-6 text-stone-600">
          Sign in to tend your tasks and journal.
        </p>

        <form action={loginAction} className="mt-6 grid gap-4">
          <label className="grid gap-2 text-sm text-stone-700">
            <span className="font-medium text-stone-700">
              Email
            </span>
            <input
              type="email"
              name="email"
              required
              className="rounded-2xl border border-stone-900/10 bg-[#F6F3EA] px-4 py-3 outline-none transition focus:border-[#2F7A4A] focus:ring-2 focus:ring-[#57B374]/30"
            />
          </label>

          <label className="grid gap-2 text-sm text-stone-700">
            <span className="font-medium text-stone-700">
              Password
            </span>
            <input
              type="password"
              name="password"
              minLength={8}
              required
              className="rounded-2xl border border-stone-900/10 bg-[#F6F3EA] px-4 py-3 outline-none transition focus:border-[#2F7A4A] focus:ring-2 focus:ring-[#57B374]/30"
            />
          </label>

          <p className="-mt-1 text-right text-sm">
            <Link href="/forgot-password" className="font-medium text-emerald-950">
              Forgot password?
            </Link>
          </p>

          <button
            type="submit"
            className="mt-2 rounded-full bg-[#1F3A2A] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#2F7A4A]"
          >
            Sign in
          </button>
        </form>

        <p className="mt-6 text-sm text-stone-600">
          New here?{" "}
          <Link href="/register" className="font-medium text-emerald-950">
            Create an account
          </Link>
        </p>
      </div>
    </main>
  );
}
