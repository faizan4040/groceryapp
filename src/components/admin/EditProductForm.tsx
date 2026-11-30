'use client'

import React, { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import DeliveryChargeField, { deliveryPayload, type DeliveryChargeValue } from '@/components/admin/DeliveryChargeField'
import {
  ArrowDown, ArrowLeft, ArrowUp, Camera, Check, Copy, ExternalLink, Loader2, Plus, Save, Star, Trash2, Video, X, Zap,
} from 'lucide-react'

const UNITS = ['g', 'kg', 'ml', 'liter', 'piece', 'pack'] as const
const UNIT_ALIASES: Record<string, string> = {
  g: 'g', gm: 'g', gms: 'g', gram: 'g', grams: 'g', kg: 'kg', kgs: 'kg', ml: 'ml', l: 'liter', ltr: 'liter', liter: 'liter', litre: 'liter',
  pc: 'piece', pcs: 'piece', piece: 'piece', pk: 'pack', pack: 'pack',
}

export type EditableProduct = {
  _id: string
  name: string
  category: string
  description?: string
  tags?: string[]
  image: string
  unit: string
  price: number
  originalPrice?: number | null
  stock: number
  variants?: { label: string; quantity?: number; unit?: string; price: number; originalPrice?: number; stock?: number; image?: string; video?: string }[]
  deliveryCharge?: { enabled?: boolean; fee?: number | null } | null
}

type Row = {
  key: number
  quantity: string
  unit: string
  mrp: string
  sellingPrice: string
  stock: string
  image: string // existing URL ('' = none)
  video: string
  imageFile: File | null
  imagePreview: string | null
  videoFile: File | null
  videoPreview: string | null
}

let seq = 1
const blankRow = (unit = 'g', seed: Partial<Row> = {}): Row => ({
  key: seq++, quantity: '', unit, mrp: '', sellingPrice: '', stock: '', image: '', video: '', imageFile: null, imagePreview: null, videoFile: null, videoPreview: null, ...seed,
})

/** existing product → editable rows (products without pack sizes become one row) */
function toRows(p: EditableProduct): Row[] {
  if (p.variants?.length) {
    return p.variants.map((v) => {
      const m = v.label.match(/^(\d+(?:\.\d+)?)\s*([a-zA-Z]+)$/)
      return blankRow(v.unit || (m ? UNIT_ALIASES[m[2].toLowerCase()] : 'g') || 'g', {
        quantity: String(v.quantity ?? (m ? m[1] : '')),
        mrp: v.originalPrice ? String(v.originalPrice) : '',
        sellingPrice: String(v.price),
        stock: String(v.stock ?? 0),
        image: v.image || '',
        video: v.video || '',
      })
    })
  }
  return [blankRow(p.unit || 'g', {
    quantity: p.unit === 'piece' || p.unit === 'pack' ? '1' : '',
    mrp: p.originalPrice ? String(p.originalPrice) : '',
    sellingPrice: String(p.price ?? ''),
    stock: String(p.stock ?? 0),
  })]
}

const fmtQty = (q: string) => (q && !isNaN(Number(q)) ? String(Math.round(Number(q) * 100) / 100) : '')

export default function EditProductForm({ product, categories }: { product: EditableProduct; categories: string[] }) {
  const router = useRouter()
  const [name, setName] = useState(product.name)
  const [category, setCategory] = useState(product.category)
  const [description, setDescription] = useState(product.description ?? '')
  const [tags, setTags] = useState((product.tags ?? []).join(', '))
  const initialDelivery: DeliveryChargeValue = {
    enabled: product.deliveryCharge?.enabled !== false,
    fee: product.deliveryCharge?.fee != null ? String(product.deliveryCharge.fee) : '',
  }
  const [delivery, setDelivery] = useState<DeliveryChargeValue>(initialDelivery)
  const [mainFile, setMainFile] = useState<File | null>(null)
  const [mainPreview, setMainPreview] = useState<string | null>(null)
  const [rows, setRows] = useState<Row[]>(() => toRows(product))
  const [quick, setQuick] = useState({ sizes: '', unit: 'g', mrp: '', sellingPrice: '', stock: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)
  const [dirty, setDirty] = useState(false)
  const mainRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!dirty) return
    const fn = (e: BeforeUnloadEvent) => { e.preventDefault() }
    window.addEventListener('beforeunload', fn)
    return () => window.removeEventListener('beforeunload', fn)
  }, [dirty])

  const touch = () => setDirty(true)
  const upd = (key: number, patch: Partial<Row>) => {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)))
    setErrors((e) => { const n = { ...e }; Object.keys(patch).forEach((k) => delete n[`${key}.${k}`]); delete n.rows; return n })
    touch()
  }
  const move = (i: number, d: -1 | 1) => {
    const j = i + d
    if (j < 0 || j >= rows.length) return
    setRows((rs) => { const n = [...rs]; [n[i], n[j]] = [n[j], n[i]]; return n })
    touch()
  }

  const pickFile = (key: number, kind: 'image' | 'video', f?: File) => {
    if (!f) return
    if (kind === 'image') {
      if (!f.type.startsWith('image/') || f.size > 10 * 1024 * 1024) { toast.error('Photo must be an image under 10 MB'); return }
      upd(key, { imageFile: f, imagePreview: URL.createObjectURL(f) })
    } else {
      if (!f.type.startsWith('video/') || f.size > 50 * 1024 * 1024) { toast.error('Video must be MP4/WebM under 50 MB'); return }
      upd(key, { videoFile: f, videoPreview: URL.createObjectURL(f) })
    }
  }

  const quickAdd = () => {
    const parts = quick.sizes.split(/[,\n]+/).map((t) => t.trim()).filter(Boolean)
    const parsed = parts.map((t) => {
      const m = t.match(/^(\d+(?:\.\d+)?)\s*([a-zA-Z]*)$/)
      if (!m) return null
      const unit = m[2] ? UNIT_ALIASES[m[2].toLowerCase()] : quick.unit
      return unit ? { quantity: m[1], unit } : null
    })
    if (!parsed.length || parsed.some((x) => !x)) { toast.error('Type sizes like: 50g, 100g, 1kg'); return }
    const have = new Set(rows.map((r) => `${fmtQty(r.quantity)} ${r.unit}`))
    const fresh = parsed.filter((x) => !have.has(`${fmtQty(x!.quantity)} ${x!.unit}`)).map((x) => blankRow(x!.unit, { quantity: x!.quantity, mrp: quick.mrp, sellingPrice: quick.sellingPrice, stock: quick.stock }))
    setRows((rs) => [...rs, ...fresh])
    setQuick((q) => ({ ...q, sizes: '' }))
    toast.success(`Added ${fresh.length} pack size${fresh.length === 1 ? '' : 's'}`)
    touch()
  }

  const validate = () => {
    const e: Record<string, string> = {}
    if (!name.trim()) e.name = 'Required'
    if (!category) e.category = 'Required'
    const seen = new Set<string>()
    rows.forEach((r) => {
      const sp = Number(r.sellingPrice), mrp = Number(r.mrp)
      if (!r.quantity || Number(r.quantity) <= 0) e[`${r.key}.quantity`] = 'Size > 0'
      if (!r.sellingPrice || sp <= 0) e[`${r.key}.sellingPrice`] = 'Price > 0'
      if (r.mrp && mrp < sp) e[`${r.key}.mrp`] = 'MRP < price'
      if (r.stock === '' || !Number.isInteger(Number(r.stock)) || Number(r.stock) < 0) e[`${r.key}.stock`] = 'Whole no.'
      const label = `${fmtQty(r.quantity)} ${r.unit}`
      if (r.quantity && seen.has(label)) { e[`${r.key}.quantity`] = 'Duplicate'; e.rows = `"${label}" is listed twice` }
      seen.add(label)
    })
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const save = () => {
    if (!validate()) { toast.error('Please fix the highlighted fields'); return }
    const fd = new FormData()
    fd.append('name', name.trim())
    fd.append('category', category)
    fd.append('description', description.trim())
    fd.append('tags', tags)
    fd.append('deliveryCharge', deliveryPayload(delivery))
    if (mainFile) fd.append('image', mainFile)
    fd.append('variants', JSON.stringify(rows.map((r) => ({
      quantity: Number(r.quantity), unit: r.unit, sellingPrice: Number(r.sellingPrice), mrp: r.mrp ? Number(r.mrp) : '', stock: Number(r.stock),
      image: r.imageFile ? '' : r.image, video: r.videoFile ? '' : r.video,
    }))))
    rows.forEach((r, i) => {
      if (r.imageFile) fd.append(`variantImage_${i}`, r.imageFile)
      if (r.videoFile) fd.append(`variantVideo_${i}`, r.videoFile)
    })

    setSaving(true)
    setProgress(0)
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `/api/admin/grocery/edit/${product._id}`)
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) setProgress(Math.round((e.loaded / e.total) * 100)) }
    xhr.onload = () => {
      setSaving(false); setProgress(null)
      let data: { message?: string } = {}
      try { data = JSON.parse(xhr.responseText) } catch { /* ignore */ }
      if (xhr.status === 200) {
        setDirty(false)
        toast.success('Product saved')
        router.refresh()
      } else toast.error(data.message || 'Could not save')
    }
    xhr.onerror = () => { setSaving(false); setProgress(null); toast.error('Network error — try again') }
    xhr.send(fd)
  }

  const cell = (err?: string) => `w-full rounded-lg border ${err ? 'border-red-400' : 'border-neutral-200'} bg-white px-3 py-2 text-sm focus:border-[#F2541B] focus:outline-none`
  const totalStock = rows.reduce((n, r) => n + (Number(r.stock) || 0), 0)

  return (
    <div className="mx-auto max-w-[1300px] space-y-5 pb-24">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link href="/admin/grocery/view-grocery" className="inline-flex items-center gap-1 text-sm font-semibold text-neutral-500 hover:text-neutral-900"><ArrowLeft size={15} /> All products</Link>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-neutral-900">Edit product</h2>
        </div>
        <a href={`/products/${product._id}`} target="_blank" className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-4 text-sm font-semibold text-neutral-700 hover:border-neutral-900"><ExternalLink size={15} /> View on site</a>
      </div>

      {/* details */}
      <section className="grid gap-5 rounded-2xl border border-neutral-100 bg-white p-5 md:grid-cols-[1fr_220px]">
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[13px] font-semibold text-neutral-700">Product name *</span>
              <input value={name} onChange={(e) => { setName(e.target.value); touch() }} className={cell(errors.name) + ' py-2.5'} />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[13px] font-semibold text-neutral-700">Category *</span>
              <select value={category} onChange={(e) => { setCategory(e.target.value); touch() }} className={cell(errors.category) + ' cursor-pointer py-2.5'}>
                {!categories.includes(category) && <option value={category}>{category}</option>}
                {categories.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
          </div>
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-semibold text-neutral-700">Description</span>
            <textarea value={description} onChange={(e) => { setDescription(e.target.value); touch() }} maxLength={600} rows={3} className={cell() + ' resize-y py-2.5'} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-semibold text-neutral-700">Tags <span className="font-normal text-neutral-400">(comma separated, shown on the product page)</span></span>
            <input value={tags} onChange={(e) => { setTags(e.target.value); touch() }} placeholder="No added colour, Freshly ground" className={cell() + ' py-2.5'} />
          </label>
          <DeliveryChargeField value={delivery} onChange={(v) => { setDelivery(v); touch() }} />
        </div>
        <div>
          <span className="mb-1.5 block text-[13px] font-semibold text-neutral-700">Main photo</span>
          <button type="button" onClick={() => mainRef.current?.click()} className="group relative grid aspect-square w-full cursor-pointer place-items-center overflow-hidden rounded-2xl border border-neutral-200 bg-[#FAF6F0]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={mainPreview || product.image} alt="" className="h-full w-full object-contain p-3" />
            <span className="absolute inset-x-2 bottom-2 rounded-lg bg-black/60 py-1.5 text-xs font-semibold text-white opacity-0 transition group-hover:opacity-100">Change photo</span>
          </button>
          {mainFile && <button type="button" onClick={() => { setMainFile(null); setMainPreview(null) }} className="mt-1.5 text-xs font-semibold text-red-600 hover:underline">Keep the old photo</button>}
          <input ref={mainRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) { if (!f.type.startsWith('image/') || f.size > 10 * 1024 * 1024) { toast.error('Image under 10 MB please'); return } setMainFile(f); setMainPreview(URL.createObjectURL(f)); touch() } e.target.value = '' }} />
        </div>
      </section>

      {/* pack sizes */}
      <section className="space-y-4 rounded-2xl border border-neutral-100 bg-white p-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h3 className="text-[15px] font-bold text-neutral-900">Pack sizes</h3>
            <p className="text-xs text-neutral-500">Selling price is what customers pay; MRP (optional) is shown crossed out. The first pack is the default on cards.</p>
          </div>
          <span className="rounded-lg bg-neutral-100 px-2.5 py-1 text-xs font-semibold text-neutral-600">{rows.length} pack{rows.length === 1 ? '' : 's'} · {totalStock} in stock</span>
        </div>

        <div className="rounded-xl border border-orange-200 bg-orange-50/50 p-3.5">
          <p className="flex items-center gap-1.5 text-[13px] font-bold text-neutral-800"><Zap size={15} className="text-orange-500" /> Add several sizes at once</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-[2fr_80px_1fr_1fr_1fr_auto]">
            <input value={quick.sizes} onChange={(e) => setQuick((q) => ({ ...q, sizes: e.target.value }))} onKeyDown={(e) => e.key === 'Enter' && quickAdd()} placeholder="50g, 100g, 250g, 1kg" className={cell()} />
            <select value={quick.unit} onChange={(e) => setQuick((q) => ({ ...q, unit: e.target.value }))} className={cell() + ' cursor-pointer'}>{UNITS.map((u) => <option key={u}>{u}</option>)}</select>
            <input type="number" value={quick.mrp} onChange={(e) => setQuick((q) => ({ ...q, mrp: e.target.value }))} placeholder="MRP ₹" className={cell()} />
            <input type="number" value={quick.sellingPrice} onChange={(e) => setQuick((q) => ({ ...q, sellingPrice: e.target.value }))} placeholder="Selling ₹" className={cell()} />
            <input type="number" value={quick.stock} onChange={(e) => setQuick((q) => ({ ...q, stock: e.target.value }))} placeholder="Stock" className={cell()} />
            <button type="button" onClick={quickAdd} className="rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-600">Add</button>
          </div>
        </div>

        <div className="hidden grid-cols-[112px_1.3fr_1fr_1fr_0.5fr_0.8fr_120px] gap-3 px-3 text-[11px] font-bold uppercase tracking-wider text-neutral-400 lg:grid">
          <span>Photo · Video</span><span>Size</span><span>MRP ₹</span><span>Selling ₹ *</span><span>Off</span><span>Stock *</span><span />
        </div>

        <div className="space-y-2.5">
          {rows.map((r, i) => {
            const e = (f: string) => errors[`${r.key}.${f}`]
            const mrp = Number(r.mrp), sp = Number(r.sellingPrice)
            const off = mrp > sp && sp > 0 ? Math.round(((mrp - sp) / mrp) * 100) : 0
            const img = r.imagePreview || r.image
            const vid = r.videoPreview || r.video
            return (
              <div key={r.key} className={`grid grid-cols-2 items-start gap-3 rounded-xl border p-3 sm:grid-cols-4 lg:grid-cols-[112px_1.3fr_1fr_1fr_0.5fr_0.8fr_120px] lg:items-center ${i === 0 ? 'border-orange-200 bg-orange-50/30' : 'border-neutral-200 bg-neutral-50/50'}`}>
                <div className="col-span-2 flex items-center gap-1.5 sm:col-span-4 lg:col-span-1">
                  <label className="relative grid h-12 w-12 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-lg border border-dashed border-neutral-300 bg-white hover:border-[#F2541B]" title="Pack photo">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {img ? <img src={img} alt="" className="h-full w-full object-contain p-0.5" /> : <Camera size={16} className="text-neutral-400" />}
                    <input type="file" accept="image/*" hidden onChange={(ev) => { pickFile(r.key, 'image', ev.target.files?.[0]); ev.target.value = '' }} />
                  </label>
                  <label className="relative grid h-12 w-12 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-lg border border-dashed border-neutral-300 bg-white hover:border-[#F2541B]" title="Pack video (max 50 MB)">
                    {vid ? <video src={vid} muted loop autoPlay playsInline className="h-full w-full object-cover" /> : <Video size={16} className="text-neutral-400" />}
                    <input type="file" accept="video/mp4,video/webm,video/quicktime" hidden onChange={(ev) => { pickFile(r.key, 'video', ev.target.files?.[0]); ev.target.value = '' }} />
                  </label>
                  {(img || vid) && (
                    <div className="flex flex-col gap-0.5 text-[10px] font-semibold">
                      {img && <button type="button" onClick={() => upd(r.key, { image: '', imageFile: null, imagePreview: null })} className="text-red-500 hover:underline">✕ photo</button>}
                      {vid && <button type="button" onClick={() => upd(r.key, { video: '', videoFile: null, videoPreview: null })} className="text-red-500 hover:underline">✕ video</button>}
                    </div>
                  )}
                </div>

                <div className="col-span-2 sm:col-span-2 lg:col-span-1">
                  <div className="flex">
                    <input type="number" min={0} value={r.quantity} onChange={(ev) => upd(r.key, { quantity: ev.target.value })} placeholder="100" className={cell(e('quantity')) + ' rounded-r-none'} />
                    <select value={r.unit} onChange={(ev) => upd(r.key, { unit: ev.target.value })} className="shrink-0 cursor-pointer rounded-r-lg border border-l-0 border-neutral-200 bg-neutral-100 px-2 text-sm font-semibold">{UNITS.map((u) => <option key={u}>{u}</option>)}</select>
                  </div>
                  {e('quantity') && <p className="mt-1 text-[10px] text-red-500">{e('quantity')}</p>}
                </div>
                <div>
                  <input type="number" min={0} value={r.mrp} onChange={(ev) => upd(r.key, { mrp: ev.target.value })} placeholder="optional" className={cell(e('mrp'))} aria-label="MRP" />
                  {e('mrp') && <p className="mt-1 text-[10px] text-red-500">{e('mrp')}</p>}
                </div>
                <div>
                  <input type="number" min={0} value={r.sellingPrice} onChange={(ev) => upd(r.key, { sellingPrice: ev.target.value })} placeholder="0" className={cell(e('sellingPrice')) + ' font-semibold'} aria-label="Selling price" />
                  {e('sellingPrice') && <p className="mt-1 text-[10px] text-red-500">{e('sellingPrice')}</p>}
                </div>
                <p className="py-2 text-sm font-bold">{off ? <span className="text-emerald-600">{off}%</span> : <span className="font-normal text-neutral-300">—</span>}</p>
                <div>
                  <input type="number" min={0} step={1} value={r.stock} onChange={(ev) => upd(r.key, { stock: ev.target.value })} placeholder="0" className={cell(e('stock'))} aria-label="Stock" />
                  {e('stock') && <p className="mt-1 text-[10px] text-red-500">{e('stock')}</p>}
                </div>
                <div className="col-span-2 flex items-center justify-end gap-0.5 sm:col-span-4 lg:col-span-1">
                  {i === 0
                    ? <span className="mr-auto rounded-md bg-orange-100 px-1.5 py-0.5 text-[10px] font-bold text-orange-700 lg:mr-1">DEFAULT</span>
                    : <button type="button" title="Make default" onClick={() => { setRows((rs) => [rs[i], ...rs.filter((_, k) => k !== i)]); touch() }} className="mr-auto grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-neutral-400 hover:bg-white hover:text-orange-600 lg:mr-0"><Star size={14} /></button>}
                  <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up" className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-neutral-400 hover:bg-white disabled:opacity-25"><ArrowUp size={14} /></button>
                  <button type="button" onClick={() => move(i, 1)} disabled={i === rows.length - 1} aria-label="Move down" className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-neutral-400 hover:bg-white disabled:opacity-25"><ArrowDown size={14} /></button>
                  <button type="button" onClick={() => { setRows((rs) => { const n = [...rs]; n.splice(i + 1, 0, { ...r, key: seq++, quantity: '', imageFile: null, imagePreview: null, videoFile: null, videoPreview: null }); return n }); touch() }} aria-label="Duplicate" className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-neutral-400 hover:bg-white"><Copy size={14} /></button>
                  <button type="button" onClick={() => { if (rows.length > 1) { setRows((rs) => rs.filter((x) => x.key !== r.key)); touch() } }} disabled={rows.length === 1} aria-label="Remove" className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-red-400 hover:bg-red-50 disabled:opacity-25"><Trash2 size={14} /></button>
                </div>
              </div>
            )
          })}
        </div>
        {errors.rows && <p className="text-xs text-red-500">{errors.rows}</p>}
        <button type="button" onClick={() => { setRows((rs) => [...rs, blankRow(rs.at(-1)?.unit || 'g')]); touch() }} className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-neutral-200 py-3 text-sm font-semibold text-neutral-500 hover:border-[#F2541B] hover:text-[#F2541B]">
          <Plus size={16} /> Add pack size
        </button>
      </section>

      {/* save bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-neutral-200 bg-white/95 backdrop-blur lg:left-[260px]">
        <div className="mx-auto flex max-w-[1300px] items-center justify-between gap-4 px-4 py-3 md:px-8">
          <p className="text-sm">
            {saving ? <span className="text-neutral-500">{progress !== null && progress < 100 ? `Uploading ${progress}%…` : 'Saving…'}</span>
              : dirty ? <span className="inline-flex items-center gap-2 font-medium text-amber-600"><span className="h-2 w-2 rounded-full bg-amber-500" /> Unsaved changes</span>
              : <span className="inline-flex items-center gap-1.5 text-neutral-400"><Check size={15} /> All changes saved</span>}
          </p>
          <div className="flex items-center gap-2">
            {dirty && !saving && <button onClick={() => { if (window.confirm('Discard your changes?')) { setRows(toRows(product)); setName(product.name); setCategory(product.category); setDescription(product.description ?? ''); setTags((product.tags ?? []).join(', ')); setDelivery(initialDelivery); setMainFile(null); setMainPreview(null); setErrors({}); setDirty(false) } }} className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl px-4 text-sm font-semibold text-neutral-600 hover:bg-neutral-100"><X size={15} /> Discard</button>}
            <button onClick={save} disabled={saving || !dirty} className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-[#F2541B] px-5 text-sm font-semibold text-white shadow-md shadow-[#F2541B]/25 hover:bg-[#D9430E] disabled:cursor-not-allowed disabled:opacity-50">
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Save product
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
