'use client'

import Link from 'next/link'
import { FileSpreadsheet, FileText } from 'lucide-react'
import { Card, inr } from './ui'
import type { Overview } from './OverviewTab'

/* One row per month — also the table view of the overview chart. */
export default function StatementsTab({ data }: { data: Overview }) {
  const rows = [...data.months].reverse()
  const label = (ym: string) => new Date(`${ym}-01T00:00:00Z`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' })
  return (
    <Card className="p-0">
      <div className="px-5 pt-5">
        <p className="text-sm font-bold text-gray-900">Monthly earning statements</p>
        <p className="text-xs text-gray-500">Every sale, refund, GST and bank withdrawal for the month — download as PDF for your CA or as Excel (CSV).</p>
      </div>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="border-y border-gray-100 bg-gray-50/60">
            <tr className="text-[10px] font-bold uppercase tracking-widest text-gray-400">
              <th className="px-5 py-3">Month</th>
              <th className="px-5 py-3 text-right">Sales</th>
              <th className="px-5 py-3 text-right">Refunds</th>
              <th className="px-5 py-3 text-right">Net</th>
              <th className="px-5 py-3 text-right">Download</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {rows.map((m) => (
              <tr key={m.month}>
                <td className="px-5 py-3 font-semibold text-gray-900">{label(m.month)}</td>
                <td className="px-5 py-3 text-right">{inr(m.sales)}</td>
                <td className="px-5 py-3 text-right text-gray-500">{m.refunds ? `− ${inr(m.refunds)}` : '—'}</td>
                <td className="px-5 py-3 text-right font-bold">{inr(m.sales - m.refunds)}</td>
                <td className="px-5 py-3">
                  <div className="flex justify-end gap-1.5">
                    <Link
                      href={`/finance/statement/${m.month}`}
                      target="_blank"
                      className="inline-flex items-center gap-1 rounded-lg bg-[#FFF1EA] px-2.5 py-1.5 text-xs font-bold text-[#D9430E] hover:bg-[#FFE3D4]"
                    >
                      <FileText className="h-3.5 w-3.5" /> Slip (PDF)
                    </Link>
                    <a
                      href={`/api/admin/finance/statement?month=${m.month}&format=csv`}
                      className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-bold text-gray-600 hover:border-gray-900"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5" /> CSV
                    </a>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}
