import { auth } from "@/auth";
import connectDB from "@/lib/db";
import User from "@/models/user.models";
import { NextRequest, NextResponse } from "next/server";

const MOBILE = /^[6-9]\d{9}$/; // Indian 10-digit mobile

/**
 * "Complete your profile" — saves the mobile number and the account type.
 * Customers can't pick their own role: everyone becomes a customer ("user"),
 * except the very first account, which may become admin while no admin exists.
 * An existing role is never changed here (delivery partners are set by the admin).
 */
export async function POST(req: NextRequest) {
  try {
    await connectDB();

    const session = await auth();
    if (!session?.user?.email) {
      return NextResponse.json({ message: "Please login again" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const mobile = String(body.mobile ?? "").replace(/\D/g, "").slice(-10);
    if (!MOBILE.test(mobile)) {
      return NextResponse.json({ message: "Enter a valid 10-digit mobile number" }, { status: 400 });
    }

    const me = await User.findOne({ email: session.user.email });
    if (!me) return NextResponse.json({ message: "User not found" }, { status: 404 });

    let role = me.role;
    if (!role) {
      const wantsAdmin = body.role === "admin";
      const adminExists = wantsAdmin ? !!(await User.exists({ role: "admin" })) : true;
      role = wantsAdmin && !adminExists ? "admin" : "user";
    }

    me.mobile = mobile;
    me.role = role;
    await me.save();

    return NextResponse.json(
      { success: true, user: { _id: me._id, name: me.name, email: me.email, role: me.role, mobile: me.mobile } },
      { status: 200 }
    );
  } catch (error: unknown) {
    if ((error as { code?: number })?.code === 11000) {
      return NextResponse.json({ message: "This mobile number is already linked to another account" }, { status: 409 });
    }
    console.error("EDIT ROLE/MOBILE ERROR:", error);
    return NextResponse.json({ message: "Could not save your details. Please try again." }, { status: 500 });
  }
}
