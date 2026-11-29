import connectDB from "@/lib/db";
import User from "@/models/user.models";
import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOBILE = /^[6-9]\d{9}$/;

/* POST — create a customer account (name, email, mobile, password) */
export async function POST(req: Request) {
  try {
    await connectDB();

    const body = await req.json().catch(() => ({}));
    const name = String(body.name ?? "").trim().slice(0, 60);
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const mobile = String(body.mobile ?? "").replace(/\D/g, "").slice(-10);

    if (!name || !email || !password || !mobile) {
      return NextResponse.json({ message: "Please fill in all fields" }, { status: 400 });
    }
    if (!EMAIL.test(email)) return NextResponse.json({ message: "Enter a valid email address" }, { status: 400 });
    if (!MOBILE.test(mobile)) return NextResponse.json({ message: "Enter a valid 10-digit mobile number" }, { status: 400 });
    if (password.length < 6) return NextResponse.json({ message: "Password must be at least 6 characters" }, { status: 400 });

    if (await User.exists({ email })) {
      return NextResponse.json({ message: "An account with this email already exists — please log in" }, { status: 409 });
    }
    if (await User.exists({ mobile })) {
      return NextResponse.json({ message: "This mobile number is already registered" }, { status: 409 });
    }

    const newUser = await User.create({
      name,
      email,
      mobile,
      password: await bcrypt.hash(password, 10),
      role: "user", // sign-up is for customers only
    });

    return NextResponse.json(
      { success: true, message: "Account created", user: { id: newUser._id, name: newUser.name, email: newUser.email } },
      { status: 201 }
    );
  } catch (error: unknown) {
    if ((error as { code?: number })?.code === 11000) {
      return NextResponse.json({ message: "This email or mobile number is already registered" }, { status: 409 });
    }
    console.error("REGISTER ERROR:", error);
    return NextResponse.json({ success: false, message: "Could not create your account. Please try again." }, { status: 500 });
  }
}
