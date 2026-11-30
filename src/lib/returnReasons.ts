/** Reasons a customer can pick when returning items (shared by the API and the My Orders screen). */
export const RETURN_REASONS = [
  'Damaged or leaking pack',
  'Wrong item delivered',
  'Item missing from order',
  'Expired or poor quality',
  'Not as described',
  'Other',
]

export const RETURN_STATUS_LABEL: Record<string, string> = {
  requested: 'Return requested',
  approved: 'Return approved',
  rejected: 'Return declined',
  picked_up: 'Picked up',
  received: 'Received at store',
  refunded: 'Refunded',
}
