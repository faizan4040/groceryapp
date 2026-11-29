"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import toast from "react-hot-toast";
import { Eye, EyeOff, Lock, Mail, Phone, User } from "lucide-react";
import AuthShell, { AuthButton, AuthField, GoogleIcon, OrDivider, authInput } from "@/components/auth/AuthShell";

type Errors = Partial<Record<"name" | "email" | "mobile" | "password" | "form", string>>;

const strength = (p: string) => {
  let s = 0;
  if (p.length >= 6) s++;
  if (p.length >= 10) s++;
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++;
  if (/\d/.test(p) && /[^A-Za-z0-9]/.test(p)) s++;
  return s; // 0–4
};

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", mobile: "", password: "" });
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errors, setErrors] = useState<Errors>({});

  const set = (k: keyof typeof form, v: string) => { setForm((f) => ({ ...f, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined, form: undefined })); };

  const validate = (): Errors => {
    const e: Errors = {};
    if (!form.name.trim()) e.name = "Please enter your name";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) e.email = "Enter a valid email address";
    if (!/^[6-9]\d{9}$/.test(form.mobile)) e.mobile = "Enter a valid 10-digit mobile number";
    if (form.password.length < 6) e.password = "Use at least 6 characters";
    return e;
  };

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) return;

    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, name: form.name.trim(), email: form.email.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setErrors({ form: data.message || "Could not create your account." }); return; }

      // log straight in — no need to type the password again
      const login = await signIn("credentials", { email: form.email.trim().toLowerCase(), password: form.password, redirect: false });
      toast.success(`Welcome to LazzatBits, ${form.name.trim().split(" ")[0]}!`);
      router.replace(login && !login.error ? "/" : "/login");
      router.refresh();
    } catch {
      setErrors({ form: "Network error. Please try again." });
    } finally {
      setLoading(false);
    }
  };

  const s = strength(form.password);
  const sLabel = ["Too short", "Weak", "Okay", "Good", "Strong"][s];
  const sColor = ["#D4D4D4", "#E4553A", "#F2A33A", "#9BBF3A", "#2E9E5B"][s];

  return (
    <AuthShell title="Create your account" subtitle="Join for faster checkout, order tracking and member-only offers.">
      <button
        type="button"
        onClick={() => { setGoogleLoading(true); signIn("google", { callbackUrl: "/" }); }}
        disabled={googleLoading}
        className="flex h-[52px] w-full cursor-pointer items-center justify-center gap-3 rounded-xl border border-[#E8DCCB] bg-white text-[15px] font-semibold text-neutral-800 transition hover:border-neutral-900 disabled:opacity-60"
      >
        {googleLoading ? <span className="h-5 w-5 animate-spin rounded-full border-2 border-neutral-400 border-t-transparent" /> : <GoogleIcon />}
        Sign up with Google
      </button>

      <div className="my-6"><OrDivider /></div>

      <form onSubmit={submit} className="space-y-4" noValidate>
        <AuthField icon={User} label="Full name" error={errors.name}>
          <input autoComplete="name" value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Your name" className={authInput} />
        </AuthField>

        <AuthField icon={Mail} label="Email" error={errors.email}>
          <input type="email" autoComplete="email" value={form.email} onChange={(e) => set("email", e.target.value)} placeholder="you@example.com" className={authInput} />
        </AuthField>

        <AuthField icon={Phone} label="Mobile number" error={errors.mobile}>
          <span className="pointer-events-none absolute left-11 top-1/2 -translate-y-1/2 text-[15px] font-semibold text-neutral-500">+91</span>
          <input
            type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={10}
            value={form.mobile} onChange={(e) => set("mobile", e.target.value.replace(/\D/g, "").slice(0, 10))}
            placeholder="98765 43210" className={`${authInput} pl-[4.6rem]`}
          />
        </AuthField>

        <AuthField icon={Lock} label="Password" error={errors.password}>
          <input type={show ? "text" : "password"} autoComplete="new-password" value={form.password} onChange={(e) => set("password", e.target.value)} placeholder="At least 6 characters" className={`${authInput} pr-12`} />
          <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide password" : "Show password"} className="absolute right-3 top-1/2 grid h-8 w-8 -translate-y-1/2 cursor-pointer place-items-center rounded-lg text-neutral-400 hover:text-neutral-700">
            {show ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </AuthField>
        {form.password && (
          <div className="-mt-1 flex items-center gap-2">
            <div className="flex flex-1 gap-1">{[1, 2, 3, 4].map((i) => <span key={i} className="h-1.5 flex-1 rounded-full" style={{ background: i <= s ? sColor : "#EDE4D6" }} />)}</div>
            <span className="w-16 text-right text-xs font-semibold" style={{ color: sColor }}>{sLabel}</span>
          </div>
        )}

        {errors.form && (
          <p role="alert" className="rounded-xl bg-[#FDECEA] px-4 py-3 text-sm font-medium text-[#B3261E]">
            {errors.form}{errors.form.includes("log in") && <> <Link href="/login" className="font-bold underline">Log in</Link></>}
          </p>
        )}

        <AuthButton type="submit" loading={loading}>{loading ? "Creating account…" : "Create account"}</AuthButton>
        <p className="text-center text-xs text-neutral-500">
          By continuing you agree to our <Link href="/terms" className="underline">Terms</Link> and <Link href="/privacy" className="underline">Privacy Policy</Link>.
        </p>
      </form>

      <p className="mt-8 text-center text-[15px] text-neutral-600">
        Already have an account?{" "}
        <Link href="/login" className="font-bold text-[#E4553A] hover:underline">Log in</Link>
      </p>
    </AuthShell>
  );
}
