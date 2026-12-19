import { describe, it, expect } from 'vitest'
import { calculateTotal } from '@/lib/pricing'
import { calcCartTotal } from '@/helpers/cartHelpers'
import { computeOrderTotals } from '@/utils/order_utils'

describe('calculateTotal', () => {
  it.each([
    [999.99, { subtotal: 999.99, discount: 0, couponDiscount: 0, tax: 200, total: 1199.99 }],
    [1000, { subtotal: 1000, discount: 100, couponDiscount: 0, tax: 180, total: 1080 }],
    [1000.01, { subtotal: 1000.01, discount: 100, couponDiscount: 0, tax: 180, total: 1080.01 }],
    [1500, { subtotal: 1500, discount: 150, couponDiscount: 0, tax: 270, total: 1620 }],
  ])('%s TL ara toplam için eşik kuralını uygular', (price, expected) => {
    expect(calculateTotal([{ price, quantity: 1 }])).toEqual(expected)
  })

  it('KDV indirimli tutar üzerinden hesaplanır', () => {
    const t = calculateTotal([{ price: 1200, quantity: 1 }])
    expect(t.tax).toBe((1200 - 120) * 0.2)
    expect(t.total).toBe(t.subtotal - t.discount + t.tax)
  })

  it('boş sepette tüm tutarlar sıfırdır', () => {
    expect(calculateTotal([])).toEqual({ subtotal: 0, discount: 0, couponDiscount: 0, tax: 0, total: 0 })
  })

  it.each([999.99, 1000, 1000.01, 1500, 333.33])('%s TL için sepet ve sipariş toplamı aynıdır', (price) => {
    const cart = calcCartTotal([{ productId: 1, quantity: 3, product: { price } }])
    const order = computeOrderTotals([{ productId: 1, price, quantity: 3 }])
    expect(cart).toEqual(order)
  })
})

describe('yarım kuruş yuvarlama', () => {
  it('kayan nokta hatasına rağmen yarım kuruşu yukarı yuvarlar', () => {
    const t = calculateTotal([{ price: 2633.35, quantity: 1 }])
    expect(t.discount).toBe(263.34)
    expect(t.tax).toBe(474.0)
    expect(t.total).toBe(2844.01)
  })
})
