'use client'

import React, { useState, useEffect, useCallback, useMemo } from 'react'
import Link from 'next/link'
import {
  Star, Trash2, RefreshCcw, Search, AlertCircle, MessageSquare, Mail, Phone, Package, ExternalLink,
} from 'lucide-react'
import axios from 'axios'

interface Review {
  _id: string
  userId: {
    _id: string
    name: string
    email: string
    mobile?: string
    image?: string
  } | null
  // populated for admins; older API responses send just the id
  groceryId: { _id: string; name?: string; image?: string } | string | null
  rating: number
  comment: string
  createdAt: string
}

type RatingFilter = 'all' | 'low' | 1 | 2 | 3 | 4 | 5
type SortBy = 'newest' | 'oldest' | 'highest' | 'lowest'

const productOf = (r: Review) =>
  r.groceryId && typeof r.groceryId === 'object' ? r.groceryId : null

function Stars({ rating, size = 'w-3.5 h-3.5' }: { rating: number; size?: string }) {
  return (
    <div className="flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={`${size} ${i <= rating ? 'text-amber-400 fill-amber-400' : 'text-gray-200 fill-gray-200'}`}
        />
      ))}
    </div>
  )
}

export default function Reviews() {
  const [reviews, setReviews] = useState<Review[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchTerm, setSearch] = useState('')
  const [ratingFilter, setRatingFilter] = useState<RatingFilter>('all')
  const [sortBy, setSortBy] = useState<SortBy>('newest')
  const [expanded, setExpanded] = useState<string | null>(null)
  const [deletingId, setDeleting] = useState<string | null>(null)

  const fetchReviews = useCallback(async () => {
    try {
      setLoading(true)
      const { data } = await axios.get('/api/reviews?all=true')
      setReviews(data.reviews || [])
      setError(null)
    } catch (err) {
      const msg = axios.isAxiosError(err) ? err.response?.data?.message : null
      setError(msg || 'Failed to load reviews.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchReviews()
  }, [fetchReviews])

  const handleDelete = async (r: Review) => {
    if (!confirm(`Delete this review by ${r.userId?.name || 'this customer'}? This can't be undone.`)) return
    setDeleting(r._id)
    try {
      await axios.delete(`/api/reviews?id=${r._id}`)
      setReviews((prev) => prev.filter((x) => x._id !== r._id))
    } catch (err) {
      const msg = axios.isAxiosError(err) ? err.response?.data?.message : null
      alert(msg || 'Failed to delete review.')
    } finally {
      setDeleting(null)
    }
  }

  /* ── stats ── */
  const counts = useMemo(() => {
    const c = [0, 0, 0, 0, 0, 0] // index = star
    reviews.forEach((r) => {
      if (r.rating >= 1 && r.rating <= 5) c[r.rating]++
    })
    return c
  }, [reviews])
  const avgRating = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0
  const lowCount = counts[1] + counts[2]

  /* ── search, filter, sort ── */
  const visible = useMemo(() => {
    const q = searchTerm.trim().toLowerCase()
    const list = reviews.filter((r) => {
      if (ratingFilter === 'low' ? r.rating > 2 : ratingFilter !== 'all' && r.rating !== ratingFilter) return false
      if (!q) return true
      return [r.userId?.name, r.userId?.email, r.userId?.mobile, r.comment, productOf(r)?.name].some((v) =>
        v?.toLowerCase().includes(q),
      )
    })
    const time = (r: Review) => new Date(r.createdAt).getTime()
    return list.sort((a, b) => {
      if (sortBy === 'oldest') return time(a) - time(b)
      if (sortBy === 'highest') return b.rating - a.rating || time(b) - time(a)
      if (sortBy === 'lowest') return a.rating - b.rating || time(b) - time(a)
      return time(b) - time(a)
    })
  }, [reviews, searchTerm, ratingFilter, sortBy])

  const chip = (active: boolean) =>
    `px-3 py-1.5 text-xs font-bold rounded-lg whitespace-nowrap transition-all flex items-center gap-1 ${
      active ? 'bg-white text-[#F2541B] shadow-sm' : 'text-gray-500 hover:text-gray-700'
    }`

  return (
    <div className="w-full max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-[#FFF1EA] rounded-2xl flex items-center justify-center">
            <MessageSquare className="w-6 h-6 text-[#F2541B]" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Customer Reviews</h1>
            <p className="text-xs text-gray-400">See what customers say about your products</p>
          </div>
        </div>
        <button
          onClick={fetchReviews}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-[#F2541B] border border-[#F2541B]/30 hover:bg-[#FFF1EA] rounded-xl transition-all disabled:opacity-50"
        >
          <RefreshCcw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Average */}
        <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-sm flex items-center gap-5">
          <div>
            <p className="text-4xl font-black text-gray-900 leading-none">{avgRating.toFixed(1)}</p>
            <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mt-2">Avg Rating</p>
          </div>
          <div>
            <Stars rating={Math.round(avgRating)} size="w-4 h-4" />
            <p className="text-xs text-gray-500 mt-1.5">
              {reviews.length} review{reviews.length === 1 ? '' : 's'}
            </p>
          </div>
        </div>

        {/* Distribution — click a bar to filter */}
        <div className="bg-white rounded-3xl border border-gray-100 p-5 shadow-sm space-y-1.5">
          {[5, 4, 3, 2, 1].map((star) => {
            const pct = reviews.length ? (counts[star] / reviews.length) * 100 : 0
            const active = ratingFilter === star
            return (
              <button
                key={star}
                onClick={() => setRatingFilter(active ? 'all' : (star as RatingFilter))}
                className={`w-full flex items-center gap-2 text-xs rounded-md px-1 py-0.5 transition-colors ${
                  active ? 'bg-[#FFF1EA]' : 'hover:bg-gray-50'
                }`}
              >
                <span className="w-3 font-bold text-gray-600">{star}</span>
                <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                <span className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                  <span className="block h-full bg-[#F2541B] rounded-full" style={{ width: `${pct}%` }} />
                </span>
                <span className="w-6 text-right font-semibold text-gray-500">{counts[star]}</span>
              </button>
            )
          })}
        </div>

        {/* Needs attention */}
        <button
          onClick={() => setRatingFilter(ratingFilter === 'low' ? 'all' : 'low')}
          className={`bg-white rounded-3xl border p-6 shadow-sm text-left hover:border-red-200 transition-colors ${
            ratingFilter === 'low' ? 'border-red-200 ring-4 ring-red-50' : 'border-gray-100'
          }`}
        >
          <div className="flex items-center gap-2 text-red-500">
            <AlertCircle className="w-4 h-4" />
            <span className="text-[10px] font-bold uppercase tracking-widest">Needs attention</span>
          </div>
          <p className="text-4xl font-black text-gray-900 leading-none mt-3">{lowCount}</p>
          <p className="text-xs text-gray-500 mt-2">1–2 star reviews</p>
        </button>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-gray-100 shadow-sm">
        <div className="relative w-full lg:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search customer, product, review..."
            className="w-full pl-10 pr-4 py-2 text-sm bg-gray-50 border border-transparent focus:border-[#F2541B] focus:bg-white rounded-xl outline-none transition-all"
            value={searchTerm}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex gap-1 p-1 bg-gray-100 rounded-xl overflow-x-auto">
            <button onClick={() => setRatingFilter('all')} className={chip(ratingFilter === 'all')}>
              All
            </button>
            {[5, 4, 3, 2, 1].map((s) => (
              <button key={s} onClick={() => setRatingFilter(s as RatingFilter)} className={chip(ratingFilter === s)}>
                {s} <Star className="w-3 h-3 fill-current" />
              </button>
            ))}
          </div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortBy)}
            className="px-3 py-2 text-sm font-semibold text-gray-600 bg-gray-50 border border-gray-100 rounded-xl outline-none focus:border-[#F2541B]"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="highest">Highest rating</option>
            <option value="lowest">Lowest rating</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-100 rounded-2xl flex flex-wrap items-center gap-3 text-red-600 text-sm font-medium">
          <AlertCircle className="w-5 h-5" /> {error}
          <button onClick={fetchReviews} className="ml-auto underline font-bold">
            Try again
          </button>
        </div>
      )}

      {/* Review list */}
      <div className="space-y-3">
        {loading && reviews.length === 0 ? (
          [...Array(4)].map((_, i) => (
            <div key={i} className="animate-pulse bg-white border border-gray-100 rounded-3xl p-5">
              <div className="h-4 bg-gray-100 rounded w-1/3 mb-3" />
              <div className="h-3 bg-gray-100 rounded w-2/3" />
            </div>
          ))
        ) : visible.length === 0 ? (
          <div className="bg-white border border-gray-100 rounded-3xl py-20 flex flex-col items-center text-gray-400">
            <MessageSquare className="w-12 h-12 mb-2 opacity-40" />
            <p className="text-sm font-medium">
              {reviews.length === 0 ? 'No reviews yet' : 'No reviews match your filters'}
            </p>
            {reviews.length > 0 && (
              <button
                onClick={() => {
                  setSearch('')
                  setRatingFilter('all')
                }}
                className="mt-3 text-xs font-bold text-[#F2541B] hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          visible.map((review) => {
            const user = review.userId
            const product = productOf(review)
            const isLong = (review.comment?.length ?? 0) > 180
            const open = expanded === review._id
            return (
              <article
                key={review._id}
                className={`bg-white border rounded-3xl p-5 shadow-sm transition-colors ${
                  review.rating <= 2 ? 'border-red-100' : 'border-gray-100'
                }`}
              >
                <div className="flex flex-col md:flex-row md:items-start gap-4">
                  {/* Customer */}
                  <div className="flex items-start gap-3 md:w-64 shrink-0 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-[#FFF1EA] text-[#F2541B] flex items-center justify-center font-bold text-sm shrink-0 overflow-hidden">
                      {user?.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={user.image} alt="" className="w-10 h-10 object-cover" referrerPolicy="no-referrer" />
                      ) : (
                        (user?.name?.charAt(0) || '?').toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-gray-900 truncate">{user?.name || 'Deleted customer'}</p>
                      {user?.email && (
                        <a
                          href={`mailto:${user.email}`}
                          className="text-xs text-gray-500 flex items-center gap-1 hover:text-[#F2541B] truncate"
                        >
                          <Mail className="w-3 h-3 shrink-0" /> <span className="truncate">{user.email}</span>
                        </a>
                      )}
                      {user?.mobile && (
                        <a
                          href={`tel:${user.mobile}`}
                          className="text-xs text-gray-400 flex items-center gap-1 mt-0.5 hover:text-[#F2541B]"
                        >
                          <Phone className="w-3 h-3" /> {user.mobile}
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Review */}
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <Stars rating={review.rating} />
                      <span className="text-xs font-bold text-gray-500">{review.rating}/5</span>
                      <span className="text-xs text-gray-400">
                        {new Date(review.createdAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </div>
                    <p
                      className={`text-sm text-gray-700 mt-2 whitespace-pre-line break-words ${
                        isLong && !open ? 'line-clamp-3' : ''
                      }`}
                    >
                      {review.comment}
                    </p>
                    {isLong && (
                      <button
                        onClick={() => setExpanded(open ? null : review._id)}
                        className="text-xs font-bold text-[#F2541B] mt-1 hover:underline"
                      >
                        {open ? 'Show less' : 'Read more'}
                      </button>
                    )}

                    {product && (
                      <Link
                        href={`/products/${product._id}`}
                        target="_blank"
                        className="mt-3 inline-flex items-center gap-2 max-w-full px-2.5 py-1.5 bg-gray-50 hover:bg-[#FFF1EA] border border-gray-100 rounded-xl text-xs font-semibold text-gray-600 hover:text-[#F2541B] transition-colors"
                      >
                        {product.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={product.image} alt="" className="w-6 h-6 rounded-md object-cover shrink-0" />
                        ) : (
                          <Package className="w-4 h-4 shrink-0" />
                        )}
                        <span className="truncate">{product.name || 'View product'}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </Link>
                    )}
                    {!product && review.groceryId === null && (
                      <p className="mt-3 text-xs text-gray-400 italic">Product no longer exists</p>
                    )}
                  </div>

                  {/* Delete */}
                  <button
                    onClick={() => handleDelete(review)}
                    disabled={deletingId === review._id}
                    className="self-end md:self-start flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-red-500 bg-red-50 hover:bg-red-100 active:scale-95 transition-all disabled:opacity-40"
                    aria-label="Delete review"
                  >
                    <Trash2 className="w-4 h-4" /> Delete
                  </button>
                </div>
              </article>
            )
          })
        )}
      </div>

      {!loading && visible.length > 0 && (
        <p className="text-center text-xs text-gray-400">
          Showing {visible.length} of {reviews.length} review{reviews.length === 1 ? '' : 's'}
        </p>
      )}
    </div>
  )
}
