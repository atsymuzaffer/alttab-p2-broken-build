/**
 * Pricing
 *
 * Sepet ve sipariş tutarları bu modül üzerinden hesaplanır.
 */
import { TAX_RATE, DISCOUNT_THRESHOLD, DISCOUNT_RATE } from './config'
import { round2 } from '@/utils/money'

export type PriceLine = {
  price: number
  quantity: number
}

export type PriceTotals = {
  subtotal: number
  discount: number
  couponDiscount: number
  tax: number
  total: number
}

export function calculateTotal(lines: PriceLine[], couponPercent = 0): PriceTotals {
  const subtotal = round2(lines.reduce((sum, l) => sum + l.price * l.quantity, 0))
  const discount = subtotal >= DISCOUNT_THRESHOLD ? round2(subtotal * DISCOUNT_RATE) : 0
  const couponDiscount = couponPercent > 0 ? round2(((subtotal - discount) * couponPercent) / 100) : 0
  const tax = round2((subtotal - discount - couponDiscount) * TAX_RATE)
  const total = round2(subtotal - discount - couponDiscount + tax)
  return { subtotal, discount, couponDiscount, tax, total }
}
