import { NextRequest, NextResponse } from 'next/server'

import connectDB from '@/lib/db'
import Order from '@/models/order.model'
import DeliveryAssignment from '@/models/deliveryAssignment.model'
import User from '@/models/user.models'
import emitEventHandler from '@/lib/emitEventHandler'
import { isAdmin } from '@/lib/requireAdmin'

export async function GET(req: NextRequest) {
  try {
    console.log(' [GET /api/admin/get-orders]')

    await connectDB()

    // admins only — this returns customers' addresses and phone numbers
    if (!(await isAdmin())) {
      return NextResponse.json(
        { success: false, message: 'Unauthorized' },
        { status: 403 }
      )
    }

    const { searchParams } = new URL(req.url)
    const orderId = searchParams.get('orderId') || ''
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '10')
    const status = searchParams.get('status') || ''
    const paymentStatus = searchParams.get('paymentStatus') || ''
    const search = searchParams.get('search') || ''

    console.log('🔍 Params:', { orderId, page, limit, status, paymentStatus, search })

    // ── SINGLE ORDER (for modal) ──────────────────────────────────
    if (orderId) {
      console.log('📍 Fetching single order:', orderId)

      const order = await Order.findById(orderId)
        .populate({
          path: 'assignment',
          model: 'DeliveryAssignment',
          select: 'broadcastedTo assignedTo status acceptedAt createdAt',
        })
        .populate({
          path: 'userId',
          model: User,
          select: 'name email mobile avatar',
        })
        .lean()

      if (!order) {
        console.log(' Order not found')
        return NextResponse.json(
          { success: false, message: 'Order not found' },
          { status: 404 }
        )
      }

      console.log(' Order fetched')

      return NextResponse.json(
        { success: true, order },
        { status: 200 }
      )
    }

    // ── LIST VIEW (table) ────────────────────────────────────────
    console.log('📥 Fetching orders list')

    const query: Record<string, any> = {}

    // Status filter
    if (status && status !== 'all') {
      query.status = status
    }

    // Payment status filter
    if (paymentStatus === 'paid') {
      query.isPaid = true
    } else if (paymentStatus === 'unpaid') {
      query.isPaid = false
    }

    // Search filter
    if (search) {
      query.$or = [
        { _id: { $regex: search, $options: 'i' } },
        { 'address.street': { $regex: search, $options: 'i' } },
        { 'address.city': { $regex: search, $options: 'i' } },
        { 'address.mobile': { $regex: search, $options: 'i' } },
        { paymentMethod: { $regex: search, $options: 'i' } },
      ]
    }

    console.log(' Query:', JSON.stringify(query))

    const skip = (page - 1) * limit
    const totalOrders = await Order.countDocuments(query)

    const orders = await Order.find(query)
      .populate({
        path: 'assignment',
        model: 'DeliveryAssignment',
        select: 'status assignedTo acceptedAt',
      })
      .populate({
        path: 'userId',
          model: User,
        select: 'name email mobile',
      })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean()

    console.log(' Found', orders.length, 'orders')

    return NextResponse.json(
      {
        success: true,
        orders,
        pagination: {
          total: totalOrders,
          page,
          limit,
          totalPages: Math.ceil(totalOrders / limit),
        },
      },
      { status: 200 }
    )

  } catch (error: any) {
    console.error(' Get orders error:', error.message)
    return NextResponse.json(
      { success: false, message: error?.message || 'Failed to fetch orders' },
      { status: 500 }
    )
  }
}

// Same rules as /api/admin/update-order (status checks, stock, wallet, refunds).
export { PUT } from '@/app/api/admin/update-order/route'








// import { NextRequest, NextResponse } from 'next/server'
// import connectDB from '@/lib/db'
// import Order from '@/models/order.model'


// export async function GET(req: NextRequest) {
//   try {
//     await connectDB()

//     const { searchParams } = new URL(req.url)
//     const page = parseInt(searchParams.get('page') || '1')
//     const limit = parseInt(searchParams.get('limit') || '10')
//     const status = searchParams.get('status') || ''
//     const paymentStatus = searchParams.get('paymentStatus') || ''
//     const search = searchParams.get('search') || ''

//     const query: Record<string, unknown> = {}

//     if (status && status !== 'all') query.orderStatus = status
//     if (paymentStatus && paymentStatus !== 'all') query.paymentStatus = paymentStatus
//     if (search) {
//       query.$or = [
//         { orderId: { $regex: search, $options: 'i' } },
//         { 'shippingAddress.name': { $regex: search, $options: 'i' } },
//         { 'shippingAddress.email': { $regex: search, $options: 'i' } },
//       ]
//     }

//     const skip = (page - 1) * limit
//     const totalOrders = await Order.countDocuments(query)
//     const orders = await Order.find(query)
//       .populate('userId', 'name email phone')
//       .sort({ createdAt: -1 })
//       .skip(skip)
//       .limit(limit)
//       .lean()

//     return NextResponse.json({
//       success: true,
//       orders,
//       pagination: {
//         total: totalOrders,
//         page,
//         limit,
//         totalPages: Math.ceil(totalOrders / limit),
//       },
//     })
//   } catch (error) {
//     console.error('Get orders error:', error)
//     return NextResponse.json({ success: false, message: 'Failed to fetch orders' }, { status: 500 })
//   }
// }


// // app/api/admin/update-order/route.ts  ← PUT this in a separate file
// export async function PUT(req: NextRequest) {
//   try {
//     await connectDB()
//     const body = await req.json()
//     const { orderId, orderStatus, paymentStatus } = body

//     if (!orderId) {
//       return NextResponse.json({ success: false, message: 'Order ID required' }, { status: 400 })
//     }

//     const updateData: Record<string, string> = {}
//     if (orderStatus) updateData.orderStatus = orderStatus
//     if (paymentStatus) updateData.paymentStatus = paymentStatus

//     const updatedOrder = await Order.findByIdAndUpdate(
//       orderId,
//       { $set: updateData },
//       { new: true }
//     ).populate('userId', 'name email phone')

//     if (!updatedOrder) {
//       return NextResponse.json({ success: false, message: 'Order not found' }, { status: 404 })
//     }

//     return NextResponse.json({ success: true, order: updatedOrder })
//   } catch (error) {
//     console.error('Update order error:', error)
//     return NextResponse.json({ success: false, message: 'Failed to update order' }, { status: 500 })
//   }
// }