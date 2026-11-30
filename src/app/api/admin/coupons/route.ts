import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/requireAdmin";
import connectDB from "@/lib/db";
import couponsModel from "@/models/coupons.model";

// GET: Fetch all coupons
export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
  try {
    await connectDB();
    const coupons = await couponsModel.find({}).sort({ createdAt: -1 });
    return NextResponse.json({ coupons }, { status: 200 });
  } catch (error) {
    return NextResponse.json({ message: "Failed to fetch coupons" }, { status: 500 });
  }
}

// POST: Create a new coupon
export async function POST(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
  try {
    await connectDB();
    const body = await req.json().catch(() => ({}));

    const code = String(body.code ?? "").trim().toUpperCase();
    const discountType = body.discountType === "fixed" ? "fixed" : "percentage";
    const discountValue = Number(body.discountValue);
    const rawLimit = body.usageLimit;
    const usageLimit = rawLimit === null || rawLimit === undefined || rawLimit === "" ? null : Number(rawLimit);
    const minPurchase = body.minPurchase === undefined || body.minPurchase === "" ? 0 : Number(body.minPurchase);

    if (!/^[A-Z0-9_-]{3,20}$/.test(code)) {
      return NextResponse.json({ message: "Code must be 3–20 letters/numbers (no spaces)" }, { status: 400 });
    }
    if (!Number.isFinite(discountValue) || discountValue <= 0) {
      return NextResponse.json({ message: "Discount value must be greater than 0" }, { status: 400 });
    }
    if (discountType === "percentage" && discountValue > 100) {
      return NextResponse.json({ message: "Percentage discount can't be more than 100" }, { status: 400 });
    }
    if (usageLimit !== null && (!Number.isInteger(usageLimit) || usageLimit < 1)) {
      return NextResponse.json({ message: "Usage limit must be a whole number (1 or more)" }, { status: 400 });
    }
    if (!Number.isFinite(minPurchase) || minPurchase < 0) {
      return NextResponse.json({ message: "Minimum purchase can't be negative" }, { status: 400 });
    }

    // A plain date (YYYY-MM-DD) means "valid through the end of that day" in India time.
    const rawDate = String(body.expiryDate ?? "");
    const expiryDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
      ? new Date(`${rawDate}T23:59:59.999+05:30`)
      : new Date(rawDate);
    if (!rawDate || Number.isNaN(expiryDate.getTime())) {
      return NextResponse.json({ message: "Choose a valid expiry date" }, { status: 400 });
    }
    if (expiryDate < new Date()) {
      return NextResponse.json({ message: "Expiry date can't be in the past" }, { status: 400 });
    }

    const newCoupon = await couponsModel.create({
      code,
      discountType,
      discountValue,
      expiryDate,
      usageLimit,
      minPurchase,
    });
    return NextResponse.json({ message: "Coupon created", coupon: newCoupon }, { status: 201 });
  } catch (error: unknown) {
    if ((error as { code?: number })?.code === 11000) {
      return NextResponse.json({ message: "Coupon code already exists" }, { status: 400 });
    }
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}