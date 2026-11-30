"use client"

import React, { useState } from "react"
import Link from "next/link"
import {
  Ticket,
  Plus,
  Calendar,
  Percent,
  IndianRupee,
  Users,
  ShoppingBag,
  CheckCircle2,
  AlertCircle,
  List,
} from "lucide-react"
import { motion, AnimatePresence } from "motion/react"
import axios from "axios"

const EMPTY_FORM = {
  code: "",
  discountType: "percentage" as "percentage" | "fixed",
  discountValue: "",
  expiryDate: "",
  usageLimit: "",
  minPurchase: "",
}

// today's date as YYYY-MM-DD in the viewer's timezone (for the date picker's min)
const todayStr = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

export default function Coupons() {
  const [loading, setLoading] = useState(false)
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null)
  const [formData, setFormData] = useState(EMPTY_FORM)

  const showToast = (msg: string, type: "success" | "error") => {
    setToast({ msg, type })
    setTimeout(() => setToast(null), 3000)
  }

  const validate = (): string | null => {
    const code = formData.code.trim()
    if (!/^[A-Z0-9_-]{3,20}$/.test(code)) return "Code must be 3–20 letters/numbers (no spaces)"
    const value = Number(formData.discountValue)
    if (!Number.isFinite(value) || value <= 0) return "Discount value must be greater than 0"
    if (formData.discountType === "percentage" && value > 100) return "Percentage discount can't be more than 100"
    if (!formData.expiryDate) return "Choose an expiry date"
    if (formData.expiryDate < todayStr()) return "Expiry date can't be in the past"
    if (formData.usageLimit !== "") {
      const limit = Number(formData.usageLimit)
      if (!Number.isInteger(limit) || limit < 1) return "Usage limit must be a whole number (1 or more)"
    }
    if (formData.minPurchase !== "") {
      const min = Number(formData.minPurchase)
      if (!Number.isFinite(min) || min < 0) return "Minimum purchase can't be negative"
    }
    return null
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const error = validate()
    if (error) return showToast(error, "error")

    setLoading(true)
    try {
      await axios.post("/api/admin/coupons", {
        code: formData.code.trim(),
        discountType: formData.discountType,
        discountValue: Number(formData.discountValue),
        expiryDate: formData.expiryDate,
        // empty = unlimited uses / no minimum
        usageLimit: formData.usageLimit === "" ? null : Number(formData.usageLimit),
        minPurchase: formData.minPurchase === "" ? 0 : Number(formData.minPurchase),
      })
      showToast("Coupon created successfully!", "success")
      setFormData(EMPTY_FORM)
    } catch (err) {
      const msg = axios.isAxiosError(err) ? err.response?.data?.message : null
      showToast(msg || "Failed to create coupon", "error")
    } finally {
      setLoading(false)
    }
  }

  const inputClass =
    "w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-[#F2541B] focus:ring-4 focus:ring-[#FFF1EA] transition-all bg-gray-50/50"
  const labelClass = "block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 ml-1"
  const hintClass = "mt-1.5 ml-1 text-[11px] text-gray-400"

  return (
    <div className="max-w-4xl mx-auto p-4 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-[#FFF1EA] rounded-2xl flex items-center justify-center">
            <Ticket className="w-6 h-6 text-[#F2541B]" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Create New Coupon</h1>
            <p className="text-xs text-gray-400">Set up discounts and promotional offers</p>
          </div>
        </div>
        <Link
          href="/admin/coupons/all-coupons"
          className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-[#F2541B] border border-[#F2541B]/30 hover:bg-[#FFF1EA] rounded-xl transition-all"
        >
          <List className="w-4 h-4" /> All Coupons
        </Link>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-white border border-gray-100 p-5 sm:p-8 rounded-3xl shadow-sm"
      >
        {/* Coupon Code */}
        <div className="md:col-span-2">
          <label className={labelClass}>Coupon Code</label>
          <div className="relative">
            <Ticket className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="e.g. SUMMER50"
              maxLength={20}
              className={`${inputClass} font-mono uppercase text-base font-bold`}
              value={formData.code}
              onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase().replace(/\s/g, "") })}
            />
          </div>
        </div>

        {/* Discount Type */}
        <div>
          <label className={labelClass}>Discount Type</label>
          <div className="flex gap-2 p-1 bg-gray-100 rounded-xl">
            {(["percentage", "fixed"] as const).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setFormData({ ...formData, discountType: type })}
                className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${
                  formData.discountType === type ? "bg-white text-[#F2541B] shadow-sm" : "text-gray-400 hover:text-gray-600"
                }`}
              >
                {type === "percentage" ? "Percentage (%)" : "Fixed Amount (₹)"}
              </button>
            ))}
          </div>
        </div>

        {/* Discount Value */}
        <div>
          <label className={labelClass}>Discount Value</label>
          <div className="relative">
            {formData.discountType === "percentage" ? (
              <Percent className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            ) : (
              <IndianRupee className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            )}
            <input
              type="number"
              min={1}
              max={formData.discountType === "percentage" ? 100 : undefined}
              placeholder={formData.discountType === "percentage" ? "e.g. 10" : "e.g. 50"}
              className={inputClass}
              value={formData.discountValue}
              onChange={(e) => setFormData({ ...formData, discountValue: e.target.value })}
            />
          </div>
        </div>

        {/* Expiry Date */}
        <div>
          <label className={labelClass}>Expiry Date</label>
          <div className="relative">
            <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="date"
              min={todayStr()}
              className={inputClass}
              value={formData.expiryDate}
              onChange={(e) => setFormData({ ...formData, expiryDate: e.target.value })}
            />
          </div>
          <p className={hintClass}>Valid till the end of this day</p>
        </div>

        {/* Usage Limit */}
        <div>
          <label className={labelClass}>Usage Limit</label>
          <div className="relative">
            <Users className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="number"
              min={1}
              placeholder="Total uses allowed"
              className={inputClass}
              value={formData.usageLimit}
              onChange={(e) => setFormData({ ...formData, usageLimit: e.target.value })}
            />
          </div>
          <p className={hintClass}>Leave empty for unlimited uses</p>
        </div>

        {/* Minimum Purchase */}
        <div className="md:col-span-2">
          <label className={labelClass}>Minimum Purchase (₹)</label>
          <div className="relative">
            <ShoppingBag className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="number"
              min={0}
              placeholder="e.g. 499"
              className={inputClass}
              value={formData.minPurchase}
              onChange={(e) => setFormData({ ...formData, minPurchase: e.target.value })}
            />
          </div>
          <p className={hintClass}>Leave empty for no minimum</p>
        </div>

        {/* Action Button */}
        <div className="md:col-span-2 pt-4">
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#F2541B] hover:bg-[#D9430E] text-white py-4 rounded-2xl font-bold flex items-center justify-center gap-2 transition-all disabled:opacity-50"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <>
                <Plus className="w-5 h-5" />
                Create Coupon
              </>
            )}
          </button>
        </div>
      </form>

      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 20, x: "-50%" }}
            animate={{ opacity: 1, y: 0, x: "-50%" }}
            exit={{ opacity: 0, scale: 0.95, x: "-50%" }}
            className={`fixed bottom-10 left-1/2 z-50 flex items-center gap-3 bg-white border px-6 py-4 rounded-2xl shadow-2xl w-[calc(100%-32px)] max-w-sm ${
              toast.type === "success" ? "border-[#F2541B]/30" : "border-red-200"
            }`}
          >
            {toast.type === "success" ? (
              <CheckCircle2 className="w-5 h-5 shrink-0 text-[#F2541B]" />
            ) : (
              <AlertCircle className="w-5 h-5 shrink-0 text-red-500" />
            )}
            <span className="text-sm font-bold text-gray-800">{toast.msg}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
