import { describe, it, expect, beforeEach } from 'vitest'
import { createOrder, OrderError } from '@/lib/orders'
import { resetDb, createProduct, prisma } from './setup/db'

const customer = { name: 'Ayşe Yılmaz', email: 'ayse@example.com' }

async function expectOrderError(p: Promise<unknown>, status: number, message: RegExp) {
  const err = await p.then(
    () => null,
    (e) => e,
  )
  expect(err).toBeInstanceOf(OrderError)
  expect(err.status).toBe(status)
  expect(err.message).toMatch(message)
  return err as OrderError
}

describe('createOrder', () => {
  beforeEach(resetDb)

  it('siparişi kaydeder, tutarı ortak fiyat kuralıyla hesaplar ve stoğu düşer', async () => {
    const p = await createProduct({ name: 'Espresso Makinesi', price: 1000, stock: 3 })
    const { order, customerCreated } = await createOrder({ ...customer, cart: [{ productId: p.id, quantity: 1 }] })

    expect(order.id).toBeGreaterThan(0)
    expect(order.total).toBe(1080)
    expect(customerCreated).toBe(true)
    expect((await prisma.product.findUnique({ where: { id: p.id } }))!.stock).toBe(2)
  })

  it('boş ad soyadı reddeder', async () => {
    const err = await expectOrderError(createOrder({ name: ' ', email: customer.email, cart: [] }), 400, /Ad soyad/)
    expect(err.details.field).toBe('name')
  })

  it('geçersiz e-postayı reddeder', async () => {
    const err = await expectOrderError(createOrder({ name: 'Ali', email: '', cart: [] }), 400, /e-posta/)
    expect(err.details.field).toBe('email')
  })

  it('yetersiz stokta ürünü belirtir, sipariş oluşturmaz ve stoğu geri alır', async () => {
    const a = await createProduct({ name: 'Termos', price: 100, stock: 5 })
    const b = await createProduct({ name: 'Kamp Sandalyesi', price: 899, stock: 1 })

    const err = await expectOrderError(
      createOrder({
        ...customer,
        cart: [
          { productId: a.id, quantity: 2 },
          { productId: b.id, quantity: 2 },
        ],
      }),
      409,
      /Kamp Sandalyesi/,
    )
    expect(err.details.productId).toBe(b.id)
    expect(await prisma.order.count()).toBe(0)
    expect(await prisma.customer.count()).toBe(0)
    expect((await prisma.product.findUnique({ where: { id: a.id } }))!.stock).toBe(5)
  })

  it('sepette artık olmayan ürün için çökmek yerine anlamlı hata döner', async () => {
    await expectOrderError(createOrder({ ...customer, cart: [{ productId: 9999, quantity: 1 }] }), 409, /satışta değil/)
    expect(await prisma.order.count()).toBe(0)
  })

  it('stoğu 1 olan ürün için paralel iki siparişten yalnızca biri başarılı olur', async () => {
    const p = await createProduct({ name: 'USB-C Hub', price: 589.9, stock: 1 })
    const cart = [{ productId: p.id, quantity: 1 }]

    const results = await Promise.allSettled([
      createOrder({ ...customer, cart }),
      createOrder({ name: 'Mehmet', email: 'mehmet@example.com', cart }),
    ])

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
    const rejected = results.find((r) => r.status === 'rejected') as PromiseRejectedResult
    expect(rejected.reason).toBeInstanceOf(OrderError)
    expect(rejected.reason.message).toMatch(/Yetersiz stok: USB-C Hub/)
    expect(await prisma.order.count()).toBe(1)
    expect((await prisma.product.findUnique({ where: { id: p.id } }))!.stock).toBe(0)
  })
})
