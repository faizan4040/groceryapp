import { NextRequest, NextResponse } from "next/server"
import connectDB from "@/lib/db"
import Order from "@/models/order.model"
import DeliveryAssignment from "@/models/deliveryAssignment.model"
import User from "@/models/user.models"
import emitEventHandler from "@/lib/emitEventHandler"
import { isAdmin } from "@/lib/requireAdmin"
import { canMove, STATUS_LABEL, type OrderStatus } from "@/lib/orderStatus"
import { releaseStock } from "@/lib/orderPricing"
import { afterOrderUpdate } from "@/lib/finance"

export async function PUT(req: NextRequest) {
  try {
    console.log(" [PUT /api/admin/update-order]")

    await connectDB()

    // only admins can change orders
    if (!(await isAdmin())) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 403 }
      )
    }

    const { orderId, status, isPaid } = await req.json()

    if (!orderId) {
      return NextResponse.json(
        { success: false, message: "Order ID required" },
        { status: 400 }
      )
    }

    // Get order
    const order = await Order.findById(orderId)

    if (!order) {
      return NextResponse.json(
        { success: false, message: "Order not found" },
        { status: 404 }
      )
    }

    // Update fields — status may only move forward (or be cancelled)
    const prevStatus = order.status
    const statusChanged = status !== undefined && status !== prevStatus
    if (statusChanged) {
      if (!canMove(prevStatus, status)) {
        return NextResponse.json(
          { success: false, message: `Can't change an order from "${STATUS_LABEL[prevStatus as OrderStatus] ?? prevStatus}" to "${STATUS_LABEL[status as OrderStatus] ?? status}"` },
          { status: 400 }
        )
      }
      order.status = status
      order.statusHistory = [...(order.statusHistory ?? []), { status, at: new Date() }]
      // cash on delivery is collected at the door
      if (status === "delivered" && order.paymentMethod === "cod") { order.isPaid = true; order.paidAt = order.paidAt ?? new Date() }
    }
    if (isPaid !== undefined && typeof isPaid === "boolean") order.isPaid = isPaid

    // BROADCAST LOGIC (FIXED FOR MULTIPLE ORDERS)
    if (status === "out for delivery" && !order.assignment && !order.shipment) { // courier orders don't go to our riders
      console.log(" Broadcasting order...")

      const { latitude, longitude } = order.address || {}

      if (latitude && longitude) {
        //  Find ALL nearby delivery boys (NO BUSY FILTER )
        const nearByDeliveryBoys = await User.find({
          role: "deliveryBoy",
          location: {
            $near: {
              $geometry: {
                type: "Point",
                coordinates: [Number(longitude), Number(latitude)],
              },
              $maxDistance: 10000, // 10km
            },
          },
        })

        console.log(" Found delivery boys:", nearByDeliveryBoys.length)

        if (nearByDeliveryBoys.length > 0) {
          //  Create assignment (MULTIPLE ORDERS ALLOWED)
          const deliveryAssignment = await DeliveryAssignment.create({
            order: order._id,
            broadcastedTo: nearByDeliveryBoys.map((b) => b._id), // ObjectId
            status: "broadcasted",
          })

          order.assignment = deliveryAssignment._id

          console.log(" Sending socket event...")

          //  Emit socket event to ALL delivery boys
          await emitEventHandler("new-delivery-request", {
            orderId: order._id,
            assignmentId: deliveryAssignment._id,
            orderTotal: order.totalAmount,
            paymentMethod: order.paymentMethod,
            address: order.address,
            items: order.items,
            candidates: nearByDeliveryBoys.map((b) => ({
              id: b._id.toString(),
              name: b.name,
              mobile: b.mobile,
            })),
          })
        } else {
          console.log(" No delivery boys found nearby")
        }
      }
    }

    //  ASSIGNMENT STATUS SYNC
    if (status && order.assignment) {
      if (status === "delivered") {
        console.log(" Delivered → completing assignment")

        await DeliveryAssignment.findByIdAndUpdate(order.assignment, {
          status: "completed",
        })
      }

      if (status === "cancelled") {
        console.log(" Cancelled → failing assignment")

        await DeliveryAssignment.findByIdAndUpdate(order.assignment, {
          status: "failed",
        })
      }
    }

    await order.save()

    console.log(" Order updated")

    //  Emit order update
    // cancelled → the packs go back on the shelf
    if (statusChanged && status === "cancelled") {
      await releaseStock(order.items.map((i: { grocery: unknown; quantity: number; variant?: string }) => ({ grocery: i.grocery, quantity: i.quantity, variant: i.variant || "" })))
    }

    // wallet credit / automatic refund on cancel
    const refund = await afterOrderUpdate(order, prevStatus)

    if (statusChanged) {
      const update = { orderId: String(order._id), status: order.status, at: new Date().toISOString() }
      await emitEventHandler("order-status-update", update, String(order.userId)) // the customer
      await emitEventHandler("order-status-update", update, "admins")            // other admin screens
    }

    return NextResponse.json({
      success: true,
      message: refund && !refund.ok ? `Order updated, but the refund failed: ${refund.message}` : "Order updated successfully",
      order,
      refund,
    })
  } catch (error: any) {
    console.error(" Update order error:", error)

    return NextResponse.json(
      { success: false, message: error?.message || "Server error" },
      { status: 500 }
    )
  }
}


