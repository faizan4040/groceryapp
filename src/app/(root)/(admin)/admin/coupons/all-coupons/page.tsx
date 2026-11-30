"use client"

import React, { useState, useEffect, useCallback } from "react"
import Link from "next/link"
import { Ticket, Trash2, Copy, Check, Search, AlertCircle, Clock, Plus, RotateCw, Ban } from "lucide-react"
import { motion } from "motion/react"
import axios from "axios"

interface Coupon {
  _id: string
  code: string
  discountType: "percentage" | "fixed"
  discountValue: number
  expiryDate: string
  usageLimit: number | null
  usedCount: number
  minPurchase: number
  isActive?: boolean
}

type Status = "active" | "expired" | "usedUp" | "inactive"
type FilterValue = "all" | Status

const hasLimit = (c: Coupon) => c.usageLimit != null && c.usageLimit > 0

function statusOf(c: Coupon): Status {
  if (c.isActive === false) return "inactive"
  if (new Date(c.expiryDate) < new Date()) return "expired"
  if (hasLimit(c) && c.usedCount >= (c.usageLimit as number)) return "usedUp"
  return "active"
}

const STATUS_BADGE: Record<Status, { label: string; className: string; Icon: typeof Check }> = {
  active: { label: "Active", className: "bg-[#FFF1EA] text-[#F2541B] border-[#F2541B]/20", Icon: Check },
  expired: { label: "Expired", className: "bg-red-50 text-red-600 border-red-100", Icon: AlertCircle },
  usedUp: { label: "Used up", className: "bg-amber-50 text-amber-700 border-amber-100", Icon: Ban },
  inactive: { label: "Inactive", className: "bg-gray-100 text-gray-500 border-gray-200", Icon: Ban },
}

const FILTERS: { value: FilterValue; label: string }[] = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "expired", label: "Expired" },
  { value: "usedUp", label: "Used up" },
]

export default function CouponsShow() {
  const [coupons, setCoupons] = useState<Coupon[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState<FilterValue>("all")
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const fetchCoupons = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const { data } = await axios.get("/api/admin/coupons")
      setCoupons(data.coupons || [])
    } catch (err) {
      const msg = axios.isAxiosError(err) ? err.response?.data?.message : null
      setError(msg || "Couldn't load coupons")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchCoupons()
  }, [fetchCoupons])

  const handleCopy = async (code: string, id: string) => {
    try {
      await navigator.clipboard.writeText(code)
      setCopiedId(id)
      setTimeout(() => setCopiedId(null), 2000)
    } catch {
      /* clipboard blocked — ignore */
    }
  }

  const handleDelete = async (id: string, code: string) => {
    if (!window.confirm(`Delete coupon ${code}? This can't be undone.`)) return
    setDeletingId(id)
    try {
      await axios.delete(`/api/admin/coupons/${id}`)
      setCoupons((prev) => prev.filter((c) => c._id !== id))
    } catch (err) {
      const msg = axios.isAxiosError(err) ? err.response?.data?.message : null
      alert(msg || "Delete failed")
    } finally {
      setDeletingId(null)
    }
  }

  const q = search.trim().toLowerCase()
  const filteredCoupons = coupons.filter(
    (c) => c.code.toLowerCase().includes(q) && (filter === "all" || statusOf(c) === filter),
  )

  const thClass = "px-6 py-4 text-left text-[11px] font-bold text-gray-400 uppercase tracking-widest whitespace-nowrap"

  return (
    <div className="w-full space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-[#FFF1EA] rounded-2xl flex items-center justify-center">
            <Ticket className="w-6 h-6 text-[#F2541B]" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">All Coupons</h1>
            <p className="text-xs text-gray-400">
              {loading ? "Loading…" : `${coupons.length} coupon${coupons.length === 1 ? "" : "s"}`}
            </p>
          </div>
        </div>
        <Link
          href="/admin/coupons"
          className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#F2541B] hover:bg-[#D9430E] rounded-xl transition-all"
        >
          <Plus className="w-4 h-4" /> New Coupon
        </Link>
      </div>

      {/* Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-gray-100 shadow-sm">
        <div className="relative w-full sm:w-96">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search by coupon code..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 text-sm bg-gray-50 border border-transparent focus:border-[#F2541B] focus:bg-white rounded-xl outline-none transition-all"
          />
        </div>
        <div className="flex gap-1 p-1 bg-gray-100 rounded-xl overflow-x-auto">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setFilter(f.value)}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg whitespace-nowrap transition-all ${
                filter === f.value ? "bg-white text-[#F2541B] shadow-sm" : "text-gray-500 hover:text-gray-700"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table Container */}
      <div className="bg-white border border-gray-100 rounded-3xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-190">
            <thead className="bg-gray-50/50 border-b border-gray-100">
              <tr>
                <th className={thClass}>Coupon Details</th>
                <th className={thClass}>Discount</th>
                <th className={thClass}>Usage</th>
                <th className={thClass}>Expiry</th>
                <th className={thClass}>Status</th>
                <th className={thClass + " text-right"}>Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {loading ? (
                [...Array(3)].map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td colSpan={6} className="px-6 py-8">
                      <div className="h-10 bg-gray-100 rounded-xl w-full" />
                    </td>
                  </tr>
                ))
              ) : error ? (
                <tr>
                  <td colSpan={6} className="px-6 py-16 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <AlertCircle className="w-10 h-10 text-red-400" />
                      <p className="text-sm font-medium text-gray-600">{error}</p>
                      <button
                        onClick={fetchCoupons}
                        className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-[#F2541B] border border-[#F2541B]/30 hover:bg-[#FFF1EA] rounded-xl"
                      >
                        <RotateCw className="w-4 h-4" /> Try again
                      </button>
                    </div>
                  </td>
                </tr>
              ) : filteredCoupons.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-20 text-center">
                    <div className="flex flex-col items-center opacity-40">
                      <Ticket className="w-12 h-12 mb-2" />
                      <p className="text-sm font-medium">
                        {coupons.length === 0 ? "No coupons yet" : "No coupons match your search"}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredCoupons.map((coupon) => {
                  const status = statusOf(coupon)
                  const badge = STATUS_BADGE[status]
                  const limited = hasLimit(coupon)
                  const pct = limited ? Math.min(100, (coupon.usedCount / (coupon.usageLimit as number)) * 100) : 0
                  return (
                    <motion.tr
                      layout
                      key={coupon._id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="group hover:bg-gray-50/50 transition-colors"
                    >
                      {/* Code & Min Purchase */}
                      <td className="px-6 py-5">
                        <div className="flex items-center gap-3">
                          <div className="bg-gray-900 text-white px-3 py-1.5 rounded-lg font-mono text-sm font-bold flex items-center gap-2">
                            {coupon.code}
                            <button
                              onClick={() => handleCopy(coupon.code, coupon._id)}
                              className="hover:text-[#F2541B] transition-colors"
                              aria-label={`Copy ${coupon.code}`}
                            >
                              {copiedId === coupon._id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                            </button>
                          </div>
                          <div className="flex flex-col">
                            <span className="text-[10px] font-bold text-gray-400 uppercase whitespace-nowrap">Min Purchase</span>
                            <span className="text-xs font-semibold text-gray-700">
                              {coupon.minPurchase > 0 ? `₹${coupon.minPurchase}` : "None"}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Discount Value */}
                      <td className="px-6 py-5">
                        <span className="text-sm font-bold text-gray-800 whitespace-nowrap">
                          {coupon.discountType === "percentage" ? `${coupon.discountValue}% Off` : `₹${coupon.discountValue} Off`}
                        </span>
                      </td>

                      {/* Usage */}
                      <td className="px-6 py-5">
                        <div className="w-32">
                          <div className="flex justify-between text-[10px] font-bold text-gray-500 mb-1">
                            <span>{coupon.usedCount} used</span>
                            <span>{limited ? `${coupon.usageLimit} limit` : "Unlimited"}</span>
                          </div>
                          {limited && (
                            <div className="h-1.5 w-full bg-gray-100 rounded-full overflow-hidden">
                              <div className="h-full bg-[#F2541B] rounded-full" style={{ width: `${pct}%` }} />
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Date */}
                      <td className="px-6 py-5">
                        <div className="flex items-center gap-2 text-gray-600">
                          <Clock className="w-3.5 h-3.5 text-gray-400" />
                          <span className="text-xs font-medium whitespace-nowrap">
                            {new Date(coupon.expiryDate).toLocaleDateString("en-GB", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })}
                          </span>
                        </div>
                      </td>

                      {/* Status Badge */}
                      <td className="px-6 py-5">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold border uppercase whitespace-nowrap ${badge.className}`}
                        >
                          <badge.Icon className="w-3 h-3" /> {badge.label}
                        </span>
                      </td>

                      {/* Actions — always visible on touch screens, on hover for desktop */}
                      <td className="px-6 py-5 text-right">
                        <div className="flex items-center justify-end gap-2 md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100 transition-opacity">
                          <button
                            onClick={() => handleDelete(coupon._id, coupon.code)}
                            disabled={deletingId === coupon._id}
                            className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all disabled:opacity-40"
                            aria-label={`Delete ${coupon.code}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </motion.tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Info */}
        <div className="px-6 py-4 bg-gray-50/50 border-t border-gray-100">
          <p className="text-[11px] text-gray-400 font-medium italic">
            * Expired and used-up coupons are automatically hidden from customer checkout.
          </p>
        </div>
      </div>
    </div>
  )
}
