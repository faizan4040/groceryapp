'use client'

import { Suspense, useCallback, useEffect, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import axios from 'axios'
import { AlertCircle, FileText, LayoutDashboard, Receipt, RefreshCcw, Settings, Undo2, Wallet } from 'lucide-react'
import OverviewTab, { type Overview } from '@/components/finance/OverviewTab'
import TransactionsTab from '@/components/finance/TransactionsTab'
import WalletTab from '@/components/finance/WalletTab'
import ReturnsTab from '@/components/finance/ReturnsTab'
import StatementsTab from '@/components/finance/StatementsTab'
import SettingsTab from '@/components/finance/SettingsTab'
import { errMsg } from '@/components/finance/ui'

const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'transactions', label: 'Transactions', icon: Receipt },
  { id: 'wallet', label: 'Wallet', icon: Wallet },
  { id: 'returns', label: 'Returns & refunds', icon: Undo2 },
  { id: 'statements', label: 'Statements', icon: FileText },
  { id: 'settings', label: 'Settings', icon: Settings },
] as const

function Finance() {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const tab = TABS.some((t) => t.id === params.get('tab')) ? (params.get('tab') as string) : 'overview'

  const [data, setData] = useState<Overview | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await axios.get('/api/admin/finance/overview')
      setData(data)
      setError(null)
    } catch (e) {
      setError(errMsg(e, 'Could not load finance data'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const go = (id: string) => router.replace(`${pathname}?tab=${id}`, { scroll: false })

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#FFF1EA]">
            <Wallet className="h-6 w-6 text-[#F2541B]" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Finance</h1>
            <p className="text-xs text-gray-400">Earnings, wallet, bills, returns & refunds</p>
          </div>
        </div>
        <button
          onClick={load}
          disabled={loading}
          className="flex items-center gap-2 rounded-xl border border-[#F2541B]/30 px-4 py-2 text-sm font-semibold text-[#F2541B] transition-all hover:bg-[#FFF1EA] disabled:opacity-50"
        >
          <RefreshCcw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      <nav className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0" aria-label="Finance sections">
        <div className="inline-flex gap-1 rounded-2xl bg-white p-1 shadow-sm">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => go(t.id)}
              aria-current={tab === t.id ? 'page' : undefined}
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-semibold transition-all ${
                tab === t.id ? 'bg-[#F2541B] text-white shadow-sm' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-800'
              }`}
            >
              <t.icon className="h-4 w-4" />
              {t.label}
              {t.id === 'returns' && !!data?.openReturns && (
                <span className={`rounded-full px-1.5 text-[10px] font-bold ${tab === t.id ? 'bg-white text-[#F2541B]' : 'bg-[#F2541B] text-white'}`}>
                  {data.openReturns}
                </span>
              )}
            </button>
          ))}
        </div>
      </nav>

      {error && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-red-100 bg-red-50 p-4 text-sm font-medium text-red-600">
          <AlertCircle className="h-5 w-5" /> {error}
          <button onClick={load} className="ml-auto font-bold underline">
            Try again
          </button>
        </div>
      )}

      {tab === 'transactions' && <TransactionsTab onChanged={load} />}
      {tab === 'returns' && <ReturnsTab onChanged={load} />}
      {tab === 'settings' && <SettingsTab onSaved={load} />}
      {['overview', 'wallet', 'statements'].includes(tab) &&
        (!data ? (
          !error && <div className="h-72 animate-pulse rounded-3xl bg-white" />
        ) : tab === 'overview' ? (
          <OverviewTab data={data} go={go} />
        ) : tab === 'wallet' ? (
          <WalletTab data={data} onChanged={load} go={go} />
        ) : (
          <StatementsTab data={data} />
        ))}
    </div>
  )
}

export default function PaymentsPage() {
  return (
    <Suspense fallback={<div className="h-72 animate-pulse rounded-3xl bg-white" />}>
      <Finance />
    </Suspense>
  )
}
