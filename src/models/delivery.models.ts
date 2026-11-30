import mongoose, { Schema, model, models } from 'mongoose'

/* ───────────── Delivery partners the admin adds from the panel ───────────── */

export type PartnerType = 'shiprocket' | 'manual'

export interface IDeliveryPartner {
  _id: mongoose.Types.ObjectId
  name: string
  type: PartnerType
  active: boolean
  isDefault: boolean
  archived: boolean
  // non-secret settings (pickup location, package defaults, tracking link…)
  config: Record<string, unknown>
  // API passwords / keys — AES-GCM encrypted, never sent to the browser
  secretEnc?: string
  tokenEnc?: string // cached API token
  tokenExpires?: Date
  webhookToken: string // couriers send this back so we know an update is genuine
  lastTest?: { at: Date; ok: boolean; message: string }
  createdAt: Date
  updatedAt: Date
}

const PartnerSchema = new Schema<IDeliveryPartner>(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    type: { type: String, enum: ['shiprocket', 'manual'], required: true },
    active: { type: Boolean, default: true },
    isDefault: { type: Boolean, default: false },
    archived: { type: Boolean, default: false },
    config: { type: Schema.Types.Mixed, default: {} },
    secretEnc: { type: String, select: false },
    tokenEnc: { type: String, select: false },
    tokenExpires: { type: Date, select: false },
    webhookToken: { type: String, required: true },
    lastTest: { at: Date, ok: Boolean, message: String },
  },
  { timestamps: true, minimize: false },
)

/* ───────────── One shipment per dispatch of an order ───────────── */

export type ShipmentStatus =
  | 'booked' // order created at the courier
  | 'awb_assigned'
  | 'pickup_scheduled'
  | 'picked_up'
  | 'in_transit'
  | 'out_for_delivery'
  | 'failed_attempt'
  | 'delivered'
  | 'rto' // coming back to us
  | 'rto_delivered'
  | 'cancelled'
  | 'lost'

export const SHIPMENT_STATUSES: ShipmentStatus[] = [
  'booked', 'awb_assigned', 'pickup_scheduled', 'picked_up', 'in_transit', 'out_for_delivery',
  'failed_attempt', 'delivered', 'rto', 'rto_delivered', 'cancelled', 'lost',
]

export const SHIPMENT_LABEL: Record<ShipmentStatus, string> = {
  booked: 'Booked',
  awb_assigned: 'AWB assigned',
  pickup_scheduled: 'Pickup scheduled',
  picked_up: 'Picked up',
  in_transit: 'In transit',
  out_for_delivery: 'Out for delivery',
  failed_attempt: 'Delivery attempt failed',
  delivered: 'Delivered',
  rto: 'Returning to store',
  rto_delivered: 'Returned to store',
  cancelled: 'Cancelled',
  lost: 'Lost / damaged',
}

/** Shipments in these states are finished. */
export const SHIPMENT_FINAL: ShipmentStatus[] = ['delivered', 'rto_delivered', 'cancelled', 'lost']

export interface IShipmentEvent {
  at: Date
  status?: ShipmentStatus
  label: string
  location?: string
}

export interface IShipment {
  _id: mongoose.Types.ObjectId
  order: mongoose.Types.ObjectId
  partner: mongoose.Types.ObjectId
  partnerType: PartnerType
  partnerName: string
  status: ShipmentStatus
  courierName?: string // e.g. "Delhivery Surface" (chosen inside Shiprocket)
  courierId?: number
  awb?: string
  trackingUrl?: string
  labelUrl?: string
  externalOrderId?: string
  externalShipmentId?: string
  pickupDate?: string
  etd?: string
  charge?: number // what the courier charges us
  codAmount: number
  package: { weightKg: number; length: number; breadth: number; height: number }
  events: IShipmentEvent[]
  lastError?: string
  active: boolean // the current shipment of the order
  createdBy?: string
  createdAt: Date
  updatedAt: Date
}

const ShipmentSchema = new Schema<IShipment>(
  {
    order: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    partner: { type: Schema.Types.ObjectId, ref: 'DeliveryPartner', required: true },
    partnerType: { type: String, enum: ['shiprocket', 'manual'], required: true },
    partnerName: { type: String, required: true },
    status: { type: String, enum: SHIPMENT_STATUSES, default: 'booked', index: true },
    courierName: String,
    courierId: Number,
    awb: { type: String, index: true, sparse: true },
    trackingUrl: String,
    labelUrl: String,
    externalOrderId: String,
    externalShipmentId: String,
    pickupDate: String,
    etd: String,
    charge: Number,
    codAmount: { type: Number, default: 0 },
    package: {
      weightKg: { type: Number, default: 0.5 },
      length: { type: Number, default: 15 },
      breadth: { type: Number, default: 10 },
      height: { type: Number, default: 8 },
    },
    events: { type: [{ at: Date, status: String, label: String, location: String, _id: false }], default: [] },
    lastError: String,
    active: { type: Boolean, default: true, index: true },
    createdBy: String,
  },
  { timestamps: true },
)

if (process.env.NODE_ENV !== 'production') {
  for (const name of ['DeliveryPartner', 'Shipment']) {
    if (models[name]) {
      delete (mongoose.connection.models as Record<string, unknown>)[name]
      delete (models as Record<string, unknown>)[name]
    }
  }
}

export const DeliveryPartner =
  (models.DeliveryPartner as mongoose.Model<IDeliveryPartner>) || model<IDeliveryPartner>('DeliveryPartner', PartnerSchema)
export const Shipment = (models.Shipment as mongoose.Model<IShipment>) || model<IShipment>('Shipment', ShipmentSchema)
