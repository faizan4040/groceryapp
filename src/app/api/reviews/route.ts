import connectDB from '@/lib/db';
import Review from '@/models/review.model';
import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { auth } from '@/auth';
import User from '@/models/user.models';
import Grocery from '@/models/grocery.models';
import { isAdmin } from '@/lib/requireAdmin';

/** The signed-in user's database record (never trust a userId sent by the browser). */
async function sessionUser() {
  const session = await auth();
  if (!session?.user?.email) return null;
  return User.findOne({ email: session.user.email }, '_id role').lean<{ _id: mongoose.Types.ObjectId; role?: string }>();
}

export async function GET(req: NextRequest) {
  try {
    await connectDB();

    const { searchParams } = new URL(req.url);
    const groceryId = searchParams.get('groceryId');
    const all       = searchParams.get('all');

    let reviews;

    if (all === 'true') {
      if (!(await isAdmin())) {
        return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 403 });
      }
      // Admin: all reviews with user + product info populated
      reviews = await Review.find({})
        .populate('userId', 'name email mobile image')
        .populate({ path: 'groceryId', select: 'name image', model: Grocery })
        .sort({ createdAt: -1 })
        .lean();
    } else if (groceryId) {
      // Product page: reviews for one product
      if (!mongoose.Types.ObjectId.isValid(groceryId)) {
        return NextResponse.json({ success: true, reviews: [], total: 0 });
      }
      reviews = await Review.find({ groceryId })
        .populate('userId', 'name image')
        .sort({ createdAt: -1 })
        .lean();
    } else {
      return NextResponse.json(
        { success: false, message: 'Provide groceryId or all=true' },
        { status: 400 }
      );
    }

    const serialized = JSON.parse(JSON.stringify(reviews));

    return NextResponse.json(
      { success: true, reviews: serialized, total: serialized.length },
      { status: 200 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 }
    );
  }
}

// POST /api/reviews  → submit a review
export async function POST(req: NextRequest) {
  try {
    await connectDB();

    const me = await sessionUser();
    if (!me) {
      return NextResponse.json({ success: false, message: 'Please login to write a review.' }, { status: 401 });
    }
    const userId = me._id;

    const body = await req.json();
    const groceryId = body.groceryId;
    const rating = Math.round(Number(body.rating));
    const comment = typeof body.comment === 'string' ? body.comment.trim().slice(0, 500) : '';

    if (!groceryId || !mongoose.Types.ObjectId.isValid(groceryId) || !rating || !comment) {
      return NextResponse.json(
        { success: false, message: 'Please add a star rating and a comment.' },
        { status: 400 }
      );
    }

    if (rating < 1 || rating > 5) {
      return NextResponse.json(
        { success: false, message: 'Rating must be between 1 and 5' },
        { status: 400 }
      );
    }

    // Upsert: update if already reviewed, create if not
    const review = await Review.findOneAndUpdate(
      { userId, groceryId },
      { rating, comment },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).populate('userId', 'name image');

    return NextResponse.json(
      { success: true, review: JSON.parse(JSON.stringify(review)) },
      { status: 201 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 }
    );
  }
}

// DELETE /api/reviews?id=xxx  → admin delete
export async function DELETE(req: NextRequest) {
  try {
    await connectDB();

    const id = new URL(req.url).searchParams.get('id');
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ success: false, message: 'Review ID required' }, { status: 400 });
    }

    // admins can delete any review; customers only their own
    const me = await sessionUser();
    if (!me) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    const filter = me.role === 'admin' ? { _id: id } : { _id: id, userId: me._id };
    const deleted = await Review.findOneAndDelete(filter);
    if (!deleted) return NextResponse.json({ success: false, message: 'Review not found' }, { status: 404 });
    return NextResponse.json({ success: true, message: 'Review deleted' });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}