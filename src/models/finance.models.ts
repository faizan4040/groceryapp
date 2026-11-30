import mongoose, { Schema, model, models } from 'mongoose'

/* ───────────── Finance settings (one document) ───────────── */

export interface IFinanceSettings {
  _id: string
  // business details printed on bills
  businessName: string
  address: string
  state: string
  phone: string
  email: string
  gstin: string
  gstRate: number // % included in selling prices (0 = no GST)
  upiId: string // shown as a "scan to pay" QR on unpaid COD bills
  // delivery charges
  deliveryEnabled: boolean
  defaultDeliveryFee: number
  freeDeliveryAbove: number // 0 = never free
  // wallet
  holdHours: number // money becomes withdrawable after this many hours
  returnWindowDays: number
  // bank account for withdrawals
  bankAccountName: string
  bankAccountNumber: string
  bankIfsc: string
  bankName: string
  updatedAt?: Date
}

const FinanceSettingsSchema = new Schema<IFinanceSettings>(
  {
    _id: { type: String, default: 'main' },
    businessName: { type: String, default: 'LazzatBits' },
    address: { type: String, default: '' },
    state: { type: String, default: '' },
    phone: { type: String, default: '' },
    email: { type: String, default: '' },
    gstin: { type: String, default: '' },
    gstRate: { type: Number, default: 5, min: 0, max: 28 },
    upiId: { type: String, default: '' },
    deliveryEnabled: { type: Boolean, default: true },
    defaultDeliveryFee: { type: Number, default: 49, min: 0 },
    freeDeliveryAbove: { type: Number, default: 499, min: 0 },
    holdHours: { type: Number, default: 24, min: 0, max: 720 },
    returnWindowDays: { type: Number, default: 7, min: 0, max: 60 },
    bankAccountName: { type: String, default: '' },
    bankAccountNumber: { type: String, default: '' },
    bankIfsc: { type: String, default: '' },
    bankName: { type: String, default: '' },
  },
  { timestamps: true },
)

/* ───────────── Wallet ledger: every rupee in or out ───────────── */

export type LedgerKind = 'sale' | 'refund' | 'withdrawal' | 'withdrawal_reversal'

export interface ILedgerEntry {
  _id: mongoose.Types.ObjectId
  key: string // unique — makes every write idempotent (e.g. "sale:<orderId>")
  kind: LedgerKind
  direction: 'credit' | 'debit'
  amount: number // always positive
  method?: 'online' | 'cod' | 'manual' | 'razorpay' | 'razorpayx'
  order?: mongoose.Types.ObjectId
  ref?: string // return / withdrawal id
  availableAt: Date // credits: when it can be withdrawn; debits: immediately
  at: Date // when the money actually moved (used for monthly statements)
  note?: string
  createdAt: Date
}

const LedgerSchema = new Schema<ILedgerEntry>(
  {
    key: { type: String, required: true, unique: true },
    kind: { type: String, enum: ['sale', 'refund', 'withdrawal', 'withdrawal_reversal'], required: true, index: true },
    direction: { type: String, enum: ['credit', 'debit'], required: true },
    amount: { type: Number, required: true, min: 0 },
    method: { type: String },
    order: { type: Schema.Types.ObjectId, ref: 'Order', index: true },
    ref: { type: String },
    availableAt: { type: Date, required: true },
    at: { type: Date, required: true, default: () => new Date(), index: true },
    note: { type: String },
  },
  { timestamps: true },
)

/* ───────────── Withdrawals to the bank ───────────── */

export type WithdrawalStatus = 'processing' | 'paid' | 'failed' | 'cancelled' | 'requested'

export interface IWithdrawal {
  _id: mongoose.Types.ObjectId
  amount: number
  status: WithdrawalStatus
  mode: 'razorpayx' | 'manual'
  payoutId?: string
  utr?: string
  failureReason?: string
  note?: string
  bank: { name: string; accountNumber: string; ifsc: string; bankName?: string }
  requestedBy?: string
  paidAt?: Date
  createdAt: Date
  updatedAt: Date
}

const WithdrawalSchema = new Schema<IWithdrawal>(
  {
    amount: { type: Number, required: true, min: 1 },
    status: { type: String, enum: ['requested', 'processing', 'paid', 'failed', 'cancelled'], default: 'requested', index: true },
    mode: { type: String, enum: ['razorpayx', 'manual'], required: true },
    payoutId: { type: String },
    utr: { type: String },
    failureReason: { type: String },
    note: { type: String },
    bank: {
      name: String,
      accountNumber: String,
      ifsc: String,
      bankName: String,
    },
    requestedBy: { type: String },
    paidAt: { type: Date },
  },
  { timestamps: true },
)

/* ───────────── Returns & refunds ───────────── */

export type ReturnStatus = 'requested' | 'approved' | 'rejected' | 'picked_up' | 'received' | 'refunded'

export interface IReturnItem {
  index: number // position in order.items
  grocery: string
  name: string
  variant?: string
  unit?: string
  price: number
  quantity: number
  image?: string
}

export interface IReturnRequest {
  _id: mongoose.Types.ObjectId
  order: mongoose.Types.ObjectId
  userId: string
  items: IReturnItem[]
  reason: string
  details?: string
  status: ReturnStatus
  refundAmount: number
  refundMethod?: 'razorpay' | 'upi' | 'bank' | 'cash' | 'none'
  refundRef?: string // Razorpay refund id or UTR / note
  refundStatus?: 'pending' | 'processed' | 'failed'
  restocked?: boolean
  adminNote?: string
  history: { status: string; at: Date; note?: string }[]
  refundedAt?: Date
  createdAt: Date
  updatedAt: Date
}

// `index` is also a schema option name, so each field is spelled out with { type }
const ReturnItemSchema = new Schema<IReturnItem>(
  {
    index: { type: Number, required: true },
    grocery: { type: String },
    name: { type: String },
    variant: { type: String },
    unit: { type: String },
    price: { type: Number, required: true },
    quantity: { type: Number, required: true },
    image: { type: String },
  },
  { _id: false },
)

const ReturnSchema = new Schema<IReturnRequest>(
  {
    order: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    userId: { type: String, required: true, index: true },
    items: { type: [ReturnItemSchema], required: true },
    reason: { type: String, required: true, maxlength: 80 },
    details: { type: String, maxlength: 500 },
    status: {
      type: String,
      enum: ['requested', 'approved', 'rejected', 'picked_up', 'received', 'refunded'],
      default: 'requested',
      index: true,
    },
    refundAmount: { type: Number, default: 0, min: 0 },
    refundMethod: { type: String },
    refundRef: { type: String },
    refundStatus: { type: String },
    restocked: { type: Boolean, default: false },
    adminNote: { type: String, maxlength: 300 },
    history: { type: [{ status: String, at: Date, note: String, _id: false }], default: [] },
    refundedAt: { type: Date },
  },
  { timestamps: true },
)

/* ───────────── Running counters (invoice numbers) ───────────── */

const CounterSchema = new Schema({ _id: String, seq: { type: Number, default: 0 } })

// dev hot-reload keeps stale compiled models — rebuild them
if (process.env.NODE_ENV !== 'production') {
  for (const name of ['FinanceSettings', 'LedgerEntry', 'Withdrawal', 'ReturnRequest', 'Counter']) {
    if (models[name]) {
      delete (mongoose.connection.models as Record<string, unknown>)[name]
      delete (models as Record<string, unknown>)[name]
    }
  }
}

export const FinanceSettings =
  (models.FinanceSettings as mongoose.Model<IFinanceSettings>) || model<IFinanceSettings>('FinanceSettings', FinanceSettingsSchema)
export const LedgerEntry = (models.LedgerEntry as mongoose.Model<ILedgerEntry>) || model<ILedgerEntry>('LedgerEntry', LedgerSchema)
export const Withdrawal = (models.Withdrawal as mongoose.Model<IWithdrawal>) || model<IWithdrawal>('Withdrawal', WithdrawalSchema)
export const ReturnRequest =
  (models.ReturnRequest as mongoose.Model<IReturnRequest>) || model<IReturnRequest>('ReturnRequest', ReturnSchema)
export const Counter = models.Counter || model('Counter', CounterSchema)
