import mongoose, { Document, Schema, model, models } from 'mongoose';

export interface IOrderItem {
  grocery:  string;
  name:     string;
  price:    number;
  unit:     string;
  quantity: number;
  image:    string;
  variant?: string;  // pack label used for stock ('' = no pack sizes)
}

export interface IAddress {
  fullName:    string;
  mobile:      string;
  city:        string;
  state:       string;
  pincode:     string;
  fullAddress: string;
  latitude?:   number | null;
  longitude?:  number | null;
}

export interface IOrder extends Document {
  userId:        string;          
  items:         IOrderItem[];
  totalAmount:   number;
  address:       IAddress;
  paymentMethod: 'cod' | 'online';
  isPaid:        boolean;
  status:        'pending' | 'confirmed' | 'packed' | 'shipped' | 'out for delivery' | 'delivered' | 'cancelled';
  statusHistory?: { status: string; at: Date; note?: string }[];

  assignmentDeliveryBoy?: mongoose.Types.ObjectId;
  assignment?: mongoose.Types.ObjectId

  razorpayOrderId?:   string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
  couponCode?:   string;
  discount?:     number;
  subtotal?:     number;   // items total before discount
  deliveryFee?:  number;
  invoiceNo?:    string;
  invoiceDate?:  Date;
  paidAt?:       Date;
  refundedAmount?: number;
  refundStatus?: 'none' | 'partial' | 'full';
  returnStatus?: string | null; // latest return request status
  shipment?: mongoose.Types.ObjectId | null; // current courier shipment
  courier?: { partner?: string; courierName?: string; awb?: string; trackingUrl?: string; status?: string } | null;
  createdAt?:    Date;
  updatedAt?:    Date;
}

const OrderItemSchema = new Schema<IOrderItem>({
  grocery:  { type: String, required: true },
  name:     { type: String, required: true },
  price:    { type: Number, required: true },
  unit:     { type: String, required: true },
  quantity: { type: Number, required: true },
  image:    { type: String, default: '' },
  variant:  { type: String, default: '' },
}, { _id: false });

const AddressSchema = new Schema<IAddress>({
  fullName:    { type: String, required: true },
  mobile:      { type: String, required: true },
  city:        { type: String, default: '' },
  state:       { type: String, default: '' },
  pincode:     { type: String, default: '' },
  fullAddress: { type: String, required: true },
  latitude:    { type: Number, default: null },
  longitude:   { type: Number, default: null },
}, { _id: false });

const OrderSchema = new Schema<IOrder>({
 
  userId: {
    type:     String,
    required: true,
    index:    true,
  },

  items:         { type: [OrderItemSchema], required: true },
  totalAmount:   { type: Number, required: true },
  address:       { type: AddressSchema, required: true },
  paymentMethod: { type: String, enum: ['cod', 'online'], required: true },
  isPaid:        { type: Boolean, default: false },
  status: {
    type:    String,
    enum:    ['pending', 'confirmed', 'packed', 'shipped', 'out for delivery', 'delivered', 'cancelled'],
    default: 'pending',
  },

  assignment:{
     type: mongoose.Schema.Types.ObjectId,
     ref: "DeliveryAssignemnt",
     default: null
  },

  assignmentDeliveryBoy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
  },

  razorpayOrderId:   { type: String },
  razorpayPaymentId: { type: String },
  couponCode:        { type: String, default: null },
  // when each step happened — drives the customer's order timeline
  statusHistory:     { type: [{ status: String, at: Date, note: String, _id: false }], default: [] },
  discount:          { type: Number, default: 0 },

  // finance
  subtotal:          { type: Number },
  deliveryFee:       { type: Number, default: 0 },
  invoiceNo:         { type: String, index: true, sparse: true },
  invoiceDate:       { type: Date },
  paidAt:            { type: Date },
  razorpaySignature: { type: String, select: false },
  refundedAmount:    { type: Number, default: 0 },
  refundStatus:      { type: String, enum: ['none', 'partial', 'full'], default: 'none' },
  returnStatus:      { type: String, default: null },

  // third-party delivery (Shiprocket / any courier) — summary for lists and the customer
  shipment:          { type: mongoose.Schema.Types.ObjectId, ref: 'Shipment', default: null },
  courier: {
    partner:     String,
    courierName: String,
    awb:         String,
    trackingUrl: String,
    status:      String,
  },

}, { timestamps: true });

// In development, hot reload keeps the old compiled model (with an outdated schema).
// Drop it so changes like new status values take effect without restarting the server.
if (process.env.NODE_ENV !== 'production' && models.Order) {
  delete (mongoose.connection.models as Record<string, unknown>).Order;
  delete (models as Record<string, unknown>).Order;
}

const Order = models.Order || model<IOrder>('Order', OrderSchema);
export default Order;





