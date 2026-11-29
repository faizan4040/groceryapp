"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import toast from "react-hot-toast";
import { ArrowLeft, Eye, EyeOff, KeyRound, Lock, Mail, MailCheck } from "lucide-react";
import AuthShell, { AuthButton, AuthField, authInput } from "@/components/auth/AuthShell";

/** 6 boxes for the emailed code — supports typing, backspace and pasting the whole code */
function CodeInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] ?? "");

  const set = (i: number, d: string) => {
    const next = digits.slice();
    next[i] = d;
    onChange(next.join("").slice(0, 6));
  };

  return (
    <div className="flex justify-between gap-2" onPaste={(e) => {
      const p = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
      if (p) { e.preventDefault(); onChange(p); refs.current[Math.min(p.length, 5)]?.focus(); }
    }}>
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => { refs.current[i] = el; }}
          value={d}
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          maxLength={1}
          aria-label={`Digit ${i + 1}`}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, "").slice(-1);
            set(i, v);
            if (v && i < 5) refs.current[i + 1]?.focus();
          }}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !digits[i] && i > 0) { set(i - 1, ""); refs.current[i - 1]?.focus(); }
            if (e.key === "ArrowLeft" && i > 0) refs.current[i - 1]?.focus();
            if (e.key === "ArrowRight" && i < 5) refs.current[i + 1]?.focus();
          }}
          className="h-14 w-full rounded-xl border border-[#E8DCCB] bg-white text-center text-2xl font-bold text-neutral-900 transition focus:border-[#E4553A] focus:outline-none focus:ring-4 focus:ring-[#E4553A]/12"
        />
      ))}
    </div>
  );
}

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [step, setStep] = useState<"email" | "reset">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [wait, setWait] = useState(0); // seconds until "resend" is allowed

  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  const sendCode = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setError("Enter a valid email address."); return; }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: email.trim() }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setError(data.message || "Could not send the code."); return; }
      toast.success("Code sent — check your inbox (and spam folder).");
      setStep("reset");
      setCode("");
      setWait(60);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const reset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (code.length !== 6) { setError("Enter the 6-digit code from the email."); return; }
    if (password.length < 6) { setError("Your new password must be at least 6 characters."); return; }
    if (password !== confirm) { setError("The two passwords don’t match."); return; }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: email.trim(), code, password }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setError(data.message || "Could not reset your password."); return; }

      // signed straight in with the new password
      const login = await signIn("credentials", { email: data.email || email.trim(), password, redirect: false });
      toast.success("Password updated!");
      router.replace(login && !login.error ? "/" : "/login");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (step === "email") {
    return (
      <AuthShell title="Forgot your password?" subtitle="Enter the email you signed up with and we’ll send you a 6-digit code to reset it.">
        <form onSubmit={sendCode} className="space-y-4" noValidate>
          <AuthField icon={Mail} label="Email">
            <input type="email" autoComplete="email" autoFocus value={email} onChange={(e) => { setEmail(e.target.value); setError(""); }} placeholder="you@example.com" className={authInput} />
          </AuthField>
          {error && <p role="alert" className="rounded-xl bg-[#FDECEA] px-4 py-3 text-sm font-medium text-[#B3261E]">{error}</p>}
          <AuthButton type="submit" loading={loading}>{loading ? "Sending code…" : "Send reset code"}</AuthButton>
        </form>
        <p className="mt-8 text-center text-[15px] text-neutral-600">
          Remembered it? <Link href="/login" className="font-bold text-[#E4553A] hover:underline">Back to login</Link>
        </p>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Check your email"
      subtitle={<>We sent a 6-digit code to <b className="text-neutral-900">{email.trim()}</b>. It expires in 10 minutes.</>}
    >
      <form onSubmit={reset} className="space-y-5" noValidate>
        <div>
          <span className="mb-1.5 flex items-center gap-1.5 text-[13px] font-semibold text-neutral-700"><MailCheck size={15} className="text-[#E4553A]" /> Reset code</span>
          <CodeInput value={code} onChange={(v) => { setCode(v); setError(""); }} />
          <div className="mt-2 flex items-center justify-between text-xs">
            <button type="button" onClick={() => { setStep("email"); setError(""); }} className="inline-flex cursor-pointer items-center gap-1 font-semibold text-neutral-500 hover:text-neutral-900"><ArrowLeft size={13} /> Change email</button>
            {wait > 0
              ? <span className="text-neutral-400">Resend code in {wait}s</span>
              : <button type="button" onClick={() => sendCode()} disabled={loading} className="cursor-pointer font-semibold text-[#E4553A] hover:underline">Resend code</button>}
          </div>
        </div>

        <AuthField icon={Lock} label="New password">
          <input type={show ? "text" : "password"} autoComplete="new-password" value={password} onChange={(e) => { setPassword(e.target.value); setError(""); }} placeholder="At least 6 characters" className={`${authInput} pr-12`} />
          <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"} className="absolute right-3 top-1/2 grid h-8 w-8 -translate-y-1/2 cursor-pointer place-items-center rounded-lg text-neutral-400 hover:text-neutral-700">
            {show ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </AuthField>

        <AuthField icon={KeyRound} label="Confirm new password">
          <input type={show ? "text" : "password"} autoComplete="new-password" value={confirm} onChange={(e) => { setConfirm(e.target.value); setError(""); }} placeholder="Type it again" className={authInput} />
        </AuthField>

        {error && <p role="alert" className="rounded-xl bg-[#FDECEA] px-4 py-3 text-sm font-medium text-[#B3261E]">{error}</p>}

        <AuthButton type="submit" loading={loading}>{loading ? "Updating…" : "Reset password & log in"}</AuthButton>
      </form>
    </AuthShell>
  );
}
