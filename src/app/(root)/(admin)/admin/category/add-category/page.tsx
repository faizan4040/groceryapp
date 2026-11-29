"use client"

import { useEffect, useRef, useState } from "react"
import { ArrowDown, ArrowUp, Check, ImagePlus, Loader2, Pencil, Plus, Tag, Trash2, Upload, X } from "lucide-react"
import { LIBRARY_IMAGES } from "@/lib/heroSlides"

interface Category { _id: string; name: string; image?: string; order?: number }

/** Upload one image to Cloudinary via the admin uploader → URL */
async function uploadImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Please choose an image")
  if (file.size > 5 * 1024 * 1024) throw new Error("Image must be under 5 MB")
  const fd = new FormData()
  fd.append("image", file)
  const res = await fetch("/api/admin/upload-image", { method: "POST", body: fd })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data.url) throw new Error(data.message || "Upload failed")
  return data.url
}

function IconPicker({ value, onChange }: { value: string; onChange: (url: string) => void }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState("")
  const ref = useRef<HTMLInputElement>(null)
  const pick = async (f?: File) => {
    if (!f) return
    setErr(""); setBusy(true)
    try { onChange(await uploadImage(f)) } catch (e) { setErr((e as Error).message) } finally { setBusy(false) }
  }
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => ref.current?.click()} className="grid h-16 w-16 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-2xl border-2 border-dashed border-neutral-200 bg-[#FFF6F1] hover:border-[#F2541B]" aria-label="Upload icon">
          {busy ? <Loader2 size={18} className="animate-spin text-[#F2541B]" />
            // eslint-disable-next-line @next/next/no-img-element
            : value ? <img src={value} alt="" className="h-full w-full object-contain p-1.5" />
            : <ImagePlus size={20} className="text-neutral-400" />}
        </button>
        <div className="space-y-1.5 text-xs">
          <button type="button" onClick={() => ref.current?.click()} className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-neutral-200 px-2.5 py-1.5 font-semibold text-neutral-700 hover:border-neutral-900"><Upload size={13} /> Upload icon</button>
          {value && <button type="button" onClick={() => onChange("")} className="block cursor-pointer text-red-600 hover:underline">Remove icon</button>}
        </div>
        <input ref={ref} type="file" accept="image/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = "" }} />
      </div>
      <div className="flex flex-wrap gap-1.5">
        {LIBRARY_IMAGES.map((src) => (
          <button key={src} type="button" onClick={() => onChange(src)} className={`h-9 w-9 cursor-pointer rounded-lg bg-[#FFF6F1] p-1 ring-2 ${value === src ? "ring-[#F2541B]" : "ring-transparent hover:ring-neutral-300"}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" className="h-full w-full object-contain" />
          </button>
        ))}
      </div>
      {err && <p className="text-xs text-red-600">{err}</p>}
    </div>
  )
}

export default function CategoryPage() {
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [name, setName] = useState("")
  const [image, setImage] = useState("")
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [editId, setEditId] = useState<string | null>(null)
  const [edit, setEdit] = useState({ name: "", image: "" })

  const flash = (ok: boolean, text: string) => { setMsg({ ok, text }); setTimeout(() => setMsg(null), 2600) }

  useEffect(() => {
    fetch("/api/admin/add-category").then((r) => r.json()).then((d) => setCategories(d.categories ?? [])).catch(() => {}).finally(() => setLoading(false))
  }, [])

  const add = async () => {
    if (!name.trim()) { flash(false, "Category name is required"); return }
    setSaving(true)
    try {
      const res = await fetch("/api/admin/add-category", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, image }) })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || "Could not add")
      setCategories((p) => [...p, data.category])
      setName(""); setImage("")
      flash(true, "Category added — it now shows in the header Shop menu.")
    } catch (e) { flash(false, (e as Error).message) } finally { setSaving(false) }
  }

  const patch = async (id: string, body: Partial<Category>) => {
    const res = await fetch(`/api/admin/add-category/category/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.message || "Could not save")
    return data.category as Category
  }

  const saveEdit = async () => {
    if (!editId) return
    try {
      const c = await patch(editId, edit)
      setCategories((p) => p.map((x) => (x._id === c._id ? c : x)))
      setEditId(null)
      flash(true, "Saved.")
    } catch (e) { flash(false, (e as Error).message) }
  }

  const move = async (i: number, d: -1 | 1) => {
    const j = i + d
    if (j < 0 || j >= categories.length) return
    const list = [...categories]
    ;[list[i], list[j]] = [list[j], list[i]]
    setCategories(list)
    try { await Promise.all(list.map((c, k) => patch(c._id, { order: k }))) } catch { flash(false, "Could not save the new order") }
  }

  const remove = async (c: Category) => {
    if (!window.confirm(`Delete "${c.name}"? Products in it keep their category text.`)) return
    const res = await fetch(`/api/admin/add-category/category/${c._id}`, { method: "DELETE" })
    if (res.ok) setCategories((p) => p.filter((x) => x._id !== c._id))
    else flash(false, "Could not delete")
  }

  return (
    <div className="mx-auto max-w-[1100px] space-y-5">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-neutral-900">Categories</h2>
        <p className="mt-1 text-sm text-neutral-500">Every category here appears in the website header’s <b>Shop</b> menu with its icon, in this order.</p>
      </div>

      <section className="rounded-2xl border border-neutral-100 bg-white p-5">
        <h3 className="text-[15px] font-bold text-neutral-900">Add a category</h3>
        <div className="mt-4 grid gap-5 md:grid-cols-[1fr_1.2fr]">
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-semibold text-neutral-700">Name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder="e.g. Ground Spices" className="w-full rounded-xl border border-neutral-200 px-3.5 py-2.5 text-sm focus:border-[#F2541B] focus:outline-none focus:ring-4 focus:ring-[#F2541B]/10" />
            <button onClick={add} disabled={saving} className="mt-4 inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-[#F2541B] px-5 text-sm font-semibold text-white hover:bg-[#D9430E] disabled:opacity-60">
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />} Add category
            </button>
          </label>
          <div>
            <span className="mb-1.5 block text-[13px] font-semibold text-neutral-700">Icon (shown in the header menu)</span>
            <IconPicker value={image} onChange={setImage} />
          </div>
        </div>
        {msg && <p className={`mt-3 text-sm ${msg.ok ? "text-emerald-600" : "text-red-600"}`}>{msg.text}</p>}
      </section>

      <section className="rounded-2xl border border-neutral-100 bg-white p-5">
        <h3 className="flex items-center gap-2 text-[15px] font-bold text-neutral-900"><Tag size={16} className="text-[#F2541B]" /> All categories <span className="font-normal text-neutral-400">({categories.length})</span></h3>
        {loading ? <p className="py-8 text-center text-sm text-neutral-400">Loading…</p> : categories.length === 0 ? (
          <p className="py-8 text-center text-sm text-neutral-400">No categories yet — the header Shop menu stays hidden until you add one.</p>
        ) : (
          <ul className="mt-4 divide-y divide-neutral-100">
            {categories.map((c, i) => (
              <li key={c._id} className="py-3">
                {editId === c._id ? (
                  <div className="grid gap-4 rounded-xl bg-[#FFF6F1] p-4 md:grid-cols-[1fr_1.2fr]">
                    <div>
                      <input value={edit.name} onChange={(e) => setEdit((p) => ({ ...p, name: e.target.value }))} className="w-full rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-sm focus:border-[#F2541B] focus:outline-none" />
                      <div className="mt-3 flex gap-2">
                        <button onClick={saveEdit} className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[#F2541B] px-4 text-sm font-semibold text-white"><Check size={15} /> Save</button>
                        <button onClick={() => setEditId(null)} className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-neutral-600 hover:bg-white"><X size={15} /> Cancel</button>
                      </div>
                    </div>
                    <IconPicker value={edit.image} onChange={(v) => setEdit((p) => ({ ...p, image: v }))} />
                  </div>
                ) : (
                  <div className="flex items-center gap-3">
                    <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#FFF6F1]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {c.image ? <img src={c.image} alt="" className="h-full w-full object-contain p-1" /> : <Tag size={18} className="text-neutral-300" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-neutral-900">{c.name}</span>
                      {!c.image && <span className="text-xs text-amber-600">No icon yet</span>}
                    </span>
                    <button onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up" className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-neutral-500 hover:bg-neutral-100 disabled:opacity-25"><ArrowUp size={15} /></button>
                    <button onClick={() => move(i, 1)} disabled={i === categories.length - 1} aria-label="Move down" className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-neutral-500 hover:bg-neutral-100 disabled:opacity-25"><ArrowDown size={15} /></button>
                    <button onClick={() => { setEditId(c._id); setEdit({ name: c.name, image: c.image ?? "" }) }} aria-label="Edit" className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-neutral-500 hover:bg-neutral-100"><Pencil size={15} /></button>
                    <button onClick={() => remove(c)} aria-label="Delete" className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-red-500 hover:bg-red-50"><Trash2 size={15} /></button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
