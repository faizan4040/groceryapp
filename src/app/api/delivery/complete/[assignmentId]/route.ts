import { auth } from "@/auth";
import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import connectDB from "@/lib/db";
import DeliveryAssignment from "@/models/deliveryAssignment.model";
import Order from "@/models/order.model";
import User from "@/models/user.models";
import emitEventHandler from "@/lib/emitEventHandler";
import { afterOrderUpdate } from "@/lib/finance";

/**
 * POST — the delivery partner marks their order as delivered.
 * Only the partner the order is assigned to (or an admin) may do this.
 */
export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ assignmentId: string }> }
) {
  try {
    await connectDB();

    const session = await auth();
    if (!session?.user?.email) {
      return NextResponse.json({ success: false, message: "Please login again" }, { status: 401 });
    }
    const me = await User.findOne({ email: session.user.email }, "_id role").lean<{ _id: mongoose.Types.ObjectId; role?: string }>();
    if (!me || (me.role !== "deliveryBoy" && me.role !== "admin")) {
      return NextResponse.json({ success: false, message: "Only delivery partners can complete deliveries" }, { status: 403 });
    }

    const { assignmentId } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(assignmentId)) {
      return NextResponse.json({ success: false, message: "Invalid assignment" }, { status: 400 });
    }

    // the assignment must be accepted and (for partners) assigned to *this* partner
    const ids = [String(me._id), session.user.id].filter(Boolean) as string[];
    const filter: Record<string, unknown> = { _id: assignmentId, status: "assigned" };
    if (me.role !== "admin") filter.assignedTo = { $in: ids };

    const assignment = await DeliveryAssignment.findOneAndUpdate(filter, { status: "completed" }, { new: true });
    if (!assignment) {
      return NextResponse.json({ success: false, message: "This delivery isn't assigned to you or is already completed" }, { status: 404 });
    }

    const order = await Order.findById(assignment.order);
    if (!order) return NextResponse.json({ success: false, message: "Order not found" }, { status: 404 });

    if (order.status !== "delivered" && order.status !== "cancelled") {
      order.status = "delivered";
      order.statusHistory = [...(order.statusHistory ?? []), { status: "delivered", at: new Date() }];
      if (order.paymentMethod === "cod" && !order.isPaid) {
        order.isPaid = true; // cash collected at the door
        order.paidAt = new Date();
      }
      await order.save();
      await afterOrderUpdate(order, "out for delivery"); // COD cash → wallet
    }

    // live update for the customer's tracker and the admin screens
    const update = { orderId: String(order._id), status: order.status, at: new Date().toISOString() };
    await emitEventHandler("order-status-update", update, String(order.userId));
    await emitEventHandler("order-status-update", update, "admins");

    return NextResponse.json({ success: true, message: "Marked as delivered" });
  } catch (error: unknown) {
    console.error("[complete-delivery]", error);
    return NextResponse.json({ success: false, message: "Could not complete the delivery" }, { status: 500 });
  }
}
