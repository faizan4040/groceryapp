import { auth } from '@/auth';
import connectDB from '@/lib/db';
import Order from '@/models/order.model';
import User from '@/models/user.models';
import { NextResponse } from 'next/server';

/* GET — the signed-in customer's orders, newest first */
export async function GET() {
  try {
    await connectDB();

    const session = await auth();
    if (!session?.user?.email) {
      return NextResponse.json({ message: 'Please login to see your orders' }, { status: 401 });
    }

    // look up by email: session.user.id can be a Google account id rather than our database id
    const me = await User.findOne({ email: session.user.email }, '_id').lean<{ _id: unknown }>();
    if (!me) return NextResponse.json([], { status: 200 });

    const orders = await Order.find({ userId: String(me._id) })
      .select('-razorpaySignature')
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json(orders, { status: 200 });
  } catch (error) {
    console.error('my-orders error:', error);
    return NextResponse.json({ message: 'Could not load your orders' }, { status: 500 });
  }
}
