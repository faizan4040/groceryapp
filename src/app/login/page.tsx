"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import toast from "react-hot-toast";
import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import AuthShell, { AuthButton, AuthField, GoogleIcon, OrDivider, authInput } from "@/components/auth/AuthShell";

/** where to go after login: ?callbackUrl=/something (same-site paths only) */
const nextPath = () => {
  const cb = new URLSearchParams(window.location.search).get("callbackUrl") || "/";
  return cb.startsWith("/") && !cb.startsWith("//") ? cb : "/";
};

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!email.trim() || !password) { setError("Please enter your email and password."); return; }

    setLoading(true);
    try {
      const res = await signIn("credentials", { email: email.trim(), password, redirect: false });
      if (!res || res.error) {
        setError("Incorrect email or password. If you signed up with Google, use “Continue with Google”.");
        return;
      }
      toast.success("Welcome back!");
      router.replace(nextPath());
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Welcome back" subtitle={<>Log in to track orders, save addresses and check out faster.</>}>
      <button
        type="button"
        onClick={() => { setGoogleLoading(true); signIn("google", { callbackUrl: nextPath() }); }}
        disabled={googleLoading}
        className="flex h-[52px] w-full cursor-pointer items-center justify-center gap-3 rounded-xl border border-[#E8DCCB] bg-white text-[15px] font-semibold text-neutral-800 transition hover:border-neutral-900 disabled:opacity-60"
      >
        {googleLoading ? <span className="h-5 w-5 animate-spin rounded-full border-2 border-neutral-400 border-t-transparent" /> : <GoogleIcon />}
        Continue with Google
      </button>

      <div className="my-6"><OrDivider /></div>

      <form onSubmit={submit} className="space-y-4" noValidate>
        <AuthField icon={Mail} label="Email">
          <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className={authInput} />
        </AuthField>

        <AuthField icon={Lock} label="Password">
          <input type={show ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Your password" className={`${authInput} pr-12`} />
          <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"} className="absolute right-3 top-1/2 grid h-8 w-8 -translate-y-1/2 cursor-pointer place-items-center rounded-lg text-neutral-400 hover:text-neutral-700">
            {show ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </AuthField>

        <div className="-mt-1 text-right">
          <Link href="/forgot-password" className="text-sm font-semibold text-[#E4553A] hover:underline">Forgot password?</Link>
        </div>

        {error && <p role="alert" className="rounded-xl bg-[#FDECEA] px-4 py-3 text-sm font-medium text-[#B3261E]">{error}</p>}

        <AuthButton type="submit" loading={loading}>{loading ? "Logging in…" : "Log in"}</AuthButton>
      </form>

      <p className="mt-8 text-center text-[15px] text-neutral-600">
        New to LazzatBits?{" "}
        <Link href="/register" className="font-bold text-[#E4553A] hover:underline">Create an account</Link>
      </p>
    </AuthShell>
  );
}
