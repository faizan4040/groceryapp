import connectDB from "@/lib/db";
import Order from "@/models/order.model";
import User from "@/models/user.models";
import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import Razorpay from "razorpay";
import { evaluateCoupon, redeemCoupon } from "@/lib/coupons";
import { notifyNewOrder } from "@/lib/notifyAdmins";
import { auth } from "@/auth";
import { deliveryQuote, priceItems, releaseStock, reserveStock } from "@/lib/orderPricing";
import { ensureInvoiceNo } from "@/lib/finance";

export async function POST(req: NextRequest) {
  try {
    await connectDB();

    const body = await req.json();

    const { items, paymentMethod, totalAmount, address } = body;

    /* ───────────────────────── VALIDATION ───────────────────────── */

    // the customer is whoever is logged in — never a userId sent by the browser
    const session = await auth();
    if (!session?.user?.email) {
      return NextResponse.json(
        { success: false, message: "Please login to place your order." },
        { status: 401 }
      );
    }

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { success: false, message: "Items must be a non-empty array" },
        { status: 400 }
      );
    }

    if (!["cod", "online"].includes(paymentMethod)) {
      return NextResponse.json(
        { success: false, message: "Invalid paymentMethod (cod | online)" },
        { status: 400 }
      );
    }


    if (!address?.fullName || !address?.mobile || !address?.fullAddress) {
      return NextResponse.json(
        { success: false, message: "Incomplete address details" },
        { status: 400 }
      );
    }

    /* ───────────────────────── USER CHECK ───────────────────────── */

    const user = await User.findOne({ email: session.user.email });
    if (!user) {
      return NextResponse.json(
        { success: false, message: "User not found" },
        { status: 404 }
      );
    }

    /* ───────────────────────── PRICES (from the database) ───────────────────────── */

    const userId = String(user._id);

    const priced = await priceItems(items);
    if (!priced.ok) {
      return NextResponse.json({ success: false, message: priced.message }, { status: priced.status });
    }
    const validatedItems = priced.items;
    const subtotal = priced.subtotal;

    /* ───────────────────────── COUPON (re-checked on the server) ───────────────────────── */

    let appliedCoupon: string | null = null;
    let discount = 0;

    if (body.couponCode) {
      const result = await evaluateCoupon(body.couponCode, subtotal);
      if (!result.ok) {
        return NextResponse.json({ success: false, message: `Coupon: ${result.message}` }, { status: 400 });
      }
      appliedCoupon = result.code;
      discount = result.discountAmount;
    }

    // the amount actually charged is always the server's own total
    const { fee: deliveryFee } = await deliveryQuote(priced.delivery, subtotal);
    const parsedTotal = Math.round((subtotal - discount + deliveryFee) * 100) / 100;

    // if the cart showed a different total (price changed since it was added), ask the customer to review
    const clientTotal = Number(totalAmount);
    if (Number.isFinite(clientTotal) && Math.abs(clientTotal - parsedTotal) > 1) {
      return NextResponse.json(
        {
          success: false,
          message: `Prices in your cart have changed. Your new total is ₹${parsedTotal.toLocaleString("en-IN")} — please review your cart and place the order again.`,
          total: parsedTotal,
        },
        { status: 409 }
      );
    }

    /* ───────────────────────── STOCK (reserved atomically) ───────────────────────── */

    const reserved = await reserveStock(validatedItems);
    if (!reserved.ok) {
      return NextResponse.json({ success: false, message: reserved.message }, { status: reserved.status });
    }

    // count the coupon use (atomic — fails if someone just used the last one)
    if (appliedCoupon && !(await redeemCoupon(appliedCoupon))) {
      await releaseStock(validatedItems);
      return NextResponse.json({ success: false, message: "Coupon: this coupon is no longer available" }, { status: 400 });
    }

  try {
    /* ───────────────────────── COD FLOW ───────────────────────── */

    if (paymentMethod === "cod") {
      const order = await Order.create({
        userId: new mongoose.Types.ObjectId(userId),
        items: validatedItems,
        paymentMethod: "cod",
        totalAmount: parsedTotal,
        address,
        isPaid: false,
        couponCode: appliedCoupon,
        discount,
        subtotal,
        deliveryFee,
        statusHistory: [{ status: "pending", at: new Date() }],
      });

      await notifyNewOrder(order);
      await ensureInvoiceNo(order).catch((e) => console.error("[finance] invoice", e)); // bill number

      console.log("COD ORDER CREATED:", order._id);

      return NextResponse.json({
        success: true,
        message: "Order placed successfully (COD)",
        orderId: order._id,
      });
    }
    
     
    /* ───────────────────────── RAZORPAY FLOW ───────────────────────── */

    if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
      await releaseStock(validatedItems);
      return NextResponse.json(
        { success: false, message: "Online payment is not available right now — please choose Cash on Delivery" },
        { status: 500 }
      );
    }

    const razorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET,
    });

    const razorpayOrder = await razorpay.orders.create({
      amount: Math.round(parsedTotal * 100), // ₹ → paise
      currency: "INR",
      receipt: `order_${Date.now()}`,
    });

    const order = await Order.create({
    userId: new mongoose.Types.ObjectId(userId), 
    items: validatedItems,
    paymentMethod: "online",
    totalAmount: parsedTotal,
    address,
    razorpayOrderId: razorpayOrder.id,
    isPaid: false,
    couponCode: appliedCoupon,
    discount,
    subtotal,
    deliveryFee,
    statusHistory: [{ status: "pending", at: new Date() }],
  });

    console.log(" ONLINE ORDER CREATED:", order._id);

    return NextResponse.json({
      success: true,
      message: "Razorpay order created",
      orderId: order._id,
      razorpayOrderId: razorpayOrder.id,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency,
      key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
    });

  } catch (err) {
    // creating the order failed after stock was taken — put it back
    await releaseStock(validatedItems);
    throw err;
  }

  } catch (error: any) {
    console.error(" ORDER ERROR:", error.message);

    return NextResponse.json(
      {
        success: false,
        message: error.message || "Internal Server Error",
      },
      { status: 500 }
    );
  }
}
