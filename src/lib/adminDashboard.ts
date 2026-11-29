import connectDB from '@/lib/db'
import Order from '@/models/order.model'
import User from '@/models/user.models'
import Grocery from '@/models/grocery.models'

/* All day/hour boundaries are computed in India time (UTC+5:30) regardless of server timezone. */
const IST = 330 * 60 * 1000
const DAY = 86_400_000

const istDayStart = (t: number) => { const l = t + IST; return l - (l % DAY) - IST }
const istHour = (t: number) => Math.floor(((t + IST) % DAY) / 3_600_000)
const istDate = (t: number) => new Date(t + IST)

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const hourLabel = (h: number) => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? 'AM' : 'PM'}`
const dayLabel = (t: number) => { const d = istDate(t); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}` }

export type Range = 'today' | 'week' | 'month'
export const RANGES: Range[] = ['today', 'week', 'month']

export type Kpi = { value: number; prev: number; spark: number[] }
export type Trend = { labels: string[]; revenue: number[]; orders: number[] }
export type TrendSummary = { revenue: number; orders: number; peakRevenue: { value: number; label: string }; peakOrders: { value: number; label: string } }
export type StatusCounts = { completed: number; inProgress: number; pending: number; cancelled: number; total: number }
export type CategorySlice = { name: string; orders: number }
export type TopProduct = { id: string; name: string; image: string; qty: number; revenue: number }

export type DashboardData = {
  greeting: string
  dateLabel: string
  kpis: { revenue: Kpi; orders: Kpi; customers: Kpi; aov: Kpi }
  trend: Record<Range, Trend>
  trendSummary: Record<Range, TrendSummary>
  categories: Record<Range, CategorySlice[]>
  status: Record<Range, StatusCounts>
  topProducts: TopProduct[]
  insights: {
    revenueChange: number | null
    topItemToday: string | null
    bestSeller: string | null
    peakHour: string | null
  }
  totals: { products: number; lowStock: number; customers: number }
}

type LeanOrder = {
  createdAt: Date
  totalAmount: number
  status: string
  items: { grocery: string; name: string; price: number; quantity: number; image?: string }[]
}

const pct = (cur: number, prev: number) => (prev === 0 ? (cur === 0 ? 0 : null) : ((cur - prev) / prev) * 100)

function summarize(trend: Trend): TrendSummary {
  let rIdx = 0, oIdx = 0
  trend.revenue.forEach((v, i) => { if (v > trend.revenue[rIdx]) rIdx = i })
  trend.orders.forEach((v, i) => { if (v > trend.orders[oIdx]) oIdx = i })
  return {
    revenue: trend.revenue.reduce((a, b) => a + b, 0),
    orders: trend.orders.reduce((a, b) => a + b, 0),
    peakRevenue: { value: trend.revenue[rIdx] ?? 0, label: trend.labels[rIdx] ?? '' },
    peakOrders: { value: trend.orders[oIdx] ?? 0, label: trend.labels[oIdx] ?? '' },
  }
}

export async function getDashboardData(): Promise<DashboardData> {
  await connectDB()

  const now = Date.now()
  const today = istDayStart(now)
  const weekStart = today - 6 * DAY
  const monthStart = today - 29 * DAY

  const [ordersRaw, newUsersRaw, groceries, customerTotal] = await Promise.all([
    Order.find({ createdAt: { $gte: new Date(monthStart) } }, 'createdAt totalAmount status items').lean(),
    User.find({ role: 'user', createdAt: { $gte: new Date(weekStart) } }, 'createdAt').lean(),
    Grocery.find({}, 'name category image stock').lean(),
    User.countDocuments({ role: 'user' }),
  ])

  const orders = ordersRaw as unknown as LeanOrder[]
  const newUsers = newUsersRaw as unknown as { createdAt: Date }[]
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const products = groceries as any[]
  const categoryOf = new Map<string, string>(products.map((g) => [String(g._id), String(g.category || 'Other')]))

  const live = orders.filter((o) => o.status !== 'cancelled')
  const ts = (o: { createdAt: Date }) => new Date(o.createdAt).getTime()
  const inRange = <T extends { createdAt: Date }>(list: T[], from: number, to = Infinity) => list.filter((o) => ts(o) >= from && ts(o) < to)
  const since: Record<Range, number> = { today, week: weekStart, month: monthStart }

  /* ── KPIs: today vs yesterday, sparkline = last 7 days ── */
  const dayBuckets = Array.from({ length: 7 }, (_, i) => weekStart + i * DAY)
  const perDay = dayBuckets.map((start) => {
    const os = inRange(live, start, start + DAY)
    const rev = os.reduce((a, o) => a + o.totalAmount, 0)
    return { rev, count: os.length, aov: os.length ? rev / os.length : 0, users: inRange(newUsers, start, start + DAY).length }
  })
  const t = perDay[6], y = perDay[5]
  const kpis = {
    revenue: { value: t.rev, prev: y.rev, spark: perDay.map((d) => d.rev) },
    orders: { value: t.count, prev: y.count, spark: perDay.map((d) => d.count) },
    customers: { value: t.users, prev: y.users, spark: perDay.map((d) => d.users) },
    aov: { value: Math.round(t.aov), prev: Math.round(y.aov), spark: perDay.map((d) => Math.round(d.aov)) },
  }

  /* ── trend series ── */
  const todayTrend: Trend = { labels: Array.from({ length: 24 }, (_, h) => hourLabel(h)), revenue: Array(24).fill(0), orders: Array(24).fill(0) }
  for (const o of inRange(live, today)) {
    const h = istHour(ts(o))
    todayTrend.revenue[h] += o.totalAmount
    todayTrend.orders[h] += 1
  }
  const dailyTrend = (days: number, label: (t: number) => string): Trend => {
    const start = today - (days - 1) * DAY
    const tr: Trend = { labels: [], revenue: Array(days).fill(0), orders: Array(days).fill(0) }
    for (let i = 0; i < days; i++) tr.labels.push(label(start + i * DAY))
    for (const o of inRange(live, start)) {
      const i = Math.floor((ts(o) - start) / DAY)
      tr.revenue[i] += o.totalAmount
      tr.orders[i] += 1
    }
    return tr
  }
  const trend: Record<Range, Trend> = {
    today: todayTrend,
    week: dailyTrend(7, (d) => WEEKDAYS[istDate(d).getUTCDay()]),
    month: dailyTrend(30, dayLabel),
  }
  const trendSummary = {
    today: summarize(trend.today),
    week: summarize(trend.week),
    month: summarize(trend.month),
  }

  /* ── categories + status per range ── */
  const categories = {} as Record<Range, CategorySlice[]>
  const status = {} as Record<Range, StatusCounts>
  for (const r of RANGES) {
    const counts = new Map<string, number>()
    for (const o of inRange(live, since[r])) {
      for (const it of o.items) {
        const c = categoryOf.get(String(it.grocery)) ?? 'Other'
        counts.set(c, (counts.get(c) ?? 0) + it.quantity)
      }
    }
    categories[r] = [...counts.entries()].map(([name, n]) => ({ name, orders: n })).sort((a, b) => b.orders - a.orders)

    const s: StatusCounts = { completed: 0, inProgress: 0, pending: 0, cancelled: 0, total: 0 }
    for (const o of inRange(orders, since[r])) {
      if (o.status === 'delivered') s.completed++
      else if (o.status === 'pending') s.pending++
      else if (o.status === 'cancelled') s.cancelled++
      else s.inProgress++
      s.total++
    }
    status[r] = s
  }

  /* ── top products (30 days) ── */
  const prod = new Map<string, TopProduct>()
  const bump = (list: LeanOrder[], map: Map<string, TopProduct>) => {
    for (const o of list) for (const it of o.items) {
      const id = String(it.grocery)
      const p = map.get(id) ?? { id, name: it.name, image: it.image || '', qty: 0, revenue: 0 }
      p.qty += it.quantity
      p.revenue += it.price * it.quantity
      map.set(id, p)
    }
  }
  bump(live, prod)
  const topProducts = [...prod.values()].sort((a, b) => b.qty - a.qty).slice(0, 5)
  const imageOf = new Map<string, string>(products.map((g) => [String(g._id), g.image]))
  topProducts.forEach((p) => { if (!p.image) p.image = imageOf.get(p.id) ?? '' })

  const todayProd = new Map<string, TopProduct>()
  bump(inRange(live, today), todayProd)
  const topToday = [...todayProd.values()].sort((a, b) => b.qty - a.qty)[0]

  const hours = Array(24).fill(0)
  for (const o of live) hours[istHour(ts(o))]++
  const peak = hours.indexOf(Math.max(...hours))

  /* ── header ── */
  const h = istHour(now)
  const greeting = h < 12 ? 'Good Morning' : h < 17 ? 'Good Afternoon' : 'Good Evening'
  const d = istDate(now)
  const dateLabel = `${String(d.getUTCDate()).padStart(2, '0')} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`

  return {
    greeting,
    dateLabel,
    kpis,
    trend,
    trendSummary,
    categories,
    status,
    topProducts,
    insights: {
      revenueChange: pct(kpis.revenue.value, kpis.revenue.prev),
      topItemToday: topToday?.name ?? null,
      bestSeller: topProducts[0]?.name ?? null,
      peakHour: live.length ? `${hourLabel(peak)} – ${hourLabel((peak + 1) % 24)}` : null,
    },
    totals: {
      products: products.length,
      lowStock: products.filter((g) => Number(g.stock) <= 5).length,
      customers: customerTotal,
    },
  }
}
