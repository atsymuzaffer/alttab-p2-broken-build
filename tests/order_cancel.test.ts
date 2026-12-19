import { describe, it, expect, vi, beforeEach } from 'vitest'
import { jar, cookiesMock } from './setup/cookies'

vi.mock('next/headers', () => cookiesMock)

import { POST as cancel } from '@/app/api/orders/[id]/cancel/route'
import { createOrder } from '@/lib/orders'
import { sign } from '@/lib/session'
import { resetDb, createProduct, prisma } from './setup/db'

const cancelReq = (id: number | string) =>
  cancel(new Request('http://x', { method: 'POST' }), { params: Promise.resolve({ id: String(id) }) })
const loginAs = (customerId: number) => jar.set('customer_session', sign(`customer:${customerId}`))
const stockOf = async (id: number) => (await prisma.product.findUnique({ where: { id } }))!.stock

describe('sipariş iptali ve stok iadesi', () => {
  let termos: number
  let sandalye: number
  let orderId: number
  let customerId: number

  beforeEach(async () => {
    jar.clear()
    await resetDb()
    termos = (await createProduct({ name: 'Termos', price: 100, stock: 10 })).id
    sandalye = (await createProduct({ name: 'Kamp Sandalyesi', price: 899, stock: 3 })).id
    const { order } = await createOrder({
      name: 'Ayşe',
      email: 'ayse@example.com',
      cart: [
        { productId: termos, quantity: 4 },
        { productId: sandalye, quantity: 2 },
      ],
    })
    orderId = order.id
    customerId = order.customerId
  })

  it('hazırlanıyor durumundaki sipariş iptal edilir ve her ürünün adedi stoğa geri eklenir', async () => {
    expect(await stockOf(termos)).toBe(6)
    expect(await stockOf(sandalye)).toBe(1)

    loginAs(customerId)
    const res = await cancelReq(orderId)
    expect(res.status).toBe(200)
    expect((await res.json()).status).toBe('CANCELLED')

    expect(await stockOf(termos)).toBe(10)
    expect(await stockOf(sandalye)).toBe(3)
  })

  it('aynı sipariş iki kez iptal edilemez, stok iki kez artmaz', async () => {
    loginAs(customerId)
    expect((await cancelReq(orderId)).status).toBe(200)

    const res = await cancelReq(orderId)
    expect(res.status).toBe(409)
    expect((await res.json()).error).toBe('Bu sipariş zaten iptal edilmiş.')
    expect(await stockOf(termos)).toBe(10)
    expect(await stockOf(sandalye)).toBe(3)
  })

  it('eşzamanlı iki iptal isteğinde stok yalnızca bir kez iade edilir', async () => {
    loginAs(customerId)
    const statuses = (await Promise.all([cancelReq(orderId), cancelReq(orderId)])).map((r) => r.status).sort()
    expect(statuses).toEqual([200, 409])
    expect(await stockOf(termos)).toBe(10)
  })

  it('kargodaki sipariş iptal edilemez, anlaşılır hata döner ve stok değişmez', async () => {
    await prisma.order.update({ where: { id: orderId }, data: { status: 'SHIPPED' } })
    loginAs(customerId)

    const res = await cancelReq(orderId)
    expect(res.status).toBe(409)
    expect((await res.json()).error).toBe('Kargoya verilmiş sipariş iptal edilemez.')
    expect((await prisma.order.findUnique({ where: { id: orderId } }))!.status).toBe('SHIPPED')
    expect(await stockOf(termos)).toBe(6)
  })

  it('başkasının siparişi 404 döner, iptal edilmez ve stok değişmez', async () => {
    const bob = await prisma.customer.create({ data: { email: 'bob@example.com', full_name: 'Bob' } })
    loginAs(bob.id)

    const res = await cancelReq(orderId)
    expect(res.status).toBe(404)
    expect((await prisma.order.findUnique({ where: { id: orderId } }))!.status).toBe('PENDING')
    expect(await stockOf(termos)).toBe(6)
  })

  it('oturumsuz istek 404 döner', async () => {
    expect((await cancelReq(orderId)).status).toBe(404)
    expect(await stockOf(termos)).toBe(6)
  })
})
