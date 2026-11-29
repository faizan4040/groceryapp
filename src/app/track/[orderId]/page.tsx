import { auth } from "@/auth";
// app/track/[orderId]/page.tsx
// Customer order tracking page — shows live map when order is out for delivery

import { redirect } from "next/navigation"
import connectDB from "@/lib/db"
import Order from "@/models/order.model"
import User from "@/models/user.models"
import LiveTrackingMap from "@/components/delivery/LiveTrackingMap"

interface Props {
  params: Promise<{ orderId: string }>
}

export default async function TrackOrderPage({ params }: Props) {
  const { orderId } = await params
  const session = await auth()
  if (!session?.user) redirect("/login")

  await connectDB()
  const order = await Order.findById(orderId).lean() as any

  // compare with our database id (session.user.id can be a Google account id)
  const me = session.user.email ? await User.findOne({ email: session.user.email }, "_id role").lean<{ _id: unknown; role?: string }>() : null
  if (!order || !me || (order.userId.toString() !== String(me._id) && me.role !== "admin")) {
    redirect("/orders")
  }

  const isOutForDelivery = ["out for delivery", "shipped"].includes(order.status)

  return (
    <div className="max-w-xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-black text-gray-900 mb-1">Track Order</h1>
      <p className="text-sm text-gray-400 font-mono mb-6">#{orderId.slice(-10)}</p>

      {isOutForDelivery ? (
        <LiveTrackingMap
          orderId={orderId}
          destinationLat={order.address?.latitude ?? null}
          destinationLng={order.address?.longitude ?? null}
        />
      ) : (
        <div className="bg-gray-50 rounded-2xl p-8 text-center text-gray-500">
          <p className="text-4xl mb-3">📦</p>
          <p className="font-semibold">Live tracking starts when your order is out for delivery.</p>
          <p className="text-sm mt-1 text-gray-400">Current status: <span className="font-bold capitalize">{order.status}</span></p>
        </div>
      )}
    </div>
  )
}