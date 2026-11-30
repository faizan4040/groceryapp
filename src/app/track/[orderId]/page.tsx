import { auth } from "@/auth";
// Customer order tracking — courier timeline (Shiprocket / other courier) or the live rider map

import Link from "next/link"
import { redirect } from "next/navigation"
import mongoose from "mongoose"
import connectDB from "@/lib/db"
import Order from "@/models/order.model"
import User from "@/models/user.models"
import { Shipment, SHIPMENT_LABEL, type ShipmentStatus } from "@/models/delivery.models"
import LiveTrackingMap from "@/components/delivery/LiveTrackingMap"

interface Props {
  params: Promise<{ orderId: string }>
}

const when = (d: Date | string) =>
  new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" })

export default async function TrackOrderPage({ params }: Props) {
  const { orderId } = await params
  const session = await auth()
  if (!session?.user) redirect(`/login?callbackUrl=/track/${orderId}`)
  if (!mongoose.Types.ObjectId.isValid(orderId)) redirect("/user/my-orders")

  await connectDB()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const order = await Order.findById(orderId).lean() as any

  // compare with our database id (session.user.id can be a Google account id)
  const me = session.user.email ? await User.findOne({ email: session.user.email }, "_id role").lean<{ _id: unknown; role?: string }>() : null
  if (!order || !me || (order.userId.toString() !== String(me._id) && me.role !== "admin")) {
    redirect("/user/my-orders")
  }

  const shipment = order.shipment ? await Shipment.findById(order.shipment).lean() : null
  const isOutForDelivery = ["out for delivery", "shipped"].includes(order.status)

  return (
    <div className="mx-auto max-w-xl px-4 py-8">
      <Link href="/user/my-orders" className="text-sm font-semibold text-[#E4553A]">← My orders</Link>
      <h1 className="mb-1 mt-3 text-2xl font-black text-gray-900">Track order</h1>
      <p className="mb-6 font-mono text-sm text-gray-400">#{orderId.slice(-6).toUpperCase()}</p>

      {shipment ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#EFE6D8] bg-white p-5">
            <p className="text-xs font-bold uppercase tracking-widest text-gray-400">Shipped with</p>
            <p className="mt-1 text-lg font-bold text-gray-900">{shipment.courierName || shipment.partnerName}</p>
            <p className="mt-1 inline-block rounded-full bg-[#FFF3EE] px-3 py-1 text-xs font-bold text-[#C9432A]">
              {SHIPMENT_LABEL[shipment.status as ShipmentStatus] ?? shipment.status}
            </p>
            <dl className="mt-3 space-y-1 text-sm">
              {shipment.awb && (
                <div className="flex justify-between gap-3">
                  <dt className="text-gray-500">Tracking number</dt>
                  <dd className="font-mono font-semibold text-gray-900">{shipment.awb}</dd>
                </div>
              )}
              {shipment.etd && shipment.status !== "delivered" && (
                <div className="flex justify-between gap-3">
                  <dt className="text-gray-500">Expected by</dt>
                  <dd className="font-semibold text-gray-900">{shipment.etd}</dd>
                </div>
              )}
              {shipment.codAmount > 0 && shipment.status !== "delivered" && (
                <div className="flex justify-between gap-3">
                  <dt className="text-gray-500">Pay at the door</dt>
                  <dd className="font-semibold text-gray-900">₹{shipment.codAmount.toLocaleString("en-IN")}</dd>
                </div>
              )}
            </dl>
            {shipment.trackingUrl && (
              <a href={shipment.trackingUrl} target="_blank" rel="noopener" className="mt-4 inline-block rounded-full bg-[#E4553A] px-5 py-2.5 text-sm font-bold text-white">
                Track on courier website
              </a>
            )}
          </div>

          {shipment.events?.length > 0 && (
            <ol className="space-y-3 rounded-2xl border border-[#EFE6D8] bg-white p-5">
              {shipment.events.map((e, i) => (
                <li key={i} className="flex gap-3">
                  <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${i === 0 ? "bg-[#E4553A]" : "bg-gray-300"}`} />
                  <div>
                    <p className={`text-sm ${i === 0 ? "font-bold text-gray-900" : "text-gray-700"}`}>{e.label}</p>
                    <p className="text-xs text-gray-400">
                      {when(e.at)}
                      {e.location ? ` · ${e.location}` : ""}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
      ) : isOutForDelivery ? (
        <LiveTrackingMap
          orderId={orderId}
          destinationLat={order.address?.latitude ?? null}
          destinationLng={order.address?.longitude ?? null}
        />
      ) : (
        <div className="rounded-2xl bg-gray-50 p-8 text-center text-gray-500">
          <p className="mb-3 text-4xl">📦</p>
          <p className="font-semibold">Tracking starts when your order is handed to the delivery partner.</p>
          <p className="mt-1 text-sm text-gray-400">Current status: <span className="font-bold capitalize">{order.status}</span></p>
        </div>
      )}
    </div>
  )
}
