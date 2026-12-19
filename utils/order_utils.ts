import { calculateTotal, PriceTotals } from '@/lib/pricing'

export type OrderLine = {
  productId?: number
  price: number
  quantity: number
}

export type OrderTotals = PriceTotals

export function computeOrderTotals(lines: OrderLine[], couponPercent = 0): OrderTotals {
  return calculateTotal(lines, couponPercent)
}

export function order_status_label(status: string) {
  switch (status) {
    case 'PENDING':
      return 'Hazırlanıyor'
    case 'SHIPPED':
      return 'Kargoda'
    case 'CANCELLED':
      return 'İptal edildi'
    default:
      return status
  }
}
