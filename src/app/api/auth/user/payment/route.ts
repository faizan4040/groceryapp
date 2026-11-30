import { NextResponse } from "next/server";

/**
 * Old order endpoint — it trusted the userId and prices sent by the browser, so it is switched off.
 * Orders are placed through POST /api/auth/user/order (server-side prices, stock and coupon checks).
 */
export async function POST() {
  return NextResponse.json(
    { success: false, message: "This endpoint is no longer used. Please refresh the page and place your order again." },
    { status: 410 }
  );
}
