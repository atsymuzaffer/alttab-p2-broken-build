import { describe, it, expect, vi, beforeEach } from 'vitest'
import { jar, cookiesMock } from './setup/cookies'

vi.mock('next/headers', () => cookiesMock)

import { POST as applyCoupon, DELETE as removeCoupon } from '@/app/api/cart/coupon/route'
import { GET as getCartRoute } from '@/app/api/cart/route'
import { checkCoupon } from '@/lib/coupons'
import { calculateTotal } from '@/lib/pricing'
import { createOrder, OrderError } from '@/lib/orders'
import { resetDb, createProduct, prisma } from './setup/db'

const seedCoupons = () =>
  prisma.coupon.createMany({
    data: [
      { code: 'HOSGELDIN10', percent: 10, active: true },
      { code: 'YILBASI25', percent: 25, active: true, minTotal: 500, expiresAt: new Date('2099-01-15') },
      { code: 'ESKI2023', percent: 30, active: false },
      { code: 'GECMIS15', percent: 15, active: true, expiresAt: new Date('2020-01-01') },
    ],
  })

const post = (code: unknown) =>
  applyCoupon(new Request('http://x', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) }))

describe('kupon fiyatlandırması', () => {
  it('kupon yüzdesi hacim indiriminden sonraki tutara uygulanır, KDV en son hesaplanır', () => {
    expect(calculateTotal([{ price: 1000, quantity: 1 }], 25)).toEqual({
      subtotal: 1000,
      discount: 100,
      couponDiscount: 225,
      tax: 135,
      total: 810,
    })
  })

  it('hacim indirimi yoksa kupon ara toplama uygulanır', () => {
    expect(calculateTotal([{ price: 200, quantity: 1 }], 10)).toEqual({
      subtotal: 200,
      discount: 0,
      couponDiscount: 20,
      tax: 36,
      total: 216,
    })
  })
})

describe('checkCoupon', () => {
  beforeEach(async () => {
    await resetDb()
    await seedCoupons()
  })

  it('geçerli kuponu kabul eder, büyük/küçük harf duyarsızdır', async () => {
    expect(await checkCoupon('HOSGELDIN10', 100)).toEqual({ ok: true, coupon: { code: 'HOSGELDIN10', percent: 10 } })
    expect(await checkCoupon(' hosgeldin10 ', 100)).toEqual({ ok: true, coupon: { code: 'HOSGELDIN10', percent: 10 } })
  })

  it('pasif ve bilinmeyen kod geçersizdir', async () => {
    expect(await checkCoupon('ESKI2023', 1000)).toEqual({ ok: false, error: 'Kupon kodu geçersiz.' })
    expect(await checkCoupon('YOKBOYLE', 1000)).toEqual({ ok: false, error: 'Kupon kodu geçersiz.' })
  })

  it('süresi dolmuş kupon reddedilir', async () => {
    expect(await checkCoupon('GECMIS15', 1000)).toEqual({ ok: false, error: 'Bu kuponun süresi dolmuş.' })
  })

  it('alt limitin altındaki sepette reddedilir, limitte kabul edilir', async () => {
    expect(await checkCoupon('yilbasi25', 499.99)).toEqual({
      ok: false,
      error: 'Bu kupon 500,00 ₺ ve üzeri siparişlerde geçerli.',
    })
    expect((await checkCoupon('yilbasi25', 500)).ok).toBe(true)
  })
})

describe('sepette kupon', () => {
  let productId: number

  beforeEach(async () => {
    jar.clear()
    await resetDb()
    await seedCoupons()
    productId = (await createProduct({ name: 'Masa Lambası', price: 449.5, stock: 12 })).id
    jar.set('cart', JSON.stringify([{ productId, quantity: 1 }]))
  })

  it('geçerli kupon cookie ye yazılır ve sepet yanıtında görünür', async () => {
    const res = await post('hosgeldin10')
    expect(res.status).toBe(200)
    expect(jar.get('coupon')).toBe('HOSGELDIN10')

    const cart = await (await getCartRoute()).json()
    expect(cart.coupon).toEqual({ code: 'HOSGELDIN10', percent: 10 })
  })

  it('geçersiz kupon 400 ve mesaj döner, cookie yazılmaz', async () => {
    const res = await post('YILBASI25')
    expect(res.status).toBe(400)
    expect((await res.json()).error).toBe('Bu kupon 500,00 ₺ ve üzeri siparişlerde geçerli.')
    expect(jar.has('coupon')).toBe(false)
  })

  it('sepet küçülüp kupon geçersiz kalırsa kupon kaldırılır ve sebebi bildirilir', async () => {
    jar.set('cart', JSON.stringify([{ productId, quantity: 2 }]))
    expect((await post('YILBASI25')).status).toBe(200)

    jar.set('cart', JSON.stringify([{ productId, quantity: 1 }]))
    const cart = await (await getCartRoute()).json()
    expect(cart.coupon).toBeNull()
    expect(cart.couponError).toBe('Bu kupon 500,00 ₺ ve üzeri siparişlerde geçerli.')
    expect(jar.has('coupon')).toBe(false)
  })

  it('kupon kaldırılabilir', async () => {
    await post('HOSGELDIN10')
    expect((await removeCoupon()).status).toBe(200)
    expect(jar.has('coupon')).toBe(false)
  })
})

describe('kuponlu sipariş', () => {
  beforeEach(async () => {
    await resetDb()
    await seedCoupons()
  })

  it('sipariş sepetle aynı kuponlu tutarla oluşur, kupon kodu ve indirimi kaydedilir', async () => {
    const p = await createProduct({ name: 'Espresso Makinesi', price: 1000, stock: 3 })
    const { order } = await createOrder({
      name: 'Ayşe',
      email: 'ayse@example.com',
      couponCode: 'yilbasi25',
      cart: [{ productId: p.id, quantity: 1 }],
    })
    expect(order).toMatchObject({
      subtotal: 1000,
      discount: 100,
      couponCode: 'YILBASI25',
      couponDiscount: 225,
      tax: 135,
      total: 810,
    })
    expect(order.total).toBe(calculateTotal([{ price: 1000, quantity: 1 }], 25).total)
  })

  it('geçersiz kuponla sipariş oluşmaz ve stok düşmez', async () => {
    const p = await createProduct({ name: 'Termos', price: 100, stock: 3 })
    const err = await createOrder({
      name: 'Ayşe',
      email: 'ayse@example.com',
      couponCode: 'ESKI2023',
      cart: [{ productId: p.id, quantity: 1 }],
    }).catch((e) => e)
    expect(err).toBeInstanceOf(OrderError)
    expect(err.status).toBe(400)
    expect(err.message).toBe('Kupon kodu geçersiz.')
    expect(err.details.field).toBe('coupon')
    expect(await prisma.order.count()).toBe(0)
    expect((await prisma.product.findUnique({ where: { id: p.id } }))!.stock).toBe(3)
  })

  it('kuponsuz siparişte kupon alanları boş kalır', async () => {
    const p = await createProduct({ name: 'Termos', price: 100, stock: 3 })
    const { order } = await createOrder({ name: 'Ayşe', email: 'ayse@example.com', cart: [{ productId: p.id, quantity: 1 }] })
    expect(order.couponCode).toBeNull()
    expect(order.couponDiscount).toBe(0)
  })
})
