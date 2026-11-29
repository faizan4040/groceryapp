import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"
import connectDB from "@/lib/db"
import Grocery from "@/models/grocery.models"

/* ── GET: fetch all grocery items (for notifications/stock checks) ── */
export async function GET() {
  try {
    await connectDB();

    // Optional: Check if user is admin
    const session = await auth();
    if (session?.user?.role !== "admin") {
      return NextResponse.json({ message: "Unauthorized" }, { status: 403 });
    }

    // Fetch items from your Grocery model
    const groceries = await Grocery.find({}).sort({ updatedAt: -1 });

    // The sidebar expects 'items' or 'groceries' in the response
    return NextResponse.json({ 
      success: true, 
      items: groceries 
    }, { status: 200 });

  } catch (err: any) {
    console.error("[GET /api/admin/stock-orders]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// PATCH / DELETE for a single item live in ./[id]/route.ts
