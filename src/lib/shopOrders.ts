import type { PaymentMethod, StoredPaymentMethod, PaymentStatus } from '../types'

export type OrderAction = 'verified' | 'rejected' | 'refunded' | 'collected' | 'cancelled'
export interface OrderItem {
  kind: 'merch' | 'singles'
  id: string
  name: string
  quantity: number
  unitPrice: number
}
export interface OrderReceipt {
  reference: string
  total: number
  status: 'pending' | 'ready' | 'collected' | 'cancelled'
  paymentStatus: PaymentStatus
}
export interface ShopOrder extends OrderReceipt {
  id: string
  name: string
  email: string
  phone: string
  method: StoredPaymentMethod
  paymentProof?: string
  paymentReference: string
  note: string
  items: OrderItem[]
  history: Array<{ action: string; actor: string; at: string; note?: string }>
  createdAt: string
}
export interface CreateOrderInput {
  paymentProof: string
  requestKey: string
  name: string
  email: string
  phone: string
  method: PaymentMethod
  reference: string
  note: string
  consent: boolean
  items: Array<Omit<OrderItem, 'name'>>
}

export const shopPaymentMethods: PaymentMethod[] = ['Digital', 'Card']
export const orderItemKey = (item: Pick<OrderItem, 'kind' | 'id'>) => `${item.kind}:${item.id}`
export const orderTotal = (items: OrderItem[]) => items.reduce((sum, item) => sum + Math.round(item.unitPrice * 100) * item.quantity, 0) / 100
