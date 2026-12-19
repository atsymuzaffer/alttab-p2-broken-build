import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest'
import { jar, cookiesMock } from './setup/cookies'

vi.mock('next/headers', () => cookiesMock)

import { POST as login } from '@/app/api/admin/login/route'
import { POST as setStock } from '@/app/api/admin/stock/route'
import { GET as listProducts, POST as createProductRoute, PUT as updateProduct } from '@/app/api/admin/products/route'
import { sign } from '@/lib/session'
import { resetDb, createProduct, prisma } from './setup/db'

const json = (body: unknown, method = 'POST') =>
  new Request('http://x', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

describe('admin yetkilendirme', () => {
  let productId: number

  beforeAll(() => {
    process.env.ADMIN_PASSWORD = 'test-admin-pw'
  })

  beforeEach(async () => {
    jar.clear()
    await resetDb()
    productId = (await createProduct({ name: 'Termos', price: 83.33, stock: 60 })).id
  })

  it('oturumsuz /api/admin/* istekleri 401 döner ve veri değiştirmez', async () => {
    expect((await setStock(json({ productId, stock: 0 }))).status).toBe(401)
    expect((await updateProduct(json({ id: productId, price: 1 }, 'PUT'))).status).toBe(401)
    expect((await createProductRoute(json({ name: 'X', price: 1 }))).status).toBe(401)
    expect((await listProducts()).status).toBe(401)

    const p = await prisma.product.findUnique({ where: { id: productId } })
    expect(p!.stock).toBe(60)
    expect(p!.price).toBe(83.33)
    expect(await prisma.product.count()).toBe(1)
  })

  it('sahte ya da süresi dolmuş admin cookie si kabul edilmez', async () => {
    jar.set('admin_session', 'admin:9999999999999.forged')
    expect((await setStock(json({ productId, stock: 0 }))).status).toBe(401)

    jar.set('admin_session', sign(`admin:${Date.now() - 1000}`))
    expect((await setStock(json({ productId, stock: 0 }))).status).toBe(401)
  })

  it('hatalı şifre 401 ve anlaşılır mesaj döner, oturum açılmaz', async () => {
    const res = await login(json({ password: 'yanlis' }))
    expect(res.status).toBe(401)
    expect((await res.json()).error).toBe('Hatalı şifre')
    expect(jar.has('admin_session')).toBe(false)
  })

  it('doğru şifreyle açılan oturumla admin istekleri çalışır', async () => {
    expect((await login(json({ password: 'test-admin-pw' }))).status).toBe(200)
    expect(jar.get('admin_session')).toBeTruthy()

    expect((await setStock(json({ productId, stock: 5 }))).status).toBe(200)
    expect((await prisma.product.findUnique({ where: { id: productId } }))!.stock).toBe(5)
  })

  it('ADMIN_PASSWORD tanımlı değilse hiçbir şifre kabul edilmez', async () => {
    const saved = process.env.ADMIN_PASSWORD
    delete process.env.ADMIN_PASSWORD
    try {
      expect((await login(json({ password: '' }))).status).toBe(401)
      expect((await login(json({}))).status).toBe(401)
    } finally {
      process.env.ADMIN_PASSWORD = saved
    }
  })
})
