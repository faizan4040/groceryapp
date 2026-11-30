'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import axios from 'axios'
import toast from 'react-hot-toast'
import {
  CheckCircle2, Copy, Pencil, Plug, Plus, Power, Star, Trash2, Truck, XCircle, Zap, PackageSearch, ExternalLink,
} from 'lucide-react'
import { Card, Field, Modal, btn, errMsg, input, when } from '@/components/finance/ui'
import { PageHead, type Partner } from '@/components/delivery/admin/shared'

export default function DeliveryPartnersPage() {
  const [list, setList] = useState<Partner[] | null>(null)
  const [editing, setEditing] = useState<Partner | 'new-shiprocket' | 'new-manual' | null>(null)
  const [choosing, setChoosing] = useState(false)
  const [testing, setTesting] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const { data } = await axios.get('/api/admin/delivery/partners')
      setList(data.partners)
    } catch (e) {
      toast.error(errMsg(e, 'Could not load partners'))
    }
  }, [])
  useEffect(() => {
    load()
  }, [load])

  const update = async (p: Partner, body: Record<string, unknown>, ok?: string) => {
    try {
      await axios.put(`/api/admin/delivery/partners/${p._id}`, body)
      if (ok) toast.success(ok)
      load()
    } catch (e) {
      toast.error(errMsg(e))
    }
  }

  const test = async (p: Partner) => {
    setTesting(p._id)
    try {
      const { data } = await axios.post(`/api/admin/delivery/partners/${p._id}/test`)
      if (data.ok) toast.success(data.message, { duration: 6000 })
      else toast(data.message, { icon: '⚠️', duration: 8000 })
    } catch (e) {
      toast.error(errMsg(e, 'Connection failed'), { duration: 8000 })
    } finally {
      setTesting(null)
      load()
    }
  }

  const remove = async (p: Partner) => {
    if (!window.confirm(`Remove ${p.name}? Its saved password will be deleted.`)) return
    try {
      await axios.delete(`/api/admin/delivery/partners/${p._id}`)
      toast.success('Partner removed')
      load()
    } catch (e) {
      toast.error(errMsg(e))
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <PageHead icon={Truck} title="Delivery partners" sub="Couriers that pick up and deliver your orders">
        <Link href="/admin/delivery/assign-orders" className={btn.ghost}>
          <PackageSearch className="h-4 w-4" /> Ship orders
        </Link>
        <button onClick={() => setChoosing(true)} className={btn.primary}>
          <Plus className="h-4 w-4" /> Add partner
        </button>
      </PageHead>

      {list === null ? (
        <div className="h-48 animate-pulse rounded-3xl bg-white" />
      ) : list.length === 0 ? (
        <Card className="space-y-4 p-8 text-center">
          <Truck className="mx-auto h-12 w-12 text-[#F2541B]" />
          <p className="text-lg font-bold text-gray-900">Add your first delivery partner</p>
          <p className="mx-auto max-w-lg text-sm text-gray-500">
            With <b>Shiprocket</b> one account gives you Delhivery, Blue Dart, Xpressbees, Ekart, Shadowfax, DTDC and more — rates, AWB, pickup, labels and live
            tracking all happen from here. Any other courier (Porter, Borzo, a local partner) can be added too.
          </p>
          <button onClick={() => setChoosing(true)} className={btn.primary + ' mx-auto'}>
            <Plus className="h-4 w-4" /> Add partner
          </button>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {list.map((p) => (
            <Card key={p._id} className={`space-y-4 ${p.active ? '' : 'opacity-60'}`}>
              <div className="flex items-start gap-3">
                <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${p.type === 'shiprocket' ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-600'}`}>
                  {p.type === 'shiprocket' ? <Zap className="h-5 w-5" /> : <Truck className="h-5 w-5" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-bold text-gray-900">
                    {p.name}
                    {p.isDefault && <span className="rounded-full bg-[#FFF1EA] px-2 py-0.5 text-[10px] font-bold uppercase text-[#D9430E]">Default</span>}
                    {!p.active && <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-bold uppercase text-gray-500">Off</span>}
                  </p>
                  <p className="text-xs text-gray-500">
                    {p.type === 'shiprocket' ? 'Shiprocket · automatic booking & tracking' : `Booked outside the site · ${String(p.config.courierName || p.name)}`}
                    {p.openShipments ? ` · ${p.openShipments} running` : ''}
                  </p>
                </div>
              </div>

              {p.type === 'shiprocket' && (
                <>
                  <dl className="grid grid-cols-2 gap-2 text-xs">
                    <Info k="Pickup" v={String(p.config.pickupLocation || '— not set')} />
                    <Info k="Pickup pincode" v={String(p.config.pickupPincode || '—')} />
                    <Info k="Default parcel" v={`${p.config.defaultWeightKg ?? 0.5} kg · ${p.config.length ?? 15}×${p.config.breadth ?? 10}×${p.config.height ?? 8} cm`} />
                    <Info k="Courier choice" v={String(p.config.courierChoice || 'recommended')} />
                  </dl>
                  {p.lastTest && (
                    <p className={`flex items-start gap-1.5 rounded-xl p-2.5 text-xs ${p.lastTest.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>
                      {p.lastTest.ok ? <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" /> : <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
                      <span>
                        {p.lastTest.message} <span className="opacity-60">· {when(p.lastTest.at, true)}</span>
                      </span>
                    </p>
                  )}
                  {p.webhook && <Webhook w={p.webhook} />}
                </>
              )}
              {p.type === 'manual' && (
                <dl className="grid grid-cols-2 gap-2 text-xs">
                  <Info k="Tracking link" v={String(p.config.trackingUrlTemplate || '— none')} />
                  <Info k="Contact" v={String(p.config.contactPhone || '—')} />
                </dl>
              )}

              <div className="flex flex-wrap gap-2">
                {p.type === 'shiprocket' && (
                  <button onClick={() => test(p)} disabled={testing === p._id} className={btn.primary}>
                    <Plug className="h-4 w-4" /> {testing === p._id ? 'Testing…' : 'Test connection'}
                  </button>
                )}
                <button onClick={() => setEditing(p)} className={btn.ghost}>
                  <Pencil className="h-4 w-4" /> Edit
                </button>
                {!p.isDefault && p.active && (
                  <button onClick={() => update(p, { isDefault: true }, `${p.name} is now the default`)} className={btn.ghost}>
                    <Star className="h-4 w-4" /> Make default
                  </button>
                )}
                <button onClick={() => update(p, { active: !p.active }, p.active ? 'Switched off' : 'Switched on')} className={btn.ghost}>
                  <Power className="h-4 w-4" /> {p.active ? 'Switch off' : 'Switch on'}
                </button>
                <button onClick={() => remove(p)} className={btn.danger} aria-label={`Remove ${p.name}`}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Card className="text-sm text-gray-600">
        <p className="font-bold text-gray-900">How it works</p>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>Accept the order in Manage Orders.</li>
          <li>
            Open <Link href="/admin/delivery/assign-orders" className="font-semibold text-[#F2541B]">Ship orders</Link>, compare courier prices and click Ship — AWB, pickup and label are created for you.
          </li>
          <li>Tracking updates arrive by themselves; the customer’s order moves to Out for delivery → Delivered, and cash-on-delivery money goes into your Finance wallet.</li>
          <li>Your own delivery boys still work: use “Send out for delivery” in Manage Orders for orders you don’t give to a courier.</li>
        </ol>
      </Card>

      {choosing && (
        <Modal title="Add a delivery partner" onClose={() => setChoosing(false)}>
          <div className="space-y-3">
            <button
              onClick={() => {
                setChoosing(false)
                setEditing('new-shiprocket')
              }}
              className="flex w-full items-start gap-3 rounded-2xl border-2 border-[#F2541B] bg-[#FFF6F1] p-4 text-left"
            >
              <Zap className="mt-0.5 h-5 w-5 shrink-0 text-[#F2541B]" />
              <span>
                <span className="block font-bold text-gray-900">Shiprocket (recommended)</span>
                <span className="text-xs text-gray-600">25+ couriers in one account — Delhivery, Blue Dart, Xpressbees, Ekart, Shadowfax, DTDC. Automatic rates, AWB, pickup, label and live tracking.</span>
              </span>
            </button>
            <button
              onClick={() => {
                setChoosing(false)
                setEditing('new-manual')
              }}
              className="flex w-full items-start gap-3 rounded-2xl border border-gray-200 p-4 text-left hover:border-gray-900"
            >
              <Truck className="mt-0.5 h-5 w-5 shrink-0 text-gray-500" />
              <span>
                <span className="block font-bold text-gray-900">Any other courier</span>
                <span className="text-xs text-gray-600">Porter, Borzo, India Post or a local partner. You book on their app, enter the tracking number here, and update the status.</span>
              </span>
            </button>
          </div>
        </Modal>
      )}

      {editing && <PartnerForm partner={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load() }} />}
    </div>
  )
}

function Info({ k, v }: { k: string; v: string }) {
  return (
    <div className="min-w-0 rounded-xl bg-gray-50 p-2.5">
      <dt className="text-[10px] font-bold uppercase tracking-wider text-gray-400">{k}</dt>
      <dd className="truncate font-medium text-gray-800">{v}</dd>
    </div>
  )
}

function Webhook({ w }: { w: { url: string; token: string } }) {
  const copy = (t: string) => navigator.clipboard.writeText(t).then(() => toast.success('Copied'), () => {})
  return (
    <details className="rounded-xl border border-gray-100 p-3 text-xs">
      <summary className="cursor-pointer font-semibold text-gray-700">Live tracking webhook (one-time setup)</summary>
      <p className="mt-2 text-gray-500">In Shiprocket go to Settings → API → Webhooks, paste this URL and token, and switch it on. Updates then arrive instantly.</p>
      {[['URL', w.url], ['Token (x-api-key)', w.token]].map(([k, v]) => (
        <div key={k} className="mt-2 flex items-center gap-2">
          <span className="w-28 shrink-0 font-semibold text-gray-600">{k}</span>
          <code className="min-w-0 flex-1 truncate rounded-lg bg-gray-50 px-2 py-1.5">{v}</code>
          <button onClick={() => copy(v)} className="rounded-lg p-1.5 hover:bg-gray-100" aria-label={`Copy ${k}`}>
            <Copy className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </details>
  )
}

function PartnerForm({ partner, onClose, onSaved }: { partner: Partner | 'new-shiprocket' | 'new-manual'; onClose: () => void; onSaved: () => void }) {
  const isNew = typeof partner === 'string'
  const type = isNew ? (partner === 'new-shiprocket' ? 'shiprocket' : 'manual') : partner.type
  const c = (isNew ? {} : partner.config) as Record<string, string | number | boolean | undefined>
  const [f, setF] = useState({
    name: isNew ? (type === 'shiprocket' ? 'Shiprocket' : '') : partner.name,
    email: '',
    password: '',
    pickupLocation: String(c.pickupLocation ?? ''),
    defaultWeightKg: String(c.defaultWeightKg ?? '0.5'),
    length: String(c.length ?? '15'),
    breadth: String(c.breadth ?? '10'),
    height: String(c.height ?? '8'),
    courierChoice: String(c.courierChoice ?? 'recommended'),
    autoPickup: c.autoPickup !== false,
    courierName: String(c.courierName ?? ''),
    trackingUrlTemplate: String(c.trackingUrlTemplate ?? ''),
    contactPhone: String(c.contactPhone ?? ''),
    notes: String(c.notes ?? ''),
  })
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value })

  const save = async () => {
    setBusy(true)
    try {
      const config = { ...f, pickupPincode: c.pickupPincode }
      if (isNew) await axios.post('/api/admin/delivery/partners', { type, ...config })
      else await axios.put(`/api/admin/delivery/partners/${partner._id}`, { name: f.name, config })
      toast.success(type === 'shiprocket' ? 'Saved — now click “Test connection”' : 'Saved')
      onSaved()
    } catch (e) {
      toast.error(errMsg(e, 'Could not save'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={isNew ? (type === 'shiprocket' ? 'Connect Shiprocket' : 'Add a courier') : `Edit ${partner.name}`} onClose={onClose}>
      <div className="space-y-4">
        <Field label="Name">
          <input value={f.name} onChange={set('name')} maxLength={60} placeholder={type === 'manual' ? 'e.g. Porter' : ''} className={input} />
        </Field>

        {type === 'shiprocket' ? (
          <>
            <div className="rounded-2xl bg-gray-50 p-3 text-xs text-gray-600">
              In Shiprocket: <b>Settings → API → Configure → Create an API user</b>. Use a different email from your Shiprocket login. Also save a pickup address under
              Settings → Pickup Addresses.{' '}
              <a href="https://app.shiprocket.in/" target="_blank" rel="noopener" className="inline-flex items-center gap-0.5 font-semibold text-[#F2541B]">
                Open Shiprocket <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <Field label="API user email">
              <input value={f.email} onChange={set('email')} type="email" autoComplete="off" placeholder={!isNew && partner.hasSecret ? 'Saved — type to change' : ''} className={input} />
            </Field>
            <Field label="API user password" hint="Stored encrypted. Never shown again.">
              <input value={f.password} onChange={set('password')} type="password" autoComplete="new-password" placeholder={!isNew && partner.hasSecret ? '••••••••  (saved)' : ''} className={input} />
            </Field>
            <Field label="Pickup location name" hint="Exactly as saved in Shiprocket (e.g. “Primary”). Test connection lists them.">
              <input value={f.pickupLocation} onChange={set('pickupLocation')} className={input} />
            </Field>
            <div className="grid grid-cols-4 gap-2">
              <Field label="Kg">
                <input type="number" step="0.05" min={0.05} value={f.defaultWeightKg} onChange={set('defaultWeightKg')} className={input} />
              </Field>
              <Field label="L cm">
                <input type="number" min={1} value={f.length} onChange={set('length')} className={input} />
              </Field>
              <Field label="B cm">
                <input type="number" min={1} value={f.breadth} onChange={set('breadth')} className={input} />
              </Field>
              <Field label="H cm">
                <input type="number" min={1} value={f.height} onChange={set('height')} className={input} />
              </Field>
            </div>
            <p className="-mt-2 text-[11px] text-gray-400">Default box. Weight is worked out from pack sizes (200 g, 1 kg…) when possible.</p>
            <Field label="Pick courier by">
              <select value={f.courierChoice} onChange={set('courierChoice')} className={input}>
                <option value="recommended">Shiprocket’s recommendation</option>
                <option value="cheapest">Cheapest</option>
                <option value="fastest">Fastest</option>
              </select>
            </Field>
            <label className="flex items-center gap-3 rounded-2xl bg-gray-50 p-3 text-sm font-semibold text-gray-800">
              <input type="checkbox" checked={f.autoPickup} onChange={(e) => setF({ ...f, autoPickup: e.target.checked })} className="h-4 w-4 accent-[#F2541B]" />
              Request pickup automatically when shipping
            </label>
          </>
        ) : (
          <>
            <Field label="Courier / service name" hint="Shown to the customer">
              <input value={f.courierName} onChange={set('courierName')} maxLength={60} placeholder="Porter" className={input} />
            </Field>
            <Field label="Tracking link" hint="Use {awb} where the tracking number goes, e.g. https://courier.com/track/{awb}">
              <input value={f.trackingUrlTemplate} onChange={set('trackingUrlTemplate')} placeholder="https://…/{awb}" className={input} />
            </Field>
            <Field label="Contact phone (optional)">
              <input value={f.contactPhone} onChange={set('contactPhone')} className={input} />
            </Field>
            <Field label="Notes (optional)">
              <textarea value={f.notes} onChange={set('notes')} rows={2} maxLength={300} className={input} />
            </Field>
          </>
        )}

        <button onClick={save} disabled={busy} className={btn.primary + ' w-full py-3'}>
          {busy ? 'Saving…' : 'Save'}
        </button>
      </div>
    </Modal>
  )
}

