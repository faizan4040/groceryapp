"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import toast from "react-hot-toast";
import { Check, Phone, ShoppingBag, Store } from "lucide-react";
import AuthShell, { AuthButton, AuthField, authInput } from "@/components/auth/AuthShell";

/**
 * Shown once after a Google sign-up: collects the mobile number.
 * Everyone becomes a customer. The "Store owner (admin)" option appears only
 * while the store has no admin yet — the server enforces the same rule.
 */
export default function EditRoleMobile() {
  const router = useRouter();
  const { data: session, update } = useSession();
  const [mobile, setMobile] = useState("");
  const [role, setRole] = useState<"user" | "admin">("user");
  const [adminOpen, setAdminOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    fetch("/api/check-for-admin")
      .then((r) => r.json())
      .then((d) => { if (alive) setAdminOpen(d?.success === true && d.adminExist === false); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!/^[6-9]\d{9}$/.test(mobile)) { setError("Enter a valid 10-digit mobile number"); return; }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/user/edit-role-mobile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mobile, role: adminOpen ? role : "user" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setError(data.message || "Could not save your details."); return; }

      await update({ role: data.user.role, mobile: data.user.mobile });
      toast.success("You're all set!");
      router.replace(data.user.role === "admin" ? "/admin/dashboard" : "/");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const firstName = session?.user?.name?.split(" ")[0];

  return (
    <AuthShell
      back={false}
      title={firstName ? `Almost there, ${firstName}!` : "Complete your profile"}
      subtitle="Add your mobile number so we can update you about deliveries."
    >
      <form onSubmit={submit} className="space-y-5" noValidate>
        {adminOpen && (
          <div>
            <span className="mb-2 block text-[13px] font-semibold text-neutral-700">Account type</span>
            <div className="grid grid-cols-2 gap-3">
              {([
                { id: "user", title: "Customer", text: "Shop & order masala", Icon: ShoppingBag },
                { id: "admin", title: "Store owner", text: "Manage the store", Icon: Store },
              ] as const).map(({ id, title, text, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setRole(id)}
                  aria-pressed={role === id}
                  className={`relative cursor-pointer rounded-2xl border-2 bg-white p-4 text-left transition ${role === id ? "border-[#E4553A] shadow-[0_10px_24px_-14px_rgba(228,85,58,0.7)]" : "border-[#E8DCCB] hover:border-neutral-400"}`}
                >
                  <span className={`grid h-10 w-10 place-items-center rounded-xl ${role === id ? "bg-[#E4553A] text-white" : "bg-[#FBF3E6] text-neutral-700"}`}><Icon size={19} /></span>
                  <span className="mt-3 block font-bold text-neutral-900">{title}</span>
                  <span className="block text-xs text-neutral-500">{text}</span>
                  {role === id && <span className="absolute right-3 top-3 grid h-5 w-5 place-items-center rounded-full bg-[#E4553A] text-white"><Check size={12} strokeWidth={3} /></span>}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-neutral-500">The store-owner option is only available until the first owner account is created.</p>
          </div>
        )}

        <AuthField icon={Phone} label="Mobile number">
          <span className="pointer-events-none absolute left-11 top-1/2 -translate-y-1/2 text-[15px] font-semibold text-neutral-500">+91</span>
          <input
            type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={10} autoFocus
            value={mobile} onChange={(e) => { setMobile(e.target.value.replace(/\D/g, "").slice(0, 10)); setError(""); }}
            placeholder="98765 43210" className={`${authInput} pl-[4.6rem]`}
          />
        </AuthField>

        {error && <p role="alert" className="rounded-xl bg-[#FDECEA] px-4 py-3 text-sm font-medium text-[#B3261E]">{error}</p>}

        <AuthButton type="submit" loading={loading}>{loading ? "Saving…" : "Continue"}</AuthButton>

        <p className="text-center text-sm text-neutral-500">
          {session?.user?.email && <>Signed in as <b className="text-neutral-700">{session.user.email}</b> · </>}
          <button type="button" onClick={() => signOut({ callbackUrl: "/login" })} className="cursor-pointer font-semibold text-[#E4553A] hover:underline">Not you?</button>
        </p>
      </form>
    </AuthShell>
  );
}
