import { describe, it, expect, vi, beforeEach } from 'vitest'
import { jar, cookiesMock } from './setup/cookies'

vi.mock('next/headers', () => cookiesMock)

import { POST as cancel } from '@/app/api/orders/[id]/cancel/route'
import { GET as listOrders } from '@/app/api/orders/route'
import { findCustomerOrder } from '@/lib/orders'
import { sign } from '@/lib/session'
import { resetDb, createProduct, prisma } from './setup/db'

const cancelReq = (id: string) => cancel(new Request('http://x', { method: 'POST' }), { params: Promise.resolve({ id }) })
const loginAs = (customerId: number) => jar.set('customer_session', sign(`customer:${customerId}`))
const orderIds = async () => (await (await listOrders()).json()).map((o: any) => o.id)

describe('sipariş sahiplik kontrolü', () => {
  let alice: number
  let bob: number
  let aliceOrder: number

  beforeEach(async () => {
    jar.clear()
    await resetDb()
    const p = await createProduct({ name: 'Termos', price: 100, stock: 10 })
    alice = (await prisma.customer.create({ data: { email: 'alice@example.com', full_name: 'Alice' } })).id
    bob = (await prisma.customer.create({ data: { email: 'bob@example.com', full_name: 'Bob' } })).id
    aliceOrder = (
      await prisma.order.create({
        data: { customerId: alice, total: 120, items: { create: [{ productId: p.id, quantity: 1, unitPrice: 100 }] } },
      })
    ).id
  })

  it('müşteri kendi siparişini görür ve iptal edebilir', async () => {
    expect((await findCustomerOrder(String(aliceOrder), alice))?.id).toBe(aliceOrder)

    loginAs(alice)
    expect(await orderIds()).toEqual([aliceOrder])
    expect((await cancelReq(String(aliceOrder))).status).toBe(200)
    expect((await prisma.order.findUnique({ where: { id: aliceOrder } }))!.status).toBe('CANCELLED')
  })

  it('başkasının siparişi bulunamaz (404) ve iptal edilemez', async () => {
    expect(await findCustomerOrder(String(aliceOrder), bob)).toBeNull()

    loginAs(bob)
    expect(await orderIds()).toEqual([])
    expect((await cancelReq(String(aliceOrder))).status).toBe(404)
    expect((await prisma.order.findUnique({ where: { id: aliceOrder } }))!.status).toBe('PENDING')
  })

  it('elle değiştirilmiş cookie ile başka müşterinin siparişlerine erişilemez', async () => {
    jar.set('customer_session', `customer:${alice}.forged`)
    expect(await orderIds()).toEqual([])
    expect((await cancelReq(String(aliceOrder))).status).toBe(404)

    jar.clear()
    jar.set('customerId', String(alice))
    expect(await orderIds()).toEqual([])
  })

  it('cookie siz kullanıcı hiçbir sipariş görmez', async () => {
    expect(await orderIds()).toEqual([])
    expect(await findCustomerOrder(String(aliceOrder), null)).toBeNull()
  })

  it('geçersiz ya da olmayan ID 404 döner', async () => {
    loginAs(alice)
    for (const id of ['abc', '99999', '99999999999999999999', '1.5', '-1']) {
      expect((await cancelReq(id)).status).toBe(404)
    }
  })
})
